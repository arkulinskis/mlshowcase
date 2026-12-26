"""Exhibit runs, saves and the visitor's bench.

Anyone can run an exhibit (counted in exhibit_stats, rate-limited per browser session). Signed-in visitors also get
a `tries` row per exhibit and mode (their "visited" stamps) and can save exhibits to their bench (`saves`).
Exhibit ids come from catalog_index.py, which tools/build_catalog.py generates from content/*.json.
"""
import anvil.server
from anvil.tables import app_tables
import anvil.tables as tables

from . import common as C
from . import catalog_index, DemoData

MODES = ("sample", "live")


def _valid(exhibit):
    return isinstance(exhibit, str) and exhibit in catalog_index.IDS


def _stat(exhibit):
    r = app_tables.exhibit_stats.get(exhibit=exhibit)
    if r is None:
        r = app_tables.exhibit_stats.add_row(exhibit=exhibit, sample_runs=0, live_runs=0, saves=0, updated=C.now())
    return r


@tables.in_transaction
def _bump(exhibit, mode, user):
    s = _stat(exhibit)
    key = "live_runs" if mode == "live" else "sample_runs"
    s[key] = (s[key] or 0) + 1
    s["updated"] = C.now()
    if user is not None:
        t = app_tables.tries.get(user=user, exhibit=exhibit, mode=mode)
        if t is None:
            app_tables.tries.add_row(user=user, exhibit=exhibit, mode=mode, count=1, first=C.now(), last=C.now(),
                                     is_demo=False)
        else:
            t.update(count=(t["count"] or 0) + 1, last=C.now())


@anvil.server.callable
def record_run(exhibit, mode):
    """A visitor ran an exhibit's sample or live demo."""
    if not _valid(exhibit) or mode not in MODES:
        return C.fail("Unknown exhibit.")
    if C.rate_limited("run", 120, 3600):
        return C.ok(counted=False)
    _bump(exhibit, mode, C.me())
    return C.ok(counted=True)


@anvil.server.callable
def exhibit_info(exhibit):
    """Counters for one exhibit page, plus whether the signed-in visitor saved / tried it."""
    if not _valid(exhibit):
        return C.fail("Unknown exhibit.")
    s = app_tables.exhibit_stats.get(exhibit=exhibit)
    me = C.me()
    saved = bool(me and app_tables.saves.get(user=me, exhibit=exhibit))
    tried = bool(me and len(app_tables.tries.search(user=me, exhibit=exhibit)))
    return C.ok(runs=int((s["sample_runs"] or 0) + (s["live_runs"] or 0)) if s else 0,
                live_runs=int(s["live_runs"] or 0) if s else 0, saves=int(s["saves"] or 0) if s else 0,
                saved=saved, tried=tried)


@anvil.server.callable(require_user=True)
def toggle_save(exhibit):
    me = C.require_user()
    if not _valid(exhibit):
        return C.fail("Unknown exhibit.")
    return C.ok(saved=_toggle(me, exhibit))


@tables.in_transaction
def _toggle(me, exhibit):
    s = _stat(exhibit)
    row = app_tables.saves.get(user=me, exhibit=exhibit)
    if row is not None:
        row.delete()
        s["saves"] = max(0, (s["saves"] or 0) - 1)
        return False
    app_tables.saves.add_row(user=me, exhibit=exhibit, created=C.now(), is_demo=False)
    s["saves"] = (s["saves"] or 0) + 1
    return True


@anvil.server.callable(require_user=True)
def get_bench():
    """The signed-in visitor's saved exhibits and visited stamps."""
    me = C.require_user()
    saves = [r["exhibit"] for r in app_tables.saves.search(tables.order_by("created", ascending=False), user=me)
             if r["exhibit"] in catalog_index.IDS]
    tried: dict = {}
    for r in app_tables.tries.search(user=me):
        if r["exhibit"] not in catalog_index.IDS:
            continue
        t = tried.setdefault(r["exhibit"], {"id": r["exhibit"], "sample": 0, "live": 0, "last": None})
        t[r["mode"] if r["mode"] in MODES else "sample"] += int(r["count"] or 0)
        last = C.iso(r["last"])
        if last and (t["last"] is None or last > t["last"]):
            t["last"] = last
    visits = sorted(tried.values(), key=lambda x: x["last"] or "", reverse=True)
    return C.ok(saves=saves, tried=visits, total=len(catalog_index.IDS))


