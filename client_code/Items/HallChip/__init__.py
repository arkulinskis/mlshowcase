from anvil import *

from ._anvil_designer import HallChipTemplate
from ... import state


class HallChip(HallChipTemplate):
    """A hall filter on the Collection page. item = {id, title, icon, count, href, on}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        state.set_attr(self, "href", i.get("href") or "#collection")
        state.set_attr(self, "aria-current", "page" if i.get("on") else None)
        self.icon.classes.add("ic-" + (i.get("icon") or "grid"))
        self.classes["on"] = bool(i.get("on"))
