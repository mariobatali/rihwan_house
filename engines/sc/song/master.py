"""
Song mastering: the Claude line's tone chain, a soft knee, loudness to a target and a 4x-oversampled
true-peak limit, with a natural fade after the final landing.  Vectorised so a 5-minute song masters in
seconds (the trailer master's per-sample loops are fine for 36 s, slow for full songs).
"""
import math
import subprocess

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import lfilter, resample_poly, sosfilt


def tone_chain(y, sr, hs_gain, pres_gain, biquad):
    sos = np.vstack([
        biquad("highpass", 28.0, 0.707, 0.0, sr),
        biquad("peaking", 300.0, 0.85, -2.8, sr),
        biquad("peaking", 150.0, 0.9, -1.2, sr),
        biquad("peaking", 100.0, 1.0, -1.0, sr),
        biquad("peaking", 48.0, 0.9, 1.8, sr),
        biquad("highshelf", 9000.0, 0.7, hs_gain, sr),
        biquad("peaking", 3500.0, 0.8, pres_gain, sr),
    ])
    for c in range(2):
        y[:, c] = sosfilt(sos, y[:, c])
    return y


def true_peak_limit(x, sr, ceil_db=-1.0, look=0.003, rel=0.05):
    ceil = 10 ** (ceil_db / 20)
    a = math.exp(-1.0 / (rel * sr))
    w = max(1, int(look * sr))
    for _ in range(4):
        up = resample_poly(x, 4, 1, axis=0)[: len(x) * 4]
        pk = np.abs(up).max(axis=1).reshape(-1, 4).max(axis=1)
        need = np.minimum(1.0, ceil / (pk + 1e-12))
        g = minimum_filter1d(need, size=2 * w + 1)
        smooth = lfilter([1 - a], [1, -a], g - 1.0, zi=[0.0])[0] + 1.0      # lagging copy = release
        g = np.minimum(g, smooth)                                            # instant attack, smooth release
        k = np.hanning(2 * w + 1)
        g = np.minimum(g, np.convolve(g, k / k.sum(), mode="same"))
        x = x * g[:, None]
        tp = 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
        if tp <= ceil_db + 0.02:
            break
        ceil *= 10 ** (-(tp - ceil_db) / 20)
    return x


def master_song(raw_wav, out_wav, out_mp3, end_time, fade_len=3.1, tail=0.5, tone=None, biquad=None,
                lufs=-12.0, ceil_db=-1.0, ffmpeg="ffmpeg", loop=False):
    """loop=True: no fade, and whatever rings past end_time is wrapped onto the start (seamless loop)."""
    y, sr = sf.read(raw_wav, dtype="float64")
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    y = np.nan_to_num(y)
    if loop:
        n_end = int(end_time * sr)
        ring = y[n_end:]
        y = y[:n_end].copy()
        m = min(len(ring), n_end)
        y[:m] += ring[:m]
        fade_len, tail = 0.0, 0.0
    n_end, n_tot = int(end_time * sr), int((end_time + tail) * sr)
    y = y[:n_tot] if len(y) >= n_tot else np.pad(y, ((0, n_tot - len(y)), (0, 0)))
    if tone is not None and biquad is not None:
        y = tone_chain(y, sr, tone[0], tone[1], biquad)
    # level the loudest 10 s to -10 dBFS RMS, then the same soft knee as the trailer master
    hop = int(0.5 * sr)
    e = np.array([np.mean(y[i:i + hop] ** 2) for i in range(0, max(1, n_end - hop), hop)])
    loud = math.sqrt(float(np.max(np.convolve(e, np.ones(20) / 20, mode="valid"))) + 1e-12) if len(e) >= 20 else \
        math.sqrt(float(np.mean(e)) + 1e-12)
    y *= min(8.0, max(0.05, 10 ** (-10 / 20) / loud))
    ay = np.abs(y)
    y = np.where(ay > 0.6, np.sign(y) * (0.6 + 0.4 * np.tanh((ay - 0.6) / 0.4)), y)
    # fade after the last landing, then silence
    if fade_len > 0:
        f0 = max(0, n_end - int(fade_len * sr))
        y[f0:n_end] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, n_end - f0)))[:, None]
    y[n_end:] = 0.0
    if not loop:
        y[: int(0.01 * sr)] *= np.linspace(0, 1, int(0.01 * sr))[:, None]
    meter = pyln.Meter(sr)
    gain = lufs - meter.integrated_loudness(y[:n_end])
    out = y
    for _ in range(3):
        out = true_peak_limit(y * 10 ** (gain / 20), sr, ceil_db)
        err = lufs - meter.integrated_loudness(out[:n_end])
        if abs(err) < 0.15:
            break
        gain += err
    out[n_end:] = 0.0
    sf.write(out_wav, out, sr, subtype="PCM_16")
    subprocess.run([ffmpeg, "-y", "-i", out_wav, "-codec:a", "libmp3lame", "-b:a", "320k", "-ar", str(sr), out_mp3],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    tp = 20 * np.log10(np.abs(resample_poly(out, 4, 1, axis=0)).max() + 1e-12)
    return {"lufs": round(float(meter.integrated_loudness(out[:n_end])), 1), "truePeak": round(float(tp), 2),
            "seconds": round(len(out) / sr, 2)}
