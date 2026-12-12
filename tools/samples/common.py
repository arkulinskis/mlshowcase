"""Shared paths + helpers for the ML Showcase sample builders (tools/samples/*.py).

Every script writes its final media to theme/assets/s-*.* and its data to tools/samples/_parts/<name>.json;
make_manifest.py joins the parts into content/_samples.json.
"""
import json
import subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
ASSETS = APP / "theme" / "assets"
PARTS = HERE / "_parts"
PARTS.mkdir(exist_ok=True)
SR = 24000


def ffmpeg_exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def write_mp3(path, audio, sr=SR, kbps=64):
    """Mono float array -> MP3 (mono, ~kbps) with imageio_ffmpeg's ffmpeg. Returns duration in seconds."""
    a = np.asarray(audio, dtype=np.float32).reshape(-1)
    peak = float(np.max(np.abs(a))) if a.size else 0.0
    if peak > 0.98:
        a = a * (0.98 / peak)
    r = subprocess.run([ffmpeg_exe(), "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-",
                        "-ac", "1", "-codec:a", "libmp3lame", "-b:a", f"{kbps}k", str(path)],
                       input=a.tobytes(), capture_output=True)
    if r.returncode != 0:
        raise RuntimeError("ffmpeg failed: " + r.stderr.decode("utf-8", "ignore")[:300])
    return round(len(a) / sr, 2)


def read_audio(path, sr=SR):
    """Any audio file -> mono float32 at sr."""
    out = subprocess.run([ffmpeg_exe(), "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(out, np.float32).copy()


def write_wav(path, audio, sr=SR):
    import soundfile as sf
    sf.write(str(path), np.asarray(audio, dtype=np.float32), sr, subtype="PCM_16")


def save_part(name, data):
    with open(PARTS / f"{name}.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


def load_part(name, default=None):
    p = PARTS / f"{name}.json"
    if not p.exists():
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)
