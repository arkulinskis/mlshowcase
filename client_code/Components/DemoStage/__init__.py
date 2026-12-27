from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import DemoStageTemplate


class DemoStage(DemoStageTemplate):
    """The "Try it" part of an exhibit: mounts the exhibit's JavaScript engine (ml-cam / ml-tfjs / ml-audio / ml-llm /
    ml-labs through MLX.mount) when shown, and stops it (camera, microphone, animation) when the page goes away."""

    def __init__(self, **properties):
        self._id = ""
        self.settings = ""  # from a shared link ("size-80_overlap-0"), set before the page is shown
        self._inst = None
        self._shown = False
        self._on_run = anvil.js.report_exceptions(self._ran)
        super().__init__(**properties)

    @property
    def exhibit_id(self):
        return self._id

    @exhibit_id.setter
    def exhibit_id(self, value):
        self._id = value or ""
        if self._shown:
            self._mount()

    def _mount(self):
        self._unmount()
        if self._id:
            self._inst = window.MLX.mount(anvil.js.get_dom_node(self.host), self._id, self._on_run, self.settings)

    def _unmount(self):
        if self._inst is not None:
            self._inst.destroy()
            self._inst = None

    def run_fail(self):
        """Run the exhibit's own engine with the input it gets wrong (content/_more.json) and bring it into view."""
        if self._inst is not None and self._inst.fail():
            calm = window.MLX.reduced()
            anvil.js.get_dom_node(self).scrollIntoView({"block": "start", "behavior": "auto" if calm else "smooth"})

    def _ran(self, mode):
        self.raise_event("ran", mode=str(mode or "sample"))

    @handle("", "show")
    def form_show(self, **event_args):
        self._shown = True
        self._mount()

    @handle("", "hide")
    def form_hide(self, **event_args):
        self._shown = False
        self._unmount()
