"""Kokoro TTS samples: s-read.mp3, s-voice-<id>.mp3, s-memo.mp3, s-vc-source.mp3 (+ wav refs for Chatterbox).

    python tools/samples/tts_kokoro.py
"""
import warnings

import numpy as np

from common import ASSETS, HERE, SR, save_part, write_mp3, write_wav

warnings.filterwarnings("ignore")

READ_TEXT = ("Machine learning is quietly doing small jobs for you all day. It turns your voice into text, tidies your "
             "photos, and reads this paragraph aloud. Nothing here needs a studio, a server farm, or a degree. It needs "
             "a model, a little code, and a good reason to save you time.")
TABLE_EN = "Your table for four is booked for seven thirty tonight. See you soon."
TABLE_FR = "Votre table pour quatre est réservée pour dix-neuf heures trente. À tout à l'heure."
TABLE_ES = "Su mesa para cuatro está reservada para las siete y media. Hasta pronto."
MEMO_TEXT = ("Okay, quick note to self. Tomorrow morning call the dentist and move Thursday's appointment, any time "
             "after three works. Also we're out of coffee and dish soap. Oh, and remind Sam about the parent teacher "
             "meeting on the twelfth, it's at six. And book the car service before the end of the month.")
VC_TEXT = "This is my own voice, turned into someone else's."

VOICES = [  # id, name, accent, gender, text
    ("af_heart", "Heart", "American English", "female", TABLE_EN),
    ("af_bella", "Bella", "American English", "female", TABLE_EN),
    ("am_michael", "Michael", "American English", "male", TABLE_EN),
    ("am_puck", "Puck", "American English", "male", TABLE_EN),
    ("bf_emma", "Emma", "British English", "female", TABLE_EN),
    ("bm_george", "George", "British English", "male", TABLE_EN),
    ("ff_siwis", "Siwis", "French", "female", TABLE_FR),
    ("ef_dora", "Dora", "Spanish", "female", TABLE_ES),
]

_pipes = {}
_model = None


def pipe(lang):
    global _model
    if lang not in _pipes:
        from kokoro import KPipeline
        p = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M", model=_model if _model is not None else True)
        _model = p.model
        _pipes[lang] = p
    return _pipes[lang]


def say(text, voice, speed=1.0):
    p = pipe(voice[0])
    out = [r.audio.numpy() for r in p(text, voice=voice, speed=speed, split_pattern=r"\n+") if r.audio is not None]
    a = np.concatenate(out).astype(np.float32)
    pad = np.zeros(int(SR * 0.15), np.float32)
    return np.concatenate([pad, a, pad])


def main():
    data = {}
    a = say(READ_TEXT, "af_heart")
    data["read"] = {"file": "s-read.mp3", "voice": "af_heart", "text": READ_TEXT,
                    "seconds": write_mp3(ASSETS / "s-read.mp3", a)}
    voices = []
    for vid, name, accent, gender, text in VOICES:
        try:
            a = say(text, vid)
        except Exception as e:
            if vid == "am_puck":
                print("am_puck failed, using am_adam:", e)
                vid, name = "am_adam", "Adam"
                a = say(text, vid)
            else:
                raise
        f = f"s-voice-{vid}.mp3"
        secs = write_mp3(ASSETS / f, a)
        if vid == "af_bella":   # Chatterbox voice prompt (lossless copy, kept out of assets)
            write_wav(HERE / "_parts" / "af_bella_prompt.wav", a)
        voices.append({"id": vid, "name": name, "accent": accent, "gender": gender, "file": f, "text": text,
                       "seconds": secs})
        print("voice", vid, secs)
    data["voices"] = voices
    a = say(MEMO_TEXT, "am_michael", speed=1.05)
    data["memo"] = {"file": "s-memo.mp3", "script": MEMO_TEXT, "seconds": write_mp3(ASSETS / "s-memo.mp3", a)}
    a = say(VC_TEXT, "am_michael")
    write_wav(HERE / "_parts" / "vc_source.wav", a)
    data["vc_source"] = {"file": "s-vc-source.mp3", "text": VC_TEXT, "seconds": write_mp3(ASSETS / "s-vc-source.mp3", a)}
    save_part("kokoro", data)
    print("done", data["read"]["seconds"], data["memo"]["seconds"])


if __name__ == "__main__":
    main()
