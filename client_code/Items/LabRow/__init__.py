from anvil import *

from ._anvil_designer import LabRowTemplate
from ... import state


class LabRow(LabRowTemplate):
    """One experiment in the Lab's path (Lab, Landing, Bench, exhibit pages). item = {n, title, ask, icon, status, done, total, href}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        i = self.item
        state.set_attr(self, "href", i.get("href") or "#lab")
        self.icon.classes.add("ic-" + (i.get("icon") or "sliders"))
        self.classes["done"] = bool(i.get("total")) and i.get("done", 0) >= i["total"]
