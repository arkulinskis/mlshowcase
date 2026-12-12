from anvil import *

from ._anvil_designer import LandingTemplate
from ... import mlx, state

PICKS = ["face-mesh", "remove-background", "voice-casting", "receipt-reader", "meaning-search", "hum-to-notes"]


class Landing(LandingTemplate):
    """#landing, the front page (Persuade): the specimen case hero, the ten halls, how a visit works, six picks,
    the honest labels, the tours and the FAQ. Static copy lives in the template."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        me = state.me()
        self.guest_cta.visible = not me
        self.member_cta.visible = bool(me)
        self.halls_panel.items = mlx.halls()
        self.picks_panel.items = mlx.cards(ids=PICKS)
        self.tours_panel.items = mlx.tours()
