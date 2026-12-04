#!/usr/bin/env python3
"""
Rihwan House — Hard Techno, Detroit Techno & Tech House Suite (X1..X5)

A complete palette-cleanser built on our SuperCollider 3.14.1 + Mutable Instruments
Eurorack (MiRipples, MiPlaits, MiClouds) + Eventide (JPverb, Greyhole) + real 909/clap
rig — ZERO gamelan, ZERO breakbeats, 100% pure 4-on-the-floor club architecture
synced cleanly to the 36.57s video act landmarks (Key of A minor, exact silence >33.9s):

  X1: Berghain Rumble (Hard Techno / Industrial, 148.0 BPM)
      True Berlin kick-reverb-LPF-sidechain rumble, saturated 909 4x4, crisp offbeat 909
      open hats, metallic industrial ride & raw Phrygian rave/acid stabs.
  X2: Warehouse Acid 909 (Hard Acid Techno, 144.0 BPM)
      Relentless 909 4x4 + sub chug, screaming high-resonance 16-step TB-303 acid line
      (MiRipples) + anthemic 90s warehouse minor rave chord stabs in Act III.
  X3: Belle Isle Strings (Classic Detroit Techno, 132.0 BPM)
      Derrick May / Carl Craig / Underground Resistance spirit: punchy 909 + classic
      Detroit ride cymbal, swung funk-machine SH-101 bass, dubby Juno minor-9th stabs &
      soaring soulful Detroit synth-strings.
  X4: Transmat 313 (Deep Hypnotic Detroit / Dub Techno, 130.0 BPM)
      Jeff Mills / Basic Channel minimalism: jacking 909 groove, hypnotic 3-against-4
      polyrhythmic metallic synth motif, deep sub pulse & spiraling Greyhole dub chords.
  X5: Dirtybird Groove (Modern Tech House, 126.0 BPM)
      Swung 57% club pocket: tight round kick, bouncy syncopated Tech House sub-bassline,
      crisp shakers/hats, tribal conga/tom groove, M1 house organ stabs & cheeky formant hooks.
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
T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417]
T_VICTORY = 29.817

# ---------------------------------------------------------------- SUPERCOLLIDER CLUB SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. CLUB 909 KICK (Tight punchy analog sub + crisp 909 beater click + optional Berlin rumble send!)
SynthDef(\kickClub, { |out=30, kickBus=34, rumbleBus=36, buf=0, pitchHz=48.0, decay=0.18,
    amp=0.58, drive=1.25, clickAmp=0.68, rumbleSend=0.0|
    var smp, fEnv, subBody, bodyEnv, click, raw, sat, sig;
    smp = PlayBuf.ar(2, buf, BufRateScale.kr(buf)).sum * 0.5;
    fEnv = EnvGen.kr(Env([pitchHz * 3.8, pitchHz * 1.22, pitchHz], [0.015, 0.055], \exp));
    bodyEnv = EnvGen.kr(Env.perc(0.002, decay, 1.0, -4.0), doneAction: 2);
    subBody = SinOsc.ar(fEnv) * bodyEnv;
    click = HPF.ar(smp, 160) * EnvGen.kr(Env.perc(0.001, 0.052)) * clickAmp;
    raw = (subBody * 0.72) + (LPF.ar(smp, 180) * 0.32) + click;
    sat = Select.ar(drive > 1.05, [raw, (raw * drive).tanh * (1.14 / drive.sqrt)]);
    sig = HPF.ar(sat, 32) * amp;
    Out.ar(out, sig ! 2);
    Out.ar(kickBus, sig ! 2);
    Out.ar(rumbleBus, (sig * rumbleSend) ! 2);
}).asBytes;

// 2. AUTHENTIC TR-909 METALLIC HI-HAT & DETROIT RIDE CYMBAL (Crisp club cut!)
SynthDef(\hat909, { |out=30, drumWet=32, dur=0.06, amp=0.58, hpHz=5800, bpHz=9000,
    metalMix=0.58, pan=0.0, revSend=0.16|
    var freqs, oscs, noise, env, sig;
    freqs = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0] * 1.45;
    oscs = Mix(Pulse.ar(freqs, 0.5)) * 0.34;
    noise = WhiteNoise.ar(0.95);
    env = EnvGen.kr(Env.perc(0.0015, dur, 1.0, -3.6), doneAction: 2);
    sig = (oscs * metalMix) + (noise * (1.0 - metalMix));
    sig = HPF.ar(BPF.ar(sig, bpHz, 1.5) + (HPF.ar(sig, hpHz) * 0.78), hpHz * 0.80);
    sig = Pan2.ar(sig * env * amp * 1.45, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 3. TR-909 / CLUB CLAP (Punchy stereo club snap!)
SynthDef(\clapClub, { |out=30, drumWet=32, buf=1, amp=0.68, rate=1.0, revSend=0.30, pan=0.0|
    var smp, nEnv, snap, env, sig;
    smp = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf));
    nEnv = EnvGen.ar(Env([0,1,0.15,1,0.15,1,0], [0.002,0.009,0.002,0.009,0.002,0.11], \lin));
    snap = BPF.ar(WhiteNoise.ar(0.85), 1550, 0.85) * nEnv * 0.58;
    env = EnvGen.kr(Env.linen(0.001, 0.22, 0.14), doneAction: 2);
    sig = HPF.ar(LPF.ar((smp * 1.05) + (snap ! 2), 10800), 320);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp * 1.35;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 4. ANALOG CLUB PERCUSSION: TECH HOUSE CONGA / DETROIT TOM / RIMSHOT / INDUSTRIAL CLANG
SynthDef(\clubPerc, { |out=30, drumWet=32, freqStart=220.0, freqEnd=135.0, decay=0.14,
    amp=0.58, mode=0, pan=0.0, revSend=0.26|
    var fEnv, body, click, rim, clang, env, sig;
    fEnv = EnvGen.kr(Env([freqStart, freqEnd], [0.025], \exp));
    env = EnvGen.kr(Env.perc(0.0015, decay, 1.0, -4.2), doneAction: 2);
    body = SinOsc.ar(fEnv) + (SinOsc.ar(fEnv * 2.02) * 0.22);
    click = BPF.ar(WhiteNoise.ar(0.65), freqStart * 4.0, 0.5) * EnvGen.ar(Env.perc(0.001, 0.012));
    rim = (BPF.ar(Pulse.ar(460, 0.5) + SinOsc.ar(1680), 1550, 0.6) * 0.85) + (HPF.ar(WhiteNoise.ar(0.5), 2200) * 0.5);
    clang = Mix(SinOsc.ar([freqEnd, freqEnd * 1.41, freqEnd * 2.76, freqEnd * 3.92])) * 0.45;
    clang = (clang * 2.8).tanh;
    sig = Select.ar(mode, [body + click, rim, clang]) * env * amp * 1.45;
    sig = Pan2.ar(HPF.ar(sig, 85), pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 5. BOUNCY TECH HOUSE & DETROIT FUNK-MACHINE SUB-BASS (MiRipples punchy analog bass!)
SynthDef(\clubBass, { |out=20, midiStart=33.0, midiEnd=33.0, glide=0.025, dur=0.18, amp=0.58,
    sawMix=0.35, sqMix=0.30, cfBase=0.18, cfPeak=0.38, reson=0.26, drive=1.45|
    var pit, freq, sub, saw, sq, raw, fEnv, filt, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [glide.max(0.005)], \sine));
    freq = pit.midicps;
    sub = SinOsc.ar(freq) + (SinOsc.ar(freq * 2.0) * 0.16);
    saw = Saw.ar(freq * [0.998, 1.002]).sum * 0.5;
    sq  = Pulse.ar(freq, 0.5);
    raw = (sub * 0.70) + (saw * sawMix) + (sq * sqMix);
    fEnv = EnvGen.kr(Env.perc(0.004, (dur * 0.68).clip(0.04, 0.18), 1.0, -3.5));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfPeak * fEnv)).clip(0.06, 0.85), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.003, (dur - 0.008).max(0.02), 0.045, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar(filt, 112, 0.9, 2.2), 32) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 6. SCREAMING TB-303 ACID LINE (Hard Acid Techno X1/X2 via MiRipples high-resonance ladder + drive!)
SynthDef(\acidLine, { |out=4, wetBus=10, midiStart=45.0, midiEnd=45.0, glide=0.035, dur=0.14,
    amp=0.42, cfBase=0.22, cfPeak=0.68, reson=0.72, drive=2.20, sqMix=0.30, pan=0.0, wetSend=0.58|
    var pit, freq, osc, fEnv, filt, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [glide.max(0.005)], \sine));
    freq = pit.midicps;
    osc = (Saw.ar(freq) * (1.0 - sqMix)) + (Pulse.ar(freq, 0.38) * sqMix);
    fEnv = EnvGen.kr(Env.perc(0.003, (dur * 0.75).clip(0.04, 0.18), 1.0, -4.0));
    filt = MiRipples.ar(osc, cf: (cfBase + (cfPeak * fEnv)).clip(0.06, 0.94), reson: reson, drive: drive);
    env = EnvGen.kr(Env.linen(0.002, (dur - 0.006).max(0.018), 0.04, 1.0, -3), doneAction: 2);
    sig = HPF.ar(LPF.ar((filt * 1.35).tanh, 7800), 170) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * 0.82);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 7. DETROIT JUNO / DUB TECHNO / RAVE / M1 HOUSE CHORD STAB (4-note polyphonic stab through MiRipples!)
SynthDef(\chordStab, { |out=4, wetBus=10, dubBus=12, m0=57, m1=60, m2=64, m3=67,
    dur=0.22, atk=0.004, rel=0.20, amp=0.34, style=0, cfBase=0.24, cfPeak=0.58, reson=0.34,
    pan=0.0, wetSend=0.65, dubSend=0.55|
    var notes, osc, fEnv, filt, env, sig;
    notes = [m0, m1, m2, m3];
    // Style 0: Classic Detroit Juno saw/pulse chord | Style 1: Hard Rave detuned supersaw hoover | Style 2: M1 House Organ!
    osc = Select.ar(style, [
        Mix(Saw.ar(notes.midicps * 0.998) + Pulse.ar(notes.midicps * 1.002, 0.45) * 0.5) * 0.24,
        Mix(Saw.ar(notes.midicps * 0.990) + Saw.ar(notes.midicps * 1.010) + Saw.ar((notes + 12).midicps * 0.996) * 0.45) * 0.18,
        Mix(SinOsc.ar(notes.midicps) + (SinOsc.ar(notes.midicps * 2.0) * 0.45) + (SinOsc.ar(notes.midicps * 3.0) * 0.22)) * 0.28
    ]);
    fEnv = EnvGen.kr(Env.perc(atk, (dur * 0.85).clip(0.05, 0.35), 1.0, -3.2));
    filt = MiRipples.ar(osc, cf: (cfBase + (cfPeak * fEnv)).clip(0.08, 0.94), reson: reson, drive: 1.45);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.02), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(filt, 8200), 210) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * 0.78);
    Out.ar(wetBus, sig * wetSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 8. SOULFUL DETROIT STRINGS / WAREHOUSE PAD (MiPlaits String Swarm -> MiRipples!)
SynthDef(\detroitStrings, { |out=4, wetBus=10, midi=69.0, dur=2.4, atk=0.35, rel=0.90,
    amp=0.30, cf=0.52, pan=0.0, wetSend=0.95|
    var raw1, raw2, mix, fL, fR, env, sig;
    raw1 = MiPlaits.ar(midi - 0.06, engine: 8, harm: 0.44, timbre: 0.50, morph: 0.46);
    raw2 = MiPlaits.ar(midi + 0.07, engine: 8, harm: 0.48, timbre: 0.46, morph: 0.52);
    mix = [(raw1[0] * 0.65) + (raw2[1] * 0.35), (raw2[0] * 0.65) + (raw1[1] * 0.35)];
    fL = MiRipples.ar(mix[0], cf: cf, reson: 0.20, drive: 1.10);
    fR = MiRipples.ar(mix[1], cf: (cf * 1.03).clip(0.08, 0.90), reson: 0.20, drive: 1.10);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.1), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([fL, fR], 5600), 260);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.62);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 9. JEFF MILLS HYPNOSIS BELL / TECH HOUSE VOCAL FORMANT HOOK (MiPlaits engine 2 FM or engine 3 Formant!)
SynthDef(\clubHook, { |out=4, wetBus=10, dubBus=12, midi=69.0, dur=0.16, amp=0.34,
    engine=2, harm=0.40, timbre=0.52, morph=0.36, pan=0.0, wetSend=0.62, dubSend=0.45|
    var raw, env, sig;
    raw = MiPlaits.ar(midi, engine: engine, harm: harm, timbre: timbre, morph: morph);
    env = EnvGen.kr(Env.linen(0.003, (dur - 0.006).max(0.02), 0.14, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(raw, 7600), 280);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.78);
    Out.ar(wetBus, sig * wetSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 10. CLUB WHITE-NOISE FILTER RISER (Dark Bastion build into Act III Peak Drop!)
SynthDef(\clubRiser, { |out=4, wetBus=10, dur=1.6, amp=0.26, fStart=320.0, fEnd=6800.0|
    var n, cf, sig, env;
    n = [WhiteNoise.ar(0.7), WhiteNoise.ar(0.7)];
    cf = XLine.kr(fStart, fEnd, dur);
    sig = RLPF.ar(n, cf, 0.35);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.96, dur * 0.04], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(sig, 260) * env * amp;
    Out.ar(out, sig * 0.55);
    Out.ar(wetBus, sig * 0.85);
}).asBytes;

// 11. CLUB MASTER RACK (True Berlin Kick-Reverb Rumble + Kick-Sidechained Bass/Synths + Eventide JPverb & Greyhole Dub!)
SynthDef(\clubMasterRack, { |musicBus=4, wetBus=10, dubBus=12, bassBus=20, drumBus=30, drumWet=32,
    kickBus=34, rumbleBus=36,
    rumbleAmt=0.0, rumbleLp=132.0, rumbleDrive=2.4,
    jpTime=2.8, jpDamp=0.38, jpMix=0.45, dubTime=0.28, dubFb=0.54, dubMix=0.42,
    duckMusicDepth=0.42, duckBassDepth=0.68, duckRumbleDepth=0.88, width=0.92,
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

    // Classic club pumping sidechain off the 4x4 kick!
    kickEnv = Amplitude.ar((kickIn[0] + kickIn[1]) * 0.5, 0.002, 0.095).clip(0, 1.3);
    duckM   = (1.0 - (kickEnv * duckMusicDepth * 1.9)).clip(0.36, 1.0);
    duckB   = (1.0 - (kickEnv * duckBassDepth * 2.3)).clip(0.22, 1.0);
    duckR   = (1.0 - (kickEnv * duckRumbleDepth * 2.6)).clip(0.10, 1.0);

    // AUTHENTIC BERLIN HARD TECHNO KICK RUMBLE (Kick -> Dark Hall Verb -> LPF 132Hz -> Drive -> Sidechain!)
    rumbleVerb = JPverb.ar(rumbleIn, t60: 0.95, damp: 0.72, size: 1.25, earlyDiff: 0.85, low: 1.0, mid: 0.35, high: 0.08, lowcut: 32, highcut: 380);
    rumbleSig  = HPF.ar(LPF.ar((rumbleVerb * rumbleDrive).tanh, rumbleLp), 34) * duckR * rumbleAmt;

    // Eventide JPverb dark club hall + Greyhole rhythmic dotted-8th dub echoes!
    jpv = JPverb.ar(wetIn, t60: jpTime, damp: jpDamp, size: 1.65, earlyDiff: 0.80,
                    modDepth: 0.16, modFreq: 1.0, low: 0.42, mid: 1.0, high: 0.58, lowcut: 240, highcut: 5600);
    dub = Greyhole.ar(dubIn, delayTime: dubTime, damp: 0.42, size: 1.30, diff: 0.68,
                      feedback: dubFb, modDepth: 0.14, modFreq: 0.9);
    dub = HPF.ar(LPF.ar(dub, 5200), 260);

    drumRoom = JPverb.ar(drumRevIn, t60: 0.85, damp: 0.40, size: 0.88, low: 0.18, mid: 0.92, high: 0.68, lowcut: 400, highcut: 6800);
    drums = (drumIn * 0.94) + ((drumIn * 1.26).tanh * 0.10) + (drumRoom * 0.28);

    // Lift synths, acid, chords, strings & dub echoes boldly above the tight 4x4 kick + sub!
    musicTot = (dryMusic + (jpv * jpMix) + (dub * dubMix)) * 2.15 * duckM;
    bassTot  = (bassIn * 0.80 * duckB) + (rumbleSig * 0.62);

    macroEnv = EnvGen.kr(Env(
        [0.92, 0.98, 1.00, 1.00, 0.78, 0.78, 1.08, 1.15, 1.15, 0.98, 0.98, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.14, (tInhale - tBastion - 0.14).max(0.1),
         (tDrop2 - tInhale).max(0.1), 0.04, (tVictory - tDrop2 - 0.04).max(0.1), 0.06,
         (31.2 - tVictory - 0.06).max(0.1), 2.7, 4.0],
        [\lin, \lin, \lin, \lin, \lin, \exp, \lin, \lin, \lin, \lin, \sine, \lin]
    ));

    mix = (musicTot + bassTot + drums) * macroEnv;
    mid = (mix[0] + mix[1]) * 0.5;
    side = (mix[0] - mix[1]) * 0.5 * width;
    outSig = [mid + side, mid - side];
    Out.ar(0, Limiter.ar(LeakDC.ar(outSig * 0.76), 0.94, 0.008));
}).asBytes;
'''

# ---------------------------------------------------------------- FIVE CLUB SPECS (X1..X5)
def get_spec(vid):
    if vid == "x1":
        # X1: BERGHAIN RUMBLE — Hard Techno / Industrial Schranz (148.0 BPM)
        return {
            "id": "x1", "genre": "hard_rumble", "bpm": 148.0, "swing": 0.50,
            "title": "X1 — Berghain Rumble (Hard Techno · 148 BPM)",
            "kickPitch": 49.0, "kickDecay": 0.19, "kickDrive": 2.35, "kickAmp": 0.62,
            "rumbleSend": 1.0, "rumbleAmt": 0.72, "rumbleLp": 140.0, "rumbleDrive": 2.6,
            "jpTime": 3.4, "jpMix": 0.54, "dubFb": 0.54, "dubMix": 0.46,
            "duckM": 0.40, "duckB": 0.65, "width": 0.96,
        }
    if vid == "x2":
        # X2: WAREHOUSE ACID 909 — Hard Acid Techno (144.0 BPM)
        return {
            "id": "x2", "genre": "hard_acid", "bpm": 144.0, "swing": 0.50,
            "title": "X2 — Warehouse Acid 909 (Hard Acid Techno · 144 BPM)",
            "kickPitch": 48.0, "kickDecay": 0.18, "kickDrive": 2.00, "kickAmp": 0.60,
            "rumbleSend": 0.55, "rumbleAmt": 0.42, "rumbleLp": 132.0, "rumbleDrive": 2.0,
            "jpTime": 3.0, "jpMix": 0.48, "dubFb": 0.56, "dubMix": 0.48,
            "duckM": 0.38, "duckB": 0.68, "width": 0.96,
        }
    if vid == "x3":
        # X3: BELLE ISLE STRINGS — Classic Detroit Techno (132.0 BPM)
        return {
            "id": "x3", "genre": "detroit_strings", "bpm": 132.0, "swing": 0.53,
            "title": "X3 — Belle Isle Strings (Detroit Techno · 132 BPM)",
            "kickPitch": 47.0, "kickDecay": 0.17, "kickDrive": 1.40, "kickAmp": 0.58,
            "rumbleSend": 0.0, "rumbleAmt": 0.0, "rumbleLp": 125.0, "rumbleDrive": 1.5,
            "jpTime": 3.2, "jpMix": 0.52, "dubFb": 0.58, "dubMix": 0.50,
            "duckM": 0.34, "duckB": 0.64, "width": 0.98,
        }
    if vid == "x4":
        # X4: TRANSMAT 313 — Deep Hypnotic Detroit / Dub Techno (130.0 BPM)
        return {
            "id": "x4", "genre": "detroit_dub", "bpm": 130.0, "swing": 0.53,
            "title": "X4 — Transmat 313 (Hypnotic Detroit Dub Techno · 130 BPM)",
            "kickPitch": 46.0, "kickDecay": 0.17, "kickDrive": 1.35, "kickAmp": 0.58,
            "rumbleSend": 0.25, "rumbleAmt": 0.22, "rumbleLp": 122.0, "rumbleDrive": 1.6,
            "jpTime": 3.8, "jpMix": 0.56, "dubFb": 0.64, "dubMix": 0.58,
            "duckM": 0.34, "duckB": 0.66, "width": 0.98,
        }
    if vid == "x5":
        # X5: DIRTYBIRD GROOVE — Modern Tech House (126.0 BPM)
        return {
            "id": "x5", "genre": "tech_house", "bpm": 126.0, "swing": 0.57,
            "title": "X5 — Dirtybird Groove (Tech House · 126 BPM)",
            "kickPitch": 49.0, "kickDecay": 0.15, "kickDrive": 1.30, "kickAmp": 0.58,
            "rumbleSend": 0.0, "rumbleAmt": 0.0, "rumbleLp": 120.0, "rumbleDrive": 1.4,
            "jpTime": 2.2, "jpMix": 0.36, "dubFb": 0.46, "dubMix": 0.38,
            "duckM": 0.36, "duckB": 0.72, "width": 0.96,
        }
    raise ValueError(vid)

# ---------------------------------------------------------------- CLUB SCORE BUILDER
def build_sc_script(spec, osc_path):
    genre = spec["genre"]
    bpm = spec["bpm"]
    swing = spec["swing"]
    beat = 60.0 / bpm
    step = beat / 4.0

    def step_t(t_bar, st):
        # Authentic swung 16th-note groove (even steps on grid, odd 16ths pushed by swing!)
        pair = st // 2
        rem = st % 2
        return t_bar + (pair * 2.0 * step) + (rem * 2.0 * step * swing)

    buf_files = [
        (0, SMETA["kick909"].replace("\\", "/")),
        (1, SMETA["clap1"].replace("\\", "/")),
    ]

    events = []
    def add_synth(t, sdef, group=10, **kwargs):
        if t < 0.008 or t > TARGET_DURATION - 0.15:
            return
        args = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def fire_kick(t, amp_mul=1.0, rumble_mul=1.0):
        add_synth(t, "kickClub", 10, out=30, kickBus=34, rumbleBus=36, buf=0,
                  pitchHz=spec["kickPitch"], decay=spec["kickDecay"],
                  amp=spec["kickAmp"] * amp_mul, drive=spec["kickDrive"],
                  clickAmp=0.50 if "hard" in genre else 0.42,
                  rumbleSend=spec["rumbleSend"] * rumble_mul)

    def fire_hat(t, open_hat=False, amp=0.34, pan=0.0):
        if open_hat:
            add_synth(t, "hat909", 10, out=30, drumWet=32, dur=step * 1.45, amp=amp,
                      hpHz=6000.0, bpHz=9400.0, metalMix=0.60, pan=pan, revSend=0.22)
        else:
            add_synth(t, "hat909", 10, out=30, drumWet=32, dur=0.042, amp=amp,
                      hpHz=7200.0, bpHz=10400.0, metalMix=0.45, pan=pan, revSend=0.10)

    def fire_ride(t, amp=0.24, pan=0.14):
        add_synth(t, "hat909", 10, out=30, drumWet=32, dur=step * 1.1, amp=amp,
                  hpHz=5400.0, bpHz=7800.0, metalMix=0.82, pan=pan, revSend=0.24)

    def fire_clap(t, amp=0.48, pan=0.0, rev=0.30):
        add_synth(t, "clapClub", 10, out=30, drumWet=32, buf=1, amp=amp, rate=1.0, revSend=rev, pan=pan)

    # ================================================================
    # SECTION 1: CLUB INTRO & TENSION BUILD (0.85s -> 4.467s Flash #1!)
    # ================================================================
    # 2 bars leading straight into Flash #1 at 4.467s!
    intro_bars = 2
    bar_sec = 4.0 * beat
    t_intro0 = T_DROP1 - intro_bars * bar_sec
    if t_intro0 < 0.2:
        t_intro0 = T_DROP1 - bar_sec
        intro_bars = 1

    # Atmospheric pad / riser leading into Flash #1
    add_synth(T_SIGIL, "clubRiser", 10, out=4, wetBus=10, dur=T_DROP1 - T_SIGIL, amp=0.22, fStart=280.0, fEnd=5200.0)
    if genre in ("detroit_strings", "detroit_dub"):
        add_synth(T_SIGIL, "detroitStrings", 10, out=4, wetBus=10, midi=69.0, dur=T_DROP1 - T_SIGIL, atk=0.45, rel=0.80, amp=0.28, cf=0.44, pan=-0.16)
        add_synth(T_SIGIL + 0.15, "detroitStrings", 10, out=4, wetBus=10, midi=76.0, dur=T_DROP1 - T_SIGIL - 0.15, atk=0.50, rel=0.80, amp=0.22, cf=0.48, pan=0.18)
    elif genre == "hard_rumble":
        add_synth(T_SIGIL, "chordStab", 10, out=4, wetBus=10, dubBus=12, m0=45, m1=52, m2=57, m3=58,
                  dur=1.4, atk=0.35, rel=1.0, amp=0.28, style=1, cfBase=0.18, cfPeak=0.48, reson=0.42, wetSend=1.1, dubSend=0.8)

    for ib in range(intro_bars):
        tb = t_intro0 + ib * bar_sec
        for st in range(16):
            ts = step_t(tb, st)
            if ts < 0.2 or ts >= T_DROP1 - 0.02:
                continue
            u = (ts - t_intro0) / max(0.1, T_DROP1 - t_intro0)
            # Filtered 4x4 intro kick on first half, drop kick on last 2 beats for dramatic impact!
            if st % 4 == 0 and not (ib == intro_bars - 1 and st >= 12):
                fire_kick(ts, amp_mul=0.68 + 0.22 * u, rumble_mul=0.55)
            if st % 4 == 2:
                fire_hat(ts, open_hat=True, amp=0.22 + 0.12 * u, pan=0.10)
            # Teaser synth / acid line rising into Flash #1!
            if genre == "hard_acid" and st in (0, 3, 6, 8, 10, 12, 14):
                n_ac = [45, 45, 48, 45, 52, 50, 48][st % 7]
                add_synth(ts, "acidLine", 10, out=4, wetBus=10, midiStart=n_ac, midiEnd=n_ac, dur=step * 0.9,
                          amp=0.32 + 0.14 * u, cfBase=0.16 + 0.24 * u, cfPeak=0.45 + 0.22 * u, reson=0.72, drive=2.0)
            elif genre == "tech_house" and st in (0, 3, 6, 10, 14):
                add_synth(ts, "clubHook", 10, out=4, wetBus=10, dubBus=12, midi=57 if st != 14 else 60,
                          dur=step * 0.85, amp=0.26 + 0.10 * u, engine=3, harm=0.32, timbre=0.42 + 0.2 * u, morph=0.48, pan=-0.12)
            elif genre in ("detroit_strings", "detroit_dub") and st in (0, 6, 12):
                add_synth(ts, "chordStab", 10, out=4, wetBus=10, dubBus=12, m0=57, m1=60, m2=64, m3=67,
                          dur=step * 1.4, amp=0.26 + 0.10 * u, style=0, cfBase=0.20 + 0.18 * u, cfPeak=0.44, dubSend=0.75)
            # Crisp 4-hit clap/snare fill right before Flash #1!
            if ib == intro_bars - 1 and st >= 12:
                fire_clap(ts, amp=0.38 + 0.06 * (st - 12), pan=-0.12 + 0.08 * (st - 12))

    # ================================================================
    # HELPER: RENDER CLUB ACT (ACT I = 4.467s..13.667s, ACT III = 17.367s..28.367s)
    # ================================================================
    def render_club_act(t_start, t_end, is_act3=False):
        n_bars = int(math.ceil((t_end - t_start) / bar_sec))
        max_t = (T_RITUAL_NODES[0] - 0.05) if is_act3 else (T_BASTION - 0.04)

        # Classic Detroit / Tech House / Acid 4-bar chord progressions (all native to A minor!)
        detroit_chords = [
            (57, 60, 64, 71),  # Am9
            (55, 59, 62, 67),  # Em7/G
            (53, 57, 60, 67),  # Fmaj9
            (50, 53, 57, 64),  # Dm9
        ]
        dub_chords = [
            (57, 60, 64, 67),  # Am7
            (57, 60, 64, 67),
            (52, 55, 59, 62),  # Em7
            (53, 57, 60, 64),  # Fmaj7
        ]
        rave_chords = [
            (57, 60, 64, 69),  # Am
            (58, 62, 65, 70),  # Bb (dark Phrygian tension!)
            (55, 58, 62, 67),  # Gm
            (52, 55, 59, 64),  # Em
        ]

        # 16-step basslines & acid patterns per genre!
        acid_notes = [45, 45, 57, 45,  48, 45, 52, 45,  46, 45, 57, 48,  52, 50, 48, 46]
        acid_acc   = [1,  0,  1,  0,   0,  0,  1,  0,   1,  0,  1,  0,   1,  0,  1,  0]
        # Bouncy Tech House syncopated sub-bassline (Fisher / Chris Lake bounce!)
        th_bass_a  = [33, 0,  0,  33,  0,  0,  36, 0,   38, 0,  40, 0,   0,  36, 38, 0]
        th_bass_b  = [33, 0,  0,  33,  0,  36, 0,  38,  40, 0,  0,  43,  40, 0,  38, 36]
        # Funky Detroit SH-101 syncopated bassline
        det_bass   = [33, 0,  33, 0,   0,  33, 36, 0,   38, 0,  40, 0,   0,  38, 36, 33]

        for b_idx in range(n_bars):
            tb = t_start + b_idx * bar_sec
            if tb >= max_t:
                break
            ch_det = detroit_chords[b_idx % 4]
            ch_dub = dub_chords[b_idx % 4]
            ch_rav = rave_chords[b_idx % 4]
            act_b = 1.08 if is_act3 else 1.00

            # Detroit Strings soaring high across each 2 bars in X3!
            if genre == "detroit_strings" and (b_idx % 2 == 0):
                s_hi = [76.0, 79.0, 81.0, 74.0][(b_idx // 2) % 4]
                s_lo = [69.0, 71.0, 72.0, 67.0][(b_idx // 2) % 4]
                d_str = min(bar_sec * 1.92, max_t - tb)
                if d_str > 0.3:
                    add_synth(tb, "detroitStrings", 10, out=4, wetBus=10, midi=s_hi, dur=d_str, atk=0.35, rel=0.75,
                              amp=0.34 if is_act3 else 0.24, cf=0.58 if is_act3 else 0.46, pan=-0.24)
                    add_synth(tb + 0.05, "detroitStrings", 10, out=4, wetBus=10, midi=s_lo, dur=d_str, atk=0.40, rel=0.75,
                              amp=0.28 if is_act3 else 0.20, cf=0.52 if is_act3 else 0.42, pan=0.24)

            for st in range(16):
                ts = step_t(tb, st)
                if ts >= max_t:
                    break
                # Clean 1-beat breath right at the end of Act I before Dark Bastion!
                if (not is_act3) and (ts >= T_BASTION - beat * 0.95):
                    continue

                # --------------------------------------------------------
                # A. 4-ON-THE-FLOOR CLUB DRUMS (Tailored per genre!)
                # --------------------------------------------------------
                if st % 4 == 0:
                    fire_kick(ts, amp_mul=act_b, rumble_mul=1.08 if is_act3 else 0.92)
                # Occasional hard techno ghost kick on step 14 at end of 2-bar phrases
                if genre == "hard_rumble" and is_act3 and (b_idx % 2 == 1) and st == 14:
                    fire_kick(ts, amp_mul=0.76, rumble_mul=0.4)

                # Offbeat 909 Open Hi-Hat (steps 2, 6, 10, 14) = the eternal pulse of Techno & House!
                if st % 4 == 2:
                    fire_hat(ts, open_hat=True, amp=(0.42 if "hard" in genre else 0.36) * act_b, pan=0.10)
                # 16th-note closed hats / shakers
                if genre == "tech_house":
                    # Swung Tech House shaker groove (all 16ths with dynamic push-pull!)
                    sh_amp = [0.16, 0.24, 0.14, 0.28][st % 4]
                    fire_hat(ts, open_hat=False, amp=sh_amp * act_b, pan=-0.16 + 0.32 * (st % 2))
                elif st % 2 == 1 or (is_act3 and st % 4 == 0):
                    fire_hat(ts, open_hat=False, amp=(0.24 if st % 4 == 3 else 0.16) * act_b, pan=-0.14)

                # Classic 909 Ride Cymbal (Detroit Techno X3/X4 & Act III Hard Techno X1/X2!)
                if (genre == "detroit_strings" and st % 2 == 0) or (is_act3 and genre in ("hard_rumble", "hard_acid", "detroit_dub") and st % 2 == 0):
                    fire_ride(ts, amp=(0.26 if st % 4 == 2 else 0.18) * act_b, pan=0.22)

                # Clap on beats 2 & 4 (steps 4, 12)
                if st in (4, 12):
                    fire_clap(ts, amp=(0.54 if genre == "tech_house" else 0.48) * act_b, pan=-0.06, rev=0.28)
                # Syncopated Tech House & Detroit Percussion (Congas, Toms, Rimshots, Industrial Clangs!)
                if genre == "tech_house":
                    if st in (3, 7, 11, 14):
                        c_f = [210.0, 265.0, 175.0, 240.0][[3, 7, 11, 14].index(st)]
                        add_synth(ts, "clubPerc", 10, out=30, drumWet=32, freqStart=c_f * 1.45, freqEnd=c_f,
                                  decay=0.13, amp=0.38 * act_b, mode=0, pan=-0.30 if st in (3, 11) else 0.30, revSend=0.22)
                elif genre in ("detroit_strings", "detroit_dub"):
                    if st in (3, 10, 15):
                        add_synth(ts, "clubPerc", 10, out=30, drumWet=32, freqStart=320.0, freqEnd=190.0,
                                  decay=0.08, amp=0.30 * act_b, mode=1, pan=0.26 if st == 10 else -0.24, revSend=0.26)
                elif genre == "hard_rumble" and is_act3 and st in (3, 11):
                    # Industrial metallic warehouse clang!
                    add_synth(ts, "clubPerc", 10, out=30, drumWet=32, freqStart=520.0, freqEnd=340.0,
                              decay=0.16, amp=0.32, mode=2, pan=-0.32 if st == 3 else 0.32, revSend=0.45)

                # --------------------------------------------------------
                # B. GENRE-SPECIFIC BASSLINES & LEAD SYNTHS!
                # --------------------------------------------------------
                if genre == "hard_rumble":
                    # Hypnotic Phrygian industrial rave stabs (A - Bb - E - A) + dark acid accent!
                    if st in (0, 3, 6, 10, 13):
                        if is_act3 and st in (0, 6, 10):
                            add_synth(ts, "chordStab", 10, out=4, wetBus=10, dubBus=12,
                                      m0=ch_rav[0], m1=ch_rav[1], m2=ch_rav[2], m3=ch_rav[3],
                                      dur=step * 1.45, amp=0.38, style=1, cfBase=0.28, cfPeak=0.66, reson=0.42,
                                      pan=-0.16 if st == 6 else 0.16, wetSend=0.72, dubSend=0.65)
                        n_phr = [45, 46, 45, 52, 46][[0, 3, 6, 10, 13].index(st)]
                        add_synth(ts, "acidLine", 10, out=4, wetBus=10, midiStart=n_phr, midiEnd=n_phr, dur=step * 0.95,
                                  amp=0.38 * act_b, cfBase=0.24 if is_act3 else 0.18, cfPeak=0.66 if is_act3 else 0.48,
                                  reson=0.68, drive=2.40, pan=-0.12 + 0.24 * (st % 2), wetSend=0.62)

                elif genre == "hard_acid":
                    # Rolling sub-bass chug on offbeats + SCREAMING 16-step TB-303 Acid sequence!
                    if st % 4 in (2, 3):
                        add_synth(ts, "clubBass", 10, out=20, midiStart=33.0, midiEnd=33.0, dur=step * 0.9,
                                  amp=0.46 * act_b, sawMix=0.45, sqMix=0.25, cfBase=0.16, cfPeak=0.34, drive=1.65)
                    n_ac = acid_notes[st] + (12 if (is_act3 and b_idx % 2 == 1 and st in (2, 10)) else 0)
                    acc = acid_acc[st]
                    add_synth(ts, "acidLine", 10, out=4, wetBus=10, midiStart=acid_notes[(st - 1) % 16], midiEnd=n_ac,
                              glide=0.032 if acc else 0.012, dur=step * (1.25 if acc else 0.80),
                              amp=(0.44 if acc else 0.30) * act_b,
                              cfBase=0.26 if is_act3 else 0.19, cfPeak=(0.74 if acc else 0.46) * (1.08 if is_act3 else 0.92),
                              reson=0.76, drive=2.35, sqMix=0.25, pan=-0.14 if st % 2 == 0 else 0.14, wetSend=0.58)
                    # Anthemic 90s warehouse rave chord stab on Act III!
                    if is_act3 and st in (0, 6, 12):
                        add_synth(ts, "chordStab", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch_rav[0], m1=ch_rav[1], m2=ch_rav[2], m3=ch_rav[3],
                                  dur=step * 1.6, amp=0.32, style=1, cfBase=0.30, cfPeak=0.64, reson=0.36,
                                  pan=0.20 if st == 6 else -0.18, wetSend=0.78, dubSend=0.72)

                elif genre == "detroit_strings":
                    # Funky Detroit SH-101 bassline + dubby Juno minor-9th chord stabs!
                    bm = det_bass[st]
                    if bm > 0:
                        add_synth(ts, "clubBass", 10, out=20, midiStart=bm, midiEnd=bm, dur=step * 1.35,
                                  amp=0.56 * act_b, sawMix=0.42, sqMix=0.28, cfBase=0.20, cfPeak=0.40, drive=1.50)
                    if st in (0, 6, 11, 14):
                        add_synth(ts, "chordStab", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch_det[0], m1=ch_det[1], m2=ch_det[2], m3=ch_det[3],
                                  dur=step * 1.4, amp=0.34 * act_b, style=0,
                                  cfBase=0.26 if is_act3 else 0.20, cfPeak=0.56, reson=0.34,
                                  pan=-0.22 if st in (0, 11) else 0.22, wetSend=0.68, dubSend=0.65)

                elif genre == "detroit_dub":
                    # Deep hypnotic sub pulse + Basic Channel dub stabs + Jeff Mills 3-against-4 bell motif!
                    if st in (0, 3, 6, 10, 14):
                        b_n = 33.0 if b_idx % 4 != 2 else 28.0
                        add_synth(ts, "clubBass", 10, out=20, midiStart=b_n, midiEnd=b_n, dur=step * 1.35,
                                  amp=0.58 * act_b, sawMix=0.28, sqMix=0.22, cfBase=0.16, cfPeak=0.30, drive=1.40)
                    if st in (2, 10):
                        add_synth(ts, "chordStab", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch_dub[0], m1=ch_dub[1], m2=ch_dub[2], m3=ch_dub[3],
                                  dur=step * 1.3, amp=0.36 * act_b, style=0,
                                  cfBase=0.22 if not is_act3 else 0.30, cfPeak=0.58, reson=0.44,
                                  pan=-0.26 if st == 2 else 0.26, wetSend=0.78, dubSend=0.92)
                    # Classic Jeff Mills 'The Bells' 3-step polyrhythmic rotating metallic synth pulse!
                    g_step = b_idx * 16 + st
                    if (g_step % 3 == 0) and (is_act3 or b_idx >= 1):
                        m_bell = [69.0, 72.0, 76.0, 79.0, 76.0][(g_step // 3) % 5]
                        add_synth(ts, "clubHook", 10, out=4, wetBus=10, dubBus=12, midi=m_bell, dur=step * 0.90,
                                  amp=(0.30 if is_act3 else 0.20), engine=2, harm=0.36, timbre=0.56, morph=0.30,
                                  pan=-0.30 + 0.60 * ((g_step // 3) % 2), wetSend=0.72, dubSend=0.58)

                elif genre == "tech_house":
                    # FAT BOUNCY SYNCOPATED TECH HOUSE SUB-BASSLINE + M1 Organ Stabs + Cheeky Formant Vocal Chops!
                    b_pat = th_bass_b if (b_idx % 2 == 1) else th_bass_a
                    bm = b_pat[st]
                    if bm > 0:
                        add_synth(ts, "clubBass", 10, out=20, midiStart=bm, midiEnd=bm, dur=step * 1.45,
                                  amp=0.66 * act_b, sawMix=0.24, sqMix=0.44, cfBase=0.18, cfPeak=0.36, reson=0.24, drive=1.50)
                    # Punchy M1 House Organ chord stabs (steps 2, 7, 12, 14)!
                    if st in (2, 7, 14) or (is_act3 and st == 11):
                        add_synth(ts, "chordStab", 10, out=4, wetBus=10, dubBus=12,
                                  m0=ch_det[0], m1=ch_det[1], m2=ch_det[2], m3=ch_det[3],
                                  dur=step * 1.10, amp=0.34 * act_b, style=2, cfBase=0.34, cfPeak=0.56, reson=0.28,
                                  pan=-0.24 if st in (2, 11) else 0.24, wetSend=0.48, dubSend=0.44)
                    # Cheeky rhythmic Tech House vocal-formant hook ("uh-ah-eh!")
                    if (is_act3 and st in (0, 3, 6, 10, 14)) or ((not is_act3) and b_idx % 2 == 1 and st in (6, 10, 14)):
                        v_n = [57.0, 60.0, 64.0, 60.0, 62.0][[0, 3, 6, 10, 14].index(st)]
                        add_synth(ts, "clubHook", 10, out=4, wetBus=10, dubBus=12, midi=v_n, dur=step * 0.95,
                                  amp=0.32 * act_b, engine=3, harm=0.28, timbre=0.48 + 0.14 * (st % 2), morph=0.46,
                                  pan=-0.18 if st % 4 == 2 else 0.18, wetSend=0.55, dubSend=0.45)

    render_club_act(T_DROP1, T_BASTION, is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = CLUB BREAKDOWN & TENSION BUILD (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - bar_sec  # 1 full bar of accelerating snare/clap/acid build into Flash #4!
    # Atmospheric breakdown chord / Detroit strings / Acid filter pulse (glowing at ~-22 dB!)
    add_synth(T_BASTION + 0.04, "chordStab", 10, out=4, wetBus=10, dubBus=12,
              m0=57, m1=60, m2=64, m3=71, dur=2.4, atk=0.18, rel=1.1, amp=0.46,
              style=0 if genre != "tech_house" else 2, cfBase=0.26, cfPeak=0.52, wetSend=1.20, dubSend=0.95)
    add_synth(T_BASTION + 0.90, "chordStab", 10, out=4, wetBus=10, dubBus=12,
              m0=53, m1=57, m2=60, m3=67, dur=1.8, atk=0.14, rel=1.0, amp=0.44,
              style=0 if genre != "tech_house" else 2, cfBase=0.28, cfPeak=0.56, pan=0.22, wetSend=1.20, dubSend=0.95)
    add_synth(T_BASTION + 0.08, "detroitStrings", 10, out=4, wetBus=10, midi=69.0, dur=t_inh - T_BASTION + 0.5,
              atk=0.35, rel=0.90, amp=0.42 if genre != "tech_house" else 0.30, cf=0.48, pan=-0.22)
    add_synth(T_BASTION + 0.20, "detroitStrings", 10, out=4, wetBus=10, midi=76.0, dur=t_inh - T_BASTION + 0.3,
              atk=0.40, rel=0.90, amp=0.36 if genre != "tech_house" else 0.24, cf=0.54, pan=0.22)

    # Club Build-Up (t_inh -> 17.367s): Rising white-noise riser + accelerating 8th->16th->32nd clap/perc roll + rising acid/stab!
    build_dur = T_DROP2 - t_inh
    add_synth(t_inh, "clubRiser", 10, out=4, wetBus=10, dur=build_dur, amp=0.34, fStart=340.0, fEnd=7400.0)
    # 8th-note -> 16th-note -> 32nd-note classic club snare/clap build!
    roll_times = (
        [t_inh + i * (build_dur / 8.0) for i in range(4)] +
        [t_inh + build_dur * 0.5 + i * (build_dur / 16.0) for i in range(4)] +
        [t_inh + build_dur * 0.75 + i * (build_dur / 32.0) for i in range(8)]
    )
    for ri, tr in enumerate(roll_times):
        u = ri / float(max(1, len(roll_times) - 1))
        add_synth(tr, "clapClub", 10, out=30, drumWet=32, buf=1, amp=0.30 + 0.34 * u,
                  rate=0.95 + 0.25 * u, revSend=0.32, pan=-0.16 + 0.32 * (ri % 2))
        if genre in ("hard_acid", "hard_rumble") and ri % 2 == 0:
            add_synth(tr, "acidLine", 10, out=4, wetBus=10, midiStart=45.0, midiEnd=45.0 + 12.0 * u,
                      dur=0.12, amp=0.34 + 0.18 * u, cfBase=0.22 + 0.45 * u, cfPeak=0.72, reson=0.78, drive=2.4)

    # ================================================================
    # SECTION 3: ACT III = PEAK-HOUR CLUB DROP (17.367s -> 28.367s)
    # ================================================================
    render_club_act(T_DROP2, T_VICTORY, is_act3=True)

    # ================================================================
    # SECTION 4: 4 RITUAL NODES (28.367..29.417s) -> VICTORY SLAM (29.817s) -> EXACT SILENCE >33.9s!
    # ================================================================
    node_chords = [(57,60,64,69), (60,64,67,72), (62,65,69,74), (64,67,71,76)]
    for idx, tn in enumerate(T_RITUAL_NODES):
        nc = node_chords[idx]
        fire_kick(tn, amp_mul=1.10, rumble_mul=1.10)
        fire_clap(tn, amp=0.58, rev=0.45)
        add_synth(tn, "chordStab", 10, out=4, wetBus=10, dubBus=12,
                  m0=nc[0], m1=nc[1], m2=nc[2], m3=nc[3],
                  dur=0.36, amp=0.42, style=1 if "hard" in genre else (2 if genre == "tech_house" else 0),
                  cfBase=0.36 + 0.08 * idx, cfPeak=0.75, reson=0.44, wetSend=0.95, dubSend=0.85)
        add_synth(tn, "clubBass", 10, out=20, midiStart=33.0 + [0, 3, 5, 7][idx], midiEnd=33.0 + [0, 3, 5, 7][idx],
                  dur=0.32, amp=0.62, sawMix=0.45, sqMix=0.35, cfBase=0.24, cfPeak=0.48)

    # Final Victory Impact (29.817s) -> Lush club reverb/dub decay into exact silence by 33.9s for Sanctus Chimes!
    fire_kick(T_VICTORY, amp_mul=1.18, rumble_mul=1.25)
    fire_clap(T_VICTORY, amp=0.62, rev=0.65)
    add_synth(T_VICTORY, "chordStab", 10, out=4, wetBus=10, dubBus=12,
              m0=57, m1=60, m2=64, m3=71, dur=2.2, atk=0.008, rel=1.4, amp=0.46,
              style=1 if "hard" in genre else (2 if genre == "tech_house" else 0),
              cfBase=0.32, cfPeak=0.65, reson=0.36, wetSend=1.20, dubSend=1.05)
    add_synth(T_VICTORY, "detroitStrings", 10, out=4, wetBus=10, midi=69.0, dur=2.5, atk=0.08, rel=1.3, amp=0.38, cf=0.52, pan=0.0)
    add_synth(T_VICTORY, "clubBass", 10, out=20, midiStart=33.0, midiEnd=33.0, dur=2.2, amp=0.62, sawMix=0.28, sqMix=0.20, cfBase=0.14, cfPeak=0.28)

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
        f"    scoreList.add([0.005, [\\s_new, \\clubMasterRack, 100, 0, 20, "
        f"\\rumbleAmt, {spec['rumbleAmt']}, \\rumbleLp, {spec['rumbleLp']}, \\rumbleDrive, {spec['rumbleDrive']}, "
        f"\\jpTime, {spec['jpTime']}, \\jpMix, {spec['jpMix']}, "
        f"\\dubTime, {step * 3.0:.4f}, \\dubFb, {spec['dubFb']}, \\dubMix, {spec['dubMix']}, "
        f"\\duckMusicDepth, {spec['duckM']}, \\duckBassDepth, {spec['duckB']}, \\width, {spec['width']}, "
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

# ---------------------------------------------------------------- 64-BIT CLUB MASTERING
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
        biquad_sos("peaking", 270.0, 0.85, -2.8, sr),
        biquad_sos("peaking", 1300.0, 0.75, 1.2, sr),
        biquad_sos("peaking", 3600.0, 0.80, 1.4, sr),
        biquad_sos("highshelf", 7800.0, 0.70, 1.8, sr),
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
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["x1", "x2", "x3", "x4", "x5"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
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
