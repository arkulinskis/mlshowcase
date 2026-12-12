# ML Showcase: content brief for exhibit writers

ML Showcase is a public "museum" web app (Anvil, native Forms) where visitors click an exhibit, **try it in the browser**
(a sample run with saved results, and a live run where possible) or **install it** on their own machine, and read how
it works. The message: machine learning and language models make everyday life easier. Each exhibit = one capability.

The exhibit list is fixed in `content/_skeleton.json` (id, hall, title, engine, variant, runs, level). Keep those values
(you may polish a title, max 44 characters). You write the text and data around them.

## Sources you must use for facts

- `C:\Users\arkvi\Documents\CLAUDE\ai-media-guide\data.js` (researched Nov 2026): voice conversion (Seed-VC, Chatterbox VC,
  RVC...), emotional TTS (IndexTTS-2.5, Qwen3-TTS, Chatterbox...), video models (Wan 2.2, LTX, FramePack, Wan2GP, ComfyUI),
  browser AI (`browser:` MediaPipe, Transformers.js v4, WebLLM, Chrome built-in AI, sizes, support, gotchas), 3D characters
  (`assets:` TRELLIS.2, Hunyuan3D, SF3D, UniRig, GVHMR, FreeMoCap, Rhubarb...), video as code (`vidcode:` Remotion,
  HyperFrames, MoviePy, OTIO...), glossary, sources with links. Prefer its facts, numbers and links.
- `C:\Users\arkvi\Documents\CLAUDE\aiexpert\server_code\content_*.py` (AI Expert course: RAG, hybrid search, chunking,
  evals, LLM judges, prompt injection, costs, agents, tools) and `Labs.py`. Module ids look like `rag-hybrid`,
  `evl-judge`, `sec-injection`, `ops-cost`, `agt-tools`, `prd-voice`, `prd-multimodal` (grep `"id": "` to find them).
  Link a module as `https://aiexpert.yourupskill.com/#module/<id>` only if that id exists.
- Your own knowledge for well-known, stable facts (library names, pip packages, model names). Do not invent version
  numbers, benchmarks, prices or URLs. If unsure, say less. Every URL must be one you are confident exists (official docs,
  GitHub repos, Hugging Face model pages, papers on arxiv.org).

## Style

- Plain, concrete British English ("colour", "summarise"). Short sentences. Write for a curious non-expert, but be exact.
- **No em dashes or en dashes** (use commas, colons, full stops, or "to" for ranges like "5 to 30 MB").
- No buzzwords (streamline, empower, unlock, seamless, cutting-edge, revolutionise, game-changer, supercharge, elevate).
- No emoji. No markdown inside strings except none at all (plain text). No HTML.
- Honest limits: say what it is bad at. Never claim more accuracy than the sources do.
- All example people, companies, addresses, emails and numbers are clearly fictional (e.g. "Northwind Cafe",
  "ana.silva@example.com", "+1 555 0142", "12 Rue Fictive").

## The file you write

One JSON file per assignment, e.g. `content/sight_hearing_voice.json`:
`{"exhibits": [ {...}, {...} ]}` in the skeleton's order. UTF-8, valid JSON (no comments, no trailing commas).

### Exhibit fields (all required unless marked optional)

