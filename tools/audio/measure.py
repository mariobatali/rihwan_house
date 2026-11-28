"""Shared measurements for the audit tools (tools/audio/audit.py, tools/trailer/trailer_audit.py)."""
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.ndimage import median_filter, uniform_filter1d
from scipy.signal import butter, resample_poly, sosfilt, stft

BANDS = [(20, 60), (60, 200), (200, 500), (500, 2000), (2000, 6000), (6000, 16000)]
BAND_NAMES = ["sub", "bass", "lomid", "mid", "pres", "air"]


def load(path):
    y, sr = sf.read(path, always_2d=True)
    if y.shape[1] == 1:
        y = np.repeat(y, 2, axis=1)
    return y, sr, y.mean(1)


def rms_db(x):
    return float(20 * np.log10(np.sqrt(np.mean(np.asarray(x) ** 2)) + 1e-12))


def lufs(y, sr):
    return float(pyln.Meter(sr).integrated_loudness(y))


def true_peak(y):
    return float(20 * np.log10(np.abs(resample_poly(y, 4, 1, axis=0)).max() + 1e-12))


def bands(seg_mono, sr, ref_db):
    return [round(rms_db(sosfilt(butter(4, [lo, hi], "bp", fs=sr, output="sos"), seg_mono)) - ref_db, 1) for lo, hi in BANDS]


def tonal_frac(m, sr, t0, t1, lo=1200, hi=9000):
    """Share of frames with a persistent narrow peak 1.2-9 kHz (chimes, buzz, FM chatter, whistles)."""
    seg = m[int(t0 * sr):int(t1 * sr)]
    fr, _, Z = stft(seg, fs=sr, nperseg=4096, noverlap=3072)
    A = 20 * np.log10(np.abs(Z) + 1e-10)
    band = (fr > lo) & (fr < hi)
    A, fb = A[band], fr[band]
    prom = A - median_filter(A, size=(25, 1))
    mask = (prom > 14) & (A > np.percentile(A, 90))
    pers = uniform_filter1d(mask.astype(float), size=4, axis=1) >= 0.99
    cnt = pers.sum(axis=1)
    top = [int(fb[i]) for i in np.argsort(-cnt)[:3] if cnt[i] > 0]
    return float(pers.any(axis=0).mean()), top


def hit_pitch(m, sr, t):
    """Pitched-hit prominence (dB) in the 250 ms after t."""
    n = int(0.25 * sr)
    s = m[int(t * sr):int(t * sr) + n]
    if len(s) < n:
        return float("nan")
    S = 20 * np.log10(np.abs(np.fft.rfft(s * np.hanning(n), 16384)) + 1e-9)
    f = np.fft.rfftfreq(16384, 1 / sr)
    Sb = S[(f > 150) & (f < 4000)]
    return float(np.max(Sb - median_filter(Sb, size=201)))
