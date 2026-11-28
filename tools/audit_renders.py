#!/usr/bin/env python3
"""
Rihwan House — Spectral, Stereo Mono-Compatibility & Trailer-Dynamic Auditor.

Measures 6-band FFT energy balance (Sub, Bass, LoM, Mid, Pres, Air), L/R Mono Correlation,
Act I / Dark Bastion / Act III RMS, Dynamic Swing, and Outro silence (>34s) across any
rendered candidates in renders/.

Usage:
  python tools/audit_renders.py t1 t2 t3 t4
  python tools/audit_renders.py --all
"""
import sys
import pathlib
import numpy as np
import soundfile as sf
import librosa

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
RENDERS_DIR = REPO_ROOT / "renders"

def audit_file(path: pathlib.Path):
    y, sr = sf.read(str(path), dtype="float64")
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    mono = 0.5 * (y[:, 0] + y[:, 1])

    def rms_db(a, b):
        i0, i1 = min(len(mono), int(a * sr)), min(len(mono), int(b * sr))
        if i1 <= i0:
            return -240.0
        seg = mono[i0:i1]
        return float(20.0 * np.log10(np.sqrt(np.mean(seg ** 2) + 1e-24)))

    # Analyze peak section (Act III if >= 30s trailer cue, else full track)
    dur = len(mono) / sr
    if dur >= 30.0:
        i0, i1 = int(17.367 * sr), int(29.817 * sr)
    else:
        i0, i1 = 0, len(mono)
    seg = y[i0:i1]
    seg_m = mono[i0:i1]

    S = np.abs(librosa.stft(seg_m, n_fft=4096, hop_length=1024)) ** 2
    freqs = librosa.fft_frequencies(sr=sr, n_fft=4096)
    tot = float(np.sum(S) + 1e-24)

    def band_db(f0, f1):
        m = (freqs >= f0) & (freqs < f1)
        return float(10.0 * np.log10(np.sum(S[m]) / tot + 1e-24))

    corr = float(np.corrcoef(seg[:, 0], seg[:, 1])[0, 1])
    act1 = rms_db(4.5, 13.5)
    bfl = rms_db(13.8, 15.6)
    act3 = rms_db(17.4, 29.7)
    out34 = rms_db(34.0, 36.5)
    swing = act3 - bfl

    print(
        f"{path.name:<24} | Sub:{band_db(20,80):5.1f} Bass:{band_db(80,200):5.1f} "
        f"LoM:{band_db(200,500):5.1f} Mid:{band_db(500,2000):5.1f} "
        f"Pres:{band_db(2000,6000):5.1f} Air:{band_db(6000,16000):5.1f} | "
        f"Corr:{corr:+.2f} | Act1:{act1:5.1f} BFl:{bfl:5.1f} Act3:{act3:5.1f} "
        f"Sw:{swing:4.1f}dB Out34:{out34:6.1f}"
    )

def main():
    args = sys.argv[1:]
    if not args or "--all" in args:
        targets = sorted(RENDERS_DIR.glob("candidate_*.wav"))
    else:
        targets = []
        for a in args:
            p = pathlib.Path(a)
            if p.exists():
                targets.append(p)
            else:
                wav = RENDERS_DIR / f"candidate_{a.lower()}.wav"
                mp3 = RENDERS_DIR / f"candidate_{a.lower()}.mp3"
                targets.append(wav if wav.exists() else mp3)
    for t in targets:
        if t.exists():
            audit_file(t)
        else:
            print(f"MISSING: {t}")

if __name__ == "__main__":
    main()
