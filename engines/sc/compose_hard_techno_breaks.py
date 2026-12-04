#!/usr/bin/env python3
"""
Rihwan House — Evolving Hard Techno & Hard-Techno x Breakcore/Jungle Fusion (Y1..Y4)

Built directly on user feedback:
  - NO "on-the-nose" 4-node/5-chord literal trailer Mickey-Mousing at the end!
    Instead, tracks ride their genuine club/warehouse groove straight through Act III
    into a natural last-bar pullback & cavernous echo wash fading cleanly before 33.9s.
  - LESS REPETITIVE: genuine 4-bar / 8-bar A -> A' -> B -> C melodic & rhythmic evolution,
    bar-4 kick-cut fake-outs, shifting percussion layers, and evolving acid/hoover/trance leads.
  - FUSES Hard Techno instrumentation (Berlin kick-reverb rumble, saturated 909 4x4,
    screaming MiRipples TB-303 acid, detuned rave hoovers, dark warehouse trance leads)
    WITH real sliced Jungle & Breakcore breaks (AMEN, RawCln, Plead, Sidestick)!

Four Variants (all Key of A minor, exact silence >33.9s for Sanctus Chimes):
  Y1: Tresor Crossbreed (Hard Techno 4x4 + Rumble x Layered AMEN/RawCln Breaks, 152.0 BPM)
  Y2: Acidcore Fracture (Evolving 32-Step TB-303 Acid Hard Techno x Breakcore Bar-Swaps, 150.0 BPM)
  Y3: Berlin Dark-Trance Techno (Pure Evolving 4x4 Hard Techno — Melodic Rave Lead & Rumble, 148.0 BPM)
  Y4: Schranz Jungle 158 (158 BPM Industrial Hard Techno x 90s Jungle Breaks, Hoovers & Reese)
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
T_SIGIL = 0.850
T_DROP1 = 4.467
T_BASTION = 13.667
T_DROP2 = 17.367
T_VICTORY = 29.817

# ---------------------------------------------------------------- SUPERCOLLIDER HARD TECHNO + BREAKCORE SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. SATURATED BERLIN HARD TECHNO 909 KICK (Tight sub punch + aggressive mid-beater + rumble bus!)
SynthDef(\kickHard, { |out=30, kickBus=34, rumbleBus=36, buf=0, pitchHz=49.0, decay=0.18,
    amp=0.58, drive=2.20, clickAmp=0.72, rumbleSend=1.0|
    var smp, fEnv, subBody, bodyEnv, click, raw, sat, sig;
    smp = PlayBuf.ar(2, buf, BufRateScale.kr(buf)).sum * 0.5;
    fEnv = EnvGen.kr(Env([pitchHz * 4.0, pitchHz * 1.24, pitchHz], [0.014, 0.052], \exp));
    bodyEnv = EnvGen.kr(Env.perc(0.002, decay, 1.0, -4.0), doneAction: 2);
    subBody = SinOsc.ar(fEnv) * bodyEnv;
    click = HPF.ar(smp, 170) * EnvGen.kr(Env.perc(0.001, 0.048)) * clickAmp;
    raw = (subBody * 0.70) + (LPF.ar(smp, 170) * 0.30) + click;
    sat = (raw * drive).tanh * (1.14 / drive.sqrt);
    sig = HPF.ar(sat, 32) * amp;
    Out.ar(out, sig ! 2);
    Out.ar(kickBus, sig ! 2);
    Out.ar(rumbleBus, (sig * rumbleSend) ! 2);
}).asBytes;

// 2. TR-909 METALLIC HI-HAT & RIDE CYMBAL
SynthDef(\hat909, { |out=30, drumWet=32, dur=0.06, amp=0.52, hpHz=5800, bpHz=9000,
    metalMix=0.60, pan=0.0, revSend=0.18|
    var freqs, oscs, noise, env, sig;
    freqs = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0] * 1.45;
    oscs = Mix(Pulse.ar(freqs, 0.5)) * 0.34;
    noise = WhiteNoise.ar(0.95);
    env = EnvGen.kr(Env.perc(0.0015, dur, 1.0, -3.6), doneAction: 2);
    sig = (oscs * metalMix) + (noise * (1.0 - metalMix));
    sig = HPF.ar(BPF.ar(sig, bpHz, 1.5) + (HPF.ar(sig, hpHz) * 0.78), hpHz * 0.80);
    sig = Pan2.ar(sig * env * amp * 1.35, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 3. TR-909 CLAP & INDUSTRIAL CLANG
SynthDef(\clapHard, { |out=30, drumWet=32, buf=1, amp=0.62, rate=1.0, revSend=0.32, pan=0.0|
    var smp, nEnv, snap, env, sig;
    smp = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf));
    nEnv = EnvGen.ar(Env([0,1,0.15,1,0.15,1,0], [0.002,0.009,0.002,0.009,0.002,0.11], \lin));
    snap = BPF.ar(WhiteNoise.ar(0.85), 1550, 0.85) * nEnv * 0.56;
    env = EnvGen.kr(Env.linen(0.001, 0.22, 0.14), doneAction: 2);
    sig = HPF.ar(LPF.ar((smp * 1.05) + (snap ! 2), 10800), 320);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp * 1.25;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

SynthDef(\metalClang, { |out=30, drumWet=32, freq=340.0, decay=0.18, amp=0.45, pan=0.0, revSend=0.48|
    var sig, env;
    env = EnvGen.kr(Env.perc(0.0015, decay, 1.0, -4.2), doneAction: 2);
    sig = Mix(SinOsc.ar([freq, freq * 1.414, freq * 2.756, freq * 3.91])) * 0.42;
    sig = HPF.ar((sig * 3.2).tanh, 260) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 4. REAL LIVE BREAKBEAT SLICER (AMEN / RawCln / Plead / Sidestick — HPF'd cleanly to lock OVER 4x4 kick!)
SynthDef(\breakTechnoSlice, { |out=30, drumWet=32, dubBus=12, buf=2, startFrac=0.0,
    rateStart=1.0, rateEnd=1.0, dur=0.10, amp=0.68, hpHz=190, lpHz=12600,
    grit=1.45, pan=0.0, revSend=0.24, dubSend=0.0, reverse=0|
    var frames, startPos, rEnv, playRate, sig, env;
    frames = BufFrames.kr(buf);
    startPos = (startFrac * frames).clip(0, frames - 64);
    rEnv = XLine.kr(rateStart.max(0.15), rateEnd.max(0.15), dur.max(0.015));
    playRate = rEnv * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(1, buf, playRate, startPos: startPos, loop: 1);
    env = EnvGen.kr(Env.linen(0.0015, (dur - 0.004).max(0.008), 0.006, 1.0, \lin), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = ((sig * grit).tanh * 0.85) + (sig * 0.25);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 5. SCREAMING TB-303 ACID LINE (MiRipples high-res ladder + slide + stereo subtle spread!)
SynthDef(\acidHard, { |out=4, wetBus=10, dubBus=12, midiStart=45.0, midiEnd=45.0, glide=0.032, dur=0.14,
    amp=0.46, cfBase=0.22, cfPeak=0.72, reson=0.76, drive=2.35, sqMix=0.28, pan=0.0, wetSend=0.64, dubSend=0.35|
    var pit, freq, osc, fEnv, filt, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [glide.max(0.005)], \sine));
    freq = pit.midicps;
    osc = (Saw.ar(freq) * (1.0 - sqMix)) + (Pulse.ar(freq, 0.36) * sqMix);
    fEnv = EnvGen.kr(Env.perc(0.003, (dur * 0.76).clip(0.04, 0.18), 1.0, -4.0));
    filt = MiRipples.ar(osc, cf: (cfBase + (cfPeak * fEnv)).clip(0.06, 0.94), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.002, (dur - 0.006).max(0.018), 0.045, 1.0, -3), doneAction: 2);
    sig = HPF.ar(LPF.ar((filt * 1.38).tanh, 8400), 175) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * 0.82);
    Out.ar(wetBus, sig * wetSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 6. RAVE HOOVER / DARK BERLIN TRANCE SUPERSAW LEAD (Stereo 5-voice detuned saw + octave shimmer -> MiRipples!)
SynthDef(\hooverLead, { |out=4, wetBus=10, dubBus=12, midiStart=57.0, midiEnd=57.0, glide=0.025,
    dur=0.22, atk=0.005, rel=0.16, amp=0.42, cfBase=0.30, cfPeak=0.62, reson=0.36, drive=1.75,
    pan=0.0, wetSend=0.78, dubSend=0.55|
    var pit, freq, lfo, sL, sR, fEnv, fL, fR, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [glide.max(0.005)], \sine));
    freq = pit.midicps;
    lfo = SinOsc.kr(6.2, Rand(0, 6.28)) * 0.006;
    // Classic stereo Juno/Alpha-Juno rave hoover detune!
    sL = (Saw.ar(freq * (0.988 + lfo)) + Saw.ar(freq * 1.005) + (Saw.ar(freq * 2.004) * 0.42)) * 0.34;
    sR = (Saw.ar(freq * (1.012 - lfo)) + Saw.ar(freq * 0.995) + (Saw.ar(freq * 1.996) * 0.42)) * 0.34;
    fEnv = EnvGen.kr(Env.perc(atk, (dur * 0.82).clip(0.05, 0.28), 1.0, -3.2));
    fL = MiRipples.ar(sL, cf: (cfBase + (cfPeak * fEnv)).clip(0.08, 0.94), reson: reson, drive: drive);
    fR = MiRipples.ar(sR, cf: (cfBase + (cfPeak * fEnv) * 1.03).clip(0.08, 0.94), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.02), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(([fL, fR] * 1.25).tanh, 8800), 210);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.80);
    Out.ar(wetBus, sig * wetSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 7. DARK WAREHOUSE CHORD / RAVE STAB (Stereo spread + MiRipples!)
SynthDef(\raveChord, { |out=4, wetBus=10, dubBus=12, m0=57, m1=60, m2=64, m3=69,
    dur=0.28, atk=0.006, rel=0.24, amp=0.38, cfBase=0.26, cfPeak=0.64, reson=0.38,
    pan=0.0, wetSend=0.88, dubSend=0.72|
    var notes, sL, sR, fEnv, fL, fR, env, sig;
    notes = [m0, m1, m2, m3];
    sL = Mix(Saw.ar(notes.midicps * 0.991) + (Pulse.ar(notes.midicps * 1.004, 0.42) * 0.5)) * 0.22;
    sR = Mix(Saw.ar(notes.midicps * 1.009) + (Pulse.ar(notes.midicps * 0.996, 0.42) * 0.5)) * 0.22;
    fEnv = EnvGen.kr(Env.perc(atk, (dur * 0.85).clip(0.05, 0.35), 1.0, -3.2));
    fL = MiRipples.ar(sL, cf: (cfBase + (cfPeak * fEnv)).clip(0.08, 0.94), reson: reson, drive: 1.65);
    fR = MiRipples.ar(sR, cf: (cfBase + (cfPeak * fEnv)).clip(0.08, 0.94), reson: reson, drive: 1.65);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.02), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([fL, fR], 8200), 210);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.78);
    Out.ar(wetBus, sig * wetSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 8. WAREHOUSE DARK STRINGS / PAD (Bastion breakdown & Act III lift)
SynthDef(\warehousePad, { |out=4, wetBus=10, midi=69.0, dur=2.6, atk=0.35, rel=0.95,
    amp=0.36, cf=0.48, pan=0.0, wetSend=1.10|
    var r1, r2, mix, fL, fR, env, sig;
    r1 = MiPlaits.ar(midi - 0.07, engine: 8, harm: 0.46, timbre: 0.52, morph: 0.48);
    r2 = MiPlaits.ar(midi + 0.08, engine: 8, harm: 0.50, timbre: 0.48, morph: 0.52);
    mix = [(r1[0] * 0.65) + (r2[1] * 0.35), (r2[0] * 0.65) + (r1[1] * 0.35)];
    fL = MiRipples.ar(mix[0], cf: cf, reson: 0.22, drive: 1.15);
    fR = MiRipples.ar(mix[1], cf: (cf * 1.03).clip(0.08, 0.90), reson: 0.22, drive: 1.15);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.1), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([fL, fR], 5400), 240);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.64);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 9. ROLLING TECHNO / REESE SUB-BASS (Clean chest sub + growling mid harmonics!)
SynthDef(\technoReese, { |out=20, midiStart=33.0, midiEnd=33.0, glide=0.03, dur=0.22, amp=0.44,
    reese=0.55, cfBase=0.16, cfPeak=0.38, reson=0.30, drive=1.75|
    var pit, freq, sub, saw, raw, fEnv, filt, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [glide.max(0.005)], \sine));
    freq = pit.midicps;
    sub = SinOsc.ar(freq) + (SinOsc.ar(freq * 2.0) * 0.18);
    saw = (Saw.ar(freq * 0.992) + Saw.ar(freq * 1.008)) * 0.5;
    raw = (sub * 0.66) + (saw * reese);
    fEnv = EnvGen.kr(Env.perc(0.005, (dur * 0.68).clip(0.04, 0.22), 1.0, -3.5));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfPeak * fEnv)).clip(0.06, 0.85), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.004, (dur - 0.01).max(0.02), 0.05, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar((filt * 1.2).tanh, 115, 0.9, 2.2), 32) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 10. WAREHOUSE WHITE-NOISE FILTER RISER
SynthDef(\warehouseRiser, { |out=4, wetBus=10, dur=1.6, amp=0.28, fStart=300.0, fEnd=7200.0|
    var n, cf, sig, env;
    n = [WhiteNoise.ar(0.7), WhiteNoise.ar(0.7)];
    cf = XLine.kr(fStart, fEnd, dur);
    sig = RLPF.ar(n, cf, 0.34);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.96, dur * 0.04], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(sig, 260) * env * amp;
    Out.ar(out, sig * 0.52);
    Out.ar(wetBus, sig * 0.88);
}).asBytes;

// 11. HARD TECHNO + BREAKCORE WAREHOUSE MASTER RACK (True Berlin Rumble + Kick Sidechain + JPverb/Greyhole!)
SynthDef(\hardWarehouseRack, { |musicBus=4, wetBus=10, dubBus=12, bassBus=20, drumBus=30, drumWet=32,
    kickBus=34, rumbleBus=36,
    rumbleAmt=0.66, rumbleLp=138.0, rumbleDrive=2.5,
    jpTime=3.4, jpDamp=0.36, jpMix=0.52, dubTime=0.28, dubFb=0.54, dubMix=0.46,
    duckMusicDepth=0.38, duckBassDepth=0.64, duckRumbleDepth=0.88, width=0.92,
    tDrop1=4.467, tBastion=13.667, tInhale=15.6, tDrop2=17.367, tVictory=29.817|
    var dryMusic, wetIn, dubIn, bassIn, drumIn, drumRevIn, kickIn, rumbleIn;
    var kickEnv, duckM, duckB, duckR;
    var rumbleVerb, rumbleSig, jpv, dub, drumRoom, drums, musicTot, bassTot;
    var macroEnv, mix, mid, side, outSig;

    dryMusic  = In.ar(musicBus, 2);
    wetIn     = In.ar(wetBus, 2);
    dubIn     = In.ar(dubBus, 2);
    bassIn    = In.ar(bassBus, 2);
    drumIn    = In.ar(drumBus, 2);
    drumRevIn = In.ar(drumWet, 2);
    kickIn    = In.ar(kickBus, 2);
    rumbleIn  = In.ar(rumbleBus, 2);

    kickEnv = Amplitude.ar((kickIn[0] + kickIn[1]) * 0.5, 0.002, 0.090).clip(0, 1.3);
    duckM   = (1.0 - (kickEnv * duckMusicDepth * 1.8)).clip(0.42, 1.0);
    duckB   = (1.0 - (kickEnv * duckBassDepth * 2.2)).clip(0.24, 1.0);
    duckR   = (1.0 - (kickEnv * duckRumbleDepth * 2.5)).clip(0.10, 1.0);

    // True Berlin kick-reverb-LPF-drive sidechained rumble!
    rumbleVerb = JPverb.ar(rumbleIn, t60: 0.92, damp: 0.72, size: 1.25, earlyDiff: 0.85, low: 1.0, mid: 0.35, high: 0.08, lowcut: 32, highcut: 380);
    rumbleSig  = HPF.ar(LPF.ar((rumbleVerb * rumbleDrive).tanh, rumbleLp), 34) * duckR * rumbleAmt;

    jpv = JPverb.ar(wetIn, t60: jpTime, damp: jpDamp, size: 1.75, earlyDiff: 0.82,
                    modDepth: 0.18, modFreq: 1.1, low: 0.44, mid: 1.0, high: 0.56, lowcut: 240, highcut: 5600);
    dub = Greyhole.ar(dubIn, delayTime: dubTime, damp: 0.42, size: 1.35, diff: 0.70,
                      feedback: dubFb, modDepth: 0.15, modFreq: 0.9);
    dub = HPF.ar(LPF.ar(dub, 5200), 260);

    drumRoom = JPverb.ar(drumRevIn, t60: 1.05, damp: 0.38, size: 0.98, low: 0.20, mid: 0.92, high: 0.64, lowcut: 380, highcut: 6400);
    drums = (drumIn * 0.94) + ((drumIn * 1.32).tanh * 0.12) + (drumRoom * 0.32);

    // Bold synth/acid/hoover level balanced cleanly against tight 4x4 kick + breaks!
    musicTot = (dryMusic + (jpv * jpMix) + (dub * dubMix)) * 1.95 * duckM;
    bassTot  = (bassIn * 0.85 * duckB) + (rumbleSig * 0.60);

    // Smooth warehouse fade out past 30.8s -> exact digital silence by 33.9s (no abrupt cuts!)
    macroEnv = EnvGen.kr(Env(
        [0.92, 0.98, 1.00, 1.00, 0.60, 0.60, 1.08, 1.15, 1.15, 1.00, 1.00, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.14, (tInhale - tBastion - 0.14).max(0.1),
         (tDrop2 - tInhale).max(0.1), 0.04, (tVictory - tDrop2 - 0.04).max(0.1), 0.06,
         (30.9 - tVictory - 0.06).max(0.1), 2.9, 4.0],
        [\lin, \lin, \lin, \lin, \lin, \exp, \lin, \lin, \lin, \lin, \sine, \lin]
    ));

    mix = (musicTot + bassTot + drums) * macroEnv;
    mid = (mix[0] + mix[1]) * 0.5;
    side = (mix[0] - mix[1]) * 0.5 * width;
    outSig = [mid + side, mid - side];
    Out.ar(0, Limiter.ar(LeakDC.ar(outSig * 0.74), 0.94, 0.008));
}).asBytes;
'''

# ---------------------------------------------------------------- FOUR EVOLVING HARD TECHNO & BREAKCORE/JUNGLE SPECS (Y1..Y4)
def get_spec(vid):
    if vid == "y1":
        # Y1: TRESOR CROSSBREED — Hard Techno 4x4 + Rumble x Layered Sliced AMEN & RawCln Breaks (152 BPM)
        return {
            "id": "y1", "mode": "crossbreed", "bpm": 152.0,
            "title": "Y1 — Tresor Crossbreed (Hard Techno × Sliced AMEN/RawCln)",
            "kickPitch": 49.0, "kickDecay": 0.18, "kickDrive": 2.30, "kickAmp": 0.62,
            "rumbleSend": 1.0, "rumbleAmt": 0.72, "rumbleLp": 138.0, "rumbleDrive": 2.5,
            "breakMain": "rawcln", "breakAlt": "amen", "breakAmp": 0.66, "useBreaks": True,
            "jpTime": 3.5, "jpMix": 0.50, "dubFb": 0.52, "dubMix": 0.44, "width": 0.78,
        }
    if vid == "y2":
        # Y2: ACIDCORE FRACTURE — Evolving 32-Step TB-303 Acid Hard Techno x Breakcore Bar-Swaps (150 BPM)
        return {
            "id": "y2", "mode": "acidcore", "bpm": 150.0,
            "title": "Y2 — Acidcore Fracture (32-Step Acid Techno × Breakcore Swaps)",
            "kickPitch": 48.0, "kickDecay": 0.18, "kickDrive": 2.20, "kickAmp": 0.68,
            "rumbleSend": 0.85, "rumbleAmt": 0.66, "rumbleLp": 136.0, "rumbleDrive": 2.4,
            "breakMain": "amen", "breakAlt": "plead", "breakAmp": 0.72, "useBreaks": True,
            "jpTime": 3.2, "jpMix": 0.48, "dubFb": 0.54, "dubMix": 0.46, "width": 0.88,
        }
    if vid == "y3":
        # Y3: BERLIN DARK-TRANCE TECHNO — Pure Evolving 4x4 Hard Techno (NO breaks, evolving melodic dark-trance riff, 148 BPM)
        return {
            "id": "y3", "mode": "dark_trance", "bpm": 148.0,
            "title": "Y3 — Berlin Dark-Trance Techno (Evolving Pure Hard Techno · 148 BPM)",
            "kickPitch": 49.0, "kickDecay": 0.18, "kickDrive": 2.25, "kickAmp": 0.54,
            "rumbleSend": 0.90, "rumbleAmt": 0.56, "rumbleLp": 138.0, "rumbleDrive": 2.4,
            "breakMain": "amen", "breakAlt": "rawcln", "breakAmp": 0.0, "useBreaks": False,
            "jpTime": 3.5, "jpMix": 0.54, "dubFb": 0.54, "dubMix": 0.48, "width": 0.80,
        }
    if vid == "y4":
        # Y4: SCHRANZ JUNGLE 158 — 158 BPM Industrial Hard Techno x 90s Jungle Breaks, Hoovers & Reese!
        return {
            "id": "y4", "mode": "schranz_jungle", "bpm": 158.0,
            "title": "Y4 — Schranz Jungle 158 (Industrial Hard Techno × 90s Jungle)",
            "kickPitch": 50.0, "kickDecay": 0.16, "kickDrive": 2.20, "kickAmp": 0.56,
            "rumbleSend": 0.55, "rumbleAmt": 0.42, "rumbleLp": 130.0, "rumbleDrive": 2.1,
            "breakMain": "sdstck", "breakAlt": "amen", "breakAmp": 0.74, "useBreaks": True,
            "jpTime": 3.4, "jpMix": 0.52, "dubFb": 0.54, "dubMix": 0.48, "width": 0.92,
        }
    raise ValueError(vid)

# ---------------------------------------------------------------- NON-REPETITIVE EVOLVING SCORE BUILDER
def build_sc_script(spec, osc_path):
    mode = spec["mode"]
    bpm = spec["bpm"]
    beat = 60.0 / bpm
    step = beat / 4.0
    sub32 = beat / 8.0
    bar_sec = 4.0 * beat

    buf_map = {"kick909": 0, "clap1": 1}
    buf_files = [
        (0, SMETA["kick909"].replace("\\", "/")),
        (1, SMETA["clap1"].replace("\\", "/")),
    ]
    next_b = 2
    for bk in ("amen", "rawcln", "sdstck", "plead"):
        buf_map[f"brk:{bk}"] = next_b
        buf_files.append((next_b, SMETA[bk]["file"].replace("\\", "/")))
        next_b += 1

    events = []
    def add_synth(t, sdef, group=10, **kwargs):
        if t < 0.008 or t > TARGET_DURATION - 0.15:
            return
        args = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def fire_kick(t, amp_mul=1.0, rumble_mul=1.0):
        add_synth(t, "kickHard", 10, out=30, kickBus=34, rumbleBus=36, buf=0,
                  pitchHz=spec["kickPitch"], decay=spec["kickDecay"],
                  amp=spec["kickAmp"] * amp_mul, drive=spec["kickDrive"],
                  clickAmp=0.72, rumbleSend=spec["rumbleSend"] * rumble_mul)

    def fire_hat(t, open_hat=False, amp=0.42, pan=0.0):
        add_synth(t, "hat909", 10, out=30, drumWet=32,
                  dur=step * 1.45 if open_hat else 0.042, amp=amp,
                  hpHz=5800.0 if open_hat else 7000.0, bpHz=9000.0 if open_hat else 10200.0,
                  metalMix=0.62 if open_hat else 0.45, pan=pan, revSend=0.22 if open_hat else 0.10)

    def fire_ride(t, amp=0.28, pan=0.20):
        add_synth(t, "hat909", 10, out=30, drumWet=32, dur=step * 1.15, amp=amp,
                  hpHz=5200.0, bpHz=7600.0, metalMix=0.82, pan=pan, revSend=0.26)

    def fire_clap(t, amp=0.52, pan=0.0, rev=0.32):
        add_synth(t, "clapHard", 10, out=30, drumWet=32, buf=1, amp=amp, rate=1.0, revSend=rev, pan=pan)

    def fire_slice(t, bkey, sl_idx, dur, amp, r0=1.0, r1=None, pan=0.0, rev=0.24, dub=0.0, reverse=0, hp=190.0):
        bi = SMETA[bkey]
        br = bpm / bi["bpm"]
        add_synth(t, "breakTechnoSlice", 10, out=30, drumWet=32, dubBus=12, buf=buf_map[f"brk:{bkey}"],
                  startFrac=(sl_idx % (16 * bi["bars"])) / (16.0 * bi["bars"]),
                  rateStart=br * r0, rateEnd=br * (r0 if r1 is None else r1),
                  dur=dur, amp=amp, hpHz=hp, lpHz=12600.0, grit=1.48, pan=pan, revSend=rev, dubSend=dub, reverse=reverse)

    # ================================================================
    # SECTION 1: WAREHOUSE INTRO (0.85s -> 4.467s Flash #1!)
    # ================================================================
    intro_bars = 2
    t_intro0 = T_DROP1 - intro_bars * bar_sec
    add_synth(T_SIGIL, "warehouseRiser", 10, out=4, wetBus=10, dur=T_DROP1 - T_SIGIL, amp=0.22, fStart=260.0, fEnd=5400.0)
    add_synth(T_SIGIL, "warehousePad", 10, out=4, wetBus=10, midi=57.0, dur=T_DROP1 - T_SIGIL, atk=0.40, rel=0.85, amp=0.30, cf=0.40, pan=-0.18)
    add_synth(T_SIGIL + 0.12, "warehousePad", 10, out=4, wetBus=10, midi=64.0, dur=T_DROP1 - T_SIGIL - 0.12, atk=0.45, rel=0.85, amp=0.24, cf=0.44, pan=0.18)

    for ib in range(intro_bars):
        tb = t_intro0 + ib * bar_sec
        for st in range(16):
            ts = tb + st * step
            if ts < 0.2 or ts >= T_DROP1 - 0.02:
                continue
            u = (ts - t_intro0) / max(0.1, T_DROP1 - t_intro0)
            if st % 4 == 0 and not (ib == intro_bars - 1 and st >= 12):
                fire_kick(ts, amp_mul=0.64 + 0.22 * u, rumble_mul=0.55)
            if st % 4 == 2:
                fire_hat(ts, open_hat=True, amp=0.24 + 0.14 * u, pan=0.10)
            # Teaser evolving acid / hoover riff rising into Flash #1!
            if st in (0, 3, 6, 8, 10, 14):
                m_t = [45, 46, 48, 45, 52, 50][[0, 3, 6, 8, 10, 14].index(st)]
                if mode in ("acidcore", "crossbreed"):
                    add_synth(ts, "acidHard", 10, out=4, wetBus=10, dubBus=12, midiStart=m_t, midiEnd=m_t, dur=step * 0.95,
                              amp=0.34 + 0.12 * u, cfBase=0.16 + 0.22 * u, cfPeak=0.46 + 0.20 * u, reson=0.72)
                else:
                    add_synth(ts, "hooverLead", 10, out=4, wetBus=10, dubBus=12, midiStart=m_t + 12, midiEnd=m_t + 12, dur=step * 0.95,
                              amp=0.30 + 0.12 * u, cfBase=0.18 + 0.22 * u, cfPeak=0.48 + 0.20 * u)
            if ib == intro_bars - 1 and st >= 12:
                if spec["useBreaks"]:
                    fire_slice(ts, spec["breakAlt"], 4, step * 0.95, spec["breakAmp"] * (0.65 + 0.09 * (st - 12)),
                               r0=1.0 + 0.06 * (st - 12), pan=-0.18 + 0.12 * (st - 12), dub=0.35)
                else:
                    fire_clap(ts, amp=0.42 + 0.06 * (st - 12), pan=-0.14 + 0.10 * (st - 12))

    # ================================================================
    # EVOLVING 4-BAR / 8-BAR HARD TECHNO MELODIC & ACID BANKS (ZERO 1-BAR BOREDOM!)
    # ================================================================
    # 4-bar evolving Dark Berlin Trance / Hard Techno riff (Y3 & Y1 Act III)
    # Bar 0: Am Phrygian stalk | Bar 1: climbs to E-F-E | Bar 2: shifts to F/G lift | Bar 3: dramatic descending turn into Am!
    trance_lead_4bar = [
        [57, 0,  60, 0,   64, 0,  65, 64,  0,  60, 58, 0,   57, 0,  64, 0 ],
        [57, 0,  64, 0,   65, 0,  67, 65,  0,  64, 60, 0,   62, 0,  60, 58],
        [53, 0,  57, 0,   60, 0,  64, 60,  0,  62, 64, 0,   67, 0,  64, 0 ],
        [69, 0,  67, 65,  64, 0,  60, 0,   58, 0,  60, 58,  57, 64, 60, 57],
    ]
    # 4-bar evolving 32/64-step TB-303 Acid composition (Y2 Acidcore & Y1 Act I)
    acid_4bar = [
        [45, 45, 57, 45,  46, 45, 52, 45,  48, 45, 57, 48,  52, 50, 48, 46],
        [45, 57, 45, 48,  52, 45, 58, 57,  52, 48, 45, 57,  60, 57, 52, 48],
        [41, 41, 53, 41,  45, 41, 48, 45,  43, 43, 55, 43,  46, 48, 50, 52],
        [45, 57, 60, 57,  58, 57, 52, 48,  45, 46, 48, 52,  57, 58, 60, 57],
    ]
    # 4-bar evolving Hardcore Hoover / Prodigy-style riff (Y4 Schranz Jungle & Y1)
    hoover_4bar = [
        [57, 0,  0,  57,  0,  0,  58, 0,   0,  57, 60, 0,   64, 0,  60, 0 ],
        [57, 0,  0,  58,  0,  60, 0,  64,  65, 0,  64, 0,   60, 58, 57, 0 ],
        [53, 0,  0,  57,  0,  0,  60, 0,   55, 0,  58, 0,   62, 0,  60, 58],
        [57, 0,  64, 0,   65, 64, 60, 0,   58, 0,  60, 58,  57, 0,  52, 0 ],
    ]
    rave_chords_4bar = [
        (57, 60, 64, 69),  # Am
        (58, 62, 65, 70),  # Bb (Phrygian menace)
        (53, 57, 60, 67),  # Fmaj9
        (52, 55, 59, 64),  # Em
    ]
    bass_roots_4bar = [33.0, 34.0, 29.0, 31.0]  # A -> Bb -> F -> G (evolving dark rave progression!)

    # ================================================================
    # HELPER: RENDER EVOLVING HARD TECHNO / BREAKCORE ACT!
    # Notice: Act III runs NATURALLY straight through to T_VICTORY (~29.8s) with a real DJ
    # last-bar pullback & cavernous impact — ZERO literal 4-node / 5-chord Mickey-Mousing!
    # ================================================================
    def render_act(t_start, t_end, is_act3=False):
        n_bars = int(math.ceil((t_end - t_start) / bar_sec))
        max_t = (T_VICTORY - 0.04) if is_act3 else (T_BASTION - 0.04)

        for b_idx in range(n_bars):
            tb = t_start + b_idx * bar_sec
            if tb >= max_t:
                break
            bar4 = b_idx % 4
            act_b = 1.08 if is_act3 else 1.00
            is_last_act1 = (not is_act3) and (tb + bar_sec >= T_BASTION - 0.10)
            is_last_act3 = is_act3 and (tb + bar_sec >= T_VICTORY - 0.25)

            # In Y2 Acidcore: every 4th bar (bar4 == 3) in Act III fractures into a PURE BREAKCORE AMEN BAR (kick drops out!)
            is_breakcore_fracture = (mode == "acidcore") and (bar4 == 3) and (is_act3 or b_idx >= 3)
            # Classic Berlin bar-4 fake-out: drop kick on beats 3-4 of bar4==3 (or last 2 beats before Bastion/Victory!)
            kick_drop_half = (bar4 == 3 and not is_breakcore_fracture) or is_last_act1 or is_last_act3

            ch = rave_chords_4bar[bar4]
            b_root = bass_roots_4bar[bar4]
            tr_row = trance_lead_4bar[bar4]
            ac_row = acid_4bar[bar4]
            hv_row = hoover_4bar[bar4]

            # Evolving filter brightness across each 4-bar phrase!
            phrase_open = [0.0, 0.06, 0.12, 0.18][bar4] + (0.08 if is_act3 else 0.0)

            # High dark warehouse pad swells on bar 2 of Act III for emotional lift!
            if is_act3 and bar4 in (0, 2) and not is_last_act3:
                d_p = min(bar_sec * 1.9, max_t - tb)
                if d_p > 0.4:
                    p_m = 69.0 if bar4 == 0 else 72.0
                    add_synth(tb, "warehousePad", 10, out=4, wetBus=10, midi=p_m, dur=d_p, atk=0.35, rel=0.80,
                              amp=0.28 if mode == "dark_trance" else 0.20, cf=0.52, pan=-0.22 if bar4 == 0 else 0.22)

            # Breakbeat chop patterns that evolve bar-by-bar!
            b_pats = [
                [0,1,2,3, 4,5,6,7, 8,9,10,11, 12,13,14,15],
                [0,1,4,3, 4,5,6,7, 8,10,11,4, 12,13,14,7],
                [0,1,2,3, 4,7,6,4, 10,11,4,7, 12,4,14,15],
                [0,0,4,7, 4,5,10,4, 8,10,4,12, 4,4,14,4],
            ]
            smap = b_pats[(b_idx + (1 if is_act3 else 0)) % len(b_pats)]

            for st in range(16):
                ts = tb + st * step
                if ts >= max_t:
                    break
                # Clean 2-beat warehouse breath right before Dark Bastion!
                if is_last_act1 and st >= 12:
                    continue

                # --------------------------------------------------------
                # A. 4-ON-THE-FLOOR HARD TECHNO KICK + 909 PERCUSSION LAYERS
                # --------------------------------------------------------
                if (st % 4 == 0) and (not is_breakcore_fracture):
                    if not (kick_drop_half and st >= 12):
                        fire_kick(ts, amp_mul=act_b, rumble_mul=1.08 if is_act3 else 0.92)
                # Aggressive Berlin ghost kick on step 14 of bar 2!
                if (bar4 == 1) and is_act3 and (st == 14) and (not is_breakcore_fracture):
                    fire_kick(ts, amp_mul=0.72, rumble_mul=0.35)

                # Offbeat 909 open hat (opens up as phrase evolves!)
                if (st % 4 == 2) and (not is_breakcore_fracture):
                    fire_hat(ts, open_hat=True, amp=(0.40 if not is_act3 else 0.46), pan=0.12)
                # Evolving 16th closed hat & metallic 909 ride (enters on bar 2+ & Act III!)
                if (not is_breakcore_fracture) and (st % 2 == 1):
                    fire_hat(ts, open_hat=False, amp=(0.24 if st % 4 == 3 else 0.16) * act_b, pan=-0.14)
                if (is_act3 or bar4 >= 2) and (st % 2 == 0) and (not is_breakcore_fracture):
                    fire_ride(ts, amp=(0.26 if st % 4 == 2 else 0.18) * act_b, pan=0.22)

                # Clap on 2 & 4 (plus accelerating tension clap on last 4 steps of bar4==3!)
                if st in (4, 12) and (not is_breakcore_fracture):
                    fire_clap(ts, amp=0.50 * act_b, pan=-0.06, rev=0.30)
                if kick_drop_half and st >= 12 and (not spec["useBreaks"]):
                    fire_clap(ts, amp=0.46 + 0.06 * (st - 12), pan=-0.18 + 0.12 * (st - 12), rev=0.40)

                # Industrial metallic warehouse clang on bar 2/3/4 offbeats!
                if (bar4 in (1, 2, 3) or is_act3) and st in (3, 11) and (not is_breakcore_fracture):
                    add_synth(ts, "metalClang", 10, out=30, drumWet=32, freq=340.0 if st == 3 else 460.0,
                              decay=0.16, amp=0.36 * act_b, pan=-0.30 if st == 3 else 0.30, revSend=0.48)

                # --------------------------------------------------------
                # B. SLICED JUNGLE / BREAKCORE LAYER (Y1, Y2, Y4!)
                # --------------------------------------------------------
                if spec["useBreaks"]:
                    b_main, b_alt = spec["breakMain"], spec["breakAlt"]
                    b_amp = spec["breakAmp"] * (1.08 if is_act3 else 0.92)
                    # On Y2 Acidcore: ONLY fire breaks on bar4==2 (tease) and bar4==3 (FULL BREAKCORE FRACTURE!) + Act III!
                    run_break = (
                        (mode in ("crossbreed", "schranz_jungle"))
                        or is_breakcore_fracture
                        or (mode == "acidcore" and is_act3 and bar4 in (1, 2, 3))
                    )
                    if run_break:
                        # 32nd-note Breakcore snare rush on steps 12..15 of bar4==3 or final bar!
                        if (is_breakcore_fracture or (is_act3 and bar4 == 3) or is_last_act3) and st == 12:
                            n_rat = 8 if mode != "schranz_jungle" else 6
                            dt_r = (4.0 * step) / n_rat
                            for ri in range(n_rat):
                                tr = ts + ri * dt_r
                                if tr < max_t:
                                    u = ri / float(max(1, n_rat - 1))
                                    semi = (-2.0 + 9.0 * u) if (b_idx % 2 == 0) else (6.0 - 10.0 * u)
                                    fire_slice(tr, b_alt, 4 if ri % 3 != 2 else 12, dt_r * 1.05,
                                               b_amp * (0.82 + 0.22 * u), r0=2.0 ** (semi / 12.0),
                                               pan=-0.42 + 0.84 * (ri % 2), rev=0.36, dub=0.45 if ri == n_rat - 1 else 0.0,
                                               hp=120.0 if is_breakcore_fracture else 190.0)
                        elif not ((is_breakcore_fracture or (is_act3 and bar4 == 3) or is_last_act3) and st > 12):
                            sl = smap[st]
                            use_b = b_alt if (is_breakcore_fracture or (st >= 8 and (bar4 % 2 == 1 or is_act3))) else b_main
                            # HPF at 210 Hz when layered over 4x4 kick (zero sub clash!), full punch 115 Hz on fracture bar!
                            hp_cut = 115.0 if is_breakcore_fracture else 210.0
                            p_semi = 2.0 if (is_act3 and st in (6, 13) and mode == "schranz_jungle") else 0.0
                            # Reverse snare suction into bar 2 & bar 4!
                            if st == 14 and bar4 in (0, 2) and is_act3:
                                fire_slice(ts, b_alt, 5, step * 1.9, b_amp * 0.85, r0=0.95, r1=1.18,
                                           pan=0.0, rev=0.42, dub=0.40, reverse=1, hp=hp_cut)
                            else:
                                fire_slice(ts, use_b, sl, min(step * 1.10, max_t - ts),
                                           b_amp * (1.05 if st in (4, 12) else 0.84),
                                           r0=2.0 ** (p_semi / 12.0), pan=-0.12 if st % 4 == 2 else (0.12 if st % 4 == 3 else 0.0),
                                           rev=0.28 if st in (4, 12) else 0.18, dub=0.44 if (st == 12 and bar4 == 1) else 0.0,
                                           hp=hp_cut)

                # --------------------------------------------------------
                # C. EVOLVING HARD TECHNO MELODIES, ACID, HOOVERS & REESE!
                # --------------------------------------------------------
                if mode == "crossbreed":
                    # Act I: evolving 4-bar Acid + Hoover call-and-response | Act III: soaring 4-bar Dark Trance Lead!
                    if not is_act3:
                        n_ac = ac_row[st]
                        if st % 2 == 0 or st in (3, 11, 15):
                            add_synth(ts, "acidHard", 10, out=4, wetBus=10, dubBus=12,
                                      midiStart=ac_row[(st - 1) % 16], midiEnd=n_ac, glide=0.028, dur=step * 1.05,
                                      amp=0.38, cfBase=0.20 + phrase_open, cfPeak=0.58 + phrase_open, reson=0.72, pan=-0.18)
                        n_hv = hv_row[st]
                        if n_hv > 0 and bar4 >= 1:
                            add_synth(ts, "hooverLead", 10, out=4, wetBus=10, dubBus=12, midiStart=n_hv, midiEnd=n_hv,
                                      dur=step * 1.45, amp=0.34, cfBase=0.28 + phrase_open, cfPeak=0.58, pan=0.20)
                    else:
                        n_tr = tr_row[st]
                        if n_tr > 0:
                            add_synth(ts, "hooverLead", 10, out=4, wetBus=10, dubBus=12, midiStart=n_tr, midiEnd=n_tr,
                                      dur=step * 1.55, amp=0.44, cfBase=0.34 + phrase_open, cfPeak=0.66, pan=-0.14 if st % 4 < 2 else 0.14)
                        if st in (0, 6, 12):
                            add_synth(ts, "raveChord", 10, out=4, wetBus=10, dubBus=12,
                                      m0=ch[0], m1=ch[1], m2=ch[2], m3=ch[3], dur=step * 1.5, amp=0.30,
                                      cfBase=0.26 + phrase_open, cfPeak=0.58, pan=0.22 if st == 6 else -0.22)

                elif mode == "acidcore":
                    # True 4-bar evolving TB-303 Acid Lead + rolling sub chug + Act III Warehouse Rave Chords!
                    if st % 4 in (2, 3) and (not is_breakcore_fracture):
                        add_synth(ts, "technoReese", 10, out=20, midiStart=b_root, midiEnd=b_root, dur=step * 0.95,
                                  amp=0.44 * act_b, reese=0.45, cfBase=0.16, cfPeak=0.34)
                    n_ac = ac_row[st] + (12 if (is_act3 and bar4 in (1, 3) and st in (2, 10, 14)) else 0)
                    acc = 1 if st in (0, 2, 6, 10, 12, 14) else 0
                    add_synth(ts, "acidHard", 10, out=4, wetBus=10, dubBus=12,
                              midiStart=ac_row[(st - 1) % 16], midiEnd=n_ac, glide=0.032 if acc else 0.012,
                              dur=step * (1.28 if acc else 0.82), amp=(0.48 if acc else 0.32) * act_b,
                              cfBase=0.24 + phrase_open, cfPeak=(0.74 if acc else 0.46), reson=0.78, drive=2.45,
                              pan=-0.16 if st % 2 == 0 else 0.16)
                    if (is_act3 or bar4 == 2) and st in (0, 6, 11):
                        add_synth(ts, "raveChord", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch[0], m1=ch[1], m2=ch[2], m3=ch[3], dur=step * 1.5, amp=0.32 * act_b,
                                  cfBase=0.28 + phrase_open, cfPeak=0.62, pan=0.24 if st == 6 else -0.22)

                elif mode == "dark_trance":
                    # Pure Evolving Hard Techno: 4-bar Berlin Dark-Trance Lead + Rave Chord Counter-Stabs + Rolling Sub!
                    if st % 4 in (1, 2, 3):
                        add_synth(ts, "technoReese", 10, out=20, midiStart=b_root, midiEnd=b_root, dur=step * 0.85,
                                  amp=0.40 * act_b, reese=0.50, cfBase=0.15, cfPeak=0.32)
                    n_tr = tr_row[st]
                    if n_tr > 0:
                        # Shifts up +12st shimmering octave lead on bars 2-3 of Act III!
                        oct_up = 12 if (is_act3 and bar4 in (1, 3) and st >= 8) else 0
                        add_synth(ts, "hooverLead", 10, out=4, wetBus=10, dubBus=12,
                                  midiStart=n_tr + oct_up, midiEnd=n_tr + oct_up, dur=step * 1.45,
                                  amp=0.44 * act_b, cfBase=0.26 + phrase_open, cfPeak=0.64,
                                  pan=-0.18 if st % 4 < 2 else 0.18)
                    if st in (0, 6, 12) and (is_act3 or bar4 in (1, 3)):
                        add_synth(ts, "raveChord", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch[0], m1=ch[1], m2=ch[2], m3=ch[3], dur=step * 1.55, amp=0.34 * act_b,
                                  cfBase=0.24 + phrase_open, cfPeak=0.60, pan=0.24 if st == 6 else -0.24)

                elif mode == "schranz_jungle":
                    # 158 BPM Industrial Hard Techno x 90s Jungle: Snarling Reese + Evolving Prodigy Hoover Riff!
                    if st in (0, 6, 10):
                        b_next = bass_roots_4bar[(bar4 + 1) % 4] if st == 10 else b_root
                        add_synth(ts, "technoReese", 10, out=20, midiStart=b_root, midiEnd=b_next, glide=0.05,
                                  dur=step * (4.5 if st == 0 else 3.2), amp=0.50 * act_b, reese=0.72,
                                  cfBase=0.18 + phrase_open * 0.5, cfPeak=0.46, reson=0.38, drive=2.1)
                    n_hv = hv_row[st]
                    if n_hv > 0:
                        add_synth(ts, "hooverLead", 10, out=4, wetBus=10, dubBus=12,
                                  midiStart=n_hv, midiEnd=n_hv, dur=step * 1.45, amp=0.44 * act_b,
                                  cfBase=0.30 + phrase_open, cfPeak=0.66, pan=-0.20 if st % 4 < 2 else 0.20)
                    if is_act3 and st in (0, 6, 12):
                        add_synth(ts, "raveChord", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch[0], m1=ch[1], m2=ch[2], m3=ch[3], dur=step * 1.4, amp=0.32,
                                  cfBase=0.30 + phrase_open, cfPeak=0.62, pan=0.22 if st == 6 else -0.22)

    render_act(T_DROP1, T_BASTION, is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = HAUNTING WAREHOUSE BREAKDOWN & BUILD (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - bar_sec
    add_synth(T_BASTION + 0.04, "raveChord", 10, out=4, wetBus=10, dubBus=12,
              m0=57, m1=60, m2=64, m3=71, dur=2.2, atk=0.22, rel=1.1, amp=0.44,
              cfBase=0.24, cfPeak=0.48, wetSend=1.20, dubSend=0.95)
    add_synth(T_BASTION + 0.08, "warehousePad", 10, out=4, wetBus=10, midi=69.0, dur=t_inh - T_BASTION + 0.5,
              atk=0.38, rel=0.90, amp=0.40, cf=0.46, pan=-0.20)
    add_synth(T_BASTION + 0.22, "warehousePad", 10, out=4, wetBus=10, midi=76.0, dur=t_inh - T_BASTION + 0.3,
              atk=0.42, rel=0.90, amp=0.34, cf=0.52, pan=0.20)
    # Ghostly filtered acid whisper during Dark Bastion so it breathes organically!
    for bi in range(8):
        tb_w = T_BASTION + 0.20 + bi * ((t_inh - T_BASTION - 0.25) / 8.0)
        nw = [45, 48, 52, 57, 52, 48, 46, 45][bi]
        add_synth(tb_w, "acidHard", 10, out=4, wetBus=10, dubBus=12, midiStart=nw, midiEnd=nw,
                  dur=0.18, amp=0.24, cfBase=0.14 + 0.03 * bi, cfPeak=0.34, reson=0.68, pan=-0.24 + 0.48 * (bi % 2), wetSend=1.15, dubSend=0.85)

    # Tension Build-Up (t_inh -> 17.367s)
    build_dur = T_DROP2 - t_inh
    add_synth(t_inh, "warehouseRiser", 10, out=4, wetBus=10, dur=build_dur, amp=0.34, fStart=340.0, fEnd=7600.0)
    roll_times = (
        [t_inh + i * (build_dur / 8.0) for i in range(4)] +
        [t_inh + build_dur * 0.5 + i * (build_dur / 16.0) for i in range(4)] +
        [t_inh + build_dur * 0.75 + i * (build_dur / 32.0) for i in range(8)]
    )
    for ri, tr in enumerate(roll_times):
        u = ri / float(max(1, len(roll_times) - 1))
        if spec["useBreaks"]:
            fire_slice(tr, spec["breakAlt"], 4, (build_dur / 16.0) * (1.0 if ri < 8 else 0.55),
                       spec["breakAmp"] * (0.48 + 0.46 * u), r0=2.0 ** ((u * 5.0) / 12.0),
                       pan=-0.26 + 0.52 * (ri % 2), rev=0.38, dub=0.35 if ri == len(roll_times) - 1 else 0.0, hp=140.0)
        else:
            add_synth(tr, "clapHard", 10, out=30, drumWet=32, buf=1, amp=0.34 + 0.34 * u,
                      rate=0.95 + 0.25 * u, revSend=0.34, pan=-0.18 + 0.36 * (ri % 2))
        if ri % 2 == 0:
            add_synth(tr, "acidHard", 10, out=4, wetBus=10, dubBus=12, midiStart=45.0, midiEnd=45.0 + 12.0 * u,
                      dur=0.12, amp=0.36 + 0.18 * u, cfBase=0.22 + 0.46 * u, cfPeak=0.72, reson=0.78, drive=2.4)

    # ================================================================
    # SECTION 3: ACT III = CONTINUOUS EVOLVING CLIMAX STRAIGHT TO NATURAL WAREHOUSE OUTRO!
    # (Zero on-the-nose 4-node/5-chord stinger! Rides naturally to 29.817s & washes cleanly into cavern dub tail!)
    # ================================================================
    render_act(T_DROP2, T_VICTORY, is_act3=True)

    # Natural Final Warehouse Impact (29.817s) -> Long cavernous dub/reverb wash fading cleanly to exact silence by 33.9s!
    fire_kick(T_VICTORY, amp_mul=1.16, rumble_mul=1.35)
    fire_clap(T_VICTORY, amp=0.58, rev=0.72)
    add_synth(T_VICTORY, "raveChord", 10, out=4, wetBus=10, dubBus=12,
              m0=57, m1=60, m2=64, m3=71, dur=2.0, atk=0.008, rel=1.4, amp=0.46,
              cfBase=0.30, cfPeak=0.62, reson=0.38, wetSend=1.30, dubSend=1.15)
    add_synth(T_VICTORY, "warehousePad", 10, out=4, wetBus=10, midi=69.0, dur=2.4, atk=0.06, rel=1.3, amp=0.36, cf=0.48, pan=0.0)
    add_synth(T_VICTORY, "technoReese", 10, out=20, midiStart=33.0, midiEnd=33.0, dur=2.2, amp=0.48, reese=0.40, cfBase=0.14, cfPeak=0.28)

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
        f"    scoreList.add([0.005, [\\s_new, \\hardWarehouseRack, 100, 0, 20, "
        f"\\rumbleAmt, {spec['rumbleAmt']}, \\rumbleLp, {spec['rumbleLp']}, \\rumbleDrive, {spec['rumbleDrive']}, "
        f"\\jpTime, {spec['jpTime']}, \\jpMix, {spec['jpMix']}, "
        f"\\dubTime, {step * 3.0:.4f}, \\dubFb, {spec['dubFb']}, \\dubMix, {spec['dubMix']}, "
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

# ---------------------------------------------------------------- 64-BIT WAREHOUSE MASTERING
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
        biquad_sos("highpass", 28.0, 0.707, 0.0, sr),
        biquad_sos("peaking", 270.0, 0.85, -3.0, sr),
        biquad_sos("peaking", 1300.0, 0.75, 1.4, sr),
        biquad_sos("peaking", 3400.0, 0.78, 1.6, sr),
        biquad_sos("highshelf", 7600.0, 0.70, 2.0, sr),
    ])
    y[:, 0] = sosfilt(sos, y[:, 0])
    y[:, 1] = sosfilt(sos, y[:, 1])

    i0, i1 = int(T_DROP2 * sr), min(len(y), int(T_VICTORY * sr))
    cl_rms = math.sqrt(float(np.mean(y[i0:i1] ** 2)) + 1e-12)
    gain = min(6.0, max(0.20, (10.0 ** (-10.2 / 20.0)) / cl_rms))
    y *= gain

    ceil = 10.0 ** (-0.8 / 20.0)
    win = int(0.005 * sr)
    peak_env = np.maximum(np.abs(y[:, 0]), np.abs(y[:, 1]))
    la_peak = maximum_filter1d(peak_env, size=win, origin=-(win // 2))
    target_g = np.where(la_peak > ceil, ceil / (la_peak + 1e-12), 1.0)
    gr = np.ones_like(target_g)
    g_cur = 1.0
    rel_c = math.exp(-1.0 / (0.050 * sr))
    atk_c = math.exp(-1.0 / (0.0018 * sr))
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
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["y1", "y2", "y3", "y4"]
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
