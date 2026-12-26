from anvil import *
from anvil.js import window

from ._anvil_designer import LabTemplate
from ... import mlx, router, state


class Lab(LabTemplate):
    """#lab: six experiments in teaching order. #lab/<id>[/<settings>[/<kept settings>]]: one experiment. The visitor guesses
    what a change will do, the change really runs, and the page compares the two. The address keeps the settings, so a
    copied link opens the same run. Guesses are kept in this browser, and in the account for members."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.x: dict = (mlx.lab(args[0]) if args else None) or {}
        self.list_view.visible = not args
        self.one_view.visible = bool(self.x)
        self.missing_box.visible = bool(args) and not self.x
        self.q = 0
        if state.me():
            self._sync()
        if self.x:
            self._open_one(args[1:])
        elif not args:
            self._show_list()

    # ---------------------------------------------------------------- the path of six
    def _show_list(self):
        rows = mlx.labs()
        self.path_panel.items = rows
        p = mlx.lab_progress()
        self.path_count.text = "%d of %d guesses made" % (p["done"], p["total"]) if p["done"] else ""
        self.path_count.visible = bool(p["done"])
        nxt = ([r for r in rows if r["done"] < r["total"]] or rows)[0]
        state.set_attr(self.start_link, "href", nxt["href"])
        self.start_text.text = "Start with the first one" if not p["done"] else ("Go round again" if p["done"] >= p["total"] else "Carry on: " + nxt["title"])

    # ---------------------------------------------------------------- one experiment
    def _open_one(self, extra):
        x = self.x
        window.document.title = x["title"] + " · ML Showcase"
        self.ask_label.text = x["ask"]
        state.heading(self.ask_label, 1)
        self.place.text = "%s, experiment %d of %d" % (x["title"], x["n"], x["of"])
        self.line_label.text = x["line"]
        self.words_panel.items = x["words"]
        self.limits.text = x["limits"]
        state.set_attr(self.source_link, "href", x["source"][1])
        self.source_text.text = x["source"][0]
        self.related_panel.items = mlx.cards(ids=x["exhibits"])
        for link, label, to in ((self.prev_link, self.prev_title, x.get("prev")), (self.next_link, self.next_title, x.get("next"))):
            link.visible = bool(to)
            if to:
                state.set_attr(link, "href", to["href"])
                label.text = to["title"]
        self.options_panel.set_event_handler("x-pick", self._picked)
        left = [n for n, c in enumerate(x["challenges"]) if c["guess"] < 0]
        self.q = left[0] if left else 0
        settings, kept = (extra[0] if extra else ""), (extra[1] if len(extra) > 1 else "")
        c = x["challenges"][self.q]
        if not settings:
            settings, kept = (c["set"], c["vs"]) if c["guess"] >= 0 else (c["vs"], "")
        self.stage.open(x["id"], settings, kept)
        self._show_question()

    def _show_question(self):
        cs = self.x["challenges"]
        c = cs[self.q]
        self.step.text = "Question %d of %d" % (self.q + 1, len(cs))
        self.question.text = c["ask"]
        done = c["guess"] >= 0
        j: dict = (mlx.lab_judge(self.x["id"], c["id"]) if done else None) or {}
        items = []
        for n, text in enumerate(c["options"]):
            mark = "" if not done else "right" if n == j["right"] else "wrong" if n == c["guess"] else "rest"
            items.append({"n": n, "text": text, "mark": mark, "mine": n == c["guess"]})
        self.options_panel.items = items
        self.hint.visible = not done
        self.verdict_box.visible = done
        if done:
            self.verdict.text = "You called it." if c["guess"] == j["right"] else "Not what happened."
            self.said.text = j["said"]
            self.why.text = c["why"]
        self.back_button.visible = self.q > 0
        last = self.q == len(cs) - 1
        self.next_button.visible = not last
        self.next_button.role = ["btn", "btn-primary"] if done else ["btn"]
        self.next_button.text = "Next question" if done else "Skip this one"
        nxt = self.x.get("next")
        self.finish_box.visible = last and done
        if last and done:
            self.finish_text.text = "Next experiment: " + nxt["title"] if nxt else "That was the last one. Back to the Lab"
            state.set_attr(self.finish_link, "href", nxt["href"] if nxt else "#lab")

    def _picked(self, n, **event_args):
        c = self.x["challenges"][self.q]
        if c["guess"] >= 0:
            return
        c["guess"] = n
        mlx.lab_guess(self.x["id"], c["id"], n)
        self.stage.play(c["set"], c["vs"])
        router.replace("lab", self.x["id"], c["set"], c["vs"])
        self._show_question()
        self.stage.scroll_here()
        if state.me():
            self._sync()

    def _go(self, q):
        self.q = q
        c = self.x["challenges"][q]
        if c["guess"] >= 0:
            self.stage.play(c["set"], c["vs"])
        else:
            self.stage.play(c["vs"], "")
        self._show_question()
        router.replace("lab", self.x["id"])

    @staticmethod
    def _sync():
        """Members: this browser's guesses join the account, and guesses made on other devices come here."""
        r = state.call_quiet("sync_lab", mlx.lab_answers())
        if r and r.get("ok"):
            mlx.lab_merge(r["answers"])

    @handle("next_button", "click")
    def next_button_click(self, **event_args):
        self._go(self.q + 1)

    @handle("back_button", "click")
    def back_button_click(self, **event_args):
        self._go(self.q - 1)

    @handle("stage", "changed")
    def stage_changed(self, settings, kept, **event_args):
        router.replace("lab", self.x["id"], settings, kept)
