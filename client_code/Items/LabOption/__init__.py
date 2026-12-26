from anvil import *

from ._anvil_designer import LabOptionTemplate
from ... import state


class LabOption(LabOptionTemplate):
    """One possible answer to a Lab question. item = {n, text, mark}: mark is "" (still open), "right", "wrong" (the visitor's
    guess, not what happened) or "rest". Raises "x-pick" (n) on its RepeatingPanel."""

    def __init__(self, **properties):
        super().__init__(**properties)
        mark = self.item.get("mark") or ""
        self.classes["is-right"] = mark == "right"
        self.classes["is-wrong"] = mark == "wrong"
        self.note.text = {"right": "This happened", "wrong": "Your guess"}.get(mark, "")
        if mark == "right" and self.item.get("mine"):
            self.note.text = "Your guess, and it happened"
        self.note.visible = bool(self.note.text)
        if mark:
            state.set_attr(self, "disabled", "")

    def pick_click(self, event):
        self.parent.raise_event("x-pick", n=self.item["n"])
