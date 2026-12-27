from anvil import *
from anvil.js import window

from ._anvil_designer import CompareTemplate
from ... import mlx, router, state

START = ["receipt-reader", "meaning-search", "reply-drafter"]


class Compare(CompareTemplate):
    """#compare/<id>/<id>/<id>: up to three demos on one page. The address holds the demo names and nothing else."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.heading, 1)
        names = mlx.names()
        known = [i for _, i in names]
        ids = []
        for i in list(args) + ([] if args else START):
            if i in known and i not in ids and len(ids) < 3:
                ids.append(i)
        self.ids, self.names = ids or list(START), names
        self.cols.add_event_handler("x-swap", self._swap)
        self.foot.text = "Rough numbers: the times start from our guesses and the prices were read on the day shown on each exhibit. The link holds the names of the demos and nothing else."
        self._show()

    def _show(self):
        self.cols.items = [{"id": i, "slot": n, "names": self.names} for n, i in enumerate(self.ids)]
        router.replace("compare", *self.ids)

    def _swap(self, slot, id, **event_args):
        if id in self.ids:
            self.ids[self.ids.index(id)] = self.ids[slot]
        self.ids[slot] = id
        self._show()

    @handle("copy_button", "click")
    def copy_button_click(self, **event_args):
        ok = mlx.copy(mlx.site() + router.href("compare", *self.ids))
        state.toast("Copied the link" if ok else "Copy did not work here: use the address bar.", "ok" if ok else "error")

    @handle("print_button", "click")
    def print_button_click(self, **event_args):
        window.print()
