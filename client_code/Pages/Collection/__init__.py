from anvil import *

from ._anvil_designer import CollectionTemplate
from ... import mlx, router, state


class Collection(CollectionTemplate):
    """#collection or #collection/<hall>: every exhibit as the question it answers, filtered by hall (links), department, where it runs and a search.
    The rows come from the catalogue in the browser (mlx.cards), so filtering needs no server call."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.hall = args[0] if args else ""
        self.runs = ""
        self.dept_box.items = [("Any department", "")] + [(d["title"], d["id"]) for d in mlx.depts()]
        self.dept_box.selected_value = ""
        state.set_control_attr(self.dept_box, "aria-label", "Department")
        halls = mlx.halls()
        known = [h["id"] for h in halls]
        if self.hall not in known:
            self.hall = ""
        for h in halls:
            h["on"] = h["id"] == self.hall
        self.hall_panel.items = halls
        self.all_chip.classes["on"] = not self.hall
        state.set_attr(self.all_chip, "aria-current", None if self.hall else "page")
        state.heading(self.heading, 1)
        c = mlx.counts()
        if self.hall:
            h = [x for x in halls if x["id"] == self.hall][0]
            self.heading.text = h["title"]
            self.intro.text = h["line"]
        else:
            self.intro.text = ("Find it by the question you have. %s exhibits in %s halls: %s run right here in your browser, "
                               "the rest have a saved sample run and an install guide.") % (c.get("total", 0), c.get("halls", 0),
                                                                                            c.get("browser", 0))
        state.set_control_attr(self.search_box, "aria-label", "Search the collection")
        self._key_label()
        self._show()

    def _key_label(self):
        self.key_button.text = "Claude key: on" if mlx.has_key() else "Add a Claude key"

    def _show(self):
        for name, el in (("", self.runs_all), ("browser", self.runs_browser), ("cloud", self.runs_cloud), ("pc", self.runs_pc)):
            el.classes["on"] = name == self.runs
            state.set_attr(el, "aria-pressed", "true" if name == self.runs else "false")
        cards = mlx.cards(hall=self.hall, runs=self.runs, dept=self.dept_box.selected_value, q=(self.search_box.text or "").strip())
        self.grid.items = cards
        self.empty_box.visible = not cards
        n = len(cards)
        self.work_link.visible = bool(self.dept_box.selected_value)
        state.set_attr(self.work_link, "href", router.href("work", self.dept_box.selected_value))
        self.count_label.text = "%d exhibit%s" % (n, "" if n == 1 else "s")

    def runs_click(self, event):
        self.runs = event.currentTarget.getAttribute("data-runs") or ""
        self._show()

    @handle("dept_box", "change")
    def dept_box_change(self, **event_args):
        self._show()

    @handle("search_box", "change")
    def search_box_change(self, **event_args):
        self._show()

    @handle("search_box", "pressed_enter")
    def search_box_pressed_enter(self, **event_args):
        self._show()

    @handle("clear_button", "click")
    def clear_button_click(self, **event_args):
        self.search_box.text = ""
        self.dept_box.selected_value = ""
        self.runs = ""
        if self.hall:
            router.go("collection")
        else:
            self._show()

    @handle("key_button", "click")
    def key_button_click(self, **event_args):
        from ...Dialogs.KeySettings import KeySettings
        alert(KeySettings(), buttons=[], large=True, dismissible=True)
        self._key_label()
