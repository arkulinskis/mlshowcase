# ML Showcase

A free, hands-on museum of what machine learning and language models can take off your hands: 52 working exhibits in
10 halls (Sight, Hearing, Voice, Pictures, Language, Assistants, Builders' workshop, 3D and motion, Video, Under the
hood). Every exhibit runs right in the page on a saved sample, on your camera, microphone, photos and text, or on your own
Claude key, and comes with install steps and a starter script to take home. Built from the teachings of the AI media
guide (voice, TTS, 3D, video on your own PC) and the AI Expert course (RAG, agents, evals, costs, safety). Built on
[Anvil](https://anvil.works) as native Anvil Forms (Python + HTML templates, a layout, custom components,
RepeatingPanels).

- **App repo:** github.com/arkulinskis/mlshowcase (branch `master`). Anvil pulls `master`.
- **Live:** https://ml.arvioffice.com (Anvil app 7MW7M5CEZ7RVAEB2)

## What it does

**The collection** (`#collection`, `#collection/<hall>`)
- 52 numbered exhibit cards with the hall, a one-line promise and honest badges (In your browser / Cloud model, your
  key / On your PC; Works today / Downloads a model / Borderline / Install on a PC).
- Hall chips with counts, search across titles, chores, tags and models, a "runs where" filter
  (Everywhere / In your browser / With a key / On a PC), an empty state with Clear.

**An exhibit** (`#exhibit/<id>`)
- The label: number, hall, title, tagline, badges, download size, run and save counts, Save to my bench.
- The demo stage (a custom component around a JS engine), always with a **saved sample run** so it works with no
  camera, no key and no download, plus the live modes:
  - Sight: face mesh with expression scores, hand gestures, a squat counter (pose), background blur / replace,
    object counting, air drawing, a cartoon puppet that copies your face, a spinning 3D skeleton (MediaPipe).
  - Hearing and voice: live captions and read-aloud (Web Speech), a private Whisper transcript in the browser,
    a sound namer (YAMNet), a hum-to-notes piano roll (YIN pitch), a lip-sync mouth; saved Kokoro voices,
    Chatterbox emotion takes and voice conversion with before / after players.
  - Pictures: background removal with a compare slider, depth from one photo with a 3D tilt, CLIP photo sorting,
    receipt OCR (Tesseract) that adds up the items and checks the total, step-throughs for image generation,
    restyling and image-to-3D.
  - Language: meaning search vs keyword search (MiniLM vectors), review mood sorting (DistilBERT), zero-shot inbox
    sorting, language detection (trigram profiles + Chrome's on-device detector), Chrome's on-device translator and
    summariser when present.
  - Assistants (your Claude key, or the saved run): translate, shorten, redact personal details, three replies,
    invoice to spreadsheet row, meeting notes to actions, form filling, contract clauses, photo alt text, a real
    tool-using trip agent (fake local tools: weather, trains, calendar, restaurants), and answers with citations
    over a bakery handbook (BM25 retrieval). Each shows what exactly is sent to Claude and what it cost.
  - Builders' workshop: hybrid search with RRF fusion, chunking strategies, a token cost calculator (caching,
    batch, routing), LLM-judge calibration with Cohen's kappa, a prompt-injection lab (naive vs guarded).
  - Video and under the hood: a video written as JSON scenes and rendered to WebM in the page, word-timed captions
    in reel / subtitle / karaoke styles, a browser capability probe with a matmul benchmark, a "will it fit my
    graphics card" calculator.
