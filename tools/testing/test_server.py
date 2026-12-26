"""Server tests against the strict mock of Anvil (tools/testing/mock).

    python tools/testing/test_server.py          -> prints ALL OK, or the first failure

call(name, ...) runs a server function the way the browser does: by name, with require_user enforced,
and the reply must be JSON (a datetime or a row in a reply fails here, like it would break the page).
Add tests for every new server function: the happy path, bad input, and someone who isn't allowed.
"""
import datetime as dt
import importlib
import json
import os
import pathlib
import shutil
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
_tmp = pathlib.Path(tempfile.mkdtemp())
shutil.copytree(PROJECT / "server_code", _tmp / "app")
(_tmp / "app" / "__init__.py").write_text("")
os.environ["ANVIL_APP_YAML"] = str(PROJECT / "anvil.yaml")  # the mock's tables follow the app's own schema
sys.path[:0] = [str(HERE / "mock"), str(_tmp)]
import anvil.server  # noqa: E402
import anvil.users  # noqa: E402
import anvil.secrets  # noqa: E402
anvil.secrets.SECRETS["admin_emails"] = "admin@example.com"  # the App Secret, faked
from anvil.tables import app_tables as T  # noqa: E402

M = {p.stem: importlib.import_module("app." + p.stem) for p in sorted((PROJECT / "server_code").glob("*.py"))}
now = dt.datetime.now(dt.timezone.utc)


def call(name, *args):
    r = anvil.server.call(name, *args)
    json.dumps(r)  # strict: must be JSON-able
    return r


def as_user(row):
    anvil.users.CURRENT[0] = row
    anvil.server.session.use(row.get_id() if row is not None else None)


def denied(name, *args):
    try:
        call(name, *args)
    except anvil.server.PermissionDenied:
        return True
    return False


def ok(r, msg=""):
    assert isinstance(r, dict) and r.get("ok"), (msg, r)
    return r


def bad(r, msg=""):
    assert isinstance(r, dict) and r.get("ok") is False and r.get("error"), (msg, r)
    return r


def person(email, name=None, **kw):
    return T.users.add_row(email=email, enabled=True, signed_up=now, display_name=name, **kw)


# ---------------------------------------------------------------------------------- accounts
admin = person("admin@example.com", "The Admin")
ana = person("ana@example.com", "Ana")
bob = person("bob@example.com")

as_user(None)
assert call("get_me") is None
assert denied("update_profile", "X")
as_user(admin)
assert call("get_me")["is_admin"] is True, "ADMIN_EMAILS become admins on first sign-in"
as_user(ana)
me = call("get_me")
assert me["name"] == "Ana" and me["is_admin"] is False
assert ana["last_seen"] is not None
as_user(bob)
assert call("get_me")["name"] == "Bob", "a name comes from the email when none is set"
bad(call("update_profile", " x "))
assert ok(call("update_profile", "  Bob   Stone "))["me"]["name"] == "Bob Stone"

# ---------------------------------------------------------------------------------- feedback
as_user(None)
bad(call("submit_feedback", "bug", "hi"))
ok(call("submit_feedback", "bug", "The button is broken", "guest@example.com", {"page": "#home", "evil": "x" * 9999}))
fb = T.feedback.search()[0]
assert fb["name"] == "Guest" and fb["email"] == "guest@example.com" and "evil" not in fb["context"] and fb["status"] == "new"
for i in range(4):
    ok(call("submit_feedback", "idea", "Idea number %d" % i))
bad(call("submit_feedback", "idea", "One too many this hour"), "rate limit")
as_user(ana)
ok(call("submit_feedback", "nonsense-kind", "Signed-in feedback"))
assert T.feedback.get(message="Signed-in feedback")["kind"] == "other"
assert denied("list_feedback")
as_user(admin)
lst = call("list_feedback")
assert lst["counts"]["new"] == 6 and len(lst["items"]) == 6
fid = lst["items"][0]["id"]
ok(call("set_feedback_status", fid, "done", "Fixed it"))
assert call("list_feedback", "done")["items"][0]["note"] == "Fixed it"
bad(call("set_feedback_status", fid, "weird"))
bad(call("set_feedback_status", "nope", "done"))
ok(call("delete_feedback", fid))
assert len(call("list_feedback")["items"]) == 5

# ---------------------------------------------------------------------------------- admin
as_user(ana)
for fn, args in [("admin_overview", ()), ("list_users", ()), ("set_admin", (bob.get_id(), True)), ("demo_load", ()), ("demo_remove", ())]:
    assert denied(fn, *args), fn
as_user(admin)
ov = call("admin_overview")
assert ov["users"] == 3 and ov["admins"] == 1 and ov["feedback_new"] == 5
assert len(call("list_users")["users"]) == 3 and len(call("list_users", "bob")["users"]) == 1
ok(call("set_admin", bob.get_id(), True))
assert bob["is_admin"] is True
bad(call("set_admin", admin.get_id(), False), "can't remove your own admin")
ok(call("set_enabled", bob.get_id(), False))
assert bob["enabled"] is False
bad(call("set_enabled", admin.get_id(), False))
ok(call("set_enabled", bob.get_id(), True))
ok(call("set_admin", bob.get_id(), False))
assert bob["is_admin"] is False

