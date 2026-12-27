import datetime

from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import ShellTemplate
from ... import auth, mlx, router, state

THEMES = ["auto", "light", "dark"]


class Shell(ShellTemplate):
    """The frame around every page: header (menu for members, Sign in / Get started for visitors), the account menu,
    the footer and the phone tab bar. Pages use it with <anvil-form layout="ML_Showcase.Layouts.Shell">.

    Anvil keeps ONE Shell while pages come and go (open_form only swaps the "content" slot when the layout matches),
    so everything that depends on who is signed in or which page is open is drawn in refresh(), which router.show()
    calls after every page change. Never only in __init__."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.copyright_label.text = "© %d ML Showcase" % datetime.date.today().year
        self._outside = anvil.js.report_exceptions(self._close_menu_outside)
        self._keys = anvil.js.report_exceptions(self._key)
        self.refresh("")

    def refresh(self, page, args=()):
        me = state.me()
        fr = mlx.lang() == "fr"
        here = [page] + [window.encodeURIComponent(str(a)) for a in args] if page else ["landing"]
        for link in (self.lang_link, self.lang_foot):
            state.set_attr(link, "href", "#%s/%s" % ("en" if fr else "fr", "/".join(here)))
            state.set_attr(link, "lang", "en" if fr else "fr")
            state.set_attr(link, "hreflang", "en" if fr else "fr")
        anvil.js.get_dom_node(self.lang_link).textContent = "EN" if fr else "FR"
        anvil.js.get_dom_node(self.lang_foot).textContent = "Read in English" if fr else "Lire en français"
        state.set_attr(self.lang_link, "aria-label", "EN: read in English" if fr else "FR : lire en français")
        self.english_note.visible = mlx.english_page(page, args)
        state.set_attr(self.main, "lang", "en" if self.english_note.visible else None)
        self.classes.update({"signed-in": bool(me), "signed-out": not me})
        self.member_actions.visible = bool(me)
        self.guest_actions.visible = not me and page != "auth"
        self.tabbar.visible = page not in ("auth",)
        self.tab_profile.visible = bool(me)
        self.menu.visible = False
        state.set_attr(self.brand, "href", "#landing")
        links = [{"page": p, "label": label, "icon": icon, "on": p == page or (p == "collection" and page in ("exhibit", "work", "brief", "compare"))}
                 for p, label, icon in router.NAV]
        self.nav_panel.items = links
        self.tab_panel.items = links
        self.tab_profile.classes["on"] = page == "profile"
        if me:
            self.avatar_button.text = state.initials(me.get("name"))
            self.menu_name.text = me.get("name") or ""
            self.menu_email.text = me.get("email") or ""
            self.admin_link.visible = bool(me.get("is_admin"))
        self._show_theme()

    # ---- account menu
    @handle("avatar_button", "click")
    def avatar_button_click(self, **event_args):
        self.menu.visible = not self.menu.visible

    def _close_menu_outside(self, event):
        if self.menu.visible and not event.target.closest(".anvil-role-avatar, .ui-menu .ui-seg"):
            self.menu.visible = False

    def _key(self, event):
        # Chrome autofill fires "keydown" as a plain Event with no key
        if getattr(event, "key", None) == "Escape":
            self.menu.visible = False

    @handle("", "show")
    def form_show(self, **event_args):
        window.document.addEventListener("click", self._outside, True)
        window.document.addEventListener("keydown", self._keys)

    @handle("", "hide")
    def form_hide(self, **event_args):
        window.document.removeEventListener("click", self._outside, True)
        window.document.removeEventListener("keydown", self._keys)

    def theme_click(self, event):
        state.set_theme(event.currentTarget.getAttribute("data-theme-set"))
        self._show_theme()

    def _show_theme(self):
        t = state.theme()
        for name, el in zip(THEMES, [self.theme_auto, self.theme_light, self.theme_dark]):
            el.classes["on"] = name == t

    def feedback_click(self, event):
        self.menu.visible = False
        state.feedback()

    def sign_out_click(self, event):
        auth.sign_out()
        state.toast("Signed out. See you soon!")
        router.go("landing")
