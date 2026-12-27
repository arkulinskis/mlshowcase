from anvil import *
from anvil.js import window

from ._anvil_designer import ExhibitTemplate
from ... import mlx, router, state

KIND = {"docs": "Docs", "repo": "Code", "paper": "Paper", "model": "Model", "course": "Course", "article": "Article"}
WHERE = {"browser": "Your browser, nothing to install", "python": "Your PC, with Python", "app": "A desktop app",
         "node": "Your PC, with Node.js"}
NEEDS = {"camera": "Uses your camera", "microphone": "Uses your microphone", "key": "Live runs need a Claude key"}
TABS = ["how", "install", "work", "learn", "privacy"]


class Exhibit(ExhibitTemplate):
    """#exhibit/<id>[/<settings>]: the label (what it is, where it runs), Try it (the live demo with a saved sample run), the
    chore it removes, what it gets wrong (a real failure, run in the stage), how it works, how to install it at home, what
    it is worth and costs at work, where to learn more and the privacy note."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.ex_id = args[0] if args else ""
        self.ex = mlx.exhibit(self.ex_id) if self.ex_id else None
        self.ran_modes = set()
        found = bool(self.ex)
        for c in (self.label_card, self.story_box, self.tabs_box, self.related_box, self.panel_how, self.panel_install, self.panel_work, self.panel_learn, self.wrong,
                  self.panel_privacy, self.prev_link, self.next_link):
            c.visible = found
        self.missing_box.visible = not found
        if not found:
            window.document.title = "Not found · ML Showcase"
            self.stage.visible = False
            return
        e = self.ex
        window.document.title = e["title"] + " · ML Showcase"
        state.set_attr(self.back_link, "href", "#collection/" + e["hall"])
        self.back_text.text = e["hall_title"]
        self.no.text = e["no_text"]
        self.hall.text = e["hall_title"]
        self.hall_icon.classes.add("ic-" + e["icon"])
        self.title.text = e["title"]
        state.heading(self.title, 1)
        self.ask.text = e.get("ask") or ""
        self.tagline.text = e.get("tagline") or ""
        self.lab_box.visible = bool(e.get("lab"))
        self.lab_panel.items = e.get("lab") or []
        self.runs.text = e["runs_label"]
        self.level.text = e["level_label"]
        self.size.text = e.get("size") or ""
        self.size.visible = bool(e.get("size"))
        needs = [NEEDS[n] for n in e.get("needs") or [] if n in NEEDS]
        self.needs.text = " · ".join(needs)
        self.needs.visible = bool(needs)
        self.key_button.visible = e.get("engine") == "llm"
        self._key_label()
        self.stage.settings = args[1] if len(args) > 1 else ""
        self.stage.exhibit_id = e["id"]
        self.cost_line.text = e["cost"]["line"] + ". Needs " + e["cost"]["hw"] + "."
        state.set_attr(self.brief_link, "href", "#brief/" + e["id"])
        self.wrong.show(e["fail"], e["title"])
        self.at_work.show(e)
        self.chore.text = e.get("chore") or ""
        self.before.text = e.get("before") or ""
        self.after.text = e.get("after") or ""
        self.story.text = e.get("story") or ""
        self.uses_panel.items = [{"text": t} for t in e.get("uses") or []]
        self.tips_panel.items = [{"text": t} for t in e.get("tips") or []]
        self.tech.text = e.get("tech") or ""
        self.steps_panel.items = e.get("steps") or []
        ins = e.get("install") or {}
        self.where.text = WHERE.get(ins.get("where"), ins.get("where") or "")
        self.hardware.text = ins.get("hardware") or ""
        self.setup_time.text = ins.get("time") or ""
        self.install_panel.items = e.get("install_steps") or []
        script = ins.get("script") or {}
        self.script_box.visible = bool(script.get("code"))
        self.script_name.text = script.get("file") or ""
        self.script_code.text = script.get("code") or ""
        self.learn_panel.items = [{"title": l["title"], "url": l["url"], "kind_label": KIND.get(l.get("kind"), "Link"),
                                   "host": self._host(l["url"])} for l in e.get("learn") or []]
        course = e.get("aiexpert") or None
        self.course_link.visible = bool(course)
        if course:
            state.set_attr(self.course_link, "href", course["url"])
            self.course_title.text = course["title"]
        tours = e.get("tours") or []
        self.tours_box.visible = bool(tours)
        self.tour_panel.items = [{"id": t["id"], "title": t["title"], "icon": "route", "count": "", "href": t["href"]}
                                 for t in tours]
        self.privacy.text = e.get("privacy") or ""
        rel = e.get("related_cards") or []
        self.related_box.visible = bool(rel)
        self.related_panel.items = rel
        for link, label, card in ((self.prev_link, self.prev_title, e.get("prev")), (self.next_link, self.next_title, e.get("next"))):
            link.visible = bool(card)
            if card:
                state.set_attr(link, "href", card["href"])
                label.text = card["title"]
        self._tab("how")
        self._saved = mlx.local_bench()["saved"].count(e["id"]) > 0 if not state.me() else False
        self._show_saved()
        self._load_counts()

    @staticmethod
    def _host(url):
        h = (url or "").split("//")[-1].split("/")[0]
        return h[4:] if h.startswith("www.") else h

    def _key_label(self):
        self.key_button.text = "Claude key: " + mlx.key_masked() if mlx.has_key() else "Add a Claude key"

    def _load_counts(self):
        r = state.call_quiet("exhibit_info", self.ex_id)
        if isinstance(r, dict) and r.get("ok"):
            if state.me():
                self._saved = bool(r.get("saved"))
                self._show_saved()
            runs, saves = r.get("runs") or 0, r.get("saves") or 0
            tried = ("Tried %d time%s" % (runs, "" if runs == 1 else "s")) if runs else "Not tried yet"
            self.counts.text = tried + ((" · saved by %d" % saves) if saves else "")
        else:
            self.counts.text = ""

    def _show_saved(self):
        self.save_button.text = "Saved to your bench" if self._saved else "Save to my bench"
        self.save_button.role = ["btn", "btn-primary", "ic-bookmark"] if self._saved else ["btn", "ic-bookmark"]
        state.set_control_attr(self.save_button, "aria-pressed", "true" if self._saved else "false")

    def _tab(self, name):
        for t, btn, panel in zip(TABS, (self.tab_how, self.tab_install, self.tab_work, self.tab_learn, self.tab_privacy),
                                 (self.panel_how, self.panel_install, self.panel_work, self.panel_learn, self.panel_privacy)):
            on = t == name
            btn.classes["on"] = on
            state.set_attr(btn, "aria-selected", "true" if on else "false")
            panel.visible = on

    def tab_click(self, event):
        self._tab(event.currentTarget.getAttribute("data-tab"))

    @handle("stage", "ran")
    def stage_ran(self, mode="sample", **event_args):
        if mode in self.ran_modes:
            return
        self.ran_modes.add(mode)
        state.call_quiet("record_run", self.ex_id, mode)

    @handle("wrong", "run")
    def wrong_run(self, **event_args):
        self.stage.run_fail()

    @handle("save_button", "click")
    def save_button_click(self, **event_args):
        if state.me():
            r = state.call("toggle_save", self.ex_id)
            if not r:
                return
            self._saved = bool(r.get("saved"))
        else:
            self._saved = mlx.local_toggle_save(self.ex_id)
        self._show_saved()
        state.toast("Saved to your bench" if self._saved else "Taken off your bench", "ok")

    @handle("key_button", "click")
    def key_button_click(self, **event_args):
        from ...Dialogs.KeySettings import KeySettings
        alert(KeySettings(), buttons=[], large=True, dismissible=True)
        self._key_label()

    @handle("copy_script", "click")
    def copy_script_click(self, **event_args):
        ok = mlx.copy(self.script_code.text or "")
        state.toast("Copied the script" if ok else "Copy did not work here: select the text instead.", "ok" if ok else "error")

    @handle("download_script", "click")
    def download_script_click(self, **event_args):
        mlx.download(self.script_name.text or "script.txt", self.script_code.text or "")
