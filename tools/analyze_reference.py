#!/usr/bin/env python3
"""
Analyze a reference DnB / Jungle / UKG / Ambient audio track (local file or YouTube URL)
and extract its acoustic 'soundfont', groove, spectral balance, stereo width, mood, and
macro energy structure into a reusable JSON profile for dnb_loop.mjs.

Explicitly NEVER copies melodies, audio slices, or MIDI notes: extracts only aggregate
statistical/timbral/structural descriptors, and keeps downloaded reference audio strictly
inside an auto-cleaned temporary directory deleted immediately after analysis.

Usage:
  python analyze_reference.py <url_or_file>
      [--out my_ref.profile.json] [--render] [--render-out my_ref.wav]
      [--keep-key] [--use-custom-form] [--max-sec 210] [--seed 7]
"""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

# Support standalone repo execution (./renders, ./.pydeps) as well as embedded host workspaces.
SCRIPT_DIR = Path(__file__).resolve().parent
PARENT_ROOT = SCRIPT_DIR.parents[1] if len(SCRIPT_DIR.parents) >= 2 else SCRIPT_DIR
IS_EMBEDDED = (
    SCRIPT_DIR.name == "music"
    and SCRIPT_DIR.parent.name == "tools"
    and (PARENT_ROOT / "other_resources").is_dir()
)
DEFAULT_OUT_DIR = (PARENT_ROOT / "other_resources" / "music") if IS_EMBEDDED else (SCRIPT_DIR / "renders")

for _pydeps_candidate in (SCRIPT_DIR / ".pydeps", PARENT_ROOT / ".tools" / "pydeps"):
    if _pydeps_candidate.is_dir() and str(_pydeps_candidate) not in sys.path:
        sys.path.insert(0, str(_pydeps_candidate))

import librosa
import numpy as np
import scipy.ndimage as ndimage
import scipy.signal as sig
import soundfile as sf

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
A_MIDI_PC = 9  # Key of A default alignment for Superdemon 4


def clamp(x: float, lo: float, hi: float) -> float:
    return float(max(lo, min(hi, x)))


def clamp01(x: float) -> float:
    return clamp(x, 0.0, 1.0)


def find_ffmpeg() -> str | None:
    """Locate ffmpeg executable on PATH or common Windows install paths."""
    found = shutil.which("ffmpeg")
    if found:
        return found
    candidates = [
        r"C:\Program Files\Shotcut\ffmpeg.exe",
        r"C:\Program Files\ffmpeg\bin\ffmpeg.exe",
        r"C:\ffmpeg\bin\ffmpeg.exe",
    ]
    for c in candidates:
        if os.path.isfile(c):
            return c
    return None


def is_url(target: str) -> bool:
    return target.startswith(("http://", "https://", "ytsearch:"))


def classify_yt_error(msg: str) -> str:
    low = msg.lower()
    if any(k in low for k in ("captcha", "confirm you're not a bot", "sign in", "cookies", "login required")):
        return (
            "Blocked by YouTube authentication / anti-bot check. Refusing to bypass gating. "
            "Provide a locally downloaded audio file instead, or supply track traits manually."
        )
    if any(k in low for k in ("http error 403", "forbidden", "geo", "unavailable", "private video")):
        return f"Source stream unavailable or restricted ({msg.strip()[:220]})."
    return f"Download/extraction failed: {msg.strip()[:260]}"


