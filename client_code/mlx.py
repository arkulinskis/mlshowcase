"""The one Python door to the JavaScript side (theme/assets/ml-core.js and the engines).

The catalogue of exhibits lives in theme/assets/ml-catalog.js (built from content/*.json by tools/build_catalog.py).
Python asks for small JSON slices of it, so the pages stay quick under Skulpt:

    mlx.cards(hall=, runs=, level=, q=, ids=)  list of card dicts for Items.ExhibitCard
    mlx.exhibit(id)                             one exhibit with links (prev, next, related_cards, tours, steps ...)
    mlx.halls() / mlx.tours() / mlx.tour(id)    the halls and the guided tours
    mlx.labs() / mlx.lab(id)                    the Lab's experiments (ml-lab.js); lab_judge = what really happened
    mlx.depts() / mlx.dept(id)                  the departments (content/_more.json) with their process maps
    mlx.lang() / mlx.tr(text)                   the language, and the French for a text
    mlx.counts()                                {total, browser, pc, cloud, halls, tours}
    mlx.local_*                                 the guest bench kept in this browser
    mlx.has_key() / mlx.key_masked()            the visitor's own Claude key (kept in this browser only)
"""
import json

from anvil.js import window


def _mlx():
    return window.MLX


def _j(text):
    return json.loads(text) if text else None


def lang():
    """"en" or "fr" (theme/assets/ml-lang.js: from the address, then from what this browser chose before)."""
    return str(_mlx().lang)


def tr(text):
    """The French for a text of the interface when the visitor reads in French; the same text otherwise. Labels on a page
    are swapped by ml-lang.js on their own: this is for text that leaves the page (a brief, a caption to copy)."""
    return str(_mlx().tr(text))


def english_page(name, args):
    """True when somebody reading in French is on a page that has no French yet."""
    if lang() != "fr" or name not in ("lab", "tours", "exhibit", "profile", "auth", "admin"):
        return False
    return not (name == "exhibit" and args and _mlx().french(args[0]))


def cards(hall=None, runs=None, level=None, q=None, ids=None, dept=None):
    f = {}
    if dept:
        f["dept"] = dept
    if hall:
        f["hall"] = hall
    if runs:
        f["runs"] = runs
    if level:
        f["level"] = level
    if q:
        f["q"] = q
    if ids is not None:
        f["ids"] = list(ids)
    return _j(_mlx().cards(json.dumps(f))) or []


def card(exhibit_id):
    return _j(_mlx().card(exhibit_id))


def exhibit(exhibit_id):
    return _j(_mlx().exhibit(exhibit_id))


def depts():
    """[{id, title, line, count, href}]: the departments of the "at work" pages."""
    return _j(_mlx().depts()) or []


def dept(dept_id):
    """One department: its demos with a reason each, and one job before and after as numbered steps."""
    return _j(_mlx().dept(dept_id))


def names():
    """[(title, id)] of every exhibit, for a dropdown."""
    return [tuple(x) for x in _j(_mlx().names()) or []]


def estimate(exhibit_id):
    """The figures typed on the exhibit's page during this visit, or None: {n, hand, ai}."""
    return _j(_mlx().est.get(exhibit_id))


def set_estimate(exhibit_id, values):
    _mlx().est.set(exhibit_id, json.dumps(values))


def site():
    return _mlx().site()


def halls():
    return _j(_mlx().halls()) or []


def tours():
    return _j(_mlx().tours()) or []


def tour(tour_id):
    return _j(_mlx().tour(tour_id))


def labs():
    return _j(_mlx().lab.list()) or []


def lab(experiment_id):
    return _j(_mlx().lab.get(experiment_id))


def lab_judge(experiment_id, challenge_id):
    """{right: option number, said: one sentence}, read off the real run."""
    return _j(_mlx().lab.judge(experiment_id, challenge_id))


def lab_guess(experiment_id, challenge_id, n):
    _mlx().lab.guess(experiment_id, challenge_id, n)


def lab_progress():
    return _j(_mlx().lab.progress())


def lab_answers():
    """{experiment: {question: option number}} guessed in this browser."""
    return _j(_mlx().lab.answers()) or {}


def lab_merge(answers):
    _mlx().lab.merge(json.dumps(answers))


def counts():
    return _j(_mlx().counts()) or {}


def script(exhibit_id):
    return _j(_mlx().script(exhibit_id))


def local_bench():
    """{saved: [ids], tried: [ids]} kept in this browser for visitors who are not signed in."""
    return _j(_mlx().local.json()) or {"saved": [], "tried": []}


def local_toggle_save(exhibit_id):
    return bool(_mlx().local.toggleSave(exhibit_id))


def local_set_saved(exhibit_id, on):
    _mlx().local.setSaved(exhibit_id, bool(on))


def local_merged():
    return bool(_mlx().local.merged())


def local_mark_merged():
    _mlx().local.clearMerged()


def has_key():
    return bool(_mlx().key.has())


def key_masked():
    return _mlx().key.masked() or ""


def key_model():
    return _mlx().key.model() or ""


def copy(text):
    """Copies text; True when it worked. Anvil waits for the browser's answer, so this is a plain yes or no."""
    return bool(_mlx().copy(text))


def download(name, text):
    _mlx().download(name, text, "text/plain")
