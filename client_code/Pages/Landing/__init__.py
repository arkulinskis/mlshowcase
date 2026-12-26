from anvil import *

from ._anvil_designer import LandingTemplate
from ... import mlx, state

# The app's video on the Addanapp YouTube channel (APP_MAKER/youtube/manifest.json), shown in the Watch section.
YT_VIDEO = "a-65v9RsDbE"
# The step-by-step how-to video (APP_MAKER/youtube/watch_both.py), the second frame in the Watch section.
YT_HOWTO = "HaIMIUtx5jk"
PICKS = ["face-mesh", "remove-background", "voice-casting", "receipt-reader", "meaning-search", "hum-to-notes"]


class Landing(LandingTemplate):
    """#landing, the front page (Persuade): a model learning as the hero (LabHero), the Lab's six experiments, six
    questions, the ten halls with the specimen case, how a visit works, the honest labels, the tours, the FAQ and the videos. Static copy lives in the template."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        me = state.me()
        self.guest_cta.visible = not me
        self.member_cta.visible = bool(me)
        self.lab_panel.items = mlx.labs()
        self.halls_panel.items = mlx.halls()
        self.picks_panel.items = mlx.cards(ids=PICKS)
        self.tours_panel.items = mlx.tours()
        self.dom_nodes["yt_cover"].addEventListener("click", self._play)
        self.dom_nodes["yt_cover_howto"].addEventListener("click", self._play_howto)

    def _play(self, event):
        """Swap the video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self._embed("yt_frame", YT_VIDEO, "ML Showcase video")

    def _play_howto(self, event):
        """Swap the how-to video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self._embed("yt_frame_howto", YT_HOWTO, "ML Showcase how-to video")

    def _embed(self, node, video_id, title):
        self.dom_nodes[node].innerHTML = (
            '<iframe src="https://www.youtube-nocookie.com/embed/' + video_id + '?autoplay=1&rel=0&playsinline=1" '
            'title="' + title + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')
