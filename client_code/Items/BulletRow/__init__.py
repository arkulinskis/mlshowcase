from anvil import *

from ._anvil_designer import BulletRowTemplate


class BulletRow(BulletRowTemplate):
    """One line of a bulleted list (uses, tips). item = {text}."""

    def __init__(self, **properties):
        super().__init__(**properties)
