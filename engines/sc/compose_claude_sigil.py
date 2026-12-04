#!/usr/bin/env python3
"""
Rihwan House — SIGIL (Claude line, ids cl1..)

An original score for the Superdemon 5.0 kinetic trailer, built from what the trailer
itself is made of:

  * The game SFX and the Sanctus victory chime sit almost entirely on A minor pentatonic
    (A C D E G).  Stacked in fourths, those five notes form the pentagram itself:
        E - A - D - G - C        (four perfect fourths + one major third = the star)
    That single 5-note "halo" chord barely moves; the bass walks underneath it so the
    same sigil reads as Am11 -> Fmaj9#11 -> G6/9sus -> C6/9 -> D9sus -> A.  Harmony
    changes colour without a busy melody or a high lead.
  * 160 BPM: every 3.0 s trailer cut is exactly two bars, so all seven nuke flashes land
    on a downbeat.  The 3.2 s cuts get a two-sixteenth snare pickup into the flash.
  * Act III: the halo breathes in groups of FIVE sixteenths against the 4/4 breaks.
  * Ritual: the four nodes ring the star path D-G-C-E; victory lands on A (a plagal
    "amen" cadence), then decays to exact digital silence by 33.9 s for the chime.

Palette (deliberately away from the gamelan / piano / guitar / choir lines):
  RawCln + Plead live breaks, jazz & 909 kicks, real room claps, taiko + shime,
  metal & glass shatter, breath, bell-pad, MiRings modal sigil bells, MiClouds smear,
  JPverb + Greyhole, detuned VarSaw halo voices, sub + 80-180 Hz body bass.

Runs on the Windows portable rig (SC_HOME, defaulting to vendor/sc) or any system SuperCollider via env:
  SC_HOME, RIHWAN_SCLANG, RIHWAN_SCSYNTH, RIHWAN_SCLANG_CONF, RIHWAN_UGEN_PATHS,
  RIHWAN_VENDOR_SC (samples root), RIHWAN_RENDERS (output dir), RIHWAN_WORK (scratch).

Usage:  python engines/sc/compose_claude_sigil.py            # renders cl1 cl2
        python engines/sc/compose_claude_sigil.py cl1
"""

