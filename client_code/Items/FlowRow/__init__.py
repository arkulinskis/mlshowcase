from anvil import *

from ._anvil_designer import FlowRowTemplate


class FlowRow(FlowRowTemplate):
    """One step of a process map as a numbered line. item = {n, t, who, who_text, min}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.classes.add("mo-step-" + self.item["who"])
        self.who.text = self.item["who_text"] + (", " + self.item["min"] if self.item["min"] else "")
