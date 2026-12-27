from anvil import *

from ._anvil_designer import WhyCardTemplate
from ... import state


class WhyCard(WhyCardTemplate):
    """One demo on a department page with the reason it is there. item = a card (mlx.card) + why."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self, "href", self.item["href"])
        self.icon.classes.add("ic-" + self.item["icon"])
