#!/usr/bin/env python3
"""Spectrogram + level lane with cue or section lines drawn on top, for eyeballing sync, arrangement and interjections.

    python tools/audio/spectro.py renders/songs/song_cl25_radio.wav cl25.png      # uses the .json section map beside it
    python tools/audio/spectro.py renders/claude_final_cl2.wav cl2.png --cues tools/trailer/cues_superdemon5.json
Needs: numpy soundfile matplotlib
"""
import argparse, json, os
import numpy as np, soundfile as sf
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument("wav"); ap.add_argument("png")
ap.add_argument("--cues", help="cue sheet or section map JSON (default: the .json beside the WAV, if any)")
a = ap.parse_args()
side = os.path.splitext(a.wav)[0] + ".json"
c = json.load(open(a.cues)) if a.cues else (json.load(open(side)) if os.path.exists(side) else {})
lines = sorted(set(list(c.get("markers", {}).values()) + c.get("flashes", []) + c.get("nodes", [])
                   + ([c["victory"]] if "victory" in c else []) + [v[0] for v in c.get("sections", {}).values()]))
y, sr = sf.read(a.wav, always_2d=True); m = y.mean(1)
fig, ax = plt.subplots(2, 1, figsize=(min(36, max(18, len(m) / sr / 4)), 7), gridspec_kw={"height_ratios": [3, 1]}, sharex=True)
ax[0].specgram(m, NFFT=4096, Fs=sr, noverlap=3072, cmap="magma", vmin=-130, vmax=-30, scale="dB")
ax[0].set_yscale("symlog", linthresh=200); ax[0].set_ylim(25, 16000); ax[0].set_ylabel("Hz")
hop = int(0.02 * sr)
r = [20 * np.log10(np.sqrt(np.mean(m[i:i + hop] ** 2)) + 1e-9) for i in range(0, len(m) - hop, hop)]
ax[1].plot(np.arange(len(r)) * 0.02, r, lw=0.7); ax[1].set_ylim(-60, 0); ax[1].grid(alpha=.3); ax[1].set_ylabel("dBFS")
for t in lines:
    for x in ax:
        x.axvline(t, color="cyan", lw=0.6, alpha=0.7)
for name, (s0, s1) in c.get("sections", {}).items():
    ax[1].text(s0 + 0.2, -6, name, fontsize=8, color="0.25", va="top")
ax[0].set_title(os.path.basename(a.wav))
plt.tight_layout(); plt.savefig(a.png, dpi=70)
print("wrote", a.png)
