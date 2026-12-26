from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import LabHeroTemplate


class LabHero(LabHeroTemplate):
    """The landing hero: the Lab's first experiment as a 3D landscape (MLX.labHero in ml-nd.js). Three step sizes, three real
    runs. Without JavaScript or WebGL the drawn landscape stays."""

    def __init__(self, **properties):
        self._inst = None
        super().__init__(**properties)

    @handle("", "show")
    def form_show(self, **event_args):
        if self._inst is None:
            self._inst = window.MLX.labHero(anvil.js.get_dom_node(self.host))

    @handle("", "hide")
    def form_hide(self, **event_args):
        if self._inst is not None:
            self._inst.destroy()
            self._inst = None
