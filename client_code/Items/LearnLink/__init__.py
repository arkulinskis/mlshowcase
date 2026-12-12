from anvil import *

from ._anvil_designer import LearnLinkTemplate
from ... import state


class LearnLink(LearnLinkTemplate):
    """A link to learn more (docs, a repo, a paper, a model card, a course). item = {title, url, kind_label, host}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        state.set_attr(self, "href", self.item.get("url") or "#")
