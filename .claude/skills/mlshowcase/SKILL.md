---
name: mlshowcase
description: Context, workflow and recipes for ML Showcase (folder mlshowcase), the user's Anvil app built as native Anvil Forms (Python + HTML templates, a layout, custom components, RepeatingPanels). A museum of 52 working machine-learning and language-model demos (camera, voice, pictures, language, Claude agents, RAG, evals) with install steps and starter scripts. Load this before any feature request, bug fix, restyle, content change or deploy for this app.
---

# ML Showcase: working on the app

**What it is:** a free collection that argues "machine learning makes life easier" by letting anyone *run* it.
52 numbered exhibits in 10 halls; each has a label (chore, before/after, honest badges), a demo stage that always has
a **saved sample run** (works with no camera, key or download) plus live modes (camera, mic, your files, your own
Claude key), and tabs How it works / Install it / Learn more / Privacy. Five guided tours. A bench (saves + tries)
for guests (localStorage) and members (tables `saves`, `tries`; merged once at sign-in). Sources: the AI media guide
(Documents/CLAUDE/ai-media-guide: voice, TTS, 3D, video on the user's PC) and AI Expert (aiexpert.yourupskill.com:
RAG, agents, evals, costs, safety); exhibits link to the matching AI Expert module.

**Where it lives:**
- Folder `C:\Users\arkvi\Documents\CLAUDE\mlshowcase\` = the git clone of **github.com/arkulinskis/mlshowcase**, branch `master`.
  "git" layout: the folder *is* the Anvil app. Anvil pulls master; pushing is the deploy. Live: https://ml.arvioffice.com (Anvil editor app 7MW7M5CEZ7RVAEB2).
- Made from `C:\Users\arkvi\Documents\CLAUDE\APP_MAKER\template-forms` (native Anvil Forms, Nov 2026). Anvil's own agent
  skills describe the same model: `client-forms`, `data-models`, `server-code`, `client-modules`, `anvil-yaml`
  (github.com/anvil-works/anvil-agent-references; see APP_MAKER/ANVIL_NOTES.md, "Native Anvil Forms").
- **README.md** lists every feature. Keep it up to date.

**What the user wants:** "be exhaustive with the examples and samples"; click a project, preview it in the browser
or install it. LLM demos = bring your own key **and** a simulation from pre-rendered / pre-analysed data (the saved
sample runs). Design = **Specimen Catalogue** (chosen 2026-12-12): museum labels and specimen cases; pale mineral
ground #f3f5f4, white surfaces, ink #17211d, pine #0f6a55 brand, signal orange #e2552d catalogue numbers; dark mode
#0e1412 with mint #5cc6a6; Instrument Serif headings + Instrument Sans body; 4px radius, 1px rules, dashed
dividers, no shadows; the authored moment is the landing's specimen case (ml-hero.js, five scenes). Loader `scan`. Claude assumes
details and builds; Claude deploys. Mobile-first: every page must fit 390 px. Light and dark.

## Workflow for any change

1. `git pull --ff-only` (Anvil commits "Edited ..." when the user changes something in the IDE; read those commits).
2. Edit: a page's template and Python side by side (`client_code/Pages/X/form_template.html` + `__init__.py`).
3. `python tools/check.py` (no -I) -> **ALL CHECKS PASSED**: Anvil's validator (`anvil validate`, type-checks every
   template and Python file against Anvil's API), JS syntax, asset hashes (`tools/assets.py`), server tests.
   Needs the Anvil CLI once: `npm install -g @anvil-works/anvil-cli`.
4. `python -I tools/ui_test.py` (Docker Desktop running) -> **ALL UI TESTS PASSED**: the folder runs as-is in the
   open-source Anvil App Server (container `mlshowcase-dev`) and headless Chrome walks tools/ui/flow.js, phone.js
   (true 390 px, no sideways scroll), admin.js and a11y.js (axe-core WCAG 2.2 AA on every page, light + dark, plus
   keyboard checks). Client edits show on reload; server edits need `--restart`. `--only a11y.js` runs one script.
   `--shots DIR` = screenshots of every page, desktop + phone, light + dark, guest + member: Read them.
5. Commit only your files as arkulinskis with the Co-Authored-By line; `git push origin master`.
   New tables/columns: tell the user to accept the **Schema Mismatch** alert ("The schema of the source code is correct").

## Architecture

```
anvil.yaml                 startup: module `startup`; db_schema; services; head_html (fonts, Prepsto, theme assets with ?v=)
client_code/
  startup.py               get_me, Privacy & Terms kit, router.start()
  session_guard.py         expired server session -> quiet reload at the same address (start() first in startup.py);
                           server_code/KeepAlive.py session_ping; test: python -I tools/session_test.py
  router.py                PAGES (who may open each page), NAV (main menu), _form (page -> Form), go/href/replace
  state.py                 me(), call() (expected {"ok": False} -> toast + None), toast(), store, set_attr, dates
  auth.py                  sign in / up / reset / Continue with Google / sign out
  legal.py                 Privacy & Terms (installed from APP_MAKER/legal-kit; don't edit here)
  Layouts/Shell            header + account menu + footer + phone tab bar; slot "content"; refresh(page)
  mlx.py                   Python wrapper over window.MLX: cards/card/exhibit/halls/tours/tour/counts, local bench,
                           Claude key state, copy/download
  Pages/                   Landing, Collection (#collection[/hall]), Exhibit (#exhibit/<id>), Tours (#tours[/id]),
                           Bench (#bench = members' home), Auth, Profile, Admin (+ Exhibits tab)
  Components/              DemoStage (exhibit_id; mounts MLX.mount on show, destroys on hide; event `ran`),
                           SpecimenCase (landing hero, MLX.heroCase, static fallback markup)
  Items/                   ExhibitCard, HallChip, HallCard, StepRow, InstallStep, LearnLink, TourCard, TourStop,
                           TriedRow, BulletRow, StatRow (admin), NavLink, FeedbackRow, UserRow
  Dialogs/                 KeySettings (MLX.keyPanel), payments kit dialogs (Lifetime/Item/Plan)
content/                   exhibits JSON (3 files, BRIEF.md = the writing rules) + _skeleton/_tours/_samples.json
server_code/               Visits.py (record_run, exhibit_info, toggle_save, get_bench, merge_guest_bench,
                           admin_exhibit_stats), catalog_index.py (generated ids/titles/halls), DemoData (saves/tries),
                           common.py (C.*), Accounts, Admin, Feedback, SchemaCheck, payments kits
theme/assets/              ml-core.js  window.MLX: catalogue, bench, key, h/btn/seg/bars/stage/mount helpers
                           ml-cam.js (engine cam: MediaPipe), ml-tfjs.js (tfjs: Transformers.js), ml-audio.js
                           (speech, audio, samples), ml-llm.js (llm: Claude BYOK, agent loop, RAG), ml-labs.js (lab,
                           ocr, glass), ml-hero.js, ml-catalog.js (GENERATED), s-* sample media
                           app.css (tokens + pages + mx-* pages + dm-* demos), icons.css (generated), app-kit.js, theme.css
                           (loading spinner), icon.svg + PNGs (tools/make_icons.py)
tools/                     check.py, assets.py, build_icons.py, make_icons.py, ui_test.py + ui/, live/drive.mjs, testing/
```

## How things are done here

- **Page** = `client_code/Pages/X/` with `<anvil-form layout="ML_Showcase.Layouts.Shell"><anvil-block slot="content">`
  and `class X(XTemplate)` taking `args=()` (the URL parts after `#x/`). Register it in router.py: `PAGES`, `_form`,
  and `NAV` if it belongs in the menu (max 4). Add its address to tools/ui/phone.js and its journey to flow.js.
- **The layout is reused between pages** (open_form keeps the Shell when the layout matches): anything in the Shell
  that depends on the user or the page goes in `Shell.refresh(page)`.
- **Navigation** = plain `<a href="#page">`; in code `router.go("page", arg)`; build links with `router.href`.
- **Static copy** = plain HTML in the template. **Text that changes** = a `Label` (role for the look).
- **Actions** = Anvil `Button` + `@handle("name", "click")`, roles `["btn", "btn-primary", "ic-plus"]`. Button roles
  are aliases of `.ui-btn` in app.css: `btn-primary`, `btn-ghost`, `btn-danger` + `btn-solid`, `btn-sm`, `btn-lg`,
  `btn-icon`, `btn-block`. Icons: role `ic-<name>` on Buttons/Links, `<i class="ic ic-<name>">` in HTML
  (names in app-kit.js `UI.ICONS`; add one there and run tools/build_icons.py).
- **Inputs** = TextBox / TextArea / DropDown / CheckBox (styled by app.css through `.ui input`, `.ui textarea`).
  Read `.text` / `.selected_value` / `.checked`; `pressed_enter` for Enter.
- **Plain HTML that changes** = `anvil:name="x"`, then `self.x.visible`, `self.x.classes["on"] = ...`,
  `self.x.style[...]`; attributes with `state.set_attr(self.x, "href", ...)`. Native clicks:
  `anvil:on-dom:click="self.x_click"` + `def x_click(self, event)`.
- **Lists** = `RepeatingPanel` + an `Items/` Form; never build repeated HTML strings. Bind fields in the item template
  (`bind:text="self.item['title']"`). Grid/flex CSS goes on the panel's items container: `.anvil-role-<role> > div`.
  Item -> page: `self.parent.raise_event("x-something", ...)` + `panel.add_event_handler("x-something", ...)`.
  Role `contents` lets a panel's items join the surrounding grid.
- **Dialogs** = a Form in `Dialogs/`, `alert(Form(...), buttons=[], role="app-dialog")`; it closes itself with
  `self.raise_event("x-close-alert", value=...)`. Yes/no: `confirm(text, title=..., buttons=[("Cancel", False), ("Delete", True)])`.
- **Toasts** = `state.toast(msg, "ok" | "error")` (Anvil Notification with roles).
- **Server calls** = `state.call("fn", ...)` for normal flows (expected `{"ok": False, "error"}` -> toast, returns None);
  a page that shows a friendly state instead (not found, private) calls `anvil.server.call` and checks `ok` itself.
  Server functions: `@anvil.server.callable(require_user=True)`, `C.require_user()` / `C.require_admin()`, ownership
  checks, return plain dicts (`C.ok(...)` / `C.fail("...")`), never other people's emails. Tables are `client: none`.
- **JavaScript** only for engines Python is too slow for (canvas, SVG drawing, WebGL, audio, maps, PDF): put it in
  `theme/assets/<name>.js`, load it in head_html (then `python tools/assets.py`), wrap it in one Python module
  (`from anvil.js import window`) and/or a `Components/` custom component. Little Hero Books is the worked example.

- **Accessibility (WCAG 2.2 AA, the legal bar; 2026-11-04)**: tools/ui/a11y.js runs axe-core on every page (light +
  dark, guest + member) and fails on serious problems; add new pages to its PUBLIC/MEMBER lists. The rules:
  - Text colours reach 4.5:1 on every surface: check new tokens (`--c-faint`, `--c-accent` used as text, status
    colours on their `-soft` fills). Text on good/bad/warn fills is `var(--c-on-status)` (white light, ink dark).
  - Every field has a name: wrap it in `<label class="ui-field"><span>Caption</span>...</label>`, or
    `state.set_control_attr(box, "aria-label", "...")` when the caption isn't a label (set it AFTER `.items` on a
    DropDown: Anvil rebuilds the select). Name/email/phone/password get `autocomplete` (set_control_attr).
  - The page's title Label is a heading: `state.heading(label, 1)` (one per page; Labels render as divs).
  - Toggle buttons say they're on: `.ui-seg` buttons get aria-pressed from the "on" class automatically (app-kit.js);
    elsewhere `state.set_control_attr(btn, "aria-pressed", ...)`. Never `role="tablist"` without real tabs.
  - Messages that appear are read out: roles msg-error/msg-note get role alert/status automatically; other changing
    Labels: `state.live(label)`. Hidden text just for screen readers: Label role `sr`.
  - When a click redraws a RepeatingPanel, keep the keyboard's place: give the item's button a `data-key` and call
    `state.refocus(panel, key)` after the event (PlanPlate's Items/Chip). Buttons have no `.focus()`: `state.focus(btn)`.
  - Images: content images get real alt text (photos: their caption); decorative ones `alt=""`; a Button icon image
    is set to alt="" automatically. Hidden anti-spam fields: `tabindex=-1`, `autocomplete=off`.

- **Design kit (2026-11-05)**: `APP_MAKER/design/README.md` is the bar for every visual change (craft floor, the
  "AI-made" tells, motion rules, worst-case data). app.css carries its CSS between `design-kit:start/end` (easing and
  duration tokens, browser surfaces, text wrapping, press feedback, gentle reduced motion): every transition uses
  `--ease-*` / `--dur-*`, no `ease-in`, no `transition: all`, no eyebrow labels, no gradient text. Checks:
  `python -I APP_MAKER/tools/design_check.py mlshowcase` (source; check.py prints its summary) and tools/ui/design.js
  (rendered, desktop + phone, inside ui_test.py; add new pages to its PUBLIC/MEMBER). Deliberate exceptions:
  `design-ok: <rule>` comment on the line.

## Recipes

- **Content first:** exhibits live in content/*.json (fields: id, hall, title, tagline, chore, before, after,
  story, uses, tips, runs, level, size, tech, engine, variant, demo, steps, install, learn, privacy, related; numbers
  and order come from `_skeleton.json`). After any change: `python -I tools/content_check.py --all` (BRIEF.md rules:
  banned hype words, no dashes, required fields),
  `python -I tools/build_catalog.py`, `python tools/assets.py`. The server gets ids/titles from catalog_index.py.
- **New exhibit:** add it to a content file and to `_skeleton.json` (order/number), pick an `engine` + `variant`
  that exists (`MLX.engines[engine](el, ex, ctx)` returns `{destroy}`; ctx = `{ex, samples, ran(mode)}`), give it a
  saved sample in `_samples.json` if the demo needs media or model output, rebuild, add it to flow.js.
- **New engine variant:** in the engine file use `MLX.stage(el, {modes, onMode, note})` for the frame, call
  `ctx.ran('sample'|'live')` once a run succeeds (the page records it), load libraries lazily with
  `MLX.loadModule/loadScript`, stop camera/mic streams in `destroy`. Errors go to `st.status` via `MLX.err`.
- **Claude calls:** `MLX.claude(body)` (key header + `anthropic-dangerous-direct-browser-access`, version
  2026-10-21, `fallbacks: 'default'` with the server-side-fallback beta for Opus/Sonnet, retried without it on a
  400 that names it; no temperature; check `stop_reason === 'refusal'`). Structured output via
  `output_config.format` json_schema. Prices in `MLX.claudeCost`. Never send the key anywhere else.
- **Sample media:** made on the user's PC with tools/samples/*.py (Kokoro voices, Chatterbox emotion and VC,
  Whisper word timings, photo search + credits). Outputs land in theme/assets/s-*; keep each under ~400 KB.

- **New table or column:** `db_schema` in anvil.yaml (same shape as the existing tables, `client: none`), then add it
  to server tests. Deploy, then the Schema Mismatch step. Personal data -> the legal kit (below).
- **New server function:** in a server module + tests in tools/testing/test_server.py (happy path, bad input,
  someone not allowed; public ones in `PUBLIC`).
- **Demo content:** DemoData.py (`is_demo=True`, `DEMO_TABLES`, children first).
- **Restyle:** tokens at the top of app.css (light and dark blocks), fonts in head_html, the spinner in theme.css
  (`python -I APP_MAKER/tools/loaders.py apply mlshowcase <preset>`), `LEGAL_THEME` in startup.py.
- **Icon:** edit theme/assets/icon.svg, `python -I tools/make_icons.py`, then `python tools/assets.py`.

## Gotchas

- Item templates and custom components: no `anvil:name` on the root element (validator: "no attribute ..."). Use
  `self` for the item root; components wrap their host in an outer div.
- A RepeatingPanel inside `<ul>`/`<ol>` fails axe (anvil-dropzone between list and items): lists are
  `<div role="list">` with `role="listitem"` item roots.
- design.js counts characters as 0.5em: cap running text with `em` (36-38em), not `ch`, or it warns.
- The validator type-checks: annotate int accumulators (`total: int = 0`).
- MediaPipe models come from storage.googleapis.com, libraries from jsDelivr pinned versions (tasks-vision /
  tasks-audio 0.10.14, transformers 3.7.1, tesseract 5.1.1); GPU delegate falls back to CPU. Headless tests run
  only the sample modes (no camera, no downloads).

- The local App Server (1.18) lags hosted Anvil: no `HtmlComponent.attrs` (use state.set_attr), `Notification(role=)`
  raises (state.toast falls back), notifications are `.anvil-alert[data-notify]`, components are wrapped in
  `<anvil-dropzone>` (app.css: `display: contents`). app.css styles both. Test on hosted Anvil too for big changes.
- Anvil's alert() without `large=True` is a 300 px modal: our role `app-dialog` widens it.
- Headless Chrome: Anvil's service worker breaks reused profiles (drive.mjs bypasses it); phone width needs device
  emulation (`MOBILE=390,844`), windows can't go below ~500 px.
- `require_secure_passwords` rejects leaked passwords: tests use random ones.
- Heredocs in the Bash tool mangle quotes: write files with the Write tool.
- A script's `el.focus()` doesn't always match `:focus-visible`, so tests check focus rings through the CSS rules,
  not computed styles. Never put `outline: none` on `input:focus` without `:not([type=checkbox]):not([type=radio])`.
- Never write Anvil's theme-colour token pattern (percent, `color:`, name, percent) in theme.css.

## Privacy & Terms (legal kit)

From `C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/legal-kit`: change `apps/mlshowcase.json`, then there
`python -I build.py mlshowcase && python -I install.py mlshowcase` (writes theme/assets/legal-kit.js,
client_code/legal.py, server_code/legal_server.py and the head_html tag), then `python tools/assets.py` and deploy.
Sign-up keeps the tick box (`legal.consent_field()` in Pages/Auth). Feedback = Prepsto only ("Submit feedback").
- Client and server modules share ONE Python package: a server module can't have the same name as a client
  package or module (server `Items.py` + client `Items/` = "Cannot resolve imported module"). The template's example
  server module is `ExampleItems.py` for that reason.

## Work pages, failures, clips and French (round 2)

- `content/_more.json` holds, per exhibit: `fail` (what it gets wrong), `nofile`, `est` (time-saved starting numbers), `cost`, `clips`; and `depts`
  (departments + before/after maps), `prices` with `checked` date and source. `tools/build_catalog.py` checks it and stops on a gap.
- **A failure is recorded, never written from memory**: run the demo, copy what came out. After changing a model, a sample or a prompt,
  run the failure on that exhibit again and compare the words.
- `ml-more.js` = failure, own file, clip and map parts of the page. Pages: Work (`#work/<dept>`), Brief (`#brief/<id>`), Compare (`#compare/a/b/c`).
  `client_code/worth.py` = the time-saved sum, tested by `tools/testing/worth_test.py`.
- **Files stay in the browser.** A new file demo must not send anything: check it in the network panel, not just in the code.
- **Prices**: re-check the page named in `_more.json` before touching a number, then change `checked`.
- **Clips**: 20 s, silent, recorded from the real demo, `theme/assets/clip-<id>.mp4` + `.jpg`, about 300 KB each. Larger ones belong on
  the media bucket (Cloudflare R2), not in the repo.
- **French**: `ml-lang.js` translates the page as it is drawn from `content/_fr_ui.json` (exact English text -> French, plus patterns); `content/_fr.json` =
  the ten exhibits, `_fr_runs.json` = French samples and recorded answers. The build writes `ml-fr.js`, loaded for French readers only.
  Changed an English sentence? Change its key in `_fr_ui.json` too, or it shows in English (`MLX.missing` in the console lists what was
  not found). Python texts that go into a file or the clipboard use `mlx.tr(...)`. Links in code use `router.href` (keeps `fr/`).

## The Lab and the settings links

- `theme/assets/ml-lab.js` holds the six experiments: dials, questions, answers, words, limits. It only computes. The right answer to
  a question is read off the real run (`right: function (r, a)`), so a changed dial can change the answer: run
  `tools/testing/lab_test.py` (numpy + torch, "C:/Program Files/Python311/python.exe") after any edit, and re-read every `why`.
- `theme/assets/ml-nd.js` draws them (`MLX.labStage`, `MLX.labHero`) and must never invent a number. 3D only where depth is a value.
- New question: add it in ml-lab.js, then `tools/build_catalog.py` (the server checks ids against `catalog_index.LAB_QUESTIONS`).
- Real model data: `tools/samples/lab_data.py` writes `content/_labdata.json`. Its `langs` part (letter profiles of the language exhibit) comes from `tools/samples/lang_profiles.py`, which also prints the accuracy.
- Every exhibit needs a question in `content/_asks.json`; the build stops without one.
- "Break it on purpose" buttons live at the top of `ml-labs.js` (HYBREAK, CHBREAK, COBREAK, JUBREAK, FIBREAK). `tools/ui/flow.js` checks
  that the numbers match each sentence.
- Claude prices in `LAB.cost` and the chat-memory formula in `LAB.fit` name their sources: check them again before editing.
