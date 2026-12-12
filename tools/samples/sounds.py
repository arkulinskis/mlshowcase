"""Synthesised sound clips (numpy only): s-snd-whistle.mp3, s-snd-knock.mp3, s-snd-music.mp3.

    python tools/samples/sounds.py
"""
import numpy as np

from common import ASSETS, save_part, write_mp3

SR = 24000
rng = np.random.default_rng(7)


def t_of(sec):
    return np.arange(int(sec * SR)) / SR


def env_adsr(n, a=0.02, r=0.06):
    e = np.ones(n, np.float32)
    na, nr = min(n // 2, int(a * SR)), min(n // 2, int(r * SR))
    e[:na] = np.linspace(0, 1, na)
    e[n - nr:] = np.linspace(1, 0, nr)
    return e


def lowpass(x, cutoff):
    """One-pole low-pass."""
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    s = 0.0
    for i, v in enumerate(x):
        s = (1 - a) * v + a * s
        y[i] = s
    return y


def whistle():
    # a little tune (MIDI notes, beats) whistled around 1-2 kHz with vibrato, pitch glides and breath noise
    tune = [(79, 0.5), (81, 0.25), (83, 0.25), (84, 0.75), (83, 0.25), (81, 0.5), (79, 0.5),
            (76, 0.5), (79, 0.5), (81, 1.0)]
    beat = 0.62
    f_track, a_track = [], []
    prev = None
    for note, beats in tune:
        n = int(beats * beat * SR)
        f = 440 * 2 ** ((note - 69) / 12)
        glide = np.full(n, f)
        if prev is not None:
            g = min(n, int(0.05 * SR))
            glide[:g] = np.geomspace(prev, f, g)
        prev = f
        f_track.append(glide)
        a_track.append(env_adsr(n, 0.04, 0.08))
    f = np.concatenate(f_track)
    amp = np.concatenate(a_track)
    t = np.arange(len(f)) / SR
    vib = 1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t * 2, 0, 1)
    phase = 2 * np.pi * np.cumsum(f * vib) / SR
    tone = np.sin(phase) + 0.05 * np.sin(2 * phase)
    breath = lowpass(rng.standard_normal(len(t)).astype(np.float32), 3000) * 0.5
    breath = breath - lowpass(breath, 600)
    y = (0.55 * tone + 0.35 * breath * (0.3 + amp)) * amp
    tail = np.zeros(int(0.3 * SR))
    return np.concatenate([np.zeros(int(0.15 * SR)), y, tail]).astype(np.float32)


def knock():
    # three knocks on a wooden door: short noise burst through resonant body modes, damped fast
    out = np.zeros(int(3.0 * SR), np.float32)
    modes = [(110, 0.07, 1.0), (185, 0.05, 0.6), (320, 0.03, 0.45), (520, 0.02, 0.3), (900, 0.012, 0.2)]
    times = [0.6, 0.95, 1.3]   # knock, knock, knock
    for k, t0 in enumerate(times):
        n = int(0.35 * SR)
        t = np.arange(n) / SR
        hit = np.zeros(n, np.float32)
        for f, d, a in modes:
            f2 = f * (1 + 0.03 * rng.standard_normal())
            hit += a * np.sin(2 * np.pi * f2 * t + rng.uniform(0, 6.28)) * np.exp(-t / d)
        click = rng.standard_normal(n) * np.exp(-t / 0.004) * 0.8
        hit += lowpass(click.astype(np.float32), 2500)
        gain = 0.9 if k % 3 != 2 else 1.0
        i0 = int(t0 * SR)
        out[i0:i0 + n] += hit * gain
    room = lowpass(rng.standard_normal(len(out)).astype(np.float32), 400) * 0.004
    return out + room


def music():
    # C - Am - F - G, two beats each at 120 bpm (two bars): soft saw-ish pad chords, a bass note, kick, snare and hi-hat
    bpm = 120
    beat = 60 / bpm
    bars = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
    bar_n = int(2 * beat * SR)
    out = np.zeros(bar_n * 4 + int(0.5 * SR), np.float32)
    for b, chord in enumerate(bars):
        t = np.arange(bar_n) / SR
        pad = np.zeros(bar_n, np.float32)
        for note in chord:
            f = 440 * 2 ** ((note - 69) / 12)
            for h in range(1, 6):
                pad += (0.22 / h) * np.sin(2 * np.pi * f * h * t * (1 + 0.002 * (h - 1)))
        pad *= env_adsr(bar_n, 0.08, 0.15)
        fb = 440 * 2 ** ((chord[0] - 12 - 69) / 12)
        bass = np.zeros(bar_n, np.float32)
        for q in range(2):
            i0 = int(q * beat * SR)
            nn = int(beat * 0.9 * SR)
            tt = np.arange(nn) / SR
            bass[i0:i0 + nn] += 0.5 * np.sin(2 * np.pi * fb * tt) * np.exp(-tt / 0.35)
        out[b * bar_n:(b + 1) * bar_n] += 0.35 * pad + bass
    total_beats = 8
    for q in range(total_beats):
        i0 = int(q * beat * SR)
        if q % 2 == 0:   # kick on 1 and 3
            n = int(0.25 * SR)
            tt = np.arange(n) / SR
            f = 50 + 90 * np.exp(-tt / 0.03)
            out[i0:i0 + n] += 0.9 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.12)
        else:            # snare on 2 and 4
            n = int(0.2 * SR)
            tt = np.arange(n) / SR
            sn = rng.standard_normal(n).astype(np.float32)
            sn = sn - lowpass(sn, 1200)
            out[i0:i0 + n] += 0.45 * sn * np.exp(-tt / 0.06) + 0.25 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.05)
        for h in (0, 0.5):  # hi-hat on every eighth
            j0 = int((q + h) * beat * SR)
            n = int(0.05 * SR)
            tt = np.arange(n) / SR
            hh = rng.standard_normal(n).astype(np.float32)
            hh = hh - lowpass(hh, 6000)
            out[j0:j0 + n] += 0.18 * hh * np.exp(-tt / 0.015)
    return out


def norm(a, peak=0.85):
    return (a / (np.max(np.abs(a)) + 1e-9) * peak).astype(np.float32)


def main():
    w = norm(whistle(), 0.7)
    k = norm(knock(), 0.9)
    m = norm(music(), 0.85)
    data = {
        "whistle": write_mp3(ASSETS / "s-snd-whistle.mp3", w, SR),
        "knock": write_mp3(ASSETS / "s-snd-knock.mp3", k, SR),
        "music": write_mp3(ASSETS / "s-snd-music.mp3", m, SR),
    }
    save_part("sounds", data)
    print(data)


if __name__ == "__main__":
    main()
