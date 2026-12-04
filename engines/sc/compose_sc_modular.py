#!/usr/bin/env python3
"""
SuperCollider 3.14 + Mutable Instruments (MiElements, MiRings, MiClouds, MiPlaits, MiRipples)
+ sc3-plugins (Eventide JPverb & Greyhole) + SuperCollider Warp1 Granular Engine
+ Real Recorded Acoustic Breakbeats & FFT Paulstretch Electric-Guitar Spectral Clouds!

Four Bold, Distinct Kinetic Trailer Worlds for SUPERDEMON 5.0 (Q1..Q4):
  Q1: Cathedral of Static       (154.5 BPM 4/4) — Real Paulstretch Guitar Wall + MiClouds Shimmer + Sliced Raw/Amen Live Breaks
  Q2: Obsidian Gamelan & Rave   (144.8 BPM 4/4) — MiElements Physical Glass/Metal + Greyhole + MiRipples Acid + Real 90s Rave-Breaks
  Q3: Ghost Choir & Spectral    (154.5 BPM 4/4) — AngelPad + MiRings + MiClouds Mode 3 FFT Spectral Blur + Warp1 Granular & Amen Breaks
  Q4: Bowed Metal & Live 7/4    (135.2 BPM 7/4) — Real Live Sidestick 7/4 Drummer + Bowed MiElements Cello-Brass + MiRings + MiClouds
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

TARGET_DURATION = 36.57
T_DROP1 = 4.467
T_BASTION = 13.667
T_DROP2 = 17.367
T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417]
T_VICTORY = 29.817

# ---------------------------------------------------------------- HARMONIC THEORY (ZERO-CLASH OPEN VOICINGS)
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

def make_chord(root_name, qual, bass_name=None):
    r_pc = PC[root_name]
    b_pc = PC[bass_name] if bass_name else r_pc
    bass_midi = 28 + ((b_pc - 4) % 12)
    if bass_midi < 29:
        bass_midi += 12
    ivs = QUALITIES[qual]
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
    tones_hi = [m for m in range(69, 85) if ((m - r_pc) % 12) in [iv % 12 for iv in ivs]]
    return {"label": f"{root_name}{qual}", "bass": bass_midi, "voicing": voicing[:4], "hi": tones_hi}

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

# ---------------------------------------------------------------- SUPERCOLLIDER + EURORACK SYNTHDEF LIBRARY
SC_SYNTHDEFS = r'''
// 1. REAL FFT PAULSTRETCH ELECTRIC-GUITAR SPECTRAL CLOUD (Zero oscillators — liquid real-guitar harmonics!)
SynthDef(\paulGtrCloud, { |out=4, wetBus=10, buf=10, midi=60, dur=2.0, atk=0.28, rel=0.85,
    amp=0.26, lpHz=3600, hpHz=270, vibDepth=0.004, wetSend=0.75, startFrac=0.05|
    var ratio, vib, rate, sig, env;
    ratio = (midi - 48.01).midiratio;
    vib = 1.0 + (SinOsc.kr(0.55, Rand(0, 6.28)) * vibDepth);
    rate = ratio * vib * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, startPos: startFrac * BufFrames.kr(buf), loop: 1);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.05), rel, 1.0, \sine), doneAction: 2);
    sig = (sig * 1.40).tanh;
    sig = HPF.ar(sig, hpHz);
    sig = LPF.ar(sig, lpHz);
    sig = sig * env * amp;
    Out.ar(out, sig * 0.68);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 2. REAL RECORDED STEREO ELECTRIC GUITAR STRUM BLOOM
SynthDef(\realGtrNote, { |out=4, wetBus=10, buf=13, midi=60, dur=1.4, atk=0.03, rel=0.55,
    amp=0.18, pan=0.0, lpHz=4000, wetSend=0.90|
    var ratio, sig, env;
    ratio = (midi - 48.01).midiratio;
    sig = PlayBuf.ar(2, buf, ratio * BufRateScale.kr(buf), startPos: 0.015 * 44100, loop: 0);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.05), rel, 1.0, \welch), doneAction: 2);
    sig = HPF.ar(sig, 250);
    sig = LPF.ar(sig, lpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.55);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 3. REAL RECORDED ANGELIC VOCAL-CHOIR SAMPLE CLOUD (angelpads.wav pitched from MIDI 58.91 -> MiClouds Spectral!)
SynthDef(\angelSampleCloud, { |out=4, wetBus=10, buf=17, midi=64, dur=2.2, atk=0.32, rel=1.0,
    amp=0.28, lpHz=3800, hpHz=320, pan=0.0, wetSend=1.15|
    var ratio, sig, env;
    ratio = (midi - 58.91).midiratio;
    sig = PlayBuf.ar(2, buf, ratio * BufRateScale.kr(buf), startPos: 0.15 * 44100, loop: 1);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.06), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.44);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 4. MUTABLE INSTRUMENTS MiElements — PHYSICAL BOWED SINGING GLASS / DARK CELLO-BRASS RESONATOR!
SynthDef(\miElementsBowed, { |out=4, wetBus=10, midi=57, dur=2.2, atk=0.35, rel=0.95, amp=0.30,
    bow=0.72, blow=0.18, geom=0.24, bright=0.44, damp=0.72, pos=0.28, pan=0.0, wetSend=0.95|
    var gateEnv, elem, env, sig;
    gateEnv = EnvGen.kr(Env([0, 1, 1, 0], [atk, (dur - atk).max(0.1), 0.18], \sine));
    elem = MiElements.ar(0, 0, gate: gateEnv, pit: midi, strength: 0.62, contour: 0.28,
                         bow_level: bow, blow_level: blow, strike_level: 0.0,
                         flow: 0.45, mallet: 0.4, bow_timb: 0.46, blow_timb: 0.5, strike_timb: 0.5,
                         geom: geom, bright: bright, damp: damp, pos: pos, space: 0.42, model: 0);
    env = EnvGen.kr(Env.linen(atk * 0.8, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(elem, 4200), 260);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.58);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 5. MUTABLE INSTRUMENTS MiElements — PHYSICAL STRUCK OBSIDIAN / GAMELAN CRYSTAL BELLS!
SynthDef(\miElementsStrike, { |out=4, wetBus=10, midi=69, dur=1.2, amp=0.30,
    geom=0.32, bright=0.56, damp=0.66, mallet=0.55, strikeTimb=0.52, pan=0.0, wetSend=1.05|
    var trig, elem, env, sig;
    trig = EnvGen.kr(Env.perc(0.004, 0.06));
    elem = MiElements.ar(0, 0, gate: trig, pit: midi, strength: 0.72, contour: 0.2,
                         bow_level: 0.0, blow_level: 0.0, strike_level: 0.88,
                         flow: 0.4, mallet: mallet, bow_timb: 0.5, blow_timb: 0.5, strike_timb: strikeTimb,
                         geom: geom, bright: bright, damp: damp, pos: 0.25, space: 0.35, model: 0);
    env = EnvGen.kr(Env.linen(0.006, dur, 0.75, 1.0, \welch), doneAction: 2);
    sig = HPF.ar(LPF.ar(elem, 4800), 340);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.52);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 6. MUTABLE INSTRUMENTS MiRings — 4-VOICE SYMPATHETIC STRING / MODAL RESONATOR!
SynthDef(\miRingsHalo, { |out=4, wetBus=10, midi=64, dur=2.0, amp=0.28, struct=0.40,
    bright=0.48, damp=0.72, pos=0.30, model=1, pan=0.0, wetSend=1.0|
    var excEnv, exc, rings, env, sig;
    excEnv = EnvGen.kr(Env.perc(0.022, 0.14, 1.0, -3));
    exc = BPF.ar(PinkNoise.ar(0.42), midi.midicps * 2.0, 0.65) * excEnv;
    rings = MiRings.ar(exc, trig: 0, pit: midi, struct: struct, bright: bright, damp: damp,
                       pos: pos, model: model, poly: 4, intern_exciter: 0);
    env = EnvGen.kr(Env.linen(0.03, dur, 1.0, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(rings, 4400), 300);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.50);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 7. MUTABLE INSTRUMENTS MiPlaits — BREATHY DREAM-POP FORMANT VOCAL HAZE!
SynthDef(\miPlaitsVox, { |out=4, wetBus=10, midi=72, dur=2.2, atk=0.36, rel=1.1, amp=0.26,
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
    Out.ar(out, sig * 0.36);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 8. MUTABLE INSTRUMENTS MiPlaits SWARM/WAVETABLE -> MiRipples COSMIC 90s RAVE PAD!
SynthDef(\miPlaitsCosmicPad, { |out=4, wetBus=10, midi=60, dur=2.2, atk=0.22, rel=0.85, amp=0.22,
    engine=8, harm=0.36, timbre=0.46, morph=0.46, cfStart=0.34, cfPeak=0.68, pan=0.0, wetSend=0.85|
    var raw, cf, fL, fR, env, sig;
    raw = MiPlaits.ar(midi + (SinOsc.kr(0.42, Rand(0, 6.28)) * 0.06),
                      engine: engine, harm: harm, timbre: timbre, morph: morph);
    cf = EnvGen.kr(Env([cfStart, cfPeak, cfStart * 1.08], [dur * 0.55, dur * 0.45], \sine));
    fL = MiRipples.ar(raw[0], cf: cf, reson: 0.28, drive: 1.15);
    fR = MiRipples.ar(raw[1], cf: (cf * 1.03).clip(0.05, 0.92), reson: 0.28, drive: 1.15);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.06), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([fL, fR], 4600), 340);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.62);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 9. MUTABLE INSTRUMENTS MiRipples ANALOG SH-101 / CLUB ACID BASS (Massive 80-180Hz phone-speaker punch!)
SynthDef(\sh101Bass, { |out=20, midi=36, dur=0.22, amp=0.50, cfBase=0.22, cfEnv=0.38, reson=0.36, drive=1.50|
    var freq, sub, saw, sq, raw, fEnv, filt, env, sig;
    freq = midi.midicps;
    sub = SinOsc.ar(freq);
    saw = Saw.ar(freq * [0.9985, 1.0015]).sum * 0.5;
    sq  = Pulse.ar(freq, 0.5) * 0.35;
    raw = (sub * 0.64) + (saw * 0.40) + (sq * 0.22);
    fEnv = EnvGen.kr(Env.perc(0.004, (dur * 0.72).clip(0.045, 0.14), 1.0, -3.5));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfEnv * fEnv)).clip(0.06, 0.88), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.004, (dur - 0.01).max(0.02), 0.045, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar(filt, 118, 0.9, 2.8), 32) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 10. REAL LIVE-DRUMMER ACOUSTIC BREAKBEAT SLICER (16th-step exact slice + reverse + MiRipples underwater sweep!)
SynthDef(\breakSlice, { |out=30, drumWet=32, buf=0, startFrac=0.0, rate=1.0, dur=0.12, amp=0.72,
    hpHz=95, lpHz=12000, res=0.18, pan=0.0, revSend=0.16, reverse=0|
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

// 11. SUPERCOLLIDER Warp1 GRANULAR TIME-STRETCHED BREAKBEAT REVERSE SWELL!
SynthDef(\warpBreakSwell, { |out=30, wetBus=10, buf=0, dur=1.4, amp=0.42, pitchStart=0.75, pitchEnd=1.45|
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

// 12. REAL RECORDED 909 KICK & LIVE STEREO ROOM CLAP
SynthDef(\realOneShot, { |out=30, drumWet=32, buf=16, rate=1.0, amp=0.65, hpHz=32, lpHz=9000, pan=0.0, revSend=0.18|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 13. MASTER EURORACK FX RACK + DYNAMIC SIDECHAIN MIXER (MiClouds + Eventide JPverb + Greyhole!)
SynthDef(\masterRack, { |musicBus=4, wetBus=10, bassBus=20, drumBus=30, drumWet=32,
    cloudsMode=0, cloudsPit=12.0, cloudsSize=0.68, cloudsDens=0.45, cloudsTex=0.58, cloudsMix=0.48,
    jpTime=3.2, jpDamp=0.38, jpMix=0.54, ghMix=0.26, ghTime=0.32,
    duckMusicDepth=0.42, duckBassDepth=0.58, width=0.90,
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
    duckM   = (1.0 - (drumEnv * duckMusicDepth * 2.2)).clip(0.45, 1.0);
    duckB   = (1.0 - (drumEnv * duckBassDepth * 2.5)).clip(0.32, 1.0);

    // MUTABLE INSTRUMENTS MiClouds (Granular +12st Shimmer OR Mode 3 FFT Spectral Blur!)
    cPos = 0.25 + (0.5 * SinOsc.kr(0.14).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: cloudsSize, dens: cloudsDens,
                         tex: cloudsTex, drywet: 1.0, in_gain: 1.15, spread: 0.72, rvb: 0.55,
                         fb: 0.28, freeze: 0, mode: cloudsMode, lofi: 0);
    clouds = HPF.ar(LPF.ar(clouds, 5200), 300);

    // EVENTIDE JPverb (Silky cathedral shimmer!)
    jpv = JPverb.ar((wetIn * 0.78) + (clouds * 0.35), t60: jpTime, damp: jpDamp, size: 1.65,
                    earlyDiff: 0.78, modDepth: 0.22, modFreq: 1.6, low: 0.45, mid: 1.0, high: 0.65,
                    lowcut: 340, highcut: 4600);

    // EVENTIDE Greyhole (Diffused stereo tape-echo cloud!)
    ghole = Greyhole.ar(wetIn * 0.65, delayTime: ghTime, damp: 0.40, size: 1.35, diff: 0.72,
                        feedback: 0.50, modDepth: 0.16, modFreq: 1.2);
    ghole = HPF.ar(LPF.ar(ghole, 4400), 340);

    // Tight acoustic drum room ambience
    drumRoom = JPverb.ar(drumRevIn, t60: 0.85, damp: 0.35, size: 0.8, low: 0.2, mid: 0.9, high: 0.7, lowcut: 480, highcut: 6200);
    drums = (drumIn * 0.92) + ((drumIn * 1.45).tanh * 0.14) + (drumRoom * 0.28);

    musicTot = (dryMusic + (clouds * cloudsMix) + (jpv * jpMix) + (ghole * ghMix)) * duckM;
    bassTot  = bassIn * duckB;

    // Click-free smooth macro trailer dynamics envelope + Sanctus Chime silence fade (31.2s..33.9s)!
    macroEnv = EnvGen.kr(Env(
        [0.82, 0.96, 0.98, 0.98, 0.58, 0.58, 1.08, 1.16, 1.16, 0.96, 0.96, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.12, (tInhale - tBastion - 0.12).max(0.1),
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

# ---------------------------------------------------------------- FOUR EXPANSIVE MODULAR TRAILER WORLDS (Q1..Q4)
def get_spec(vid):
    if vid == "q1":
        # Q1: CATHEDRAL OF STATIC (Real Paulstretch Guitar Wall + MiClouds Shimmer + Live Raw/Amen Breaks, 154.5 BPM)
        t_inh, step, slots = build_slots_44(154.5)
        chart = [
            make_chord("F","maj9"), make_chord("F","maj9"), make_chord("G","add9"),
            make_chord("F","maj9"), make_chord("F","maj9"), make_chord("G","add9"),
            make_chord("G","add9"), make_chord("A","min9"), make_chord("A","min9"),
            make_chord("Bb","maj7s11"), make_chord("E","dom7sus4"),
            make_chord("F","maj9"), make_chord("F","maj9"), make_chord("G","add9"),
            make_chord("G","add9"), make_chord("Ab","maj7"), make_chord("Ab","maj7"),
            make_chord("F","minMaj7"), make_chord("E","dom7sus4"), make_chord("A","min9"),
        ]
        return {
            "id": "q1", "bpm": 154.5, "meter": "4/4", "is74": False,
            "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
            "title": "Q1 — Cathedral of Static (Paulstretch Guitar x Real Amen)",
            "gtrCloudBuf": 10, "gtrStrumBuf": 13,
            "breakAct1": "rawcln", "breakAct3": "amen", "breakInhale": "amen",
            "mode": "shoegaze_clouds",
            "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.50, "jpMix": 0.60, "ghMix": 0.24,
            "act3FourOnFloor": False, "raveChop": False, "bassStyle": "driving8",
            "bassAmp": 0.42, "breakAmp": 0.80, "kick909Amp": 0.46, "width": 1.02,
            "eqStyle": "eternal",
        }
    if vid == "q2":
        # Q2: OBSIDIAN GAMELAN & SUB-RAVE (MiElements Struck Glass/Metal + Bowed Singing Bowls + Greyhole + Real 90s Breaks, 144.8 BPM)
        t_inh, step, slots = build_slots_44(144.8)
        chart = [
            make_chord("F","maj9"), make_chord("F","maj9"), make_chord("G","add9"),
            make_chord("A","min9"), make_chord("A","min9"), make_chord("F","maj9"),
            make_chord("F","maj9"), make_chord("C","maj9"), make_chord("G","add9"),
            make_chord("Bb","maj7s11"), make_chord("E","dom7sus4"),
            make_chord("F","maj9"), make_chord("F","maj9"), make_chord("G","add9"),
            make_chord("G","add9"), make_chord("Ab","maj7"), make_chord("Ab","maj7"),
            make_chord("F","minMaj7"), make_chord("E","dom7sus4"), make_chord("A","min9"),
        ]
        return {
            "id": "q2", "bpm": 144.8, "meter": "4/4", "is74": False,
            "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
            "title": "Q2 — Obsidian Gamelan & Sub-Rave (MiElements x 90s Breaks)",
            "gtrCloudBuf": 9, "gtrStrumBuf": 12,
            "breakAct1": "bllstmp", "breakAct3": "rawcln", "breakInhale": "bllstmp",
            "mode": "obsidian_gamelan",
            "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.48, "jpMix": 0.58, "ghMix": 0.42,
            "act3FourOnFloor": True, "raveChop": True, "bassStyle": "acid16",
            "bassAmp": 0.36, "breakAmp": 0.72, "kick909Amp": 0.46, "width": 1.06,
            "eqStyle": "ephemeral",
        }
    if vid == "q3":
        # Q3: GHOST CHOIR & SPECTRAL FREEZE (Real AngelPad + MiRings + MiClouds Mode 3 FFT Spectral Blur + Warp1/Amen Breakcore, 154.5 BPM)
        t_inh, step, slots = build_slots_44(154.5)
        chart = [
            make_chord("D","min9"), make_chord("D","min9"), make_chord("A","min9","C"),
            make_chord("D","min9"), make_chord("D","min9"), make_chord("A","min9","C"),
            make_chord("A","min9","C"), make_chord("Bb","maj7s11"), make_chord("Bb","maj7s11"),
            make_chord("F","maj7s11"), make_chord("E","dom7b9"),
            make_chord("F","maj9"), make_chord("F","maj9"), make_chord("G","add9"),
            make_chord("G","add9"), make_chord("Ab","maj7"), make_chord("Ab","maj7"),
            make_chord("F","minMaj7"), make_chord("E","dom7sus4"), make_chord("A","min9"),
        ]
        return {
            "id": "q3", "bpm": 154.5, "meter": "4/4", "is74": False,
            "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
            "title": "Q3 — Ghost Choir & Spectral Freeze (MiClouds FFT x Amen)",
            "gtrCloudBuf": 11, "gtrStrumBuf": 13,
            "breakAct1": "amen", "breakAct3": "amen", "breakInhale": "rawcln",
            "mode": "spectral_choir",
            "cloudsMode": 3, "cloudsPit": 0.0, "cloudsMix": 0.62, "jpMix": 0.62, "ghMix": 0.30,
            "act3FourOnFloor": False, "raveChop": False, "bassStyle": "acid16",
            "bassAmp": 0.36, "breakAmp": 0.76, "kick909Amp": 0.44, "width": 1.04,
            "eqStyle": "eternal",
        }
    # Q4: BOWED METAL & LIVE 7/4 JAZZ-TECH (Real Live Sidestick 7/4 Drummer + Bowed MiElements Cello-Brass + MiRings, 135.2 BPM 7/4!)
    t_inh, step, slots = build_slots_74()
    chart = [
        make_chord("F","maj9"), make_chord("F","maj9"),
        make_chord("A","min9"), make_chord("F","maj9"), make_chord("C","maj9"),
        make_chord("Bb","maj7s11"), make_chord("E","dom7sus4"),
        make_chord("F","maj9"), make_chord("G","add9"), make_chord("Ab","maj7"),
        make_chord("F","minMaj7"), make_chord("E","dom7sus4"), make_chord("A","min9"),
    ]
    return {
        "id": "q4", "bpm": 135.2, "meter": "7/4", "is74": True,
        "t_inh": t_inh, "step": step, "slots": slots, "chart": chart,
        "title": "Q4 — Bowed Metal & Live 7/4 (MiElements x Sidestick 7/4)",
        "gtrCloudBuf": 10, "gtrStrumBuf": 12,
        "breakAct1": "sdstck", "breakAct3": "rawcln", "breakInhale": "sdstck",
        "mode": "bowed_jazztech_74",
        "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.54, "jpMix": 0.60, "ghMix": 0.30,
        "act3FourOnFloor": False, "raveChop": True, "bassStyle": "acid16",
        "bassAmp": 0.35, "breakAmp": 0.74, "kick909Amp": 0.40, "width": 1.06,
        "eqStyle": "ephemeral",
    }

# ---------------------------------------------------------------- BUILD SUPERCOLLIDER NRT SCORE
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
        (12, SMETA["gtr_clean"]),
        (13, SMETA["gtr_ovrd"]),
        (14, SMETA["gtr_dist"]),
        (15, SMETA["clap1"]),
        (16, SMETA["kick909"]),
        (17, SMETA["angelpad"]),
    ]

    slots = spec["slots"]
    chart = spec["chart"]
    is74 = spec["is74"]
    step = spec["step"]
    bpm = spec["bpm"]
    mode = spec["mode"]

    # SuperCollider Warp1 granular breakbeat reverse swells straight into the 3 biggest cuts!
    w_buf = brk_buf_map[spec["breakAct3"]]
    add_synth(T_DROP1 - 1.35, "warpBreakSwell", 10, out=30, wetBus=10, buf=w_buf, dur=1.35, amp=0.40, pitchStart=0.72, pitchEnd=1.38)
    add_synth(T_DROP2 - 1.45, "warpBreakSwell", 10, out=30, wetBus=10, buf=w_buf, dur=1.45, amp=0.46, pitchStart=0.68, pitchEnd=1.55)
    add_synth(T_VICTORY - 0.95, "warpBreakSwell", 10, out=30, wetBus=10, buf=w_buf, dur=0.95, amp=0.38, pitchStart=0.85, pitchEnd=1.60)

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
        if is_chord_start:
            next_same = (not is74) and (sIdx + 1 < len(slots)) and chart[sIdx + 1]["label"] == ch["label"] and slots[sIdx + 1]["role"] == role
            hold_dur = (dur + slots[sIdx + 1]["dur"]) if next_same else (2.4 if is_outro else dur)
            start_t = 0.12 if role == "void" else t0
            v_scale = 0.72 if role == "void" else (0.66 if is_bf else (1.08 if is_act3 else 0.88))

            # --- WORLD Q1: CATHEDRAL OF STATIC (Paulstretch Overdriven Guitar Wall + Real Strums + MiPlaits Breath) ---
            if mode == "shoegaze_clouds":
                lp_hz = 4400.0 if is_act3 else (2800.0 if is_bf or role == "void" else 3600.0)
                for vi, m in enumerate(ch["voicing"]):
                    add_synth(start_t + vi * 0.014, "paulGtrCloud", 10,
                              out=4, wetBus=10, buf=spec["gtrCloudBuf"], midi=float(m),
                              dur=float(hold_dur + 0.16), atk=0.34 if is_intro or is_bf else 0.16,
                              rel=0.95 if is_outro or is_bf else 0.55,
                              amp=0.25 * v_scale * (0.85 if vi == 0 else 1.0), lpHz=lp_hz, hpHz=270.0,
                              vibDepth=0.0042, wetSend=0.82, startFrac=(vi * 0.19) % 0.65)
                if is_act1 or is_act3 or is_bf or is_outro:
                    for vi, m in enumerate(ch["voicing"]):
                        add_synth(start_t + vi * 0.022, "realGtrNote", 10,
                                  out=4, wetBus=10, buf=spec["gtrStrumBuf"], midi=float(m + (12 if vi == 3 and m < 65 else 0)),
                                  dur=min(1.6, hold_dur), atk=0.032, rel=0.65,
                                  amp=0.11 * v_scale, pan=(-0.32 if vi % 2 == 0 else 0.32),
                                  lpHz=4000.0 if is_act3 else 3300.0, wetSend=0.95)

            # --- WORLD Q2: OBSIDIAN GAMELAN & SUB-RAVE (MiElements Bowed Singing Bowls + Cosmic MiPlaits Swarm + Struck Obsidian) ---
            elif mode == "obsidian_gamelan":
                # Bowed physical-model obsidian glass / metal chord foundation (boosted +6dB so it soars!)
                for vi, m in enumerate(ch["voicing"][:3]):
                    add_synth(start_t + vi * 0.03, "miElementsBowed", 10,
                              out=4, wetBus=10, midi=float(m), dur=float(hold_dur),
                              atk=0.38 if is_intro or is_bf else 0.20, rel=0.95,
                              amp=0.58 * v_scale, bow=0.82, blow=0.22 if is_bf else 0.14,
                              geom=0.26 if is_act3 else 0.20, bright=0.56 if is_act3 else 0.42,
                              damp=0.78, pos=0.28, pan=(-0.34 + 0.34 * vi), wetSend=1.05)
                # Cosmic MiPlaits Swarm/Wavetable pad lifting the upper shimmer!
                for vi, m in enumerate(ch["voicing"]):
                    pm = m + 12 if m < 58 else m
                    add_synth(start_t, "miPlaitsCosmicPad", 10,
                              out=4, wetBus=10, midi=float(pm), dur=float(hold_dur + 0.12),
                              atk=0.24 if is_intro or is_bf else 0.14, rel=0.85,
                              amp=0.34 * v_scale, engine=8 if vi % 2 == 0 else 5,
                              harm=0.38, timbre=0.50 if is_act3 else 0.40, morph=0.48,
                              cfStart=0.34 if is_bf else 0.44, cfPeak=0.76 if is_act3 else 0.62,
                              pan=(-0.36 + 0.24 * vi), wetSend=0.92)

            # --- WORLD Q3: GHOST CHOIR & SPECTRAL FREEZE (Real AngelPad + MiRings Sympathetic Strings + Paulstretch Fuzz -> MiClouds FFT!) ---
            elif mode == "spectral_choir":
                # Real recorded angelic vocal choir sample cloud pitched into chord harmony!
                for vi, m in enumerate(ch["voicing"][1:]):
                    add_synth(start_t + vi * 0.04, "angelSampleCloud", 10,
                              out=4, wetBus=10, buf=17, midi=float(m + (12 if m < 58 else 0)),
                              dur=float(hold_dur + 0.20), atk=0.34, rel=1.10,
                              amp=0.42 * v_scale, lpHz=4200.0 if is_act3 else 3300.0, hpHz=320.0,
                              pan=(-0.36 + 0.36 * vi), wetSend=1.35)
                # Real FFT Paulstretch distorted shoegaze undercurrent
                for vi, m in enumerate(ch["voicing"][:3]):
                    add_synth(start_t, "paulGtrCloud", 10,
                              out=4, wetBus=10, buf=spec["gtrCloudBuf"], midi=float(m),
                              dur=float(hold_dur + 0.12), atk=0.22, rel=0.75,
                              amp=0.20 * v_scale, lpHz=3500.0 if is_act3 else 2700.0, hpHz=280.0,
                              vibDepth=0.0055, wetSend=0.92, startFrac=(vi * 0.23) % 0.65)
                # Mutable Instruments MiRings 4-voice sympathetic strings blooming into spectral freeze!
                hi_pool = ch["hi"] or ch["voicing"]
                for ri, rm in enumerate([ch["voicing"][-1], hi_pool[len(hi_pool)//2]]):
                    add_synth(start_t + ri * (step * 3 if is_act1 or is_act3 else 0.24), "miRingsHalo", 10,
                              out=4, wetBus=10, midi=float(rm), dur=float(min(hold_dur, 2.2)),
                              amp=0.42 * v_scale, struct=0.38 if is_bf else 0.46,
                              bright=0.54 if is_act3 else 0.44, damp=0.76, pos=0.30,
                              model=1 if ri == 0 else 4, pan=(-0.34 if ri == 0 else 0.34), wetSend=1.20)

            # --- WORLD Q4: BOWED METAL & LIVE 7/4 JAZZ-TECH (Bowed MiElements Cello-Brass + MiRings Harp + Paulstretch Mist) ---
            elif mode == "bowed_jazztech_74":
                # Deep bowed MiElements dark cello-brass anchor!
                for vi, m in enumerate(ch["voicing"][:2]):
                    add_synth(start_t + vi * 0.04, "miElementsBowed", 10,
                              out=4, wetBus=10, midi=float(m), dur=float(hold_dur),
                              atk=0.32 if is_intro or is_bf else 0.16, rel=0.90,
                              amp=0.58 * v_scale, bow=0.86, blow=0.12,
                              geom=0.20 if is_bf else 0.26, bright=0.50 if is_act3 else 0.40,
                              damp=0.76, pos=0.24, pan=(-0.30 if vi == 0 else 0.30), wetSend=0.98)
                # Paulstretch warm electric-guitar atmospheric haze
                for vi, m in enumerate(ch["voicing"]):
                    add_synth(start_t, "paulGtrCloud", 10,
                              out=4, wetBus=10, buf=spec["gtrCloudBuf"], midi=float(m),
                              dur=float(hold_dur + 0.12), atk=0.24, rel=0.80,
                              amp=0.24 * v_scale, lpHz=3600.0, hpHz=290.0,
                              vibDepth=0.0038, wetSend=0.85, startFrac=(vi * 0.21) % 0.65)
                # MiRings sympathetic resonant harp-strings!
                hi_pool = ch["hi"] or ch["voicing"]
                for ri, rm in enumerate([ch["voicing"][-1], hi_pool[len(hi_pool)//2]]):
                    add_synth(start_t + ri * (step * 5 if is_act1 or is_act3 else 0.28), "miRingsHalo", 10,
                              out=4, wetBus=10, midi=float(rm), dur=float(min(hold_dur, 2.3)),
                              amp=0.46 * v_scale, struct=0.42, bright=0.52 if is_act3 else 0.44,
                              damp=0.74, pos=0.32, model=1 if ri == 0 else 5,
                              pan=(-0.36 if ri == 0 else 0.36), wetSend=1.15)

        # --- Q2 SIGNATURE OBSIDIAN GAMELAN STRUCK CRYSTAL MOTIF (Polyrhythmic 3-3-2 MiElements Strikes into Greyhole!) ---
        if mode == "obsidian_gamelan" and (is_act1 or is_act3 or is_bf or is_bi or role == "intro_build"):
            pool = ch["hi"] or ch["voicing"]
            pat = [0, 3, 6, 10, 12] if (is_act1 or is_act3) else ([0, 4, 8, 12] if is_bf else [0, 2, 4, 6, 8, 10, 12, 14])
            for idx, st in enumerate(pat):
                if st >= sl["steps"]:
                    continue
                tp = t0 + st * sl["stepSec"]
                if tp >= t0 + dur - 0.03:
                    continue
                u = st / max(1, sl["steps"] - 1)
                m = pool[(idx * 2 + sIdx) % len(pool)]
                a_mul = (0.34 + 0.22 * u) if is_bi else (0.40 if is_bf else (0.50 if is_act3 else 0.40))
                add_synth(tp, "miElementsStrike", 10, out=4, wetBus=10, midi=float(m), dur=0.80,
                          amp=a_mul, geom=0.34 if is_act3 else 0.28, bright=0.60 if is_act3 else 0.48,
                          damp=0.68, mallet=0.52, strikeTimb=0.50 + 0.22 * u,
                          pan=math.sin(idx * 1.2) * 0.42, wetSend=1.25)

        # --- BREATHY DREAM-POP VOCAL HAZE (MiPlaits Engine 3 drowned in MiClouds + JPverb!) ---
        is_vox = (role in ("intro_pre", "intro_build")) or is_bf or is_bi or is_outro or (is_act1 and (is74 or sl.get("actIdx", 0) % 2 == 0)) or (is_act3 and (is74 or sl.get("actIdx", 0) % 2 == 0))
        if is_vox and ch["hi"]:
            hi_idx = min(len(ch["hi"]) - 1, int(len(ch["hi"]) * (0.68 if is_act3 else 0.45)))
            lo_idx = max(0, hi_idx - 2)
            v_dur = 2.3 if is_outro else (dur * 0.90 if (is74 or is_bf or is_bi or is_intro) else dur * 1.85)
            v_amp = (0.38 if (is_act3 or is_bi) else (0.28 if is_bf else 0.30)) * (0.78 if mode == "spectral_choir" else 1.0)
            chop_hz = (1.0 / (step * 2.0)) if (spec["raveChop"] and is_act3 and sl.get("actIdx", 0) >= 2) else 0.0
            add_synth(t0, "miPlaitsVox", 10, out=4, wetBus=10, midi=float(ch["hi"][hi_idx]), dur=float(v_dur),
                      atk=0.38, rel=1.15, amp=v_amp, timbre=0.40 if is_act3 else 0.32, morph=0.50, harm=0.22,
                      chopHz=chop_hz, pan=0.14, wetSend=1.45)
            add_synth(t0 + 0.04, "miPlaitsVox", 10, out=4, wetBus=10, midi=float(ch["hi"][lo_idx]), dur=float(v_dur),
                      atk=0.44, rel=1.15, amp=v_amp * 0.72, timbre=0.30, morph=0.42, harm=0.18,
                      chopHz=0.0, pan=-0.14, wetSend=1.15)

        # --- MUTABLE INSTRUMENTS MiRipples ANALOG SH-101 BASSLINE (Phone-Speaker 80-180Hz Punch!) ---
        if is_act1 or is_act3 or is_bi or role == "intro_build":
            rm, om, fm = ch["bass"], ch["bass"] + 12, ch["bass"] + 7
            bpat = []
            if role == "intro_build":
                bpat = [(12, rm, 3, 0.55, False), (16, rm, 3, 0.68, False), (20, om, 2, 0.76, True), (24, rm, 3, 0.86, True)] if is74 \
                  else [(4, rm, 2, 0.48, False), (8, rm, 2, 0.62, False), (10, om, 2, 0.74, True), (12, rm, 2, 0.82, False), (14, om, 1.8, 0.90, True)]
            elif is_bi:
                for st in range(0, sl["steps"], 2):
                    u = st / max(1, sl["steps"] - 2)
                    bpat.append((st, om if st % 6 == 4 else rm, 1.6, 0.42 + 0.56 * u, st >= sl["steps"] - 6))
            elif spec["bassStyle"] == "driving8":
                for st in range(0, sl["steps"], 2):
                    m_pick = om if (st == 14 and sl.get("actIdx", 0) % 2 == 1) else rm
                    bpat.append((st, m_pick, 1.85, 0.96 if st % 4 == 0 else 0.78, st in (0, 6, 10)))
            elif is74:
                bpat = [(0, rm, 2.5, 0.98, True), (3, rm, 2.2, 0.78, False), (6, om, 1.8, 0.84, True),
                        (8, rm, 2.0, 0.74, False), (10, rm, 2.5, 0.94, True), (14, fm, 1.8, 0.78, False),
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
                cf_b = (0.14 + 0.18 * u * u) if is_bi else (0.25 if is_act3 else 0.20)
                cf_e = (0.18 + 0.34 * u) if is_bi else (0.38 if acc else 0.22)
                add_synth(tb, "sh101Bass", 10, out=20, midi=float(m), dur=float(min(dst * sl["stepSec"], t0 + dur - tb)),
                          amp=spec["bassAmp"] * v * (1.06 if is_act3 else 0.95),
                          cfBase=cf_b, cfEnv=cf_e, reson=0.38 if acc else 0.24, drive=1.55 if is_act3 else 1.35)
        elif is_bf or is_outro:
            add_synth(t0, "sh101Bass", 10, out=20, midi=float(ch["bass"]), dur=0.95,
                      amp=spec["bassAmp"] * (0.56 if is_outro else 0.44), cfBase=0.14, cfEnv=0.10, reson=0.16, drive=1.15)

        # --- REAL LIVE-DRUMMER ACOUSTIC BREAKBEAT SLICER + 909 KICK + REAL ROOM CLAPS! ---
        if role == "intro_build":
            b_key = spec["breakAct1"]
            b_info = SMETA[b_key]
            b_buf = brk_buf_map[b_key]
            rate = bpm / b_info["bpm"]
            st_from = 20 if is74 else 10
            for st in range(st_from, sl["steps"]):
                ts = t0 + st * step
                u = (st - st_from) / max(1, sl["steps"] - 1 - st_from)
                sl_idx = (st % 16) if b_info["bars"] == 1 else (st % 48)
                s_frac = sl_idx / (16.0 * b_info["bars"])
                add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                          rate=rate * (1.0 + 0.06 * u), dur=step * 1.05, amp=spec["breakAmp"] * (0.35 + 0.65 * u),
                          hpHz=140.0, lpHz=700.0 + 5200.0 * u * u, res=0.32, revSend=0.24)
            continue

        if is_bi:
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
                    s_frac = (4.0 / (16.0 * b_info["bars"]))
                    p_up = rate * (2.0 ** ((u - 0.72) * 10.0 / 12.0))
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                              rate=p_up, dur=step * 0.92, amp=spec["breakAmp"] * (0.65 + 0.45 * u),
                              hpHz=120.0, lpHz=1400.0 + 6800.0 * u, res=0.38, revSend=0.32)
                else:
                    sl_idx = st % 16
                    s_frac = sl_idx / (16.0 * b_info["bars"])
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                              rate=rate, dur=step * 1.06, amp=spec["breakAmp"] * (0.48 + 0.50 * u),
                              hpHz=110.0, lpHz=360.0 * (18.0 ** (u * u)), res=0.42, revSend=0.22)
            continue

        if not (is_act1 or is_act3):
            continue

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
        else:
            bar_off = (p_idx % b_info["bars"]) * 16
            base_map = [bar_off + i for i in range(16)]
            if is_act3 and (p_idx % 2 == 1) and not is_nodes:
                base_map[10:16] = [bar_off + 10, bar_off + 11, bar_off + 4, bar_off + 12, bar_off + 4, bar_off + 15]
            elif is_act1 and (p_idx == 3):
                base_map[12:16] = [bar_off + 12, bar_off + 13, bar_off + 4, bar_off + 15]

        st = 0
        while st < n_steps:
            ts = t0 + st * step
            if ts >= t0 + dur - 0.01:
                break
            if is_end_act1 and st >= (n_steps - 4):
                if st == n_steps - 4:
                    s_frac = 4.0 / (16.0 * b_info["bars"])
                    add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
                              rate=rate, dur=step * 2.2, amp=spec["breakAmp"] * 1.05, hpHz=110.0, lpHz=9500.0, revSend=0.45)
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
            s_frac = sl_idx / (16.0 * b_info["bars"])
            add_synth(ts, "breakSlice", 10, out=30, drumWet=32, buf=b_buf, startFrac=s_frac,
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
                          amp=0.36, hpHz=380.0, lpHz=8200.0, revSend=0.28)

    # 4 Ritual Node MiElements struck obsidian crystal sparks (exact trailer frames 28.367..29.417s!)
    node_ch = chart[-2]
    node_hi = node_ch["hi"] or node_ch["voicing"]
    for idx, tn in enumerate(T_RITUAL_NODES):
        m = node_hi[min(len(node_hi) - 1, int((idx / 3.0) * (len(node_hi) - 1)))]
        add_synth(tn, "miElementsStrike", 10, out=4, wetBus=10, midi=float(m), dur=0.75,
                  amp=0.34, geom=0.36, bright=0.66, damp=0.66, mallet=0.55, strikeTimb=0.65,
                  pan=-0.36 + 0.24 * idx, wetSend=1.25)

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
    # Cleanly free groups before end of score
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
    # Guard any NaN/Inf from extreme physical-model transients
    y = np.nan_to_num(y, nan=0.0, posinf=0.0, neginf=0.0)
    n_target = int(round(TARGET_DURATION * sr))
    if len(y) > n_target:
        y = y[:n_target]
    elif len(y) < n_target:
        y = np.pad(y, ((0, n_target - len(y)), (0, 0)))

    if eq_style == "ephemeral":
        sos = np.vstack([
            biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
            biquad_sos("peaking", 290.0, 0.85, -2.0, sr),
            biquad_sos("peaking", 1100.0, 0.75, 1.4, sr),
            biquad_sos("peaking", 2600.0, 0.75, 1.6, sr),
            biquad_sos("highshelf", 6800.0, 0.70, 0.6, sr),
        ])
    else:
        sos = np.vstack([
            biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
            biquad_sos("peaking", 270.0, 0.85, -2.0, sr),
            biquad_sos("peaking", 2600.0, 0.75, 1.2, sr),
            biquad_sos("highshelf", 7200.0, 0.70, 1.6, sr),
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
    # Verify complete 36.57s float stereo WAV (>= 12.8 MB) even if Windows plugin teardown throws post-write exit code!
    wav_sz = os.path.getsize(raw_wav) if os.path.exists(raw_wav) else 0
    if wav_sz < 12_500_000:
        return (vid, False, f"scsynth rc={r2.returncode} wav={wav_sz}\n{r2.stdout[-500:]}\n{r2.stderr[-500:]}")

    master_wav(raw_wav, fin_wav, fin_mp3, eq_style=spec["eqStyle"])
    return (vid, True, f"{spec['title']} -> {fin_mp3} (raw={wav_sz:,}B, mp3={os.path.getsize(fin_mp3):,}B, sc_rc={r2.returncode})")

def main():
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["q1", "q2", "q3", "q4"]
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
