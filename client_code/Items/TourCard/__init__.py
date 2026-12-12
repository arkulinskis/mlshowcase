from anvil import *

from ._anvil_designer import TourCardTemplate
from ... import state


class TourCard(TourCardTemplate):
    """A guided tour. item = {id, title, line, icon, count_text, firsts, href}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self, "href", self.item.get("href") or "#tours")
        self.icon.classes.add("ic-" + (self.item.get("icon") or "route"))
