from anvil import *

from ._anvil_designer import ExhibitCardTemplate
from ... import state


class ExhibitCard(ExhibitCardTemplate):
    """One exhibit as an open row, led by the question it answers (Collection, Bench, Landing, related exhibits). item = a card dict from mlx.cards():
    {id, no_text, ask, title, tagline, hall_title, icon, runs, runs_label, level, level_label, href, saved, tried}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        state.set_attr(self, "href", i.get("href") or "#exhibit/" + i.get("id", ""))
        state.set_attr(self, "data-runs", i.get("runs") or "")
        self.hall_icon.classes.add("ic-" + (i.get("icon") or "sparkle"))
        self.saved_mark.visible = bool(i.get("saved"))
        self.tried.visible = bool(i.get("tried"))
