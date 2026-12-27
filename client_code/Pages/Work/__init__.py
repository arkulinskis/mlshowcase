from anvil import *
import anvil.js
from anvil.js import window

from ._anvil_designer import WorkTemplate
from ... import mlx, router, state


class Work(WorkTemplate):
    """#work or #work/<department>: one job drawn before and after (from content/_more.json, also as numbered lists),
    and the demos that fit, each with a reason."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        depts = mlx.depts()
        self.dept_id = args[0] if args and args[0] in [d["id"] for d in depts] else depts[0]["id"]
        d = mlx.dept(self.dept_id)
        window.document.title = d["title"] + " · ML Showcase"
        state.heading(self.heading, 1)
        self.line.text = d["title"] + (" : " if mlx.lang() == "fr" else ": ") + d["line"][:1].lower() + d["line"][1:]
        for x in depts:
            x["on"] = x["id"] == self.dept_id
            x["icon"] = {"finance": "print", "warehouse": "layers", "support": "chat", "hr": "users", "marketing": "image", "office": "inbox"}.get(x["id"], "grid")
        self.dept_panel.items = depts
        self.job.text = d["job"]
        self.before_sum.text = "%s minutes of somebody's time" % self._n(d["before_min"])
        self.after_sum.text = "%s minutes" % self._n(d["after_min"])
        self.before_panel.items = d["before"]
        self.after_panel.items = d["after"]
        self.demo_panel.items = d["demos"]
        state.set_attr(self.compare_link, "href", router.href("compare", *[c["id"] for c in d["demos"][:3]]))
        self._size = anvil.js.report_exceptions(self._draw)

    @staticmethod
    def _n(x):
        return str(int(x)) if x == int(x) else str(round(x, 1))

    def _draw(self, *args):
        window.MLX.drawFlow(anvil.js.get_dom_node(self.before_map), self.dept_id, "before")
        window.MLX.drawFlow(anvil.js.get_dom_node(self.after_map), self.dept_id, "after")

    @handle("", "show")
    def form_show(self, **event_args):
        self._draw()
        window.addEventListener("resize", self._size)

    @handle("", "hide")
    def form_hide(self, **event_args):
        window.removeEventListener("resize", self._size)
