from anvil import *

from ._anvil_designer import InstallStepTemplate
from ... import mlx, state


class InstallStep(InstallStepTemplate):
    """One install step; the command (if any) has a Copy button. item = {n, t, code}."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.code_box.visible = bool(self.item.get("code"))
        state.set_attr(self.copy_button, "aria-label", "Copy the command for step %s" % self.item.get("n"))

    @handle("copy_button", "click")
    def copy_button_click(self, **event_args):
        def done(ok):
            state.toast("Copied" if ok else "Copy did not work here: select the text instead.", "ok" if ok else "error")
        mlx.copy(self.item.get("code") or "").then(done)
