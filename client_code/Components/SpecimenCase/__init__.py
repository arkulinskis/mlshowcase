from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import SpecimenCaseTemplate


class SpecimenCase(SpecimenCaseTemplate):
    """The landing hero: a specimen case that cycles through exhibits, each with a small live drawing of what the
    model sees (drawn by MLX.heroCase in ml-hero.js). Without JavaScript the first exhibit's label still shows."""

    def __init__(self, **properties):
        self._inst = None
        super().__init__(**properties)

    @handle("", "show")
    def form_show(self, **event_args):
        if self._inst is None and getattr(window.MLX, "heroCase", None):
            self._inst = window.MLX.heroCase(anvil.js.get_dom_node(self.host))

    @handle("", "hide")
    def form_hide(self, **event_args):
        if self._inst is not None:
            self._inst.destroy()
            self._inst = None
