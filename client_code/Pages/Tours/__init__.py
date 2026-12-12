from anvil import *
from anvil.js import window

from ._anvil_designer import ToursTemplate
from ... import mlx, state


class Tours(ToursTemplate):
    """#tours: the guided tours. #tours/<id>: one tour, its stops in order, with what is already tried."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        tid = args[0] if args else ""
        t = mlx.tour(tid) if tid else None
        self.list_view.visible = not tid
        self.tour_view.visible = bool(t)
        self.missing_box.visible = bool(tid) and not t
        if not tid:
            self.tours_panel.items = mlx.tours()
            return
        if not t:
            return
        window.document.title = t["title"] + " · ML Showcase"
        self.tour_title.text = t["title"]
        state.heading(self.tour_title, 1)
        self.tour_line.text = t["line"]
        stops = t["stops"]
        self.stops_panel.items = stops
        done = len([s for s in stops if s.get("tried")])
        self.progress.text = "%d stops · %d tried" % (len(stops), done)
        nxt = ([s for s in stops if not s.get("tried")] or stops)[0] if stops else None
        if nxt:
            state.set_attr(self.start_link, "href", nxt["href"])
            text = "Start at stop 1" if not done else ("Carry on at stop %d" % nxt["stop"] if done < len(stops) else "Go round again")
            self.start_text.text = text
