#!/usr/bin/env python3
"""
Dark Cavernous Javanese Gamelan Gendhing x Breakcore & Jungle Composer (T1..T4)

Combines ACTUAL authentic Javanese Karawitan structures (Buka -> Srepegan / Ladrang /
Gangsaran -> Wayang Patetan -> Sampakan battle climax -> Suwuk final Gong Ageng) played
on Casa da Musica's 181-key studio Javanese Gamelan orchestra WITH:
  - Vast dark Candi stone-temple reverb (Eventide JPverb 3.6-4.4s + Greyhole dub echoes
    + MiClouds -12st sub-octave shadow / Mode 3 FFT spectral blur), tightly sidechain-ducked
    by the drums so cavernous tails BLOOM between razor-sharp transients without mud!
  - True Breakcore & 90s Jungle chopper engine: 32nd/64th-note pitch-ramped snare rushes,
    Akai-style pitched AMEN / RawCln / Sidestick / Plead live mid-bar break swaps, reverse
    suction hits into every Kenong & Gong Ageng, and laras-tuned Jungle 808 + snarling Reese!

Four Dark Cavernous Gendhing x Breakcore / Jungle Worlds (synced to TRAILER_KINETIC_TIMINGS.md):
  T1: Candi Amen Breakcore    (Pelog Nem,      168.0 BPM) — Midnight temple Srepegan x Breakcore AMEN rushes & -12st bronze shadow
  T2: Barang Jungle Catacomb  (Pelog Barang 7, 164.0 BPM) — Dark 90s Atmospheric Jungle (Photek/Source Direct) x Court Ladrang Pelog 7
  T3: Sampakan Spectral Core  (Pelog Nem/4,    172.0 BPM) — Blistering 172 BPM Drill'n'Bass Breakcore x MiClouds Mode 3 FFT Spectral Gamelan
  T4: Bawah Tanah Gangsaran   (Low Slendro E,  162.0 BPM) — Subterranean down-tuned (-5st) Slendro Gangsaran x Dark Techstep Jungle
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

# Default calibration: tumbuk nem '6' -> exact A (220/440/880 Hz).
# T4 uses SUBTERRANEAN_RATE = 0.731 -> tumbuk nem '6' = exact E (164.8/329.6 Hz, dark 5th of A minor)!
LARAS_RATE_A = 0.976
LARAS_RATE_E = 0.7312

def raw_slenthem_hz(laras, deg):
    d = str(deg)
    if laras == "SL":
        k = f"GSSL{d}.wav"
        return GFULL.get(k, GFULL["GSSL6.wav"])["hz"]
    k = f"GSPL{d}.wav"
    return GFULL.get(k, GFULL["GSPL6.wav"])["hz"]

def laras_sub_hz(laras, deg, laras_rate):
    hz = raw_slenthem_hz(laras, deg) * laras_rate
    sub = hz * 0.5
    while sub > 86.0:
        sub *= 0.5
    while sub < 40.0:
        sub *= 2.0
    return sub

def laras_suling_midi(laras, deg, laras_rate, oct_shift=1):
    hz = raw_slenthem_hz(laras, deg) * laras_rate * (2.0 ** oct_shift)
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

# ---------------------------------------------------------------- SUPERCOLLIDER DARK CANDI + BREAKCORE SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. REAL JAVANESE BRONZE KEY (Dark warm stone-temple voice with pemade damping + heavy wet send!)
SynthDef(\gamKeyDark, { |out=4, wetBus=10, buf=20, rate=0.976, dur=0.55, rel=0.28, amp=0.45,
    pan=0.0, hpHz=110, lpHz=7800, wetSend=0.95, ombak=0.004|
    var sig, sigR, env, r2;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), loop: 0);
    r2 = rate * (1.0 + ombak);
    sigR = Select.ar(ombak > 0.0005, [
        sig[1],
        (sig[1] * 0.58) + (PlayBuf.ar(2, buf, r2 * BufRateScale.kr(buf), loop: 0)[1] * 0.42)
    ]);
    env = EnvGen.kr(Env.linen(0.0015, (dur - 0.002).max(0.03), rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar([sig[0], sigR], lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.92);
    Out.ar(wetBus, sig * wetSend * 1.12);
}).asBytes;

// 2. CEREMONIAL GONG AGENG / SUWUKAN / KEMPUL / KENONG (Huge dark cavern boom!)
SynthDef(\gamGongDark, { |out=4, wetBus=10, buf=20, rate=0.976, dur=4.5, rel=1.8, amp=0.68,
    pan=0.0, hpHz=38, lpHz=3800, wetSend=1.05|
    var sig, env;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), loop: 0);
    env = EnvGen.kr(Env.linen(0.004, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.82);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 3. REAL KENDANG CONDUCTOR (With darker punch + cavernous room send!)
SynthDef(\kendangHit, { |out=30, drumWet=32, buf=30, rate=1.0, amp=0.62, hpHz=60, lpHz=7200, pan=0.0, revSend=0.36|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 4. DARK HAUNTING JAVANESE SULING BAMBOO FLUTE (Zero meow — dark ghostly temple breath!)
SynthDef(\sulingDark, { |out=4, wetBus=10, midiStart=69.0, midiEnd=69.0, slideSec=0.18, dur=1.8,
    atk=0.30, rel=0.85, amp=0.24, pan=0.0, wetSend=1.15|
    var pit, gateEnv, elem, flute, env, sig;
    pit = EnvGen.kr(Env([midiStart, midiEnd], [slideSec], \sine)) + (SinOsc.kr(4.5, Rand(0, 6.28)) * 0.09);
    gateEnv = EnvGen.kr(Env([0, 1, 1, 0], [atk, (dur - atk).max(0.08), 0.18], \sine));
    elem = MiElements.ar(0, 0, gate: gateEnv, pit: pit, strength: 0.44, contour: 0.20,
                         bow_level: 0.24, blow_level: 0.68, strike_level: 0.0,
                         flow: 0.46, mallet: 0.25, bow_timb: 0.30, blow_timb: 0.40, strike_timb: 0.35,
                         geom: 0.38, bright: 0.28, damp: 0.82, pos: 0.32, space: 0.45, model: 0);
    flute = (SinOsc.ar(pit.midicps) * 0.20) + BPF.ar(PinkNoise.ar(0.06), pit.midicps * 2.0, 0.38);
    env = EnvGen.kr(Env.linen(atk * 0.8, dur, rel, 1.0, \sine), doneAction: 2);
    sig = HPF.ar(LPF.ar((elem * 0.72) + (flute ! 2), 2100), 280);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.46);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 5. LARAS-TUNED DARK JUNGLE 808 + SNARLING REESE BASS (Glides cleanly on exact Slenthem/Gong Hz!)
SynthDef(\jungleReese, { |out=20, freqStart=55.0, freqEnd=55.0, glide=0.06, dur=0.55, amp=0.44,
    reese=0.58, cfBase=0.14, cfPeak=0.40, reson=0.34, drive=1.85|
    var freq, sub, saw1, saw2, saw3, raw, fEnv, filt, sat, env, sig;
    freq = EnvGen.kr(Env([freqStart, freqEnd], [glide.max(0.008)], \exp));
    sub = SinOsc.ar(freq) + (SinOsc.ar(freq * 2.0) * 0.20);
    // Triple-detuned dark 90s Jungle / Techstep Reese
    saw1 = Saw.ar(freq * 0.992);
    saw2 = Saw.ar(freq * 1.008);
    saw3 = Pulse.ar(freq * 0.5, 0.42) * 0.35;
    raw = (sub * 0.68) + (((saw1 + saw2) * 0.46 + saw3) * reese);
    fEnv = EnvGen.kr(Env.perc(0.008, (dur * 0.62).clip(0.06, 0.32), 1.0, -3.2));
    filt = MiRipples.ar(raw, cf: (cfBase + (cfPeak * fEnv)).clip(0.05, 0.82), reson: reson, drive: drive);
    sat = (filt * 1.25).tanh;
    env = EnvGen.kr(Env.linen(0.005, (dur - 0.015).max(0.04), 0.07, 1.0, -3), doneAction: 2);
    sig = HPF.ar(BPeakEQ.ar(sat, 108, 0.85, 2.2), 30) * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

// 6. BREAKCORE / JUNGLE CHOPPER (Supports pitch-ramps, reverse suction, grit saturation, dark dub throws!)
SynthDef(\breakChop, { |out=30, drumWet=32, wetBus=10, buf=0, startFrac=0.0, rateStart=1.0, rateEnd=1.0,
    dur=0.10, amp=0.74, hpHz=110, lpHz=12500, grit=1.28, pan=0.0, revSend=0.28, dubSend=0.0, reverse=0|
    var frames, startPos, rEnv, playRate, sig, env;
    frames = BufFrames.kr(buf);
    startPos = (startFrac * frames).clip(0, frames - 64);
    rEnv = XLine.kr(rateStart.max(0.15), rateEnd.max(0.15), dur.max(0.015));
    playRate = rEnv * BufRateScale.kr(buf) * Select.kr(reverse > 0.5, [1.0, -1.0]);
    sig = PlayBuf.ar(1, buf, playRate, startPos: startPos, loop: 1);
    env = EnvGen.kr(Env.linen(0.0015, (dur - 0.004).max(0.008), 0.006, 1.0, \lin), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    // Punchy Akai S950 / breakcore saturation + gentle mid carve so dark bronze sings through!
    sig = ((sig * grit).tanh * 0.85) + (sig * 0.25);
    sig = BPeakEQ.ar(sig, 880, 1.1, -2.0);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
    Out.ar(wetBus, sig * dubSend);
}).asBytes;

// 7. REAL 909 KICK & STEREO ROOM CLAP
SynthDef(\realOneShot, { |out=30, drumWet=32, buf=16, rate=1.0, amp=0.44, hpHz=32, lpHz=7200, pan=0.0, revSend=0.14|
    var sig;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lpHz), hpHz);
    sig = Balance2.ar(sig[0], sig[1], pan) * amp;
    Out.ar(out, sig);
    Out.ar(drumWet, sig * revSend);
}).asBytes;

// 8. WARP1 DARK GRANULAR REVERSE BREAK SWELL
SynthDef(\warpBreakSwell, { |out=30, wetBus=10, buf=0, dur=1.2, amp=0.34, pitchStart=0.70, pitchEnd=1.50|
    var ptr, pit, sig, env, cf;
    ptr = Line.kr(0.88, 0.12, dur);
    pit = XLine.kr(pitchStart, pitchEnd, dur);
    sig = Warp1.ar(1, buf, ptr, pit, windowSize: 0.09, envbufnum: -1, overlaps: 6, windowRandRatio: 0.28);
    cf = XLine.kr(380, 5400, dur);
    env = EnvGen.kr(Env([0.001, 1.0, 0.001], [dur * 0.94, dur * 0.06], [\exp, \lin]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, cf), 240) * env * amp;
    Out.ar(out, Pan2.ar(sig, 0.0) * 0.45);
    Out.ar(wetBus, Pan2.ar(sig, 0.0) * 0.95);
}).asBytes;

// 9. DARK CANDI CAVERN MASTER RACK (Huge dark JPverb + Greyhole + -12st/Spectral MiClouds + Drum-Ducked Wet Bus!)
SynthDef(\candiRack, { |musicBus=4, wetBus=10, bassBus=20, drumBus=30, drumWet=32,
    cloudsMode=0, cloudsPit=(-12.0), cloudsSize=0.76, cloudsDens=0.48, cloudsTex=0.62, cloudsMix=0.42,
    jpTime=3.8, jpDamp=0.34, jpMix=0.62, ghMix=0.28, ghTime=0.28, ghFb=0.50,
    duckDryDepth=0.22, duckWetDepth=0.54, duckBassDepth=0.54, width=0.92,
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

    // Sidechain envelope from kicks + snappy breakcore snares -> ducks huge reverb cleanly so transients stay RAZOR SHARP!
    drumTrig = LPF.ar((drumIn[0] + drumIn[1]) * 0.5, 420);
    drumEnv  = Amplitude.ar(drumTrig, 0.002, 0.072).clip(0, 1.3);
    duckDry  = (1.0 - (drumEnv * duckDryDepth * 1.5)).clip(0.68, 1.0);
    duckWet  = (1.0 - (drumEnv * duckWetDepth * 2.1)).clip(0.34, 1.0);
    duckB    = (1.0 - (drumEnv * duckBassDepth * 2.2)).clip(0.36, 1.0);

    // DARK MUTABLE INSTRUMENTS MiClouds (-12st sub-octave shadow OR Mode 3 FFT Spectral Blur!)
    cPos = 0.22 + (0.50 * SinOsc.kr(0.13).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: cloudsSize, dens: cloudsDens,
                         tex: cloudsTex, drywet: 1.0, in_gain: 1.12, spread: 0.72, rvb: 0.62,
                         fb: 0.30, freeze: 0, mode: cloudsMode, lofi: 0);
    clouds = HPF.ar(LPF.ar(clouds, 4000), 220);

    // VAST DARK STONE-TEMPLE EVENTIDE JPverb (3.6 - 4.4s cavernous bronze tail!)
    jpv = JPverb.ar((wetIn * 0.82) + (clouds * 0.34), t60: jpTime, damp: jpDamp, size: 1.95,
                    earlyDiff: 0.82, modDepth: 0.22, modFreq: 1.1, low: 0.55, mid: 1.0, high: 0.42,
                    lowcut: 240, highcut: 4200);

    // DARK DUBBY EVENTIDE Greyhole (Echoing bronze & dub snare throws across temple walls!)
    ghole = Greyhole.ar(wetIn * 0.62, delayTime: ghTime, damp: 0.48, size: 1.45, diff: 0.76,
                        feedback: ghFb, modDepth: 0.16, modFreq: 0.9);
    ghole = HPF.ar(LPF.ar(ghole, 3800), 260);

    // Dark cavern drum room (gives breakcore & Kendang huge physical temple atmosphere!)
    drumRoom = JPverb.ar(drumRevIn, t60: 1.35, damp: 0.38, size: 1.15, low: 0.22, mid: 0.92, high: 0.56, lowcut: 340, highcut: 5600);
    drums = (drumIn * 0.92) + ((drumIn * 1.38).tanh * 0.14) + (drumRoom * 0.36);

    // Wet cavern blooms into every space between breakcore hits!
    musicTot = (dryMusic * duckDry) + (((clouds * cloudsMix) + (jpv * jpMix) + (ghole * ghMix)) * duckWet);
    bassTot  = bassIn * duckB;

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

# ---------------------------------------------------------------- FOUR DARK CAVERNOUS GENDHING x BREAKCORE/JUNGLE SPECS (T1..T4)
def get_spec(vid):
    if vid == "t1":
        # T1: CANDI AMEN BREAKCORE — Midnight Pelog Nem Srepegan x Furious Breakcore AMEN Rushes & -12st Bronze Shadow (168 BPM)
        return {
            "id": "t1",
            "title": "T1 — Candi Amen Breakcore (Dark Pelog Srepegan x Breakcore)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 168.0, "style": "breakcore",
            "scale_order": ["1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"5"),(2,"6"),(3,"5"),(4,"3"),(5,"2"),(6,"3"),(7,"5"),(8,"6"),(9,"5"),(10,"3"),(11,"2")],
            "buka_inst": "saron",
            # Menacing dark Pelog Nem Srepegan (6-5-3-2-1-6 half-step tension!)
            "balungan_act1": [
                "6","5","6","5",  "3","2","1","6",
                "5","3","2","1",  "2","3","5","6",
            ],
            "patetan": ["6","5","3","2","1","2","5","6"],
            "balungan_act3": [
                "6","5","6","5",  "3","2","3","6",
                "5","3","2","1",  "3","2","1","6",
                "3","2","3","2",  "5","3","5","6",
                "6","5","3","2",  "1","2","3","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "amen", "breakAlt": "rawcln", "breakFill": "amen",
            "chopAmp": 0.72, "kick909Amp": 0.42, "subAmp": 0.42, "subReese": 0.68, "kendangAmp": 0.68,
            "cloudsMode": 0, "cloudsPit": -12.0, "cloudsMix": 0.44,
            "jpTime": 4.0, "jpDamp": 0.34, "jpMix": 0.66, "ghMix": 0.30, "ghFb": 0.52, "width": 0.96,
        }

    if vid == "t2":
        # T2: BARANG JUNGLE CATACOMB — Dark 90s Atmospheric Jungle (Photek/Source Direct) x Royal Dark Ladrang Pelog 7 (164 BPM)
        return {
            "id": "t2",
            "title": "T2 — Barang Jungle Catacomb (Dark Pelog 7 x 90s Jungle)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 164.0, "style": "jungle90s",
            "scale_order": ["2", "3", "5", "6", "7"],
            "buka": [(0,"7"),(1,"6"),(2,"7"),(3,"5"),(4,"3"),(5,"2"),(6,"3"),(7,"5"),(8,"7"),(9,"6"),(10,"5"),(11,"7")],
            "buka_inst": "gender",
            # Haunting dark Pelog Barang (7-6-5-3-2 with bittersweet dissonant '7' barang!)
            "balungan_act1": [
                "7","6","7","6",  "5","3","2","3",
                "7","5","6","7",  "5","3","2","6",
            ],
            "patetan": ["7","6","5","3","2","5","7","6"],
            "balungan_act3": [
                "7","6","5","6",  "7","5","3","2",
                "3","5","7","6",  "5","3","5","6",
                "7","5","7","5",  "6","5","3","2",
                "5","6","7","5",  "3","5","7","6",
            ],
            "suwuk_nodes": ["7","6","5","3"], "final_seleh": "6",
            "breakMain": "rawcln", "breakAlt": "amen", "breakFill": "sdstck",
            "chopAmp": 0.74, "kick909Amp": 0.40, "subAmp": 0.44, "subReese": 0.42, "kendangAmp": 0.62,
            "cloudsMode": 0, "cloudsPit": 0.0, "cloudsMix": 0.36,
            "jpTime": 4.2, "jpDamp": 0.32, "jpMix": 0.68, "ghMix": 0.34, "ghFb": 0.56, "width": 0.92,
        }

    if vid == "t3":
        # T3: SAMPAKAN SPECTRAL CORE — Blistering 172 BPM Drill'n'Bass Breakcore x MiClouds Mode 3 FFT Spectral Gamelan (172 BPM)
        return {
            "id": "t3",
            "title": "T3 — Sampakan Spectral Core (172 BPM Breakcore x FFT Gamelan)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 172.0, "style": "drillcore",
            "scale_order": ["1", "2", "3", "4", "5", "6"],
            "buka": [(0,"6"),(1,"4"),(2,"5"),(3,"6"),(4,"5"),(5,"3"),(6,"4"),(7,"3"),(8,"2"),(9,"1"),(10,"3"),(11,"5")],
            "buka_inst": "bonang",
            # Eerie cursed Pelog Bem using rare tritone '4' (pelog pat) + '5' + '6'!
            "balungan_act1": [
                "6","5","4","3",  "5","4","3","6",
                "2","1","2","3",  "4","5","4","6",
            ],
            "patetan": ["6","5","4","3","2","4","5","6"],
            "balungan_act3": [
                "6","4","5","4",  "3","2","3","6",
                "5","4","3","2",  "1","2","4","6",
                "4","5","6","5",  "4","3","2","3",
                "6","5","4","3",  "2","1","4","6",
            ],
            "suwuk_nodes": ["4","5","3","1"], "final_seleh": "6",
            "breakMain": "amen", "breakAlt": "plead", "breakFill": "rawcln",
            "chopAmp": 0.73, "kick909Amp": 0.42, "subAmp": 0.42, "subReese": 0.76, "kendangAmp": 0.68,
            "cloudsMode": 3, "cloudsPit": 0.0, "cloudsMix": 0.56,
            "jpTime": 4.2, "jpDamp": 0.30, "jpMix": 0.70, "ghMix": 0.32, "ghFb": 0.54, "width": 0.94,
        }

    if vid == "t4":
        # T4: BAWAH TANAH GANGSARAN — Subterranean Down-Tuned (-5st -> E) Slendro Gangsaran x Dark Techstep Jungle (162 BPM)
        return {
            "id": "t4",
            "title": "T4 — Bawah Tanah Gangsaran (Subterranean Slendro x Techstep)",
            "laras": "SL", "laras_rate": LARAS_RATE_E, "bpm": 162.0, "style": "techjungle",
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"6"),(2,"5"),(3,"6"),(4,"5"),(5,"3"),(6,"2"),(7,"5"),(8,"6"),(9,"5"),(10,"3"),(11,"2")],
            "buka_inst": "demung",
            # Heavy ritual Gangsaran down-tuned to E (dark dominant of A minor — monolithic subterranean bronze!)
            "balungan_act1": [
                "6","5","6","5",  "6","5","3","2",
                "5","3","5","3",  "5","3","2","6",
            ],
            "patetan": ["6","5","3","2","1","2","5","6"],
            "balungan_act3": [
                "6","5","6","5",  "3","2","1","6",
                "5","6","5","3",  "2","1","2","6",
                "3","5","3","2",  "1","2","3","5",
                "6","5","3","2",  "1","2","5","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "breakMain": "sdstck", "breakAlt": "amen", "breakFill": "amen",
            "chopAmp": 0.78, "kick909Amp": 0.44, "subAmp": 0.44, "subReese": 0.62, "kendangAmp": 0.70,
            "cloudsMode": 0, "cloudsPit": -12.0, "cloudsMix": 0.44,
            "jpTime": 4.4, "jpDamp": 0.30, "jpMix": 0.70, "ghMix": 0.30, "ghFb": 0.54, "width": 0.90,
        }
    raise ValueError(vid)

def neighbor_deg(scale_order, deg, offset):
    d = str(deg)
    idx = scale_order.index(d) if d in scale_order else len(scale_order) - 1
    return scale_order[(idx + offset) % len(scale_order)]

# ---------------------------------------------------------------- DARK CANDI + BREAKCORE SCORE BUILDER
def build_sc_script(spec, osc_path):
    laras = spec["laras"]
    lrate = spec["laras_rate"]
    bpm = spec["bpm"]
    beat = 60.0 / bpm
    sub16 = beat / 4.0
    sub32 = beat / 8.0
    sub64 = beat / 16.0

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

    def play_gam(t, inst, deg, dur=0.52, rel=0.30, amp=0.40, pan=0.0, high=False, hp=110.0, lp=7800.0, wet=0.92, ombak=0.004):
        b = key_buf(inst, deg, high=high)
        add_synth(t, "gamKeyDark", 10, out=4, wetBus=10, buf=b, rate=lrate,
                  dur=dur, rel=rel, amp=amp, pan=pan, hpHz=hp, lpHz=lp, wetSend=wet, ombak=ombak)

    def play_ken(t, kname, amp=0.55, pan=0.0, rate=1.0, rev=0.34):
        add_synth(t, "kendangHit", 10, out=30, drumWet=32, buf=buf_map[f"ken:{kname}"],
                  rate=rate, amp=amp * spec["kendangAmp"], hpHz=60.0, lpHz=7200.0, pan=pan, revSend=rev)

    def play_gong(t, gkey="GAf", amp=0.72, dur=4.5, rel=1.8, pan=0.0, wet=1.05):
        add_synth(t, "gamGongDark", 10, out=4, wetBus=10, buf=buf_map[f"gong:{gkey}"],
                  rate=lrate, dur=dur, rel=rel, amp=amp, pan=pan, hpHz=38.0, lpHz=3800.0, wetSend=wet)

    def play_colotomic(t, inst, deg, amp=0.52, dur=2.0, rel=0.95, pan=0.0, wet=0.98):
        b = key_buf(inst, deg, high=False)
        hp = 58.0 if inst == "kempul" else 150.0
        add_synth(t, "gamGongDark", 10, out=4, wetBus=10, buf=b,
                  rate=lrate, dur=dur, rel=rel, amp=amp, pan=pan, hpHz=hp, lpHz=4600.0, wetSend=wet)

    def fire_chop(t, bkey, sl_idx, dur, amp, r0=1.0, r1=None, pan=0.0, rev=0.28, dub=0.0, reverse=0, grit=1.28, hp=110.0, lp=12500.0):
        bi = SMETA[bkey]
        base_r = bpm / bi["bpm"]
        rr0 = base_r * r0
        rr1 = base_r * (r0 if r1 is None else r1)
        add_synth(t, "breakChop", 10, out=30, drumWet=32, wetBus=10, buf=buf_map[f"brk:{bkey}"],
                  startFrac=(sl_idx % (16 * bi["bars"])) / (16.0 * bi["bars"]),
                  rateStart=rr0, rateEnd=rr1, dur=dur, amp=amp, hpHz=hp, lpHz=lp,
                  grit=grit, pan=pan, revSend=rev, dubSend=dub, reverse=reverse)

    scale_ord = spec["scale_order"]

    # ================================================================
    # SECTION 1: DARK CAVERNOUS BUKA (0.00s -> 4.467s Flash #1!)
    # ================================================================
    play_gong(T_SIGIL, "GAp", amp=0.52, dur=3.8, rel=1.6, wet=1.25)
    buka_len = 12
    buka_step = min(beat * 0.80, (T_DROP1 - 0.90) / buka_len)
    t_buka0 = T_DROP1 - buka_len * buka_step

    for idx, deg in spec["buka"]:
        tb = t_buka0 + idx * buka_step
        u = idx / float(buka_len)
        b_inst = spec["buka_inst"]
        play_gam(tb, b_inst, deg, dur=buka_step * 1.45, rel=0.45,
                 amp=0.40 + 0.14 * u, pan=-0.16 + 0.32 * (idx % 2),
                 high=(b_inst == "bonang" and idx >= 9), hp=110.0, lp=7400.0, wet=1.15)
        if idx >= 7:
            play_gam(tb, "demung", deg, dur=buka_step * 1.25, rel=0.30, amp=0.34 + 0.12 * u, pan=0.18, hp=120.0, lp=5200.0, wet=0.95)
            play_gam(tb, "slenthem", deg, dur=buka_step * 1.40, rel=0.42, amp=0.38, pan=0.0, hp=65.0, lp=2400.0, wet=0.85)
        if idx == 8:
            play_ken(tb, "DHUNG", amp=0.60)
        elif idx == 9:
            play_ken(tb, "TAK", amp=0.56, pan=-0.08)
        elif idx == 10:
            play_ken(tb, "DLANG", amp=0.70)
            # Ghostly dark Amen tease rushing into the first Gong!
            for rj in range(4):
                fire_chop(tb + rj * (buka_step * 0.25), spec["breakMain"], 4, buka_step * 0.24,
                          spec["chopAmp"] * (0.30 + 0.14 * rj), r0=0.95 + 0.08 * rj, pan=-0.25 + 0.16 * rj, rev=0.50, dub=0.35)
        elif idx == 11:
            play_ken(tb, "DHA", amp=0.82)
            # Classic Jungle/Breakcore reverse snare suction straight into Flash #1 Gong Ageng!
            fire_chop(tb, spec["breakMain"], 5, buka_step * 0.60, spec["chopAmp"] * 0.72,
                      r0=0.90, r1=1.22, pan=0.0, rev=0.55, dub=0.45, reverse=1)
            fire_chop(tb + buka_step * 0.62, spec["breakMain"], 4, buka_step * 0.18, spec["chopAmp"] * 0.76, r0=1.15, pan=-0.18, rev=0.40)
            fire_chop(tb + buka_step * 0.80, spec["breakMain"], 4, buka_step * 0.18, spec["chopAmp"] * 0.84, r0=1.32, pan=0.18, rev=0.45)

    # Dark Suling breath in cavern opening
    m0 = laras_suling_midi(laras, spec["buka"][0][1], lrate, oct_shift=1)
    m1 = laras_suling_midi(laras, spec["final_seleh"], lrate, oct_shift=1)
    add_synth(T_SIGIL + 0.30, "sulingDark", 10, out=4, wetBus=10, midiStart=m0, midiEnd=m1,
              slideSec=0.22, dur=2.3, atk=0.38, rel=0.95, amp=0.24, pan=0.20, wetSend=1.25)

    # ================================================================
    # HELPER: RENDER DARK CAVERNOUS GAMELAN ACT + TRUE BREAKCORE/JUNGLE ENGINE!
    # ================================================================
    def render_dark_act(t_start, t_end, balungan, is_act3=False):
        n_beats = int(math.floor((t_end - t_start) / beat))
        gongan_len = 8 if (is_act3 or spec["style"] in ("breakcore", "drillcore")) else 16
        style = spec["style"]

        # Massive Gong Ageng + Kenong + 909 Kick + Jungle Crash right on Drop!
        play_gong(t_start, "GAf", amp=0.84 if is_act3 else 0.78, dur=4.8, rel=1.8, wet=1.15)
        play_colotomic(t_start, "kenong", spec["final_seleh"], amp=0.50, dur=1.8, rel=0.9, pan=0.26, wet=1.00)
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
            next_deg = balungan[(b_idx + 1) % len(balungan)]
            gatra_weight = [0.84, 0.88, 0.96, 1.15][pos_4]
            act_boost = 1.10 if is_act3 else 1.00

            # --------------------------------------------------------
            # A. COLOTOMIC BRONZE CATHEDRAL (Gong Ageng/Suwukan, Kenong, Kempul, Kethuk, Kempyang!)
            # --------------------------------------------------------
            if is_gong_beat:
                if (b_idx % 16) == 15 or gongan_len == 16:
                    play_gong(tb, "GAf", amp=0.78 * act_boost, dur=4.4, rel=1.7, wet=1.15)
                else:
                    play_gong(tb, "GSf", amp=0.68 * act_boost, dur=3.4, rel=1.4, wet=1.08)

            if is_seleh:
                play_colotomic(tb, "kenong", deg, amp=0.48 * act_boost, dur=beat * 3.4, rel=0.95, pan=0.30, wet=1.02)
            elif is_act3 and pos_4 == 1:
                play_colotomic(tb, "kenong", deg, amp=0.30 * act_boost, dur=beat * 1.6, rel=0.55, pan=0.30, wet=0.92)

            if pos_4 == 1 and (b_idx >= 4 or is_act3):
                play_colotomic(tb, "kempul", deg, amp=0.48 * act_boost, dur=beat * 2.6, rel=1.00, pan=-0.30, wet=0.98)

            if pos_4 in (0, 2):
                add_synth(tb, "gamKeyDark", 10, out=4, wetBus=10, buf=buf_map["kethuk"], rate=lrate,
                          dur=beat * 0.65, rel=0.24, amp=0.28 * act_boost, pan=0.18, hpHz=140.0, lpHz=5200.0, wetSend=0.70, ombak=0.0)
            if is_act3 or pos_4 in (1, 3):
                add_synth(tb + beat * 0.5, "gamKeyDark", 10, out=4, wetBus=10, buf=buf_map["kempyang"], rate=lrate,
                          dur=beat * 0.45, rel=0.20, amp=0.22 * act_boost, pan=-0.18, hpHz=380.0, lpHz=8600.0, wetSend=0.82, ombak=0.0)

            # --------------------------------------------------------
            # B. DARK HEAVY BALUNGAN (Slenthem + Demung heavier, Saron Barung singing!)
            # --------------------------------------------------------
            play_gam(tb, "slenthem", deg, dur=beat * 1.35, rel=0.45,
                     amp=0.44 * gatra_weight * act_boost, pan=0.02, hp=65.0, lp=2400.0, wet=0.82)
            play_gam(tb, "demung", deg, dur=beat * 1.00, rel=0.26,
                     amp=0.44 * gatra_weight * act_boost, pan=0.22, hp=140.0, lp=5400.0, wet=0.88)
            play_gam(tb, "saron", deg, dur=beat * 0.94, rel=0.22,
                     amp=0.44 * gatra_weight * act_boost, pan=-0.24, hp=220.0, lp=8200.0, wet=0.96)

            # Peking double-strikes (nacah) shimmering darkly into the cavern!
            pk_deg = deg if (not is_act3 or pos_4 % 2 == 0) else next_deg
            play_gam(tb, "peking", pk_deg, dur=beat * 0.46, rel=0.14,
                     amp=0.24 * gatra_weight * act_boost, pan=-0.40, hp=480.0, lp=9200.0, wet=0.98)
            play_gam(tb + beat * 0.5, "peking", pk_deg, dur=beat * 0.46, rel=0.14,
                     amp=0.21 * gatra_weight * act_boost, pan=-0.40, hp=480.0, lp=9200.0, wet=0.98)

            # --------------------------------------------------------
            # C. BONANG MIPIL (Act I) -> IMBAL & SEKARAN (Act III) + GENDER + GAMBANG!
            # --------------------------------------------------------
            if not is_act3:
                pair_a = balungan[(b_idx - (pos_4 % 2)) % len(balungan)]
                pair_b = balungan[(b_idx - (pos_4 % 2) + 1) % len(balungan)]
                if pos_4 % 2 == 0:
                    play_gam(tb, "bonang", pair_a, dur=beat * 0.62, rel=0.28, amp=0.36, pan=0.36, high=False, hp=180.0, lp=7200.0, wet=1.02)
                    play_gam(tb + beat * 0.5, "bonang", pair_b, dur=beat * 0.56, rel=0.26, amp=0.32, pan=0.36, high=False, hp=180.0, lp=7200.0, wet=1.02)
                else:
                    play_gam(tb, "bonang", pair_a, dur=beat * 0.66, rel=0.30, amp=0.34, pan=0.36, high=False, hp=180.0, lp=7200.0, wet=1.02)
                    if is_seleh:
                        play_gam(tb, "bonang", deg, dur=beat * 0.96, rel=0.40, amp=0.36, pan=0.38, high=True, hp=300.0, lp=7800.0, wet=1.12)
                for sub_i in (0, 2):
                    play_gam(tb + sub_i * sub16, "bonang_p", pair_a if sub_i == 0 else pair_b,
                             dur=sub16 * 1.5, rel=0.18, amp=0.16, pan=-0.48, high=(sub_i == 2), hp=440.0, lp=8600.0, wet=1.05)
            else:
                imbal_lo = deg
                imbal_hi = neighbor_deg(scale_ord, deg, 1)
                if pos_4 == 2:
                    sek = [neighbor_deg(scale_ord, next_deg, 2), neighbor_deg(scale_ord, next_deg, 1),
                           neighbor_deg(scale_ord, next_deg, -1), next_deg]
                    for si, sd in enumerate(sek):
                        play_gam(tb + si * sub16, "bonang", sd, dur=sub16 * 1.7, rel=0.22,
                                 amp=0.34 + 0.03 * si, pan=0.36, high=(si < 2), hp=220.0, lp=7800.0, wet=1.08)
                        play_gam(tb + si * sub16, "bonang_p", sd, dur=sub16 * 1.4, rel=0.16,
                                 amp=0.20, pan=-0.48, high=True, hp=460.0, lp=8800.0, wet=1.06)
                else:
                    play_gam(tb + 0 * sub16, "bonang", imbal_lo, dur=sub16 * 2.0, rel=0.24, amp=0.38 * gatra_weight, pan=0.36, high=is_seleh, hp=200.0, lp=7600.0, wet=1.05)
                    play_gam(tb + 1 * sub16, "bonang_p", imbal_hi, dur=sub16 * 1.6, rel=0.18, amp=0.21, pan=-0.48, high=True, hp=480.0, lp=8800.0, wet=1.04)
                    play_gam(tb + 2 * sub16, "bonang", imbal_lo, dur=sub16 * 1.8, rel=0.22, amp=0.34, pan=0.36, high=False, hp=200.0, lp=7600.0, wet=1.04)
                    play_gam(tb + 3 * sub16, "bonang_p", imbal_hi, dur=sub16 * 1.5, rel=0.18, amp=0.23, pan=-0.48, high=True, hp=480.0, lp=8800.0, wet=1.04)

            # Dark resonant Gender Barung weaving through the cavern haze
            play_gam(tb, "gender", neighbor_deg(scale_ord, deg, 1), dur=beat * 0.95, rel=0.42,
                     amp=0.26 * act_boost, pan=0.46, high=True, hp=240.0, lp=6200.0, wet=1.16, ombak=0.005)
            play_gam(tb + beat * 0.5, "gender", deg, dur=beat * 0.90, rel=0.38,
                     amp=0.24 * act_boost, pan=0.42, high=False, hp=180.0, lp=5800.0, wet=1.14, ombak=0.005)

            # Cascading Gambang on seleh / Act III
            if is_act3 or pos_4 in (2, 3):
                roffs = [1, 2, 1, 0] if is_seleh else [2, 1, 0, -1]
                for gi, roff in enumerate(roffs):
                    gd = deg if (is_seleh and gi == 3) else neighbor_deg(scale_ord, deg, roff)
                    play_gam(tb + gi * sub16, "gambang", gd, dur=sub16 * 1.3, rel=0.11,
                             amp=0.22 if is_act3 else 0.17, pan=-0.52 + 0.05 * gi, high=(gi in (1, 2)),
                             hp=300.0, lp=8600.0, wet=0.86, ombak=0.0)

            # Ghostly dark Suling bamboo flute sighing across every 8 beats
            if pos_4 == 0 and (b_idx % 8 == 0):
                seleh_d = balungan[(b_idx + 3) % len(balungan)]
                add_synth(tb + beat * 0.35, "sulingDark", 10, out=4, wetBus=10,
                          midiStart=laras_suling_midi(laras, deg, lrate, 1),
                          midiEnd=laras_suling_midi(laras, seleh_d, lrate, 1),
                          slideSec=0.20, dur=beat * 2.5, atk=0.30, rel=0.80,
                          amp=0.20 if not is_act3 else 0.24, pan=0.18, wetSend=1.25)

            # --------------------------------------------------------
            # D. KENDANG CONDUCTING (Interlocking with the Breakcore/Jungle!)
            # --------------------------------------------------------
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

            # --------------------------------------------------------
            # E. LARAS-TUNED DARK JUNGLE 808 & SNARLING REESE BASS!
            # --------------------------------------------------------
            cur_sub_hz = laras_sub_hz(laras, deg, lrate)
            if pos_4 == 0:
                # Classic Jungle long gliding 808/Reese drop
                add_synth(tb, "jungleReese", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.055, dur=beat * 1.55, amp=spec["subAmp"] * act_boost, reese=spec["subReese"],
                          cfBase=0.15, cfPeak=0.42 if is_act3 else 0.30, reson=0.34, drive=1.90)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 1:
                add_synth(tb + 2 * sub16, "jungleReese", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.04, dur=beat * 1.05, amp=spec["subAmp"] * 0.90 * act_boost, reese=spec["subReese"] * 1.15,
                          cfBase=0.16, cfPeak=0.44 if is_act3 else 0.32, reson=0.36, drive=2.0)
                prev_sub_hz = cur_sub_hz
            elif pos_4 == 3:
                # Heavy seleh 808/Reese slam right under Kenong & Gong!
                add_synth(tb, "jungleReese", 10, out=20, freqStart=prev_sub_hz, freqEnd=cur_sub_hz,
                          glide=0.045, dur=beat * 0.98, amp=spec["subAmp"] * 1.08 * act_boost, reese=spec["subReese"] * 1.2,
                          cfBase=0.16, cfPeak=0.46 if is_act3 else 0.34, reson=0.36, drive=2.05)
                prev_sub_hz = cur_sub_hz

            # --------------------------------------------------------
            # F. ALGORITHMIC BREAKCORE & 90s JUNGLE CHOPPER (Per 4-beat Gatra = 16 steps!)
            # --------------------------------------------------------
            if pos_4 == 0:
                g_idx = b_idx // 4
                b_main = spec["breakMain"]
                b_alt  = spec["breakAlt"]
                b_fill = spec["breakFill"]
                c_amp  = spec["chopAmp"] * (1.08 if is_act3 else 0.94)
                is_gongan_end = (g_idx % (2 if gongan_len == 8 else 4)) == (1 if gongan_len == 8 else 3)

                # Choose authentic Jungle / Breakcore slice map per bar!
                if style == "jungle90s":
                    # Classic 90s Jungle: syncopated Amen/RawCln chops + Akai pitched ghost snares + dub throws!
                    patterns = [
                        [0,1,2,3,  4,5,6,7,  8,9,10,11,  4,5,14,15],
                        [0,1,4,3,  4,6,7,9,  10,11,4,7,  12,13,10,11],
                        [0,1,2,3,  4,7,6,4,  8,10,11,4,  12,14,4,7],
                    ]
                elif style == "techjungle":
                    # Dark Techstep Jungle: heavy Sidestick/Amen alternating + pitched kicks & sharp snares!
                    patterns = [
                        [0,1,2,3,  4,5,6,7,  10,11,4,7,  12,13,14,15],
                        [0,0,2,3,  4,5,4,7,  8,10,11,4,  12,4,14,7],
                        [0,1,4,7,  4,5,6,10, 0,10,4,11,  12,13,4,15],
                    ]
                else:
                    # Full Breakcore / Drill'n'Bass: aggressive Amen chop geometry!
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

                    # --- SPECIAL BREAKCORE / JUNGLE EVENTS ON BEAT 4 (steps 12..15) & FILL BARS! ---
                    # 1. ACT III GONGAN-END: 32nd / 64th-NOTE PITCH-RAMPED BREAKCORE SNARE RUSH into Gong Ageng!
                    if is_act3 and is_gongan_end and st == 12:
                        if style in ("breakcore", "drillcore"):
                            # 8 blazing 32nd-note / 64th-note ratchets pitching up then diving into Gong!
                            n_rat = 12 if style == "drillcore" else 8
                            rat_dt = (4.0 * sub16) / n_rat
                            for ri in range(n_rat):
                                tr = ts + ri * rat_dt
                                if tr >= g_max_t:
                                    break
                                u = ri / float(max(1, n_rat - 1))
                                semi = (-2.0 + 9.0 * u) if (g_idx % 2 == 0) else (6.0 - 11.0 * u)
                                r_p = 2.0 ** (semi / 12.0)
                                fire_chop(tr, b_main, 4 if ri % 3 != 2 else 12, rat_dt * 1.05,
                                          c_amp * (0.78 + 0.24 * u), r0=r_p, pan=-0.42 + 0.84 * (ri % 2),
                                          rev=0.38, dub=0.30 if ri == n_rat - 1 else 0.0, grit=1.48)
                        else:
                            # Classic 90s Jungle: reverse snare suction (12-13) + triple Akai pitched snare roll (14-15)!
                            fire_chop(ts, b_main, 5, sub16 * 1.9, c_amp * 0.90, r0=0.92, r1=1.18, pan=0.0, rev=0.45, dub=0.40, reverse=1)
                            for ri in range(4):
                                tr = ts + (2.0 * sub16) + ri * sub32
                                if tr >= g_max_t:
                                    break
                                r_p = 2.0 ** ((ri * 1.8) / 12.0)
                                fire_chop(tr, b_fill, 4, sub32 * 1.1, c_amp * (0.82 + 0.06 * ri),
                                          r0=r_p, pan=-0.28 + 0.56 * (ri % 2), rev=0.36, dub=0.28 if ri == 3 else 0.0)
                        break

                    # 2. MID-BAR 32nd-NOTE DRILL'N'BASS / JUNGLE GHOST RATCHET on step 7 or 14!
                    if is_act3 and st == 14 and not is_gongan_end:
                        if style in ("breakcore", "drillcore"):
                            for ri in range(4):
                                tr = ts + ri * sub32
                                if tr < g_max_t:
                                    r_p = 2.0 ** (((ri - 1) * 2.2) / 12.0)
                                    fire_chop(tr, b_alt if ri % 2 else b_main, 4, sub32 * 1.08,
                                              c_amp * (0.76 + 0.08 * ri), r0=r_p, pan=-0.32 + 0.64 * (ri % 2), rev=0.32, grit=1.42)
                            break
                        else:
                            # Reverse ghost suction into next gatra!
                            fire_chop(ts, b_alt, 5, sub16 * 1.9, c_amp * 0.78, r0=1.0, r1=1.12, pan=0.14, rev=0.42, dub=0.35, reverse=1)
                            break

                    # 3. ACT I GONGAN-END MINI JUNGLE ROLL (steps 14-15)
                    if (not is_act3) and is_gongan_end and st == 14:
                        for ri in range(4):
                            tr = ts + ri * sub32
                            if tr < g_max_t:
                                fire_chop(tr, b_main, 4, sub32 * 1.1, c_amp * (0.72 + 0.07 * ri),
                                          r0=2.0 ** ((ri * 1.2) / 12.0), pan=-0.22 + 0.44 * (ri % 2), rev=0.34, dub=0.25 if ri == 3 else 0.0)
                        break

                    # 4. STANDARD STEP: Live mid-bar break switching + Akai pitch shifts + dub snare throws!
                    sl = smap[st]
                    use_b = b_alt if (st in (8, 9, 10, 11) and (g_idx % 2 == 1 or is_act3)) else b_main
                    # Subtle classic Jungle pitch variation on ghost hits & high-energy chops
                    p_semi = 0.0
                    if is_act3 and st in (6, 13):
                        p_semi = 2.0 if style != "techjungle" else -2.0
                    elif style == "drillcore" and st in (2, 11):
                        p_semi = 4.0 if (g_idx % 2 == 0) else -3.0
                    r_p = 2.0 ** (p_semi / 12.0)
                    # Dub reverb throw on big snare hits (step 4 or 12) every other bar -> huge cavernous space!
                    dub_throw = 0.44 if (st == 12 and g_idx % 2 == 1) else (0.28 if (st == 4 and style == "jungle90s") else 0.0)
                    fire_chop(ts, use_b, sl, min(sub16 * 1.12, g_max_t - ts),
                              c_amp * (1.06 if st in (0, 4, 10, 12) else 0.88),
                              r0=r_p, pan=(-0.10 if st % 4 == 2 else (0.10 if st % 4 == 3 else 0.0)),
                              rev=0.30 if st in (4, 12) else 0.20, dub=dub_throw,
                              grit=1.40 if is_act3 else 1.24, lp=13200.0 if is_act3 else 10800.0)

                # Punchy sub-reinforcing 909 kick on classic Jungle/Breakcore steps (0, 10; + 6 in Act III!)
                k_steps = [0, 10] if not is_act3 else ([0, 6, 10] if style != "jungle90s" else [0, 10, 12])
                for ks in k_steps:
                    tk = tb + ks * sub16
                    if tk < g_max_t:
                        add_synth(tk, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["kick909"],
                                  rate=0.95, amp=spec["kick909Amp"] * (1.06 if is_act3 else 0.90),
                                  hpHz=32.0, lpHz=3400.0, revSend=0.10)

                # Dark dubby stereo clap on Act III beat 4 (step 12)
                if is_act3 and (tb + 12 * sub16 < g_max_t):
                    add_synth(tb + 12 * sub16, "realOneShot", 10, out=30, drumWet=32, buf=buf_map["clap1"],
                              rate=0.92, amp=0.22, hpHz=380.0, lpHz=8600.0, revSend=0.45)

    # Render Act I (4.467s -> 13.667s)
    render_dark_act(T_DROP1, T_BASTION, spec["balungan_act1"], is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = HAUNTING CAVERN WAYANG PATETAN (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - 4.0 * beat
    play_gong(T_BASTION + 0.04, "GAp", amp=0.48, dur=4.0, rel=1.8, wet=1.35)

    pat = spec["patetan"]
    pat_span = t_inh - T_BASTION - 0.14
    pat_step = pat_span / max(1, len(pat))
    for pi, pdeg in enumerate(pat):
        tp = T_BASTION + 0.10 + pi * pat_step
        play_gam(tp, "gender", pdeg, dur=pat_step * 2.2, rel=0.95, amp=0.46,
                 pan=-0.38 + 0.76 * (pi % 2), high=(pi % 3 == 1), hp=160.0, lp=5400.0, wet=1.32, ombak=0.005)
        if pi in (0, 4):
            play_gam(tp, "slenthem", pdeg, dur=pat_step * 3.2, rel=1.10, amp=0.40,
                     pan=0.0, hp=65.0, lp=2200.0, wet=1.10)
        if pi % 2 == 0:
            play_gam(tp + pat_step * 0.35, "gambang", neighbor_deg(scale_ord, pdeg, 1), dur=pat_step * 0.9, rel=0.22,
                     amp=0.24, pan=0.40, high=True, hp=300.0, lp=6800.0, wet=1.15, ombak=0.0)

    # Haunting dark bamboo Suling solo echoing inside the stone temple (zero meow!)
    m_p0 = laras_suling_midi(laras, pat[1], lrate, 1)
    m_p1 = laras_suling_midi(laras, pat[3], lrate, 1)
    m_p2 = laras_suling_midi(laras, spec["final_seleh"], lrate, 1)
    add_synth(T_BASTION + 0.28, "sulingDark", 10, out=4, wetBus=10, midiStart=m_p0, midiEnd=m_p1,
              slideSec=0.18, dur=1.20, atk=0.30, rel=0.85, amp=0.24, pan=-0.18, wetSend=1.35)
    add_synth(T_BASTION + 1.38, "sulingDark", 10, out=4, wetBus=10, midiStart=m_p1, midiEnd=m_p2,
              slideSec=0.18, dur=1.15, atk=0.28, rel=0.80, amp=0.26, pan=0.18, wetSend=1.35)

    # Inhale Pickup (t_inh -> 17.367s): Warp1 granular break swell + Kendang seseg + accelerating breakcore snare rush!
    inh_dur = T_DROP2 - t_inh
    add_synth(t_inh, "warpBreakSwell", 10, out=30, wetBus=10, buf=buf_map[f"brk:{spec['breakMain']}"],
              dur=inh_dur, amp=0.36, pitchStart=0.72, pitchEnd=1.55)
    inh_notes = spec["balungan_act3"][-8:]
    for ii in range(8):
        u = ii / 8.0
        ti = t_inh + ii * (inh_dur / 8.0)
        ideg = inh_notes[ii % len(inh_notes)]
        play_gam(ti, "bonang", ideg, dur=0.28, rel=0.22, amp=0.28 + 0.22 * u, pan=-0.30 + 0.60 * (ii % 2), high=(ii >= 4), hp=200.0, lp=7400.0, wet=1.05)
        play_gam(ti, "saron", ideg, dur=0.24, rel=0.16, amp=0.24 + 0.22 * u, pan=-0.18, hp=220.0, lp=7800.0, wet=0.95)
        play_ken(ti, ["DHUNG","TAK","THUNG","DHA","TAK","DLANG","DHA","DLANG"][ii], amp=0.46 + 0.34 * u, pan=-0.06 + 0.12 * (ii % 2))
        if ii >= 4:
            # Accelerating Breakcore snare ratchet into Act III Flash #4!
            n_sub = 2 if ii < 6 else 4
            dt_s = (inh_dur / 8.0) / n_sub
            for sj in range(n_sub):
                fire_chop(ti + sj * dt_s, spec["breakMain"], 4, dt_s * 1.05,
                          spec["chopAmp"] * (0.48 + 0.44 * u),
                          r0=2.0 ** (((u * 6.0) + sj * 0.5) / 12.0),
                          pan=-0.34 + 0.68 * (sj % 2), rev=0.42, dub=0.30 if ii == 7 else 0.0, grit=1.44)

    # ================================================================
    # SECTION 3: ACT III = FULL-THROTTLE DARK SAMPAKAN BREAKCORE / JUNGLE (17.367s -> 28.367s)
    # ================================================================
    render_dark_act(T_DROP2, T_VICTORY, spec["balungan_act3"], is_act3=True)

    # ================================================================
    # SECTION 4: 4 RITUAL NODES (28.367..29.417s) = SUWUK + BREAKCORE SNARE RUSH -> FINAL GONG AGENG (29.817s)!
    # ================================================================
    for idx, tn in enumerate(T_RITUAL_NODES):
        ndeg = spec["suwuk_nodes"][idx]
        play_gam(tn, "slenthem", ndeg, dur=0.58, rel=0.35, amp=0.54, pan=0.0, hp=65.0, lp=2600.0, wet=1.00)
        play_gam(tn, "demung", ndeg, dur=0.45, rel=0.24, amp=0.50, pan=0.22, hp=140.0, lp=5600.0, wet=1.02)
        play_gam(tn, "saron", ndeg, dur=0.42, rel=0.22, amp=0.52, pan=-0.22, hp=220.0, lp=8000.0, wet=1.05)
        play_gam(tn, "bonang", ndeg, dur=0.50, rel=0.30, amp=0.48, pan=0.34, high=(idx >= 2), hp=200.0, lp=7800.0, wet=1.10)
        play_colotomic(tn, "kenong", ndeg, amp=0.48, dur=0.95, rel=0.55, pan=-0.30 + 0.20 * idx, wet=1.12)
        play_ken(tn, ["DHUNG","DHA","DLANG","DHA"][idx], amp=0.80 + 0.05 * idx, rev=0.48)
        add_synth(tn, "jungleReese", 10, out=20, freqStart=laras_sub_hz(laras, ndeg, lrate), freqEnd=laras_sub_hz(laras, ndeg, lrate),
                  glide=0.01, dur=0.38, amp=spec["subAmp"] * 1.08, reese=spec["subReese"], cfBase=0.20, cfPeak=0.46)
        # Rising breakcore drill roll across each Ritual Node into Victory!
        n_roll = 2 if idx < 2 else (4 if idx == 2 else 6)
        span_n = (T_RITUAL_NODES[idx + 1] - tn) if idx < 3 else (T_VICTORY - tn)
        for rj in range(n_roll):
            tr = tn + rj * (span_n / n_roll)
            r_p = 2.0 ** ((idx * 1.5 + rj * 0.9) / 12.0)
            fire_chop(tr, spec["breakMain"], 4 if rj % 2 == 0 else 12, (span_n / n_roll) * 1.05,
                      spec["chopAmp"] * (0.86 + 0.05 * idx), r0=r_p,
                      pan=-0.36 + 0.72 * (rj % 2), rev=0.42, dub=0.35 if rj == 0 else 0.0, grit=1.50)

    # FINAL COLOSSAL GONG AGENG + FULL ENSEMBLE SELEH ON VICTORY (29.817s) -> Cavernous decay into Sanctus Chimes!
    fdeg = spec["final_seleh"]
    play_gong(T_VICTORY, "GAf", amp=0.92, dur=4.0, rel=1.6, wet=1.35)
    play_colotomic(T_VICTORY, "kenong", fdeg, amp=0.58, dur=3.4, rel=1.4, pan=0.28, wet=1.25)
    play_colotomic(T_VICTORY, "kempul", fdeg, amp=0.52, dur=3.2, rel=1.3, pan=-0.28, wet=1.20)
    play_gam(T_VICTORY, "slenthem", fdeg, dur=3.2, rel=1.3, amp=0.56, pan=0.0, hp=60.0, lp=2400.0, wet=1.10)
    play_gam(T_VICTORY, "saron", fdeg, dur=2.4, rel=1.0, amp=0.46, pan=-0.22, hp=220.0, lp=7800.0, wet=1.18)
    play_gam(T_VICTORY, "bonang", fdeg, dur=2.6, rel=1.1, amp=0.48, pan=0.34, high=True, hp=200.0, lp=7600.0, wet=1.22)
    play_gam(T_VICTORY + 0.04, "gender", fdeg, dur=2.8, rel=1.2, amp=0.44, pan=-0.38, high=False, hp=180.0, lp=6200.0, wet=1.30)
    play_ken(T_VICTORY, "DHA", amp=0.88, pan=0.0, rev=0.55)
    add_synth(T_VICTORY, "jungleReese", 10, out=20, freqStart=laras_sub_hz(laras, fdeg, lrate), freqEnd=laras_sub_hz(laras, fdeg, lrate),
              glide=0.01, dur=2.4, amp=spec["subAmp"] * 1.05, reese=0.34, cfBase=0.14, cfPeak=0.32)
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
        f"    scoreList.add([0.005, [\\s_new, \\candiRack, 100, 0, 20, "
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

# ---------------------------------------------------------------- 64-BIT DARK CAVERN MASTERING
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

    # Sculpt dark cavernous reverb cleanly: scoop 270 Hz mud (-3.4 dB), keep dark bronze punch & crisp breakcore hats!
    sos = np.vstack([
        biquad_sos("highpass", 30.0, 0.707, 0.0, sr),
        biquad_sos("peaking", 270.0, 0.80, -3.4, sr),
        biquad_sos("peaking", 1200.0, 0.72, 1.8, sr),
        biquad_sos("peaking", 3200.0, 0.78, 1.6, sr),
        biquad_sos("highshelf", 7400.0, 0.70, 2.2, sr),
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
        stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=90
    )
    wav_sz = os.path.getsize(raw_wav) if os.path.exists(raw_wav) else 0
    if wav_sz < 12_500_000:
        return (vid, False, f"scsynth rc={r2.returncode} wav={wav_sz}\n{r2.stdout[-500:]}\n{r2.stderr[-500:]}")

    master_wav(raw_wav, fin_wav, fin_mp3)
    return (vid, True, f"{spec['title']} -> {fin_mp3} (bufs={n_bufs}, evs={n_evs}, raw={wav_sz:,}B, mp3={os.path.getsize(fin_mp3):,}B, sc_rc={r2.returncode})")

def main():
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["t1", "t2", "t3", "t4"]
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