- The story: the chore it removes, before / after times, a short scene, what it's good for, tips and limits.
- Tabs: **How it works** (numbered pipeline), **Install it** (steps with Copy, a starter script to copy or
  download), **Learn more** (links, the matching AI Expert module, tours it's on), **Privacy** (where data goes).
- Related exhibits and previous / next.

**Tours** (`#tours`, `#tours/<id>`): five guided routes (A day made easier, Nothing leaves your device, From demo to
production, A film with no studio, Helpers for every body) with timed stops, tried marks and "Carry on at stop N".

**Your bench** (`#bench`): saved exhibits, what you tried (sample or live), progress through the 52, "Try next"
suggestions and the Claude key card. Guests keep a bench in this browser; it is copied to the account once when they
sign in. The Claude key (optional) stays in the browser and goes only to api.anthropic.com.

**Admin** (`#admin`): overview, feedback, users, demo data, and **Exhibits**: sample runs, live runs and saves per
exhibit. Lifetime / item / plan sales dialogs from the payments kits (all off until Stripe keys are added).

**Landing** (`#landing`): the specimen case hero (five live scenes drawn on canvas: face mesh, live captions,
background removal, receipt reading, meaning search), the ten halls, how a visit works, six picks, honest labels,
tours, FAQ.

### The Lab (#lab)

Six experiments on the ideas behind the exhibits: gradient descent, a small network, overfitting, thresholds, word vectors and
sampling. The visitor guesses what a change will do, the change really runs in the browser, and the two runs stand side by side.
Three are 3D because the third dimension carries a number: the loss surface of a real two-parameter fit, the output of every unit
in a small trained network, and 48 real MiniLM word vectors reduced with PCA. The address holds the settings, so
`#lab/descent/step-0.28/step-0.24` opens one exact comparison. Guesses stay in the browser, and in the account for members
(`Visits.sync_lab`, rows in `tries`).

The workbench exhibits (chunking, hybrid search, token costs, judge, will it fit) have "Break it on purpose" buttons, a kept run to
compare with and a settings link (`#exhibit/will-it-fit/ctx-128`). Links never contain typed text.

### For work: what fails, what it saves, what to ask for

- **What it gets wrong** (every exhibit): one real failure, in words, with the input and what came out. 41 of them have a
  button that puts that input into the demo on the page (the 12 Claude ones show the recorded answer, or run with your key); 11 are recordings.
- **Try it with your file** (34 exhibits; the other 18 say why not): your photo, sound or text, opened by the browser, never uploaded to
  us. Only the Claude demos send its words or picture to Claude, when you press Run with your own key. Type and size limits are said first.
- **Is it worth it?**: how many a week, minutes by hand, minutes to check, how often it needs redoing. The answer is a range with
  the sum in words (`client_code/worth.py`). Under it, the hardware and a rough cost line with a dated source.
- **By department** (`#work`, `#work/<department>`): six departments, each with a made-up before-and-after map (steps, minutes, a readable
  list) and the demos that fit. The collection has the same filter.
- **Build this for my company** (`#brief/<id>`): a one-page brief to copy, print or open in the visitor's own mail program. No price.
- **Side by side** (`#compare/<id>/<id>/<id>`): up to three demos. The link holds demo names only.
- **Twenty-second clips**: ten silent recordings of the real demos (`theme/assets/clip-*.mp4`, 3.1 MB). The other pages offer "Record this demo".

### French

`#fr/...` opens the app in French; the EN/FR link in the header and footer switches it and the browser remembers. The interface and ten
demos are French throughout (words, samples, failures): receipt reader, meaning search, translation, summary,
redaction, reply drafts, invoice, meeting actions, form filling and handbook answers (`content/_fr.json`). Everything else says it is in English. A French reader still has to read it.

## Setting it up in Anvil (once)

1. Anvil editor: **Create app → Clone from GitHub**, paste `https://github.com/arkulinskis/mlshowcase`.
2. Check the **Users** service (email + password, Continue with Google, sign-up on).
3. Accept the **Schema Mismatch** alert with **"The schema of the source code is correct"**.
4. **App Secrets**: create `admin_emails` = your email (never written in the code). Run it, sign in with **Continue with
   Google** using that email (it becomes the admin), then **Publish**.
5. Admin status report (users, rows, errors): `/_/api/admin/status` while signed in as an admin.
6. Lifetime access ($34, optional): everything stays free until you add the App Secret `stripe_secret_key`.
   Gate a paid feature with `lifetime.gate("Name")` (client) and `Lifetime.unlocked(user)` (server); review buyers
   in Admin → Lifetime sales. Steps: `APP_MAKER/money/lifetime/STRIPE_SETUP.md`.

<!-- libraries:start -->
## Libraries and outside services

What this project uses besides its own code. Generated by `APP_MAKER/tools/libraries.py`; to change it, edit `APP_MAKER/libraries/catalog.py` and re-run the script.

| Name | How it gets in | Used here for |
|---|---|---|
| [MediaPipe vision tasks](https://ai.google.dev/edge/mediapipe/solutions/guide) 0.10.14 | Loaded from a CDN | Google's small vision models for the browser: finding hands (21 points each), cutting a person out of a picture, and more. |
| [Transformers.js](https://huggingface.co/docs/transformers.js) 3.7.1 | Loaded from a CDN | Runs AI models inside the browser, on the visitor's own computer. |
| [Whisper speech models](https://huggingface.co/onnx-community) | Loaded from a CDN | whisper-base.en |
| [Tesseract.js](https://tesseract.projectnaptha.com) 5.1.1 | Loaded from a CDN | Reads the text in a picture (OCR), inside the browser, on the visitor's own device. |
| [Claude API](https://docs.anthropic.com) | Outside web service | Anthropic's API for Claude models. |
| [FLUX.2 [klein] 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) | Data set | An open image-editing model by Black Forest Labs: redraws a picture from a plain instruction in 4 steps. |
| [PyTorch](https://pytorch.org) | Python package | The deep-learning library image and speech models run on (here with NVIDIA CUDA). |
| [Stripe Payment Links](https://stripe.com/payments/payment-links) | Outside web service | A ready-made Stripe checkout page for one product or price, shared as a link. |
| [Google Fonts](https://fonts.google.com) | Loaded from a CDN | Instrument Sans, Instrument Serif |

**Built into the browser:** Canvas 2D, WebGL, Speech synthesis, Speech recognition, Web Audio API, Camera, microphone and screen, MediaRecorder, localStorage, Clipboard, File downloads (Blob), Storage API.

**Anvil platform:** Anvil, Anvil Data Tables, Anvil JS bridge (anvil.js), Anvil Secrets, Anvil Users, Anvil Google service, Anvil HTTP.

**Build and test tools (not shipped):** Wikimedia Commons API, faster-whisper, Kokoro text-to-speech, NumPy, PyTorch, SciPy, axe-core, Node.js, Headless Chrome (DevTools Protocol), PyYAML, Pillow, imageio-ffmpeg, soundfile.

<!-- libraries:end -->

## Working on it

See `.claude/skills/mlshowcase/SKILL.md`. In short:

```
python tools/testing/lab_test.py          # the Lab's maths against numpy and torch (needs both)
python -I tools/build_catalog.py         # content/*.json + content/_samples.json -> theme/assets/ml-catalog.js
python tools/assets.py                   # asset hashes after any theme/assets change
python tools/check.py                    # Anvil's validator, JS syntax, asset hashes, server tests -> ALL CHECKS PASSED
python -I tools/ui_test.py               # the real app in the Anvil App Server (Docker) driven by headless Chrome
python -I tools/ui_test.py --shots DIR   # + screenshots of every page (desktop/phone, light/dark, guest/member)
git push origin master                   # deploy
```

## Project layout

```
content/        the 52 exhibits as JSON (3 files) + _samples.json (sample media manifest, saved model outputs),
                _more.json (failures, departments, maps, costs, clips), _fr*.json (French), _asks.json (the question each exhibit answers), _labdata.json (real model numbers for the Lab)
client_code/    startup.py, router.py, state.py, mlx.py (Python wrapper for window.MLX), auth.py, legal.py;
                Layouts/Shell, Pages/{Landing,Collection,Exhibit,Tours,Bench,Profile,Admin,Auth},
                Components/{DemoStage,SpecimenCase}, Items/*, Dialogs/KeySettings (+ payments kit dialogs)
server_code/    Visits.py (runs, saves, bench, admin stats), catalog_index.py, DemoData.py, common.py, Accounts, Admin...
theme/assets/   ml-core.js (catalogue, bench, key, stage helpers), ml-cam.js, ml-tfjs.js, ml-audio.js, ml-llm.js,
                ml-labs.js, ml-hero.js, ml-lab.js (the Lab: numbers), ml-nd.js + ml-nd.css (the Lab: pictures, dials), nd-stage.js (3D), ml-catalog.js (generated), s-*.jpg/png/mp3 (sample media), app.css, app-kit.js
tools/          check.py, build_catalog.py, content_check.py, assets.py, ui_test.py + ui/, samples/ (how the sample
                media and saved outputs were made on the user's PC: Kokoro, Chatterbox, Whisper, photos)
```
