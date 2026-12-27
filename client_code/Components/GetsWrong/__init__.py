from anvil import *

from ._anvil_designer import GetsWrongTemplate
from ... import state


class GetsWrong(GetsWrongTemplate):
    """The "What it gets wrong" part of an exhibit: one real failure (content/_more.json, "fail"), why it happens and what
    people do about it. If the demo can be run with that input, the button does it (event "run"); if not, the recording
    is shown and the text says where it was made."""

    def __init__(self, **properties):
        super().__init__(**properties)

    def show(self, f, title):
        """f = the exhibit's fail entry: {t, input, got, why, fix, live, rec, img, alt, credit_text, audio, src}."""
        self.headline.text = f["t"]
        state.heading(self.headline, 3)
        self.given.text = f["input"]
        self.got.text = f["got"]
        self.why.text = f["why"]
        self.fix.text = f["fix"]
        src = f.get("src")
        self.src_box.visible = bool(src)
        if src:
            self.src_text.text = src[0]
            state.set_attr(self.src_link, "href", src[1])
        self.image_box.visible = bool(f.get("img"))
        if f.get("img"):
            state.set_attr(self.image, "src", "_/theme/" + f["img"])
            state.set_attr(self.image, "alt", f.get("alt") or "")
            self.image_credit.text = f.get("credit_text") or ""
        self.audio.visible = bool(f.get("audio"))
        if f.get("audio"):
            state.set_attr(self.audio, "src", "_/theme/" + f["audio"])
        self.run_button.visible = bool(f.get("live"))
        if f.get("rec"):
            self.how.text = "Recorded, not live: " + f["rec"]
        elif f.get("saved"):
            self.how.text = "Shows the answer we recorded. With your own key you can send the same words again; the answer can differ."
        else:
            self.how.text = "Runs in the demo above, now, on this device."

    @handle("run_button", "click")
    def run_button_click(self, **event_args):
        self.raise_event("run")