| field | rule |
|---|---|
| `id`, `hall`, `engine`, `variant`, `runs`, `level` | copied from the skeleton, unchanged |
| `title` | from the skeleton (may polish), max 44 chars |
| `tagline` | the promise in plain words, max 90 chars, ends with a full stop. e.g. "Counts your squats while you do them, no wearable needed." |
| `chore` | the everyday job it helps with, max 60 chars, e.g. "Typing up a voice memo" |
| `before` | how long that job takes by hand, short, e.g. "10 min" |
| `after` | how long with this, short, e.g. "20 s" (be realistic) |
| `story` | 2 or 3 sentences, max 70 words: a concrete moment in someone's life where this saves time or effort |
| `size` | what must be downloaded or installed, e.g. "3.8 MB model, loads once" or "about 4 GB of model files" or "nothing" |
| `tech` | model + library, max 90 chars, e.g. "MediaPipe Face Landmarker (Google), WebGL in the browser" |
| `privacy` | one sentence on where the data goes (browser-only = nothing leaves the device; cloud = sent to the API provider with the visitor's own key) |
| `steps` | 3 to 6 objects `{"t": title max 40 chars, "d": max 40 words}`: how it works, from input to output, technically right |
| `uses` | 3 to 5 strings (max 90 chars each): other everyday uses |
| `tips` | 2 to 4 strings (max 140 chars each): honest limits and gotchas |
| `install` | object, see below |
| `learn` | 2 to 4 objects `{"title", "url", "kind"}`, kind one of docs, repo, paper, model, course, article |
| `aiexpert` | optional object `{"title": module title, "url": "https://aiexpert.yourupskill.com/#module/<real id>"}` |
| `related` | 2 to 4 other exhibit ids from the skeleton |
| `demo` | object: `{}` for every engine except `llm` (see below) |

### `install`

How to run it yourself, outside this site. Fields:
- `where`: one of "browser" (a web page you host), "python", "app" (a desktop app like ComfyUI, Wan2GP), "node".
- `hardware`: one sentence (e.g. "Any laptop from the last five years." or "An NVIDIA graphics card with 8 GB or more.").
- `time`: setup time, e.g. "5 min".
- `steps`: 2 to 6 objects `{"t": what to do (max 80 chars), "code": optional shell commands (multi-line ok, real commands)}`.
  Use real package names (`pip install kokoro soundfile`, `npm i @mediapipe/tasks-vision`, `pip install faster-whisper`,
  `git clone https://github.com/...`). Windows-friendly where it matters (say "PowerShell" if a command differs).
- `script`: `{"file": "name.py" or "name.html", "lang": "python" | "html" | "javascript", "code": "..."}`: a complete,
  runnable starter (20 to 70 lines) that does the exhibit's core trick. Browser exhibits: one self-contained HTML file
  loading the library from jsDelivr (pin versions: `@mediapipe/tasks-vision@0.10.14`, `@huggingface/transformers@3.7.1`,
  `tesseract.js@5.1.1`). LLM exhibits: Python with the `anthropic` package, model `"claude-opus-5-5"`,
  `client.messages.create(model=..., max_tokens=..., system=..., messages=[...])`, key from the `ANTHROPIC_API_KEY`
  environment variable. Escape newlines properly in JSON (`\n`).

### `demo` for `llm` exhibits

The site shows saved "sample runs" by default and runs live when a visitor pastes their own Claude API key. Write:
- `input_label`: label for the input box (e.g. "Paste an email").
- `system`: the system prompt the live run uses (2 to 6 sentences, precise; say the output must follow the JSON schema).
- `schema`: a JSON Schema for the output: `{"type": "object", "properties": {...}, "required": [...], "additionalProperties": false}`.
  Every nested object also needs `required` (all its keys) and `"additionalProperties": false`. Use only
  string/number/integer/boolean/array/object/enum. Keep it small (3 to 8 top-level keys).
- `samples`: exactly 3 objects `{"label": short name (max 30 chars), "input": realistic input text (40 to 220 words; for
  alt-text: a one-line description of which sample photo it is), "output": an object that matches the schema exactly}`.
  Write the outputs as a careful model would: correct, specific, grounded only in the input. Vary the samples (easy,
  messy, tricky). Outputs are shown to visitors as "Sample run: Claude's answer, saved ahead of time", so they must be
  genuinely good answers.
- Variant notes:
  - `voicememo`: input = a rambling spoken-style memo transcript; output tasks with when/where.
  - `alttext`: inputs name sample photos: "photo:dog-beach", "photo:kitchen", "photo:street" (the site has those photos;
    describe what such a photo would plausibly show: a dog running on a beach at sunset; a home kitchen counter with
    vegetables, a chopping board and a kettle; a city street crossing with people, bikes and a bus). Output {alt (max 125
    chars), long (2 to 3 sentences)}.
  - `translate`: output includes detected source language, target language and the translation; vary the languages
    (French, Spanish, Latvian, German...).
  - `redact`: output = the text with [NAME], [EMAIL], [PHONE], [ADDRESS], [ACCOUNT] placeholders + the list found.
  - `agent`: output = `{"steps": [{"kind": "think"|"tool"|"result"|"answer", "tool": tool name or "", "text": ...}], ...}`:
    a believable tool-use trace (tools: get_weather, search_trains, check_calendar, find_restaurants, add_event) ending in
    an answer. Tool results are invented but labelled plausible (fictional places/times).
  - `rag`: input = a question; the system prompt says to answer only from the provided handbook passages and cite them
    as [1], [2]. Include in `demo` an extra field `docs`: 8 short handbook passages (40 to 80 words each, a fictional
    company's staff handbook: leave, expenses, remote work, equipment, travel, security...) as `{"id": 1.., "title", "text"}`;
    the sample outputs cite those ids. One sample should be a question the handbook cannot answer (the right answer says so).

## Checker

Run `python -I C:\Users\arkvi\Documents\CLAUDE\mlshowcase\tools\content_check.py <your file>` until it prints `OK`.
It checks fields, lengths, dashes, banned words, ids, JSON schema shape and sample outputs against their schema.
