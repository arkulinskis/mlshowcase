"""Chatterbox (Resemble AI) emotion TTS + voice conversion -> s-emo-1..4.mp3, s-vc-result.mp3, _parts/chatterbox.json

    python tools/samples/chatterbox_samples.py      (run tts_kokoro.py first: it makes the af_bella prompt + VC source)

Same recipe as actor-troop/tools/audio/voice_ai.py: librosa imports numba, which refuses NumPy > 2.2 on this PC, so a
stand-in numba module is inserted (Chatterbox only needs librosa's mel filters). A babble guard cuts anything the
model says after the script's last word (faster-whisper word timestamps).
"""
import re
import sys
import types
import warnings

import numpy as np

from common import ASSETS, HERE, SR, read_audio, save_part, write_mp3

warnings.filterwarnings("ignore")

LINE = "I can't believe you remembered my birthday."
TAKES = [("Calm", 0.25, 0.5), ("Warm", 0.5, 0.5), ("Excited", 0.9, 0.35), ("Over the top", 1.4, 0.3)]
PROMPT = HERE / "_parts" / "af_bella_prompt.wav"
VC_SRC = HERE / "_parts" / "vc_source.wav"


def stub_numba():
    try:
        import numba  # noqa: F401
        return
    except Exception:
        pass
    m = types.ModuleType("numba")

    def deco(*a, **k):
        if a and callable(a[0]) and len(a) == 1 and not k:
            return a[0]
        return lambda f: f
    for n in ("jit", "njit", "vectorize", "guvectorize", "stencil", "generated_jit", "cfunc"):
        setattr(m, n, deco)
    m.prange = range
    m.__version__ = "0.0-stub"
    sys.modules["numba"] = m
    for sub in ("numba.core", "numba.core.errors", "numba.np", "numba.np.ufunc", "numba.typed", "numba.extending"):
        sys.modules[sub] = types.ModuleType(sub)


def resample(a, sr_in, sr_out=SR):
    if sr_in == sr_out:
        return a.astype(np.float32)
    from math import gcd
    from scipy.signal import resample_poly
    g = gcd(int(sr_in), int(sr_out))
    return resample_poly(a, sr_out // g, sr_in // g).astype(np.float32)


_wh = None


def norm_words(t):
    return re.findall(r"[a-z']+", t.lower())


def trim_babble(a, text):
    """(audio, heard, ok): cut after the script's last word when the take starts with the script; ok = clean take."""
    global _wh
    import tempfile
    from pathlib import Path
    from faster_whisper import WhisperModel
    from common import write_wav
    want = norm_words(text)
    n = len(want)
    if _wh is None:
        _wh = WhisperModel("small", device="cpu", compute_type="int8")
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "l.wav"
        write_wav(p, a)
        segs, _ = _wh.transcribe(str(p), word_timestamps=True, language="en", condition_on_previous_text=False)
        words = [w for s in segs for w in (s.words or [])]
    heard = " ".join(w.word.strip() for w in words)
    got = [x for w in words for x in norm_words(w.word)]
    if got[:n] != want:
        return a, heard, False
    if len(words) > n:
        end, nxt = words[n - 1].end, words[n].start
        cut = min(len(a), int((end + min(0.25, max(0.05, (nxt - end) * 0.5))) * SR))
        a = a[:cut].copy()
        f = int(0.04 * SR)
        a[-f:] *= np.linspace(1, 0, f)
        print("   trimmed babble:", heard)
    return a, heard, True


def main():
    stub_numba()
    import torch
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    from chatterbox.tts import ChatterboxTTS
    tts = ChatterboxTTS.from_pretrained(device=dev)
    emotion = []
    for i, (label, ex, cfg) in enumerate(TAKES, 1):
        for seed in range(7, 15):   # re-roll takes that add or drop words
            torch.manual_seed(seed)
            wav = tts.generate(LINE, audio_prompt_path=str(PROMPT), exaggeration=ex, cfg_weight=cfg)
            a = resample(wav.squeeze(0).detach().cpu().numpy(), tts.sr)
            a, heard, ok = trim_babble(a, LINE)
            if ok:
                break
            print("   re-roll, heard:", heard)
        f = f"s-emo-{i}.mp3"
        secs = write_mp3(ASSETS / f, np.concatenate([np.zeros(int(0.1 * SR), np.float32), a]))
        emotion.append({"label": label, "setting": f"exaggeration {ex}, cfg {cfg}", "file": f, "text": LINE,
                        "seconds": secs})
        print(label, secs, "|", heard)
    del tts
    torch.cuda.empty_cache()
    from chatterbox.vc import ChatterboxVC
    vc = ChatterboxVC.from_pretrained(device=dev)
    wav = vc.generate(str(VC_SRC), target_voice_path=str(PROMPT))
    a = resample(wav.squeeze(0).detach().cpu().numpy(), vc.sr)
    secs = write_mp3(ASSETS / "s-vc-result.mp3", a)
    print("vc", secs)
    save_part("chatterbox", {"emotion": emotion, "vc": {"source": "s-vc-source.mp3", "result": "s-vc-result.mp3",
                                                         "target": "s-voice-af_bella.mp3", "model": "Chatterbox VC",
                                                         "seconds": secs}, "device": dev})


if __name__ == "__main__":
    main()
