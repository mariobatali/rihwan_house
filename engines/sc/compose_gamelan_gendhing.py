#!/usr/bin/env python3
"""
Authentic Javanese Gamelan Gendhing x D&B SuperCollider Composer (S1..S4)

Composes ACTUAL Javanese Karawitan structures (Buka -> Lancaran / Ladrang / Gangsaran ->
Wayang Patetan interlude -> Srepegan/Seseg battle climax -> Suwuk final Gong Ageng) using
181 REAL multi-key studio recordings from Casa da Musica's Javanese Gamelan orchestra:
  - Slenthem, Saron Demung, Saron Barung, Saron Panerus (Peking)
  - Bonang Barung (2 octaves), Bonang Panerus (2 octaves)
  - Gender Barung, Gambang (hardwood xylophone)
  - Full Colotomic Ensemble: Kethuk, Kempyang, Kempul (pitched), Kenong (pitched),
    Gong Suwukan, Gong Ageng
  - Full Kendang Conductor Set: Kendhang Ageng (DHA), Ciblon (DLANG/LUNG/TAK/THUNG/TONG),
    Ketipung (DHUNG/TAK)

Every single key is played directly from its real recorded bronze/wood bar at uniform
rate=0.976 (tuning tumbuk nem '6' to exact A=110/220/440/880 Hz for zero clash with
the A-minor trailer SFX while keeping 100% authentic Javanese Slendro & Pelog laras
intonation!). D&B sub-bass & bowed Rebab lock to the EXACT measured Hz of the real
Javanese bars, and live acoustic D&B breaks (RawCln, AMEN, BllStmp, Sidestick) weave
around the Kendang and end-weighted gatra/seleh phrasing.

Four Authentic Gendhing x D&B Songs (frame-synced to TRAILER_KINETIC_TIMINGS.md):
  S1: Lancaran Manyura Break (Slendro Pathet Manyura, 154.5 BPM) — Classic joyful Lancaran -> Srepegan x RawCln/AMEN D&B
  S2: Srepegan Pelog Amen    (Pelog Pathet Nem,       154.5 BPM) — Fierce Wayang battle Srepegan/Sampakan x Chopped AMEN & Reese
  S3: Ladrang Barang Liquid  (Pelog Pathet Barang,    144.8 BPM) — Royal court Ladrang (with haunting '7' barang) x Liquid D&B
  S4: Gangsaran Jungle       (Slendro Pathet Sanga,   162.0 BPM) — Hypnotic ritual Gangsaran -> Srepegan x Sidestick/AMEN Jungle
"""

import os
import sys
import json
import math
import subprocess
import concurrent.futures
import numpy as np
import soundfile as sf
from scipy.signal import sosfilt
from scipy.ndimage import maximum_filter1d
import imageio_ffmpeg

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SC_ROOT = os.path.join(ROOT, "vendor", "sc")
SC_HOME = os.environ.get("SC_HOME") or SC_ROOT
SC_CORE = os.path.join(SC_HOME, "core", "SuperCollider")
EXT_DIR = os.path.join(SC_HOME, "ext")
PREP_DIR = os.path.join(SC_ROOT, "prep")
GAM_FULL = os.path.join(PREP_DIR, "gamelan_full")
WORK_DIR = os.path.join(SC_ROOT, "work")
OUT_DIR = os.path.join(ROOT, "renders")
os.makedirs(WORK_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

SCLANG = os.path.join(SC_CORE, "sclang.exe")
SCSYNTH = os.path.join(SC_CORE, "scsynth.exe")
SCLANG_CONF = os.path.join(SC_HOME, "sclang_conf.yaml")
UGEN_PATHS = ";".join([
    os.path.join(SC_CORE, "plugins"),
    os.path.join(EXT_DIR, "SC3plugins"),
    os.path.join(EXT_DIR, "mi-UGens"),
])
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

with open(os.path.join(PREP_DIR, "sample_meta.json"), "r", encoding="utf-8") as f:
    SMETA = json.load(f)
with open(os.path.join(GAM_FULL, "gamelan_full_meta.json"), "r", encoding="utf-8") as f:
    GFULL = json.load(f)

TARGET_DURATION = 36.57
T_SIGIL = 0.850
T_DROP1 = 4.467
T_BASTION = 13.667
T_DROP2 = 17.367
T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417]
T_VICTORY = 29.817

# Uniform pitch calibration: shifts tumbuk nem '6' (225.4 Hz) -> exact A3 (220.0 Hz)
# while preserving 100.0% of Casa da Musica's genuine Javanese Slendro & Pelog laras intervals!
LARAS_RATE = 0.976

# Exact calibrated fundamental Hz of each Slendro / Pelog cipher degree (in the Slenthem ~110-240 Hz octave)
SLENDRO_HZ = {
    "6l": GFULL["GSSL6l.wav"]["hz"] * LARAS_RATE,  # ~109.7 Hz (A2)
    "1":  GFULL["GSSL1.wav"]["hz"]  * LARAS_RATE,  # ~126.8 Hz (~B2+)
    "2":  GFULL["GSSL2.wav"]["hz"]  * LARAS_RATE,  # ~146.5 Hz (D3)
    "3":  GFULL["GSSL3.wav"]["hz"]  * LARAS_RATE,  # ~167.5 Hz (~E3+)
    "5":  GFULL["GSSL5.wav"]["hz"]  * LARAS_RATE,  # ~193.7 Hz (~G3)
    "6":  GFULL["GSSL6.wav"]["hz"]  * LARAS_RATE,  # ~220.0 Hz (A3)
    "1h": GFULL["GSSL1.wav"]["hz"]  * LARAS_RATE * 2.0,
}

PELOG_HZ = {
    "1": GFULL["GSPL1.wav"]["hz"] * LARAS_RATE,    # ~137.9 Hz (~C#3)
    "2": GFULL["GSPL2.wav"]["hz"] * LARAS_RATE,    # ~149.1 Hz (~D3)
    "3": GFULL["GSPL3.wav"]["hz"] * LARAS_RATE,    # ~163.6 Hz (E3)
    "4": GFULL["GSPL4.wav"]["hz"] * LARAS_RATE,    # ~192.5 Hz (~G3)
    "5": GFULL["GSPL5.wav"]["hz"] * LARAS_RATE,    # ~204.9 Hz (~G#3)
    "6": GFULL["GSPL6.wav"]["hz"] * LARAS_RATE,    # ~220.7 Hz (A3)
    "7": GFULL["GSPL7.wav"]["hz"] * LARAS_RATE,    # ~239.0 Hz (~Bb3+)
}

def laras_sub_hz(laras, deg):
    """Map cipher degree to chest-hitting D&B sub octave (48..98 Hz) in EXACT Javanese laras tuning!"""
    d = str(deg)
    hz = SLENDRO_HZ.get(d, SLENDRO_HZ["6"]) if laras == "SL" else PELOG_HZ.get(d, PELOG_HZ["6"])
    sub = hz * 0.5
    while sub > 96.0:
        sub *= 0.5
    while sub < 48.0:
        sub *= 2.0
    return sub

def laras_rebab_midi(laras, deg, oct_shift=1):
    """Convert exact Javanese laras Hz to fractional MIDI pitch for bowed MiElements Rebab."""
    d = str(deg)
    hz = SLENDRO_HZ.get(d, SLENDRO_HZ["6"]) if laras == "SL" else PELOG_HZ.get(d, PELOG_HZ["6"])
    hz *= (2.0 ** oct_shift)
    return 69.0 + 12.0 * math.log2(max(hz, 20.0) / 440.0)

# ---------------------------------------------------------------- REAL MULTI-KEY ORCHESTRA RESOLVER
def resolve_key_sample(inst, laras, deg, high=False):
    """
    Resolve an instrument + laras ('SL' or 'PL') + Javanese cipher degree ('1'..'7', '6l', '1h')
    to the exact real recorded Casa da Musica WAV filename!
    """
    d = str(deg)
    base_d = d.replace("l", "").replace("h", "")
    # Prefix map
    prefixes = {
        "slenthem": "GS",
        "demung":   "SD",
        "saron":    "SB",
        "peking":   "SP",
        "bonang":   "BB",
        "bonang_p": "BP",
        "gender":   "GB",
        "gambang":  "G",
        "kenong":   "K",
        "kempul":   "GK",
    }
    pref = prefixes[inst]
    cands = []
    if inst == "kempul":
        cands = [f"{pref}{laras}{base_d}f.wav", f"{pref}{laras}6f.wav"]
    elif inst == "kenong":
        if base_d == "1":
            cands = [f"{pref}{laras}1h.wav", f"{pref}{laras}6.wav"]
        else:
            cands = [f"{pref}{laras}{base_d}.wav", f"{pref}{laras}6.wav"]
    elif inst in ("bonang", "bonang_p"):
        if high:
            cands = [f"{pref}{laras}{base_d}h.wav", f"{pref}{laras}{base_d}.wav"]
        else:
            cands = [f"{pref}{laras}{base_d}.wav", f"{pref}{laras}{base_d}h.wav"]
        if laras == "PL" and base_d == "4" and inst == "bonang_p":
            cands.append("BPPL5.wav")
    elif inst == "gambang":
        # Pelog Gambang omits 4 & 7 (standard Javanese Gambang Nem); map 7->6h, 4->3
        gd = base_d
        g_hi = high
        if laras == "PL" and gd == "7":
            gd, g_hi = "6", True
        elif laras == "PL" and gd == "4":
            gd = "3"
        if g_hi:
            cands = [f"G{laras}{gd}h.wav", f"G{laras}{gd}.wav"]
        else:
            cands = [f"G{laras}{gd}.wav", f"G{laras}{gd}h.wav"]
    elif inst == "gender":
        gd = "5" if (laras == "PL" and base_d == "4") else base_d
        if high:
            cands = [f"GB{laras}{gd}h.wav", f"GB{laras}{gd}.wav"]
        elif d.endswith("l"):
            cands = [f"GB{laras}{gd}l.wav", f"GB{laras}{gd}.wav"]
        else:
            cands = [f"GB{laras}{gd}.wav", f"GB{laras}{gd}h.wav"]
    else:
        # slenthem, demung, saron, peking
        if high:
            cands = [f"{pref}{laras}{base_d}h.wav", f"{pref}{laras}{base_d}.wav"]
        elif d.endswith("l"):
            cands = [f"{pref}{laras}{d}.wav", f"{pref}{laras}{base_d}.wav"]
        else:
            cands = [f"{pref}{laras}{base_d}.wav", f"{pref}{laras}{base_d}h.wav"]

    for c in cands:
        if c in GFULL:
            return c
    # Ultimate safe fallback in same laras
    for c in (f"{pref}{laras}6.wav", f"{pref}{laras}5.wav", f"{pref}{laras}1.wav", f"{pref}{laras}6f.wav"):
        if c in GFULL:
            return c
    raise KeyError(f"Missing gamelan sample for {inst} {laras} {deg}")

