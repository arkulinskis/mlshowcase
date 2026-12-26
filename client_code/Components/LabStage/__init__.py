from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import LabStageTemplate


class LabStage(LabStageTemplate):
    """The picture, the dials and the numbers of one Lab experiment (drawn by MLX.labStage in ml-nd.js, computed in ml-lab.js).
    open(id, settings, kept) before or after it is shown; play(settings, kept) replays it with other settings.
    Raises "changed" (settings, kept) when the visitor moves a dial. Settings are the short text used in links."""

    def __init__(self, **properties):
        self._id, self._set, self._vs = "", "", ""
        self._inst = None
        self._shown = False
        self._on_change = anvil.js.report_exceptions(self._changed)
        super().__init__(**properties)

    def open(self, experiment_id, settings="", kept=""):
        self._id, self._set, self._vs = experiment_id, settings, kept
        if self._shown:
            self._mount()

    def play(self, settings, kept=""):
        self._set, self._vs = settings, kept
        if self._inst is not None:
            self._inst.show(settings, kept)

    def scroll_here(self):
        """After a guess: on a phone the picture is above the questions, on a low laptop screen the answer can end up
        below the edge. In both cases put the picture right under the header."""
        node = anvil.js.get_dom_node(self.host)
        quiz = window.document.querySelector(".lab-quiz")
        if window.innerWidth < 900 or (quiz and quiz.getBoundingClientRect().bottom > window.innerHeight):
            node.scrollIntoView({"behavior": "auto" if window.MLX.reduced() else "smooth", "block": "start"})

    def _mount(self):
        self._unmount()
        if self._id:
            self._inst = window.MLX.labStage(anvil.js.get_dom_node(self.host), self._id, self._set, self._vs, self._on_change)

    def _unmount(self):
        if self._inst is not None:
            self._inst.destroy()
            self._inst = None

    def _changed(self, settings, kept):
        self._set, self._vs = str(settings or ""), str(kept or "")
        self.raise_event("changed", settings=self._set, kept=self._vs)

    @handle("", "show")
    def form_show(self, **event_args):
        self._shown = True
        self._mount()

    @handle("", "hide")
    def form_hide(self, **event_args):
        self._shown = False
        self._unmount()