def acquire_wav(target: str, tmpdir: Path, ffmpeg_exe: str | None, max_sec: int) -> tuple[Path, dict[str, Any]]:
    """
    Resolve local audio file or fetch URL audio into a temporary 44.1kHz stereo WAV.
    All downloaded media lives inside `tmpdir` and is destroyed when `tmpdir` exits.
    """
    meta: dict[str, Any] = {"source": target, "sourceType": "url" if is_url(target) else "file"}

    if is_url(target):
        try:
            import yt_dlp  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "yt-dlp is not available. Install it (pip install yt-dlp or into .pydeps) or pass a local audio file."
            ) from exc

        out_tpl = str(tmpdir / "ref_audio.%(ext)s")
        ydl_opts: dict[str, Any] = {
            "format": "bestaudio/best",
            "outtmpl": out_tpl,
            "noplaylist": True,
            "quiet": True,
            "no_warnings": True,
            "socket_timeout": 20,
        }
        if ffmpeg_exe:
            ydl_opts["ffmpeg_location"] = str(Path(ffmpeg_exe).parent)

        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(target, download=True)
        except Exception as exc:
            raise RuntimeError(classify_yt_error(str(exc))) from exc

        meta.update({
            "title": info.get("title"),
            "uploader": info.get("uploader"),
            "durationSec": info.get("duration"),
            "tags": (info.get("tags") or [])[:12],
        })
        downloaded = [p for p in tmpdir.iterdir() if p.is_file() and p.name.startswith("ref_audio.")]
        if not downloaded:
            raise RuntimeError("yt-dlp finished without writing an audio file.")
        src_path = downloaded[0]
    else:
        src_path = Path(target).expanduser().resolve()
        if not src_path.is_file():
            raise FileNotFoundError(f"Audio file not found: {src_path}")
        meta["title"] = src_path.stem

    wav_path = tmpdir / "decoded_44k.wav"
    if ffmpeg_exe:
        cmd = [
            ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(src_path),
            "-t", str(max_sec),
            "-ac", "2", "-ar", "44100", "-c:a", "pcm_s16le",
            str(wav_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not wav_path.is_file():
            raise RuntimeError(f"ffmpeg decode failed: {res.stderr.strip()[:260]}")
        return wav_path, meta

    if src_path.suffix.lower() in (".wav", ".flac", ".ogg"):
        return src_path, meta
    raise RuntimeError("ffmpeg not found and input format requires decoding.")


def estimate_tempo_and_swing(y22: np.ndarray, sr22: int) -> tuple[int, float, float, float, float, np.ndarray]:
    """
    Estimate DnB/Jungle/UKG BPM (resolving 2/3 & 1/2-time ambiguities via sub-frame comb ACF),
    16th-note swing ratio, beat periodicity strength, high-band onset crest, and beat times.
    """
    hop = 256
    sos_hi = sig.butter(2, 200.0, btype="hp", fs=sr22, output="sos")
    y_upper = sig.sosfilt(sos_hi, y22)
    o_hi = librosa.onset.onset_strength(y=y_upper, sr=sr22, hop_length=hop, aggregate=np.mean)
    onset_crest = float(np.percentile(o_hi, 95) / (np.median(o_hi) + 1e-9))

    o_zm = o_hi - np.mean(o_hi)
    max_lag = int(round(2.5 * sr22 / hop))
    acf_full = np.correlate(o_zm, o_zm, mode="full")[len(o_zm) - 1 :]
    acf_norm = acf_full[:max_lag] / (acf_full[0] + 1e-12)
    fps = sr22 / hop

    def acf_at(bpm_val: float) -> float:
        lag = 60.0 * fps / max(40.0, bpm_val)
        i0 = int(math.floor(lag))
        if i0 < 2 or i0 + 1 >= len(acf_norm):
            return 0.0
        frac = lag - i0
        return float(acf_norm[i0] * (1.0 - frac) + acf_norm[i0 + 1] * frac)

    best_bpm = 168
    best_score = -1e9
    for cand in range(122, 191):
        score = acf_at(cand) + 1.1 * acf_at(cand / 2.0) + 0.4 * acf_at(cand * 2.0)
        if score > best_score:
            best_score = score
            best_bpm = cand

    beat_acf = acf_at(best_bpm)
    if beat_acf < 0.15:
        # Beatless ambient/soundscape fallback tempo aligned to 60s
        best_bpm = 160

    tempo_arr, beat_frames = librosa.beat.beat_track(
        onset_envelope=o_hi, sr=sr22, hop_length=hop, start_bpm=float(best_bpm), tightness=120, units="frames"
    )
    raw_bpm = float(np.atleast_1d(tempo_arr)[0]) if len(np.atleast_1d(tempo_arr)) else float(best_bpm)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr22, hop_length=hop)

    swing = 0.0
    if len(beat_times) >= 8 and beat_acf >= 0.25:
        y_hi = sig.lfilter([1.0, -0.97], [1.0], y22)
        hi_env = librosa.onset.onset_strength(y=y_hi, sr=sr22, hop_length=hop)
        hi_times = librosa.times_like(hi_env, sr=sr22, hop_length=hop)
        eighth_grid = np.linspace(0.0, 1.0, 33)[:-1]
        accum = np.zeros(32, dtype=np.float64)
        for b0, b1 in zip(beat_times[:-1], beat_times[1:]):
            dt = b1 - b0
            if dt < 0.25 or dt > 1.2:
                continue
            sample_t = b0 + eighth_grid * dt
            accum += np.interp(sample_t, hi_times, hi_env)
        if np.sum(accum) > 1e-6:
            straight_e = np.sum(accum[[7, 8, 9, 23, 24, 25]])
            swung_e = np.sum(accum[[10, 11, 12, 26, 27, 28]])
            ratio = swung_e / (straight_e + swung_e + 1e-9)
            if ratio > 0.44:
                swing = clamp((ratio - 0.40) * 0.68, 0.0, 0.34)

    return int(best_bpm), swing, raw_bpm, beat_acf, onset_crest, beat_times


def measure_spectral_profile(y_stereo: np.ndarray, sr: int) -> dict[str, Any]:
    """Measure Welch 7-band energy, centroid, flatness, brightness slope, and Mid/Side width."""
    if y_stereo.ndim == 1:
        L = R = y_stereo
    else:
        L, R = y_stereo[0], y_stereo[1]
    mono = 0.5 * (L + R)

    f, pxx = sig.welch(mono, fs=sr, nperseg=16384)
    total = float(np.sum(pxx)) + 1e-18
    bands_hz = {
        "sub": (20, 80),
        "bass": (80, 200),
        "lowmid": (200, 600),
        "mid": (600, 1800),
        "presence": (1800, 5000),
        "air": (5000, 12000),
        "ultra": (12000, 20000),
    }
    bands = {k: float(np.sum(pxx[(f >= lo) & (f < hi)]) / total) for k, (lo, hi) in bands_hz.items()}

    centroid = float(np.sum(f * pxx) / total)
    m_up = f >= 180.0
    up_total = float(np.sum(pxx[m_up])) + 1e-18
    upper_centroid = float(np.sum(f[m_up] * pxx[m_up]) / up_total)
    log_pxx = np.log(pxx[(f >= 40) & (f <= 16000)] + 1e-18)
    flatness = float(np.exp(np.mean(log_pxx)) / (np.mean(pxx[(f >= 40) & (f <= 16000)]) + 1e-18))

    # Mid/Side stereo width above 150 Hz
    sos_hp = sig.butter(2, 150.0, btype="hp", fs=sr, output="sos")
    mid_hi = sig.sosfilt(sos_hp, 0.5 * (L + R))
    side_hi = sig.sosfilt(sos_hp, 0.5 * (L - R))
    e_mid = float(np.mean(mid_hi ** 2)) + 1e-18
    e_side = float(np.mean(side_hi ** 2)) + 1e-18
    side_db = 10.0 * math.log10(e_side / e_mid)
    lr_corr = float(np.corrcoef(L, R)[0, 1]) if len(L) > 16 else 1.0

    # Peak prominence in mid/high harmonic texture (indicates distinct bell/chime/pad partials)
    mask_mh = (f >= 400) & (f <= 8000)
    db_mh = 10.0 * np.log10(pxx[mask_mh] + 1e-18)
    peaks, _ = sig.find_peaks(db_mh, prominence=6.5, distance=18)

    return {
        "bandsFrac": {k: round(v, 4) for k, v in bands.items()},
        "centroidHz": round(centroid, 1),
        "upperCentroidHz": round(upper_centroid, 1),
        "flatness": round(clamp01(flatness), 4),
        "sideDbAbove150Hz": round(side_db, 2),
        "lrCorr": round(lr_corr, 3),
        "tonalPeakCount": int(len(peaks)),
    }


def analyze_harmony_mood(y22_harm: np.ndarray, sr22: int, beat_times: np.ndarray) -> dict[str, Any]:
    """Extract bass-anchored tonic key, Phrygian/tritone tension, jazz extension weight, and harmonic pacing."""
    chroma = librosa.feature.chroma_cqt(y=y22_harm, sr=sr22, hop_length=512)
    # Anchor root detection on bass frequencies (C1..C4, ~32-261 Hz) to avoid relative-minor/Phrygian misreads
    bass_chroma = librosa.feature.chroma_cqt(
        y=y22_harm, sr=sr22, hop_length=512, fmin=librosa.note_to_hz("C1"), n_octaves=3
    )
    pc_full = np.mean(chroma, axis=1)
    pc_full /= np.sum(pc_full) + 1e-9
    pc_bass = np.mean(bass_chroma, axis=1)
    pc_bass /= np.sum(pc_bass) + 1e-9
    pc_root = 0.65 * pc_bass + 0.35 * pc_full

    minor_tmpl = np.array([1.0, 0.25, 0.55, 0.85, 0.15, 0.65, 0.2, 0.9, 0.5, 0.3, 0.6, 0.35])
    scores = [float(np.dot(np.roll(pc_root, -root), minor_tmpl)) for root in range(12)]
    root_pc = int(np.argmax(scores))
    rel_pc = np.roll(pc_full, -root_pc)

    b2_weight = float(rel_pc[1])      # Phrygian tension
    tritone_w = float(rel_pc[6])      # Tritone / dark dissonance
    maj3_w = float(rel_pc[4])
    min3_w = float(rel_pc[3])
    ext_w = float(rel_pc[2] + rel_pc[5] + rel_pc[11])  # 9th / 11th / maj7 lush extensions
    chroma_floor = float(np.median(rel_pc)) + 1e-6
    b2_excess = float(max(0.0, b2_weight - chroma_floor) / chroma_floor)
    tritone_excess = float(max(0.0, tritone_w - chroma_floor) / chroma_floor)

    # Harmonic movement speed (2-bar vs 4-bar chord changes) via beat-level chroma self-difference
    chord_bars = 4
    if len(beat_times) >= 24:
        beat_f = librosa.time_to_frames(beat_times, sr=sr22, hop_length=512)
        c_sync = librosa.util.sync(chroma, beat_f, aggregate=np.median)
        # 8 beats = 2 bars, 16 beats = 4 bars
        if c_sync.shape[1] >= 16:
            d2 = float(np.mean(np.linalg.norm(c_sync[:, 8:] - c_sync[:, :-8], axis=0)))
            d4 = float(np.mean(np.linalg.norm(c_sync[:, 16:] - c_sync[:, :-16], axis=0)))
            if d2 > 0.78 * d4 and d2 > 0.48:
                chord_bars = 2

    # Pedal dominance (how static the tonic root stays)
    pedal_score = float(rel_pc[0] / (np.mean(rel_pc[1:]) + 1e-9))

    return {
        "detectedTonic": f"{NOTE_NAMES[root_pc]} minor",
        "rootPc": root_pc,
        "keyOffsetToA": ((root_pc - A_MIDI_PC + 6) % 12) - 6,
        "b2Weight": round(b2_weight, 4),
        "tritoneWeight": round(tritone_w, 4),
        "b2Excess": round(b2_excess, 3),
        "tritoneExcess": round(tritone_excess, 3),
        "extensionWeight": round(ext_w, 4),
        "minorRatio": round(min3_w / (min3_w + maj3_w + 1e-6), 3),
        "pedalScore": round(pedal_score, 3),
        "chordBars": chord_bars,
    }


def analyze_structure(y22: np.ndarray, sr22: int) -> tuple[list[float], str]:
    """Compute 16-bin normalized energy arc across the reference track and classify form archetype."""
    rms = librosa.feature.rms(y=y22, frame_length=4096, hop_length=2048)[0]
    if len(rms) < 16:
        return [0.7] * 16, "classic"
    # Group into 16 even macro bins
    chunks = np.array_split(rms, 16)
    bins = np.array([float(np.mean(c)) for c in chunks], dtype=np.float64)
    lo, hi = float(np.percentile(bins, 5)), float(np.percentile(bins, 95))
    span = max(1e-6, hi - lo)
    norm = [round(clamp01(0.15 + 0.85 * (b - lo) / span), 3) for b in bins]

    # Count interior breakdown valleys after initial intro ramp (bins 4..14)
    valleys = sum(1 for v in norm[4:-1] if v < 0.42)
    std_e = float(np.std(norm))
    mean_e = float(np.mean(norm))
    mid_dip = min(norm[5:11])
    early_peak = max(norm[3:8])
    late_peak = max(norm[10:])

    if mean_e < 0.48 and std_e < 0.18:
        form = "ambient_drift"
    elif valleys >= 2 and late_peak > 0.78:
        form = "double_drop"
    elif std_e < 0.16 and min(norm[3:]) > 0.5:
        form = "roller"
    elif valleys >= 1 and mid_dip < 0.42 and abs(early_peak - late_peak) > 0.14:
        form = "step_switch"
    else:
        form = "classic"
    return norm, form


def hpss_split(y: np.ndarray, kernel_size: int = 9, power: float = 2.0) -> tuple[np.ndarray, np.ndarray]:
    """Pure-SciPy HPSS splitting harmonic and percussive components (1024-pt STFT preserves 16th-note breaks)."""
    _, _, Z = sig.stft(y, nperseg=1024, noverlap=768, window="hann")
    mag = np.abs(Z)
    h_med = ndimage.median_filter(mag, size=(1, kernel_size))
    p_med = ndimage.median_filter(mag, size=(kernel_size, 1))
    hp, pp = h_med ** power, p_med ** power
    denom = hp + pp + 1e-12
    _, y_harm = sig.istft(Z * (hp / denom), nperseg=1024, noverlap=768, window="hann")
    _, y_perc = sig.istft(Z * (pp / denom), nperseg=1024, noverlap=768, window="hann")
    return y_harm[: len(y)], y_perc[: len(y)]


def infer_synth_params(
    bpm: int,
    swing: float,
    beat_acf: float,
    onset_crest: float,
    spec: dict[str, Any],
    harm: dict[str, Any],
    energy_curve: list[float],
    form: str,
    y22: np.ndarray,
    y22_harm: np.ndarray,
    y22_perc: np.ndarray,
    sr22: int,
    use_custom_form: bool,
    keep_key: bool,
    seed: int,
) -> dict[str, Any]:
    """Translate acoustic soundfont metrics into dnb_loop.mjs synthesis parameters."""
    # Core slice (up to 45s around peak energy)
    core_len = min(len(y22), 45 * sr22)
    rms_all = librosa.feature.rms(y=y22, frame_length=4096, hop_length=2048)[0]
    peak_idx = int(np.argmax(rms_all)) * 2048
    start = max(0, min(len(y22) - core_len, peak_idx - core_len // 2))
    y_core = y22[start : start + core_len]
    y_harm = y22_harm[start : start + core_len]
    y_perc = y22_perc[start : start + core_len]
    # Measure percussive presence ABOVE 200 Hz so loud sub-bass doesn't hide drums
    sos_hi = sig.butter(2, 200.0, btype="hp", fs=sr22, output="sos")
    y_harm_hi = sig.sosfilt(sos_hi, y_harm)
    y_perc_hi = sig.sosfilt(sos_hi, y_perc)
    e_harm_hi = float(np.mean(y_harm_hi ** 2)) + 1e-12
    e_perc_hi = float(np.mean(y_perc_hi ** 2)) + 1e-12
    perc_share = e_perc_hi / (e_harm_hi + e_perc_hi)

    # Percussive chop density & hand-drum mid energy (driven by upper percussive signal)
    perc_env = librosa.onset.onset_strength(y=y_perc_hi, sr=sr22, hop_length=256)
    peaks = librosa.util.peak_pick(perc_env, pre_max=3, post_max=3, pre_avg=5, post_avg=5, delta=0.35, wait=2)
    dur_core = len(y_core) / sr22
    beats_in_core = max(1.0, dur_core * bpm / 60.0)
    onsets_per_beat = len(peaks) / beats_in_core
    e_perc = float(np.mean(y_perc ** 2)) + 1e-12
    crest = float(np.max(np.abs(y_perc)) / (np.sqrt(e_perc) + 1e-9))

    # Band percussive share around bongos/congas (220-750Hz)
    sos_bongo = sig.butter(2, [220, 750], btype="bandpass", fs=sr22, output="sos")
    e_bongo = float(np.mean(sig.sosfilt(sos_bongo, y_perc_hi) ** 2))
    bongo_ratio = e_bongo / e_perc_hi

    bands = spec["bandsFrac"]
    upper_cent = spec["upperCentroidHz"]
    upper_sum = max(1e-6, bands["lowmid"] + bands["mid"] + bands["presence"] + bands["air"] + bands["ultra"])
    hi_in_upper = (bands["presence"] + bands["air"] + bands["ultra"]) / upper_sum
    low_in_upper = bands["lowmid"] / upper_sum

    # Log spectral density tilt (presence+air vs lowmid+mid per Hz) avoids 1/f saturation
    hi_density = (bands["presence"] + bands["air"] + 1e-9) / 10200.0
    mid_density = (bands["lowmid"] + bands["mid"] + 1e-9) / 1600.0
    tilt_db = 10.0 * math.log10(hi_density / mid_density)
    sub_heavy = bands["sub"] + bands["bass"]

    # Detect beat-driven genres vs ambient drones/soundscapes
    is_beatless = beat_acf < 0.25
    is_soft_ambient = (perc_share < 0.20 and onset_crest < 2.8)
    is_ambient = is_beatless or is_soft_ambient

    # Map measured traits -> normalized 0..1 synth dimensions
    dark = clamp01(
        0.42 * clamp01((-tilt_db - 22.0) / 8.5)
        + 0.33 * (1.0 - clamp01((upper_cent - 520.0) / 1300.0))
        + 0.25 * clamp01((sub_heavy - 0.52) / 0.32)
    )
    peak_density = clamp01(spec["tonalPeakCount"] / 55.0)
    air = clamp01(0.45 * (1.0 - dark) + 0.35 * peak_density + 0.20 * clamp01((bands["presence"] + bands["air"]) / max(1e-6, upper_sum) / 0.15))
    sub_deficit = 1.0 - clamp01(sub_heavy / 0.45)
    hollow = clamp01(clamp01((bands["lowmid"] + bands["mid"] - 0.42) / 0.38) * (0.3 + 0.7 * sub_deficit))
    chop = 0.0 if is_ambient else clamp01(0.65 * clamp01((perc_share - 0.19) / 0.14) + 0.35 * clamp01((onsets_per_beat - 1.6) / 2.2))
    perc = clamp01((bongo_ratio - 0.32) * 1.6) if not is_ambient else clamp01(bongo_ratio * 0.4)
    grit = clamp01(0.5 * clamp01(spec["flatness"] * 4.5) + 0.5 * clamp01((crest - 4.0) / 9.5))
    reese = clamp01(0.6 * clamp01((bands["bass"] + bands["lowmid"]) / 0.45) + 0.4 * (1.0 - clamp01(perc_share)))
    chimes = clamp01(0.45 * air + 0.55 * peak_density * (1.0 - 0.3 * grit))
    aggro = clamp01(
        0.35 * clamp01((crest - 5.0) / 8.5)
        + 0.3 * clamp01((bpm - 165) / 18.0)
        + 0.2 * grit
        + 0.15 * clamp01((harm["b2Weight"] + harm["tritoneWeight"] - 0.11) / 0.15)
    )

    is_ukg = (122 <= bpm <= 145) and not is_ambient
    is_future_ukg = is_ukg and (bands["sub"] >= 0.38 or (chop >= 0.65 and swing < 0.14))
    ukg = 1.0 if is_ukg else 0.0
    jungle = clamp01(0.65 * chop + 0.35 * clamp01((bpm - 152) / 24.0)) if not (is_ukg or is_ambient) else 0.0
    style = "ambient" if is_ambient else ("ukg" if is_ukg else ("jungle" if jungle >= 0.45 or dark >= 0.65 else "liquid"))

    organ = 0.0 if is_future_ukg else clamp01(0.75 * ukg + 0.25 * clamp01((bands["lowmid"] - 0.18) / 0.3))
    stereo_width = round(clamp(0.75 + (spec["sideDbAbove150Hz"] + 12.0) / 18.0, 0.55, 1.45), 2)
    eq_tilt = round(clamp((hi_in_upper - low_in_upper + 0.15) * 0.4, -0.45, 0.45), 2)
    bars = max(16, int(round(bpm / 4.0)))

    # Select cohesive progression, break kit & voices from measured features
    if is_future_ukg:
        break_kit = "future_ukg"
    elif is_ukg:
        break_kit = "ukg"
    elif is_ambient:
        break_kit = "halftime"
    elif onsets_per_beat < 2.0 and dark >= 0.7:
        break_kit = "halftime"
    elif perc >= 0.55 and jungle >= 0.4 and aggro < 0.65:
        break_kit = "apache"
    elif chop >= 0.60 or aggro >= 0.65:
        break_kit = "amen"
    elif dark >= 0.75 and grit >= 0.5:
        break_kit = "techstep"
    elif swing > 0.03 or chop >= 0.30:
        break_kit = "think"
    else:
        break_kit = "twostep"

    # Gate dissonant harmonic classes by true excess over uniform chroma noise floor (1/12 = 0.083)
    if (harm.get("tritoneExcess", 0.0) >= 0.45 and harm["tritoneWeight"] >= 0.115) or aggro >= 0.72:
        progression = "tritone_aggro"
    elif (harm.get("b2Excess", 0.0) >= 0.42 and harm["b2Weight"] >= 0.105) or (dark >= 0.68 and aggro >= 0.45):
        progression = "dark_phrygian"
    elif hollow >= 0.60 and dark >= 0.25:
        progression = "vespers_cluster"
    elif harm["pedalScore"] >= 2.3 and dark >= 0.65:
        progression = "tech_pedal"
    elif is_future_ukg:
        progression = "villager_soul"
    elif is_ukg:
        progression = "ukg_soul"
    elif harm["extensionWeight"] >= 0.26 and dark < 0.42:
        progression = "bukem_floating"
    elif harm["extensionWeight"] >= 0.235 or (dark < 0.48 and air >= 0.55):
        progression = "s950_chromatic" if chop >= 0.65 and dark >= 0.22 else "bukem_jazz"
    else:
        progression = "dream_breakcore" if chop >= 0.55 and dark < 0.55 else "liquid_uplift"

    bass_style = "gliding_sub" if is_future_ukg else ("ukg_organ" if is_ukg else ("neuro_fm" if aggro >= 0.62 or (grit >= 0.55 and reese >= 0.72) else ("warm_pluck" if dark < 0.48 and reese < 0.7 else "sub_reese")))
    pad_style = "velvet_poly" if is_future_ukg else ("hollow_vespers" if hollow >= 0.6 else ("rhodes_pad" if dark < 0.50 and (is_ukg or air >= 0.55) else ("warm_strings" if dark >= 0.48 else "lush_saw")))
    lead_style = (
        "vocal_chops" if is_future_ukg
        else "chime_arp" if chimes >= 0.72 and dark < 0.45
        else "rhodes_stab" if is_ukg and dark < 0.65
        else "sparse_dub" if dark >= 0.68 and chimes < 0.50 and aggro < 0.65
        else "dream_pluck" if (chop >= 0.55 and dark < 0.55 and aggro < 0.68)
        else "ethereal_flute" if air >= 0.52 and aggro < 0.45
        else "choir_blips" if hollow >= 0.65
        else "dream_lead"
    )

    return {
        "style": style,
        "bpm": bpm,
        "bars": bars,
        "seed": seed,
        "form": "custom" if use_custom_form else form,
        "progression": progression,
        "chordBars": 1 if is_future_ukg else harm["chordBars"],
        "keyOffset": harm["keyOffsetToA"] if keep_key else 0,
        "breakKit": break_kit,
        "kickFlavor": "club_punch" if is_future_ukg else ("sub808" if bands["sub"] > 0.16 else ("tight" if is_ukg or aggro >= 0.7 else "punch")),
        "snareTone": "club_snap" if is_future_ukg else ("rim_layered" if is_ukg else ("tight_crack" if aggro >= 0.6 else ("fat_low" if break_kit == "techstep" else "warm_wood"))),
        "bassStyle": bass_style,
        "padStyle": pad_style,
        "leadStyle": lead_style,
        "jungle": round(jungle, 3),
        "dark": round(dark, 3),
        "chop": round(chop, 3),
        "reese": round(reese, 3),
        "grit": round(grit, 3),
        "air": round(air, 3),
        "chimes": round(chimes, 3),
        "aggro": round(aggro, 3),
        "ukg": round(ukg, 3),
        "swing": round(swing if is_ukg or swing > 0.05 else min(swing, 0.06), 3),
        "organ": round(organ, 3),
        "hollow": round(hollow, 3),
        "detuneCents": 12 if hollow >= 0.65 else 0,
        "perc": round(perc, 3),
        "melodyDensity": round(clamp01(0.45 + 0.45 * chimes - 0.15 * dark), 3),
        "eqTilt": eq_tilt,
        "stereoWidth": stereo_width,
        "dlySubdiv": 3 if (is_ukg or style != "jungle" or dark < 0.7) else 2,
        "revSize": round(clamp(0.86 + 0.09 * (1.0 - perc_share), 0.78, 0.96), 3),
        "revDamp": round(clamp(0.32 + 0.32 * dark, 0.2, 0.7), 3),
        "revWet": round(clamp(2.4 + 1.6 * (1.0 - perc_share), 1.8, 4.2), 2),
        "duckDepth": round(clamp01(0.38 + 0.35 * aggro + 0.18 * bands["sub"] * 4.0), 3),
        "energyCurve": energy_curve,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract reference soundfont & structure profile for dnb_loop.mjs")
    parser.add_argument("target", help="YouTube/audio URL or local audio file path")
    parser.add_argument("--out", help="Output .profile.json path")
    parser.add_argument("--render", action="store_true", help="Also run dnb_loop.mjs immediately using this profile")
    parser.add_argument("--render-out", help="Optional WAV output path when using --render")
    parser.add_argument("--keep-key", action="store_true", help="Match detected tonic key instead of Superdemon Key of A")
    parser.add_argument("--use-custom-form", action="store_true", help="Follow exact 16-bin energyCurve sections directly")
    parser.add_argument("--max-sec", type=int, default=210, help="Max reference seconds to analyze (default 210)")
    parser.add_argument("--seed", type=int, default=7, help="Deterministic synth seed stored in profile")
    args = parser.parse_args()

    ffmpeg_exe = find_ffmpeg()

    with tempfile.TemporaryDirectory(prefix="sd4_ref_") as tmp:
        wav_path, src_meta = acquire_wav(args.target, Path(tmp), ffmpeg_exe, args.max_sec)
        data, sr = sf.read(str(wav_path), dtype="float32", always_2d=True)
        # data shape (N, ch) -> (ch, N)
        y_stereo = data.T
        y_mono = np.mean(y_stereo, axis=0)
        if sr != 44100:
            y_mono = librosa.resample(y_mono, orig_sr=sr, target_sr=44100)
            y_stereo = np.vstack([
                librosa.resample(y_stereo[0], orig_sr=sr, target_sr=44100),
                librosa.resample(y_stereo[min(1, y_stereo.shape[0] - 1)], orig_sr=sr, target_sr=44100),
            ])
            sr = 44100

        y22 = librosa.resample(y_mono, orig_sr=sr, target_sr=22050)
        sr22 = 22050

        bpm, swing, raw_bpm, beat_acf, onset_crest, beat_times = estimate_tempo_and_swing(y22, sr22)
        spec = measure_spectral_profile(y_stereo, sr)
        y22_harm, y22_perc = hpss_split(y22)
        harm = analyze_harmony_mood(y22_harm, sr22, beat_times)
        energy_curve, form = analyze_structure(y22, sr22)

        synth_params = infer_synth_params(
            bpm=bpm, swing=swing, beat_acf=beat_acf, onset_crest=onset_crest,
            spec=spec, harm=harm, energy_curve=energy_curve, form=form,
            y22=y22, y22_harm=y22_harm, y22_perc=y22_perc, sr22=sr22,
            use_custom_form=args.use_custom_form, keep_key=args.keep_key, seed=args.seed,
        )

    slug = "".join(c if c.isalnum() or c in "-_" else "_" for c in str(src_meta.get("title") or "reference")).strip("_")[:48]
    out_json = Path(args.out) if args.out else (DEFAULT_OUT_DIR / f"{slug}.profile.json")
    out_json.parent.mkdir(parents=True, exist_ok=True)

    payload = {
        "synthParams": synth_params,
        "referenceMeta": {
            **src_meta,
            "rawDetectedBpm": round(raw_bpm, 1),
            "spectral": spec,
            "harmony": harm,
            "detectedForm": form,
        },
    }
    out_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(f"Profile saved: {out_json}")
    print(
        f"  Detected: {bpm} BPM (raw {raw_bpm:.1f}), {harm['detectedTonic']}, "
        f"centroid {spec['centroidHz']} Hz, side {spec['sideDbAbove150Hz']} dB, form={form}"
    )
    print(
        f"  Synth map: style={synth_params['style']}, kit={synth_params['breakKit']}, "
        f"prog={synth_params['progression']} ({synth_params['chordBars']}b), "
        f"bass={synth_params['bassStyle']}, pad={synth_params['padStyle']}, lead={synth_params['leadStyle']}"
    )
    print(f'  Render via: node "{SCRIPT_DIR / "dnb_loop.mjs"}" --profile "{out_json}"')

    if args.render:
        cmd = ["node", str(SCRIPT_DIR / "dnb_loop.mjs"), "--profile", str(out_json)]
        if args.render_out:
            cmd.extend(["--out", str(args.render_out)])
        subprocess.run(cmd, check=True)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