# ---------------------------------------------------------------------------------- exhibits: runs, saves, the bench
ids = sorted(M["catalog_index"].IDS)
assert len(ids) >= 50, "the catalogue index is built (tools/build_catalog.py)"
first, second = ids[0], ids[1]
as_user(None)
bad(call("record_run", "no-such-exhibit", "sample"))
bad(call("record_run", first, "hack"))
bad(call("exhibit_info", "no-such-exhibit"))
ok(call("record_run", first, "sample"))
info = ok(call("exhibit_info", first))
assert info["runs"] == 1 and info["saves"] == 0 and info["saved"] is False and info["tried"] is False
for fn, args in [("sync_lab", ({},)), ("toggle_save", (first,)), ("get_bench", ()), ("merge_guest_bench", ([first], [first])), ("admin_exhibit_stats", ())]:
    assert denied(fn, *args), fn
as_user(ana)
bad(call("toggle_save", "nope"))
assert ok(call("toggle_save", first))["saved"] is True
ok(call("record_run", first, "live"))
info = call("exhibit_info", first)
assert info["runs"] == 2 and info["live_runs"] == 1 and info["saves"] == 1 and info["saved"] and info["tried"]
bench = ok(call("get_bench"))
assert bench["saves"] == [first] and bench["tried"][0]["id"] == first and bench["tried"][0]["live"] == 1
assert bench["total"] == len(ids)
added = ok(call("merge_guest_bench", [first, second, "junk"], [second, "junk"]))["added"]
assert added == 2, added  # second saved + second tried; first was already saved, junk ignored
bench = call("get_bench")
assert set(bench["saves"]) == {first, second} and {t["id"] for t in bench["tried"]} == {first, second}
assert ok(call("toggle_save", first))["saved"] is False
assert call("exhibit_info", first)["saves"] == 0
as_user(bob)
assert call("exhibit_info", second)["saved"] is False, "saves are per person"
assert denied("admin_exhibit_stats")
as_user(admin)
st = ok(call("admin_exhibit_stats"))
assert st["runs"] == 2 and st["live"] == 1 and st["rows"][0]["id"] == first
assert M["DemoData"].state() == "loaded" and T.users.search(is_demo=True), "demo visitors load for the admin"
ok(call("demo_remove"))
assert M["DemoData"].state() == "removed" and not T.saves.search(is_demo=True) and not T.users.search(is_demo=True)
# the Lab: guesses join the account, rubbish is dropped, the first guess stays, and they never count as exhibits
before = len(call("get_bench")["tried"])
r = ok(call("sync_lab", {"descent": {"small": 1, "big": 9, "nope": 0}, "x": {"y": 1}, "chance": "hack"}))
assert r["answers"] == {"descent": {"small": 1}}, r
r = ok(call("sync_lab", {"descent": {"small": 0, "big": 0}, "chance": {"hot": 2}}))
assert r["answers"] == {"descent": {"small": 1, "big": 0}, "chance": {"hot": 2}}, r
assert ok(call("sync_lab", None))["answers"] == r["answers"]
assert len(call("get_bench")["tried"]) == before
assert call("get_bench")["total"] == len(ids)
assert set(call("admin_exhibit_stats")["rows"][0].keys()) >= {"id", "title", "runs", "saves"}
assert M["DemoData"].state() == "removed", "removed demo data doesn't come back by itself"
ok(call("demo_load"))
ok(call("demo_load"))
assert len(T.users.search(is_demo=True)) == len(M["DemoData"].DEMO_USERS), "reloading replaces the demo instead of doubling it"

# ---------------------------------------------------------------------------------- Privacy & Terms
if "legal_server" in M:
    as_user(ana)
    st = call("legal_state")
    assert st["signedIn"] and st["accepted_version"] is None
    ok(call("legal_accept", st["version"], "signup"))
    assert ana["legal_source"] == "signup" and call("legal_state")["accepted_version"] == st["version"]

# ---------------------------------------------------------------------------------- schema check (App Board): names only, never data
r = anvil.server.ENDPOINTS["/schema-check"](tables="users, saves,no_such_table")
json.dumps(r)
assert "email" in r["tables"]["users"] and "exhibit" in r["tables"]["saves"] and r["tables"]["no_such_table"] is None, r

# ---------------------------------------------------------------------------------- every callable is covered by a permission check
# A callable that changes data without require_user / a C.require_* check is a security hole. List the public ones here.
PUBLIC = {"log_client_error", "get_me", "session_ping", "submit_feedback", "record_run", "exhibit_info", "legal_state", "legal_accept", "lifetime_status", "lifetime_confirm", "subscription_status", "subscription_confirm", "items_status", "items_checkout", "items_confirm"}
for name, (f, need) in sorted(anvil.server.CALLABLES.items()):
    if name in PUBLIC:
        continue
    assert need, "%s is callable by anyone: add require_user=True (or list it in PUBLIC in test_server.py)" % name

print("ALL OK (%d server functions)" % len(anvil.server.CALLABLES))
