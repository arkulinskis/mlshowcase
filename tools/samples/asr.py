"""faster-whisper "small" (CPU, int8) with word timestamps on s-memo.mp3 and s-read.mp3 -> _parts/asr.json

    python tools/samples/asr.py
"""
import time

from common import ASSETS, save_part

MODEL = "small"
LABEL = "faster-whisper small (int8, CPU)"


def main():
    from faster_whisper import WhisperModel
    m = WhisperModel(MODEL, device="cpu", compute_type="int8")
    out = {"asr": LABEL}
    for key, f in (("memo", "s-memo.mp3"), ("read", "s-read.mp3")):
        t0 = time.time()
        segs, info = m.transcribe(str(ASSETS / f), language="en", word_timestamps=True, beam_size=5)
        segs = list(segs)
        words = [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for s in segs for w in (s.words or [])]
        text = " ".join(s.text.strip() for s in segs).strip()
        out[key] = {"transcript": text, "words": words}
        print(f"{key}: {time.time() - t0:.1f}s  {text}")
    save_part("asr", out)


if __name__ == "__main__":
    main()
