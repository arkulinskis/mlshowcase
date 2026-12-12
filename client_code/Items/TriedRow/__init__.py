from anvil import *

from ._anvil_designer import TriedRowTemplate
from ... import state


class TriedRow(TriedRowTemplate):
    """An exhibit you have tried, on the Bench. item = {id, title, icon, how, href}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self, "href", self.item.get("href") or "#collection")
        self.icon.classes.add("ic-" + (self.item.get("icon") or "sparkle"))