@anvil.server.callable(require_user=True)
def merge_guest_bench(saved, tried):
    """After sign-in: the exhibits a guest saved and tried in this browser join their account (additive)."""
    me = C.require_user()
    saved = [x for x in (saved or [])[:200] if _valid(x)]
    tried = [x for x in (tried or [])[:200] if _valid(x)]
    added = 0
    for x in saved:
        if app_tables.saves.get(user=me, exhibit=x) is None:
            _toggle(me, x)
            added += 1
    for x in tried:
        if not len(app_tables.tries.search(user=me, exhibit=x)):
            app_tables.tries.add_row(user=me, exhibit=x, mode="sample", count=1, first=C.now(), last=C.now(),
                                     is_demo=False)
            added += 1
    return C.ok(added=added)


def _lab_clean(answers):
    """Only known experiments, questions and option numbers; anything else a browser sends is dropped."""
    out: dict = {}
    for name, given in (answers.items() if isinstance(answers, dict) else []):
        known = catalog_index.LAB_QUESTIONS.get(name)
        if not known or not isinstance(given, dict):
            continue
        for q, n in given.items():
            if q in known and type(n) in (int, float) and n == int(n) and 0 <= n < known[q]:
                out.setdefault(name, {})[q] = int(n)
    return out


@anvil.server.callable(require_user=True)
def sync_lab(answers):
    """The Lab guesses of the signed-in visitor: what this browser has joins the account (the first guess stays), and the whole
    set comes back. One `tries` row per question: exhibit 'lab-<experiment>', mode '<question>:<option>'."""
    me = C.require_user()
    new = _lab_clean(answers)
    if C.rate_limited("lab", 200, 3600):
        return C.fail("Too many guesses at once. They are kept in this browser.")
    return C.ok(answers=_lab_merge(me, new))


@tables.in_transaction
def _lab_merge(me, new):
    have = _lab_answers(me)
    for name, given in new.items():
        for q, n in given.items():
            if q not in have.get(name, {}):
                app_tables.tries.add_row(user=me, exhibit="lab-" + name, mode="%s:%d" % (q, n), count=1, first=C.now(),
                                         last=C.now(), is_demo=False)
                have.setdefault(name, {})[q] = n
    return have


def _lab_answers(me):
    out: dict = {}
    for r in app_tables.tries.search(user=me):
        if (r["exhibit"] or "") not in catalog_index.LAB:
            continue
        q, _, n = (r["mode"] or "").partition(":")
        name = r["exhibit"][4:]
        if q in catalog_index.LAB_QUESTIONS.get(name, {}) and n.isdigit():
            out.setdefault(name, {}).setdefault(q, int(n))
    return out


@anvil.server.callable(require_user=True)
def admin_exhibit_stats():
    C.require_admin()
    DemoData.ensure_loaded()
    rows = []
    total: int = 0
    total_live: int = 0
    for r in app_tables.exhibit_stats.search():
        if r["exhibit"] not in catalog_index.IDS:
            continue
        sample, live, saves = int(r["sample_runs"] or 0), int(r["live_runs"] or 0), int(r["saves"] or 0)
        total += sample + live
        total_live += live
        rows.append({"id": r["exhibit"], "title": catalog_index.TITLES.get(r["exhibit"], r["exhibit"]),
                     "sample": sample, "live": live, "runs": sample + live, "saves": saves})
    rows.sort(key=lambda x: (x["runs"], x["saves"]), reverse=True)
    return C.ok(rows=rows, runs=total, live=total_live, saves=len(app_tables.saves.search(is_demo=False)))
