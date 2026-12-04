#!/usr/bin/env python3
"""
Rihwan House — Re-Orchestrated Javanese Gamelan Gendhing x Breakcore/Jungle (U1..U4)

Takes ACTUAL Javanese Karawitan compositions (exact measured Slendro & Pelog microtonal
laras frequencies from Casa da Musica, authentic Buka -> end-weighted gatra/seleh ->
Mipil/Imbal & Sekaran -> Wayang Patetan -> Srepegan/Sampakan -> Suwuk final Gong) and
RE-ORCHESTRATES them for completely different instrument worlds with adapted melodies,
authentic Javanese kempyung/gembyang harmonies, wider octaves, and tailored layering:

  U1: Shoegaze Math-Rock Srepegan (Pelog Nem,      166.0 BPM)
      Real studio electric guitars (clean math-rock tapping imbal + overdriven/distorted
      power-kempyung balungan + FFT Paulstretch shoegaze guitar walls) x Breakcore AMEN!
  U2: Debussy Piano & Chamber Strings Ladrang (Pelog Barang 7, 154.5 BPM)
      Hammered Piano & Sympathetic Harp (MiRings) + Bowed Cello/Strings + Real Angel Choir
      re-imagining royal court Ladrang Pelog 7 x Dark 90s Atmospheric Jungle!
  U3: Cyber-Modular Acid Gangsaran (Slendro Sanga, 168.0 BPM)
      Microtonal Slendro TB-303 / SH-101 Acid (MiRipples) + DX7 FM Glass Bells (MiPlaits)
      + CS-80 Analog Swarm Pads + MiClouds FFT blur x Blistering 168 BPM Breakcore!
  U4: Akira Cathedral Choir & Pipe Organ Srepegan (Low Pelog E, 162.0 BPM)
      Down-tuned (-5st -> E) Sacred Choir (real AngelPad + MiPlaits formant choir) +
      Cathedral Pipe Organ (additive harmonics + 32' sub pedal) + Celesta x Dark Jungle!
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

LARAS_RATE_A = 0.976   # tumbuk nem '6' -> exact A (220/440 Hz)
LARAS_RATE_E = 0.7312  # tumbuk nem '6' -> exact E (164.8/329.6 Hz, dark 5th of A minor)

# Calibrated reference pitches of real recorded non-gamelan samples
GTR_BASE_MIDI = 48.01     # C3 stereo studio electric guitars (clean / ovrd / dist + clouds)
ANGEL_BASE_MIDI = 58.91   # Real stereo vocal choir pad

def raw_slenthem_hz(laras, deg):
    d = str(deg)
    if laras == "SL":
        return GFULL.get(f"GSSL{d}.wav", GFULL["GSSL6.wav"])["hz"]
    return GFULL.get(f"GSPL{d}.wav", GFULL["GSPL6.wav"])["hz"]

def laras_hz(laras, deg, lrate, oct_shift=0):
    """Exact microtonal Javanese frequency in Hz for any cipher degree & octave shift."""
    return raw_slenthem_hz(laras, deg) * lrate * (2.0 ** oct_shift)

def laras_midi(laras, deg, lrate, oct_shift=0):
    """Fractional microtonal MIDI note preserving 100% genuine Javanese Slendro/Pelog tuning!"""
    hz = laras_hz(laras, deg, lrate, oct_shift)
    return 69.0 + 12.0 * math.log2(max(hz, 20.0) / 440.0)

def laras_sub_hz(laras, deg, lrate):
    hz = raw_slenthem_hz(laras, deg) * lrate * 0.5
    while hz > 86.0:
        hz *= 0.5
    while hz < 40.0:
        hz *= 2.0
    return hz

def neighbor_deg(scale_order, deg, offset):
    d = str(deg)
    idx = scale_order.index(d) if d in scale_order else len(scale_order) - 1
    return scale_order[(idx + offset) % len(scale_order)]

def kempyung_deg(scale_order, deg):
    """Authentic Javanese kempyung harmony (~open 5th, 3 scale steps away inside the pathet!)."""
    return neighbor_deg(scale_order, deg, 3 if len(scale_order) >= 5 else 2)

# ---------------------------------------------------------------- SUPERCOLLIDER MULTI-WORLD RE-ORCHESTRATION SYNTHDEFS
SC_SYNTHDEFS = r'''
// ==================== WORLD U1: REAL ELECTRIC GUITARS (MATH-ROCK TAPPING + SHOEGAZE POWER RIFF + CLOUDS) ====================
SynthDef(\gtrPluck, { |out=4, wetBus=10, buf=10, baseMidi=48.01, midi=60.0, dur=0.55, rel=0.22,
    amp=0.45, pan=0.0, hpHz=140, lpHz=7200, wetSend=0.85, drive=1.15|
    var rate, sig, env;
    rate = (midi - baseMidi).midiratio * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, loop: 0);
    env = EnvGen.kr(Env.linen(0.003, (dur - 0.005).max(0.03), rel, 1.0, \sine), doneAction: 2);
    sig = (sig * drive).tanh;
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.84);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

SynthDef(\gtrCloudBed, { |out=4, wetBus=10, buf=11, baseMidi=48.01, midi=57.0, dur=2.2, atk=0.28, rel=0.85,
    amp=0.28, pan=0.0, hpHz=210, lpHz=4200, wetSend=0.95, startFrac=0.08|
    var rate, vib, sig, env;
    vib = 1.0 + (SinOsc.kr(0.46, Rand(0, 6.28)) * 0.0032);
    rate = (midi - baseMidi).midiratio * vib * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, startPos: startFrac * BufFrames.kr(buf), loop: 1);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.08), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar((sig * 1.25).tanh, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.56);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// ==================== WORLD U2: DEBUSSY HAMMERED PIANO, SYMPATHETIC HARP & CHAMBER STRINGS ====================
// Hammered Grand Piano / Sparkling Harp via Mutable Instruments MiRings (Model 0 Modal / Model 1 Sympathetic Strings!)
SynthDef(\ringsAcoustic, { |out=4, wetBus=10, midi=60.0, dur=1.2, amp=0.42, model=1,
    struct=0.26, bright=0.58, damp=0.70, pos=0.24, pan=0.0, hpHz=120, lpHz=8200, wetSend=0.85|
    var trig, exc, sig, env;
    trig = Impulse.kr(0.01);
    // Warm felt hammer / harp finger excitation
    exc = EnvGen.ar(Env.perc(0.001, 0.018)) * (LPF.ar(WhiteNoise.ar(0.65), 3200) + SinOsc.ar(midi.midicps * 2.0, 0, 0.25));
    sig = MiRings.ar(exc, trig: trig, pit: midi, struct: struct, bright: bright, damp: damp,
                     pos: pos, model: model, poly: 2, intern_exciter: 1);
    env = EnvGen.kr(Env.linen(0.002, dur, 0.45, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.82);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// Lush Bowed Chamber Strings (Cello / Viola / Violin section via warm detuned MiPlaits String Swarm + MiRipples!)
SynthDef(\chamberString, { |out=4, wetBus=10, midiStart=57.0, midiEnd=57.0, slideSec=0.12, dur=1.8,
    atk=0.22, rel=0.70, amp=0.36, cf=0.46, pan=0.0, hpHz=110, lpHz=4600, wetSend=1.05|
    var pit, raw1, raw2, mix, fL, fR, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [slideSec.max(0.01)], \sine)) + (SinOsc.kr(4.9, Rand(0, 6.28)) * 0.08);
    raw1 = MiPlaits.ar(pit - 0.06, engine: 8, harm: 0.42, timbre: 0.48, morph: 0.45);
    raw2 = MiPlaits.ar(pit + 0.07, engine: 8, harm: 0.46, timbre: 0.44, morph: 0.50);
    mix = [(raw1[0] * 0.65) + (raw2[1] * 0.35), (raw2[0] * 0.65) + (raw1[1] * 0.35)];
    fL = MiRipples.ar(mix[0], cf: cf, reson: 0.20, drive: 1.10);
    fR = MiRipples.ar(mix[1], cf: (cf * 1.03).clip(0.06, 0.90), reson: 0.20, drive: 1.10);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.08), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([fL, fR], lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.66);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// ==================== WORLD U3: CYBER-MODULAR ACID & DX7 FM EURORACK ====================
// Microtonal Slendro TB-303 / SH-101 Acid Squelch (MiRipples resonant ladder filter + glide!)
SynthDef(\acid303, { |out=4, wetBus=10, midiStart=45.0, midiEnd=45.0, glide=0.045, dur=0.22,
    amp=0.40, cfBase=0.22, cfPeak=0.66, reson=0.62, drive=1.85, pan=0.0, wetSend=0.68|
    var pit, freq, osc, fEnv, filt, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [glide.max(0.005)], \sine));
    freq = pit.midicps;
    osc = (Saw.ar(freq) * 0.68) + (Pulse.ar(freq, 0.38) * 0.38);
    fEnv = EnvGen.kr(Env.perc(0.004, (dur * 0.72).clip(0.04, 0.20), 1.0, -4.0));
    filt = MiRipples.ar(osc, cf: (cfBase + (cfPeak * fEnv)).clip(0.06, 0.92), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.003, (dur - 0.008).max(0.02), 0.05, 1.0, -3), doneAction: 2);
    sig = HPF.ar(LPF.ar((filt * 1.20).tanh, 7200), 150) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * 0.80);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// Razor-Sharp Aphex / DX7 2-Op FM Glass Bell & Analog Lead (MiPlaits engine 2 FM / engine 0 VA)
SynthDef(\plaitsVoice, { |out=4, wetBus=10, midi=69.0, dur=0.35, atk=0.003, rel=0.28, amp=0.36,
    engine=2, harm=0.38, timbre=0.52, morph=0.36, pan=0.0, hpHz=180, lpHz=9200, wetSend=0.78|
    var raw, env, sig;
    raw = MiPlaits.ar(midi + (SinOsc.kr(4.2, Rand(0, 6.28)) * 0.04),
                      engine: engine, harm: harm, timbre: timbre, morph: morph);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.02), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(raw, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.78);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// ==================== WORLD U4: AKIRA CATHEDRAL CHOIR & PIPE ORGAN ====================
// Real Recorded Sacred Choir Pad (angelpad.wav pitch-shifted cleanly into exact Javanese Pelog!)
SynthDef(\angelChoir, { |out=4, wetBus=10, buf=12, baseMidi=58.91, midi=57.0, dur=2.0, atk=0.26, rel=0.85,
    amp=0.40, pan=0.0, hpHz=210, lpHz=4600, wetSend=1.15, startFrac=0.05|
    var rate, vib, sig, env;
    vib = 1.0 + (SinOsc.kr(0.48, Rand(0, 6.28)) * 0.0028);
    rate = (midi - baseMidi).midiratio * vib * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, startPos: startFrac * BufFrames.kr(buf), loop: 1);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.08), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.62);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// Cathedral Pipe Organ (Additive Harmonic Stops via MiPlaits engine 4 + Warm 16'/8'/4' Pipe Detune!)
SynthDef(\pipeOrgan, { |out=4, wetBus=10, midi=52.0, dur=0.55, atk=0.012, rel=0.26, amp=0.38,
    harm=0.56, timbre=0.54, morph=0.48, pan=0.0, hpHz=95, lpHz=5800, wetSend=1.05|
    var p1, p2, env, sig;
    p1 = MiPlaits.ar(midi, engine: 4, harm: harm, timbre: timbre, morph: morph);
    p2 = MiPlaits.ar(midi + 12.04, engine: 4, harm: 0.35, timbre: 0.42, morph: 0.40) * 0.34;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.03), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(p1 + p2, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.78);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// Chanting Akira-Style Staccato Formant Choir (MiPlaits engine 3 Grain Formant!)
SynthDef(\chantVox, { |out=4, wetBus=10, midi=64.0, dur=0.40, atk=0.015, rel=0.24, amp=0.34,
    timbre=0.46, morph=0.42, harm=0.30, pan=0.0, wetSend=1.12|
    var raw, env, sig;
    raw = MiPlaits.ar(midi + (SinOsc.kr(5.2, Rand(0, 6.28)) * 0.08),
                      engine: 3, harm: harm, timbre: timbre, morph: morph);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.03), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(raw, 3400), 260);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.64);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// ==================== SHARED CEREMONIAL ANCHORS, BASS & BREAKCORE/JUNGLE ENGINE ====================
SynthDef(\gongAnchor, { |out=4, wetBus=10, buf=20, rate=0.976, dur=4.4, rel=1.7, amp=0.58,
    pan=0.0, hpHz=38, lpHz=3400, wetSend=1.05|
    var sig, env;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), loop: 0);
    env = EnvGen.kr(Env.linen(0.005, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.78);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

SynthDef(\kendangHit, { |out=30, drumWet=32, buf=30, rate=1.0, amp=0.56, hpHz=60, lpHz=7200, pan=0.0, revSend=0.34|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

SynthDef(\jungleReese, { |out=20, freqStart=55.0, freqEnd=55.0, glide=0.055, dur=0.55, amp=0.42,
    reese=0.55, cfBase=0.15, cfPeak=0.38, reson=0.32, drive=1.80|
    var freq, sub, saw1, saw2, saw3, raw, fEnv, filt, sat, env, sig;
    freq = EnvGen.kr(Env([freqStart, freqEnd], [glide.max(0.008)], \exp));
    sub = SinOsc.ar(freq) + (SinOsc.ar(freq * 2.0) * 0.20);
    saw1 = Saw.ar(freq * 0.992);
    saw2 = Saw.ar(freq * 1.008);
    saw3 = Pulse.ar(freq * 0.5, 0.42) * 0.32;
    raw = (sub * 0.70) + (((saw1 + saw2) * 0.45 + saw3) * reese);
    fEnv = EnvGen.kr(Env.perc(0.008, (dur * 0.62).clip(0.06, 0.30), 1.0, -3.2));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfPeak * fEnv)).clip(0.05, 0.82), reson: reson, drive: drive);
    sat = (filt * 1.22).tanh;
    env = EnvGen.kr(Env.linen(0.005, (dur - 0.015).max(0.04), 0.07, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar(sat, 110, 0.85, 2.2), 30) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

SynthDef(\breakChop, { |out=30, drumWet=32, wetBus=10, buf=0, startFrac=0.0, rateStart=1.0, rateEnd=1.0,
    dur=0.10, amp=0.72, hpHz=110, lpHz=12500, grit=1.28, pan=0.0, revSend=0.28, dubSend=0.0, reverse=0|
    var frames, startPos, rEnv, playRate, sig, env;
    frames = BufFrames.kr(buf);
    startPos = (startFrac * frames).clip(0, frames - 64);
    rEnv = XLine.kr(rateStart.max(0.15), rateEnd.max(0.15), dur.max(0.015));
    playRate = rEnv * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(1, buf, playRate, startPos: startPos, loop: 1);
    env = EnvGen.kr(Env.linen(0.0015, (dur - 0.004).max(0.008), 0.006, 1.0, \lin), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = ((sig * grit).tanh * 0.85) + (sig * 0.25);
    sig = BPeakEQ.ar(sig, 920, 1.1, -1.8);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
    Out.ar(wetBus, sig * dubSend);
}).asBytes;

SynthDef(\realOneShot, { |out=30, drumWet=32, buf=16, rate=1.0, amp=0.42, hpHz=32, lpHz=7200, pan=0.0, revSend=0.14|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

SynthDef(\warpBreakSwell, { |out=30, wetBus=10, buf=0, dur=1.2, amp=0.34, pitchStart=0.72, pitchEnd=1.52|
    var ptr, pit, sig, env, cf;
    ptr = Line.kr(0.88, 0.12, dur);
    pit = XLine.kr(pitchStart, pitchEnd, dur);
    sig = Warp1.ar(1, buf, ptr, pit, windowSize: 0.09, envbufnum: -1, overlaps: 6, windowRandRatio: 0.26);
    cf = XLine.kr(380, 5400, dur);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.94, dur * 0.06], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, cf), 240) * env * amp;
    Out.ar(out, Pan2.ar(sig, 0.0) * 0.45);
    Out.ar(wetBus, Pan2.ar(sig, 0.0) * 0.92);
}).asBytes;

// ==================== MASTER SIDECHAIN-DUCKED CAVERN RACK ====================
SynthDef(\reorchRack, { |musicBus=4, wetBus=10, bassBus=20, drumBus=30, drumWet=32,
    cloudsMode=0, cloudsPit=0.0, cloudsSize=0.74, cloudsDens=0.46, cloudsTex=0.58, cloudsMix=0.38,
    jpTime=3.6, jpDamp=0.36, jpMix=0.58, ghMix=0.26, ghTime=0.26, ghFb=0.48,
    duckDryDepth=0.24, duckWetDepth=0.52, duckBassDepth=0.54, width=0.92,
    tDrop1=4.467, tBastion=13.667, tInhale=15.5, tDrop2=17.367, tVictory=29.817|
    var dryMusic, wetIn, bassIn, drumIn, drumRevIn;
    var drumTrig, drumEnv, duckDry, duckWet, duckB;
    var cPos, clouds, jpv, ghole, drumRoom, drums, musicTot, bassTot;
    var macroEnv, mix, mid, side, outSig;

    dryMusic  = In.ar(musicBus, 2);
    wetIn     = In.ar(wetBus, 2);
    bassIn    = In.ar(bassBus, 2);
    drumIn    = In.ar(drumBus, 2);
    drumRevIn = In.ar(drumWet, 2);

    drumTrig = LPF.ar((drumIn[0] + drumIn[1]) * 0.5, 400);
    drumEnv  = Amplitude.ar(drumTrig, 0.002, 0.075).clip(0, 1.3);
    duckDry  = (1.0 - (drumEnv * duckDryDepth * 1.5)).clip(0.66, 1.0);
    duckWet  = (1.0 - (drumEnv * duckWetDepth * 2.1)).clip(0.34, 1.0);
    duckB    = (1.0 - (drumEnv * duckBassDepth * 2.2)).clip(0.36, 1.0);

    cPos = 0.22 + (0.48 * SinOsc.kr(0.14).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: cloudsSize, dens: cloudsDens,
                         tex: cloudsTex, drywet: 1.0, in_gain: 1.10, spread: 0.72, rvb: 0.58,
                         fb: 0.28, freeze: 0, mode: cloudsMode, lofi: 0);
    clouds = HPF.ar(LPF.ar(clouds, 4800), 240);

    jpv = JPverb.ar((wetIn * 0.82) + (clouds * 0.32), t60: jpTime, damp: jpDamp, size: 1.85,
                    earlyDiff: 0.80, modDepth: 0.20, modFreq: 1.2, low: 0.50, mid: 1.0, high: 0.48,
                    lowcut: 240, highcut: 4600);

    ghole = Greyhole.ar(wetIn * 0.58, delayTime: ghTime, damp: 0.46, size: 1.40, diff: 0.74,
                        feedback: ghFb, modDepth: 0.16, modFreq: 1.0);
    ghole = HPF.ar(LPF.ar(ghole, 4200), 260);

    drumRoom = JPverb.ar(drumRevIn, t60: 1.25, damp: 0.38, size: 1.05, low: 0.20, mid: 0.92, high: 0.60, lowcut: 340, highcut: 5800);
    drums = (drumIn * 0.92) + ((drumIn * 1.36).tanh * 0.14) + (drumRoom * 0.34);

    musicTot = (dryMusic * duckDry) + (((clouds * cloudsMix) + (jpv * jpMix) + (ghole * ghMix)) * duckWet);
    bassTot  = bassIn * duckB;

    macroEnv = EnvGen.kr(Env(
        [0.86, 0.96, 0.98, 0.98, 0.56, 0.56, 1.08, 1.16, 1.16, 0.98, 0.98, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.14, (tInhale - tBastion - 0.14).max(0.1),
         (tDrop2 - tInhale).max(0.1), 0.04, (tVictory - tDrop2 - 0.04).max(0.1), 0.06,
         (31.2 - tVictory - 0.06).max(0.1), 2.7, 4.0],
        [\lin, \lin, \lin, \lin, \lin, \exp, \lin, \lin, \lin, \lin, \sine, \lin]
    ));

    mix = (musicTot + bassTot + drums) * macroEnv;
    mid = (mix[0] + mix[1]) * 0.5;
    side = (mix[0] - mix[1]) * 0.5 * width;
    outSig = [mid + side, mid - side];
    Out.ar(0, Limiter.ar(LeakDC.ar(outSig * 0.74), 0.94, 0.008));
}).asBytes;
'''

# ---------------------------------------------------------------- FOUR RE-ORCHESTRATED GENDHING SPECS (U1..U4)
def get_spec(vid):
    if vid == "u1":
        # U1: SHOEGAZE MATH-ROCK SREPEGAN — Real Electric Guitars x Pelog Nem x Breakcore AMEN (166 BPM)
        return {
            "id": "u1", "world": "guitars",
            "title": "U1 — Shoegaze Math-Rock Srepegan (Electric Guitars × Breakcore)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 166.0, "style": "breakcore",
            "scale_order": ["1", "2", "3", "5", "6"],
            # Adapted guitar-friendly Buka: dramatic sweeping Pelog Nem phrase with math-rock leaps
            "buka": [(0,"6"),(1,"5"),(2,"3"),(3,"5"),(4,"6"),(5,"5"),(6,"3"),(7,"2"),(8,"1"),(9,"2"),(10,"3"),(11,"5")],
            # Adapted wider-arc Srepegan Balungan with memorable tension-release into 5, 6, 3, 6!
            "balungan_act1": [
                "6","5","3","5",  "6","5","2","6",
                "1","2","3","5",  "3","2","1","6",
            ],
            "patetan": ["6","5","3","2","1","3","5","6"],
            "balungan_act3": [
                "6","5","6","5",  "3","2","3","6",
                "1","3","5","3",  "2","1","2","6",
                "6","5","3","5",  "2","3","5","6",
                "5","3","2","1",  "2","3","5","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "amen", "breakAlt": "rawcln", "breakFill": "amen",
            "chopAmp": 0.74, "kick909Amp": 0.46, "subAmp": 0.50, "subReese": 0.64, "kendangAmp": 0.42,
            "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.34,
            "jpTime": 3.8, "jpDamp": 0.36, "jpMix": 0.58, "ghMix": 0.26, "ghFb": 0.48, "width": 0.90,
        }

    if vid == "u2":
        # U2: DEBUSSY PIANO & CHAMBER STRINGS LADRANG — Hammered Piano + Harp + Bowed Strings x Pelog 7 x 90s Jungle (154.5 BPM)
        return {
            "id": "u2", "world": "chamber",
            "title": "U2 — Debussy Piano & Strings Ladrang (Pelog 7 × 90s Jungle)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 154.5, "style": "jungle90s",
            "scale_order": ["2", "3", "5", "6", "7"],
            # Sparkling impressionist harp/piano Buka in Pelog Barang ('7' barang!)
            "buka": [(0,"7"),(1,"6"),(2,"5"),(3,"3"),(4,"2"),(5,"3"),(6,"5"),(7,"6"),(8,"7"),(9,"6"),(10,"5"),(11,"7")],
            # Singing Debussy-style lyrical Pelog Barang Ladrang
            "balungan_act1": [
                "7","6","5","6",  "7","5","3","2",
                "3","5","6","7",  "5","3","2","6",
            ],
            "patetan": ["7","6","5","3","2","5","7","6"],
            "balungan_act3": [
                "7","6","7","6",  "5","3","2","3",
                "5","6","7","5",  "6","5","3","6",
                "2","3","5","6",  "7","6","5","3",
                "7","6","5","3",  "5","6","7","6",
            ],
            "suwuk_nodes": ["7","6","5","3"], "final_seleh": "6",
            "breakMain": "rawcln", "breakAlt": "sdstck", "breakFill": "amen",
            "chopAmp": 0.70, "kick909Amp": 0.40, "subAmp": 0.44, "subReese": 0.36, "kendangAmp": 0.36,
            "cloudsMode": 0, "cloudsPit": 12.0, "cloudsMix": 0.32,
            "jpTime": 3.8, "jpDamp": 0.36, "jpMix": 0.56, "ghMix": 0.26, "ghFb": 0.46, "width": 0.76,
        }

    if vid == "u3":
        # U3: CYBER-MODULAR ACID GANGSARAN — Microtonal Slendro TB-303 Acid + DX7 FM + Swarm x 168 BPM Breakcore!
        return {
            "id": "u3", "world": "modular",
            "title": "U3 — Cyber-Modular Acid Gangsaran (Sléndro 303/FM × Breakcore)",
            "laras": "SL", "laras_rate": LARAS_RATE_A, "bpm": 168.0, "style": "drillcore",
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"6"),(2,"5"),(3,"6"),(4,"3"),(5,"5"),(6,"2"),(7,"3"),(8,"5"),(9,"6"),(10,"3"),(11,"2")],
            # Hypnotic acid Gangsaran pulsing around 6-5-2-3-6!
            "balungan_act1": [
                "6","5","6","5",  "6","3","5","2",
                "5","3","2","1",  "2","3","5","6",
            ],
            "patetan": ["6","5","3","2","1","2","5","6"],
            "balungan_act3": [
                "6","5","3","5",  "2","1","2","5",
                "6","5","3","2",  "1","2","3","6",
                "5","6","5","3",  "2","3","5","3",
                "6","5","2","1",  "2","3","5","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "amen", "breakAlt": "plead", "breakFill": "rawcln",
            "chopAmp": 0.66, "kick909Amp": 0.42, "subAmp": 0.44, "subReese": 0.72, "kendangAmp": 0.32,
            "cloudsMode": 3, "cloudsPit": 0.0, "cloudsMix": 0.46,
            "jpTime": 3.5, "jpDamp": 0.36, "jpMix": 0.56, "ghMix": 0.30, "ghFb": 0.50, "width": 0.90,
        }

    if vid == "u4":
        # U4: AKIRA CATHEDRAL CHOIR & PIPE ORGAN SREPEGAN — Down-Tuned Pelog E x Sacred Choir & Organ x Dark Jungle (162 BPM)
        return {
            "id": "u4", "world": "cathedral",
            "title": "U4 — Akira Choir & Pipe Organ Srepegan (Low Pélog × Dark Jungle)",
            "laras": "PL", "laras_rate": LARAS_RATE_E, "bpm": 162.0, "style": "techjungle",
            "scale_order": ["1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"5"),(2,"6"),(3,"3"),(4,"5"),(5,"3"),(6,"2"),(7,"1"),(8,"2"),(9,"3"),(10,"5"),(11,"6")],
            # Monumental dark chanting Srepegan Pelog Nem tuned down to E!
            "balungan_act1": [
                "6","5","6","5",  "3","2","1","6",
                "2","3","5","3",  "5","3","2","6",
            ],
            "patetan": ["6","5","3","2","1","3","5","6"],
            "balungan_act3": [
                "6","5","3","5",  "6","5","3","6",
                "5","3","2","1",  "2","3","5","6",
                "3","2","3","5",  "6","5","3","2",
                "1","2","3","5",  "3","2","1","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "sdstck", "breakAlt": "amen", "breakFill": "amen",
            "chopAmp": 0.74, "kick909Amp": 0.44, "subAmp": 0.46, "subReese": 0.60, "kendangAmp": 0.62,
            "cloudsMode": 0, "cloudsPit": -12.0, "cloudsMix": 0.38,
            "jpTime": 4.2, "jpDamp": 0.32, "jpMix": 0.62, "ghMix": 0.24, "ghFb": 0.46, "width": 0.68,
        }
    raise ValueError(vid)

# ---------------------------------------------------------------- MULTI-WORLD GENDHING SCORE BUILDER
def build_sc_script(spec, osc_path):
    laras = spec["laras"]
    lrate = spec["laras_rate"]
    world = spec["world"]
    bpm = spec["bpm"]
    beat = 60.0 / bpm
    sub16 = beat / 4.0
    sub32 = beat / 8.0
    scale_ord = spec["scale_order"]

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

    # Live breaks + 909 + room clap
    for bkey in ("amen", "rawcln", "sdstck", "bllstmp", "plead"):
        alloc_buf(f"brk:{bkey}", SMETA[bkey]["file"])
    alloc_buf("kick909", SMETA["kick909"])
    alloc_buf("clap1", SMETA["clap1"])

    # Real recorded studio guitars + clouds + real AngelPad choir!
    for skey in ("gtr_clean", "gtr_ovrd", "gtr_dist", "gtr_cloud_clean", "gtr_cloud_ovrd", "gtr_cloud_dist", "angelpad"):
        alloc_buf(skey, SMETA[skey])

    # Real Gong Ageng / Suwukan & Kendang anchors
    for gkey in ("GAf", "GAp", "GSf"):
        alloc_buf(f"gong:{gkey}", GFULL[f"{gkey}.wav"]["file"])
    for kname in ("DHA", "DHUNG", "DLANG", "TAK", "THUNG", "KETIPUNG_TAK"):
        alloc_buf(f"ken:{kname}", GFULL[f"{kname}.wav"]["file"])

    events = []
    def add_synth(t, sdef, group=10, **kwargs):
        if t < 0.008 or t > TARGET_DURATION - 0.15:
            return
        args = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def lm(deg, oct_shift=0):
        return laras_midi(laras, deg, lrate, oct_shift)

    def play_ken(t, kname, amp=0.55, pan=0.0, rev=0.34):
        if spec["kendangAmp"] <= 0.01:
            return
        add_synth(t, "kendangHit", 10, out=30, drumWet=32, buf=buf_map[f"ken:{kname}"],
                  rate=1.0, amp=amp * spec["kendangAmp"], hpHz=60.0, lpHz=7200.0, pan=pan, revSend=rev)

    def play_gong(t, gkey="GAf", amp=0.55, dur=4.2, rel=1.6, wet=1.05):
        add_synth(t, "gongAnchor", 10, out=4, wetBus=10, buf=buf_map[f"gong:{gkey}"],
                  rate=lrate, dur=dur, rel=rel, amp=amp, pan=0.0, hpHz=38.0, lpHz=3200.0, wetSend=wet)

    def fire_chop(t, bkey, sl_idx, dur, amp, r0=1.0, r1=None, pan=0.0, rev=0.28, dub=0.0, reverse=0, grit=1.28, hp=110.0, lp=12500.0):
        bi = SMETA[bkey]
        base_r = bpm / bi["bpm"]
        rr0 = base_r * r0
        rr1 = base_r * (r0 if r1 is None else r1)
        add_synth(t, "breakChop", 10, out=30, drumWet=32, wetBus=10, buf=buf_map[f"brk:{bkey}"],
                  startFrac=(sl_idx % (16 * bi["bars"])) / (16.0 * bi["bars"]),
                  rateStart=rr0, rateEnd=rr1, dur=dur, amp=amp, hpHz=hp, lpHz=lp,
                  grit=grit, pan=pan, revSend=rev, dubSend=dub, reverse=reverse)

    # ================================================================
    # WORLD-SPECIFIC INSTRUMENT DISPATCHERS (Same Gendhing DNA, 4 Wildly Distinct Worlds!)
    # ================================================================
    def play_balungan_voice(t, deg, dur_b, gatra_w, is_seleh, is_act3):
        kdeg = kempyung_deg(scale_ord, deg)
        boost = 1.10 if is_act3 else 1.00
        if world == "guitars":
            # Power-kempyung overdriven/distorted electric guitar riff (sculpted cleanly so sub & breakcore slam!)
            gbuf = buf_map["gtr_dist" if (is_act3 and is_seleh) else "gtr_ovrd"]
            d_len = dur_b * (1.45 if is_seleh else 0.72)
            add_synth(t, "gtrPluck", 10, out=4, wetBus=10, buf=gbuf, baseMidi=GTR_BASE_MIDI,
                      midi=lm(deg, 0), dur=d_len, rel=0.28 if is_seleh else 0.14,
                      amp=0.38 * gatra_w * boost, pan=-0.24, hpHz=155.0, lpHz=6200.0, wetSend=0.84, drive=1.32)
            # Authentic Javanese kempyung harmony on right guitar!
            add_synth(t + 0.008, "gtrPluck", 10, out=4, wetBus=10, buf=buf_map["gtr_ovrd"], baseMidi=GTR_BASE_MIDI,
                      midi=lm(kdeg, 0), dur=d_len * 0.9, rel=0.22,
                      amp=0.28 * gatra_w * boost, pan=0.24, hpHz=195.0, lpHz=5800.0, wetSend=0.88, drive=1.20)
        elif world == "chamber":
            # Bold Hammered Grand Piano octaves (MiRings Model 1 sympathetic strings)
            add_synth(t, "ringsAcoustic", 10, out=4, wetBus=10, midi=lm(deg, 0), dur=dur_b * 1.45,
                      amp=0.44 * gatra_w * boost, model=1, struct=0.20, bright=0.56, damp=0.72, pos=0.22,
                      pan=-0.22, hpHz=110.0, lpHz=6800.0, wetSend=0.88)
            add_synth(t, "ringsAcoustic", 10, out=4, wetBus=10, midi=lm(deg, 1), dur=dur_b * 1.35,
                      amp=0.36 * gatra_w * boost, model=1, struct=0.22, bright=0.62, damp=0.68, pos=0.26,
                      pan=0.22, hpHz=240.0, lpHz=7800.0, wetSend=0.92)
            if is_seleh:
                # Warm low piano kempyung resonance on beat 4 seleh!
                add_synth(t, "ringsAcoustic", 10, out=4, wetBus=10, midi=lm(kdeg, 0), dur=dur_b * 2.2,
                          amp=0.32 * boost, model=1, struct=0.18, bright=0.48, damp=0.78, pos=0.20,
                          pan=0.0, hpHz=110.0, lpHz=5200.0, wetSend=0.95)
        elif world == "modular":
            # Snarling SH-101 / Analog VA Balungan + 2-op FM bell punch (lifted so Slendro acid leads!)
            add_synth(t, "acid303", 10, out=4, wetBus=10, midiStart=lm(deg, 0), midiEnd=lm(deg, 0),
                      glide=0.015, dur=dur_b * (1.25 if is_seleh else 0.78),
                      amp=0.48 * gatra_w * boost, cfBase=0.26, cfPeak=0.68 if is_seleh else 0.48,
                      reson=0.54, drive=1.80, pan=-0.20, wetSend=0.74)
            add_synth(t, "plaitsVoice", 10, out=4, wetBus=10, midi=lm(deg, 1), dur=dur_b * 0.85,
                      atk=0.003, rel=0.26, amp=0.36 * gatra_w * boost, engine=2, harm=0.32, timbre=0.56, morph=0.34,
                      pan=0.20, hpHz=260.0, lpHz=8200.0, wetSend=0.86)
        elif world == "cathedral":
            # Thunderous Pipe Organ gembyang + kempyung + Akira chanting choir!
            add_synth(t, "pipeOrgan", 10, out=4, wetBus=10, midi=lm(deg, 0), dur=dur_b * (1.55 if is_seleh else 0.95),
                      atk=0.012, rel=0.34, amp=0.44 * gatra_w * boost, harm=0.58, timbre=0.54, morph=0.48,
                      pan=-0.24, hpHz=90.0, lpHz=5400.0, wetSend=1.12)
            add_synth(t, "pipeOrgan", 10, out=4, wetBus=10, midi=lm(kdeg, 0), dur=dur_b * 0.90,
                      atk=0.016, rel=0.28, amp=0.28 * gatra_w * boost, harm=0.48, timbre=0.48, morph=0.44,
                      pan=0.24, hpHz=140.0, lpHz=4800.0, wetSend=1.10)
            if is_seleh or is_act3:
                add_synth(t, "chantVox", 10, out=4, wetBus=10, midi=lm(deg, 1), dur=dur_b * (1.40 if is_seleh else 0.75),
                          atk=0.018, rel=0.32, amp=0.34 * gatra_w * boost, timbre=0.46 if is_seleh else 0.38,
                          morph=0.44, harm=0.28, pan=0.0, wetSend=1.22)

    def play_imbal_voice(t, deg, dur_s, amp_s, pan_s, is_high=False, slide_from=None):
        oct_s = 2 if is_high else 1
        if world == "guitars":
            # Crisp clean math-rock tapping electric guitar (with shimmering octave pops!)
            add_synth(t, "gtrPluck", 10, out=4, wetBus=10, buf=buf_map["gtr_clean"], baseMidi=GTR_BASE_MIDI,
                      midi=lm(deg, oct_s), dur=dur_s * 1.4, rel=0.18, amp=amp_s * 1.15,
                      pan=pan_s, hpHz=260.0, lpHz=8600.0, wetSend=0.95, drive=1.08)
        elif world == "chamber":
            # Sparkling classical Harp / upper Piano cascades!
            add_synth(t, "ringsAcoustic", 10, out=4, wetBus=10, midi=lm(deg, oct_s), dur=dur_s * 2.2,
                      amp=amp_s * 1.05, model=0 if is_high else 1, struct=0.24, bright=0.66, damp=0.66, pos=0.28,
                      pan=pan_s, hpHz=300.0, lpHz=8800.0, wetSend=0.98)
        elif world == "modular":
            if is_high:
                # DX7 FM glass bell interlocking!
                add_synth(t, "plaitsVoice", 10, out=4, wetBus=10, midi=lm(deg, 2), dur=dur_s * 1.3,
                          atk=0.002, rel=0.18, amp=amp_s * 0.92, engine=2, harm=0.44, timbre=0.64, morph=0.28,
                          pan=pan_s, hpHz=440.0, lpHz=9600.0, wetSend=0.88)
            else:
                # Liquid squelchy microtonal Slendro 303 acid line!
                m_end = lm(deg, 1)
                m_st = lm(slide_from, 1) if slide_from else m_end
                add_synth(t, "acid303", 10, out=4, wetBus=10, midiStart=m_st, midiEnd=m_end,
                          glide=0.038, dur=dur_s * 1.15, amp=amp_s * 0.98,
                          cfBase=0.24, cfPeak=0.72, reson=0.68, drive=1.95, pan=pan_s, wetSend=0.78)
        elif world == "cathedral":
            # Plucked Koto/Harp & Crystal Celesta echoing in the cathedral!
            add_synth(t, "ringsAcoustic", 10, out=4, wetBus=10, midi=lm(deg, oct_s), dur=dur_s * 1.9,
                      amp=amp_s * 0.96, model=0, struct=0.34 if is_high else 0.24, bright=0.62, damp=0.68, pos=0.25,
                      pan=pan_s, hpHz=320.0, lpHz=8400.0, wetSend=1.15)

    def play_sustained_bed(t, deg, next_seleh, dur_bed, amp_b, is_patetan=False):
        kdeg = kempyung_deg(scale_ord, deg)
        if world == "guitars":
            # Velvet FFT Paulstretch shoegaze electric guitar wall!
            add_synth(t, "gtrCloudBed", 10, out=4, wetBus=10, buf=buf_map["gtr_cloud_ovrd" if not is_patetan else "gtr_cloud_clean"],
                      baseMidi=GTR_BASE_MIDI, midi=lm(deg, 0), dur=dur_bed, atk=0.30, rel=0.85,
                      amp=amp_b, pan=-0.24, hpHz=210.0, lpHz=4200.0, wetSend=1.05, startFrac=0.08)
            add_synth(t, "gtrCloudBed", 10, out=4, wetBus=10, buf=buf_map["gtr_cloud_clean"],
                      baseMidi=GTR_BASE_MIDI, midi=lm(kdeg, 1), dur=dur_bed, atk=0.34, rel=0.90,
                      amp=amp_b * 0.78, pan=0.26, hpHz=280.0, lpHz=4800.0, wetSend=1.10, startFrac=0.22)
        elif world == "chamber":
            # Soaring bowed Chamber Cello + Violin counter-melody gliding between seleh notes + Angel Choir haze!
            add_synth(t, "chamberString", 10, out=4, wetBus=10, midiStart=lm(deg, 0), midiEnd=lm(next_seleh, 0),
                      slideSec=dur_bed * 0.45, dur=dur_bed, atk=0.28, rel=0.75, amp=amp_b * 1.15,
                      cf=0.44 if not is_patetan else 0.38, pan=-0.22, hpHz=110.0, lpHz=4200.0, wetSend=1.12)
            add_synth(t, "chamberString", 10, out=4, wetBus=10, midiStart=lm(kdeg, 1), midiEnd=lm(next_seleh, 1),
                      slideSec=dur_bed * 0.50, dur=dur_bed, atk=0.32, rel=0.80, amp=amp_b * 0.85,
                      cf=0.52, pan=0.24, hpHz=260.0, lpHz=4800.0, wetSend=1.16)
            if is_patetan:
                add_synth(t, "angelChoir", 10, out=4, wetBus=10, buf=buf_map["angelpad"], baseMidi=ANGEL_BASE_MIDI,
                          midi=lm(deg, 1), dur=dur_bed, atk=0.35, rel=0.90, amp=amp_b * 0.90, pan=0.0, wetSend=1.25)
        elif world == "modular":
            # Warm Boards-of-Canada / CS-80 detuned analog swarm pad!
            add_synth(t, "chamberString", 10, out=4, wetBus=10, midiStart=lm(deg, 0), midiEnd=lm(deg, 0),
                      slideSec=0.05, dur=dur_bed, atk=0.26, rel=0.80, amp=amp_b * 1.05,
                      cf=0.42 if is_patetan else 0.50, pan=-0.20, hpHz=160.0, lpHz=4600.0, wetSend=1.10)
            add_synth(t, "chamberString", 10, out=4, wetBus=10, midiStart=lm(kdeg, 1), midiEnd=lm(kdeg, 1),
                      slideSec=0.05, dur=dur_bed, atk=0.30, rel=0.85, amp=amp_b * 0.78,
                      cf=0.48, pan=0.22, hpHz=240.0, lpHz=5200.0, wetSend=1.15)
        elif world == "cathedral":
            # Massive real Sacred Vocal Choir (AngelPad) + low Cello drone!
            add_synth(t, "angelChoir", 10, out=4, wetBus=10, buf=buf_map["angelpad"], baseMidi=ANGEL_BASE_MIDI,
                      midi=lm(deg, 1), dur=dur_bed, atk=0.30, rel=0.95, amp=amp_b * 1.25,
                      pan=-0.22, hpHz=220.0, lpHz=4400.0, wetSend=1.28, startFrac=0.05)
            add_synth(t, "angelChoir", 10, out=4, wetBus=10, buf=buf_map["angelpad"], baseMidi=ANGEL_BASE_MIDI,
                      midi=lm(kdeg, 1), dur=dur_bed, atk=0.35, rel=1.00, amp=amp_b * 0.95,
                      pan=0.24, hpHz=260.0, lpHz=4600.0, wetSend=1.30, startFrac=0.20)
            add_synth(t, "chamberString", 10, out=4, wetBus=10, midiStart=lm(deg, 0), midiEnd=lm(next_seleh, 0),
                      slideSec=dur_bed * 0.40, dur=dur_bed, atk=0.26, rel=0.80, amp=amp_b * 0.85,
                      cf=0.38, pan=0.0, hpHz=95.0, lpHz=3200.0, wetSend=1.12)

    # ================================================================
    # SECTION 1: RE-ORCHESTRATED BUKA (0.00s -> 4.467s Flash #1!)
    # ================================================================
    play_gong(T_SIGIL, "GAp", amp=0.42 if world != "modular" else 0.28, dur=3.6, rel=1.5, wet=1.20)
    play_sustained_bed(T_SIGIL + 0.10, spec["buka"][0][1], spec["final_seleh"], T_DROP1 - T_SIGIL - 0.20, 0.34, is_patetan=True)

    buka_len = 12
    buka_step = min(beat * 0.80, (T_DROP1 - 0.92) / buka_len)
    t_buka0 = T_DROP1 - buka_len * buka_step
    for idx, deg in spec["buka"]:
        tb = t_buka0 + idx * buka_step
        u = idx / float(buka_len)
        prev_d = spec["buka"][idx - 1][1] if idx > 0 else deg
        play_imbal_voice(tb, deg, buka_step * 1.15, 0.34 + 0.14 * u, -0.20 + 0.40 * (idx % 2), is_high=(idx >= 8), slide_from=prev_d)
        if idx >= 7:
            play_balungan_voice(tb, deg, buka_step, 0.72 + 0.35 * u, idx == 11, False)
        if idx == 8:
            play_ken(tb, "DHUNG", amp=0.58)
        elif idx == 9:
            play_ken(tb, "TAK", amp=0.52, pan=-0.08)
        elif idx == 10:
            play_ken(tb, "DLANG", amp=0.68)
            for rj in range(4):
                fire_chop(tb + rj * (buka_step * 0.25), spec["breakMain"], 4, buka_step * 0.24,
                          spec["chopAmp"] * (0.28 + 0.14 * rj), r0=0.95 + 0.08 * rj, pan=-0.26 + 0.17 * rj, rev=0.48, dub=0.35)
        elif idx == 11:
            play_ken(tb, "DHA", amp=0.78)
            fire_chop(tb, spec["breakMain"], 5, buka_step * 0.60, spec["chopAmp"] * 0.70, r0=0.90, r1=1.22, rev=0.52, dub=0.42, reverse=1)
            fire_chop(tb + buka_step * 0.62, spec["breakMain"], 4, buka_step * 0.18, spec["chopAmp"] * 0.76, r0=1.15, pan=-0.18, rev=0.38)
            fire_chop(tb + buka_step * 0.80, spec["breakMain"], 4, buka_step * 0.18, spec["chopAmp"] * 0.84, r0=1.32, pan=0.18, rev=0.42)

    # ================================================================
    # HELPER: RENDER RE-ORCHESTRATED GENDHING ACT + BREAKCORE/JUNGLE!
    # ================================================================
    def render_act(t_start, t_end, balungan, is_act3=False):
        n_beats = int(math.floor((t_end - t_start) / beat))
        gongan_len = 8 if (is_act3 or spec["style"] in ("breakcore", "drillcore")) else 16
        style = spec["style"]

        # Colossal colotomic anchor on Drop!
        play_gong(t_start, "GAf", amp=0.62 if world in ("guitars", "cathedral") else 0.44, dur=4.5, rel=1.7, wet=1.15)
        add_synth(t_start, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                  rate=0.96, amp=spec["kick909Amp"] * 1.18, hpHz=32.0, lpHz=3800.0, revSend=0.14)

        prev_sub_hz = laras_sub_hz(laras, spec["final_seleh"], lrate)

        for b_idx in range(n_beats):
            tb = t_start + b_idx * beat
            g_max_t = min(t_end - 0.04, T_RITUAL_NODES[0] - 0.06) if is_act3 else (T_BASTION - beat * 0.45)
            if tb >= g_max_t:
                break

            pos_g = b_idx % gongan_len
            pos_4 = b_idx % 4
            is_seleh = (pos_4 == 3)
            is_gong_beat = (pos_g == gongan_len - 1) and (b_idx > 0)

            deg = balungan[b_idx % len(balungan)]
            prev_deg = balungan[(b_idx - 1) % len(balungan)]
            next_deg = balungan[(b_idx + 1) % len(balungan)]
            seleh_of_gatra = balungan[((b_idx // 4) * 4 + 3) % len(balungan)]
            gatra_w = [0.84, 0.88, 0.96, 1.16][pos_4]
            act_boost = 1.10 if is_act3 else 1.00

            # A. COLOTOMIC GONG & SUSTAINED HARMONIC BED (Once per Gatra!)
            if is_gong_beat:
                play_gong(tb, "GAf" if ((b_idx % 16) == 15 or gongan_len == 16) else "GSf",
                          amp=(0.56 if world in ("guitars", "cathedral") else 0.40) * act_boost, dur=4.0, rel=1.6, wet=1.10)
            if pos_4 == 0:
                play_sustained_bed(tb, deg, seleh_of_gatra, beat * 3.85, 0.28 if not is_act3 else 0.34, is_patetan=False)

            # B. LEAD BALUNGAN MELODY (Re-orchestrated for Guitars / Piano / Acid+FM / Pipe Organ+Choir!)
            play_balungan_voice(tb, deg, beat, gatra_w, is_seleh, is_act3)

            # C. HIGH PEKING DOUBLE-STRIKES (Nacah: a a b b adapted per world!)
            pk_deg = deg if (not is_act3 or pos_4 % 2 == 0) else next_deg
            play_imbal_voice(tb, pk_deg, beat * 0.44, 0.22 * gatra_w * act_boost, -0.44, is_high=True, slide_from=prev_deg)
            play_imbal_voice(tb + beat * 0.5, pk_deg, beat * 0.44, 0.19 * gatra_w * act_boost, -0.44, is_high=True, slide_from=pk_deg)

            # D. INTERLOCKING BONANG MIPIL (Act I) -> IMBAL & SEKARAN (Act III) adapted per world!
            if not is_act3:
                pair_a = balungan[(b_idx - (pos_4 % 2)) % len(balungan)]
                pair_b = balungan[(b_idx - (pos_4 % 2) + 1) % len(balungan)]
                if pos_4 % 2 == 0:
                    play_imbal_voice(tb, pair_a, beat * 0.55, 0.30, 0.38, is_high=False, slide_from=prev_deg)
                    play_imbal_voice(tb + beat * 0.5, pair_b, beat * 0.50, 0.27, 0.38, is_high=False, slide_from=pair_a)
                else:
                    play_imbal_voice(tb, pair_a, beat * 0.60, 0.28, 0.38, is_high=False, slide_from=pair_b)
                    if is_seleh:
                        # High octave harmonic pop right on beat 4 seleh!
                        play_imbal_voice(tb, deg, beat * 0.85, 0.34, 0.42, is_high=True, slide_from=pair_a)
            else:
                imbal_lo = deg
                imbal_hi = neighbor_deg(scale_ord, deg, 1)
                if pos_4 == 2:
                    # Sparkling SEKARAN 16th-note flourish racing directly into beat 4 seleh!
                    sek = [neighbor_deg(scale_ord, next_deg, 2), neighbor_deg(scale_ord, next_deg, 1),
                           neighbor_deg(scale_ord, next_deg, -1), next_deg]
                    for si, sd in enumerate(sek):
                        play_imbal_voice(tb + si * sub16, sd, sub16 * 1.45, 0.30 + 0.03 * si,
                                         -0.42 + 0.28 * si, is_high=(si < 2), slide_from=sek[si-1] if si > 0 else deg)
                else:
                    play_imbal_voice(tb + 0 * sub16, imbal_lo, sub16 * 1.8, 0.32 * gatra_w, 0.40, is_high=is_seleh, slide_from=prev_deg)
                    play_imbal_voice(tb + 1 * sub16, imbal_hi, sub16 * 1.4, 0.23, -0.42, is_high=True, slide_from=imbal_lo)
                    play_imbal_voice(tb + 2 * sub16, imbal_lo, sub16 * 1.6, 0.29, 0.40, is_high=False, slide_from=imbal_hi)
                    play_imbal_voice(tb + 3 * sub16, imbal_hi, sub16 * 1.4, 0.24, -0.42, is_high=True, slide_from=imbal_lo)

            # E. KENDANG ACCENTS (Subtle organic groove glue under the breaks)
            if pos_4 == 0:
                play_ken(tb, "DHUNG", amp=0.52 * act_boost, pan=0.04)
            elif pos_4 == 2:
                play_ken(tb + 2 * sub16, "DLANG", amp=0.58 * act_boost, pan=0.0)
            elif pos_4 == 3:
                play_ken(tb, "DHA", amp=0.72 * act_boost, pan=0.0, rev=0.44)

            # F. LARAS-TUNED JUNGLE 808 & SNARLING REESE BASS (Locked to exact Slenthem Hz!)
            cur_sub_hz = laras_sub_hz(laras, deg, lrate)
            if pos_4 == 0:
                add_synth(tb, "jungleReese", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.055, dur=beat * 1.55, amp=spec["subAmp"] * act_boost, reese=spec["subReese"],
                          cfBase=0.15, cfPeak=0.40 if is_act3 else 0.28, reson=0.32, drive=1.85)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 1:
                add_synth(tb + 2 * sub16, "jungleReese", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.04, dur=beat * 1.05, amp=spec["subAmp"] * 0.88 * act_boost, reese=spec["subReese"] * 1.15,
                          cfBase=0.16, cfPeak=0.42 if is_act3 else 0.30, reson=0.34, drive=1.95)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 3:
                add_synth(tb, "jungleReese", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.045, dur=beat * 0.98, amp=spec["subAmp"] * 1.06 * act_boost, reese=spec["subReese"] * 1.18,
                          cfBase=0.16, cfPeak=0.44 if is_act3 else 0.32, reson=0.34, drive=2.0)
                prev_sub_hz = cur_sub_hz

            # G. ALGORITHMIC BREAKCORE & 90s JUNGLE CHOPPER (Per 4-beat Gatra!)
            if pos_4 == 0:
                g_idx = b_idx // 4
                b_main, b_alt, b_fill = spec["breakMain"], spec["breakAlt"], spec["breakFill"]
                c_amp = spec["chopAmp"] * (1.08 if is_act3 else 0.94)
                is_gongan_end = (g_idx % (2 if gongan_len == 8 else 4)) == (1 if gongan_len == 8 else 3)

                if style == "jungle90s":
                    patterns = [
                        [0,1,2,3,  4,5,6,7,  8,9,10,11,  4,5,14,15],
                        [0,1,4,3,  4,6,7,9,  10,11,4,7,  12,13,10,11],
                        [0,1,2,3,  4,7,6,4,  8,10,11,4,  12,14,4,7],
                    ]
                elif style == "techjungle":
                    patterns = [
                        [0,1,2,3,  4,5,6,7,  10,11,4,7,  12,13,14,15],
                        [0,0,2,3,  4,5,4,7,  8,10,11,4,  12,4,14,7],
                        [0,1,4,7,  4,5,6,10, 0,10,4,11,  12,13,4,15],
                    ]
                else:
                    patterns = [
                        [0,1,4,7,  4,5,10,11,  0,10,4,7,   12,4,14,4],
                        [0,0,2,4,  4,7,6,4,    10,11,4,14, 4,12,4,7],
                        [0,1,2,3,  4,5,4,10,   0,10,4,7,   4,4,14,15],
                    ]
                smap = patterns[(g_idx + (1 if is_act3 else 0)) % len(patterns)]

                for st in range(16):
                    ts = tb + st * sub16
                    if ts >= g_max_t:
                        break
                    if is_act3 and is_gongan_end and st == 12:
                        if style in ("breakcore", "drillcore"):
                            n_rat = 12 if style == "drillcore" else 8
                            rat_dt = (4.0 * sub16) / n_rat
                            for ri in range(n_rat):
                                tr = ts + ri * rat_dt
                                if tr >= g_max_t:
                                    break
                                u = ri / float(max(1, n_rat - 1))
                                semi = (-2.0 + 9.0 * u) if (g_idx % 2 == 0) else (6.0 - 11.0 * u)
                                fire_chop(tr, b_main, 4 if ri % 3 != 2 else 12, rat_dt * 1.05,
                                          c_amp * (0.78 + 0.24 * u), r0=2.0 ** (semi / 12.0),
                                          pan=-0.42 + 0.84 * (ri % 2), rev=0.38, dub=0.30 if ri == n_rat - 1 else 0.0, grit=1.46)
                        else:
                            fire_chop(ts, b_main, 5, sub16 * 1.9, c_amp * 0.88, r0=0.92, r1=1.18, rev=0.44, dub=0.38, reverse=1)
                            for ri in range(4):
                                tr = ts + (2.0 * sub16) + ri * sub32
                                if tr < g_max_t:
                                    fire_chop(tr, b_fill, 4, sub32 * 1.1, c_amp * (0.80 + 0.06 * ri),
                                              r0=2.0 ** ((ri * 1.8) / 12.0), pan=-0.28 + 0.56 * (ri % 2), rev=0.36)
                        break

                    if is_act3 and st == 14 and not is_gongan_end:
                        if style in ("breakcore", "drillcore"):
                            for ri in range(4):
                                tr = ts + ri * sub32
                                if tr < g_max_t:
                                    fire_chop(tr, b_alt if ri % 2 else b_main, 4, sub32 * 1.08,
                                              c_amp * (0.76 + 0.08 * ri), r0=2.0 ** (((ri - 1) * 2.2) / 12.0),
                                              pan=-0.32 + 0.64 * (ri % 2), rev=0.32, grit=1.40)
                            break
                        else:
                            fire_chop(ts, b_alt, 5, sub16 * 1.9, c_amp * 0.76, r0=1.0, r1=1.12, pan=0.14, rev=0.40, dub=0.32, reverse=1)
                            break

                    if (not is_act3) and is_gongan_end and st == 14:
                        for ri in range(4):
                            tr = ts + ri * sub32
                            if tr < g_max_t:
                                fire_chop(tr, b_main, 4, sub32 * 1.1, c_amp * (0.72 + 0.07 * ri),
                                          r0=2.0 ** ((ri * 1.2) / 12.0), pan=-0.22 + 0.44 * (ri % 2), rev=0.34)
                        break

                    sl = smap[st]
                    use_b = b_alt if (st in (8, 9, 10, 11) and (g_idx % 2 == 1 or is_act3)) else b_main
                    p_semi = (2.0 if style != "techjungle" else -2.0) if (is_act3 and st in (6, 13)) else 0.0
                    dub_throw = 0.42 if (st == 12 and g_idx % 2 == 1) else (0.26 if (st == 4 and style == "jungle90s") else 0.0)
                    fire_chop(ts, use_b, sl, min(sub16 * 1.12, g_max_t - ts),
                              c_amp * (1.06 if st in (0, 4, 10, 12) else 0.88),
                              r0=2.0 ** (p_semi / 12.0), pan=(-0.10 if st % 4 == 2 else (0.10 if st % 4 == 3 else 0.0)),
                              rev=0.30 if st in (4, 12) else 0.20, dub=dub_throw,
                              grit=1.38 if is_act3 else 1.24, lp=13200.0 if is_act3 else 10800.0)

                k_steps = [0, 10] if not is_act3 else ([0, 6, 10] if style != "jungle90s" else [0, 10, 12])
                for ks in k_steps:
                    tk = tb + ks * sub16
                    if tk < g_max_t:
                        add_synth(tk, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                                  rate=0.95, amp=spec["kick909Amp"] * (1.06 if is_act3 else 0.90), hpHz=32.0, lpHz=3400.0, revSend=0.10)
                if is_act3 and (tb + 12 * sub16 < g_max_t):
                    add_synth(tb + 12 * sub16, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["clap1"],
                              rate=0.92, amp=0.22, hpHz=380.0, lpHz=8600.0, revSend=0.42)

    render_act(T_DROP1, T_BASTION, spec["balungan_act1"], is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = RE-ORCHESTRATED WAYANG PATETAN (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - 4.0 * beat
    play_gong(T_BASTION + 0.04, "GAp", amp=0.40, dur=3.8, rel=1.6, wet=1.28)
    pat = spec["patetan"]
    play_sustained_bed(T_BASTION + 0.08, pat[0], pat[4], (t_inh - T_BASTION) * 0.58, 0.40, is_patetan=True)
    play_sustained_bed(T_BASTION + (t_inh - T_BASTION) * 0.48, pat[4], spec["final_seleh"], (t_inh - T_BASTION) * 0.62, 0.42, is_patetan=True)

    pat_step = (t_inh - T_BASTION - 0.14) / max(1, len(pat))
    for pi, pdeg in enumerate(pat):
        tp = T_BASTION + 0.10 + pi * pat_step
        play_imbal_voice(tp, pdeg, pat_step * 1.6, 0.34, -0.36 + 0.72 * (pi % 2), is_high=(pi % 3 == 1), slide_from=pat[pi-1] if pi > 0 else pdeg)

    # Inhale Pickup (t_inh -> 17.367s)
    inh_dur = T_DROP2 - t_inh
    add_synth(t_inh, "warpBreakSwell", 10, out=30, wetBus=10, buf=buf_map[f"brk:{spec['breakMain']}"],
              dur=inh_dur, amp=0.36, pitchStart=0.72, pitchEnd=1.55)
    inh_notes = spec["balungan_act3"][-8:]
    for ii in range(8):
        u = ii / 8.0
        ti = t_inh + ii * (inh_dur / 8.0)
        ideg = inh_notes[ii % len(inh_notes)]
        play_imbal_voice(ti, ideg, 0.24, 0.26 + 0.20 * u, -0.30 + 0.60 * (ii % 2), is_high=(ii >= 4))
        play_balungan_voice(ti, ideg, 0.24, 0.55 + 0.45 * u, ii == 7, False)
        if ii >= 4:
            n_sub = 2 if ii < 6 else 4
            dt_s = (inh_dur / 8.0) / n_sub
            for sj in range(n_sub):
                fire_chop(ti + sj * dt_s, spec["breakMain"], 4, dt_s * 1.05,
                          spec["chopAmp"] * (0.48 + 0.42 * u), r0=2.0 ** (((u * 6.0) + sj * 0.5) / 12.0),
                          pan=-0.34 + 0.68 * (sj % 2), rev=0.40, dub=0.28 if ii == 7 else 0.0, grit=1.42)

    # ================================================================
    # SECTION 3: ACT III = FULL-THROTTLE RE-ORCHESTRATED SREPEGAN CLIMAX (17.367s -> 28.367s)
    # ================================================================
    render_act(T_DROP2, T_VICTORY, spec["balungan_act3"], is_act3=True)

    # ================================================================
    # SECTION 4: 4 RITUAL NODES (28.367..29.417s) = SUWUK + BREAKCORE ROLL -> FINAL VICTORY (29.817s)!
    # ================================================================
    for idx, tn in enumerate(T_RITUAL_NODES):
        ndeg = spec["suwuk_nodes"][idx]
        play_balungan_voice(tn, ndeg, 0.42, 1.18, True, True)
        play_imbal_voice(tn, ndeg, 0.45, 0.42, -0.30 + 0.20 * idx, is_high=(idx >= 2))
        play_ken(tn, ["DHUNG","DHA","DLANG","DHA"][idx], amp=0.76 + 0.05 * idx, rev=0.46)
        add_synth(tn, "jungleReese", 10, out=20, freqStart=laras_sub_hz(laras, ndeg, lrate), freqEnd=laras_sub_hz(laras, ndeg, lrate),
                  glide=0.01, dur=0.38, amp=spec["subAmp"] * 1.06, reese=spec["subReese"], cfBase=0.20, cfPeak=0.46)
        n_roll = 2 if idx < 2 else (4 if idx == 2 else 6)
        span_n = (T_RITUAL_NODES[idx + 1] - tn) if idx < 3 else (T_VICTORY - tn)
        for rj in range(n_roll):
            tr = tn + rj * (span_n / n_roll)
            fire_chop(tr, spec["breakMain"], 4 if rj % 2 == 0 else 12, (span_n / n_roll) * 1.05,
                      spec["chopAmp"] * (0.84 + 0.05 * idx), r0=2.0 ** ((idx * 1.5 + rj * 0.9) / 12.0),
                      pan=-0.36 + 0.72 * (rj % 2), rev=0.42, dub=0.32 if rj == 0 else 0.0, grit=1.48)

    # FINAL VICTORY RESOLUTION (29.817s -> organic fade to exact silence by 33.9s for Sanctus Chimes!)
    fdeg = spec["final_seleh"]
    play_gong(T_VICTORY, "GAf", amp=0.72 if world != "modular" else 0.50, dur=4.0, rel=1.6, wet=1.30)
    play_balungan_voice(T_VICTORY, fdeg, 2.4, 1.25, True, True)
    play_imbal_voice(T_VICTORY, fdeg, 2.4, 0.44, 0.28, is_high=True)
    play_sustained_bed(T_VICTORY, fdeg, fdeg, 2.8, 0.44, is_patetan=True)
    play_ken(T_VICTORY, "DHA", amp=0.84, rev=0.52)
    add_synth(T_VICTORY, "jungleReese", 10, out=20, freqStart=laras_sub_hz(laras, fdeg, lrate), freqEnd=laras_sub_hz(laras, fdeg, lrate),
              glide=0.01, dur=2.4, amp=spec["subAmp"] * 1.05, reese=0.32, cfBase=0.14, cfPeak=0.32)
    add_synth(T_VICTORY, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
              rate=0.92, amp=spec["kick909Amp"] * 1.15, hpHz=32.0, lpHz=3400.0, revSend=0.22)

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
        f"    scoreList.add([0.005, [\\s_new, \\reorchRack, 100, 0, 20, "
        f"\\cloudsMode, {spec['cloudsMode']}, \\cloudsPit, {spec['cloudsPit']}, \\cloudsMix, {spec['cloudsMix']}, "
        f"\\jpTime, {spec['jpTime']}, \\jpDamp, {spec['jpDamp']}, \\jpMix, {spec['jpMix']}, "
        f"\\ghMix, {spec['ghMix']}, \\ghTime, {sub16 * 3.0:.4f}, \\ghFb, {spec['ghFb']}, "
        f"\\width, {spec['width']}, "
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

# ---------------------------------------------------------------- 64-BIT MASTERING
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

    sos = np.vstack([
        biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
        biquad_sos("peaking", 270.0, 0.80, -3.2, sr),
        biquad_sos("peaking", 1150.0, 0.72, 1.6, sr),
        biquad_sos("peaking", 3100.0, 0.78, 1.5, sr),
        biquad_sos("highshelf", 7400.0, 0.70, 2.0, sr),
    ])
    y[:, 0] = sosfilt(sos, y[:, 0])
    y[:, 1] = sosfilt(sos, y[:, 1])

    i0, i1 = int(T_DROP2 * sr), min(len(y), int(T_VICTORY * sr))
    cl_rms = math.sqrt(float(np.mean(y[i0:i1] ** 2)) + 1e-12)
    gain = min(6.0, max(0.20, (10.0 ** (-10.6 / 20.0)) / cl_rms))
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
        stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=95
    )
    wav_sz = os.path.getsize(raw_wav) if os.path.exists(raw_wav) else 0
    if wav_sz < 12_500_000:
        return (vid, False, f"scsynth rc={r2.returncode} wav={wav_sz}\n{r2.stdout[-500:]}\n{r2.stderr[-500:]}")

    master_wav(raw_wav, fin_wav, fin_mp3)
    return (vid, True, f"{spec['title']} -> {fin_mp3} (bufs={n_bufs}, evs={n_evs}, raw={wav_sz:,}B, mp3={os.path.getsize(fin_mp3):,}B, sc_rc={r2.returncode})")

def main():
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["u1", "u2", "u3", "u4"]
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
