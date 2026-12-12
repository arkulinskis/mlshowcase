from anvil import *

from ._anvil_designer import StatRowTemplate
from ... import state


class StatRow(StatRowTemplate):
    """Admin, Exhibits tab: one exhibit's sample runs, live runs and saves. item = {id, title, sample, live, saves}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self.title_link, "href", "#exhibit/" + self.item["id"])
