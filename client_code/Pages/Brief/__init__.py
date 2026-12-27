from anvil import *
from anvil.js import window

from ._anvil_designer import BriefTemplate
from ... import mlx, router, state, worth

MAIL = "support@addanapp.com"  # the public address the app already shows in its footer pages
BLANK = "(to fill in)"


class Brief(BriefTemplate):
    """#brief/<exhibit>: a brief with the demo filled in, to copy, print or open in the visitor's own mail program.
    Nothing is sent or stored by the app."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.heading, 1)
        self.ex: dict = (mlx.exhibit(args[0]) if args else None) or {}
        if not self.ex:
            router.go("collection")
            return
        e = self.ex
        window.document.title = "A brief: " + e["title"] + " · ML Showcase"
        state.set_attr(self.back_link, "href", "#exhibit/" + e["id"])
        self.back_text.text = e["title"]
        for box, label in ((self.who_box, self.who_label), (self.job_box, self.job_label), (self.care_box, self.care_label)):
            state.set_control_attr(box, "aria-label", label.text)
        self._write()

    def _text(self):
        e, est = self.ex, self.ex["est"]
        mine = mlx.estimate(e["id"])
        v = mine or est
        r = worth.saved(v["n"], v["hand"], v["ai"], est["redo"])
        unit = est["unit"]
        ask = lambda box: (box.text or "").strip() or mlx.tr(BLANK)
        t = mlx.tr
        lines = [t("Brief: " + e["title"]), "",
                 t("Company or team:") + " " + ask(self.who_box), "",
                 t("The job today"), ask(self.job_box), "",
                 t("The demo we liked"), "%s%s%s" % (e["title"], " : " if mlx.lang() == "fr" else ": ", e["tagline"]), mlx.site() + router.href("exhibit", e["id"]), "",
                 t("How much of it there is"), t("%s: %s a week, %s minutes each by hand" % (worth.cap(unit), worth.num(v["n"]), worth.num(v["hand"]))),
                 t("Rough time saved: " + r["answer"]) + ("" if mine else " " + t("(example numbers, not ours)")), "",
                 t("What it runs on"), t(e["cost"]["line"] + ". Needs " + e["cost"]["hw"] + "."), e["privacy"], "",
                 t("What must never go wrong"), ask(self.care_box),
                 t("Known weak spot of the demo: X").replace("X", e["fail"]["got"]), t("What people do about it: X").replace("X", e["fail"]["fix"]), "",
                 t("Questions to settle first"),
                 t("1. Where do the originals come from, and where should the result go?"),
                 t("2. Who checks the result, and what happens when it is wrong?"),
                 t("3. Is there personal information in it, and where may it be stored?"),
                 t("4. Can we try it on 20 real examples before deciding?")]
        return "\n".join(lines)

    def _write(self):
        t = self._text()
        self.sheet.text = t
        enc = window.encodeURIComponent
        state.set_attr(self.mail_link, "href", "mailto:%s?subject=%s&body=%s" % (MAIL, enc(mlx.tr("Brief: " + self.ex["title"])), enc(t.replace("\n", "\r\n"))))

    @handle("who_box", "change")
    @handle("job_box", "change")
    @handle("care_box", "change")
    def boxes_change(self, **event_args):
        self._write()

    @handle("copy_button", "click")
    def copy_button_click(self, **event_args):
        ok = mlx.copy(self._text())
        state.toast("Copied the brief" if ok else "Copy did not work here: select the text instead.", "ok" if ok else "error")

    @handle("print_button", "click")
    def print_button_click(self, **event_args):
        window.print()