import os
import sys
import math
import json
import random
import subprocess
import concurrent.futures
import numpy as np
import soundfile as sf
from scipy.signal import sosfilt
from scipy.ndimage import maximum_filter1d

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
IS_WIN = os.name == "nt"
VENDOR = os.environ.get("RIHWAN_VENDOR_SC", os.path.join(ROOT, "vendor", "sc"))
SC_HOME = os.environ.get("SC_HOME") or os.path.join(ROOT, "vendor", "sc")
WORK_DIR = os.environ.get("RIHWAN_WORK", os.path.join(ROOT, "vendor", "sc", "work_claude"))
OUT_DIR = os.environ.get("RIHWAN_RENDERS", os.path.join(ROOT, "renders"))
os.makedirs(WORK_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

if IS_WIN:
    _core = os.path.join(SC_HOME, "core", "SuperCollider")
    _ext = os.path.join(SC_HOME, "ext")
    SCLANG = os.environ.get("RIHWAN_SCLANG", os.path.join(_core, "sclang.exe"))
    SCSYNTH = os.environ.get("RIHWAN_SCSYNTH", os.path.join(_core, "scsynth.exe"))
    SCLANG_CONF = os.environ.get("RIHWAN_SCLANG_CONF", os.path.join(SC_HOME, "sclang_conf.yaml"))
    UGEN_PATHS = os.environ.get("RIHWAN_UGEN_PATHS", ";".join([
        os.path.join(_core, "plugins"), os.path.join(_ext, "SC3plugins"), os.path.join(_ext, "mi-UGens")]))
else:
    SCLANG = os.environ.get("RIHWAN_SCLANG", "sclang")
    SCSYNTH = os.environ.get("RIHWAN_SCSYNTH", "scsynth")
    SCLANG_CONF = os.environ.get("RIHWAN_SCLANG_CONF", os.path.join(SC_HOME, "sclang_conf.yaml"))
    UGEN_PATHS = os.environ.get("RIHWAN_UGEN_PATHS", "/usr/lib/SuperCollider/plugins")


def sclang_popen_kwargs():
    """Build env/flags for sclang: on Windows pop QT_QPA_PLATFORM and hide console."""
    env = dict(os.environ)
    kw = {"env": env}
    if IS_WIN:
        env.pop("QT_QPA_PLATFORM", None)
        si = subprocess.STARTUPINFO()
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 0
        kw["creationflags"] = subprocess.CREATE_NEW_CONSOLE
        kw["startupinfo"] = si
    else:
        env.setdefault("QT_QPA_PLATFORM", "offscreen")
        env.setdefault("QTWEBENGINE_DISABLE_SANDBOX", "1")
    return kw

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = "ffmpeg"

SR = 44100
TARGET_DURATION = 36.57

# ------------------------------------------------------------------ trailer cue sheet (TRAILER_KINETIC_TIMINGS.md)
T_TITLE_FULL = 0.250
T_BURN = 0.500
T_SIGIL = 0.850
T_PORTAL = 1.450
T_FADE = 2.200
T_BLACK = 2.500
T_DROP1 = 4.467
T_CUT2 = 7.667
T_CUT3 = 10.667
T_BASTION = 13.667
T_WARDEN_KILL = 16.983
T_DROP2 = 17.367
T_CUT5 = 20.367
T_PETAL_SNAP = 20.433
T_CUT6 = 23.567
T_CUT7 = 26.767
T_RITUAL_DARK = 27.000
T_NODES = [28.367, 28.733, 29.050, 29.417]
T_RUSH = 29.517
T_VICTORY = 29.817
T_TITLE_OUT = 30.367
T_SILENCE = 33.9

BPM = 160.0
BEAT = 60.0 / BPM          # 0.375 s
S16 = BEAT / 4.0           # 0.09375 s
BAR = BEAT * 4.0           # 1.5 s  -> 2 bars = 3.0 s = one trailer cut

# ------------------------------------------------------------------ "claude final" ending mode
# When FINAL_ENDING is set (compose_claude_final.py), the pitched ritual-node notes are replaced by the
# song's own Act III (a cut from flash #7 straight through the four nodes to the victory), and the victory
# keeps its original hit/pad/sub but loses its chime (bells / Plaits cascade).  The fade is unchanged:
# 30.8 -> 33.9 s, exact silence after, so the game's Sanctus chime still rings in the gap.
# (t0, t1, Act III cut index to reuse)
FINAL_ENDING = False
FINAL_SEGS = [(26.767, 29.817, 2)]
FINAL_CUTOFF = TARGET_DURATION    # (no extra trimming needed with the original victory + fade)

# ------------------------------------------------------------------ the sigil: A minor pentatonic stacked in fourths
def mf(m):
    return 440.0 * 2.0 ** ((m - 69.0) / 12.0)

# Five rotations of the pentagram chord (MIDI), each a stack of fourths + one major third
V = {
    "A":   [52, 57, 62, 67, 72],   # E3 A3 D4 G4 C5   over A -> Am11
    "A2":  [57, 62, 67, 72, 76],   # A3 D4 G4 C5 E5   over A -> A11 (victory)
    "F":   [57, 62, 67, 72, 76],   # A3 D4 G4 C5 E5   over F -> Fmaj9#11 (lydian)
    "F2":  [62, 67, 72, 76, 81],   # D4 G4 C5 E5 A5   over F -> Fmaj13#11 (eclipse bloom)
    "G":   [55, 60, 64, 69, 74],   # G3 C4 E4 A4 D5   over G -> G6/9sus
    "C":   [57, 62, 67, 72, 76],   # A3 D4 G4 C5 E5   over C -> C6/9
    "C2":  [62, 67, 72, 76, 81],   # D4 G4 C5 E5 A5   over C -> C6/9 high
    "D":   [57, 62, 67, 72, 76],   # A3 D4 G4 C5 E5   over D -> D9sus4
    "E":   [52, 57, 62, 67, 72],   # E3 A3 D4 G4 C5   over E -> dark Em(b6)11
}
SUB = {"A": 33, "F": 29, "G": 31, "C": 36, "D": 38, "E": 28}   # A1 F1 G1 C2 D2 E1
PAN5 = [-0.80, 0.55, -0.30, 0.78, 0.05]


# ------------------------------------------------------------------ SuperCollider SynthDefs (cl* namespace)
SC_SYNTHDEFS = r'''
SynthDef(\clHalo, { |out=4, wet=10, freq=220, dur=3.0, atk=0.6, rel=1.8, amp=0.1, pan=0, bright=0.35, det=0.12,
    wetSend=0.8, brRate=0.0, brDepth=0.0, cutLo=500, cutHi=7500|
    var env, sig, cf, lfo, br;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [2, 0, -3]), doneAction: 2);
    sig = Mix.fill(3, { |i| VarSaw.ar(freq * ((i - 1) * det).midiratio, Rand(0, 1), 0.30 + (i * 0.12)) }) * 0.33;
    sig = sig + (SinOsc.ar(freq * 1.0) * 0.10);
    cf = (cutLo + ((cutHi - cutLo) * bright * EnvGen.kr(Env([0.35, 1.0, 0.7], [atk.max(0.02), dur], [2, -2])))).clip(80, 12000);
    sig = RLPF.ar(sig, cf * LFNoise2.kr(0.25).range(0.86, 1.14), 0.7);
    sig = sig + (BPF.ar(PinkNoise.ar(1), (freq * 8).clip(2000, 9000), 0.35) * 0.07 * bright);
    lfo = SinOsc.kr(brRate, pi / 2);
    br = 1 - (brDepth * 0.5 * (1 - lfo));
    sig = sig * env * amp * br;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * (1 - (wetSend * 0.45)));
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clBellPad, { |out=4, wet=10, buf=0, rate=1, dur=3, atk=0.05, rel=1.5, amp=0.3, hp=200, lp=9000, wetSend=0.9, pan=0|
    var env, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [1, 0, -3]), doneAction: 2);
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), 1, 0, 0);
    sig = HPF.ar(LPF.ar(sig, lp), hp);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.5);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clSigil, { |out=4, wet=10, midi=69, amp=0.3, dur=4.0, struct=0.30, bright=0.55, damp=0.78, pos=0.18,
    model=0, pan=0, wetSend=1.0, hp=160, lp=9000|
    var exc, sig, env;
    exc = WhiteNoise.ar(1) * EnvGen.ar(Env.perc(0.0005, 0.010));
    sig = MiRings.ar(exc, 0, midi, struct, bright, damp, pos, model, 1);
    env = EnvGen.kr(Env.linen(0.001, dur, 0.5), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lp), hp) * env * amp;
    sig = Balance2.ar(sig[0], sig[1], pan);
    Out.ar(out, sig * 0.55);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clSub, { |out=20, f0=55, f1=55, glide=0.05, dur=1.5, atk=0.01, rel=0.25, amp=0.4, h2=0.05|
    var env, fr, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [2, 0, -4]), doneAction: 2);
    fr = EnvGen.kr(Env([f0, f0, f1], [0.0, glide.max(0.001)], \exp));
    sig = SinOsc.ar(fr) + (SinOsc.ar(fr * 2) * h2);
    sig = (sig * 1.15).tanh * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

SynthDef(\clBody, { |out=20, freq=110, dur=1.5, atk=0.01, rel=0.2, amp=0.2, cf=340|
    var env, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [2, 0, -4]), doneAction: 2);
    sig = (Saw.ar(freq * 0.997) + Saw.ar(freq * 1.003)) * 0.5;
    sig = MoogFF.ar(sig, cf * EnvGen.kr(Env([2.2, 1.0], [0.10])), 1.3);
    sig = (sig * 1.8).tanh * env * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

SynthDef(\clChop, { |out=30, room=14, buf=0, start=0, rate=1, rate2=1, dur=0.1, amp=0.5, pan=0, hp=40, lp=16000, roomSend=0.1|
    var env, sig, r;
    r = EnvGen.kr(Env([rate, rate2], [dur])) * BufRateScale.kr(buf);
    sig = PlayBuf.ar(1, buf, r, 1, start, 0);
    env = EnvGen.ar(Env([0, 1, 1, 0], [0.0012, (dur - 0.006).max(0.001), 0.0048]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lp), hp) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig);
    Out.ar(room, sig * roomSend);
}).asBytes;

SynthDef(\clOne1, { |out=30, room=14, wet=10, buf=0, rate=1, amp=0.5, pan=0, hp=20, lp=18000, roomSend=0.0, wetSend=0.0, dur=2, start=0|
    var sig, env;
    sig = PlayBuf.ar(1, buf, rate * BufRateScale.kr(buf), 1, start, 0);
    env = EnvGen.kr(Env.linen(0.0008, dur, 0.06), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lp), hp) * amp * env;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig);
    Out.ar(room, sig * roomSend);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clOne2, { |out=30, room=14, wet=10, buf=0, rate=1, amp=0.5, pan=0, hp=20, lp=18000, roomSend=0.0, wetSend=0.0, dur=2, start=0|
    var sig, env;
    sig = PlayBuf.ar(2, buf, rate * BufRateScale.kr(buf), 1, start, 0);
    env = EnvGen.kr(Env.linen(0.0008, dur, 0.06), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lp), hp) * amp * env;
    sig = Balance2.ar(sig[0], sig[1], pan);
    Out.ar(out, sig);
    Out.ar(room, sig * roomSend);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clRevOne, { |out=4, wet=10, buf=0, rate=1, amp=0.5, pan=0, hp=80, lp=12000, wetSend=0.6, dur=0.5, chans=1|
    var sig, env, frames;
    frames = BufFrames.kr(buf);
    sig = PlayBuf.ar(1, buf, rate.neg * BufRateScale.kr(buf), 1, frames - 2, 0);
    env = EnvGen.kr(Env([0, 1, 1, 0], [dur * 0.7, dur * 0.28, 0.02], [3, 0, -4]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lp), hp) * amp * env;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clRevOne2, { |out=4, wet=10, buf=0, rate=1, amp=0.5, pan=0, hp=80, lp=12000, wetSend=0.6, dur=0.5|
    var sig, env, frames;
    frames = BufFrames.kr(buf);
    sig = PlayBuf.ar(2, buf, rate.neg * BufRateScale.kr(buf), 1, frames - 2, 0);
    env = EnvGen.kr(Env([0, 1, 1, 0], [dur * 0.7, dur * 0.28, 0.02], [3, 0, -4]), doneAction: 2);
    sig = HPF.ar(LPF.ar(sig, lp), hp) * amp * env;
    sig = Balance2.ar(sig[0], sig[1], pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clKey, { |out=50, depth=0.7, atk=0.002, rel=0.2|
    var env;
    env = EnvGen.ar(Env.perc(atk, rel, depth, -4), doneAction: 2);
    Out.ar(out, env);
}).asBytes;

SynthDef(\clImpact, { |out=30, wet=10, amp=0.6, f0=120, f1=36, boomDur=0.5, noiseAmp=0.4, wetSend=0.4, bright=6500, sweep=0.22|
    var boom, nz, env, sig;
    boom = SinOsc.ar(EnvGen.kr(Env([f0, f1], [sweep], \exp))) * EnvGen.ar(Env.perc(0.002, boomDur, 1, -5));
    nz = HPF.ar(WhiteNoise.ar(1) ! 2, bright) * EnvGen.ar(Env.perc(0.0008, 0.075, 1, -6)) * noiseAmp;
    env = EnvGen.kr(Env.linen(0, boomDur + 0.12, 0.05), doneAction: 2);
    sig = ((boom ! 2) + nz) * amp * env;
    Out.ar(out, sig);
    Out.ar(wet, nz * amp * wetSend);
}).asBytes;

SynthDef(\clSwell, { |out=4, wet=10, dur=1.0, amp=0.2, f1=220, f2=293.66, f3=392, f4=523.25, f5=659.25, nzAmp=0.5, wetSend=0.5, pan=0, cf0=300, cf1=9000|
    var env, ton, nz, sig, cf;
    env = EnvGen.ar(Env([0.0001, 1, 0.0001], [dur, 0.010], [6, -4]), doneAction: 2);
    cf = EnvGen.kr(Env([cf0, cf1], [dur], \exp));
    ton = Mix(VarSaw.ar([f1, f2, f3, f4, f5] * LFNoise1.kr(6 ! 5).range(0.996, 1.004), 0, 0.4)) * 0.2;
    nz = BPF.ar(PinkNoise.ar(1), cf, 0.7) * nzAmp;
    sig = LPF.ar(ton, cf) + nz;
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clDrone, { |out=20, wet=10, freq=41.2, dur=4, atk=0.5, rel=1.0, amp=0.3, wetSend=0.2|
    var env, sig, hi;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [2, 0, -3]), doneAction: 2);
    sig = (SinOsc.ar(freq * [1, 1.004]).sum * 0.5) + (SinOsc.ar(freq * 2 * [0.998, 1.002]).sum * 0.18);
    sig = sig * env * amp * LFNoise2.kr(0.6).range(0.8, 1.0);
    hi = BPF.ar(BrownNoise.ar(1), freq * 9, 0.25) * env * amp * 0.5;
    Out.ar(out, sig ! 2);
    Out.ar(wet, Pan2.ar(hi, LFNoise1.kr(0.3)) * wetSend);
}).asBytes;

SynthDef(\clRack, { |wetMix=1.0, jpT60=3.4, jpDamp=0.2, jpSize=1.25, clDens=0.55, clSize=0.6, clTex=0.62, clPit=0,
    clFreeze=0, clMix=0.55, clRvb=0.22, duckDepth=0.55, duckWet=0.5, width=0.85, ghDelay=0.28125, ghFb=0.42,
    drumGain=1.0, musicGain=2.4, bassGain=0.72, roomGain=0.5, master=1.0|
    var dry, wet, room, bass, drums, key, duck, duckW, cl, verb, gh, mus, sum, mid, side;
    dry = Sanitize.ar(In.ar(4, 2)).clip2(8);
    wet = Sanitize.ar(In.ar(10, 2)).clip2(8);
    room = Sanitize.ar(In.ar(14, 2)).clip2(8);
    bass = Sanitize.ar(In.ar(20, 2)).clip2(8);
    drums = Sanitize.ar(In.ar(30, 2)).clip2(8);
    key = LagUD.ar(In.ar(50, 1).clip(0, 1), 0.001, 0.05);
    duck = 1 - (key * duckDepth);
    duckW = 1 - (key * duckWet);
    cl = MiClouds.ar(wet, clPit, 0.5, clSize, clDens, clTex, clMix, 1, 0.75, clRvb, 0.12, clFreeze, 0);
    verb = JPverb.ar(cl, jpT60, jpDamp, jpSize, 0.707, 0.18, 1.1, 0.8, 1.0, 0.85, 420, 4400);
    verb = HPF.ar(verb, 170);
    gh = Greyhole.ar(room, ghDelay, 0.4, 1.0, 0.7, ghFb, 0.08, 1.3);
    gh = HPF.ar(gh, 220);
    mus = (dry * duck) + (verb * wetMix * duckW);
    bass = LPF.ar(bass.sum * 0.5, 240) * (1 - (key * 0.82)) * bassGain;
    sum = (mus * musicGain) + (drums * drumGain) + (gh * duckW * roomGain) + (bass ! 2);
    mid = (sum[0] + sum[1]) * 0.5;
    side = HPF.ar((sum[0] - sum[1]) * 0.5, 150) * width;
    sum = [mid + side, mid - side];
    sum = LeakDC.ar(sum) * master;
    Out.ar(0, sum);
}).asBytes;
'''


# ------------------------------------------------------------------ variant specs
def get_spec(vid):
    if vid == "cl1":
        return {
            "id": "cl1", "title": "CL1 — SIGIL (Pentagram Fourths × Liquid Breaks)",
            "breakMain": "rawcln", "breakGhost": "plead", "kick": "jazzBD", "haloAmp": 2.1,
            "chopAmp": 1.25, "kickAmp": 0.40, "subAmp": 0.40, "bodyAmp": 0.06, "clapAmp": 0.48,
            "jpT60": 3.4, "width": 1.28, "breathDepth": 0.42, "jungle": False,
        }
    if vid == "cl2":
        return {
            "id": "cl2", "title": "CL2 — SIGIL // Ritual Jungle (Pentagram Fourths × Amen Edits)",
            "breakMain": "amen", "breakGhost": "rawcln", "kick": "k909", "haloAmp": 1.95,
            "chopAmp": 1.25, "kickAmp": 0.40, "subAmp": 0.42, "bodyAmp": 0.08, "clapAmp": 0.40,
            "jpT60": 3.9, "width": 1.22, "breathDepth": 0.55, "jungle": True,
        }
    raise ValueError(vid)


# ------------------------------------------------------------------ score builder
def build_score(spec, osc_path):
    events = []
    bufs = []
    bufmap = {}

    def buf(key, rel_path):
        if key not in bufmap:
            path = os.path.join(VENDOR, rel_path).replace("\\", "/")
            info = sf.info(path)
            bufmap[key] = {"num": len(bufs), "frames": info.frames, "ch": info.channels, "dur": info.duration}
            bufs.append((len(bufs), path))
        return bufmap[key]

    B_RAW = buf("rawcln", "prep/rawcln_1bar.wav")
    B_PLEAD = buf("plead", "prep/plead_1bar.wav")
    B_AMEN = buf("amen", "prep/amen_3bar.wav")
    B_K909 = buf("k909", "prep/kick909.wav")
    B_JBD = buf("jazzBD", "samples/jazz/000_BD.wav")
    B_JOH = buf("jazzOH", "samples/jazz/004_OH.wav")
    B_JHH = buf("jazzHH", "samples/jazz/003_HH.wav")
    B_FHH = buf("feelHH", "samples/feel/HH 003b.wav")
    B_SD = buf("feelSD", "samples/feel/Sd 139.wav")
    B_CLAP = buf("clap", "samples/realclaps/1.wav")
    B_CLAP3 = buf("clap3", "samples/realclaps/3.wav")
    B_TAIKO = buf("taiko", "samples/east/006_taiko_1.wav")
    B_SHIME = buf("shime", "samples/east/003_shime_hi.wav")
    B_SHIMEM = buf("shimeMute", "samples/east/005_shime_mute.wav")
    B_BREATH = buf("breath", "samples/breath/000_breath.wav")
    B_BELLPAD = buf("bellpad", "samples/pad/bellpad-harmonics.wav")
    B_TIK = buf("tik", "samples/chin/001_tik2.wav")
    B_GLASS = buf("glass", "samples/glasstap/002_2.wav")
    B_METAL = [buf(f"metal{i}", f"samples/metal/00{i}_{i}.wav") for i in range(8)]

    BREAKS = {"rawcln": (B_RAW, 16), "plead": (B_PLEAD, 16), "amen": (B_AMEN, 48)}
    BELLPAD_HZ = 393.0

    def s_new(t, sdef, group=10, **kw):
        if t < 0.0 or t > TARGET_DURATION - 0.05:
            return
        args = ", ".join(f"\\{k}, {v:.6f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kw.items())
        events.append((max(0.006, t), f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def rack(t, **kw):
        args = ", ".join(f"\\{k}, {float(v):.5f}" for k, v in kw.items())
        events.append((max(0.007, t), f"[\\n_set, 100, {args}]"))

    # ---------------- instruments
    def halo(t, dur, vkey, amp=0.085, atk=0.35, rel=1.6, bright=0.40, br=0.0, wetSend=0.85, top=0, det=0.12):
        notes = list(V[vkey])
        if top:
            notes = notes + [notes[-1] + 5 + (0 if (notes[-1] % 12) != 0 else -1)]
        for i, m in enumerate(notes):
            lvl = amp * spec["haloAmp"] * (0.78 if m < 56 else (1.0 if m < 74 else 0.82))
            s_new(t + i * 0.004, "clHalo", out=4, wet=10, freq=mf(m), dur=dur, atk=atk, rel=rel, amp=lvl,
                  pan=PAN5[i % 5], bright=bright, det=det, wetSend=wetSend,
                  brRate=(1.0 / (5.0 * S16)) if br > 0 else 0.0, brDepth=br)

    def sub(t, dur, root, amp=None, glide_from=None, rel=0.22, atk=0.012):
        a = spec["subAmp"] if amp is None else amp
        f1 = mf(SUB[root])
        f0 = mf(SUB[glide_from]) if glide_from else f1
        s_new(t, "clSub", out=20, f0=f0, f1=f1, glide=0.06 if glide_from else 0.001, dur=dur, atk=atk, rel=rel, amp=a)

    def body(t, dur, root, amp=None):
        a = spec["bodyAmp"] if amp is None else amp
        if a <= 0.001:
            return
        s_new(t, "clBody", out=20, freq=mf(SUB[root] + 12), dur=dur, atk=0.008, rel=0.12, amp=a, cf=360.0)

    def key(t, depth=0.7, rel=0.18):
        s_new(t, "clKey", out=50, depth=depth, rel=rel)

    def kick(t, amp=1.0, duck=0.75):
        a = spec["kickAmp"] * amp
        kb = B_JBD if spec["kick"] == "jazzBD" else B_K909
        s_new(t, "clOne1" if kb["ch"] == 1 else "clOne2", out=30, buf=kb["num"], amp=a, hp=30.0, lp=6000.0, dur=0.35)
        s_new(t, "clOne2", out=30, buf=B_K909["num"], amp=a * 0.30, hp=38.0, lp=2600.0, dur=0.3)
        key(t, duck, 0.20)

    def chop(t, bkey, idx, dur, amp, rate=1.0, rate2=None, pan=0.0, roomSend=0.08, hp=60.0, lp=15000.0):
        b, nsl = BREAKS[bkey]
        start = int(round((idx % nsl) * b["frames"] / nsl))
        base = 1.0   # slices replay at native pitch, trimmed to the 160 BPM grid
        s_new(t, "clChop", out=30, room=14, buf=b["num"], start=start, rate=rate * base, rate2=(rate if rate2 is None else rate2) * base,
              dur=dur, amp=amp, pan=pan, hp=hp, lp=lp, roomSend=roomSend)

    def one(t, b, amp, rate=1.0, pan=0.0, hp=20.0, lp=18000.0, room=0.0, wet=0.0, dur=None, out=30):
        d = (b["dur"] / max(0.05, abs(rate))) if dur is None else dur
        s_new(t, "clOne1" if b["ch"] == 1 else "clOne2", out=out, room=14, wet=10, buf=b["num"], rate=rate, amp=amp,
              pan=pan, hp=hp, lp=lp, roomSend=room, wetSend=wet, dur=d)

    def snare(t, amp=1.0, act3=False, pan=0.0):
        a = spec["chopAmp"] * amp
        bkey = spec["breakMain"]
        sidx = 12 if bkey != "amen" else 12
        chop(t, bkey, sidx, S16 * 1.9, a * 1.05, pan=pan, roomSend=0.22)
        one(t, B_SD, a * 0.34, hp=150.0, lp=9000.0, room=0.20)
        if act3:
            one(t + 0.004, B_CLAP, spec["clapAmp"] * amp, hp=300.0, lp=12000.0, room=0.42, wet=0.10, pan=0.08)
        key(t, 0.30, 0.10)

    def sigil(t, midi, amp=0.30, dur=4.0, pan=0.0, bright=0.55, wetSend=1.0, struct=0.30, damp=0.80):
        s_new(t, "clSigil", out=4, wet=10, midi=float(midi), amp=amp, dur=dur, struct=struct, bright=bright,
              damp=damp, pos=0.17, model=0, pan=pan, wetSend=wetSend)

    def bellpad(t, midi, dur, amp=0.25, atk=0.05, rel=1.4, wetSend=1.0, pan=0.0, hp=220.0, lp=9000.0):
        rate = mf(midi) / BELLPAD_HZ
        maxdur = B_BELLPAD["dur"] / rate - 0.05
        d = min(dur, maxdur)
        s_new(t, "clBellPad", out=4, wet=10, buf=B_BELLPAD["num"], rate=rate, dur=d, atk=atk, rel=min(rel, max(0.05, maxdur - d + rel * 0.4)),
              amp=amp, hp=hp, lp=lp, wetSend=wetSend, pan=pan)

    def impact(t, big=1.0, taiko=True, bright=6500.0, crash=True):
        s_new(t, "clImpact", out=30, wet=10, amp=0.55 * big, f0=118.0, f1=34.0, boomDur=0.55 + 0.25 * big,
              noiseAmp=0.32, wetSend=0.55, bright=bright)
        if taiko:
            one(t, B_TAIKO, 0.62 * big, rate=1.0, hp=35.0, lp=5000.0, room=0.15, wet=0.30)
        if crash:
            one(t + 0.002, B_JOH, 0.30 * big, rate=0.82, hp=900.0, lp=14000.0, room=0.15, wet=0.55, pan=0.12)
        key(t, 0.92, 0.32)

    def swell(t_end, dur, vkey, amp=0.16, nz=0.5, wetSend=0.45, cf0=280.0, cf1=8500.0):
        notes = V[vkey]
        t0 = t_end - dur
        s_new(t0, "clSwell", out=4, wet=10, dur=dur - 0.010, amp=amp, f1=mf(notes[0]), f2=mf(notes[1]), f3=mf(notes[2]),
              f4=mf(notes[3]), f5=mf(notes[4]), nzAmp=nz, wetSend=wetSend, cf0=cf0, cf1=cf1)

    def breath_in(t_end, dur=0.5, amp=6.0, rate=1.0):
        d = min(dur, B_BREATH["dur"] / rate - 0.01)
        s_new(t_end - d, "clRevOne2" if B_BREATH["ch"] == 2 else "clRevOne", out=4, wet=10, buf=B_BREATH["num"], rate=rate, amp=amp, hp=180.0, lp=11000.0,
              wetSend=0.7, dur=d)

    # ---------------- drum bar programming (16 steps)
    def drum_bar(t0, bar_kind, act3=False, gap_end=False, density=1.0, ratchet=False):
        bkey = spec["breakMain"]
        b, nsl = BREAKS[bkey]
        jungle = spec["jungle"]
        smap = list(range(16))
        if bar_kind == "b":
            smap[13], smap[14], smap[15] = (12, 4, 15) if not jungle else (12, 12, 4)
        if jungle:
            # seeded jungle edits: re-sequence the non-anchor steps from across the whole break
            rng = random.Random(int(t0 * 1000) + (7 if act3 else 3))
            pool = [i for i in range(nsl) if (i % 16) not in (4, 12)]
            prob = 0.42 if act3 else 0.26
            for st in range(16):
                if st in (0, 4, 12) or (bar_kind == "b" and st >= 13):
                    continue
                if rng.random() < prob:
                    smap[st] = rng.choice(pool)
        ratchet_steps = (12, 13, 14, 15) if ratchet else ()
        for st in range(16):
            t = t0 + st * S16
            si = smap[st]
            if st in ratchet_steps:
                if st == 12:
                    snare(t, 1.0, act3=act3)
                n32 = 2 if st < 14 else 4
                for r in range(n32):
                    k = (st - 12) * 2 + r
                    chop(t + r * (S16 / n32), bkey, 12, S16 / n32 * 1.05, spec["chopAmp"] * (0.55 + 0.05 * k),
                         rate=2 ** ((k * 0.7) / 12.0), pan=(-0.3 if r % 2 else 0.3), roomSend=0.22)
                continue
            is_snare_step = st in (4, 12)
            lvl = spec["chopAmp"] * density * (1.0 if st % 4 == 0 else (0.82 if st % 2 == 0 else 0.70))
            if is_snare_step:
                snare(t, 1.0, act3=act3, pan=0.0)
                continue
            dlen = S16 * (0.45 if (gap_end and st == 15) else 1.02)
            chop(t, bkey, si, dlen, lvl * 0.92 * (1.0 if act3 else 0.88), pan=(-0.18 if st % 2 else 0.18), roomSend=0.06)
            if act3:
                chop(t, spec["breakGhost"], st, S16 * 1.0, spec["chopAmp"] * 0.30, pan=(0.42 if st % 2 else -0.42),
                     roomSend=0.04, hp=220.0, lp=11000.0)
        # kicks
        kicks = [0, 10] if bar_kind == "a" else ([0, 10] if not act3 else [0, 7, 10])
        for k in kicks:
            kick(t0 + k * S16, (1.0 if k == 0 else 0.82) * (1.0 if act3 else 0.9))
        # hats
        if act3:
            for st in range(15 if gap_end else 16):
                one(t0 + st * S16 + (0.006 if st % 2 else 0.0), B_FHH, 0.24 if st % 2 == 0 else 0.13,
                    rate=1.0, hp=5000.0, lp=16000.0, pan=(0.35 if st % 2 else -0.15), dur=0.05)
        else:
            for st in (2, 6, 10, 14):
                one(t0 + st * S16, B_JHH, 0.30, rate=1.05, hp=4200.0, lp=15000.0, pan=0.25, dur=0.06)

    def segment_drums(t0, t1, act3=False, ratchet=False):
        """Two bars locked to the cut, plus a snare pickup if the segment is 3.2 s."""
        extra = (t1 - t0) - 2 * BAR
        drum_bar(t0, "a", act3)
        drum_bar(t0 + BAR, "b", act3, gap_end=(extra <= 0.12), ratchet=ratchet)
        if extra > 0.12:
            n = 2
            for j in range(n):
                tt = t0 + 2 * BAR + j * S16
                chop(tt, spec["breakMain"], 12, S16 * 0.8, spec["chopAmp"] * (0.78 + 0.18 * j), rate=1.0 + 0.07 * (j + 1),
                     pan=(-0.25 if j == 0 else 0.25), roomSend=0.30)
                key(tt, 0.25, 0.08)

    def five_clock(t0, t1, amp=0.10, rate=1.0, accel=False):
        """Sigil clock: a tick every five sixteenths (5-against-16), reset on the cut."""
        n = 0
        t = t0
        while t < t1 - 0.02:
            a = amp * (1.0 if n % 2 == 0 else 0.7)
            if accel:
                a *= 0.5 + 0.5 * ((t - t0) / max(0.1, (t1 - t0)))
            one(t, B_TIK, a, rate=rate * (1.0 + 0.04 * (n % 5)), hp=3000.0, lp=17000.0, pan=(-0.55 if n % 2 else 0.55),
                room=0.25, wet=0.25, dur=0.05)
            n += 1
            t += 5 * S16

    # ================================================================== INTRO 0 -> 4.467
    sigil(T_TITLE_FULL, 69, amp=0.20, dur=4.0, pan=0.0, bright=0.48, wetSend=1.2)            # A4: the sigil's bell
    bellpad(T_TITLE_FULL + 0.05, 69, 2.6, amp=0.09, atk=0.6, rel=1.2, wetSend=1.2, hp=300.0)
    halo(T_BURN, 1.75, "A", amp=0.034, atk=0.85, rel=0.75, bright=0.30, wetSend=1.1)          # red burn: halo rises
    # the pentagram spins & collapses (0.85 -> 1.45): the star is traced once, A-D-G-C-E
    for i, m in enumerate([69, 74, 79, 84, 88]):
        sigil(T_SIGIL + i * 0.115, m, amp=0.085 - 0.008 * i, dur=2.4, pan=PAN5[i], bright=0.62, wetSend=1.3, damp=0.72)
    sub(T_SIGIL, 1.55, "A", amp=spec["subAmp"] * 0.36, atk=0.35, rel=0.6)
    s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.95, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    key(T_PORTAL, 0.35, 0.6)
    # fade to black with the picture; blackout = held breath on E (dominant tension)
    s_new(2.55, "clDrone", out=20, wet=10, freq=mf(28), dur=1.75, atk=0.9, rel=0.12, amp=0.16, wetSend=0.35)
    s_new(2.9, "clSwell", out=4, wet=10, dur=1.555, amp=0.07, f1=mf(52), f2=mf(57), f3=mf(62), f4=mf(67), f5=mf(72),
          nzAmp=0.85, wetSend=0.55, cf0=200.0, cf1=7000.0)
    breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)
    # five strikes open the gate: quintuplets across the last two beats, climbing the star
    for k, m in enumerate([0, 2, 5, 7, 10]):
        tq = T_DROP1 - 2 * BEAT + k * (2 * BEAT / 5.0)
        one(tq, B_SHIME, 0.36 + 0.07 * k, rate=(2 ** (m / 12.0)) * 0.94, hp=120.0, lp=11000.0,
            pan=(-0.3 + 0.15 * k), room=0.25, wet=0.25)
        key(tq, 0.12, 0.06)

    # ================================================================== ACT I  4.467 -> 13.667
    act1 = [
        # (t0, t1, [(root, voicing) per bar])
        (T_DROP1, T_CUT2, [("A", "A"), ("A", "A")]),
        (T_CUT2, T_CUT3, [("F", "F"), ("G", "G")]),
        (T_CUT3, T_BASTION, [("C", "C"), ("D", "D")]),
    ]
    for si, (t0, t1, bars) in enumerate(act1):
        impact(t0, big=1.0 if si == 0 else 0.82)
        sigil(t0, SUB[bars[0][0]] + 36, amp=0.22, dur=3.0, pan=0.0, bright=0.5, wetSend=1.0)   # flash bell on the new root
        segment_drums(t0, t1, act3=False)
        # halo: one sustained chord per distinct root
        if bars[0][1] == bars[1][1]:
            halo(t0, (t1 - t0) - 0.12, bars[0][1], amp=0.070, atk=0.16, rel=0.45, bright=0.48)
        else:
            halo(t0, BAR - 0.02, bars[0][1], amp=0.070, atk=0.16, rel=0.5, bright=0.48)
            halo(t0 + BAR, (t1 - t0) - BAR - 0.12, bars[1][1], amp=0.070, atk=0.10, rel=0.45, bright=0.52)
        # bass: sub + body, re-struck per bar (glide between roots)
        prev = None
        for bi, (root, _) in enumerate(bars):
            tb = t0 + bi * BAR
            db = (t1 - tb) if bi == 1 else BAR
            sub(tb, db - 0.03, root, amp=spec["subAmp"] * 0.80, glide_from=(prev if prev and prev != root else None))
            body(tb, db - 0.03, root, amp=spec["bodyAmp"] * 0.55)
            prev = root
        # reverse swell into the next flash
        nxt = {0: "F", 1: "C", 2: "E"}[si]
        swell(t1 - 0.006, 0.62, nxt, amp=0.10, nz=0.45)

    # ================================================================== BASTION  13.667 -> 17.367 (dark lull)
    rack(T_BASTION, clFreeze=0.0, clDens=0.42, jpT60=4.6, wetMix=0.85, width=1.15)
    one(T_BASTION, B_TAIKO, 0.42, rate=0.84, hp=30.0, lp=2200.0, room=0.1, wet=0.65)
    s_new(T_BASTION, "clImpact", out=30, wet=10, amp=0.22, f0=70.0, f1=30.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.3, sweep=0.6)
    halo(T_BASTION + 0.02, 3.2, "E", amp=0.030, atk=0.9, rel=0.6, bright=0.16, wetSend=1.15)
    s_new(T_BASTION, "clDrone", out=20, wet=10, freq=mf(28), dur=3.25, atk=0.6, rel=0.1, amp=0.11, wetSend=0.45)
    rack(T_BASTION + 0.9, clFreeze=1.0)                                                    # the halo freezes
    rack(15.70, clFreeze=0.0)
    bellpad(T_BASTION + 0.35, 64, 2.6, amp=0.045, atk=0.8, rel=0.8, wetSend=1.3, hp=400.0, lp=5000.0)    # E: cold glint
    five_clock(T_BASTION + 0.375, T_WARDEN_KILL - 0.05, amp=0.08, accel=True)              # ritual clock in fives
    # the warden's heartbeat: muted shime on the beat, getting closer
    for k in range(9):
        tk = T_BASTION + 0.75 + k * BEAT
        if tk > T_WARDEN_KILL - 0.1:
            break
        one(tk, B_SHIMEM, 0.12 + 0.03 * k, rate=0.72, hp=90.0, lp=4000.0, room=0.3, wet=0.2, pan=-0.1)
    # inhale -> shield shatter -> suction into Act III
    breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=8.0, rate=0.85)
    s_new(15.85, "clSwell", out=4, wet=10, dur=1.12, amp=0.05, f1=mf(40), f2=mf(45), f3=mf(50), f4=mf(55), f5=mf(60),
          nzAmp=1.0, wetSend=0.6, cf0=250.0, cf1=6000.0)
    for i, mb in enumerate(B_METAL):
        one(T_WARDEN_KILL + i * 0.011, mb, 0.30 - 0.02 * i, rate=0.9 + 0.07 * i, hp=500.0, lp=14000.0,
            pan=(-0.7 + 0.2 * i), room=0.3, wet=0.9)
    one(T_WARDEN_KILL, B_GLASS, 2.2, rate=0.8, hp=900.0, lp=16000.0, pan=0.3, room=0.2, wet=1.2)
    s_new(T_WARDEN_KILL, "clImpact", out=30, wet=10, amp=0.42, f0=95.0, f1=32.0, boomDur=0.36, noiseAmp=0.55, wetSend=0.9, bright=4200.0)
    key(T_WARDEN_KILL, 0.6, 0.25)
    sub(T_WARDEN_KILL, T_DROP2 - T_WARDEN_KILL - 0.02, "E", amp=spec["subAmp"] * 0.7, rel=0.02)
    swell(T_DROP2 - 0.006, 0.36, "A2", amp=0.16, nz=0.8, cf0=600.0, cf1=10000.0)
    rack(T_DROP2 - 0.01, jpT60=spec["jpT60"], wetMix=1.0, clDens=0.58, width=spec["width"])

    # ================================================================== ACT III  17.367 -> 26.767
    bd = spec["breathDepth"]
    act3 = [
        (T_DROP2, T_CUT5, [("A", "A2"), ("C", "C")]),
        (T_CUT5, T_CUT6, [("F", "F2"), ("F", "F2")]),       # Eclipse petals: lydian bloom + orange snap
        (T_CUT6, T_CUT7, [("C", "C2"), ("G", "G")]),       # dome nuke peak
    ]
    def act3_seg(si, t0, t1, bars):
        impact(t0, big=1.1 if si == 0 else 0.95)
        sigil(t0, SUB[bars[0][0]] + 36, amp=0.24, dur=3.0, bright=0.55, wetSend=1.0)
        sigil(t0 + 0.003, SUB[bars[0][0]] + 48, amp=0.10, dur=2.2, bright=0.66, wetSend=1.2, pan=0.25)
        segment_drums(t0, t1, act3=True, ratchet=(si == 2 or (spec["jungle"] and si == 0)))
        if bars[0][1] == bars[1][1]:
            halo(t0, (t1 - t0) - 0.12, bars[0][1], amp=0.084, atk=0.10, rel=0.45, bright=0.62, br=bd, top=(1 if spec["jungle"] else 0))
        else:
            halo(t0, BAR - 0.02, bars[0][1], amp=0.084, atk=0.10, rel=0.5, bright=0.60, br=bd)
            halo(t0 + BAR, (t1 - t0) - BAR - 0.12, bars[1][1], amp=0.084, atk=0.08, rel=0.45, bright=0.64, br=bd)
        prev = None
        for bi, (root, _) in enumerate(bars):
            tb = t0 + bi * BAR
            db = (t1 - tb) if bi == 1 else BAR
            sub(tb, db - 0.03, root, glide_from=(prev if prev and prev != root else None))
            body(tb, db - 0.03, root)
            prev = root
        five_clock(t0, t1, amp=0.075)
        nxt = {0: "F2", 1: "C2", 2: "D"}[si]
        swell(t1 - 0.006, 0.55, nxt, amp=0.11, nz=0.5)

    for si, (t0, t1, bars) in enumerate(act3):
        act3_seg(si, t0, t1, bars)

    # Eclipse petals: cyan -> solar orange snap = shimmer an octave up + bell-pad bloom
    rack(T_PETAL_SNAP, clPit=12.0, clDens=0.66, clMix=0.62)
    bellpad(T_PETAL_SNAP, 81, 2.2, amp=0.10, atk=0.02, rel=1.0, wetSend=1.2, hp=500.0)
    rack(T_CUT6 - 0.02, clPit=0.0, clDens=0.60, clMix=0.55)

    if FINAL_ENDING:
        for (t0, t1, si) in FINAL_SEGS:
            act3_seg(si, t0, t1, act3[si][2])
    else:
        # ================================================================== RITUAL  26.767 -> 29.817
        impact(T_CUT7, big=1.15)
        sigil(T_CUT7, 62, amp=0.26, dur=3.0)                                                  # D
        rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.8, width=0.94)
        halo(T_CUT7, 1.55, "D", amp=0.074, atk=0.08, rel=0.4, bright=0.30, br=0.0)
        sub(T_CUT7, T_NODES[0] - T_CUT7 - 0.02, "D", rel=0.05)
        # halftime ritual bar: kick 1, snare 3, taiko answers
        kick(T_CUT7, 1.0)
        snare(T_CUT7 + 2 * BEAT, 1.0, act3=True)
        kick(T_CUT7 + 2.5 * BEAT, 0.7)
        one(T_CUT7 + 3 * BEAT, B_TAIKO, 0.38, rate=1.12, hp=40.0, lp=3500.0, room=0.2, wet=0.35, pan=-0.2)
        for st in range(16):
            tt = T_CUT7 + st * S16
            if tt >= T_NODES[0] - 0.03:
                break
            if st not in (0, 8):
                chop(tt, spec["breakMain"], st, S16, spec["chopAmp"] * (0.36 + 0.03 * st), pan=0.15 * ((-1) ** st),
                     roomSend=0.10, hp=180.0)
        rack(T_NODES[0] - 0.02, clFreeze=0.0)
        # the four nodes ring the star path; snare drill accelerates between them
        node_notes = [62, 67, 72, 76]           # D4 G4 C5 E5
        node_roots = ["D", "G", "C", "E"]
        for idx, tn in enumerate(T_NODES):
            nxt_t = T_NODES[idx + 1] if idx < 3 else T_VICTORY
            span = nxt_t - tn
            one(tn, B_TAIKO, 0.50 + 0.06 * idx, rate=1.0 + 0.06 * idx, hp=35.0, lp=4500.0, room=0.12, wet=0.35)
            sigil(tn, node_notes[idx], amp=0.26, dur=2.4, pan=(-0.4 + 0.27 * idx), bright=0.55 + 0.05 * idx, wetSend=1.15)
            sigil(tn + 0.002, node_notes[idx] + 12, amp=0.08, dur=1.4, pan=(0.4 - 0.27 * idx), bright=0.66, wetSend=1.3)
            sub(tn, span - 0.02, node_roots[idx], amp=spec["subAmp"] * 0.9, rel=0.03)
            key(tn, 0.7, 0.16)
            n_roll = [2, 3, 4, 8][idx]
            for rj in range(n_roll):
                tr = tn + 0.03 + rj * ((span - 0.06) / n_roll)
                chop(tr, spec["breakMain"], 12, max(0.03, (span - 0.06) / n_roll), spec["chopAmp"] * (0.62 + 0.06 * idx + 0.02 * rj),
                     rate=2 ** ((idx * 2 + rj * 0.6) / 12.0), pan=(-0.3 if rj % 2 else 0.3), roomSend=0.25)
        # center rush -> reverse swell into victory
        swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.18, "A2", amp=0.20, nz=1.0, cf0=500.0, cf1=12000.0)
        breath_in(T_VICTORY - 0.012, 0.42, amp=9.0, rate=1.05)

    # ================================================================== VICTORY 29.817 -> silence by 33.9
    rack(T_VICTORY, clFreeze=0.0, jpT60=4.4, wetMix=1.2, clDens=0.5)
    impact(T_VICTORY, big=1.25)
    kick(T_VICTORY, 1.1)
    halo(T_VICTORY, 0.40, "A2", amp=0.095, atk=0.02, rel=2.6, bright=0.55, br=0.0, wetSend=1.2)
    sub(T_VICTORY, 0.35, "A", amp=spec["subAmp"] * 1.1, rel=1.6)
    body(T_VICTORY, 0.6, "A", amp=spec["bodyAmp"] * 0.8)
    if not FINAL_ENDING:   # final mode: no victory bells (part of the old end chime)
        sigil(T_VICTORY, 57, amp=0.30, dur=3.6)
        sigil(T_VICTORY + 0.002, 81, amp=0.12, dur=3.2, pan=0.2, bright=0.62, wetSend=1.3)
        bellpad(T_VICTORY + 0.01, 69, 1.4, amp=0.13, atk=0.02, rel=1.4, wetSend=1.3)
    rack(T_TITLE_OUT, wetMix=0.85)
    rack(31.0, wetMix=0.6)
    rack(32.4, wetMix=0.4, master=0.7)

    events.sort(key=lambda e: e[0])

    # ---------------- emit .scd
    lines = ["(", "try {", "    var defs, scoreList;", "    defs = ["]
    blocks = [b.strip() for b in SC_SYNTHDEFS.split(".asBytes;") if b.strip()]
    for i, blk in enumerate(blocks):
        lines.append(f"        ({blk}.asBytes){',' if i < len(blocks) - 1 else ''}")
    lines.append("    ];")
    lines.append("    scoreList = List.new;")
    lines.append("    defs.do { |b| scoreList.add([0.0, [\\d_recv, b]]); };")
    lines.append("    scoreList.add([0.0, [\\g_new, 10, 0, 0]]);")
    lines.append("    scoreList.add([0.0, [\\g_new, 20, 3, 10]]);")
    for bnum, path in bufs:
        lines.append(f'    scoreList.add([0.0, [\\b_allocRead, {bnum}, "{path}"]]);')
    stem = os.environ.get("RIHWAN_STEM", "")
    gains = {"drums": "\\musicGain, 0, \\bassGain, 0",
             "music": "\\drumGain, 0, \\bassGain, 0, \\roomGain, 0",
             "bass": "\\drumGain, 0, \\musicGain, 0, \\roomGain, 0"}.get(stem, "")
    lines.append(f"    scoreList.add([0.004, [\\s_new, \\clRack, 100, 0, 20, \\jpT60, {spec['jpT60']}, \\width, {spec['width']}"
                 + (", " + gains if gains else "") + "]]);")
    for t, msg in events:
        lines.append(f"    scoreList.add([{t:.5f}, {msg}]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.02:.3f}, [\\g_freeAll, 10]]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.03:.3f}, [\\n_free, 100]]);")
    lines.append(f"    scoreList.add([{TARGET_DURATION + 0.06:.3f}, [\\c_set, 0, 0]]);")
    lines.append(f'    Score(scoreList.asArray).write("{osc_path.replace(chr(92), "/")}");')
    lines.append('    "SCORE_WRITTEN_OK".postln;')
    lines.append("    0.exit;")
    lines.append("} { |err| err.reportError; 1.exit; };")
    lines.append(")")
    return "\n".join(lines), len(bufs), len(events)


