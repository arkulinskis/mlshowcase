"""Exhibit ids and titles for the server. Made by tools/build_catalog.py from content/*.json: don't edit."""
IDS: set = set(["face-mesh", "hand-gestures", "pose-coach", "background-swap", "object-counter", "air-draw", "face-recognition", "live-captions", "whisper-transcribe", "sound-alerts", "hum-to-notes", "voice-memo-tasks", "read-aloud", "voice-casting", "emotion-dial", "voice-conversion", "lip-sync", "remove-background", "depth-from-photo", "receipt-reader", "photo-sorter", "alt-text", "image-generation", "photo-restyle", "meaning-search", "review-triage", "inbox-sorter", "language-detect", "translate", "summarise", "redact", "reply-drafter", "invoice-extract", "meeting-actions", "form-filler", "trip-agent", "contract-flags", "hybrid-search", "chunking", "rag-citations", "token-costs", "judge-calibration", "injection-guard", "face-puppet", "pose-3d", "image-to-3d", "video-mocap", "video-as-code", "auto-captions", "image-to-video", "browser-check", "will-it-fit"])
TITLES: dict = {
 "face-mesh": "Read a face",
 "hand-gestures": "Thumbs up means yes",
 "pose-coach": "A rep counter that watches",
 "background-swap": "Hide the messy room",
 "object-counter": "Count the things in a photo",
 "air-draw": "Draw in the air",
 "face-recognition": "Who is this? (behind glass)",
 "live-captions": "Captions while you talk",
 "whisper-transcribe": "A private transcript",
 "sound-alerts": "Name that sound",
 "hum-to-notes": "Hum it, see the notes",
 "voice-memo-tasks": "Voice memo to to-do list",
 "read-aloud": "Read anything aloud",
 "voice-casting": "Cast a voice",
 "emotion-dial": "Say it like you mean it",
 "voice-conversion": "Your performance, another voice",
 "lip-sync": "A mouth that matches the words",
 "remove-background": "Cut out the subject",
 "depth-from-photo": "Depth from one photo",
 "receipt-reader": "Receipt to expense line",
 "photo-sorter": "Sort photos by what is in them",
 "alt-text": "Describe a photo for a screen reader",
 "image-generation": "Pictures from a sentence",
 "photo-restyle": "Restyle and sharpen a photo",
 "meaning-search": "Search by meaning",
 "review-triage": "Sort reviews by mood",
 "inbox-sorter": "Sort the inbox without rules",
 "language-detect": "Which language is this?",
 "translate": "Translate a message",
 "summarise": "The short version",
 "redact": "Hide personal details",
 "reply-drafter": "Three replies, one click",
 "invoice-extract": "Invoice to spreadsheet row",
 "meeting-actions": "Meeting notes to actions",
 "form-filler": "Fill the form from a message",
 "trip-agent": "An assistant that uses tools",
 "contract-flags": "Spot the risky clause",
 "hybrid-search": "Search that finds it",
 "chunking": "Cut documents the right way",
 "rag-citations": "Answers with their sources",
 "token-costs": "What will it cost?",
 "judge-calibration": "Can an AI grade answers?",
 "injection-guard": "The email that gives orders",
 "face-puppet": "A cartoon that copies your face",
 "pose-3d": "Your body as a 3D skeleton",
 "image-to-3d": "A 3D model from one photo",
 "video-mocap": "Motion capture from a phone video",
 "video-as-code": "A video written as data",
 "auto-captions": "Captions timed to the word",
 "image-to-video": "A photo that moves",
 "browser-check": "What can this browser run?",
 "will-it-fit": "Will the model fit my graphics card?"
}
TAGLINES: dict = {
 "face-mesh": "Finds 478 points on your face and scores 52 expressions, live, with no upload.",
 "hand-gestures": "Answer the screen with a thumbs up, a thumbs down or an open palm.",
 "pose-coach": "Counts your squats while you do them, and says when to go deeper.",
 "background-swap": "Blurs or replaces what is behind you on camera, with no green screen.",
 "object-counter": "Draws boxes around everyday things and counts them by kind.",
 "air-draw": "Pinch your fingers and draw on the screen by moving your hand.",
 "face-recognition": "Matching a face to a name is easy to build and hard to do lawfully. Here is why.",
 "live-captions": "Turns speech into text on screen as you talk, using what your browser already has.",
 "whisper-transcribe": "Accurate text from a recording, made inside your browser with nothing sent anywhere.",
 "sound-alerts": "Listens for the doorbell, a dog or a smoke alarm and flashes the screen.",
 "hum-to-notes": "Hum a tune and watch it turn into note names, live, with no AI model at all.",
 "voice-memo-tasks": "Turns a rambling voice memo into tasks with when and where, and flags what is unclear.",
 "read-aloud": "Paste any text and hear it read, with each word lit up as it is spoken.",
 "voice-casting": "Hear one line in many voices and accents, then pick the right one for the job.",
 "emotion-dial": "The same line read calm, sad, angry or overjoyed, steered by a slider or a sentence.",
 "voice-conversion": "You act the line; the model keeps your timing and feeling and swaps the voice.",
 "lip-sync": "Turns words or a voice recording into mouth shapes, so a cartoon can talk.",
 "remove-background": "Lifts a person, pet or product off its background in a second or two.",
 "depth-from-photo": "Guesses how far away every pixel is, from a single ordinary photo.",
 "receipt-reader": "Reads a receipt photo and pulls out the shop, the date and the total.",
 "photo-sorter": "Type a few folder names and every photo lands in the one that fits it best.",
 "alt-text": "Writes a short alt text and a longer description for any photo you post.",
 "image-generation": "Describe a picture in a sentence and your own graphics card paints it.",
 "photo-restyle": "Turns a photo into a watercolour, a cartoon or a cleaner, sharper version of itself.",
 "meaning-search": "Finds the note you meant, even when you use none of the same words.",
 "review-triage": "Puts the angriest reviews at the top, so they get a reply first.",
 "inbox-sorter": "Describe your folders in plain words and each email finds its own way there.",
 "language-detect": "Names the language of a message from a single sentence.",
 "translate": "Translates a message into the language you pick, keeping its tone and idioms.",
 "summarise": "Turns a long text into a headline, a few key points and the dates you must not miss.",
 "redact": "Swaps names, emails, phone numbers, addresses and account numbers for placeholders.",
 "reply-drafter": "Reads a message and drafts three different replies you can send or tweak.",
 "invoice-extract": "Turns a pasted invoice into lines, tax and totals, with the sums checked.",
 "meeting-actions": "Finds the decisions, the to-dos and who owns them in messy meeting notes.",
 "form-filler": "Reads a customer's message, fills in your booking form and lists what is missing.",
 "trip-agent": "Plans a day out by checking weather, trains, your calendar and restaurants, step by step.",
 "contract-flags": "Reads a contract and points to the clauses worth questioning before you sign.",
 "hybrid-search": "Keyword search and meaning search, fused and reranked. Watch the right answer climb.",
 "chunking": "Split a policy by size or by headings and see which pieces still make sense alone.",
 "rag-citations": "Answers staff questions from the handbook only, and shows which passage says so.",
 "token-costs": "Estimate a feature's monthly model bill, then cut it with caching, batching and routing.",
 "judge-calibration": "Grade 16 answers yourself, then see how often an AI judge agrees, and where it fails.",
 "injection-guard": "Watch a hidden instruction in an email hijack a naive assistant, and a guarded one refuse.",
 "face-puppet": "Blink, smile or open your mouth and a cartoon face does the same, live.",
 "pose-3d": "A webcam turns your pose into 33 points in metres, drawn as a skeleton you can turn.",
 "image-to-3d": "One photo of an object or character becomes a textured 3D model you can rig and animate.",
 "video-mocap": "Act a move in front of a phone and get an animation any 3D character can play.",
 "video-as-code": "A language model writes the timeline as data and a renderer turns it into video.",
 "auto-captions": "Word-by-word captions for your videos, timed from the speech itself.",
 "image-to-video": "Gives a still photo a few seconds of movement on your own graphics card.",
 "browser-check": "Checks which AI features your browser and device can run, before any big download.",
 "will-it-fit": "Works out from a model's size whether it fits your graphics card, before you download."
}
HALLS: list = [
 [
  "sight",
  "Sight",
  "The camera understands what it sees: faces, hands, bodies, things."
 ],
 [
  "hearing",
  "Hearing",
  "Speech becomes text, sounds get names, a hum becomes notes."
 ],
 [
  "voice",
  "Voice",
  "Text that speaks, in the voice and the mood you choose."
 ],
 [
  "pictures",
  "Pictures",
  "Photos that cut themselves out, read their own text and sort themselves."
 ],
 [
  "language",
  "Language",
  "Search by meaning, sort by mood, translate and shorten text."
 ],
 [
  "assistants",
  "Assistants",
  "A language model turns messy text into replies, rows and plans."
 ],
 [
  "builders",
  "Builders' workshop",
  "How reliable AI products are made: retrieval, costs, grading, safety."
 ],
 [
  "motion",
  "3D and motion",
  "Bodies, faces and photos turned into 3D and animation."
 ],
 [
  "video",
  "Video",
  "Captions, edits and moving pictures made from data."
 ],
 [
  "hood",
  "Under the hood",
  "What your device can run, and what fits where."
 ]
]
LAB: dict = {"lab-descent": "Walking downhill", "lab-network": "Inside a small network", "lab-overfit": "Memorising or learning", "lab-threshold": "Where to draw the line", "lab-meaning": "Words as places", "lab-chance": "Picking the next word"}  # the Lab's experiments (theme/assets/ml-lab.js): their runs are kept as tries 'lab-<id>'
LAB_QUESTIONS: dict = {"descent": {"small": 3, "big": 3, "edge": 3, "valley": 3}, "network": {"none": 3, "flat": 3, "zero": 3}, "overfit": {"free": 3, "more": 3, "clean": 2}, "threshold": {"lazy": 3, "rare": 3, "lower": 3}, "meaning": {"opposites": 3, "map": 3, "two": 3}, "chance": {"cold": 3, "hot": 3, "fact": 3}}  # question ids and how many options each has
