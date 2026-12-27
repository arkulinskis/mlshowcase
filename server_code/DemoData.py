"""Demo content, so Admin never looks empty. Loaded automatically the first time an admin opens the exhibit stats
(ensure_loaded), removed or reloaded from Admin -> Demo data. Removing it is remembered: it doesn't come back.

Demo visitors have is_demo=True and @example.com emails; they can't sign in (no password). Their saves and tries are
flagged is_demo=True and are never added to the public exhibit counters, so removing them leaves real data alone.
"""
import datetime as dt

import anvil.tables as tables
from anvil.tables import app_tables

from . import common as C
from . import catalog_index

DEMO_USERS = [
    ("Maya Chen", "maya.demo@example.com", ["face-mesh", "read-aloud", "receipt-reader", "meaning-search"],
     ["face-mesh", "pose-coach", "read-aloud", "receipt-reader", "meaning-search", "reply-drafter"]),
    ("Theo Martin", "theo.demo@example.com", ["hybrid-search", "judge-calibration"],
     ["hybrid-search", "chunking", "judge-calibration", "token-costs", "injection-guard", "rag-citations"]),
    ("Ines Ozola", "ines.demo@example.com", ["voice-casting"],
     ["voice-casting", "emotion-dial", "lip-sync", "hum-to-notes"]),
    ("Kwame Mensah-Oyelaran-Whitfield", "kwame.demo@example.com", [], ["browser-check"]),
]
# Tables that hold demo rows (each has an is_demo column). Children before parents.
DEMO_TABLES = ["saves", "tries"]


def state():
    return C.get_setting("demo", "never")  # "never" | "loaded" | "removed"


def ensure_loaded():
    """Loads the demo once, unless an admin removed it."""
    if state() == "never":
        _first_load()


@tables.in_transaction
def _first_load():
    """Two admins can open the stats for the first time at the same moment: only one of them loads the demo."""
    if state() == "never":
        load()


def load():
    remove(remember=False)
    stamp = C.now()
    for n, (name, email, saved, tried) in enumerate(DEMO_USERS):
        u = app_tables.users.get(email=email) or app_tables.users.add_row(email=email, enabled=False)
        u.update(display_name=name, is_demo=True, signed_up=stamp - dt.timedelta(days=20 + n * 3))
        for i, x in enumerate(saved):
            if x in catalog_index.IDS:
                app_tables.saves.add_row(user=u, exhibit=x, created=stamp - dt.timedelta(hours=6 * i + n),
                                         is_demo=True)
        for i, x in enumerate(tried):
            if x in catalog_index.IDS:
                when = stamp - dt.timedelta(hours=3 * i + n * 5)
                app_tables.tries.add_row(user=u, exhibit=x, mode="live" if i % 2 else "sample", count=1 + i % 3,
                                         first=when, last=when, is_demo=True)
    C.set_setting("demo", "loaded")
    return counts()


def remove(remember=True):
    for name in DEMO_TABLES:
        for r in getattr(app_tables, name).search(is_demo=True):
            r.delete()
    for u in app_tables.users.search(is_demo=True):
        u.delete()
    if remember:
        C.set_setting("demo", "removed")
    return counts()


def counts():
    out = {"users": len(app_tables.users.search(is_demo=True))}
    for name in DEMO_TABLES:
        out[name] = len(getattr(app_tables, name).search(is_demo=True))
    return out