# ------------------------------------------------------------------ mastering
def biquad(btype, fc, q, gain_db=0.0, sr=44100.0):
    A = 10 ** (gain_db / 40.0)
    w0 = 2 * math.pi * fc / sr
    cw, sw = math.cos(w0), math.sin(w0)
    alpha = sw / (2 * q)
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
    else:
        raise ValueError(btype)
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]])


def master(raw_wav, out_wav, out_mp3, hs_gain=-1.5, pres_gain=0.0):
    y, sr = sf.read(raw_wav, dtype="float64")
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    y = np.nan_to_num(y)
    n = int(round(TARGET_DURATION * sr))
    y = y[:n] if len(y) >= n else np.pad(y, ((0, n - len(y)), (0, 0)))
    sos = np.vstack([
        biquad("highpass", 28.0, 0.707, 0.0, sr),
        biquad("peaking", 300.0, 0.85, -2.8, sr),     # low-mid discipline (200-500 Hz scoop)
        biquad("peaking", 150.0, 0.9, -1.2, sr),      # keep kick/body from crowding the sub
        biquad("peaking", 100.0, 1.0, -1.0, sr),
        biquad("peaking", 48.0, 0.9, 1.8, sr),        # sub weight
        biquad("highshelf", 9000.0, 0.7, hs_gain, sr),
        biquad("peaking", 3500.0, 0.8, pres_gain, sr),
    ])
    for c in range(2):
        y[:, c] = sosfilt(sos, y[:, c])
    i0, i1 = int(T_DROP2 * sr), int(T_VICTORY * sr)
    rms = math.sqrt(float(np.mean(y[i0:i1] ** 2)) + 1e-12)
    y *= min(8.0, max(0.2, (10 ** (-10.0 / 20.0)) / rms))
    ay = np.abs(y)
    y = np.where(ay > 0.6, np.sign(y) * (0.6 + 0.4 * np.tanh((ay - 0.6) / 0.4)), y)   # soft knee above -4.4 dBFS
    ceil = 10 ** (-0.8 / 20.0)
    win = int(0.005 * sr)
    pk = maximum_filter1d(np.max(np.abs(y), axis=1), size=win, origin=-(win // 2))
    tg = np.where(pk > ceil, ceil / (pk + 1e-12), 1.0)
    g = np.empty_like(tg)
    cur = 1.0
    rel_c, atk_c = math.exp(-1.0 / (0.06 * sr)), math.exp(-1.0 / (0.0015 * sr))
    for i in range(len(tg)):
        t = tg[i]
        cur = (atk_c * cur + (1 - atk_c) * t) if t < cur else (rel_c * cur + (1 - rel_c) * t)
        g[i] = cur
    y = np.clip(y * g[:, None], -ceil, ceil)
    # organic outro: cosine fade 31.2 -> 33.9 s, then exact digital silence for the Sanctus chime
    f0, f1 = int(30.8 * sr), int(T_SILENCE * sr)
    y[f0:f1] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, f1 - f0)))[:, None]
    y[f1:] = 0.0
    y[: int(0.01 * sr)] *= np.linspace(0, 1, int(0.01 * sr))[:, None]
    sf.write(out_wav, y, sr, subtype="PCM_16")
    subprocess.run([FFMPEG, "-y", "-i", out_wav, "-codec:a", "libmp3lame", "-b:a", "320k", "-ar", "44100", out_mp3],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def render(vid):
    spec = get_spec(vid)
    scd = os.path.join(WORK_DIR, f"{vid}.scd")
    osc = os.path.join(WORK_DIR, f"{vid}.osc")
    raw = os.path.join(WORK_DIR, f"{vid}_raw.wav")
    wav = os.path.join(OUT_DIR, f"candidate_{vid}.wav")
    mp3 = os.path.join(OUT_DIR, f"candidate_{vid}.mp3")
    for p in (osc, raw):
        if os.path.exists(p):
            os.remove(p)
    code, nb, ne = build_score(spec, osc)
    with open(scd, "w", encoding="utf-8") as f:
        f.write(code)
    r1 = subprocess.run([SCLANG, "-l", SCLANG_CONF, scd], stdin=subprocess.DEVNULL, capture_output=True, text=True,
                        timeout=120, **sclang_popen_kwargs())
    if not os.path.exists(osc):
        return vid, False, f"sclang rc={r1.returncode}\n{r1.stdout[-1500:]}\n{r1.stderr[-800:]}"
    r2 = subprocess.run([SCSYNTH, "-N", osc, "_", raw, str(SR), "WAV", "float", "-o", "2", "-m", "262144", "-w", "1024",
                         "-U", UGEN_PATHS], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=240)
    sz = os.path.getsize(raw) if os.path.exists(raw) else 0
    if sz < 10_000_000:
        return vid, False, f"scsynth rc={r2.returncode} raw={sz}\n{r2.stdout[-800:]}\n{r2.stderr[-800:]}"
    master(raw, wav, mp3)
    return vid, True, f"{spec['title']} -> {mp3} (bufs={nb}, events={ne}, scsynth rc={r2.returncode})"


def main():
    vids = sys.argv[1:] or ["cl1", "cl2"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
