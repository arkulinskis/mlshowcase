from anvil import *

from ._anvil_designer import TourStopTemplate
from ... import state


class TourStop(TourStopTemplate):
    """One stop on a tour: when in the day (or Stop n), the exhibit and why it is on the route.
    item = a card dict plus {when, note, stop}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self.link, "href", self.item.get("href") or "#collection")
        self.tried.visible = bool(self.item.get("tried"))
