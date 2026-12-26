from anvil import *

from ._anvil_designer import TermRowTemplate


class TermRow(TermRowTemplate):
    """A word and what it means in this experiment. item = {term, text}."""

    def __init__(self, **properties):
        super().__init__(**properties)
