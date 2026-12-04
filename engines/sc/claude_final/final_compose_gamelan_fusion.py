#!/usr/bin/env python3
"""
Javanese Gamelan x Modern Breakbeat / Liquid D&B / 90s Rave / 7/4 SuperCollider Composer (R1..R4)
Uses REAL studio-recorded Casa da Musica Javanese Gamelan orchestra samples:
  - Gong Ageng & Gong Kempul (real bronze ceremonial gongs with natural ombak beating)
  - Gender Barung (tube-resonated warm bronze bars + FFT Paulstretch bronze clouds)
  - Bonang Barung & Kenong (warm golden bronze kettle-gongs)
  - Saron Barung (crisp sparkling metallophone for interlocking kotekan)
  - Gambang (Indonesian hardwood xylophone)
  - Kendang (real Javanese hand-drum syllables: DHA, DHUNG, DLANG, TAK, THUNG, TONG, LUNG)
Fused inside SuperCollider 3.14 + Mutable Instruments (MiClouds, MiElements bowed Rebab,
MiRings, MiPlaits, MiRipples SH-101) + Eventide (JPverb, Greyhole) + Real Live Acoustic Breaks!

Four Distinct Worlds (all frame-synced to TRAILER_KINETIC_TIMINGS.md & locked to A minor / Pelog / Slendro):
  R1: Pelog Amen           (154.5 BPM 4/4) — Haunting A Pelog Gamelan x Real RawCln/Amen Liquid D&B & Breakcore
  R2: Slendro Sub-Rave     (144.8 BPM 4/4) — Sunlit A Slendro Bonang/Gambang x Real 90s Rave-Break & 4x4 Lift
  R3: Keraton Spectral     (154.5 BPM 4/4) — Dark Court Pelog Gamelan + Choir -> MiClouds FFT Blur x Chopped Amen
  R4: Gamelan Drift in 7/4 (135.2 BPM 7/4) — Live Sidestick 7/4 Drummer + Real Kendang x Gender, Gambang & Rebab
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

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
SC_ROOT = os.environ.get("RIHWAN_VENDOR_SC", os.path.join(ROOT, "vendor", "sc"))
SC_HOME = os.environ.get("SC_HOME") or SC_ROOT
SC_CORE = os.path.join(SC_HOME, "core", "SuperCollider")
EXT_DIR = os.path.join(SC_HOME, "ext")
PREP_DIR = os.path.join(SC_ROOT, "prep")
GAM_DIR = os.path.join(PREP_DIR, "gamelan")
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

# ---- claude_final plumbing (generated copy of the gamelan composer; the original in engines/sc/ is untouched)
SCLANG = os.environ.get("RIHWAN_SCLANG", SCLANG)
SCSYNTH = os.environ.get("RIHWAN_SCSYNTH", SCSYNTH)
SCLANG_CONF = os.environ.get("RIHWAN_SCLANG_CONF", SCLANG_CONF)
UGEN_PATHS = os.environ.get("RIHWAN_UGEN_PATHS", UGEN_PATHS)
WORK_DIR = os.environ.get("RIHWAN_WORK", os.path.join(ROOT, "vendor", "sc", "work_claude"))
os.makedirs(WORK_DIR, exist_ok=True)
T_CF_LIMIT = 99.0          # ritual-node cutoff disabled: the groove runs on through the ending


def _cf_fix(obj):
    """Sample paths in the meta JSON are absolute paths from the machine that built it: map anything under
    .../vendor/sc/ onto this machine's samples root (RIHWAN_VENDOR_SC) when the stored path doesn't exist."""
    if isinstance(obj, dict):
        return {k: _cf_fix(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_cf_fix(v) for v in obj]
    if isinstance(obj, str) and "vendor/sc/" in obj.replace("\\", "/") and not os.path.exists(obj):
        rel = obj.replace("\\", "/").split("vendor/sc/", 1)[1]
        return SC_ROOT.replace("\\", "/") + "/" + rel
    return obj

with open(os.path.join(PREP_DIR, "sample_meta.json"), "r", encoding="utf-8") as f:
    SMETA = json.load(f)
with open(os.path.join(GAM_DIR, "gamelan_meta.json"), "r", encoding="utf-8") as f:
    GMETA = json.load(f)
SMETA = _cf_fix(SMETA)
GMETA = _cf_fix(GMETA)

TARGET_DURATION = 36.57
T_SIGIL = 0.850
T_DROP1 = 4.467
T_BASTION = 13.667
T_DROP2 = 17.367
T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417]
T_VICTORY = 29.817

# ---------------------------------------------------------------- JAVANESE PELOG / SLENDRO x A-MINOR HARMONY
PC = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5,
      "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}

QUALITIES = {
    "maj9":     [0, 4, 7, 11, 14],
    "maj7s11":  [0, 4, 7, 11, 18],
    "maj7":     [0, 4, 7, 11],
    "add9":     [0, 4, 7, 14],
    "min9":     [0, 3, 7, 10, 14],
    "minMaj7":  [0, 3, 7, 11],
    "dom7sus4": [0, 5, 7, 10, 14],
    "dom7b9":   [0, 4, 7, 10, 13],
}

# Authentic Javanese scales anchored on A (PC 9):
#   Pelog Bem (in A):   A(9), Bb(10), C(0), E(4), F(5)  -> sacred, mysterious, Akira-like tension!
#   Slendro   (in A):   A(9), C(0),   D(2), E(4), G(7)  -> luminous, hypnotic, buoyant euphoria!
PELOG_PCS = {9, 10, 0, 4, 5}
SLENDRO_PCS = {9, 0, 2, 4, 7}

def make_chord(root_name, qual, bass_name=None, gamelan_scale="pelog"):
    r_pc = PC[root_name]
    b_pc = PC[bass_name] if bass_name else r_pc
    bass_midi = 28 + ((b_pc - 4) % 12)
    if bass_midi < 29:
        bass_midi += 12
    ivs = QUALITIES[qual]
    chord_pcs = {(r_pc + iv) % 12 for iv in ivs}
    pick = [ivs[0], ivs[1], ivs[2], ivs[-1]] if len(ivs) >= 4 else ivs
    voicing = []
    for k, iv in enumerate(pick):
        m = 48 + ((r_pc + iv) % 12)
        if k == 0 and m < 52:
            m += 12
        if k >= 2 and m < 60:
            m += 12
        if k == 3 and m < 64:
            m += 12
        voicing.append(m)
    voicing = sorted(list(dict.fromkeys(voicing)))
    while len(voicing) < 4:
        voicing.append(voicing[0] + 12)

    # Build zero-clash gamelan scale tones: prefer chord tones that ALSO sit inside Pelog/Slendro!
    scale_pcs = PELOG_PCS if gamelan_scale == "pelog" else SLENDRO_PCS
    shared = chord_pcs & scale_pcs
    # Fallback to all chord tones if chromatic climax chord (e.g. Abmaj7) has fewer than 3 shared PCs
    active_pcs = shared if len(shared) >= 3 else chord_pcs
    gam_mid = [m for m in range(57, 75) if (m % 12) in active_pcs]
    gam_hi  = [m for m in range(69, 85) if (m % 12) in active_pcs]
    tones_hi = [m for m in range(69, 85) if (m % 12) in chord_pcs]
    return {
        "label": f"{root_name}{qual}",
        "bass": bass_midi,
        "voicing": voicing[:4],
        "gam_mid": gam_mid or voicing[:4],
        "gam_hi": gam_hi or tones_hi,
        "hi": tones_hi,
    }

# ---------------------------------------------------------------- TIMELINE GRIDS
def build_slots_44(bpm):
    bar = 240.0 / bpm
    step = bar / 16.0
    t_inh = T_DROP2 - (1.25 * bar if bpm < 150 else 1.0 * bar)
    n_act1_end = 9 if bpm < 150 else 16
    n_act3_end = 8 if bpm < 150 else 16
    return t_inh, step, [
        {"t0": 0.0,            "dur": T_DROP1 - 2*bar,                "steps": 12,        "stepSec": step, "role": "void"},
        {"t0": T_DROP1 - 2*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "intro_pre"},
        {"t0": T_DROP1 - bar,  "dur": bar,                            "steps": 16,        "stepSec": step, "role": "intro_build"},
        {"t0": T_DROP1 + 0*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act1", "actIdx": 0},
        {"t0": T_DROP1 + 1*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act1", "actIdx": 1},
        {"t0": T_DROP1 + 2*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act1", "actIdx": 2},
        {"t0": T_DROP1 + 3*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act1", "actIdx": 3},
        {"t0": T_DROP1 + 4*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act1", "actIdx": 4},
        {"t0": T_DROP1 + 5*bar,"dur": T_BASTION - (T_DROP1 + 5*bar),  "steps": n_act1_end,"stepSec": step, "role": "act1", "actIdx": 5},
        {"t0": T_BASTION,      "dur": t_inh - T_BASTION,              "steps": 16,        "stepSec": (t_inh - T_BASTION)/16.0, "role": "bastion_float"},
        {"t0": t_inh,          "dur": T_DROP2 - t_inh,                "steps": int(round((T_DROP2 - t_inh)/step)), "stepSec": step, "role": "bastion_inhale"},
        {"t0": T_DROP2 + 0*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 0},
        {"t0": T_DROP2 + 1*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 1},
        {"t0": T_DROP2 + 2*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 2},
        {"t0": T_DROP2 + 3*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 3},
        {"t0": T_DROP2 + 4*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 4},
        {"t0": T_DROP2 + 5*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 5},
        {"t0": T_DROP2 + 6*bar,"dur": bar,                            "steps": 16,        "stepSec": step, "role": "act3", "actIdx": 6},
        {"t0": T_DROP2 + 7*bar,"dur": T_VICTORY - (T_DROP2 + 7*bar),  "steps": n_act3_end,"stepSec": step, "role": "act3_nodes", "actIdx": 7},
        {"t0": T_VICTORY,      "dur": TARGET_DURATION - T_VICTORY,    "steps": 16,        "stepSec": step, "role": "outro"},
    ]

def build_slots_74():
    bpm = 135.2
    beat = 60.0 / bpm
    step = beat / 4.0
    cyc = 7.0 * beat
    t_inh = T_DROP2 - 4.0 * beat
    return t_inh, step, [
        {"t0": 0.0,               "dur": T_DROP1 - cyc,                   "steps": 12, "stepSec": step, "role": "void"},
        {"t0": T_DROP1 - cyc,     "dur": cyc,                             "steps": 28, "stepSec": step, "role": "intro_build"},
        {"t0": T_DROP1 + 0*cyc,   "dur": cyc,                             "steps": 28, "stepSec": step, "role": "act1", "actIdx": 0},
        {"t0": T_DROP1 + 1*cyc,   "dur": cyc,                             "steps": 28, "stepSec": step, "role": "act1", "actIdx": 1},
        {"t0": T_DROP1 + 2*cyc,   "dur": T_BASTION - (T_DROP1 + 2*cyc),   "steps": 28, "stepSec": step, "role": "act1", "actIdx": 2},
        {"t0": T_BASTION,         "dur": t_inh - T_BASTION,               "steps": 16, "stepSec": (t_inh - T_BASTION)/16.0, "role": "bastion_float"},
        {"t0": t_inh,             "dur": T_DROP2 - t_inh,                 "steps": 16, "stepSec": step, "role": "bastion_inhale"},
        {"t0": T_DROP2 + 0*cyc,   "dur": cyc,                             "steps": 28, "stepSec": step, "role": "act3", "actIdx": 0},
        {"t0": T_DROP2 + 1*cyc,   "dur": cyc,                             "steps": 28, "stepSec": step, "role": "act3", "actIdx": 1},
        {"t0": T_DROP2 + 2*cyc,   "dur": cyc,                             "steps": 28, "stepSec": step, "role": "act3", "actIdx": 2},
        {"t0": T_DROP2 + 3*cyc,   "dur": cyc * 0.5,                       "steps": 14, "stepSec": step, "role": "act3", "actIdx": 3},
        {"t0": T_DROP2 + 3.5*cyc, "dur": T_VICTORY - (T_DROP2 + 3.5*cyc), "steps": 14, "stepSec": step, "role": "act3_nodes", "actIdx": 4},
        {"t0": T_VICTORY,         "dur": TARGET_DURATION - T_VICTORY,     "steps": 16, "stepSec": step, "role": "outro"},
    ]

# ---------------------------------------------------------------- SUPERCOLLIDER JAVANESE GAMELAN + EURORACK SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. REAL JAVANESE BRONZE INSTRUMENT WITH AUTHENTIC PAIRED "OMBAK" BEATING (pengumbang L + pengisep R = +4.5Hz liquid wave!)
SynthDef(\gamelanOmbak, { |out=4, wetBus=10, buf=20, baseMidi=61.5, midi=64.0, dur=2.2,
    amp=0.36, ombakHz=4.8, lpHz=4600, hpHz=280, pan=0.0, wetSend=0.85, atk=0.004, rel=0.85|
    var fTarget, rateL, rateR, sigL, sigR, stereo, env;
    fTarget = midi.midicps;
    rateL = (midi - baseMidi).midiratio * BufRateScale.kr(buf);
    // Authentic Balinese/Javanese constant-Hz paired detuning -> liquid stereo acoustic beating ("ombak")!
    rateR = ((fTarget + ombakHz) / fTarget) * rateL;
    sigL = PlayBuf.ar(2, buf, rateL, loop: 0).sum * 0.5;
    sigR = PlayBuf.ar(2, buf, rateR, loop: 0).sum * 0.5;
    stereo = [sigL, sigR];
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.04), rel, 1.0, \welch), doneAction: 2);
    stereo = HPF.ar(LPF.ar(stereo, lpHz), hpHz);
    stereo = Balance2.ar(stereo[0], stereo[1], pan) * env * amp;
    Out.ar(out, stereo * 0.72);
    Out.ar(wetBus, stereo * wetSend);
}).asBytes;

// 2. REAL JAVANESE GONG AGENG / KEMPUL CEREMONIAL STRIKE (Earth-shaking bronze wave on major trailer cuts!)
SynthDef(\gongAgeng, { |out=4, wetBus=10, buf=20, baseMidi=43.29, midi=33.0, dur=4.5,
    amp=0.58, lpHz=2400, hpHz=42, wetSend=0.75|
    var rate, sig, env;
    rate = (midi - baseMidi).midiratio * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, loop: 0);
    env = EnvGen.kr(Env.linen(0.008, dur * 0.72, dur * 0.35, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz) * env * amp;
    Out.ar(out, sig * 0.80);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 3. REAL FFT PAULSTRETCH BRONZE / GUITAR SPECTRAL CLOUD (Lush liquid bed behind interlocking gamelan!)
SynthDef(\spectralBed, { |out=4, wetBus=10, buf=10, baseMidi=48.01, midi=60.0, dur=2.2, atk=0.30, rel=0.90,
    amp=0.22, lpHz=3600, hpHz=290, vibDepth=0.0038, wetSend=0.82, startFrac=0.05|
    var ratio, vib, rate, sig, env;
    ratio = (midi - baseMidi).midiratio;
    vib = 1.0 + (SinOsc.kr(0.52, Rand(0, 6.28)) * vibDepth);
    rate = ratio * vib * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, startPos: startFrac * BufFrames.kr(buf), loop: 1);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.05), rel, 1.0, \sine), doneAction: 2);
    sig = (sig * 1.35).tanh;
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz) * env * amp;
    Out.ar(out, sig * 0.60);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 4. BOWED JAVANESE REBAB (SPIKE FIDDLE) & BREATHY SULING FLUTE — Mutable Instruments MiElements Physical Model!
SynthDef(\rebabSuling, { |out=4, wetBus=10, midiStart=64, midiEnd=64, slideSec=0.22, dur=2.2,
    atk=0.32, rel=0.95, amp=0.42, bow=0.76, blow=0.26, geom=0.22, bright=0.48, pan=0.0, wetSend=1.10|
    var pit, gateEnv, elem, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [slideSec], \sine)) + (SinOsc.kr(5.0, Rand(0, 6.28)) * 0.14);
    gateEnv = EnvGen.kr(Env([0, 1, 1, 0], [atk, (dur - atk).max(0.1), 0.18], \sine));
    elem = MiElements.ar(0, 0, gate: gateEnv, pit: pit, strength: 0.64, contour: 0.25,
                         bow_level: bow, blow_level: blow, strike_level: 0.0,
                         flow: 0.50, mallet: 0.4, bow_timb: 0.48, blow_timb: 0.52, strike_timb: 0.5,
                         geom: geom, bright: bright, damp: 0.74, pos: 0.28, space: 0.45, model: 0);
    env = EnvGen.kr(Env.linen(atk * 0.8, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(elem, 4000), 310);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.52);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 5. REAL JAVANESE KENDANG HAND DRUM (DHA / DHUNG / DLANG / TAK / THUNG — organic talking drum layer!)
SynthDef(\kendangHit, { |out=30, drumWet=32, buf=30, rate=1.0, amp=0.58, hpHz=70, lpHz=7500, pan=0.0, revSend=0.22|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 6. MUTABLE INSTRUMENTS MiPlaits COSMIC RAVE PAD -> MiRipples (For R2 Slendro Sub-Rave!)
SynthDef(\miPlaitsCosmicPad, { |out=4, wetBus=10, midi=60, dur=2.2, atk=0.22, rel=0.85, amp=0.24,
    engine=8, harm=0.36, timbre=0.44, morph=0.46, cfStart=0.34, cfPeak=0.68, pan=0.0, wetSend=0.88|
    var raw, cf, fL, fR, env, sig;
    raw = MiPlaits.ar(midi + (SinOsc.kr(0.42, Rand(0, 6.28)) * 0.06),
                      engine: engine, harm: harm, timbre: timbre, morph: morph);
    cf = EnvGen.kr(Env([cfStart, cfPeak, cfStart * 1.08], [dur * 0.55, dur * 0.45], \sine));
    fL = MiRipples.ar(raw[0], cf: cf, reson: 0.28, drive: 1.15);
    fR = MiRipples.ar(raw[1], cf: (cf * 1.03).clip(0.05, 0.92), reson: 0.28, drive: 1.15);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.06), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([fL, fR], 4500), 340);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.58);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 7. MUTABLE INSTRUMENTS MiPlaits BREATHY VOCAL HAZE (Sits ethereally behind the bronze!)
SynthDef(\miPlaitsVox, { |out=4, wetBus=10, midi=72, dur=2.2, atk=0.36, rel=1.1, amp=0.28,
    timbre=0.36, morph=0.48, harm=0.22, chopHz=0.0, pan=0.0, wetSend=1.35|
    var vib, raw, sig, breath, env, chopWave, chop;
    vib = SinOsc.kr(4.6, Rand(0, 6.28)) * 0.08;
    raw = MiPlaits.ar(midi + vib, engine: 3, harm: harm, timbre: timbre, morph: morph);
    sig = raw[0];
    breath = BPF.ar(PinkNoise.ar(0.14), 3200, 0.7);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.08), rel, 1.0, \sine), doneAction: 2);
    chopWave = 0.52 + (0.48 * ((0.5 + (0.5 * SinOsc.kr(chopHz.max(0.1), 1.57))).squared));
    chop = Select.kr(chopHz > 0.1, [1.0, chopWave]);
    sig = HPF.ar(LPF.ar((sig * 0.85) + breath, 2950), 380) * env * chop * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * 0.34);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 8. MUTABLE INSTRUMENTS MiRipples SH-101 / CLUB ACID BASS (Warm 80-180Hz phone-speaker punch!)
SynthDef(\sh101Bass, { |out=20, midi=36, dur=0.22, amp=0.42, cfBase=0.20, cfEnv=0.34, reson=0.32, drive=1.45|
    var freq, sub, saw, sq, raw, fEnv, filt, env, sig;
    freq = midi.midicps;
    sub = SinOsc.ar(freq);
    saw = Saw.ar(freq * [0.9985, 1.0015]).sum * 0.5;
    sq  = Pulse.ar(freq, 0.5) * 0.32;
    raw = (sub * 0.65) + (saw * 0.38) + (sq * 0.20);
    fEnv = EnvGen.kr(Env.perc(0.004, (dur * 0.72).clip(0.045, 0.14), 1.0, -3.5));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfEnv * fEnv)).clip(0.06, 0.88), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.004, (dur - 0.01).max(0.02), 0.045, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar(filt, 118, 0.9, 2.6), 32) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 9. REAL LIVE-DRUMMER ACOUSTIC BREAKBEAT SLICER (Amen / RawCln / Sidestick / BllStmp + MiRipples underwater sweep!)
SynthDef(\breakSlice, { |out=30, drumWet=32, buf=0, startFrac=0.0, rate=1.0, dur=0.12, amp=0.74,
    hpHz=100, lpHz=12000, res=0.18, pan=0.0, revSend=0.16, reverse=0|
    var frames, startPos, playRate, sig, env, cfNorm, sigClean, sigFilt;
    frames = BufFrames.kr(buf);
    startPos = (startFrac * frames).clip(0, frames - 64);
    playRate = rate * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(1, buf, playRate, startPos: startPos, loop: 1);
    env = EnvGen.kr(Env.linen(0.002, (dur - 0.006).max(0.01), 0.008, 1.0, \lin), doneAction: 2);
    cfNorm = ((lpHz.cpsmidi - 24) / 108).clip(0.08, 0.98);
    sigClean = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sigFilt  = HPF.ar(MiRipples.ar(sig, cf: cfNorm, reson: res, drive: 1.2), hpHz);
    sig = Select.ar(lpHz < 6500, [sigClean, sigFilt]);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 10. SUPERCOLLIDER Warp1 GRANULAR REVERSE BREAKBEAT SWELL
SynthDef(\warpBreakSwell, { |out=30, wetBus=10, buf=0, dur=1.4, amp=0.38, pitchStart=0.75, pitchEnd=1.45|
    var ptr, pit, sig, env, cf;
    ptr = Line.kr(0.85, 0.15, dur);
    pit = XLine.kr(pitchStart, pitchEnd, dur);
    sig = Warp1.ar(1, buf, ptr, pit, windowSize: 0.11, envbufnum: -1, overlaps: 6, windowRandRatio: 0.25);
    cf = XLine.kr(450, 5800, dur);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.94, dur * 0.06], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, cf), 280) * env * amp;
    Out.ar(out, Pan2.ar(sig, 0.0) * 0.45);
    Out.ar(wetBus, Pan2.ar(sig, 0.0) * 0.85);
}).asBytes;

// 11. REAL RECORDED 909 KICK & LIVE STEREO ROOM CLAP
SynthDef(\realOneShot, { |out=30, drumWet=32, buf=16, rate=1.0, amp=0.50, hpHz=32, lpHz=9000, pan=0.0, revSend=0.14|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 12. MASTER EURORACK FX RACK + DYNAMIC SIDECHAIN MIXER (MiClouds + Eventide JPverb + Greyhole!)
SynthDef(\masterRack, { |musicBus=4, wetBus=10, bassBus=20, drumBus=30, drumWet=32,
    cloudsMode=0, cloudsPit=12.0, cloudsSize=0.68, cloudsDens=0.45, cloudsTex=0.56, cloudsMix=0.48,
    jpTime=3.3, jpDamp=0.38, jpMix=0.58, ghMix=0.30, ghTime=0.32,
    duckMusicDepth=0.40, duckBassDepth=0.56, width=0.98,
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

    drumLow = LPF.ar((drumIn[0] + drumIn[1]) * 0.5, 220);
    drumEnv = Amplitude.ar(drumLow, 0.003, 0.095).clip(0, 1.2);
    duckM   = (1.0 - (drumEnv * duckMusicDepth * 2.1)).clip(0.46, 1.0);
    duckB   = (1.0 - (drumEnv * duckBassDepth * 2.4)).clip(0.34, 1.0);

    // MUTABLE INSTRUMENTS MiClouds (Granular +12st Shimmer OR Mode 3 FFT Spectral Blur!)
    cPos = 0.25 + (0.5 * SinOsc.kr(0.14).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: cloudsSize, dens: cloudsDens,
                         tex: cloudsTex, drywet: 1.0, in_gain: 1.15, spread: 0.72, rvb: 0.55,
                         fb: 0.28, freeze: 0, mode: cloudsMode, lofi: 0);
    clouds = HPF.ar(LPF.ar(clouds, 5400), 300);

    // EVENTIDE JPverb (Silky sacred cathedral shimmer!)
    jpv = JPverb.ar((wetIn * 0.78) + (clouds * 0.35), t60: jpTime, damp: jpDamp, size: 1.65,
                    earlyDiff: 0.78, modDepth: 0.22, modFreq: 1.6, low: 0.45, mid: 1.0, high: 0.65,
                    lowcut: 330, highcut: 4800);

    // EVENTIDE Greyhole (Diffused stereo bronze echo cloud!)
    ghole = Greyhole.ar(wetIn * 0.65, delayTime: ghTime, damp: 0.40, size: 1.35, diff: 0.72,
                        feedback: 0.48, modDepth: 0.16, modFreq: 1.2);
    ghole = HPF.ar(LPF.ar(ghole, 4600), 340);

    drumRoom = JPverb.ar(drumRevIn, t60: 0.85, damp: 0.35, size: 0.8, low: 0.2, mid: 0.9, high: 0.7, lowcut: 460, highcut: 6400);
    drums = (drumIn * 0.92) + ((drumIn * 1.42).tanh * 0.14) + (drumRoom * 0.28);

    musicTot = (dryMusic + (clouds * cloudsMix) + (jpv * jpMix) + (ghole * ghMix)) * duckM;
    bassTot  = bassIn * duckB;

    macroEnv = EnvGen.kr(Env(
        [0.84, 0.96, 0.98, 0.98, 0.46, 0.46, 1.08, 1.18, 1.18, 0.96, 0.96, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.14, (tInhale - tBastion - 0.14).max(0.1),
         (tDrop2 - tInhale).max(0.1), 0.04, (tVictory - tDrop2 - 0.04).max(0.1), 0.06,
         (31.2 - tVictory - 0.06).max(0.1), 2.7, 4.0],
        [\lin, \lin, \lin, \lin, \lin, \exp, \lin, \lin, \lin, \lin, \sine, \lin]
    ));

    mix = (musicTot + bassTot + drums) * macroEnv;
    mid = (mix[0] + mix[1]) * 0.5;
    side = (mix[0] - mix[1]) * 0.5 * width;
    outSig = [mid + side, mid - side];
    Out.ar(0, Limiter.ar(LeakDC.ar(outSig * 0.75), 0.94, 0.008));
}).asBytes;
'''

# ---------------------------------------------------------------- FOUR JAVANESE GAMELAN x MODERN BEATS WORLDS (R1..R4)
def get_spec(vid):
    if vid == "r1":
        # R1: PELOG AMEN (Haunting A Pelog Gamelan x Real RawCln/Amen Liquid D&B & Breakcore, 154.5 BPM 4/4)
        t_inh, step, slots = build_slots_44(154.5)
        sc = "pelog"
        chart = [
            make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("G","add9",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc),
            make_chord("Bb","maj7s11",gamelan_scale=sc), make_chord("E","dom7sus4",gamelan_scale=sc),
            make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("G","add9",gamelan_scale=sc), make_chord("Ab","maj7",gamelan_scale=sc), make_chord("Ab","maj7",gamelan_scale=sc),
            make_chord("F","minMaj7",gamelan_scale=sc), make_chord("E","dom7sus4",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc),
        ]
        return {
            "id": "r1", "bpm": 154.5, "meter": "4/4", "is74": False, "scale": "pelog",
            "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
            "title": "R1 — Pelog Amen (Javanese Gamelan x Liquid/Amen D&B)",
            "breakAct1": "rawcln", "breakAct3": "amen", "breakInhale": "amen",
            "bedBuf": 10, "bedMidi": 48.01, "useCosmicPad": False, "useAngelChoir": False,
            "kotekanStyle": "bonang_saron", "useGambang": False, "useRebab": True,
            "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.48, "jpMix": 0.58, "ghMix": 0.28,
            "act3FourOnFloor": False, "raveChop": False, "bassStyle": "driving8",
            "bassAmp": 0.40, "breakAmp": 0.78, "kick909Amp": 0.44, "kendangAmp": 0.48,
            "width": 0.88, "eqStyle": "eternal",
        }
    if vid == "r2":
        # R2: SLENDRO SUB-RAVE (Sunlit A Slendro Bonang & Hardwood Gambang x 144.8 BPM 90s Rave-Break + 4x4 Lift!)
        t_inh, step, slots = build_slots_44(144.8)
        sc = "slendro"
        chart = [
            make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("A","min9",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc),
            make_chord("F","maj9",gamelan_scale=sc), make_chord("C","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("Bb","maj7s11",gamelan_scale="pelog"), make_chord("E","dom7sus4",gamelan_scale=sc),
            make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("G","add9",gamelan_scale=sc), make_chord("Ab","maj7",gamelan_scale="pelog"), make_chord("Ab","maj7",gamelan_scale="pelog"),
            make_chord("F","minMaj7",gamelan_scale="pelog"), make_chord("E","dom7sus4",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc),
        ]
        return {
            "id": "r2", "bpm": 144.8, "meter": "4/4", "is74": False, "scale": "slendro",
            "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
            "title": "R2 — Slendro Sub-Rave (Bonang & Gambang x 90s Rave)",
            "breakAct1": "bllstmp", "breakAct3": "rawcln", "breakInhale": "bllstmp",
            "bedBuf": 9, "bedMidi": 48.01, "useCosmicPad": True, "useAngelChoir": False,
            "kotekanStyle": "bonang_gambang", "useGambang": True, "useRebab": False,
            "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.44, "jpMix": 0.54, "ghMix": 0.36,
            "act3FourOnFloor": True, "raveChop": True, "bassStyle": "acid16",
            "bassAmp": 0.38, "breakAmp": 0.72, "kick909Amp": 0.48, "kendangAmp": 0.52,
            "width": 0.90, "eqStyle": "ephemeral",
        }
    if vid == "r3":
        # R3: KERATON SPECTRAL (Dark Royal-Court Pelog Gamelan + Choir -> MiClouds Mode 3 FFT Blur x Chopped Amen, 154.5 BPM!)
        t_inh, step, slots = build_slots_44(154.5)
        sc = "pelog"
        chart = [
            make_chord("D","min9",gamelan_scale=sc), make_chord("D","min9",gamelan_scale=sc), make_chord("A","min9","C",gamelan_scale=sc),
            make_chord("D","min9",gamelan_scale=sc), make_chord("D","min9",gamelan_scale=sc), make_chord("A","min9","C",gamelan_scale=sc),
            make_chord("A","min9","C",gamelan_scale=sc), make_chord("Bb","maj7s11",gamelan_scale=sc), make_chord("Bb","maj7s11",gamelan_scale=sc),
            make_chord("F","maj7s11",gamelan_scale=sc), make_chord("E","dom7b9",gamelan_scale=sc),
            make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc),
            make_chord("G","add9",gamelan_scale=sc), make_chord("Ab","maj7",gamelan_scale=sc), make_chord("Ab","maj7",gamelan_scale=sc),
            make_chord("F","minMaj7",gamelan_scale=sc), make_chord("E","dom7sus4",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc),
        ]
        return {
            "id": "r3", "bpm": 154.5, "meter": "4/4", "is74": False, "scale": "pelog",
            "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
            "title": "R3 — Keraton Spectral (Sacred Pelog x MiClouds FFT Amen)",
            "breakAct1": "amen", "breakAct3": "amen", "breakInhale": "rawcln",
            "bedBuf": 11, "bedMidi": 48.01, "useCosmicPad": False, "useAngelChoir": True,
            "kotekanStyle": "gender_kenong", "useGambang": False, "useRebab": True,
            "cloudsMode": 3, "cloudsPit": 0.0, "cloudsMix": 0.56, "jpMix": 0.58, "ghMix": 0.28,
            "act3FourOnFloor": False, "raveChop": False, "bassStyle": "acid16",
            "bassAmp": 0.40, "breakAmp": 0.78, "kick909Amp": 0.46, "kendangAmp": 0.56,
            "width": 0.76, "eqStyle": "eternal",
        }
    # R4: GAMELAN DRIFT IN 7/4 (Live Acoustic Sidestick 7/4 Drummer + Real Kendang x Gender, Gambang & Rebab, 135.2 BPM 7/4!)
    t_inh, step, slots = build_slots_74()
    sc = "slendro"
    chart = [
        make_chord("F","maj9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc),
        make_chord("A","min9",gamelan_scale=sc), make_chord("F","maj9",gamelan_scale=sc), make_chord("C","maj9",gamelan_scale=sc),
        make_chord("Bb","maj7s11",gamelan_scale="pelog"), make_chord("E","dom7sus4",gamelan_scale=sc),
        make_chord("F","maj9",gamelan_scale=sc), make_chord("G","add9",gamelan_scale=sc), make_chord("Ab","maj7",gamelan_scale="pelog"),
        make_chord("F","minMaj7",gamelan_scale="pelog"), make_chord("E","dom7sus4",gamelan_scale=sc), make_chord("A","min9",gamelan_scale=sc),
    ]
    return {
        "id": "r4", "bpm": 135.2, "meter": "7/4", "is74": True, "scale": "slendro",
        "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
        "title": "R4 — Gamelan Drift in 7/4 (Live Sidestick + Kendang x Bronze)",
        "breakAct1": "sdstck", "breakAct3": "rawcln", "breakInhale": "sdstck",
        "bedBuf": 10, "bedMidi": 48.01, "useCosmicPad": True, "useAngelChoir": False,
        "kotekanStyle": "bonang_gambang", "useGambang": True, "useRebab": True,
        "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.48, "jpMix": 0.56, "ghMix": 0.28,
        "act3FourOnFloor": False, "raveChop": True, "bassStyle": "acid16",
        "bassAmp": 0.38, "breakAmp": 0.74, "kick909Amp": 0.40, "kendangAmp": 0.58,
        "width": 0.86, "eqStyle": "ephemeral",
    }

# ---------------------------------------------------------------- BUILD SUPERCOLLIDER SCORE
def build_sc_script(spec, osc_path):
    events = []
    nid = [2000]
    def next_id():
        nid[0] += 1
        return nid[0]

    def add_synth(t, name, target_group, **kwargs):
        if t < 0 or t >= TARGET_DURATION - 0.05:
            return
        kv = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{name}, {next_id()}, 0, {target_group}, {kv}]"))

    # Buffer ID layout:
    #  0..4: Real acoustic breaks (amen, rawcln, sdstck, bllstmp, plead)
    #  9..11: Paulstretch guitar clouds (clean, ovrd, dist)
    # 15: real room clap, 16: real 909 kick, 17: angelpad choir
    # 20: gong_0 (Gong Ageng, M43.29), 21: gong_2 (Kempul, M49.39)
    # 22: gender_1 (Gender Barung, M61.50), 23: bonang_0 (Bonang Barung, M61.35)
    # 24: saron_0 (Saron Barung, M73.55), 25: kenong_1 (Kenong, M73.49)
    # 26: gambang_gpl2 (Gambang hardwood, M63.10), 27: bronze_cloud_gong (M43.28)
    # 30..35: Real Javanese Kendang syllables (dha, dhung, dlang, tak, thung, tong)
    brk_buf_map = {"amen": 0, "rawcln": 1, "sdstck": 2, "bllstmp": 3, "plead": 4}
    buf_files = [
        (0, SMETA["amen"]["file"]),
        (1, SMETA["rawcln"]["file"]),
        (2, SMETA["sdstck"]["file"]),
        (3, SMETA["bllstmp"]["file"]),
        (4, SMETA["plead"]["file"]),
        (9, SMETA["gtr_cloud_clean"]),
        (10, SMETA["gtr_cloud_ovrd"]),
        (11, SMETA["gtr_cloud_dist"]),
        (15, SMETA["clap1"]),
        (16, SMETA["kick909"]),
        (17, SMETA["angelpad"]),
        (20, GMETA["gong_0"]["file"]),
        (21, GMETA["gong_2"]["file"]),
        (22, GMETA["gender_1"]["file"]),
        (23, GMETA["bonang_0"]["file"]),
        (24, GMETA["saron_0"]["file"]),
        (25, GMETA["kenong_1"]["file"]),
        (26, GMETA["gambang_gpl2"]["file"]),
        (27, GMETA["bronze_cloud_gong"]["file"]),
        (30, GMETA["kendang_dha"]["file"]),
        (31, GMETA["kendang_dhung"]["file"]),
        (32, GMETA["kendang_dlang"]["file"]),
        (33, GMETA["kendang_tak"]["file"]),
        (34, GMETA["kendang_thung"]["file"]),
        (35, GMETA["kendang_tong"]["file"]),
    ]

    M_GONG = GMETA["gong_0"]["pyin_midi"]       # 43.29
    M_KEMPUL = GMETA["gong_2"]["pyin_midi"]     # 49.39
    M_GENDER = GMETA["gender_1"]["pyin_midi"]   # 61.49
    M_BONANG = GMETA["bonang_0"]["pyin_midi"]   # 61.29
    M_SARON = GMETA["saron_0"]["pyin_midi"]     # 73.59
    M_KENONG = GMETA["kenong_1"]["pyin_midi"]   # 73.49
    M_GAMBANG = GMETA["gambang_gpl2"]["midi"]   # 63.10

    slots = spec["slots"]
    chart = spec["chart"]
    is74 = spec["is74"]
    step = spec["step"]
    bpm = spec["bpm"]

    # Ceremonial Gong Ageng strikes on the 5 iconic trailer landmarks (0.85s sigil, Flash #1, Bastion, Flash #4, Victory!)
    add_synth(T_SIGIL,   "gongAgeng", 10, out=4, wetBus=10, buf=20, baseMidi=M_GONG, midi=33.0, dur=3.8, amp=0.50, lpHz=2200.0, wetSend=0.80)
    add_synth(T_DROP1,   "gongAgeng", 10, out=4, wetBus=10, buf=20, baseMidi=M_GONG, midi=float(chart[2 if is74 else 3]["bass"]), dur=4.2, amp=0.58, lpHz=2600.0, wetSend=0.72)
    add_synth(T_BASTION, "gongAgeng", 10, out=4, wetBus=10, buf=20, baseMidi=M_GONG, midi=float(chart[5 if is74 else 9]["bass"]), dur=4.0, amp=0.38, lpHz=2000.0, wetSend=0.90)
    add_synth(T_DROP2,   "gongAgeng", 10, out=4, wetBus=10, buf=20, baseMidi=M_GONG, midi=float(chart[7 if is74 else 11]["bass"]), dur=4.6, amp=0.66, lpHz=2800.0, wetSend=0.78)
    add_synth(T_VICTORY, "gongAgeng", 10, out=4, wetBus=10, buf=20, baseMidi=M_GONG, midi=33.0, dur=4.8, amp=0.64, lpHz=2600.0, wetSend=0.92)

    # Granular Warp1 breakbeat swells right into the major drops!
    w_buf = brk_buf_map[spec["breakAct3"]]
    add_synth(T_DROP1 - 1.35, "warpBreakSwell", 10, out=30, wetBus=10, buf=w_buf, dur=1.35, amp=0.38, pitchStart=0.72, pitchEnd=1.38)
    add_synth(T_DROP2 - 1.45, "warpBreakSwell", 10, out=30, wetBus=10, buf=w_buf, dur=1.45, amp=0.44, pitchStart=0.68, pitchEnd=1.55)
    add_synth(T_VICTORY - 0.95, "warpBreakSwell", 10, out=30, wetBus=10, buf=w_buf, dur=0.95, amp=0.36, pitchStart=0.85, pitchEnd=1.60)

    for sIdx, sl in enumerate(slots):
        ch = chart[sIdx]
        role = sl["role"]
        t0, dur = sl["t0"], sl["dur"]
        is_act1 = role == "act1"
        is_act3 = role in ("act3", "act3_nodes")
        is_bf = role == "bastion_float"
        is_bi = role == "bastion_inhale"
        is_outro = role == "outro"
        is_intro = role in ("void", "intro_pre", "intro_build")

        is_chord_start = is_intro or is_bf or is_bi or is_outro or is74 or (sl.get("actIdx", 0) % 2 == 0) or (sl.get("actIdx", 0) >= 5)

        # 1. SUSTAINING BRONZE & HARMONIC BED (Real Gender Paired-Ombak Chords + Paulstretch Bronze/Guitar Bed + Optional Cosmic Pad/Choir!)
        if is_chord_start:
            next_same = (not is74) and (sIdx + 1 < len(slots)) and chart[sIdx + 1]["label"] == ch["label"] and slots[sIdx + 1]["role"] == role
            hold_dur = (dur + slots[sIdx + 1]["dur"]) if next_same else (2.5 if is_outro else dur)
            start_t = 0.12 if role == "void" else t0
            v_scale = 0.72 if role == "void" else (0.68 if is_bf else (1.08 if is_act3 else 0.90))

            # A) Real Javanese Gender Barung warm bronze sustaining chord with authentic 5Hz ombak wave!
            for vi, m in enumerate(ch["voicing"]):
                gm = m + 12 if m < 55 else m
                add_synth(start_t + vi * 0.028, "gamelanOmbak", 10,
                          out=4, wetBus=10, buf=22, baseMidi=M_GENDER, midi=float(gm),
                          dur=float(min(hold_dur + 0.35, 3.8)), amp=0.28 * v_scale * (0.85 if vi == 0 else 1.0),
                          ombakHz=4.5 + 0.6 * vi, lpHz=4200.0 if is_act3 else 3400.0, hpHz=270.0,
                          pan=(-0.30 + 0.20 * vi), wetSend=0.92, atk=0.012 if is_bf or is_intro else 0.005, rel=0.95)

            # B) Real Kempul mid-gong punctuation on chord changes in Act I & Act III!
            if (is_act1 or is_act3) and (sl.get("actIdx", 0) > 0):
                add_synth(start_t, "gongAgeng", 10, out=4, wetBus=10, buf=21, baseMidi=M_KEMPUL,
                          midi=float(ch["bass"] + 12), dur=2.6, amp=0.26 * v_scale, lpHz=2400.0, hpHz=95.0, wetSend=0.80)

            # C) Liquid Paulstretch electric-guitar / bronze spectral bed gluing the bronze bars into one wet ocean!
            for vi, m in enumerate(ch["voicing"][:3]):
                add_synth(start_t, "spectralBed", 10, out=4, wetBus=10, buf=spec["bedBuf"], baseMidi=spec["bedMidi"],
                          midi=float(m), dur=float(hold_dur + 0.14), atk=0.30 if is_intro or is_bf else 0.16,
                          rel=0.90 if is_bf or is_outro else 0.55,
                          amp=0.16 * v_scale, lpHz=3600.0 if is_act3 else 2900.0, hpHz=290.0,
                          vibDepth=0.0040, wetSend=0.85, startFrac=(vi * 0.23) % 0.65)

            # D) Optional Cosmic MiPlaits Pad (R2/R4) or Real AngelPad Vocal Choir (R3 -> MiClouds FFT!)
            if spec["useCosmicPad"]:
                for vi, m in enumerate(ch["voicing"]):
                    pm = m + 12 if m < 58 else m
                    add_synth(start_t, "miPlaitsCosmicPad", 10, out=4, wetBus=10, midi=float(pm),
                              dur=float(hold_dur + 0.12), atk=0.24, rel=0.85, amp=0.18 * v_scale,
                              engine=8 if vi % 2 == 0 else 5, harm=0.36, timbre=0.46 if is_act3 else 0.38, morph=0.46,
                              cfStart=0.32 if is_bf else 0.42, cfPeak=0.72 if is_act3 else 0.58,
                              pan=(-0.30 + 0.20 * vi), wetSend=0.88)

            if spec["useAngelChoir"]:
                for vi, m in enumerate(ch["voicing"][1:]):
                    add_synth(start_t + vi * 0.04, "spectralBed", 10, out=4, wetBus=10, buf=17, baseMidi=58.91,
                              midi=float(m + (12 if m < 58 else 0)), dur=float(hold_dur + 0.20),
                              atk=0.36, rel=1.10, amp=0.28 * v_scale, lpHz=3800.0 if is_act3 else 3000.0,
                              hpHz=330.0, vibDepth=0.0020, wetSend=1.30, startFrac=0.08)

            # E) Expressive Bowed Javanese Rebab (Spike Fiddle) / Breathy Suling Flute in Intro, Dark Bastion & Outro!
            if spec["useRebab"] and (role in ("intro_pre", "intro_build") or is_bf or is_bi or is_outro):
                hi_pool = ch["gam_hi"]
                m_target = hi_pool[len(hi_pool)//2]
                m_from = m_target - (1 if spec["scale"] == "pelog" else 2) # Authentic Pelog semitone / Slendro step scoop!
                add_synth(start_t + 0.08, "rebabSuling", 10, out=4, wetBus=10,
                          midiStart=float(m_from), midiEnd=float(m_target), slideSec=0.28,
                          dur=float(min(hold_dur * 0.90, 2.2)), atk=0.34, rel=1.05,
                          amp=0.44 if (is_bf or is_bi) else 0.34, bow=0.76, blow=0.28 if is_bf else 0.18,
                          geom=0.22, bright=0.50 if is_bi else 0.42, pan=0.08, wetSend=1.15)

        # 2. INTERLOCKING JAVANESE KOTEKAN (POLOS L + SANGSIH R) — REAL BONANG, SARON, KENONG & HARDWOOD GAMBANG!
        if is_act1 or is_act3 or is_bf or is_bi or role in ("intro_pre", "intro_build"):
            pool_mid = ch["gam_mid"]
            pool_hi = ch["gam_hi"]
            n_st = sl["steps"]

            # Polos (Left) & Sangsih (Right) interlocking rhythmic skeletons — hypnotic, spacious, NEVER messy!
            if is_bf:
                # Suspended gentle ceremonial Bonang + Kenong shimmer in Dark Bastion
                k_events = [(0, "bonang", -0.30, 0.72), (5, "bonang", 0.30, 0.62), (9, "kenong", 0.0, 0.68), (13, "bonang", -0.22, 0.58)]
            elif is_bi:
                # Rising interlocking Bonang/Saron kotekan accelerating into Warden shatter!
                k_events = [(st, "saron" if st >= n_st - 6 else "bonang", -0.34 if st % 2 == 0 else 0.34, 0.48 + 0.48 * (st / max(1, n_st - 1)))
                            for st in range(0, n_st, 2)]
            elif role in ("intro_pre", "intro_build"):
                k_events = [(0, "bonang", -0.30, 0.62), (3, "bonang", 0.30, 0.52), (6, "bonang", -0.26, 0.66), (10, "kenong", 0.0, 0.68), (12, "bonang", 0.28, 0.60)]
            elif is74:
                # Hypnotic 7/4 interlocking Polos (0,3,6,10,16,19,22) + Sangsih (2,8,12,14,18,24,26)!
                polos = [0, 3, 6, 10, 16, 19, 22]
                sangsih = [2, 8, 12, 14, 18, 24, 26] if is_act3 else [8, 12, 24]
                k_events = [(st, "bonang", -0.36, 0.84 if st in (0, 16) else 0.66) for st in polos]
                k_events += [(st, "gambang" if spec["useGambang"] else "saron", 0.36, 0.76 if is_act3 else 0.60) for st in sangsih]
            else:
                # Classic Javanese/Balinese 3-3-2-2-3-3 interlocking kotekan locked to 16th-note breakbeat!
                polos = [0, 3, 6, 10, 12]
                sangsih = [2, 5, 8, 11, 14, 15] if is_act3 else [8, 14]
                k_events = [(st, "bonang", -0.36, 0.86 if st == 0 else 0.68) for st in polos]
                inst_r = "gambang" if (spec["useGambang"] and not is_act3) else ("saron" if spec["kotekanStyle"] != "gender_kenong" else "kenong")
                k_events += [(st, inst_r, 0.36, 0.78 if is_act3 else 0.62) for st in sangsih]
                if is_act3 and spec["useGambang"]:
                    # Add sparkling Gambang wooden doubles on off-beats in Act III!
                    k_events += [(st, "gambang", -0.22, 0.58) for st in [1, 7, 13]]

            for idx, (st, inst_name, pan_v, vel_v) in enumerate(sorted(k_events, key=lambda x: x[0])):
                if st >= n_st:
                    continue
                tk = t0 + st * sl["stepSec"]
                if tk >= t0 + dur - 0.025:
                    continue
                # Pick authentic melodic contour inside Pelog/Slendro (boosted +2.5dB so bronze kotekan sings clearly on phones!)
                if inst_name == "bonang":
                    m = pool_mid[(idx * 2 + sIdx) % len(pool_mid)]
                    add_synth(tk, "gamelanOmbak", 10, out=4, wetBus=10, buf=23, baseMidi=M_BONANG, midi=float(m),
                              dur=0.85, amp=0.40 * vel_v * (1.12 if is_act3 else 0.96),
                              ombakHz=5.4, lpHz=4800.0 if is_act3 else 4100.0, hpHz=340.0, pan=pan_v, wetSend=0.90, atk=0.003, rel=0.55)
                elif inst_name == "saron":
                    m = pool_hi[(idx * 2 + (sIdx % 3)) % len(pool_hi)]
                    add_synth(tk, "gamelanOmbak", 10, out=4, wetBus=10, buf=24, baseMidi=M_SARON, midi=float(m),
                              dur=0.55, amp=0.32 * vel_v * (1.10 if is_act3 else 0.90),
                              ombakHz=6.2, lpHz=5400.0 if is_act3 else 4500.0, hpHz=440.0, pan=pan_v, wetSend=0.96, atk=0.002, rel=0.40)
                elif inst_name == "kenong":
                    m = pool_hi[idx % len(pool_hi)]
                    add_synth(tk, "gamelanOmbak", 10, out=4, wetBus=10, buf=25, baseMidi=M_KENONG, midi=float(m),
                              dur=1.40, amp=0.36 * vel_v, ombakHz=4.2, lpHz=4500.0, hpHz=360.0, pan=pan_v, wetSend=1.05, atk=0.004, rel=0.75)
                elif inst_name == "gambang":
                    m = pool_mid[(idx * 3 + 1) % len(pool_mid)]
                    add_synth(tk, "gamelanOmbak", 10, out=4, wetBus=10, buf=26, baseMidi=M_GAMBANG, midi=float(m),
                              dur=0.42, amp=0.44 * vel_v * (1.10 if is_act3 else 0.94),
                              ombakHz=2.0, lpHz=5000.0, hpHz=350.0, pan=pan_v, wetSend=0.72, atk=0.002, rel=0.28)

        # 3. ETHEREAL BREATHY VOCAL HAZE (Floating lightly behind the shimmering bronze!)
        is_vox = (role in ("intro_pre", "intro_build")) or is_bf or is_bi or is_outro or (is_act1 and (is74 or sl.get("actIdx", 0) % 2 == 0)) or (is_act3 and (is74 or sl.get("actIdx", 0) % 2 == 0))
        if is_vox and ch["hi"]:
            hi_idx = min(len(ch["hi"]) - 1, int(len(ch["hi"]) * (0.68 if is_act3 else 0.45)))
            v_dur = 2.3 if is_outro else (dur * 0.90 if (is74 or is_bf or is_bi or is_intro) else dur * 1.85)
            v_amp = (0.30 if (is_act3 or is_bi) else (0.22 if is_bf else 0.24)) * (0.72 if spec["useAngelChoir"] else 1.0)
            chop_hz = (1.0 / (step * 2.0)) if (spec["raveChop"] and is_act3 and sl.get("actIdx", 0) >= 2) else 0.0
            add_synth(t0, "miPlaitsVox", 10, out=4, wetBus=10, midi=float(ch["hi"][hi_idx]), dur=float(v_dur),
                      atk=0.38, rel=1.15, amp=v_amp, timbre=0.38 if is_act3 else 0.30, morph=0.50, harm=0.22,
                      chopHz=chop_hz, pan=0.12, wetSend=1.40)

        # 4. MUTABLE INSTRUMENTS MiRipples ANALOG SH-101 BASSLINE (Clean 80-180Hz punch under the bronze!)
        if is_act1 or is_act3 or is_bi or role == "intro_build":
            rm, om, fm = ch["bass"], ch["bass"] + 12, ch["bass"] + 7
            bpat = []
            if role == "intro_build":
                bpat = [(12, rm, 3, 0.52, False), (16, rm, 3, 0.65, False), (20, om, 2, 0.74, True), (24, rm, 3, 0.84, True)] if is74 \
                  else [(4, rm, 2, 0.46, False), (8, rm, 2, 0.60, False), (10, om, 2, 0.72, True), (12, rm, 2, 0.80, False), (14, om, 1.8, 0.88, True)]
            elif is_bi:
                for st in range(0, sl["steps"], 2):
                    u = st / max(1, sl["steps"] - 2)
                    bpat.append((st, om if st % 6 == 4 else rm, 1.6, 0.42 + 0.56 * u, st >= sl["steps"] - 6))
            elif spec["bassStyle"] == "driving8":
                for st in range(0, sl["steps"], 2):
                    m_pick = om if (st == 14 and sl.get("actIdx", 0) % 2 == 1) else rm
                    bpat.append((st, m_pick, 1.85, 0.96 if st % 4 == 0 else 0.76, st in (0, 6, 10)))
            elif is74:
                bpat = [(0, rm, 2.5, 0.98, True), (3, rm, 2.2, 0.78, False), (6, om, 1.8, 0.84, True),
                        (8, rm, 2.0, 0.72, False), (10, rm, 2.5, 0.94, True), (14, fm, 1.8, 0.78, False),
                        (16, rm, 2.5, 0.96, True), (19, om, 1.8, 0.82, False), (22, rm, 2.2, 0.92, True), (25, fm, 2.0, 0.80, False)]
            else:
                bpat = [(0, rm, 2.4, 0.98, True), (3, rm, 2.2, 0.80, False), (6, om, 1.8, 0.86, True),
                        (8, rm, 1.8, 0.74, False), (10, rm, 2.5, 0.96, True), (13, om, 1.6, 0.82, False),
                        (14.5, fm if sl.get("actIdx", 0) % 2 == 1 else rm, 1.4, 0.80, True)]
            for st, m, dst, v, acc in bpat:
                if st >= sl["steps"]:
                    continue
                tb = t0 + st * sl["stepSec"]
                if tb >= t0 + dur - 0.02:
                    continue
                u = st / max(1, sl["steps"] - 1)
                cf_b = (0.14 + 0.18 * u * u) if is_bi else (0.24 if is_act3 else 0.19)
                cf_e = (0.18 + 0.32 * u) if is_bi else (0.36 if acc else 0.20)
                add_synth(tb, "sh101Bass", 10, out=20, midi=float(m), dur=float(min(dst * sl["stepSec"], t0 + dur - tb)),
                          amp=spec["bassAmp"] * v * (1.06 if is_act3 else 0.94),
                          cfBase=cf_b, cfEnv=cf_e, reson=0.34 if acc else 0.22, drive=1.48 if is_act3 else 1.32)
        elif is_bf or is_outro:
            add_synth(t0, "sh101Bass", 10, out=20, midi=float(ch["bass"]), dur=0.95,
                      amp=spec["bassAmp"] * (0.50 if is_outro else 0.38), cfBase=0.14, cfEnv=0.08, reson=0.15, drive=1.12)

        # 5. REAL JAVANESE KENDANG HAND-DRUM TALKING LAYER + REAL LIVE ACOUSTIC BREAKBEATS!
        if role == "intro_build":
            # Real Kendang call (DHA -> TAK -> THUNG -> DLANG) + filtered acoustic break rising into Flash #1!
            b_key = spec["breakAct1"]
            b_info = SMETA[b_key]
            b_buf = brk_buf_map[b_key]
            rate = bpm / b_info["bpm"]
            st_from = 20 if is74 else 10
            for idx_k, st in enumerate(range(st_from, sl["steps"])):
                ts = t0 + st * step
                u = (st - st_from) / max(1, sl["steps"] - 1 - st_from)
                sl_idx = (st % 16) if b_info["bars"] == 1 else (st % 48)
                add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=sl_idx / (16.0 * b_info["bars"]),
                          rate=rate * (1.0 + 0.05 * u), dur=step * 1.05, amp=spec["breakAmp"] * (0.35 + 0.65 * u),
                          hpHz=140.0, lpHz=700.0 + 5200.0 * u * u, res=0.32, revSend=0.22)
                if idx_k % 2 == 0:
                    kbuf = [30, 33, 34, 32][idx_k % 4] # DHA, TAK, THUNG, DLANG
                    add_synth(ts, "kendangHit", 10, out=30, drumWet=32, buf=kbuf, rate=1.0 + 0.15 * u,
                              amp=spec["kendangAmp"] * (0.45 + 0.55 * u), pan=-0.20 if idx_k % 4 == 0 else 0.20, revSend=0.24)
            continue

        if is_bi:
            # Signature underwater MiRipples breakbeat sweep + accelerating real Kendang hand-drum roll into Flash #4!
            b_key = spec["breakInhale"]
            b_info = SMETA[b_key]
            b_buf = brk_buf_map[b_key]
            rate = bpm / b_info["bpm"]
            for st in range(sl["steps"]):
                ts = t0 + st * step
                if ts >= t0 + dur - 0.01:
                    break
                u = st / max(1, sl["steps"] - 1)
                if u > 0.72:
                    s_frac = 4.0 / (16.0 * b_info["bars"])
                    p_up = rate * (2.0 ** ((u - 0.72) * 10.0 / 12.0))
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                              rate=p_up, dur=step * 0.92, amp=spec["breakAmp"] * (0.65 + 0.45 * u),
                              hpHz=120.0, lpHz=1400.0 + 6800.0 * u, res=0.38, revSend=0.30)
                    add_synth(ts, "kendangHit", 10, out=30, drumWet=32, buf=33 if st % 2 == 0 else 32,
                              rate=1.0 + 0.28 * u, amp=spec["kendangAmp"] * (0.72 + 0.35 * u), pan=-0.16 if st % 2 == 0 else 0.16, revSend=0.26)
                else:
                    sl_idx = st % 16
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=sl_idx / (16.0 * b_info["bars"]),
                              rate=rate, dur=step * 1.06, amp=spec["breakAmp"] * (0.48 + 0.50 * u),
                              hpHz=110.0, lpHz=360.0 * (18.0 ** (u * u)), res=0.42, revSend=0.20)
                    if st % 3 == 0:
                        add_synth(ts, "kendangHit", 10, out=30, drumWet=32, buf=30 if st % 6 == 0 else 34,
                                  rate=1.0, amp=spec["kendangAmp"] * (0.42 + 0.40 * u), pan=0.18 if st % 6 else -0.18, revSend=0.22)
            continue

        if not (is_act1 or is_act3):
            continue

        # Full Act I / Act III real acoustic break slicer + organic Javanese Kendang accents!
        b_key = spec["breakAct3"] if is_act3 else spec["breakAct1"]
        b_info = SMETA[b_key]
        b_buf = brk_buf_map[b_key]
        rate = bpm / b_info["bpm"]
        p_idx = sl.get("actIdx", 0)
        is_nodes = (role == "act3_nodes")
        is_end_act1 = (sIdx == 4) if is74 else (sIdx == 8)
        n_steps = sl["steps"]

        if is74:
            base_map = list(range(16)) + [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13]
            if is_act3 and p_idx % 2 == 1:
                base_map[22:28] = [4, 5, 12, 4, 12, 14]
            # Authentic Javanese Kendang rhythmic accents dancing across the 7/4 groove!
            kend_pat = [(0, 30, 0.85), (6, 33, 0.72), (10, 34, 0.78), (14, 32, 0.80), (16, 30, 0.84), (22, 33, 0.76), (25, 31, 0.82)]
        else:
            bar_off = (p_idx % b_info["bars"]) * 16
            base_map = [bar_off + i for i in range(16)]
            if is_act3 and (p_idx % 2 == 1) and not is_nodes:
                base_map[10:16] = [bar_off + 10, bar_off + 11, bar_off + 4, bar_off + 12, bar_off + 4, bar_off + 15]
            elif is_act1 and (p_idx == 3):
                base_map[12:16] = [bar_off + 12, bar_off + 13, bar_off + 4, bar_off + 15]
            kend_pat = [(0, 30, 0.76), (6, 33, 0.68), (11, 34, 0.72), (14, 32, 0.82)]

        # Emit Kendang organic hand-drum layer
        for kst, kbuf, kv in kend_pat:
            if kst >= n_steps or (is_end_act1 and kst >= n_steps - 4) or (is_nodes and kst >= max(4, n_steps - 6)):
                continue
            add_synth(t0 + kst * step, "kendangHit", 10, out=30, drumWet=32, buf=kbuf, rate=1.0,
                      amp=spec["kendangAmp"] * kv * (1.06 if is_act3 else 0.90),
                      pan=-0.22 if kbuf in (30, 34) else 0.22, revSend=0.22)

        st = 0
        while st < n_steps:
            ts = t0 + st * step
            if ts >= t0 + dur - 0.01:
                break
            if is_end_act1 and st >= (n_steps - 4):
                if st == n_steps - 4:
                    s_frac = 4.0 / (16.0 * b_info["bars"])
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                              rate=rate, dur=step * 2.2, amp=spec["breakAmp"] * 1.04, hpHz=110.0, lpHz=9500.0, revSend=0.45)
                    add_synth(ts, "kendangHit", 10, out=30, drumWet=32, buf=32, rate=1.0, amp=spec["kendangAmp"] * 0.95, revSend=0.35)
                break
            if is_nodes and st >= max(4, n_steps - 6):
                u = (st - max(4, n_steps - 6)) / max(1, n_steps - 1 - max(4, n_steps - 6))
                s_frac = 4.0 / (16.0 * b_info["bars"])
                add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                          rate=rate * (2.0 ** (u * 4.5 / 12.0)), dur=step * 0.90,
                          amp=spec["breakAmp"] * (0.86 + 0.25 * u), hpHz=110.0, lpHz=10500.0, revSend=0.30)
                st += 1
                continue

            chunk = 1
            while (st + chunk < n_steps) and (st + chunk < len(base_map)) and (base_map[st + chunk] == base_map[st + chunk - 1] + 1) and chunk < 4:
                if is_end_act1 and (st + chunk >= n_steps - 4):
                    break
                if is_nodes and (st + chunk >= max(4, n_steps - 6)):
                    break
                chunk += 1

            sl_idx = base_map[st % len(base_map)]
            add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=sl_idx / (16.0 * b_info["bars"]),
                      rate=rate, dur=min(chunk * step * 1.02, t0 + dur - ts),
                      amp=spec["breakAmp"] * (1.06 if is_act3 else 0.94),
                      hpHz=105.0, lpHz=10500.0 if is_act3 else 8600.0, revSend=0.18)
            st += chunk

        if spec["act3FourOnFloor"] and is_act3 and p_idx >= 2 and not is_nodes:
            k_steps = [0, 4, 8, 12]
        elif is74:
            k_steps = [0, 10, 16, 22]
        else:
            k_steps = [0, 10] if not is_act3 else [0, 6, 10]
        for ks in k_steps:
            if ks >= n_steps or (is_end_act1 and ks >= n_steps - 4) or (is_nodes and ks >= max(4, n_steps - 6)):
                continue
            add_synth(t0 + ks * step, "realOneShot", 10, out=30, drumWet=32, buf=16, rate=1.0,
                      amp=spec["kick909Amp"] * (1.08 if is_act3 else 0.92), hpHz=34.0, lpHz=4200.0, revSend=0.04)

        if is_act3 and not is_nodes:
            c_steps = [4, 12, 20] if is74 else [4, 12]
            for cs in c_steps:
                if cs >= n_steps:
                    continue
                add_synth(t0 + cs * step, "realOneShot", 10, out=30, drumWet=32, buf=15, rate=1.0,
                          amp=0.34, hpHz=380.0, lpHz=8200.0, revSend=0.26)

    # claude_final: no ritual-node kenong/saron notes (the node slot already grooves)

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
        f"    scoreList.add([0.005, [\\s_new, \\masterRack, 100, 0, 20, "
        f"\\cloudsMode, {spec['cloudsMode']}, \\cloudsPit, {spec['cloudsPit']}, "
        f"\\cloudsMix, {spec['cloudsMix']}, \\jpMix, {spec['jpMix']}, \\ghMix, {spec['ghMix']}, "
        f"\\ghTime, {step * 3.0:.4f}, \\width, {spec['width']}, "
        f"\\tDrop1, {T_DROP1}, \\tBastion, {T_BASTION}, \\tInhale, {spec['t_inh']:.4f}, "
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
    return "\n".join(lines)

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

def master_wav(raw_wav, final_wav, final_mp3, eq_style="eternal"):
    y, sr = sf.read(raw_wav, dtype="float64")
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    y = np.nan_to_num(y, nan=0.0, posinf=0.0, neginf=0.0)
    n_target = int(round(TARGET_DURATION * sr))
    if len(y) > n_target:
        y = y[:n_target]
    elif len(y) < n_target:
        y = np.pad(y, ((0, n_target - len(y)), (0, 0)))

    if eq_style == "ephemeral":
        sos = np.vstack([
            biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
            biquad_sos("peaking", 290.0, 0.80, -3.2, sr),
            biquad_sos("peaking", 1050.0, 0.72, 2.0, sr),
            biquad_sos("peaking", 2600.0, 0.75, 1.8, sr),
            biquad_sos("highshelf", 6800.0, 0.70, 1.4, sr),
        ])
    else:
        sos = np.vstack([
            biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
            biquad_sos("peaking", 280.0, 0.80, -3.0, sr),
            biquad_sos("peaking", 1050.0, 0.72, 1.8, sr),
            biquad_sos("peaking", 2600.0, 0.75, 1.4, sr),
            biquad_sos("highshelf", 7200.0, 0.70, 1.8, sr),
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
    scd_path = os.path.join(WORK_DIR, f"cf_{vid}.scd")
    osc_path = os.path.join(WORK_DIR, f"cf_{vid}.osc")
    raw_wav  = os.path.join(WORK_DIR, f"cf_{vid}_raw.wav")
    fin_wav  = os.path.join(OUT_DIR, f"claude_final_{vid}_pre.wav")
    fin_mp3  = os.path.join(OUT_DIR, f"claude_final_{vid}_pre.mp3")

    if os.path.exists(raw_wav):
        os.remove(raw_wav)
    with open(scd_path, "w", encoding="utf-8") as f:
        f.write(build_sc_script(spec, osc_path))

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
    r1 = subprocess.run([SCLANG, "-l", SCLANG_CONF, scd_path], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=35, **kw)
    if r1.returncode != 0 or not os.path.exists(osc_path):
        return (vid, False, f"sclang rc={r1.returncode}\n{r1.stdout[-600:]}\n{r1.stderr[-600:]}")

    r2 = subprocess.run(
        [SCSYNTH, "-N", osc_path, "_", raw_wav, "44100", "WAV", "float", "-o", "2", "-m", "262144", "-w", "1024", "-U", UGEN_PATHS],
        stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=75
    )
    wav_sz = os.path.getsize(raw_wav) if os.path.exists(raw_wav) else 0
    if wav_sz < 12_500_000:
        return (vid, False, f"scsynth rc={r2.returncode} wav={wav_sz}\n{r2.stdout[-500:]}\n{r2.stderr[-500:]}")

    master_wav(raw_wav, fin_wav, fin_mp3, eq_style=spec["eqStyle"])
    return (vid, True, f"{spec['title']} -> {fin_mp3} (raw={wav_sz:,}B, mp3={os.path.getsize(fin_mp3):,}B, sc_rc={r2.returncode})")

def main():
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["r1", "r2", "r3", "r4"]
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
