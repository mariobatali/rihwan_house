#!/usr/bin/env python3
"""
Rihwan House — Experimental Post-Processed Javanese Gamelan x Breakcore & Jungle (W1..W4)

Returns to the core 181-key Casa da Musica Javanese Gamelan orchestra + real Kendang +
Breakcore/Jungle breaks (building directly on the S1-S4 & T1-T4 winners) and pushes into
four bold sound-design & post-processing directions:

  W1: Tape-Warped 94 Jungle Pelog (Pelog Barang 7, 164.0 BPM)
      Akai S950 12-bit / 24 kHz sample-rate grit (Latch), VHS tape wow/flutter pitch drift,
      MiClouds lofi=1 cassette haze, FreqShift downward dub echoes & 90s atmospheric Jungle.
  W2: Molten Bronze Overdrive (Pelog Nem Srepegan, 170.0 BPM)
      Gabber Modus Operandi / Senyawa / Venetian Snares parallel multiband tube/fuzz drive
      on real Demung, Saron, Gong Ageng & AMEN breaks (clean chest sub underneath!) +
      dramatic tape-stop drop into Dark Bastion & 64th-note Breakcore rushes.
  W3: Resonator Catacomb (Down-Tuned Slendro E Gangsaran, 162.0 BPM)
      Subterranean (-5st -> E) 181-key Slendro where live Sidestick/AMEN snares & Kendang
      physically excite sympathetic MiRings bronze resonators tuned to the exact Slendro
      seleh pitch + abyssal FreqShift cavern reverb & moving Neuro-Reese!
  W4: Rave-Core Lancaran Glitch (Slendro Manyura, 174.0 BPM)
      Machine Girl / Squarepusher 174 BPM cyber-ritual Lancaran with bit-crushed micro-stutters,
      reverse bronze suction swells, stereo ping-pong AMEN/RawCln/Plead chops & tearing
      Slendro Neuro-Reese bass!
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

LARAS_RATE_A = 0.976
LARAS_RATE_E = 0.7312

def raw_slenthem_hz(laras, deg):
    d = str(deg)
    if laras == "SL":
        return GFULL.get(f"GSSL{d}.wav", GFULL["GSSL6.wav"])["hz"]
    return GFULL.get(f"GSPL{d}.wav", GFULL["GSPL6.wav"])["hz"]

def laras_sub_hz(laras, deg, lrate):
    hz = raw_slenthem_hz(laras, deg) * lrate * 0.5
    while hz > 86.0:
        hz *= 0.5
    while hz < 40.0:
        hz *= 2.0
    return hz

def laras_midi(laras, deg, lrate, oct_shift=1):
    hz = raw_slenthem_hz(laras, deg) * lrate * (2.0 ** oct_shift)
    return 69.0 + 12.0 * math.log2(max(hz, 20.0) / 440.0)

def resolve_key_sample(inst, laras, deg, high=False):
    d = str(deg)
    base_d = d.replace("l", "").replace("h", "")
    prefixes = {
        "slenthem": "GS", "demung": "SD", "saron": "SB", "peking": "SP",
        "bonang": "BB", "bonang_p": "BP", "gender": "GB", "gambang": "G",
        "kenong": "K", "kempul": "GK",
    }
    pref = prefixes[inst]
    cands = []
    if inst == "kempul":
        cands = [f"{pref}{laras}{base_d}f.wav", f"{pref}{laras}6f.wav"]
    elif inst == "kenong":
        cands = [f"{pref}{laras}1h.wav", f"{pref}{laras}6.wav"] if base_d == "1" else [f"{pref}{laras}{base_d}.wav", f"{pref}{laras}6.wav"]
    elif inst in ("bonang", "bonang_p"):
        cands = ([f"{pref}{laras}{base_d}h.wav", f"{pref}{laras}{base_d}.wav"] if high
                 else [f"{pref}{laras}{base_d}.wav", f"{pref}{laras}{base_d}h.wav"])
        if laras == "PL" and base_d == "4" and inst == "bonang_p":
            cands.append("BPPL5.wav")
    elif inst == "gambang":
        gd, g_hi = base_d, high
        if laras == "PL" and gd == "7":
            gd, g_hi = "6", True
        elif laras == "PL" and gd == "4":
            gd = "3"
        cands = [f"G{laras}{gd}h.wav", f"G{laras}{gd}.wav"] if g_hi else [f"G{laras}{gd}.wav", f"G{laras}{gd}h.wav"]
    elif inst == "gender":
        gd = "5" if (laras == "PL" and base_d == "4") else base_d
        if high:
            cands = [f"GB{laras}{gd}h.wav", f"GB{laras}{gd}.wav"]
        elif d.endswith("l"):
            cands = [f"GB{laras}{gd}l.wav", f"GB{laras}{gd}.wav"]
        else:
            cands = [f"GB{laras}{gd}.wav", f"GB{laras}{gd}h.wav"]
    else:
        if high:
            cands = [f"{pref}{laras}{base_d}h.wav", f"{pref}{laras}{base_d}.wav"]
        elif d.endswith("l"):
            cands = [f"{pref}{laras}{d}.wav", f"{pref}{laras}{base_d}.wav"]
        else:
            cands = [f"{pref}{laras}{base_d}.wav", f"{pref}{laras}{base_d}h.wav"]
    for c in cands:
        if c in GFULL:
            return c
    for c in (f"{pref}{laras}6.wav", f"{pref}{laras}5.wav", f"{pref}{laras}1.wav", f"{pref}{laras}6f.wav"):
        if c in GFULL:
            return c
    raise KeyError(f"Missing sample: {inst} {laras} {deg}")

def neighbor_deg(scale_order, deg, offset):
    d = str(deg)
    idx = scale_order.index(d) if d in scale_order else len(scale_order) - 1
    return scale_order[(idx + offset) % len(scale_order)]

# ---------------------------------------------------------------- EXPERIMENTAL POST-PROCESSED GAMELAN + BREAKCORE SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. REAL JAVANESE BRONZE KEY (Supports forward/reverse playback + warm tube/fuzz drive!)
SynthDef(\gamKeyFX, { |out=4, wetBus=10, buf=20, rate=0.976, dur=0.55, rel=0.28, amp=0.45,
    pan=0.0, hpHz=110, lpHz=8200, wetSend=0.95, ombak=0.004, drive=1.0, reverse=0|
    var frames, startPos, pRate, sig, sigR, env, r2;
    frames = BufFrames.kr(buf);
    startPos = Select.kr(reverse > 0.5, [0, (frames * 0.45).min(frames - 128)]);
    pRate = rate * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(2, buf, pRate, startPos: startPos, loop: 0);
    r2 = pRate * (1.0 + ombak);
    sigR = Select.ar((ombak > 0.0005) * (reverse < 0.5), [
        sig[1],
        (sig[1] * 0.58) + (PlayBuf.ar(2, buf, r2, loop: 0)[1] * 0.42)
    ]);
    env = EnvGen.kr(Env.linen(
        Select.kr(reverse > 0.5, [0.0015, dur * 0.80]),
        Select.kr(reverse > 0.5, [(dur - 0.002).max(0.03), (dur * 0.18).max(0.02)]),
        Select.kr(reverse > 0.5, [rel, 0.04]),
        1.0, \sine), doneAction: 2);
    sig = [sig[0], sigR];
    // Optional warm tube/copper saturation directly on bronze strike!
    sig = Select.ar(drive > 1.05, [sig, (sig * drive).tanh * (1.0 / drive.sqrt)]);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.88);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 2. CEREMONIAL GONG AGENG / SUWUKAN / KEMPUL / KENONG (With optional molten drive & dub throw!)
SynthDef(\gamGongFX, { |out=4, wetBus=10, dubBus=12, buf=20, rate=0.976, dur=4.5, rel=1.8, amp=0.68,
    pan=0.0, hpHz=38, lpHz=4200, wetSend=1.05, dubSend=0.0, drive=1.0|
    var sig, env;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), loop: 0);
    env = EnvGen.kr(Env.linen(0.004, dur, rel, 1.0, \sine), doneAction: 2);
    sig = Select.ar(drive > 1.05, [sig, (sig * drive).tanh * (1.0 / drive.sqrt)]);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.84);
    Out.ar(wetBus, sig * wetSend);
    Out.ar(dubBus, sig * dubSend);
}).asBytes;

// 3. REAL KENDANG CONDUCTOR (Can also excite sympathetic resonator bus 14!)
SynthDef(\kendangFX, { |out=30, drumWet=32, resBus=14, buf=30, rate=1.0, amp=0.62, hpHz=60, lpHz=7600,
    pan=0.0, revSend=0.34, resSend=0.0|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
    Out.ar(resBus, sig * resSend);
}).asBytes;

// 4. DARK BREATHY SULING FLUTE
SynthDef(\sulingDark, { |out=4, wetBus=10, midiStart=69.0, midiEnd=69.0, slideSec=0.18, dur=1.8,
    atk=0.30, rel=0.85, amp=0.22, pan=0.0, wetSend=1.18|
    var pit, gateEnv, elem, flute, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [slideSec], \sine)) + (SinOsc.kr(4.5, Rand(0, 6.28)) * 0.09);
    gateEnv = EnvGen.kr(Env([0, 1, 1, 0], [atk, (dur - atk).max(0.08), 0.18], \sine));
    elem = MiElements.ar(0, 0, gate: gateEnv, pit: pit, strength: 0.44, contour: 0.20,
                         bow_level: 0.22, blow_level: 0.70, strike_level: 0.0,
                         flow: 0.46, mallet: 0.25, bow_timb: 0.28, blow_timb: 0.40, strike_timb: 0.35,
                         geom: 0.38, bright: 0.28, damp: 0.82, pos: 0.32, space: 0.45, model: 0);
    flute = (SinOsc.ar(pit.midicps) * 0.20) + BPF.ar(PinkNoise.ar(0.06), pit.midicps * 2.0, 0.38);
    env = EnvGen.kr(Env.linen(atk * 0.8, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar((elem * 0.70) + (flute ! 2), 2100), 280);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.44);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 5. LARAS-TUNED NEURO-REESE & GLIDING 808 BASS (Moving notch/comb growl + pure chest sub!)
SynthDef(\neuroLarasBass, { |out=20, freqStart=55.0, freqEnd=55.0, glide=0.055, dur=0.55, amp=0.44,
    reese=0.65, neuroMod=0.0, cfBase=0.14, cfPeak=0.44, reson=0.38, drive=2.10|
    var freq, sub, saw1, saw2, saw3, midRaw, fEnv, filt, notchHz, midSculpt, env, sig;
    freq = EnvGen.kr(Env([freqStart, freqEnd], [glide.max(0.008)], \exp));
    // Pure, undistorted low sub foundation (always solid on clubs & phones!)
    sub = SinOsc.ar(freq) + (SinOsc.ar(freq * 2.0) * 0.18);
    // Triple-detuned growling Neuro-Reese top layer
    saw1 = Saw.ar(freq * 0.990);
    saw2 = Saw.ar(freq * 1.010);
    saw3 = Pulse.ar(freq * 0.5, 0.40) * 0.36;
    midRaw = ((saw1 + saw2) * 0.48 + saw3) * reese;
    fEnv = EnvGen.kr(Env.perc(0.008, (dur * 0.60).clip(0.06, 0.32), 1.0, -3.2));
    filt = MiRipples.ar(midRaw, cf: (cfBase + (cfPeak * fEnv)).clip(0.05, 0.86), reson: reson, drive: drive);
    // Moving Neurofunk mid-notch sweep!
    notchHz = 280 + (580 * SinOsc.kr(3.2, Rand(0, 6.28)).unipolar);
    midSculpt = Select.ar(neuroMod > 0.1, [filt, BPeakEQ.ar(filt, notchHz, 0.45, -8.0 * neuroMod)]);
    midSculpt = HPF.ar((midSculpt * (1.2 + (0.9 * neuroMod))).tanh, 95);
    env = EnvGen.kr(Env.linen(0.005, (dur - 0.015).max(0.04), 0.07, 1.0, -3), doneAction: 2);
    sig = HPF.ar((sub * 0.68) + (midSculpt * 0.62), 30) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 6. BREAKCORE / JUNGLE CHOPPER (Supports Akai S950 bit/SR crush, overdrive, dub throws & resonator send!)
SynthDef(\breakChopFX, { |out=30, drumWet=32, dubBus=12, resBus=14, buf=0, startFrac=0.0,
    rateStart=1.0, rateEnd=1.0, dur=0.10, amp=0.74, hpHz=110, lpHz=12800,
    grit=1.32, crushHz=44100.0, pan=0.0, revSend=0.28, dubSend=0.0, resSend=0.0, reverse=0|
    var frames, startPos, rEnv, playRate, sig, crushed, env;
    frames = BufFrames.kr(buf);
    startPos = (startFrac * frames).clip(0, frames - 64);
    rEnv = XLine.kr(rateStart.max(0.15), rateEnd.max(0.15), dur.max(0.015));
    playRate = rEnv * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(1, buf, playRate, startPos: startPos, loop: 1);
    env = EnvGen.kr(Env.linen(0.0015, (dur - 0.004).max(0.008), 0.006, 1.0, \lin), doneAction: 2);
    // Optional Akai S950 / glitch sample-rate reduction via Latch!
    crushed = Latch.ar(sig, Impulse.ar(crushHz.clip(3500, 44100)));
    sig = Select.ar(crushHz < 40000, [sig, crushed]);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = ((sig * grit).tanh * 0.85) + (sig * 0.24);
    sig = BPeakEQ.ar(sig, 900, 1.1, -2.0);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
    Out.ar(dubBus, sig * dubSend);
    Out.ar(resBus, sig * resSend);
}).asBytes;

// 7. REAL 909 KICK (Clean or Industrial/Gabber-Driven!) & STEREO ROOM CLAP
SynthDef(\kickClapFX, { |out=30, drumWet=32, buf=16, rate=1.0, amp=0.44, hpHz=32, lpHz=7200,
    drive=1.0, pan=0.0, revSend=0.12|
    var sig, sub, mid;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sub = LPF.ar(sig, 110);
    mid = HPF.ar(sig, 110);
    mid = Select.ar(drive > 1.05, [mid, (mid * drive).tanh * (1.2 / drive.sqrt)]);
    sig = HPF.ar(LPF.ar(sub + mid, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 8. SYMPATHETIC BRONZE RESONATOR HIT (Drums -> MiRings tuned to exact Javanese seleh pitch! Used in W3!)
SynthDef(\sympResonator, { |inBus=14, out=4, wetBus=10, midi=52.0, dur=1.6, amp=0.42,
    struct=0.58, bright=0.48, damp=0.72, wetSend=1.10|
    var exc, ring, env, sig;
    exc = In.ar(inBus, 2).sum * 0.5;
    ring = MiRings.ar(exc, trig: 0, pit: midi, struct: struct, bright: bright, damp: damp,
                      pos: 0.30, model: 1, poly: 2, intern_exciter: 0);
    env = EnvGen.kr(Env.linen(0.02, dur, 0.45, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(ring, 5200), 220) * env * amp;
    Out.ar(out, sig * 0.56);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 9. WARP1 GRANULAR REVERSE BREAK SWELL
SynthDef(\warpBreakSwell, { |out=30, wetBus=10, buf=0, dur=1.2, amp=0.34, pitchStart=0.70, pitchEnd=1.52|
    var ptr, pit, sig, env, cf;
    ptr = Line.kr(0.88, 0.12, dur);
    pit = XLine.kr(pitchStart, pitchEnd, dur);
    sig = Warp1.ar(1, buf, ptr, pit, windowSize: 0.09, envbufnum: -1, overlaps: 6, windowRandRatio: 0.28);
    cf = XLine.kr(380, 5600, dur);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.94, dur * 0.06], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, cf), 240) * env * amp;
    Out.ar(out, Pan2.ar(sig, 0.0) * 0.45);
    Out.ar(wetBus, Pan2.ar(sig, 0.0) * 0.95);
}).asBytes;

// 10. EXPERIMENTAL POST-PROCESSING MASTER RACK
// Supports:
//   - tapeFlutter > 0 : Analog cassette wow/flutter pitch drift + Akai S950 SR grit (W1)
//   - paraFuzz > 0    : Parallel multiband tube/fuzz molten bronze overdrive (W2)
//   - freqShiftHz !=0 : Abyssal downward FreqShift dub echo spiral on dubBus 12 (W1, W3, W4)
//   - cloudsLofi      : MiClouds vintage lofi tape mode (W1) / Mode 3 FFT (W4) / -12st shadow (W2, W3)
SynthDef(\fxMasterRack, { |musicBus=4, wetBus=10, dubBus=12, bassBus=20, drumBus=30, drumWet=32,
    cloudsMode=0, cloudsPit=(-12.0), cloudsLofi=0, cloudsMix=0.40,
    jpTime=4.0, jpDamp=0.34, jpMix=0.62, ghMix=0.28, ghTime=0.28, ghFb=0.52,
    tapeFlutter=0.0, s950Hz=44100.0, paraFuzz=0.0, dubShiftHz=(-6.0), dubMix=0.34,
    duckDryDepth=0.22, duckWetDepth=0.52, duckBassDepth=0.54, width=0.92,
    tDrop1=4.467, tBastion=13.667, tInhale=15.5, tDrop2=17.367, tVictory=29.817|
    var dryMusic, wetIn, dubIn, bassIn, drumIn, drumRevIn;
    var drumTrig, drumEnv, duckDry, duckWet, duckB;
    var cPos, clouds, jpv, ghole, dubSpiral, drumRoom, drums, musicRaw, musicCrushed, fuzzMid, musicTot, bassTot;
    var flutterDel, macroEnv, mix, mid, side, outSig;

    dryMusic  = In.ar(musicBus, 2);
    wetIn     = In.ar(wetBus, 2);
    dubIn     = In.ar(dubBus, 2);
    bassIn    = In.ar(bassBus, 2);
    drumIn    = In.ar(drumBus, 2);
    drumRevIn = In.ar(drumWet, 2);

    drumTrig = LPF.ar((drumIn[0] + drumIn[1]) * 0.5, 420);
    drumEnv  = Amplitude.ar(drumTrig, 0.002, 0.072).clip(0, 1.3);
    duckDry  = (1.0 - (drumEnv * duckDryDepth * 1.5)).clip(0.68, 1.0);
    duckWet  = (1.0 - (drumEnv * duckWetDepth * 2.1)).clip(0.34, 1.0);
    duckB    = (1.0 - (drumEnv * duckBassDepth * 2.2)).clip(0.36, 1.0);

    // MiClouds (Lofi cassette OR -12st shadow OR Mode 3 FFT Spectral Blur!)
    cPos = 0.22 + (0.48 * SinOsc.kr(0.14).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: 0.74, dens: 0.46,
                         tex: 0.60, drywet: 1.0, in_gain: 1.12, spread: 0.72, rvb: 0.60,
                         fb: 0.28, freeze: 0, mode: cloudsMode, lofi: cloudsLofi);
    clouds = HPF.ar(LPF.ar(clouds, 4400), 220);

    // Eventide JPverb dark temple cavern
    jpv = JPverb.ar((wetIn * 0.80) + (clouds * 0.34), t60: jpTime, damp: jpDamp, size: 1.95,
                    earlyDiff: 0.82, modDepth: 0.22, modFreq: 1.1, low: 0.55, mid: 1.0, high: 0.46,
                    lowcut: 240, highcut: 4400);

    // Eventide Greyhole dub cloud
    ghole = Greyhole.ar(wetIn * 0.60, delayTime: ghTime, damp: 0.46, size: 1.45, diff: 0.76,
                        feedback: ghFb, modDepth: 0.16, modFreq: 0.9);
    ghole = HPF.ar(LPF.ar(ghole, 4000), 260);

    // SPECIAL FX: Abyssal FreqShift spiraling dub echo on dubBus 12 (for Gong & snare dub throws!)
    dubSpiral = Greyhole.ar(FreqShift.ar(dubIn, dubShiftHz), delayTime: ghTime * 1.33, damp: 0.42,
                            size: 1.6, diff: 0.72, feedback: 0.62, modDepth: 0.22, modFreq: 0.8);
    dubSpiral = HPF.ar(LPF.ar(dubSpiral, 3800), 240);

    drumRoom = JPverb.ar(drumRevIn, t60: 1.35, damp: 0.38, size: 1.15, low: 0.22, mid: 0.92, high: 0.56, lowcut: 340, highcut: 5600);
    drums = (drumIn * 0.92) + ((drumIn * (1.38 + (paraFuzz * 1.2))).tanh * (0.14 + (paraFuzz * 0.18))) + (drumRoom * 0.36);

    musicRaw = (dryMusic * duckDry) + (((clouds * cloudsMix) + (jpv * jpMix) + (ghole * ghMix) + (dubSpiral * dubMix)) * duckWet);

    // SPECIAL FX 1: Akai S950 / Vintage 12-bit Sampler Grit on music bus (W1!)
    musicCrushed = LPF.ar(Latch.ar(musicRaw, Impulse.ar(s950Hz.clip(8000, 44100))), 7800);
    musicTot = Select.ar(s950Hz < 40000, [musicRaw, (musicRaw * 0.48) + (musicCrushed * 0.52)]);

    // SPECIAL FX 2: Parallel Multiband Molten Tube/Fuzz Overdrive on Bronze Mids (W2!)
    fuzzMid = BPF.ar(musicTot, 1150, 1.45);
    fuzzMid = ((fuzzMid * 5.2).tanh + ((fuzzMid * 2.8).clip2(0.45) * 0.45)) * 0.42;
    musicTot = musicTot + (fuzzMid * paraFuzz);

    // SPECIAL FX 3: Analog VHS / Cassette Tape Wow & Flutter pitch drift (W1!)
    flutterDel = 0.008 + (SinOsc.kr(0.85, 0, 0.0018) + LFNoise2.kr(3.4, 0.0009)) * tapeFlutter;
    musicTot = Select.ar(tapeFlutter > 0.05, [musicTot, DelayC.ar(musicTot, 0.03, flutterDel.clip(0.001, 0.025))]);

    bassTot = bassIn * duckB;

    macroEnv = EnvGen.kr(Env(
        [0.86, 0.96, 0.98, 0.98, 0.48, 0.48, 1.08, 1.16, 1.16, 0.98, 0.98, 0.0, 0.0],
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

# ---------------------------------------------------------------- FOUR EXPERIMENTAL GAMELAN x BREAKCORE WORLDS (W1..W4)
def get_spec(vid):
    if vid == "w1":
        # W1: TAPE-WARPED 94 JUNGLE PELOG — Akai S950 Grit + VHS Flutter + Lofi MiClouds + Dub Echoes (Pelog Barang 7, 164 BPM)
        return {
            "id": "w1", "fx_mode": "tape94",
            "title": "W1 — Tape-Warped 94 Jungle Pélog (S950 Grit · VHS Dub)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 164.0, "style": "jungle90s",
            "scale_order": ["2", "3", "5", "6", "7"],
            "buka": [(0,"7"),(1,"6"),(2,"7"),(3,"5"),(4,"3"),(5,"2"),(6,"3"),(7,"5"),(8,"7"),(9,"6"),(10,"5"),(11,"7")],
            "buka_inst": "gender",
            "balungan_act1": ["7","6","7","6", "5","3","2","3", "7","5","6","7", "5","3","2","6"],
            "patetan": ["7","6","5","3","2","5","7","6"],
            "balungan_act3": [
                "7","6","5","6", "7","5","3","2", "3","5","7","6", "5","3","5","6",
                "7","5","7","5", "6","5","3","2", "5","6","7","5", "3","5","7","6",
            ],
            "suwuk_nodes": ["7","6","5","3"], "final_seleh": "6",
            "breakMain": "rawcln", "breakAlt": "amen", "breakFill": "sdstck",
            "chopAmp": 0.74, "kick909Amp": 0.42, "kickDrive": 1.35, "subAmp": 0.46, "subReese": 0.48, "neuroMod": 0.15,
            "kendangAmp": 0.66, "bronzeDrive": 1.25, "drumCrushHz": 22000.0,
            "cloudsMode": 0, "cloudsPit": 0.0, "cloudsLofi": 1, "cloudsMix": 0.42,
            "jpTime": 4.2, "jpDamp": 0.36, "jpMix": 0.64, "ghMix": 0.32, "ghFb": 0.56,
            "tapeFlutter": 1.0, "s950Hz": 24000.0, "paraFuzz": 0.0, "dubShiftHz": -9.0, "dubMix": 0.42,
            "useResonator": False, "useRevBronze": False, "width": 0.90,
        }

    if vid == "w2":
        # W2: MOLTEN BRONZE OVERDRIVE — Parallel Tube/Fuzz Srepegan x Industrial 170 BPM Breakcore!
        return {
            "id": "w2", "fx_mode": "molten",
            "title": "W2 — Molten Bronze Overdrive (Fuzzed Srepegan × Industrial Breakcore)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 170.0, "style": "breakcore",
            "scale_order": ["1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"5"),(2,"6"),(3,"5"),(4,"3"),(5,"2"),(6,"3"),(7,"5"),(8,"6"),(9,"5"),(10,"3"),(11,"2")],
            "buka_inst": "saron",
            "balungan_act1": ["6","5","6","5", "3","2","1","6", "5","3","2","1", "2","3","5","6"],
            "patetan": ["6","5","3","2","1","2","5","6"],
            "balungan_act3": [
                "6","5","6","5", "3","2","3","6", "5","3","2","1", "3","2","1","6",
                "3","2","3","2", "5","3","5","6", "6","5","3","2", "1","2","3","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "amen", "breakAlt": "plead", "breakFill": "amen",
            "chopAmp": 0.74, "kick909Amp": 0.48, "kickDrive": 2.40, "subAmp": 0.56, "subReese": 0.80, "neuroMod": 0.70,
            "kendangAmp": 0.68, "bronzeDrive": 2.15, "drumCrushHz": 44100.0,
            "cloudsMode": 0, "cloudsPit": -12.0, "cloudsLofi": 0, "cloudsMix": 0.40,
            "jpTime": 3.8, "jpDamp": 0.34, "jpMix": 0.58, "ghMix": 0.26, "ghFb": 0.50,
            "tapeFlutter": 0.0, "s950Hz": 44100.0, "paraFuzz": 0.46, "dubShiftHz": -14.0, "dubMix": 0.30,
            "useResonator": False, "useRevBronze": True, "width": 0.84,
        }

    if vid == "w3":
        # W3: RESONATOR CATACOMB — Drums Exciting Sympathetic MiRings Bronze + Subterranean Slendro (E) x Neuro-Jungle!
        return {
            "id": "w3", "fx_mode": "resonator",
            "title": "W3 — Resonator Catacomb (Drums→MiRings Bronze · Low Sléndro)",
            "laras": "SL", "laras_rate": LARAS_RATE_E, "bpm": 162.0, "style": "techjungle",
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"6"),(2,"5"),(3,"6"),(4,"5"),(5,"3"),(6,"2"),(7,"5"),(8,"6"),(9,"5"),(10,"3"),(11,"2")],
            "buka_inst": "demung",
            "balungan_act1": ["6","5","6","5", "6","5","3","2", "5","3","5","3", "5","3","2","6"],
            "patetan": ["6","5","3","2","1","2","5","6"],
            "balungan_act3": [
                "6","5","6","5", "3","2","1","6", "5","6","5","3", "2","1","2","6",
                "3","5","3","2", "1","2","3","5", "6","5","3","2", "1","2","5","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "sdstck", "breakAlt": "amen", "breakFill": "amen",
            "chopAmp": 0.74, "kick909Amp": 0.44, "kickDrive": 1.65, "subAmp": 0.46, "subReese": 0.76, "neuroMod": 0.85,
            "kendangAmp": 0.72, "bronzeDrive": 1.35, "drumCrushHz": 44100.0,
            "cloudsMode": 0, "cloudsPit": -12.0, "cloudsLofi": 0, "cloudsMix": 0.46,
            "jpTime": 4.6, "jpDamp": 0.30, "jpMix": 0.70, "ghMix": 0.32, "ghFb": 0.56,
            "tapeFlutter": 0.25, "s950Hz": 44100.0, "paraFuzz": 0.16, "dubShiftHz": -18.0, "dubMix": 0.44,
            "useResonator": True, "useRevBronze": True, "width": 0.82,
        }

    if vid == "w4":
        # W4: RAVE-CORE LANCARAN GLITCH — 174 BPM Cyber-Ritual Slendro Lancaran x Stutter Breakcore + Reverse Bronze + FFT Blur!
        return {
            "id": "w4", "fx_mode": "raveglitch",
            "title": "W4 — Rave-Core Lancaran Glitch (174 BPM Sléndro × Glitchcore)",
            "laras": "SL", "laras_rate": LARAS_RATE_A, "bpm": 174.0, "style": "drillcore",
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            "buka": [(0,"3"),(1,"5"),(2,"6"),(3,"5"),(4,"3"),(5,"2"),(6,"1"),(7,"2"),(8,"3"),(9,"5"),(10,"3"),(11,"2")],
            "buka_inst": "bonang",
            "balungan_act1": ["3","5","6","5", "3","2","1","6", "2","3","5","3", "5","3","2","6"],
            "patetan": ["6","5","3","2","1","2","3","6"],
            "balungan_act3": [
                "3","2","3","2", "5","3","5","6", "2","3","2","1", "3","2","1","6",
                "5","6","5","3", "2","3","5","3", "6","5","3","2", "3","5","3","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "amen", "breakAlt": "rawcln", "breakFill": "plead",
            "chopAmp": 0.74, "kick909Amp": 0.46, "kickDrive": 1.85, "subAmp": 0.55, "subReese": 0.78, "neuroMod": 0.62,
            "kendangAmp": 0.66, "bronzeDrive": 1.55, "drumCrushHz": 26000.0,
            "cloudsMode": 3, "cloudsPit": 0.0, "cloudsLofi": 0, "cloudsMix": 0.48,
            "jpTime": 3.8, "jpDamp": 0.32, "jpMix": 0.60, "ghMix": 0.30, "ghFb": 0.52,
            "tapeFlutter": 0.0, "s950Hz": 44100.0, "paraFuzz": 0.22, "dubShiftHz": 12.0, "dubMix": 0.36,
            "useResonator": False, "useRevBronze": True, "width": 0.88,
        }
    raise ValueError(vid)

# ---------------------------------------------------------------- SCORE BUILDER
def build_sc_script(spec, osc_path):
    laras = spec["laras"]
    lrate = spec["laras_rate"]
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

    for bkey in ("amen", "rawcln", "sdstck", "bllstmp", "plead"):
        alloc_buf(f"brk:{bkey}", SMETA[bkey]["file"])
    alloc_buf("kick909", SMETA["kick909"])
    alloc_buf("clap1", SMETA["clap1"])

    for kname in ("DHA", "DHUNG", "DLANG", "LUNG", "TAK", "THUNG", "TONG", "KETIPUNG_TAK"):
        alloc_buf(f"ken:{kname}", GFULL[f"{kname}.wav"]["file"])
    for gkey in ("GAf", "GAp", "GSf", "GSp"):
        alloc_buf(f"gong:{gkey}", GFULL[f"{gkey}.wav"]["file"])
    alloc_buf("kethuk", GFULL["KtSL2.wav" if laras == "SL" else "KtPL6.wav"]["file"])
    alloc_buf("kempyang", GFULL["KpSL1.wav" if laras == "SL" else "KpPL6.wav"]["file"])

    def key_buf(inst, deg, high=False):
        wav = resolve_key_sample(inst, laras, deg, high=high)
        return alloc_buf(f"gam:{wav}", GFULL[wav]["file"])

    events = []
    def add_synth(t, sdef, group=10, **kwargs):
        if t < 0.008 or t > TARGET_DURATION - 0.15:
            return
        args = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def play_gam(t, inst, deg, dur=0.52, rel=0.30, amp=0.44, pan=0.0, high=False, hp=110.0, lp=8000.0, wet=1.02, ombak=0.004, drive=None, reverse=0):
        b = key_buf(inst, deg, high=high)
        drv = spec["bronzeDrive"] if drive is None else drive
        add_synth(t, "gamKeyFX", 10, out=4, wetBus=10, buf=b, rate=lrate,
                  dur=dur, rel=rel, amp=amp, pan=pan, hpHz=hp, lpHz=lp, wetSend=wet, ombak=ombak, drive=drv, reverse=reverse)

    def play_ken(t, kname, amp=0.55, pan=0.0, rate=1.0, rev=0.34):
        res_s = 0.55 if spec["useResonator"] else 0.0
        add_synth(t, "kendangFX", 10, out=30, drumWet=32, resBus=14, buf=buf_map[f"ken:{kname}"],
                  rate=rate, amp=amp * spec["kendangAmp"], hpHz=60.0, lpHz=7400.0, pan=pan, revSend=rev, resSend=res_s)

    def play_gong(t, gkey="GAf", amp=0.76, dur=4.5, rel=1.8, pan=0.0, wet=1.12, dub=0.55):
        add_synth(t, "gamGongFX", 10, out=4, wetBus=10, dubBus=12, buf=buf_map[f"gong:{gkey}"],
                  rate=lrate, dur=dur, rel=rel, amp=amp, pan=pan, hpHz=38.0, lpHz=4000.0,
                  wetSend=wet, dubSend=dub, drive=spec["bronzeDrive"] * 0.85)

    def play_colotomic(t, inst, deg, amp=0.54, dur=2.0, rel=0.95, pan=0.0, wet=1.02, dub=0.25):
        b = key_buf(inst, deg, high=False)
        hp = 58.0 if inst == "kempul" else 150.0
        add_synth(t, "gamGongFX", 10, out=4, wetBus=10, dubBus=12, buf=b,
                  rate=lrate, dur=dur, rel=rel, amp=amp, pan=pan, hpHz=hp, lpHz=4800.0,
                  wetSend=wet, dubSend=dub, drive=spec["bronzeDrive"] * 0.8)

    def fire_chop(t, bkey, sl_idx, dur, amp, r0=1.0, r1=None, pan=0.0, rev=0.28, dub=0.0, reverse=0, grit=1.32, crush=None, hp=110.0, lp=12800.0):
        bi = SMETA[bkey]
        base_r = bpm / bi["bpm"]
        rr0 = base_r * r0
        rr1 = base_r * (r0 if r1 is None else r1)
        cr = spec["drumCrushHz"] if crush is None else crush
        res_s = 0.65 if (spec["useResonator"] and sl_idx in (4, 12)) else 0.0
        add_synth(t, "breakChopFX", 10, out=30, drumWet=32, dubBus=12, resBus=14, buf=buf_map[f"brk:{bkey}"],
                  startFrac=(sl_idx % (16 * bi["bars"])) / (16.0 * bi["bars"]),
                  rateStart=rr0, rateEnd=rr1, dur=dur, amp=amp, hpHz=hp, lpHz=lp,
                  grit=grit, crushHz=cr, pan=pan, revSend=rev, dubSend=dub, resSend=res_s, reverse=reverse)

    # ================================================================
    # SECTION 1: POST-PROCESSED BUKA (0.85s -> 4.467s Flash #1!)
    # ================================================================
    play_gong(T_SIGIL, "GAp", amp=0.54, dur=3.8, rel=1.6, wet=1.25, dub=0.70)
    buka_len = 12
    buka_step = min(beat * 0.80, (T_DROP1 - 0.90) / buka_len)
    t_buka0 = T_DROP1 - buka_len * buka_step

    for idx, deg in spec["buka"]:
        tb = t_buka0 + idx * buka_step
        u = idx / float(buka_len)
        play_gam(tb, spec["buka_inst"], deg, dur=buka_step * 1.45, rel=0.45,
                 amp=0.44 + 0.14 * u, pan=-0.16 + 0.32 * (idx % 2), high=(spec["buka_inst"] == "bonang" and idx >= 9), wet=1.18)
        if idx >= 7:
            play_gam(tb, "demung", deg, dur=buka_step * 1.25, rel=0.30, amp=0.36 + 0.12 * u, pan=0.18, hp=120.0, lp=5400.0)
            play_gam(tb, "slenthem", deg, dur=buka_step * 1.40, rel=0.42, amp=0.40, pan=0.0, hp=65.0, lp=2400.0)
        if idx == 8:
            play_ken(tb, "DHUNG", amp=0.60)
        elif idx == 9:
            play_ken(tb, "TAK", amp=0.56, pan=-0.08)
        elif idx == 10:
            play_ken(tb, "DLANG", amp=0.70)
            if spec["useRevBronze"]:
                # Reverse Gender bronze suction straight into Flash #1!
                play_gam(tb, "gender", spec["final_seleh"], dur=buka_step * 1.9, rel=0.05, amp=0.52, pan=0.0, high=True, wet=1.30, reverse=1)
            for rj in range(4):
                fire_chop(tb + rj * (buka_step * 0.25), spec["breakMain"], 4, buka_step * 0.24,
                          spec["chopAmp"] * (0.30 + 0.14 * rj), r0=0.95 + 0.08 * rj, pan=-0.25 + 0.16 * rj, rev=0.48, dub=0.45)
        elif idx == 11:
            play_ken(tb, "DHA", amp=0.82)
            fire_chop(tb, spec["breakMain"], 5, buka_step * 0.60, spec["chopAmp"] * 0.72, r0=0.90, r1=1.22, rev=0.52, dub=0.55, reverse=1)
            fire_chop(tb + buka_step * 0.62, spec["breakMain"], 4, buka_step * 0.18, spec["chopAmp"] * 0.78, r0=1.15, pan=-0.18, rev=0.40, crush=12000.0 if spec["fx_mode"]=="raveglitch" else None)
            fire_chop(tb + buka_step * 0.80, spec["breakMain"], 4, buka_step * 0.18, spec["chopAmp"] * 0.84, r0=1.32, pan=0.18, rev=0.45, crush=9500.0 if spec["fx_mode"]=="raveglitch" else None)

    add_synth(T_SIGIL + 0.30, "sulingDark", 10, out=4, wetBus=10,
              midiStart=laras_midi(laras, spec["buka"][0][1], lrate, 1),
              midiEnd=laras_midi(laras, spec["final_seleh"], lrate, 1),
              slideSec=0.22, dur=2.2, atk=0.38, rel=0.95, amp=0.22, pan=0.20, wetSend=1.25)

    # ================================================================
    # HELPER: RENDER EXPERIMENTAL POST-PROCESSED GAMELAN ACT + BREAKCORE/JUNGLE!
    # ================================================================
    def render_fx_act(t_start, t_end, balungan, is_act3=False):
        n_beats = int(math.floor((t_end - t_start) / beat))
        gongan_len = 8 if (is_act3 or spec["style"] in ("breakcore", "drillcore")) else 16
        style = spec["style"]

        play_gong(t_start, "GAf", amp=0.86 if is_act3 else 0.80, dur=4.8, rel=1.8, wet=1.18, dub=0.65)
        play_colotomic(t_start, "kenong", spec["final_seleh"], amp=0.52, dur=1.8, rel=0.9, pan=0.26, wet=1.05, dub=0.35)
        add_synth(t_start, "kickClapFX", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                  rate=0.96, amp=spec["kick909Amp"] * 1.18, drive=spec["kickDrive"], hpHz=32.0, lpHz=4200.0, revSend=0.14)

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
            next_deg = balungan[(b_idx + 1) % len(balungan)]
            seleh_deg = balungan[((b_idx // 4) * 4 + 3) % len(balungan)]
            gatra_w = [0.84, 0.88, 0.96, 1.16][pos_4]
            act_boost = 1.10 if is_act3 else 1.00

            # W3 SPECIAL: Spawn sympathetic MiRings bronze resonator locked to current Gatra seleh (drums physically excite it!)
            if spec["useResonator"] and pos_4 == 0:
                add_synth(tb, "sympResonator", 15, inBus=14, out=4, wetBus=10,
                          midi=laras_midi(laras, seleh_deg, lrate, 0), dur=beat * 3.85,
                          amp=0.46 if is_act3 else 0.38, struct=0.56, bright=0.50, damp=0.72, wetSend=1.15)

            # A. COLOTOMIC CATHEDRAL
            if is_gong_beat:
                play_gong(tb, "GAf" if ((b_idx % 16) == 15 or gongan_len == 16) else "GSf",
                          amp=0.80 * act_boost, dur=4.4, rel=1.7, wet=1.18, dub=0.68)
            if is_seleh:
                play_colotomic(tb, "kenong", deg, amp=0.50 * act_boost, dur=beat * 3.4, rel=0.95, pan=0.30, wet=1.06, dub=0.35)
            elif is_act3 and pos_4 == 1:
                play_colotomic(tb, "kenong", deg, amp=0.32 * act_boost, dur=beat * 1.6, rel=0.55, pan=0.30, wet=0.94, dub=0.15)
            if pos_4 == 1 and (b_idx >= 4 or is_act3):
                play_colotomic(tb, "kempul", deg, amp=0.50 * act_boost, dur=beat * 2.6, rel=1.00, pan=-0.30, wet=1.02, dub=0.22)
            if pos_4 in (0, 2):
                add_synth(tb, "gamKeyFX", 10, out=4, wetBus=10, buf=buf_map["kethuk"], rate=lrate,
                          dur=beat * 0.65, rel=0.24, amp=0.28 * act_boost, pan=0.18, hpHz=140.0, lpHz=5400.0, wetSend=0.72, ombak=0.0, drive=spec["bronzeDrive"]*0.9)
            if is_act3 or pos_4 in (1, 3):
                add_synth(tb + beat * 0.5, "gamKeyFX", 10, out=4, wetBus=10, buf=buf_map["kempyang"], rate=lrate,
                          dur=beat * 0.45, rel=0.20, amp=0.22 * act_boost, pan=-0.18, hpHz=380.0, lpHz=8800.0, wetSend=0.85, ombak=0.0, drive=spec["bronzeDrive"]*0.8)

            # B. HEAVY BALUNGAN (Slenthem + Demung + Saron Barung + Peking)
            play_gam(tb, "slenthem", deg, dur=beat * 1.35, rel=0.45, amp=0.46 * gatra_w * act_boost, pan=0.02, hp=65.0, lp=2600.0, wet=0.86)
            play_gam(tb, "demung", deg, dur=beat * 1.00, rel=0.26, amp=0.48 * gatra_w * act_boost, pan=0.22, hp=140.0, lp=5800.0, wet=0.92)
            play_gam(tb, "saron", deg, dur=beat * 0.94, rel=0.22, amp=0.48 * gatra_w * act_boost, pan=-0.24, hp=220.0, lp=8400.0, wet=1.00)

            pk_deg = deg if (not is_act3 or pos_4 % 2 == 0) else next_deg
            play_gam(tb, "peking", pk_deg, dur=beat * 0.46, rel=0.14, amp=0.25 * gatra_w * act_boost, pan=-0.40, hp=480.0, lp=9400.0, wet=1.00)
            play_gam(tb + beat * 0.5, "peking", pk_deg, dur=beat * 0.46, rel=0.14, amp=0.22 * gatra_w * act_boost, pan=-0.40, hp=480.0, lp=9400.0, wet=1.00)

            # C. BONANG MIPIL -> IMBAL & SEKARAN + GENDER + GAMBANG + REVERSE BRONZE SWELLS!
            if not is_act3:
                pair_a = balungan[(b_idx - (pos_4 % 2)) % len(balungan)]
                pair_b = balungan[(b_idx - (pos_4 % 2) + 1) % len(balungan)]
                if pos_4 % 2 == 0:
                    play_gam(tb, "bonang", pair_a, dur=beat * 0.62, rel=0.28, amp=0.38, pan=0.36, high=False, hp=180.0, lp=7400.0, wet=1.06)
                    play_gam(tb + beat * 0.5, "bonang", pair_b, dur=beat * 0.56, rel=0.26, amp=0.34, pan=0.36, high=False, hp=180.0, lp=7400.0, wet=1.06)
                else:
                    play_gam(tb, "bonang", pair_a, dur=beat * 0.66, rel=0.30, amp=0.36, pan=0.36, high=False, hp=180.0, lp=7400.0, wet=1.06)
                    if is_seleh:
                        play_gam(tb, "bonang", deg, dur=beat * 0.96, rel=0.40, amp=0.38, pan=0.38, high=True, hp=300.0, lp=8000.0, wet=1.15)
                for sub_i in (0, 2):
                    play_gam(tb + sub_i * sub16, "bonang_p", pair_a if sub_i == 0 else pair_b,
                             dur=sub16 * 1.5, rel=0.18, amp=0.17, pan=-0.48, high=(sub_i == 2), hp=440.0, lp=8800.0, wet=1.08)
            else:
                imbal_lo, imbal_hi = deg, neighbor_deg(scale_ord, deg, 1)
                if pos_4 == 2:
                    sek = [neighbor_deg(scale_ord, next_deg, 2), neighbor_deg(scale_ord, next_deg, 1),
                           neighbor_deg(scale_ord, next_deg, -1), next_deg]
                    for si, sd in enumerate(sek):
                        play_gam(tb + si * sub16, "bonang", sd, dur=sub16 * 1.7, rel=0.22, amp=0.36 + 0.03 * si, pan=0.36, high=(si < 2), hp=220.0, lp=8000.0, wet=1.10)
                        play_gam(tb + si * sub16, "bonang_p", sd, dur=sub16 * 1.4, rel=0.16, amp=0.21, pan=-0.48, high=True, hp=460.0, lp=9000.0, wet=1.08)
                else:
                    play_gam(tb + 0 * sub16, "bonang", imbal_lo, dur=sub16 * 2.0, rel=0.24, amp=0.40 * gatra_w, pan=0.36, high=is_seleh, hp=200.0, lp=7800.0, wet=1.08)
                    play_gam(tb + 1 * sub16, "bonang_p", imbal_hi, dur=sub16 * 1.6, rel=0.18, amp=0.22, pan=-0.48, high=True, hp=480.0, lp=9000.0, wet=1.06)
                    play_gam(tb + 2 * sub16, "bonang", imbal_lo, dur=sub16 * 1.8, rel=0.22, amp=0.36, pan=0.36, high=False, hp=200.0, lp=7800.0, wet=1.06)
                    play_gam(tb + 3 * sub16, "bonang_p", imbal_hi, dur=sub16 * 1.5, rel=0.18, amp=0.24, pan=-0.48, high=True, hp=480.0, lp=9000.0, wet=1.06)

            play_gam(tb, "gender", neighbor_deg(scale_ord, deg, 1), dur=beat * 0.95, rel=0.42, amp=0.28 * act_boost, pan=0.46, high=True, hp=240.0, lp=6400.0, wet=1.18, ombak=0.005)
            play_gam(tb + beat * 0.5, "gender", deg, dur=beat * 0.90, rel=0.38, amp=0.26 * act_boost, pan=0.42, high=False, hp=180.0, lp=6000.0, wet=1.16, ombak=0.005)

            # Reverse bronze suction swells leading into every 8-beat Gong (W2, W3, W4)!
            if spec["useRevBronze"] and pos_4 == 2 and ((b_idx // 4) % 2 == 1):
                play_gam(tb, "gender", next_deg, dur=beat * 0.96, rel=0.04, amp=0.44 * act_boost, pan=-0.30, high=True, wet=1.35, reverse=1)

            if is_act3 or pos_4 in (2, 3):
                roffs = [1, 2, 1, 0] if is_seleh else [2, 1, 0, -1]
                for gi, roff in enumerate(roffs):
                    gd = deg if (is_seleh and gi == 3) else neighbor_deg(scale_ord, deg, roff)
                    play_gam(tb + gi * sub16, "gambang", gd, dur=sub16 * 1.3, rel=0.11,
                             amp=0.23 if is_act3 else 0.18, pan=-0.52 + 0.05 * gi, high=(gi in (1, 2)), hp=300.0, lp=8800.0, wet=0.90, ombak=0.0)

            if pos_4 == 0 and (b_idx % 8 == 0):
                add_synth(tb + beat * 0.35, "sulingDark", 10, out=4, wetBus=10,
                          midiStart=laras_midi(laras, deg, lrate, 1), midiEnd=laras_midi(laras, seleh_deg, lrate, 1),
                          slideSec=0.20, dur=beat * 2.5, atk=0.30, rel=0.80, amp=0.20 if not is_act3 else 0.23, pan=0.18, wetSend=1.25)

            # D. KENDANG CONDUCTING
            if pos_4 == 0:
                play_ken(tb, "DHUNG", amp=0.58 * act_boost, pan=0.04)
                play_ken(tb + 2 * sub16, "TAK", amp=0.42 * act_boost, pan=-0.06)
            elif pos_4 == 1:
                play_ken(tb, "THUNG", amp=0.48 * act_boost, pan=0.06)
                play_ken(tb + 2 * sub16, "DHA", amp=0.60 * act_boost, pan=0.0)
            elif pos_4 == 2:
                play_ken(tb, "TAK", amp=0.46 * act_boost, pan=-0.06)
                play_ken(tb + 2 * sub16, "DLANG", amp=0.64 * act_boost, pan=0.0)
                play_ken(tb + 3 * sub16, "KETIPUNG_TAK", amp=0.46 * act_boost, pan=-0.08)
            else:
                play_ken(tb, "DHA", amp=0.76 * act_boost, pan=0.0, rev=0.46)
                if is_gong_beat:
                    play_ken(tb + 2 * sub16, "DLANG", amp=0.66 * act_boost, pan=0.04, rev=0.46)

            # E. LARAS-TUNED NEURO-REESE & GLIDING 808 BASS
            cur_sub_hz = laras_sub_hz(laras, deg, lrate)
            if pos_4 == 0:
                add_synth(tb, "neuroLarasBass", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.055, dur=beat * 1.55, amp=spec["subAmp"] * act_boost, reese=spec["subReese"],
                          neuroMod=spec["neuroMod"], cfBase=0.15, cfPeak=0.44 if is_act3 else 0.30, reson=0.36, drive=2.0)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 1:
                add_synth(tb + 2 * sub16, "neuroLarasBass", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.04, dur=beat * 1.05, amp=spec["subAmp"] * 0.90 * act_boost, reese=spec["subReese"] * 1.12,
                          neuroMod=spec["neuroMod"], cfBase=0.16, cfPeak=0.46 if is_act3 else 0.32, reson=0.38, drive=2.1)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 3:
                add_synth(tb, "neuroLarasBass", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.045, dur=beat * 0.98, amp=spec["subAmp"] * 1.08 * act_boost, reese=spec["subReese"] * 1.18,
                          neuroMod=spec["neuroMod"], cfBase=0.16, cfPeak=0.48 if is_act3 else 0.34, reson=0.38, drive=2.15)
                prev_sub_hz = cur_sub_hz

            # F. EXPERIMENTAL BREAKCORE / JUNGLE CHOPPER (Tape-stops, Bit-crushed Stutters, Pitch-Ramps, Dub Throws!)
            if pos_4 == 0:
                g_idx = b_idx // 4
                b_main, b_alt, b_fill = spec["breakMain"], spec["breakAlt"], spec["breakFill"]
                c_amp = spec["chopAmp"] * (1.08 if is_act3 else 0.94)
                is_gongan_end = (g_idx % (2 if gongan_len == 8 else 4)) == (1 if gongan_len == 8 else 3)
                is_last_act1 = (not is_act3) and (tb + 4.5 * beat >= T_BASTION)

                if style == "jungle90s":
                    patterns = [[0,1,2,3, 4,5,6,7, 8,9,10,11, 4,5,14,15], [0,1,4,3, 4,6,7,9, 10,11,4,7, 12,13,10,11]]
                elif style == "techjungle":
                    patterns = [[0,1,2,3, 4,5,6,7, 10,11,4,7, 12,13,14,15], [0,0,2,3, 4,5,4,7, 8,10,11,4, 12,4,14,7]]
                else:
                    patterns = [[0,1,4,7, 4,5,10,11, 0,10,4,7, 12,4,14,4], [0,0,2,4, 4,7,6,4, 10,11,4,14, 4,12,4,7]]
                smap = patterns[(g_idx + (1 if is_act3 else 0)) % len(patterns)]

                for st in range(16):
                    ts = tb + st * sub16
                    if ts >= g_max_t:
                        break

                    # DRAMATIC TAPE-STOP BRAKE RIGHT INTO DARK BASTION (W2 & W4)!
                    if is_last_act1 and st == 12 and spec["fx_mode"] in ("molten", "raveglitch"):
                        fire_chop(ts, b_main, 4, min(sub16 * 3.8, g_max_t - ts), c_amp * 1.05,
                                  r0=1.05, r1=0.22, pan=0.0, rev=0.55, dub=0.70, grit=1.65)
                        break

                    # ACT III GONGAN-END: 32nd/64th-note Pitch-Ramped & Bit-Crushed Breakcore Rush!
                    if is_act3 and is_gongan_end and st == 12:
                        if style in ("breakcore", "drillcore"):
                            n_rat = 12 if style == "drillcore" else 8
                            rat_dt = (4.0 * sub16) / n_rat
                            for ri in range(n_rat):
                                tr = ts + ri * rat_dt
                                if tr >= g_max_t:
                                    break
                                u = ri / float(max(1, n_rat - 1))
                                semi = (-2.0 + 10.0 * u) if (g_idx % 2 == 0) else (7.0 - 12.0 * u)
                                cr_hz = (9000.0 + 12000.0 * (1.0 - u)) if spec["fx_mode"] == "raveglitch" else spec["drumCrushHz"]
                                fire_chop(tr, b_main, 4 if ri % 3 != 2 else 12, rat_dt * 1.05,
                                          c_amp * (0.78 + 0.24 * u), r0=2.0 ** (semi / 12.0),
                                          pan=-0.45 + 0.90 * (ri % 2), rev=0.38, dub=0.52 if ri == n_rat - 1 else 0.0,
                                          grit=1.55, crush=cr_hz)
                        else:
                            fire_chop(ts, b_main, 5, sub16 * 1.9, c_amp * 0.90, r0=0.92, r1=1.18, rev=0.45, dub=0.58, reverse=1)
                            for ri in range(4):
                                tr = ts + (2.0 * sub16) + ri * sub32
                                if tr < g_max_t:
                                    fire_chop(tr, b_fill, 4, sub32 * 1.1, c_amp * (0.82 + 0.06 * ri),
                                              r0=2.0 ** ((ri * 1.8) / 12.0), pan=-0.30 + 0.60 * (ri % 2), rev=0.36, dub=0.45 if ri == 3 else 0.0)
                        break

                    if is_act3 and st == 14 and not is_gongan_end:
                        if style in ("breakcore", "drillcore"):
                            for ri in range(4):
                                tr = ts + ri * sub32
                                if tr < g_max_t:
                                    fire_chop(tr, b_alt if ri % 2 else b_main, 4, sub32 * 1.08,
                                              c_amp * (0.76 + 0.08 * ri), r0=2.0 ** (((ri - 1) * 2.4) / 12.0),
                                              pan=-0.34 + 0.68 * (ri % 2), rev=0.32, grit=1.48,
                                              crush=11000.0 if (spec["fx_mode"]=="raveglitch" and ri >= 2) else None)
                            break
                        else:
                            fire_chop(ts, b_alt, 5, sub16 * 1.9, c_amp * 0.78, r0=1.0, r1=1.12, pan=0.14, rev=0.42, dub=0.48, reverse=1)
                            break

                    if (not is_act3) and is_gongan_end and st == 14:
                        for ri in range(4):
                            tr = ts + ri * sub32
                            if tr < g_max_t:
                                fire_chop(tr, b_main, 4, sub32 * 1.1, c_amp * (0.72 + 0.07 * ri),
                                          r0=2.0 ** ((ri * 1.2) / 12.0), pan=-0.22 + 0.44 * (ri % 2), rev=0.34, dub=0.42 if ri == 3 else 0.0)
                        break

                    sl = smap[st]
                    use_b = b_alt if (st in (8, 9, 10, 11) and (g_idx % 2 == 1 or is_act3)) else b_main
                    p_semi = (2.0 if style != "techjungle" else -2.0) if (is_act3 and st in (6, 13)) else 0.0
                    dub_throw = 0.62 if (st == 12 and g_idx % 2 == 1) else (0.36 if (st == 4 and style == "jungle90s") else 0.0)
                    fire_chop(ts, use_b, sl, min(sub16 * 1.12, g_max_t - ts),
                              c_amp * (1.06 if st in (0, 4, 10, 12) else 0.88),
                              r0=2.0 ** (p_semi / 12.0), pan=(-0.10 if st % 4 == 2 else (0.10 if st % 4 == 3 else 0.0)),
                              rev=0.30 if st in (4, 12) else 0.20, dub=dub_throw,
                              grit=1.55 if spec["fx_mode"] == "molten" else (1.40 if is_act3 else 1.26), lp=13200.0 if is_act3 else 10800.0)

                k_steps = [0, 10] if not is_act3 else ([0, 6, 10] if style != "jungle90s" else [0, 10, 12])
                for ks in k_steps:
                    tk = tb + ks * sub16
                    if tk < g_max_t:
                        add_synth(tk, "kickClapFX", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                                  rate=0.95, amp=spec["kick909Amp"] * (1.06 if is_act3 else 0.90),
                                  drive=spec["kickDrive"], hpHz=32.0, lpHz=3800.0, revSend=0.10)
                if is_act3 and (tb + 12 * sub16 < g_max_t):
                    add_synth(tb + 12 * sub16, "kickClapFX", 10, out=30, drumWet=32, buf=buf_map["clap1"],
                              rate=0.92, amp=0.22, drive=1.2, hpHz=380.0, lpHz=8600.0, revSend=0.45)

    render_fx_act(T_DROP1, T_BASTION, spec["balungan_act1"], is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = HAUNTING POST-PROCESSED WAYANG PATETAN (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - 4.0 * beat
    play_gong(T_BASTION + 0.04, "GAp", amp=0.48, dur=4.0, rel=1.8, wet=1.35, dub=0.80)
    pat = spec["patetan"]
    pat_step = (t_inh - T_BASTION - 0.14) / max(1, len(pat))
    for pi, pdeg in enumerate(pat):
        tp = T_BASTION + 0.10 + pi * pat_step
        play_gam(tp, "gender", pdeg, dur=pat_step * 2.2, rel=0.95, amp=0.46, pan=-0.38 + 0.76 * (pi % 2),
                 high=(pi % 3 == 1), hp=160.0, lp=5400.0, wet=1.32, ombak=0.005, drive=1.0)
        if pi in (0, 4):
            play_gam(tp, "slenthem", pdeg, dur=pat_step * 3.2, rel=1.10, amp=0.40, pan=0.0, hp=65.0, lp=2200.0, wet=1.10, drive=1.0)
        if pi % 2 == 0:
            play_gam(tp + pat_step * 0.35, "gambang", neighbor_deg(scale_ord, pdeg, 1), dur=pat_step * 0.9, rel=0.22,
                     amp=0.24, pan=0.40, high=True, hp=300.0, lp=6800.0, wet=1.15, ombak=0.0, drive=1.0)

    add_synth(T_BASTION + 0.28, "sulingDark", 10, out=4, wetBus=10,
              midiStart=laras_midi(laras, pat[1], lrate, 1), midiEnd=laras_midi(laras, pat[3], lrate, 1),
              slideSec=0.18, dur=1.20, atk=0.30, rel=0.85, amp=0.23, pan=-0.18, wetSend=1.35)
    add_synth(T_BASTION + 1.38, "sulingDark", 10, out=4, wetBus=10,
              midiStart=laras_midi(laras, pat[3], lrate, 1), midiEnd=laras_midi(laras, spec["final_seleh"], lrate, 1),
              slideSec=0.18, dur=1.15, atk=0.28, rel=0.80, amp=0.25, pan=0.18, wetSend=1.35)

    # Inhale Pickup (t_inh -> 17.367s)
    inh_dur = T_DROP2 - t_inh
    add_synth(t_inh, "warpBreakSwell", 10, out=30, wetBus=10, buf=buf_map[f"brk:{spec['breakMain']}"],
              dur=inh_dur, amp=0.36, pitchStart=0.72, pitchEnd=1.55)
    if spec["useRevBronze"]:
        play_gam(t_inh + inh_dur * 0.35, "gender", spec["final_seleh"], dur=inh_dur * 0.62, rel=0.04, amp=0.56, pan=0.0, high=True, wet=1.35, reverse=1)
    inh_notes = spec["balungan_act3"][-8:]
    for ii in range(8):
        u = ii / 8.0
        ti = t_inh + ii * (inh_dur / 8.0)
        ideg = inh_notes[ii % len(inh_notes)]
        play_gam(ti, "bonang", ideg, dur=0.28, rel=0.22, amp=0.30 + 0.22 * u, pan=-0.30 + 0.60 * (ii % 2), high=(ii >= 4), hp=200.0, lp=7600.0, wet=1.08)
        play_gam(ti, "saron", ideg, dur=0.24, rel=0.16, amp=0.26 + 0.22 * u, pan=-0.18, hp=220.0, lp=8000.0, wet=0.98)
        play_ken(ti, ["DHUNG","TAK","THUNG","DHA","TAK","DLANG","DHA","DLANG"][ii], amp=0.48 + 0.34 * u, pan=-0.06 + 0.12 * (ii % 2))
        if ii >= 4:
            n_sub = 2 if ii < 6 else 4
            dt_s = (inh_dur / 8.0) / n_sub
            for sj in range(n_sub):
                fire_chop(ti + sj * dt_s, spec["breakMain"], 4, dt_s * 1.05,
                          spec["chopAmp"] * (0.48 + 0.44 * u), r0=2.0 ** (((u * 6.0) + sj * 0.5) / 12.0),
                          pan=-0.34 + 0.68 * (sj % 2), rev=0.42, dub=0.40 if ii == 7 else 0.0, grit=1.48)

    # ================================================================
    # SECTION 3: ACT III = FULL-THROTTLE POST-PROCESSED CLIMAX (17.367s -> 28.367s)
    # ================================================================
    render_fx_act(T_DROP2, T_VICTORY, spec["balungan_act3"], is_act3=True)

    # ================================================================
    # SECTION 4: 4 RITUAL NODES (28.367..29.417s) = SUWUK + BREAKCORE ROLL -> FINAL GONG AGENG (29.817s)!
    # ================================================================
    for idx, tn in enumerate(T_RITUAL_NODES):
        ndeg = spec["suwuk_nodes"][idx]
        play_gam(tn, "slenthem", ndeg, dur=0.58, rel=0.35, amp=0.56, pan=0.0, hp=65.0, lp=2600.0, wet=1.02)
        play_gam(tn, "demung", ndeg, dur=0.45, rel=0.24, amp=0.52, pan=0.22, hp=140.0, lp=5600.0, wet=1.04)
        play_gam(tn, "saron", ndeg, dur=0.42, rel=0.22, amp=0.54, pan=-0.22, hp=220.0, lp=8200.0, wet=1.08)
        play_gam(tn, "bonang", ndeg, dur=0.50, rel=0.30, amp=0.50, pan=0.34, high=(idx >= 2), hp=200.0, lp=8000.0, wet=1.12)
        play_colotomic(tn, "kenong", ndeg, amp=0.50, dur=0.95, rel=0.55, pan=-0.30 + 0.20 * idx, wet=1.15, dub=0.45)
        play_ken(tn, ["DHUNG","DHA","DLANG","DHA"][idx], amp=0.80 + 0.05 * idx, rev=0.48)
        add_synth(tn, "neuroLarasBass", 10, out=20, freqStart=laras_sub_hz(laras, ndeg, lrate), freqEnd=laras_sub_hz(laras, ndeg, lrate),
                  glide=0.01, dur=0.38, amp=spec["subAmp"] * 1.08, reese=spec["subReese"], neuroMod=spec["neuroMod"], cfBase=0.20, cfPeak=0.48)
        n_roll = 2 if idx < 2 else (4 if idx == 2 else 6)
        span_n = (T_RITUAL_NODES[idx + 1] - tn) if idx < 3 else (T_VICTORY - tn)
        for rj in range(n_roll):
            tr = tn + rj * (span_n / n_roll)
            fire_chop(tr, spec["breakMain"], 4 if rj % 2 == 0 else 12, (span_n / n_roll) * 1.05,
                      spec["chopAmp"] * (0.86 + 0.05 * idx), r0=2.0 ** ((idx * 1.5 + rj * 0.9) / 12.0),
                      pan=-0.36 + 0.72 * (rj % 2), rev=0.42, dub=0.45 if rj == 0 else 0.0, grit=1.55)

    # FINAL COLOSSAL GONG AGENG + SPIRALING DUB ECHO ON VICTORY (29.817s) -> Exact silence by 33.9s!
    fdeg = spec["final_seleh"]
    play_gong(T_VICTORY, "GAf", amp=0.94, dur=4.0, rel=1.6, wet=1.35, dub=0.85)
    play_colotomic(T_VICTORY, "kenong", fdeg, amp=0.60, dur=3.4, rel=1.4, pan=0.28, wet=1.25, dub=0.55)
    play_colotomic(T_VICTORY, "kempul", fdeg, amp=0.54, dur=3.2, rel=1.3, pan=-0.28, wet=1.20, dub=0.40)
    play_gam(T_VICTORY, "slenthem", fdeg, dur=3.2, rel=1.3, amp=0.58, pan=0.0, hp=60.0, lp=2400.0, wet=1.10)
    play_gam(T_VICTORY, "saron", fdeg, dur=2.4, rel=1.0, amp=0.48, pan=-0.22, hp=220.0, lp=8000.0, wet=1.18)
    play_gam(T_VICTORY, "bonang", fdeg, dur=2.6, rel=1.1, amp=0.50, pan=0.34, high=True, hp=200.0, lp=7800.0, wet=1.22)
    play_gam(T_VICTORY + 0.04, "gender", fdeg, dur=2.8, rel=1.2, amp=0.46, pan=-0.38, high=False, hp=180.0, lp=6200.0, wet=1.30)
    play_ken(T_VICTORY, "DHA", amp=0.88, pan=0.0, rev=0.55)
    add_synth(T_VICTORY, "neuroLarasBass", 10, out=20, freqStart=laras_sub_hz(laras, fdeg, lrate), freqEnd=laras_sub_hz(laras, fdeg, lrate),
              glide=0.01, dur=2.4, amp=spec["subAmp"] * 1.05, reese=0.34, neuroMod=0.2, cfBase=0.14, cfPeak=0.32)
    add_synth(T_VICTORY, "kickClapFX", 10, out=30, drumWet=32, buf=buf_map["kick909"],
              rate=0.92, amp=spec["kick909Amp"] * 1.15, drive=spec["kickDrive"], hpHz=32.0, lpHz=3600.0, revSend=0.22)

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
    # Group 15 sits AFTER Group 10 (drums/gamelan) and BEFORE Group 20 (master rack) for MiRings drum resonator!
    lines.append("    scoreList.add([0.0, [\\g_new, 15, 3, 10]]);")
    lines.append("    scoreList.add([0.0, [\\g_new, 20, 3, 15]]);")
    for bnum, bpath in buf_files:
        lines.append(f'    scoreList.add([0.0, [\\b_allocRead, {bnum}, "{bpath}"]]);')
    lines.append(
        f"    scoreList.add([0.005, [\\s_new, \\fxMasterRack, 100, 0, 20, "
        f"\\cloudsMode, {spec['cloudsMode']}, \\cloudsPit, {spec['cloudsPit']}, \\cloudsLofi, {spec['cloudsLofi']}, \\cloudsMix, {spec['cloudsMix']}, "
        f"\\jpTime, {spec['jpTime']}, \\jpDamp, {spec['jpDamp']}, \\jpMix, {spec['jpMix']}, "
        f"\\ghMix, {spec['ghMix']}, \\ghTime, {sub16 * 3.0:.4f}, \\ghFb, {spec['ghFb']}, "
        f"\\tapeFlutter, {spec['tapeFlutter']}, \\s950Hz, {spec['s950Hz']}, \\paraFuzz, {spec['paraFuzz']}, "
        f"\\dubShiftHz, {spec['dubShiftHz']}, \\dubMix, {spec['dubMix']}, \\width, {spec['width']}, "
        f"\\tDrop1, {T_DROP1}, \\tBastion, {T_BASTION}, \\tInhale, {t_inh:.4f}, "
        f"\\tDrop2, {T_DROP2}, \\tVictory, {T_VICTORY}]]);"
    )
    for t_ev, msg in events:
        lines.append(f"    scoreList.add([{t_ev:.5f}, {msg}]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.02:.3f}, [\\g_freeAll, 10]]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.025:.3f}, [\\g_freeAll, 15]]);")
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

def master_wav(raw_wav, final_wav, final_mp3, fx_mode="molten"):
    y, sr = sf.read(raw_wav, dtype="float64")
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    y = np.nan_to_num(y, nan=0.0, posinf=0.0, neginf=0.0)
    n_target = int(round(TARGET_DURATION * sr))
    if len(y) > n_target:
        y = y[:n_target]
    elif len(y) < n_target:
        y = np.pad(y, ((0, n_target - len(y)), (0, 0)))

    hi_gain = 1.2 if fx_mode == "tape94" else 2.2
    sos = np.vstack([
        biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
        biquad_sos("peaking", 270.0, 0.80, -3.4, sr),
        biquad_sos("peaking", 1200.0, 0.72, 1.6, sr),
        biquad_sos("peaking", 3200.0, 0.78, 1.4, sr),
        biquad_sos("highshelf", 7400.0, 0.70, hi_gain, sr),
    ])
    y[:, 0] = sosfilt(sos, y[:, 0])
    y[:, 1] = sosfilt(sos, y[:, 1])

    i0, i1 = int(T_DROP2 * sr), min(len(y), int(T_VICTORY * sr))
    cl_rms = math.sqrt(float(np.mean(y[i0:i1] ** 2)) + 1e-12)
    gain = min(6.0, max(0.20, (10.0 ** (-10.4 / 20.0)) / cl_rms))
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

    master_wav(raw_wav, fin_wav, fin_mp3, fx_mode=spec["fx_mode"])
    return (vid, True, f"{spec['title']} -> {fin_mp3} (bufs={n_bufs}, evs={n_evs}, raw={wav_sz:,}B, mp3={os.path.getsize(fin_mp3):,}B, sc_rc={r2.returncode})")

def main():
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["w1", "w2", "w3", "w4"]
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
