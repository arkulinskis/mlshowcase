from anvil import *

from ._anvil_designer import CompareColTemplate
from ... import mlx, state, worth


class CompareCol(CompareColTemplate):
    """One demo on the compare page. item = {id, slot, names}; choosing another one raises "x-swap" on the panel."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.pick.items = self.item["names"]
        self.pick.selected_value = self.item["id"]
        state.set_control_attr(self.pick, "aria-label", "Demo %d" % (self.item["slot"] + 1))
        e = mlx.exhibit(self.item["id"])
        self.title.text = e["title"]
        state.set_attr(self.link, "href", "#exhibit/" + e["id"])
        self.tagline.text = e["tagline"]
        self.runs.text = e["runs_label"]
        self.cost.text = e["cost"]["line"] + "."
        self.hw.text = worth.cap(e["cost"]["hw"]) + "."
        self.privacy.text = e["privacy"]
        self.wrong.text = e["fail"]["t"] + ". " + e["fail"]["got"]
        self.fix.text = e["fail"]["fix"]
        v = mlx.estimate(e["id"]) or e["est"]
        self.saves.text = "%s %s a week: %s" % (worth.num(v["n"]), e["est"]["unit"], worth.saved(v["n"], v["hand"], v["ai"], e["est"]["redo"])["answer"].lower())
        self.setup.text = (e.get("install") or {}).get("time") or ""
        state.set_attr(self.brief_link, "href", "#brief/" + e["id"])

    @handle("pick", "change")
    def pick_change(self, **event_args):
        self.parent.raise_event("x-swap", slot=self.item["slot"], id=self.pick.selected_value)
