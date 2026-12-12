from anvil import *

from ._anvil_designer import BenchTemplate
from ... import mlx, state

SUGGEST = ["face-mesh", "remove-background", "receipt-reader", "voice-casting", "meaning-search", "hum-to-notes",
           "live-captions", "will-it-fit", "trip-agent", "rag-citations"]


class Bench(BenchTemplate):
    """#bench (and #home for members): what you saved and tried, what to try next and your Claude key. Members get
    it from the server (and the first visit adds what they did as a guest in this browser); guests get this browser's
    copy and a nudge to make an account."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.heading, 1)
        me = state.me()
        self.signup_link.visible = not me
        local = mlx.local_bench()
        saved, tried, live = local["saved"], [{"id": x, "sample": 1, "live": 0} for x in local["tried"]], 0
        if me:
            if not mlx.local_merged() and (local["saved"] or local["tried"]):
                if state.call("merge_guest_bench", local["saved"], local["tried"]):
                    mlx.local_mark_merged()
            r = state.call("get_bench")
            if r:
                saved, tried = r["saves"], r["tried"]
            first = (me.get("name") or "").split(" ")[0]
            self.intro.text = "Welcome back%s. Everything you saved and tried, on any device." % (", " + first if first else "")
        else:
            self.intro.text = "Kept in this browser. Make a free account to keep it everywhere."
        live = len([t for t in tried if t.get("live")])
        total = mlx.counts().get("total", 0)
        self.tried_count.text = str(len(tried))
        self.total_count.text = "tried, of %d" % total
        self.saved_count.text = str(len(saved))
        self.live_count.text = str(live)
        state.set_attr(self.meter_fill, "style", "transform: scaleX(%.3f)" % (len(tried) / float(total or 1)))
        cards = mlx.cards(ids=saved)
        self.saved_panel.items = cards
        self.saved_empty.visible = not cards
        rows = []
        for t in tried[:24]:
            c = mlx.card(t["id"])
            if c:
                how = "ran live" if t.get("live") else "saw the sample run"
                rows.append({"id": c["id"], "title": c["title"], "icon": c["icon"], "how": how, "href": c["href"]})
        self.tried_panel.items = rows
        self.tried_empty.visible = not rows
        done = set([t["id"] for t in tried])
        nxt = [x for x in SUGGEST if x not in done][:3]
        self.next_panel.items = mlx.cards(ids=nxt)
        self._key_line()

    def _key_line(self):
        if mlx.has_key():
            self.key_line.text = "Saved in this browser: %s, using %s." % (mlx.key_masked(), mlx.key_model())
        else:
            self.key_line.text = "None yet. The language exhibits show saved sample runs; add a key to run them on your own words."

    @handle("key_button", "click")
    def key_button_click(self, **event_args):
        from ...Dialogs.KeySettings import KeySettings
        alert(KeySettings(), buttons=[], large=True, dismissible=True)
        self._key_line()
