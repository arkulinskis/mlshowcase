from anvil import *

from ._anvil_designer import StepRowTemplate


class StepRow(StepRowTemplate):
    """One step of "How it works". item = {n, t, d}."""

    def __init__(self, **properties):
        super().__init__(**properties)
