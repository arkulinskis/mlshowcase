"""Page addresses: #name/arg1/arg2 -> a page Form (open_form), with sign-in rules.

Links in templates are plain <a href="#home">; code calls router.go("item", id).

    PAGES[name] = (who may open it, browser-tab title)   who: None = anyone, "guest" = signed out only, "user", "admin"
    NAV = the main menu (header + phone tab bar, signed-in people): (page, label, icon). At most 4.
New page: add it to PAGES, to _form() and (if it belongs in the menu) to NAV.
"""
import anvil
import anvil.js
from anvil.js import window

from . import mlx, state

PAGES = {
    "landing": (None, "Machine learning you can try"),
    "auth": ("guest", "Sign in"),
    "collection": (None, "The collection"),
    "exhibit": (None, "Exhibit"),
    "lab": (None, "The Lab"),
    "tours": (None, "Guided tours"),
    "bench": (None, "Your bench"),
    "work": (None, "At work"),
    "brief": (None, "A brief for your company"),
    "compare": (None, "Side by side"),
    "home": ("user", "Your bench"),
    "profile": ("user", "Your profile"),
    "admin": ("admin", "Admin"),
}
NAV = [("collection", "Collection", "grid"), ("lab", "Lab", "sliders"), ("tours", "Tours", "route"), ("bench", "Bench", "flask")]  # shown to everyone
APP_NAME = "ML Showcase"
_r: dict = {"after": "", "listening": False, "turn": 0}


def _form(name):
    """The page's Form class (imported when first needed, so start-up stays quick)."""
    if name == "landing":
        from .Pages.Landing import Landing
        return Landing
    if name == "auth":
        from .Pages.Auth import Auth
        return Auth
    if name == "collection":
        from .Pages.Collection import Collection
        return Collection
    if name == "exhibit":
        from .Pages.Exhibit import Exhibit
        return Exhibit
    if name == "lab":
        from .Pages.Lab import Lab
        return Lab
    if name == "tours":
        from .Pages.Tours import Tours
        return Tours
    if name in ("bench", "home"):
        from .Pages.Bench import Bench
        return Bench
    if name == "work":
        from .Pages.Work import Work
        return Work
    if name == "brief":
        from .Pages.Brief import Brief
        return Brief
    if name == "compare":
        from .Pages.Compare import Compare
        return Compare
    if name == "profile":
        from .Pages.Profile import Profile
        return Profile
    from .Pages.Admin import Admin
    return Admin


def parse(hash_text):
    h = (hash_text or "").lstrip("#").lstrip("!").lstrip("/").split("?")[0]
    parts = [window.decodeURIComponent(p) for p in h.split("/") if p]
    if parts and parts[0] in ("fr", "en"):  # the language is the first part of a French address: #fr/exhibit/translate
        parts = parts[1:]
    return (parts[0] if parts else ""), parts[1:]


def href(name, *args):
    """'#name/arg1/arg2' with every part URL-encoded (row ids contain brackets and commas)."""
    return "#" + "/".join((["fr"] if mlx.lang() == "fr" else []) + [name] + [window.encodeURIComponent(str(a)) for a in args if a not in (None, "")])


def home_page():
    return "bench" if state.me() else "landing"


def show():
    """Open the page for the current address."""
    if window.MLX.hashLang() not in ("", mlx.lang()):  # the switch, or a link in the other language: the texts load with the page
        window.MLX.setLang(window.MLX.hashLang())
        window.location.reload()
        return
    name, args = parse(window.location.hash)
    if window.MLX.hashLang() == "en" or (mlx.lang() == "fr" and name and not window.MLX.hashLang()):
        window.history.replaceState(None, "", href(name or home_page(), *args) + ("?" + window.location.hash.split("?")[1] if "?" in window.location.hash else ""))
    if name not in PAGES:
        name, args = home_page(), []
    who = PAGES[name][0]
    if name == "home":
        name = "bench"
    if who == "guest" and state.me():
        name, args = "bench", []
    elif who in ("user", "admin") and not state.me():
        _r["after"] = window.location.hash
        name, args = "auth", []
    elif who == "admin" and not state.is_admin():
        state.toast("That page is for admins only.", "error")
        name, args = "bench", []
    window.document.title = PAGES[name][1] + " · " + APP_NAME
    window.UI_READY = False
    _r["turn"] += 1
    turn = _r["turn"]
    page = _form(name)(args=args)
    if turn != _r["turn"]:  # a slow page finished after a newer one was asked for: the newer one stays
        return
    anvil.open_form(page)
    shell = getattr(page, "layout", None)
    if shell is not None and hasattr(shell, "refresh"):
        shell.refresh("bench" if name == "home" else name, args)  # Anvil reuses the layout between pages: tell it who is signed in and which page is open
    window.scrollTo(0, 0)
    window.UI_READY = True  # tests and screenshots wait for this


def go(name, *args):
    """Go to a page. Same address again = reload the page."""
    target = href(name, *args)
    if window.location.hash == target:
        show()
    else:
        window.location.hash = target


def replace(name, *args):
    """Change the address without opening anything (a page that switches its own view)."""
    window.history.replaceState(None, "", href(name, *args))


def after_sign_in():
    """Where to go once someone signs in: the page they were heading for, or home."""
    target = _r["after"]
    _r["after"] = ""
    if target and target != window.location.hash:
        window.location.hash = target
    else:
        go("bench")


def remember_after(target):
    _r["after"] = target


def _on_hash(event):
    show()


def start():
    if not _r["listening"]:
        window.addEventListener("hashchange", anvil.js.report_exceptions(_on_hash))
        _r["listening"] = True
    show()
