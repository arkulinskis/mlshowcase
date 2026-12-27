from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import AtWorkTemplate
from ... import mlx, router, state, worth


class AtWork(AtWorkTemplate):
    """The "At work" tab of an exhibit: three questions that give a rough range of time saved (the sums are shown, see
    worth.py), what a run costs with its source and date, and a 20 second silent clip to show somebody."""

    def __init__(self, **properties):
        self.ex: dict = {}
        self._stop = None
        super().__init__(**properties)

    def show(self, e):
        self.ex = e
        est, mine = e["est"], mlx.estimate(e["id"]) or {}
        self.n_label.text = worth.cap(est["unit"]) + ", in a week"
        for box, key, label in ((self.n_box, "n", self.n_label), (self.hand_box, "hand", self.hand_label), (self.ai_box, "ai", self.ai_label)):
            box.text = worth.num(mine.get(key, est[key]))
            state.set_control_attr(box, "aria-label", label.text)
            state.set_control_attr(box, "min", "0")
            state.set_control_attr(box, "step", "any")
        self._sum()
        c = e["cost"]
        self.cost_line.text = c["line"]
        self.hardware.text = "Needs " + c["hw"] + "."
        self.cost_maths.text = c["maths"]
        self.cost_maths.visible = bool(c["maths"])
        self.cost_note.text = c["note"]
        self.cost_note.visible = bool(c["note"])
        self.cost_src_box.visible = bool(c["src"])
        self.cost_src.text = c["src"]
        state.set_attr(self.cost_link, "href", c["url"] or "#")
        clip = e.get("clip")
        self.clip_box.visible = bool(clip)
        self.clip_link.visible = bool(clip)
        can = bool(window.MLX.canRecord())
        self.no_clip.visible = not clip and can
        self.record_button.visible = not clip and can
        self.record_status.visible = False
        if clip:
            state.set_attr(self.clip, "poster", clip["poster"])
            state.set_attr(self.clip, "src", clip["file"])
            state.set_attr(self.clip_link, "href", clip["file"])
            self.clip_caption.text = clip["caption"]

    def _sum(self):
        v = {}
        for key, box in (("n", self.n_box), ("hand", self.hand_box), ("ai", self.ai_box)):
            v[key] = worth.read(box.text)
        r = worth.saved(v["n"], v["hand"], v["ai"], self.ex["est"]["redo"])
        self.answer.text = r["answer"]
        self.maths.text = r["maths"]
        self.warn.text = "Rough. The starting numbers are our guesses, not measurements, so type your own. The careful sum lets checking take half as long again and does %d%% by hand anyway." % self.ex["est"]["redo"]
        if None not in v.values():
            mlx.set_estimate(self.ex["id"], v)

    @handle("n_box", "change")
    @handle("hand_box", "change")
    @handle("ai_box", "change")
    def boxes_change(self, **event_args):
        self._sum()

    @handle("copy_button", "click")
    def copy_button_click(self, **event_args):
        clip = self.ex.get("clip") or {}
        words = clip.get("caption") or self.ex["tagline"]
        ok = mlx.copy(words + "\n" + mlx.site() + router.href("exhibit", self.ex["id"]))
        state.toast("Copied the caption and the link" if ok else "Copy did not work here.", "ok" if ok else "error")

    @handle("record_button", "click")
    def record_button_click(self, **event_args):
        if self._stop is not None:
            self._stop()
            return
        self.record_status.visible = True
        self.record_status.text = "Choose this tab in the box your browser opens."
        self.record_button.text = "Stop recording"
        self._stop = window.MLX.record("ml-showcase-" + self.ex["id"], 20, anvil.js.report_exceptions(self._tell), anvil.js.report_exceptions(self._done))
        stage = window.document.querySelector(".mx-try")
        if stage is not None:
            stage.scrollIntoView({"block": "start"})

    def _tell(self, text):
        self.record_status.text = text
        if text.startswith("Saved") or text.startswith("This browser") or text.startswith("Recording was"):
            state.toast(text, "ok" if text.startswith("Saved") else "error")

    def _done(self):
        self._stop = None
        self.record_button.text = "Record this demo"

    @handle("", "hide")
    def form_hide(self, **event_args):
        if self._stop is not None:
            self._stop()