# ---------------------------------------------------------------- SUPERCOLLIDER SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. REAL JAVANESE GAMELAN KEY PLAYBACK (Natural key-by-key bronze/wood strike + optional pemade damping!)
SynthDef(\gamKey, { |out=4, wetBus=10, buf=20, rate=0.976, dur=0.55, rel=0.22, amp=0.45,
    pan=0.0, hpHz=120, lpHz=9500, wetSend=0.45, ombak=0.0|
    var sigL, sigR, sig, env, r2;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), loop: 0);
    // Optional gentle natural paired-instrument ombak shimmer on Bonang / Gender
    r2 = rate * (1.0 + ombak);
    sigR = Select.ar(ombak > 0.0005, [
        sig[1],
        (sig[1] * 0.62) + (PlayBuf.ar(2, buf, r2 * BufRateScale.kr(buf), loop: 0)[1] * 0.38)
    ]);
    sigL = sig[0];
    env = EnvGen.kr(Env.linen(0.0015, (dur - 0.002).max(0.03), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([sigL, sigR], lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.90);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 2. REAL CEREMONIAL GONG AGENG / GONG SUWUKAN / KEMPUL / KENONG (Full natural bronze resonance!)
SynthDef(\gamGong, { |out=4, wetBus=10, buf=20, rate=0.976, dur=4.2, rel=1.6, amp=0.62,
    pan=0.0, hpHz=42, lpHz=4800, wetSend=0.55|
    var sig, env;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), loop: 0);
    env = EnvGen.kr(Env.linen(0.004, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.88);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 3. REAL JAVANESE KENDANG CONDUCTOR (Ageng DHA, Ciblon DLANG/LUNG/TAK/THUNG/TONG, Ketipung DHUNG/TAK)
SynthDef(\kendangHit, { |out=30, drumWet=32, buf=30, rate=1.0, amp=0.65, hpHz=65, lpHz=8200, pan=0.0, revSend=0.22|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 4. LARAS-TUNED BREATHY JAVANESE SULING BAMBOO FLUTE + SOFT REBAB (Pure velvety wind-string, zero nasal meow!)
SynthDef(\rebabLaras, { |out=4, wetBus=10, midiStart=69.0, midiEnd=69.0, slideSec=0.14, dur=1.8,
    atk=0.26, rel=0.70, amp=0.26, bow=0.36, blow=0.58, geom=0.34, bright=0.34, pan=0.0, wetSend=0.78|
    var pit, gateEnv, elem, flute, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [slideSec], \sine)) + (SinOsc.kr(4.8, Rand(0, 6.28)) * 0.10);
    gateEnv = EnvGen.kr(Env([0, 1, 1, 0], [atk, (dur - atk).max(0.08), 0.16], \sine));
    elem = MiElements.ar(0, 0, gate: gateEnv, pit: pit, strength: 0.48, contour: 0.22,
                         bow_level: bow, blow_level: blow, strike_level: 0.0,
                         flow: 0.44, mallet: 0.3, bow_timb: 0.34, blow_timb: 0.44, strike_timb: 0.4,
                         geom: geom, bright: bright, damp: 0.78, pos: 0.30, space: 0.38, model: 0);
    // Warm bamboo flute sine fundamental reinforcement for pure Javanese Suling tone
    flute = SinOsc.ar(pit.midicps) * 0.18 + BPF.ar(PinkNoise.ar(0.05), pit.midicps * 2.0, 0.35);
    env = EnvGen.kr(Env.linen(atk * 0.75, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar((elem * 0.78) + (flute ! 2), 2550), 310);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.62);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 5. LARAS-TUNED D&B SUB / REESE BASS (Locked directly to exact Slenthem/Kenong/Gong Hz — ZERO pitch clash!)
SynthDef(\larasSub, { |out=20, freqStart=55.0, freqEnd=55.0, glide=0.04, dur=0.45, amp=0.46,
    reese=0.38, cfBase=0.18, cfPeak=0.38, reson=0.26, drive=1.40|
    var freq, sub, saw, raw, fEnv, filt, env, sig;
    freq = EnvGen.kr(Env([freqStart, freqEnd], [glide.max(0.005)], \exp));
    sub = SinOsc.ar(freq) + (SinOsc.ar(freq * 2.0) * 0.22);
    saw = (Saw.ar(freq * 0.996) + Saw.ar(freq * 1.004)) * 0.5;
    raw = (sub * 0.74) + (saw * reese);
    fEnv = EnvGen.kr(Env.perc(0.008, (dur * 0.68).clip(0.06, 0.28), 1.0, -3.0));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfPeak * fEnv)).clip(0.06, 0.85), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.006, (dur - 0.015).max(0.04), 0.06, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar(filt, 112, 0.9, 2.4), 32) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 6. REAL LIVE ACOUSTIC D&B BREAKBEAT SLICER (Bronze-friendly mid scoop so Saron/Bonang/Peking sing!)
SynthDef(\breakSlice, { |out=30, drumWet=32, buf=0, startFrac=0.0, rate=1.0, dur=0.12, amp=0.68,
    hpHz=105, lpHz=11500, res=0.18, pan=0.0, revSend=0.14, reverse=0|
    var frames, startPos, playRate, sig, env, cfNorm, sigClean, sigFilt;
    frames = BufFrames.kr(buf);
    startPos = (startFrac * frames).clip(0, frames - 64);
    playRate = rate * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(1, buf, playRate, startPos: startPos, loop: 1);
    env = EnvGen.kr(Env.linen(0.002, (dur - 0.006).max(0.01), 0.008, 1.0, \lin), doneAction: 2);
    cfNorm = ((lpHz.cpsmidi - 24) / 108).clip(0.08, 0.98);
    sigClean = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sigFilt  = HPF.ar(MiRipples.ar(sig, cf: cfNorm, reson: res, drive: 1.15), hpHz);
    sig = Select.ar(lpHz < 6500, [sigClean, sigFilt]);
    // Gentle pocket at 950 Hz so real Javanese Saron/Bonang/Peking stay crystal-clear above the break!
    sig = BPeakEQ.ar(sig, 950, 1.1, -2.2);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 7. REAL 909 KICK & STEREO ROOM CLAP
SynthDef(\realOneShot, { |out=30, drumWet=32, buf=16, rate=1.0, amp=0.46, hpHz=34, lpHz=7500, pan=0.0, revSend=0.08|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 8. WARP1 GRANULAR REVERSE BREAK SWELL (Bastion inhale -> Act III Srepegan drop!)
SynthDef(\warpBreakSwell, { |out=30, wetBus=10, buf=0, dur=1.2, amp=0.30, pitchStart=0.80, pitchEnd=1.42|
    var ptr, pit, sig, env, cf;
    ptr = Line.kr(0.85, 0.15, dur);
    pit = XLine.kr(pitchStart, pitchEnd, dur);
    sig = Warp1.ar(1, buf, ptr, pit, windowSize: 0.10, envbufnum: -1, overlaps: 6, windowRandRatio: 0.22);
    cf = XLine.kr(480, 5600, dur);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.94, dur * 0.06], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, cf), 280) * env * amp;
    Out.ar(out, Pan2.ar(sig, 0.0) * 0.45);
    Out.ar(wetBus, Pan2.ar(sig, 0.0) * 0.65);
}).asBytes;

// 9. PENDOPO PAVILION MASTER RACK (Crisp, natural wooden acoustic space + controlled MiClouds air + D&B sidechain!)
SynthDef(\pendopoRack, { |musicBus=4, wetBus=10, bassBus=20, drumBus=30, drumWet=32,
    cloudsPit=12.0, cloudsMix=0.18, jpTime=1.95, jpDamp=0.46, jpMix=0.28, ghMix=0.14, ghTime=0.24,
    duckMusicDepth=0.22, duckBassDepth=0.52, width=0.86,
    tDrop1=4.467, tBastion=13.667, tInhale=15.4, tDrop2=17.367, tVictory=29.817|
    var dryMusic, wetIn, bassIn, drumIn, drumRevIn;
    var drumLow, drumEnv, duckM, duckB;
    var cPos, clouds, jpv, ghole, drumRoom, drums, musicTot, bassTot;
    var macroEnv, mix, mid, side, outSig;

    dryMusic  = In.ar(musicBus, 2);
    wetIn     = In.ar(wetBus, 2);
    bassIn    = In.ar(bassBus, 2);
    drumIn    = In.ar(drumBus, 2);
    drumRevIn = In.ar(drumWet, 2);

    drumLow = LPF.ar((drumIn[0] + drumIn[1]) * 0.5, 210);
    drumEnv = Amplitude.ar(drumLow, 0.003, 0.085).clip(0, 1.2);
    // Light musical ducking on gamelan so bronze stays proud & natural, tight ducking on sub-bass!
    duckM   = (1.0 - (drumEnv * duckMusicDepth * 1.6)).clip(0.66, 1.0);
    duckB   = (1.0 - (drumEnv * duckBassDepth * 2.3)).clip(0.36, 1.0);

    // Subtle MiClouds temple shimmer (keeps bronze crisp & intelligible, never muddy!)
    cPos = 0.25 + (0.45 * SinOsc.kr(0.16).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: 0.58, dens: 0.42,
                         tex: 0.52, drywet: 1.0, in_gain: 1.0, spread: 0.65, rvb: 0.45,
                         fb: 0.20, freeze: 0, mode: 0, lofi: 0);
    clouds = HPF.ar(LPF.ar(clouds, 5400), 360);

    // Warm Javanese wooden Pendopo hall reverb (Eventide JPverb)
    jpv = JPverb.ar((wetIn * 0.85) + (clouds * 0.25), t60: jpTime, damp: jpDamp, size: 1.35,
                    earlyDiff: 0.80, modDepth: 0.14, modFreq: 1.2, low: 0.40, mid: 1.0, high: 0.62,
                    lowcut: 280, highcut: 5200);

    ghole = Greyhole.ar(wetIn * 0.55, delayTime: ghTime, damp: 0.44, size: 1.2, diff: 0.68,
                        feedback: 0.36, modDepth: 0.12, modFreq: 1.0);
    ghole = HPF.ar(LPF.ar(ghole, 4600), 360);

    drumRoom = JPverb.ar(drumRevIn, t60: 0.68, damp: 0.42, size: 0.72, low: 0.18, mid: 0.9, high: 0.68, lowcut: 420, highcut: 6200);
    drums = (drumIn * 0.92) + ((drumIn * 1.32).tanh * 0.12) + (drumRoom * 0.22);

    musicTot = (dryMusic + (clouds * cloudsMix) + (jpv * jpMix) + (ghole * ghMix)) * duckM;
    bassTot  = bassIn * duckB;

    // Macro trailer curve: clear Buka -> bold Act I -> luscious hushed Wayang Patetan (Bastion) -> massive Act III Srepegan -> organic Gong fade!
    macroEnv = EnvGen.kr(Env(
        [0.86, 0.96, 0.98, 0.98, 0.54, 0.54, 1.08, 1.16, 1.16, 0.98, 0.98, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.14, (tInhale - tBastion - 0.14).max(0.1),
         (tDrop2 - tInhale).max(0.1), 0.04, (tVictory - tDrop2 - 0.04).max(0.1), 0.06,
         (31.3 - tVictory - 0.06).max(0.1), 2.6, 4.0],
        [\lin, \lin, \lin, \lin, \lin, \exp, \lin, \lin, \lin, \lin, \sine, \lin]
    ));

    mix = (musicTot + bassTot + drums) * macroEnv;
    mid = (mix[0] + mix[1]) * 0.5;
    side = (mix[0] - mix[1]) * 0.5 * width;
    outSig = [mid + side, mid - side];
    Out.ar(0, Limiter.ar(LeakDC.ar(outSig * 0.78), 0.94, 0.008));
}).asBytes;
'''

# ---------------------------------------------------------------- FOUR AUTHENTIC JAVANESE GENDHING SONGS (S1..S4)
# Every balungan is written in authentic end-weighted 4-beat GATRA (beat index 3 = SELEH goal note!).
# 4 gatra = 16 balungan beats = 1 full Lancaran/Ladrang GONGAN!
# 2 gatra = 8 balungan beats  = 1 rapid Srepegan battle GONGAN!

def get_spec(vid):
    if vid == "s1":
        # S1: LANCARAN MANYURA BREAK — Slendro Pathet Manyura (Joyful, iconic Lancaran -> Srepegan x D&B, 154.5 BPM)
        return {
            "id": "s1",
            "title": "S1 — Lancaran Manyura Break (Slendro Gendhing x D&B)",
            "laras": "SL",
            "bpm": 154.5,
            "form": "lancaran",
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            # Authentic solo Bonang Barung Buka (12 beats leading straight into Gong Ageng '6' at 4.467s!)
            "buka": [
                (0, "3"), (1, "5"), (2, "6"), (3, "5"),
                (4, "3"), (5, "2"), (6, "1"), (7, "2"),
                (8, "3"), (9, "5"), (10, "3"), (11, "2"),
            ],
            "buka_inst": "bonang",
            # Act I: 16-beat Lancaran Manyura Gongan (end-weighted gatra: seleh on beats 3, 7, 11, 15!)
            # Gatra 1: 3 5 6 (5) | Gatra 2: 3 2 1 (6) | Gatra 3: 2 3 5 (3) | Gatra 4: 5 3 2 (6) [GONG!]
            "balungan_act1": [
                "3", "5", "6", "5",
                "3", "2", "1", "6",
                "2", "3", "5", "3",
                "5", "3", "2", "6",
            ],
            # Bastion: Traditional hushed Slendro Manyura Patetan (Gender + Gambang + bowed Rebab)
            "patetan": ["6", "5", "3", "2", "1", "2", "3", "6"],
            # Act III: High-adrenaline 8-beat Srepegan Manyura battle cycles (Gong Suwukan every 8 beats, Gong Ageng every 16!)
            "balungan_act3": [
                "3", "2", "3", "2",  "5", "3", "5", "6",
                "2", "3", "2", "1",  "3", "2", "1", "6",
                "5", "6", "5", "3",  "2", "3", "5", "3",
                "6", "5", "3", "2",  "3", "5", "3", "6",
            ],
            "suwuk_nodes": ["5", "3", "2", "1"],  # 4 Ritual Nodes -> final Gong '6' (A)!
            "final_seleh": "6",
            "breakAct1": "rawcln", "breakAct3": "amen", "breakInhale": "amen",
            "dnbBreakAmp": 0.72, "kick909Amp": 0.38, "subAmp": 0.38, "subReese": 0.36,
            "kendangAmp": 0.68, "useRebab": True, "useGambang": True,
            "cloudsMix": 0.16, "jpMix": 0.26, "jpTime": 1.85, "ghMix": 0.12, "width": 0.98,
        }

    if vid == "s2":
        # S2: SREPEGAN PELOG AMEN — Pelog Pathet Nem (Fierce Wayang Kulit battle gamelan x Chopped AMEN & Reese, 154.5 BPM)
        return {
            "id": "s2",
            "title": "S2 — Srepegan Pelog Amen (Wayang Battle x D&B)",
            "laras": "PL",
            "bpm": 154.5,
            "form": "srepegan",
            "scale_order": ["1", "2", "3", "5", "6"],
            # Fierce Saron + Kendang Ageng Buka calling the demon-king battle!
            "buka": [
                (0, "6"), (1, "5"), (2, "3"), (3, "2"),
                (4, "3"), (5, "5"), (6, "6"), (7, "5"),
                (8, "3"), (9, "2"), (10, "1"), (11, "3"),
            ],
            "buka_inst": "saron",
            # Act I: Dark hypnotic Pelog Nem Srepegan (8-beat urgent gongan!)
            # 6 5 6 (5) | 3 2 1 (6)  ||  2 3 5 (3) | 5 3 2 (6)
            "balungan_act1": [
                "6", "5", "6", "5",
                "3", "2", "1", "6",
                "2", "3", "5", "3",
                "5", "3", "2", "6",
            ],
            "patetan": ["6", "5", "3", "2", "1", "3", "5", "6"],
            # Act III: Blistering Sampakan / Srepegan Pelog Nem chase!
            "balungan_act3": [
                "3", "2", "3", "2",  "5", "3", "5", "6",
                "5", "6", "5", "3",  "2", "1", "2", "6",
                "6", "5", "6", "5",  "3", "5", "3", "2",
                "1", "2", "3", "5",  "3", "2", "1", "6",
            ],
            "suwuk_nodes": ["5", "3", "2", "1"],
            "final_seleh": "6",
            "breakAct1": "rawcln", "breakAct3": "amen", "breakInhale": "amen",
            "dnbBreakAmp": 0.78, "kick909Amp": 0.40, "subAmp": 0.40, "subReese": 0.56,
            "kendangAmp": 0.72, "useRebab": True, "useGambang": True,
            "cloudsMix": 0.14, "jpMix": 0.24, "jpTime": 1.75, "ghMix": 0.10, "width": 0.96,
        }

    if vid == "s3":
        # S3: LADRANG BARANG LIQUID — Pelog Pathet Barang (Royal Court Gendhing with iconic '7' barang x Liquid D&B, 144.8 BPM)
        return {
            "id": "s3",
            "title": "S3 — Ladrang Barang Liquid (Court Pelog 7 x Liquid D&B)",
            "laras": "PL",
            "bpm": 144.8,
            "form": "ladrang",
            "scale_order": ["2", "3", "5", "6", "7"],
            # Lush Gender + Bonang + Rebab courtly Buka in Pelog Barang!
            "buka": [
                (0, "7"), (1, "6"), (2, "5"), (3, "3"),
                (4, "2"), (5, "3"), (6, "5"), (7, "6"),
                (8, "7"), (9, "5"), (10, "6"), (11, "7"),
            ],
            "buka_inst": "gender",
            # Act I: Singing royal court Ladrang Pelog Barang (7-6-5-3-2, seleh on 3, 2, 7, 6!)
            "balungan_act1": [
                "7", "6", "7", "6",
                "5", "3", "2", "3",
                "5", "6", "7", "5",
                "6", "7", "5", "6",
            ],
            "patetan": ["7", "6", "5", "3", "2", "5", "7", "6"],
            # Act III: Soaring Pelog Barang double-density Imbal + Liquid D&B!
            "balungan_act3": [
                "7", "6", "5", "6",  "7", "5", "3", "2",
                "3", "5", "6", "7",  "6", "5", "7", "6",
                "2", "3", "5", "3",  "6", "5", "7", "5",
                "7", "6", "5", "3",  "5", "6", "7", "6",
            ],
            "suwuk_nodes": ["5", "6", "7", "5"],
            "final_seleh": "6",
            "breakAct1": "bllstmp", "breakAct3": "rawcln", "breakInhale": "bllstmp",
            "dnbBreakAmp": 0.66, "kick909Amp": 0.36, "subAmp": 0.38, "subReese": 0.30,
            "kendangAmp": 0.62, "useRebab": True, "useGambang": True,
            "cloudsMix": 0.28, "jpMix": 0.36, "jpTime": 2.35, "ghMix": 0.18, "width": 0.98,
        }

    if vid == "s4":
        # S4: GANGSARAN JUNGLE — Slendro Pathet Sanga (Hypnotic ritual Gangsaran -> Srepegan x Sidestick/AMEN Jungle, 162.0 BPM)
        return {
            "id": "s4",
            "title": "S4 — Gangsaran Jungle (Slendro Sanga Ritual x Jungle)",
            "laras": "SL",
            "bpm": 162.0,
            "form": "gangsaran",
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            # Hypnotic pulsing Gangsaran Bonang + Kendang Ciblon Buka!
            "buka": [
                (0, "6"), (1, "6"), (2, "5"), (3, "6"),
                (4, "5"), (5, "3"), (6, "5"), (7, "6"),
                (8, "5"), (9, "3"), (10, "2"), (11, "5"),
            ],
            "buka_inst": "bonang",
            # Act I: Iconic hypnotic Gangsaran pulsing trance around '6' & '5' -> '2' -> '6'!
            "balungan_act1": [
                "6", "5", "6", "5",
                "6", "5", "6", "2",
                "5", "3", "5", "3",
                "5", "3", "2", "6",
            ],
            "patetan": ["6", "5", "2", "1", "2", "5", "3", "6"],
            # Act III: Liberation from Gangsaran trance into ecstatic Slendro Sanga Srepegan Jungle!
            "balungan_act3": [
                "5", "6", "5", "3",  "2", "1", "2", "5",
                "6", "5", "3", "2",  "1", "2", "5", "6",
                "5", "6", "5", "6",  "3", "5", "3", "2",
                "1", "2", "5", "3",  "2", "1", "5", "6",
            ],
            "suwuk_nodes": ["2", "1", "5", "3"],
            "final_seleh": "6",
            "breakAct1": "sdstck", "breakAct3": "amen", "breakInhale": "sdstck",
            "dnbBreakAmp": 0.76, "kick909Amp": 0.40, "subAmp": 0.40, "subReese": 0.44,
            "kendangAmp": 0.74, "useRebab": False, "useGambang": True,
            "cloudsMix": 0.14, "jpMix": 0.24, "jpTime": 1.80, "ghMix": 0.12, "width": 0.96,
        }
    raise ValueError(vid)

# ---------------------------------------------------------------- AUTHENTIC KARAWITAN SCORE BUILDER
def neighbor_deg(scale_order, deg, offset):
    """Step up/down inside the authentic Javanese pathet scale for Mipil, Imbal, Cengkok & Gambang runs."""
    d = str(deg)
    if d in scale_order:
        idx = scale_order.index(d)
    else:
        idx = len(scale_order) - 1
    return scale_order[(idx + offset) % len(scale_order)]

def build_sc_script(spec, osc_path):
    laras = spec["laras"]
    bpm = spec["bpm"]
    # 1 Balungan beat = 1 quarter note (so 4 balungan beats = 1 gatra = 1 D&B bar; 16 balungan beats = 4 D&B bars = 1 full Gongan!)
    beat = 60.0 / bpm
    sub16 = beat / 4.0       # 16th-note grid (4 sub-steps per balungan beat = authentic Irama Tanggung / Dadi!)
    bar = 4.0 * beat         # 1 Gatra = 4 Balungan beats

    # Allocate ONLY the exact buffers needed for this track's laras + breaks + Kendang!
    buf_map = {}
    buf_files = []
    next_buf = [0]

    def alloc_buf(key, filepath):
        if key not in buf_map:
            bnum = next_buf[0]
            next_buf[0] += 1
            buf_map[key] = bnum
            buf_files.append((bnum, filepath.replace("\\", "/")))
        return buf_map[key]

    # Fixed breakbeat & 909 buffers
    for bkey in ("amen", "rawcln", "sdstck", "bllstmp"):
        alloc_buf(f"brk:{bkey}", SMETA[bkey]["file"])
    alloc_buf("kick909", SMETA["kick909"])
    alloc_buf("clap1", SMETA["clap1"])

    # Kendang Ageng + Ciblon + Ketipung buffers
    for kname in ("DHA", "DHUNG", "DLANG", "LUNG", "TAK", "THUNG", "TONG", "KETIPUNG_TAK"):
        alloc_buf(f"ken:{kname}", GFULL[f"{kname}.wav"]["file"])

    # Gongs & Kethuk/Kempyang
    alloc_buf("gong:GAf", GFULL["GAf.wav"]["file"])
    alloc_buf("gong:GAp", GFULL["GAp.wav"]["file"])
    alloc_buf("gong:GSf", GFULL["GSf.wav"]["file"])
    alloc_buf("gong:GSp", GFULL["GSp.wav"]["file"])
    kt_wav = "KtSL2.wav" if laras == "SL" else "KtPL6.wav"
    kp_wav = "KpSL1.wav" if laras == "SL" else "KpPL6.wav"
    alloc_buf("kethuk", GFULL[kt_wav]["file"])
    alloc_buf("kempyang", GFULL[kp_wav]["file"])

    def key_buf(inst, deg, high=False):
        wav = resolve_key_sample(inst, laras, deg, high=high)
        return alloc_buf(f"gam:{wav}", GFULL[wav]["file"])

    events = []
    def add_synth(t, sdef, group=10, **kwargs):
        if t < 0.008 or t > TARGET_DURATION - 0.15:
            return
        args = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def play_gam(t, inst, deg, dur=0.50, rel=0.22, amp=0.40, pan=0.0, high=False, hp=120.0, lp=9200.0, wet=0.40, ombak=0.0):
        b = key_buf(inst, deg, high=high)
        add_synth(t, "gamKey", 10, out=4, wetBus=10, buf=b, rate=LARAS_RATE,
                  dur=dur, rel=rel, amp=amp, pan=pan, hpHz=hp, lpHz=lp, wetSend=wet, ombak=ombak)

    def play_ken(t, kname, amp=0.55, pan=0.0, rate=1.0, rev=0.20):
        add_synth(t, "kendangHit", 10, out=30, drumWet=32, buf=buf_map[f"ken:{kname}"],
                  rate=rate, amp=amp * spec["kendangAmp"], hpHz=65.0, lpHz=8000.0, pan=pan, revSend=rev)

    def play_gong(t, gkey="GAf", amp=0.65, dur=4.2, rel=1.6, pan=0.0, wet=0.52):
        add_synth(t, "gamGong", 10, out=4, wetBus=10, buf=buf_map[f"gong:{gkey}"],
                  rate=LARAS_RATE, dur=dur, rel=rel, amp=amp, pan=pan, hpHz=42.0, lpHz=4600.0, wetSend=wet)

    def play_colotomic(t, inst, deg, amp=0.52, dur=1.8, rel=0.85, pan=0.0, wet=0.48):
        b = key_buf(inst, deg, high=False)
        hp = 68.0 if inst == "kempul" else 180.0
        add_synth(t, "gamGong", 10, out=4, wetBus=10, buf=b,
                  rate=LARAS_RATE, dur=dur, rel=rel, amp=amp, pan=pan, hpHz=hp, lpHz=5200.0, wetSend=wet)

    scale_ord = spec["scale_order"]

    # ================================================================
    # SECTION 1: TRADITIONAL JAVANESE BUKA (0.00s -> 4.467s Flash #1!)
    # ================================================================
    # Subtle soft Gong Ageng breath at 0.85s (Sigil appear) -> solo Buka phrase calling the whole orchestra into Gong at 4.467s!
    play_gong(T_SIGIL, "GAp", amp=0.38, dur=3.2, rel=1.4, wet=0.62)
    buka_len = 12  # 12 beats before T_DROP1, spaced cleanly from ~0.95s -> 4.467s
    buka_step = min(beat * 0.78, (T_DROP1 - 0.90) / buka_len)
    t_buka0 = T_DROP1 - buka_len * buka_step

    for idx, deg in spec["buka"]:
        tb = t_buka0 + idx * buka_step
        u = idx / float(buka_len)
        b_inst = spec["buka_inst"]
        # Solo Buka lead instrument (Bonang Barung / Saron / Gender)
        play_gam(tb, b_inst, deg, dur=buka_step * 1.35, rel=0.34,
                 amp=0.38 + 0.14 * u, pan=-0.12 + 0.24 * (idx % 2),
                 high=(b_inst == "bonang" and idx >= 8), hp=150.0, lp=8800.0, wet=0.55, ombak=0.004)
        # On last 4 beats of Buka, Saron Barung + Gender join in and Kendang cues the orchestra!
        if idx >= 8:
            play_gam(tb, "saron", deg, dur=buka_step * 1.10, rel=0.18, amp=0.32 + 0.10 * u, pan=-0.22, hp=220.0, wet=0.40)
            play_gam(tb, "slenthem", deg, dur=buka_step * 1.30, rel=0.35, amp=0.36, pan=0.04, hp=85.0, lp=3200.0, wet=0.35)
        if idx == 8:
            play_ken(tb, "DHUNG", amp=0.56, pan=0.04)
        elif idx == 9:
            play_ken(tb, "TAK", amp=0.52, pan=-0.06)
        elif idx == 10:
            play_ken(tb, "DLANG", amp=0.66, pan=0.0)
            play_ken(tb + buka_step * 0.5, "KETIPUNG_TAK", amp=0.46, pan=-0.08)
        elif idx == 11:
            play_ken(tb, "DHA", amp=0.78, pan=0.0)
            play_ken(tb + buka_step * 0.5, "TAK", amp=0.62, pan=-0.06)
            play_ken(tb + buka_step * 0.75, "DLANG", amp=0.68, pan=0.04)

    # Expressive breathy Javanese Suling bamboo flute sigh over the Buka
    if spec["useRebab"]:
        m0 = laras_rebab_midi(laras, spec["buka"][0][1], oct_shift=1)
        m1 = laras_rebab_midi(laras, spec["final_seleh"], oct_shift=1)
        add_synth(T_SIGIL + 0.30, "rebabLaras", 10, out=4, wetBus=10, midiStart=m0, midiEnd=m1,
                  slideSec=0.18, dur=2.2, atk=0.36, rel=0.80, amp=0.20, bow=0.30, blow=0.62, pan=0.18, wetSend=0.78)

    # ================================================================
    # HELPER: RENDER ONE FULL GAMELAN ACT (Authentic Karawitan + D&B!)
    # ================================================================
    def render_gamelan_act(t_start, t_end, balungan, is_act3=False):
        n_beats = int(math.floor((t_end - t_start) / beat))
        b_key = spec["breakAct3"] if is_act3 else spec["breakAct1"]
        b_info = SMETA[b_key]
        b_buf = buf_map[f"brk:{b_key}"]
        brk_rate = bpm / b_info["bpm"]
        is_srepegan = is_act3 or (spec["form"] == "srepegan")
        gongan_len = 8 if is_srepegan else 16

        # Initial colossal Gong Ageng + Kenong + 909/Sub impact right on the Drop (t_start = end of Buka / Patetan!)
        play_gong(t_start, "GAf", amp=0.76 if is_act3 else 0.70, dur=4.4, rel=1.6, wet=0.55)
        play_colotomic(t_start, "kenong", spec["final_seleh"], amp=0.48, dur=1.6, rel=0.7, pan=0.26, wet=0.48)
        add_synth(t_start, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                  rate=1.0, amp=spec["kick909Amp"] * 1.15, hpHz=34.0, lpHz=4200.0, revSend=0.05)

        prev_sub_hz = laras_sub_hz(laras, spec["final_seleh"])

        for b_idx in range(n_beats):
            tb = t_start + b_idx * beat
            if tb >= t_end - 0.04:
                break
            # Stop right before the 4 Ritual Nodes in Act III (28.367s) so the Suwuk cadence owns them cleanly!
            if is_act3 and tb >= T_RITUAL_NODES[0] - 0.06:
                break
            # Leave 2-beat clean breath right before Dark Bastion (13.667s)
            if (not is_act3) and tb >= T_BASTION - beat * 0.45:
                break

            pos_g = b_idx % gongan_len         # position inside current gongan (0..15 or 0..7)
            pos_4 = b_idx % 4                  # position inside current 4-beat GATRA (0, 1, 2, 3=SELEH!)
            is_seleh = (pos_4 == 3)
            is_gong_beat = (pos_g == gongan_len - 1) and (b_idx > 0)

            deg = balungan[b_idx % len(balungan)]
            next_deg = balungan[(b_idx + 1) % len(balungan)]
            # End-weighted Javanese phrasing: dynamics lean TOWARD beat 3 (the seleh)!
            gatra_weight = [0.84, 0.88, 0.94, 1.12][pos_4]
            act_boost = 1.10 if is_act3 else 1.00

            # --------------------------------------------------------
            # A. COLOTOMIC STRUCTURE (Kethuk, Kempyang, Kempul, Kenong, Gong!)
            # --------------------------------------------------------
            if is_gong_beat:
                # Full Gong Ageng every 16 beats; Gong Suwukan on intermediate 8-beat Srepegan cycles!
                if (b_idx % 16) == 15 or not is_srepegan:
                    play_gong(tb, "GAf", amp=0.72 * act_boost, dur=4.0, rel=1.5, wet=0.52)
                else:
                    play_gong(tb, "GSf", amp=0.64 * act_boost, dur=3.2, rel=1.2, wet=0.50)

            # Kenong rings on every gatra seleh (pos_4 == 3) at the EXACT seleh pitch!
            if is_seleh:
                play_colotomic(tb, "kenong", deg, amp=0.46 * act_boost, dur=beat * 3.2, rel=0.75, pan=0.28, wet=0.46)
                # In Srepegan, rapid Kenong also reinforces beat 1 (pos_4 == 1)!
            elif is_srepegan and pos_4 == 1:
                play_colotomic(tb, "kenong", deg, amp=0.30 * act_boost, dur=beat * 1.6, rel=0.45, pan=0.28, wet=0.40)

            # Kempul hits on midpoints (pos_4 == 1), respecting Javanese 'wela' silence on very first gatra!
            if pos_4 == 1 and (b_idx >= 4 or is_srepegan):
                play_colotomic(tb, "kempul", deg, amp=0.44 * act_boost, dur=beat * 2.4, rel=0.80, pan=-0.28, wet=0.44)

            # Kethuk (weak beats 0, 2) & Kempyang (half-beat offbeats) = hypnotic Javanese metallic pulse!
            if pos_4 in (0, 2):
                add_synth(tb, "gamKey", 10, out=4, wetBus=10, buf=buf_map["kethuk"], rate=LARAS_RATE,
                          dur=beat * 0.65, rel=0.20, amp=0.28 * act_boost, pan=0.18, hpHz=160.0, lpHz=6000.0, wetSend=0.26)
            if (not is_srepegan and pos_4 in (1, 3)) or is_srepegan:
                add_synth(tb + beat * 0.5, "gamKey", 10, out=4, wetBus=10, buf=buf_map["kempyang"], rate=LARAS_RATE,
                          dur=beat * 0.45, rel=0.16, amp=0.22 * act_boost, pan=-0.18, hpHz=420.0, lpHz=9500.0, wetSend=0.30)

            # --------------------------------------------------------
            # B. THE BALUNGAN LEAD MELODY (Slenthem + Saron Demung + Saron Barung!)
            # --------------------------------------------------------
            # Slenthem: warm deep resonant tube-bass balungan (sustains across beat!)
            play_gam(tb, "slenthem", deg, dur=beat * 1.25, rel=0.38,
                     amp=0.42 * gatra_weight * act_boost, pan=0.03, hp=75.0, lp=2800.0, wet=0.32)
            # Saron Demung: bold low-mid bronze balungan (clean pemade damping!)
            play_gam(tb, "demung", deg, dur=beat * 0.96, rel=0.20,
                     amp=0.38 * gatra_weight * act_boost, pan=0.20, hp=180.0, lp=6200.0, wet=0.34)
            # Saron Barung: crisp singing lead bronze balungan!
            play_gam(tb, "saron", deg, dur=beat * 0.92, rel=0.18,
                     amp=0.44 * gatra_weight * act_boost, pan=-0.22, hp=260.0, lp=8800.0, wet=0.38)

            # --------------------------------------------------------
            # C. PEKING / SARON PANERUS (Authentic paired double-strikes 'nacah': a a b b!)
            # --------------------------------------------------------
            # Real Javanese Peking plays each balungan tone TWICE at 2x speed (or anticipates the next pair)!
            pk_deg = deg if (not is_act3 or pos_4 % 2 == 0) else next_deg
            play_gam(tb, "peking", pk_deg, dur=beat * 0.46, rel=0.11,
                     amp=0.25 * gatra_weight * act_boost, pan=-0.38, hp=520.0, lp=10500.0, wet=0.36)
            play_gam(tb + beat * 0.5, "peking", pk_deg, dur=beat * 0.46, rel=0.11,
                     amp=0.22 * gatra_weight * act_boost, pan=-0.38, hp=520.0, lp=10500.0, wet=0.36)

            # --------------------------------------------------------
            # D. BONANG BARUNG & BONANG PANERUS (Authentic MIPIL in Act I, IMBAL + SEKARAN in Act III!)
            # --------------------------------------------------------
            if not is_act3:
                # MIPIL (anticipatory paired weaving): for gatra pair (a, b), Bonang plays a-b-a-. at 2x!
                pair_a = balungan[(b_idx - (pos_4 % 2)) % len(balungan)]
                pair_b = balungan[(b_idx - (pos_4 % 2) + 1) % len(balungan)]
                if pos_4 % 2 == 0:
                    play_gam(tb, "bonang", pair_a, dur=beat * 0.60, rel=0.22,
                             amp=0.36, pan=0.34, high=False, hp=220.0, wet=0.42, ombak=0.004)
                    play_gam(tb + beat * 0.5, "bonang", pair_b, dur=beat * 0.55, rel=0.22,
                             amp=0.32, pan=0.34, high=False, hp=220.0, wet=0.42, ombak=0.004)
                else:
                    play_gam(tb, "bonang", pair_a, dur=beat * 0.65, rel=0.24,
                             amp=0.34, pan=0.34, high=False, hp=220.0, wet=0.42, ombak=0.004)
                    # Gentle high-octave accent right on the seleh!
                    if is_seleh:
                        play_gam(tb, "bonang", deg, dur=beat * 0.90, rel=0.30,
                                 amp=0.36, pan=0.36, high=True, hp=340.0, wet=0.48, ombak=0.004)
                # Bonang Panerus sparkling double-time mipil filigree
                for sub_i in range(4):
                    bp_d = pair_a if sub_i in (0, 2) else pair_b
                    if sub_i == 3 and not is_seleh:
                        continue
                    play_gam(tb + sub_i * sub16, "bonang_p", bp_d, dur=sub16 * 1.4, rel=0.14,
                             amp=0.16 if sub_i % 2 == 0 else 0.13, pan=-0.46, high=(sub_i == 2), hp=480.0, wet=0.44)
            else:
                # ACT III: EXHILARATING BONANG IMBAL (interlocking Barung + Panerus) + SEKARAN flourish into seleh!
                imbal_lo = deg
                imbal_hi = neighbor_deg(scale_ord, deg, 1)
                if pos_4 == 2:
                    # Authentic SEKARAN flourish racing directly into beat 3 (seleh)!
                    sek = [neighbor_deg(scale_ord, next_deg, 2), neighbor_deg(scale_ord, next_deg, 1),
                           neighbor_deg(scale_ord, next_deg, -1), next_deg]
                    for si, sd in enumerate(sek):
                        play_gam(tb + si * sub16, "bonang", sd, dur=sub16 * 1.6, rel=0.18,
                                 amp=0.34 + 0.03 * si, pan=0.34, high=(si < 2), hp=280.0, wet=0.46, ombak=0.004)
                        play_gam(tb + si * sub16, "bonang_p", sd, dur=sub16 * 1.3, rel=0.14,
                                 amp=0.20, pan=-0.46, high=True, hp=500.0, wet=0.44)
                else:
                    # Interlocking Imbal: Barung on 0, 2; Panerus interlocking on 1, 3!
                    play_gam(tb + 0 * sub16, "bonang", imbal_lo, dur=sub16 * 2.0, rel=0.20,
                             amp=0.38 * gatra_weight, pan=0.34, high=is_seleh, hp=240.0, wet=0.46, ombak=0.004)
                    play_gam(tb + 1 * sub16, "bonang_p", imbal_hi, dur=sub16 * 1.6, rel=0.15,
                             amp=0.22, pan=-0.46, high=True, hp=520.0, wet=0.44)
                    play_gam(tb + 2 * sub16, "bonang", imbal_lo, dur=sub16 * 1.8, rel=0.18,
                             amp=0.34, pan=0.34, high=False, hp=240.0, wet=0.44, ombak=0.004)
                    play_gam(tb + 3 * sub16, "bonang_p", imbal_hi, dur=sub16 * 1.5, rel=0.15,
                             amp=0.24, pan=-0.46, high=True, hp=520.0, wet=0.44)

            # --------------------------------------------------------
            # E. GENDER BARUNG (Two-hand Cengkok) & GAMBANG (Wooden Xylophone Runs!)
            # --------------------------------------------------------
            # Gender Barung weaving warm shimmering two-hand filigree converging on seleh
            g_rh = [neighbor_deg(scale_ord, deg, 1), deg] if not is_seleh else [deg, neighbor_deg(scale_ord, deg, 1)]
            play_gam(tb, "gender", g_rh[0], dur=beat * 0.85, rel=0.30,
                     amp=0.24 * act_boost, pan=0.44, high=True, hp=280.0, wet=0.52, ombak=0.005)
            play_gam(tb + beat * 0.5, "gender", g_rh[1], dur=beat * 0.80, rel=0.28,
                     amp=0.22 * act_boost, pan=0.40, high=False, hp=220.0, wet=0.50, ombak=0.005)

            # Gambang: cascading wooden xylophone 16th-note runs driving into every seleh!
            if spec["useGambang"] and (is_act3 or pos_4 in (2, 3) or spec["form"] == "ladrang"):
                run_offsets = [2, 1, 0, -1] if pos_4 % 2 == 0 else [-1, 0, 1, 0]
                if is_seleh:
                    run_offsets = [1, 2, 1, 0]
                for gi, roff in enumerate(run_offsets):
                    gd = deg if (is_seleh and gi == 3) else neighbor_deg(scale_ord, deg, roff)
                    play_gam(tb + gi * sub16, "gambang", gd, dur=sub16 * 1.25, rel=0.09,
                             amp=(0.24 if is_act3 else 0.19) * (1.12 if gi == 0 else 0.92),
                             pan=-0.52 + 0.04 * gi, high=(gi in (1, 2)), hp=320.0, lp=9800.0, wet=0.34)

            # --------------------------------------------------------
            # F. BREATHY JAVANESE SULING BAMBOO FLUTE (Floating vocal-like melodic arcs across each gatra!)
            # --------------------------------------------------------
            if spec["useRebab"] and pos_4 == 0 and (b_idx % 8 in (0, 4)):
                seleh_d = balungan[(b_idx + 3) % len(balungan)]
                m_start = laras_rebab_midi(laras, deg, oct_shift=1)
                m_end = laras_rebab_midi(laras, seleh_d, oct_shift=1)
                add_synth(tb + beat * 0.4, "rebabLaras", 10, out=4, wetBus=10,
                          midiStart=m_start, midiEnd=m_end, slideSec=0.18, dur=beat * 2.4,
                          atk=0.28, rel=0.65, amp=0.20 if not is_act3 else 0.24,
                          bow=0.30, blow=0.62, pan=0.16, wetSend=0.74)

            # --------------------------------------------------------
            # G. AUTHENTIC JAVANESE KENDANG CONDUCTING (Ciblon + Ageng + Ketipung!)
            # --------------------------------------------------------
            # Classic Javanese Lancaran/Srepegan kendangan phrasing driving toward beat 3 (seleh)!
            if pos_4 == 0:
                play_ken(tb, "DHUNG", amp=0.58 * act_boost, pan=0.04)
                play_ken(tb + 2 * sub16, "TAK", amp=0.44 * act_boost, pan=-0.06)
                if is_act3:
                    play_ken(tb + 3 * sub16, "THUNG", amp=0.42, pan=0.06)
            elif pos_4 == 1:
                play_ken(tb, "THUNG", amp=0.50 * act_boost, pan=0.06)
                play_ken(tb + 1 * sub16, "KETIPUNG_TAK", amp=0.42 * act_boost, pan=-0.08)
                play_ken(tb + 2 * sub16, "DHA", amp=0.62 * act_boost, pan=0.0)
                play_ken(tb + 3 * sub16, "TONG", amp=0.46 * act_boost, pan=0.08)
            elif pos_4 == 2:
                play_ken(tb, "TAK", amp=0.48 * act_boost, pan=-0.06)
                play_ken(tb + 1 * sub16, "LUNG", amp=0.46 * act_boost, pan=0.06)
                play_ken(tb + 2 * sub16, "DLANG", amp=0.64 * act_boost, pan=0.0)
                play_ken(tb + 3 * sub16, "KETIPUNG_TAK", amp=0.48 * act_boost, pan=-0.08)
            else:
                # Beat 3 = SELEH! Big Kendhang Ageng 'DHA' + 'DLANG' landing right with Kenong/Gong!
                play_ken(tb, "DHA", amp=0.76 * act_boost, pan=0.0)
                if is_gong_beat:
                    play_ken(tb + 2 * sub16, "DLANG", amp=0.68 * act_boost, pan=0.04)
                else:
                    play_ken(tb + 2 * sub16, "THUNG", amp=0.48 * act_boost, pan=0.06)
                    play_ken(tb + 3 * sub16, "TAK", amp=0.44 * act_boost, pan=-0.06)

            # --------------------------------------------------------
            # H. LARAS-TUNED D&B SUB / REESE BASS (Locked to exact Slenthem/Seleh Hz!)
            # --------------------------------------------------------
            cur_sub_hz = laras_sub_hz(laras, deg)
            # Play punchy D&B sub pulse on beats 0, 1.5, 2.5, 3 (so sub locks to BOTH D&B groove AND Javanese seleh!)
            if pos_4 == 0:
                add_synth(tb, "larasSub", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz, glide=0.035,
                          dur=beat * 1.45, amp=spec["subAmp"] * act_boost, reese=spec["subReese"],
                          cfBase=0.17, cfPeak=0.34 if is_act3 else 0.26, reson=0.26)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 1:
                add_synth(tb + 2 * sub16, "larasSub", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz, glide=0.025,
                          dur=beat * 0.95, amp=spec["subAmp"] * 0.88 * act_boost, reese=spec["subReese"] * 1.1,
                          cfBase=0.19, cfPeak=0.36 if is_act3 else 0.26, reson=0.28)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 2:
                add_synth(tb + 2 * sub16, "larasSub", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz, glide=0.025,
                          dur=beat * 0.55, amp=spec["subAmp"] * 0.82 * act_boost, reese=spec["subReese"],
                          cfBase=0.18, cfPeak=0.32, reson=0.26)
                prev_sub_hz = cur_sub_hz
            else:
                # Beat 3 = SELEH! Big grounded sub-bass landing right under Kenong & Gong!
                add_synth(tb, "larasSub", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz, glide=0.03,
                          dur=beat * 0.96, amp=spec["subAmp"] * 1.06 * act_boost, reese=spec["subReese"] * 1.15,
                          cfBase=0.18, cfPeak=0.38 if is_act3 else 0.28, reson=0.28)
                prev_sub_hz = cur_sub_hz

            # --------------------------------------------------------
            # I. LIVE SLICED D&B BREAKBEATS (Serving the Gatra & Kendang!)
            # --------------------------------------------------------
            # 1 Gatra = 4 beats = 16 steps of the break!
            if pos_4 == 0:
                gatra_idx = b_idx // 4
                is_fill_gatra = (gatra_idx % 4 == 3)
                if is_act3 and is_fill_gatra:
                    # Energetic jungle/breakcore chop leading directly into the Gong Ageng!
                    smap = [0, 1, 2, 3,  4, 5, 4, 7,  8, 10, 4, 11,  12, 4, 14, 4]
                elif is_act3:
                    # Crisp driving D&B roller with ghost snares
                    smap = [0, 1, 2, 3,  4, 5, 6, 7,  8, 9, 10, 11,  12, 13, 14, 15]
                else:
                    # Clean rolling D&B groove giving full breathing room to the Lancaran/Ladrang bronze!
                    smap = [0, 1, 2, 3,  4, 5, 6, 7,  8, 9, 10, 11,  12, 13, 14, 15]

                g_max_t = min(t_end - 0.04, T_RITUAL_NODES[0] - 0.06) if is_act3 else (T_BASTION - beat * 0.45)
                st = 0
                while st < 16:
                    ts = tb + st * sub16
                    if ts >= g_max_t:
                        break
                    chunk = 1
                    while (st + chunk < 16) and (smap[st + chunk] == smap[st + chunk - 1] + 1) and chunk < 4:
                        if tb + (st + chunk) * sub16 >= g_max_t:
                            break
                        chunk += 1
                    sl = smap[st]
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf,
                              startFrac=sl / (16.0 * b_info["bars"]), rate=brk_rate,
                              dur=min(chunk * sub16 * 1.02, g_max_t - ts),
                              amp=spec["dnbBreakAmp"] * (1.08 if is_act3 else 0.92),
                              hpHz=120.0, lpHz=13800.0 if is_act3 else 11200.0, revSend=0.14)
                    st += chunk

                # Crisp stereo room clap layered lightly on Act III D&B snares (4, 12)
                if is_act3:
                    for cs in (4, 12):
                        tc = tb + cs * sub16
                        if tc < g_max_t:
                            add_synth(tc, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["clap1"],
                                      rate=1.0, amp=0.22, hpHz=420.0, lpHz=10500.0, revSend=0.22)

                # Punchy 909 kick on classic D&B two-step (0, 10) + extra punch on seleh (12) in Act III!
                k_pos = [0, 10] if not is_act3 else [0, 10, 12]
                for ks in k_pos:
                    tk = tb + ks * sub16
                    if tk < g_max_t:
                        add_synth(tk, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                                  rate=1.0, amp=spec["kick909Amp"] * (1.05 if is_act3 else 0.88),
                                  hpHz=34.0, lpHz=3800.0, revSend=0.04)

    # Render Act I (4.467s -> 13.667s)
    render_gamelan_act(T_DROP1, T_BASTION, spec["balungan_act1"], is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = AUTHENTIC WAYANG KULIT PATETAN (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - 4.0 * beat  # ~15.8s: Kendang seseg pickup into Act III!
    # Soft distant Gong Ageng marking the scene shift into Dark Bastion!
    play_gong(T_BASTION + 0.04, "GAp", amp=0.40, dur=3.4, rel=1.4, wet=0.64)

    # Hushed, mystical Patetan: free-flowing Gender Barung + warm Slenthem + delicate Gambang + velvety Suling flute!
    pat = spec["patetan"]
    pat_span = (t_inh - T_BASTION - 0.15)
    pat_step = pat_span / max(1, len(pat))
    for pi, pdeg in enumerate(pat):
        tp = T_BASTION + 0.12 + pi * pat_step
        play_gam(tp, "gender", pdeg, dur=pat_step * 2.1, rel=0.75, amp=0.46,
                 pan=-0.34 + 0.68 * (pi % 2), high=(pi % 3 == 1), hp=180.0, lp=6400.0, wet=0.68, ombak=0.005)
        if pi in (0, 4):
            play_gam(tp, "slenthem", pdeg, dur=pat_step * 3.0, rel=0.85, amp=0.38,
                     pan=0.0, hp=75.0, lp=2600.0, wet=0.50)
        if pi % 2 == 0:
            play_gam(tp + pat_step * 0.35, "gambang", neighbor_deg(scale_ord, pdeg, 1), dur=pat_step * 0.9, rel=0.18,
                     amp=0.25, pan=0.38, high=True, hp=340.0, lp=7800.0, wet=0.52)

    # Pure breathy Javanese Suling bamboo flute sigh floating over the Patetan (gentle ornament, zero meow!)
    m_p0 = laras_rebab_midi(laras, pat[1], oct_shift=1)
    m_p1 = laras_rebab_midi(laras, pat[3], oct_shift=1)
    m_p2 = laras_rebab_midi(laras, spec["final_seleh"], oct_shift=1)
    add_synth(T_BASTION + 0.30, "rebabLaras", 10, out=4, wetBus=10, midiStart=m_p0, midiEnd=m_p1,
              slideSec=0.16, dur=1.15, atk=0.28, rel=0.70, amp=0.22, bow=0.32, blow=0.62, pan=-0.16, wetSend=0.84)
    add_synth(T_BASTION + 1.40, "rebabLaras", 10, out=4, wetBus=10, midiStart=m_p1, midiEnd=m_p2,
              slideSec=0.16, dur=1.10, atk=0.26, rel=0.65, amp=0.24, bow=0.32, blow=0.62, pan=0.16, wetSend=0.84)

    # Inhale Pickup (t_inh -> 17.367s): Authentic Kendang Ciblon SESEG acceleration + Bonang pickup + Warp1 break swell!
    inh_dur = T_DROP2 - t_inh
    add_synth(t_inh, "warpBreakSwell", 10, out=30, wetBus=10, buf=buf_map[f"brk:{spec['breakInhale']}"],
              dur=inh_dur, amp=0.28, pitchStart=0.82, pitchEnd=1.45)
    # 8 accelerating hits calling Act III Srepegan!
    inh_notes = spec["balungan_act3"][-8:]
    for ii in range(8):
        u = ii / 8.0
        ti = t_inh + ii * (inh_dur / 8.0)
        ideg = inh_notes[ii % len(inh_notes)]
        play_gam(ti, "bonang", ideg, dur=0.28, rel=0.18, amp=0.28 + 0.20 * u,
                 pan=-0.28 + 0.56 * (ii % 2), high=(ii >= 4), hp=240.0, wet=0.45, ombak=0.004)
        play_gam(ti, "saron", ideg, dur=0.24, rel=0.14, amp=0.24 + 0.22 * u, pan=-0.18, hp=260.0, wet=0.38)
        ksyl = ["DHUNG", "TAK", "THUNG", "DHA", "TAK", "DLANG", "DHA", "DLANG"][ii]
        play_ken(ti, ksyl, amp=0.46 + 0.36 * u, pan=-0.06 + 0.12 * (ii % 2))
        if ii >= 5:
            play_ken(ti + (inh_dur / 16.0), "KETIPUNG_TAK", amp=0.56, pan=-0.08)

    # ================================================================
    # SECTION 3: ACT III = SREPEGAN / SESEG BATTLE CLIMAX (17.367s -> 28.367s)
    # ================================================================
    render_gamelan_act(T_DROP2, T_VICTORY, spec["balungan_act3"], is_act3=True)

    # ================================================================
    # SECTION 4: 4 RITUAL NODES (28.367..29.417s) = AUTHENTIC JAVANESE SUWUK CADENCE -> FINAL GONG AGENG (29.817s)!
    # ================================================================
    # Classic decelerating Suwuk: full Saron + Demung + Slenthem + Bonang + Kenong + Kendang + Sub stepping down into the final Gong!
    for idx, tn in enumerate(T_RITUAL_NODES):
        ndeg = spec["suwuk_nodes"][idx]
        play_gam(tn, "slenthem", ndeg, dur=0.55, rel=0.30, amp=0.52, pan=0.0, hp=75.0, lp=3000.0, wet=0.42)
        play_gam(tn, "demung", ndeg, dur=0.42, rel=0.20, amp=0.48, pan=0.22, hp=180.0, wet=0.42)
        play_gam(tn, "saron", ndeg, dur=0.40, rel=0.18, amp=0.52, pan=-0.22, hp=250.0, wet=0.46)
        play_gam(tn, "bonang", ndeg, dur=0.48, rel=0.26, amp=0.46, pan=0.34, high=(idx >= 2), hp=240.0, wet=0.50, ombak=0.004)
        play_colotomic(tn, "kenong", ndeg, amp=0.46, dur=0.85, rel=0.45, pan=-0.28 + 0.18 * idx, wet=0.52)
        # Kendang Ageng + Ciblon Suwuk drum cadence + rising snare roll into Victory!
        ks = ["DHUNG", "DHA", "DLANG", "DHA"][idx]
        play_ken(tn, ks, amp=0.78 + 0.06 * idx, pan=0.0)
        add_synth(tn, "larasSub", 10, out=20, freqStart=laras_sub_hz(laras, ndeg), freqEnd=laras_sub_hz(laras, ndeg),
                  glide=0.01, dur=0.36, amp=spec["subAmp"] * 1.05, reese=spec["subReese"], cfBase=0.22, cfPeak=0.40)
        # Crisp break snare accent on each Ritual Node
        b_info = SMETA[spec["breakAct3"]]
        add_synth(tn, "breakSlice", 10, out=30, drumWet=32, buf=buf_map[f"brk:{spec['breakAct3']}"],
                  startFrac=4.0 / (16.0 * b_info["bars"]), rate=(bpm / b_info["bpm"]) * (2.0 ** (idx * 1.1 / 12.0)),
                  dur=0.16, amp=spec["dnbBreakAmp"] * 0.96, hpHz=120.0, lpHz=10500.0, revSend=0.26)

    # FINAL COLOSSAL GONG AGENG + FULL ENSEMBLE SELEH '6' (A) ON VICTORY (29.817s) -> Fades cleanly before Sanctus Chimes!
    fdeg = spec["final_seleh"]
    play_gong(T_VICTORY, "GAf", amp=0.88, dur=3.8, rel=1.4, wet=0.58)
    play_colotomic(T_VICTORY, "kenong", fdeg, amp=0.56, dur=3.2, rel=1.2, pan=0.26, wet=0.58)
    play_colotomic(T_VICTORY, "kempul", fdeg, amp=0.48, dur=3.0, rel=1.1, pan=-0.26, wet=0.54)
    play_gam(T_VICTORY, "slenthem", fdeg, dur=3.0, rel=1.2, amp=0.54, pan=0.0, hp=70.0, lp=2600.0, wet=0.48)
    play_gam(T_VICTORY, "saron", fdeg, dur=2.2, rel=0.9, amp=0.46, pan=-0.22, hp=240.0, wet=0.54)
    play_gam(T_VICTORY, "bonang", fdeg, dur=2.4, rel=1.0, amp=0.48, pan=0.32, high=True, hp=240.0, wet=0.56, ombak=0.005)
    play_gam(T_VICTORY + 0.04, "gender", fdeg, dur=2.6, rel=1.1, amp=0.42, pan=-0.36, high=False, hp=200.0, wet=0.62, ombak=0.005)
    play_ken(T_VICTORY, "DHA", amp=0.86, pan=0.0, rev=0.35)
    add_synth(T_VICTORY, "larasSub", 10, out=20, freqStart=laras_sub_hz(laras, fdeg), freqEnd=laras_sub_hz(laras, fdeg),
              glide=0.01, dur=2.2, amp=spec["subAmp"] * 1.05, reese=0.22, cfBase=0.14, cfPeak=0.28)
    add_synth(T_VICTORY, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
              rate=1.0, amp=spec["kick909Amp"] * 1.10, hpHz=34.0, lpHz=3600.0, revSend=0.08)

    events.sort(key=lambda x: x[0])

    lines = [
        "(",
        "try {",
        f'    var oscPath = "{osc_path.replace(chr(92), "/")}";',
        "    var defs = [",
    ]
    sd_blocks = [blk.strip() for blk in SC_SYNTHDEFS.split(".asBytes;") if blk.strip()]
    for b_idx, blk in enumerate(sd_blocks):
        comma = "," if b_idx < len(sd_blocks) - 1 else ""
        lines.append(f"        ({blk}.asBytes){comma}")
    lines.append("    ];")
    lines.append("    var scoreList = List.new;")
    lines.append("    defs.do { |b| scoreList.add([0.0, [\\d_recv, b]]); };")
    lines.append("    scoreList.add([0.0, [\\g_new, 10, 0, 0]]);")
    lines.append("    scoreList.add([0.0, [\\g_new, 20, 3, 10]]);")
    for bnum, bpath in buf_files:
        lines.append(f'    scoreList.add([0.0, [\\b_allocRead, {bnum}, "{bpath}"]]);')
    lines.append(
        f"    scoreList.add([0.005, [\\s_new, \\pendopoRack, 100, 0, 20, "
        f"\\cloudsPit, 12.0, \\cloudsMix, {spec['cloudsMix']}, "
        f"\\jpTime, {spec['jpTime']}, \\jpMix, {spec['jpMix']}, \\ghMix, {spec['ghMix']}, "
        f"\\ghTime, {sub16 * 3.0:.4f}, \\width, {spec['width']}, "
        f"\\tDrop1, {T_DROP1}, \\tBastion, {T_BASTION}, \\tInhale, {t_inh:.4f}, "
        f"\\tDrop2, {T_DROP2}, \\tVictory, {T_VICTORY}]]);"
    )
    for t_ev, msg in events:
        lines.append(f"    scoreList.add([{t_ev:.5f}, {msg}]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.02:.3f}, [\\g_freeAll, 10]]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.03:.3f}, [\\n_free, 100]]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.06:.3f}, [\\c_set, 0, 0]]);")
    lines.append("    Score(scoreList.asArray).write(oscPath);")
    lines.append('    "SCORE_WRITTEN_OK".postln;')
    lines.append("    0.exit;")
    lines.append("} { |err| err.reportError; 1.exit; };")
    lines.append(")")
    return "\n".join(lines), len(buf_files), len(events)

# ---------------------------------------------------------------- 64-BIT TRANSPARENT MASTERING
def biquad_sos(btype, fc, q, gain_db=0.0, sr=44100.0):
    w0 = 2.0 * math.pi * fc / sr
    cw, sw = math.cos(w0), math.sin(w0)
    alpha = sw / (2.0 * q)
    A = 10.0 ** (gain_db / 40.0)
    if btype == "highpass":
        b0, b1, b2 = (1 + cw) / 2, -(1 + cw), (1 + cw) / 2
        a0, a1, a2 = 1 + alpha, -2 * cw, 1 - alpha
    elif btype == "peaking":
        b0, b1, b2 = 1 + alpha * A, -2 * cw, 1 - alpha * A
        a0, a1, a2 = 1 + alpha / A, -2 * cw, 1 - alpha / A
    elif btype == "highshelf":
        sq = 2 * math.sqrt(A) * alpha
        b0 = A * ((A + 1) + (A - 1) * cw + sq)
        b1 = -2 * A * ((A - 1) + (A + 1) * cw)
        b2 = A * ((A + 1) + (A - 1) * cw - sq)
        a0 = (A + 1) - (A - 1) * cw + sq
        a1 = 2 * ((A - 1) - (A + 1) * cw)
        a2 = (A + 1) - (A - 1) * cw - sq
    return np.array([[b0/a0, b1/a0, b2/a0, 1.0, a1/a0, a2/a0]])

def master_wav(raw_wav, final_wav, final_mp3):
    y, sr = sf.read(raw_wav, dtype="float64")
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    y = np.nan_to_num(y, nan=0.0, posinf=0.0, neginf=0.0)
    n_target = int(round(TARGET_DURATION * sr))
    if len(y) > n_target:
        y = y[:n_target]
    elif len(y) < n_target:
        y = np.pad(y, ((0, n_target - len(y)), (0, 0)))

    # Sculpt cleanly: tighten bass/low-mid boxiness, let real Javanese bronze fundamentals, Peking shimmer & D&B hi-hats shine!
    sos = np.vstack([
        biquad_sos("highpass", 32.0, 0.707, 0.0, sr),
        biquad_sos("peaking", 250.0, 0.85, -2.6, sr),
        biquad_sos("peaking", 1250.0, 0.72, 2.2, sr),
        biquad_sos("peaking", 3400.0, 0.75, 2.4, sr),
        biquad_sos("highshelf", 7200.0, 0.70, 3.2, sr),
    ])
    y[:, 0] = sosfilt(sos, y[:, 0])
    y[:, 1] = sosfilt(sos, y[:, 1])

    i0, i1 = int(T_DROP2 * sr), min(len(y), int(T_VICTORY * sr))
    cl_rms = math.sqrt(float(np.mean(y[i0:i1] ** 2)) + 1e-12)
    gain = min(6.0, max(0.20, (10.0 ** (-10.8 / 20.0)) / cl_rms))
    y *= gain

    ceil = 10.0 ** (-0.8 / 20.0)
    win = int(0.005 * sr)
    peak_env = np.maximum(np.abs(y[:, 0]), np.abs(y[:, 1]))
    la_peak = maximum_filter1d(peak_env, size=win, origin=-(win // 2))
    target_g = np.where(la_peak > ceil, ceil / (la_peak + 1e-12), 1.0)
    gr = np.ones_like(target_g)
    g_cur = 1.0
    rel_c = math.exp(-1.0 / (0.055 * sr))
    atk_c = math.exp(-1.0 / (0.002 * sr))
    for i in range(len(target_g)):
        tg = target_g[i]
        g_cur = (atk_c * g_cur + (1.0 - atk_c) * tg) if tg < g_cur else (rel_c * g_cur + (1.0 - rel_c) * tg)
        gr[i] = g_cur
    y[:, 0] = np.clip(y[:, 0] * gr, -ceil, ceil)
    y[:, 1] = np.clip(y[:, 1] * gr, -ceil, ceil)

    y[:int(0.015 * sr)] *= np.linspace(0, 1, int(0.015 * sr))[:, None]
    y[int(33.9 * sr):] = 0.0

    sf.write(final_wav, y, sr, subtype="PCM_16")
    subprocess.run([FFMPEG, "-y", "-i", final_wav, "-codec:a", "libmp3lame", "-b:a", "320k", "-ar", "44100", final_mp3],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def render_variant(vid):
    spec = get_spec(vid)
    scd_path = os.path.join(WORK_DIR, f"{vid}.scd")
    osc_path = os.path.join(WORK_DIR, f"{vid}.osc")
    raw_wav  = os.path.join(WORK_DIR, f"{vid}_raw.wav")
    fin_wav  = os.path.join(OUT_DIR, f"candidate_{vid}.wav")
    fin_mp3  = os.path.join(OUT_DIR, f"candidate_{vid}.mp3")

    if os.path.exists(raw_wav):
        os.remove(raw_wav)
    sc_code, n_bufs, n_evs = build_sc_script(spec, osc_path)
    with open(scd_path, "w", encoding="utf-8") as f:
        f.write(sc_code)

    env = dict(os.environ)
    kw = {"env": env}
    if os.name == "nt":
        env.pop("QT_QPA_PLATFORM", None)
        si = subprocess.STARTUPINFO()
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 0
        kw["creationflags"] = subprocess.CREATE_NEW_CONSOLE
        kw["startupinfo"] = si
    else:
        env.setdefault("QT_QPA_PLATFORM", "offscreen")
    r1 = subprocess.run([SCLANG, "-l", SCLANG_CONF, scd_path], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=45, **kw)
    if r1.returncode != 0 or not os.path.exists(osc_path):
        return (vid, False, f"sclang rc={r1.returncode}\n{r1.stdout[-600:]}\n{r1.stderr[-600:]}")

    r2 = subprocess.run(
        [SCSYNTH, "-N", osc_path, "_", raw_wav, "44100", "WAV", "float", "-o", "2", "-m", "262144", "-w", "1024", "-U", UGEN_PATHS],
        stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=90
    )
    wav_sz = os.path.getsize(raw_wav) if os.path.exists(raw_wav) else 0
    if wav_sz < 12_500_000:
        return (vid, False, f"scsynth rc={r2.returncode} wav={wav_sz}\n{r2.stdout[-500:]}\n{r2.stderr[-500:]}")

    master_wav(raw_wav, fin_wav, fin_mp3)
    return (vid, True, f"{spec['title']} -> {fin_mp3} (bufs={n_bufs}, evs={n_evs}, raw={wav_sz:,}B, mp3={os.path.getsize(fin_mp3):,}B, sc_rc={r2.returncode})")

def main():
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["s1", "s2", "s3", "s4"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(render_variant, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} ({'OK' if success else 'FAIL'}) ===\n  {msg}")
        if not success:
            ok = False
    if not ok:
        sys.exit(1)

if __name__ == "__main__":
    main()
