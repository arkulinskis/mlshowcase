from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import KeySettingsTemplate


class KeySettings(KeySettingsTemplate):
    """Save, test or forget the visitor's own Anthropic key and pick the model. The key stays in this browser
    (localStorage) and goes only to api.anthropic.com. Open with alert(KeySettings(), buttons=[], large=True)."""

    def __init__(self, **properties):
        super().__init__(**properties)

    @handle("", "show")
    def form_show(self, **event_args):
        window.MLX.keyPanel(anvil.js.get_dom_node(self.host), None)

    @handle("close_button", "click")
    def close_button_click(self, **event_args):
        self.raise_event("x-close-alert", value=True)
