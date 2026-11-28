"""
Shared final pass for the "final" renders (the example set: cl2 cl6 cl14 cl17 cl23 cl25 cl26 cl29 cl33 w4 t2 s2 s4 r1 r2).

Input: a "_pre" render whose ritual section was re-composed in its own script (the groove runs through the four
nodes instead of pitched chime notes; the drop returns on the victory flash) and which already fades out exactly
like the original candidate (silence from 33.9 s for the game's Sanctus chime).
This pass only matches loudness:
  * integrated loudness -12 LUFS for every track, 4x-oversampled true-peak limiter at -1.0 dBTP (20 ms release;
    at -12 LUFS it costs at most ~0.1 dB of Act III level, so the drops keep their punch)
  * exact digital silence from 33.9 s is preserved
"""
import math
import subprocess

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.ndimage import minimum_filter1d
from scipy.signal import resample_poly

SR = 44100
DUR = 36.57
SILENCE = 33.9                  # exact digital silence from here (the game's Sanctus chime plays in the gap)
TARGET_LUFS = -12.0
CEIL_DBTP = -1.0


def n(t):
    return int(round(t * SR))


def true_peak_limit(x, ceil_db=CEIL_DBTP, look=0.003, rel=0.02):
    ceil = 10 ** (ceil_db / 20)
    for _ in range(4):
        up = resample_poly(x, 4, 1, axis=0)[: len(x) * 4]
        pk = np.abs(up).max(axis=1).reshape(-1, 4).max(axis=1)
        need = np.minimum(1.0, ceil / (pk + 1e-12))
        w = max(1, n(look))
        g = minimum_filter1d(need, size=2 * w + 1)
        out = np.empty_like(g)
        cur = 1.0
        rc = math.exp(-1.0 / (rel * SR))
        for i in range(len(g)):
            t = g[i]
            cur = t if t < cur else (rc * cur + (1 - rc) * t)
            out[i] = cur
        k = np.hanning(2 * w + 1)
        k /= k.sum()
        out = np.minimum(out, np.convolve(out, k, mode="same"))
        x = x * out[:, None]
        tp = 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
        if tp <= ceil_db + 0.02:
            break
        ceil *= 10 ** (-(tp - ceil_db) / 20)
    return x


def finalize(pre_wav, out_wav, out_mp3, bpm=None, kind=None, ffmpeg="ffmpeg"):
    y, sr = sf.read(pre_wav, dtype="float64")
    assert sr == SR
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    total = n(DUR)
    y = y[:total] if len(y) >= total else np.pad(y, ((0, total - len(y)), (0, 0)))
    y[n(SILENCE):] = 0.0
    meter = pyln.Meter(SR)
    lufs_in = meter.integrated_loudness(y)
    tp_pre = 20 * np.log10(np.abs(resample_poly(y, 4, 1, axis=0)).max() + 1e-12)
    cap = (CEIL_DBTP + 4.0) - tp_pre
    gain_db = min(TARGET_LUFS - lufs_in, cap)
    for _ in range(5):
        out = true_peak_limit(y * 10 ** (gain_db / 20))
        err = TARGET_LUFS - meter.integrated_loudness(out)
        if abs(err) < 0.1:
            break
        gain_db = min(gain_db + err, cap)
    out[n(SILENCE):] = 0.0
    sf.write(out_wav, out, SR, subtype="PCM_16")
    subprocess.run([ffmpeg, "-y", "-i", out_wav, "-codec:a", "libmp3lame", "-b:a", "320k", "-ar", "44100", out_mp3],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return dict(lufsIn=round(lufs_in, 1), lufsOut=round(meter.integrated_loudness(out), 1), gainDb=round(gain_db, 1),
                truePeak=round(20 * np.log10(np.abs(resample_poly(out, 4, 1, axis=0)).max() + 1e-12), 2))
