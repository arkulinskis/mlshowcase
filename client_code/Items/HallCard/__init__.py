from anvil import *

from ._anvil_designer import HallCardTemplate
from ... import state


class HallCard(HallCardTemplate):
    """A hall of the collection, as a ruled row with its count. item = {id, title, line, icon, count_text, href}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self, "href", self.item.get("href") or "#collection")
        self.icon.classes.add("ic-" + (self.item.get("icon") or "grid"))
