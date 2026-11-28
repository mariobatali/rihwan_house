#!/usr/bin/env python3
"""
Rihwan House — Claude line, five more sonic worlds for the Superdemon 5.0 trailer (cl3..cl7).

All five share the SIGIL engine (compose_claude_sigil.py: SynthDefs, rack, mastering) and the
same cue lock: 160 BPM so every 3.0 s cut is exactly two bars and every nuke flash is a
downbeat; Bastion lull ~11-13 dB down; ritual nodes struck on 28.367/28.733/29.050/29.417;
victory on 29.817; exact digital silence from 33.9 s for the Sanctus chime.  Harmony stays
in A minor (the game SFX and the chime are A minor pentatonic).

  cl3  HELLGRID      darksynth: 16th analog bass motor, Jupiter brass, gated-reverb snare,
                     halftime Act I -> four-on-floor Act III, phrygian-dominant E before home
  cl4  TAIKO JUKE    ritual footwork: 3-3-3-3-4 808 bass-kicks, triplet hats, taiko oroshi
                     rolls, shime ostinato, breath stutters, low wet drone
  cl5  BRAAM         hybrid cinematic: braams on every flash, low spiccato string ostinato,
                     taiko ensemble, 16th synth pulse; breakbeat joins in Act III
  cl6  RUMBLE RITE   hard techno: 4x4 kick + in-key reverb rumble, quartal dub stabs into a
                     dotted-eighth Greyhole, 3-over-4 metal percussion
  cl7  FRACTAL       dark psytrance: kick + rolling KBBB bass, 16th-gated pentagram pads,
                     laser zaps, panning swooshes, MiClouds pitch-shift shimmer (no acid lead)

Usage:  python engines/sc/compose_claude_worlds.py            # renders cl3..cl7
        python engines/sc/compose_claude_worlds.py cl4 cl6
"""
import os
import sys
import random
import subprocess
import concurrent.futures
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose_claude_sigil as base  # noqa: E402
from compose_claude_sigil import (mf, V, PAN5, BEAT, S16, BAR, TARGET_DURATION,  # noqa: E402
                                  T_TITLE_FULL, T_BURN, T_SIGIL, T_PORTAL, T_BLACK, T_DROP1, T_CUT2, T_CUT3, T_BASTION,
                                  T_WARDEN_KILL, T_DROP2, T_CUT5, T_PETAL_SNAP, T_CUT6, T_CUT7, T_RITUAL_DARK,
                                  T_NODES, T_RUSH, T_VICTORY, T_TITLE_OUT)

ACT1 = [(T_DROP1, T_CUT2), (T_CUT2, T_CUT3), (T_CUT3, T_BASTION)]
ACT3 = [(T_DROP2, T_CUT5), (T_CUT5, T_CUT6), (T_CUT6, T_CUT7)]

# triad-ish chord voicings (MIDI) for the brass / string worlds
CH = {
    "Am": [57, 60, 64, 69], "F": [53, 57, 60, 65], "C": [55, 60, 64, 67], "G": [55, 59, 62, 67],
    "E": [56, 59, 64, 68], "Dm": [57, 62, 65, 69], "Em": [55, 59, 64, 67],
}
ROOT = {"Am": 33, "F": 29, "C": 36, "G": 31, "E": 28, "Dm": 38, "Em": 28,
        "A": 33, "D": 38}

SAMPLES = {
    "rawcln": "prep/rawcln_1bar.wav", "plead": "prep/plead_1bar.wav", "amen": "prep/amen_3bar.wav",
    "k909": "prep/kick909.wav", "jazzBD": "samples/jazz/000_BD.wav", "jazzOH": "samples/jazz/004_OH.wav",
    "jazzHH": "samples/jazz/003_HH.wav", "jazzSN": "samples/jazz/007_SN.wav",
    "feelHH": "samples/feel/HH 003b.wav", "feelHH2": "samples/feel/hihat029a.wav", "feelSD": "samples/feel/Sd 139.wav",
    "feelSD180": "samples/feel/Sd 180.wav", "feelSD223": "samples/feel/Sd 223.wav",
    "clap": "samples/realclaps/1.wav", "clap2": "samples/realclaps/2.wav", "clap3": "samples/realclaps/3.wav",
    "taiko": "samples/east/006_taiko_1.wav", "taiko2": "samples/east/007_taiko_2.wav",
    "shime": "samples/east/003_shime_hi.wav", "shime2": "samples/east/004_shime_hi_2.wav",
    "shimeMute": "samples/east/005_shime_mute.wav", "block": "samples/east/000_nipon_wood_block.wav",
    "ohkawaM": "samples/east/001_ohkawa_mute.wav", "ohkawaO": "samples/east/002_ohkawa_open.wav",
    "breath": "samples/breath/000_breath.wav", "bellpad": "samples/pad/bellpad-harmonics.wav",
    "tik": "samples/chin/001_tik2.wav", "glass": "samples/glasstap/002_2.wav",
    "worldSN": "samples/world/sn.wav",
}
for _i in range(8):
    SAMPLES[f"metal{_i}"] = f"samples/metal/00{_i}_{_i}.wav"
BREAK_SLICES = {"rawcln": 16, "plead": 16, "amen": 48}

WORLD_DEFS = r'''
SynthDef(\clBrass, { |out=4, wet=10, freq=110, dur=1, atk=0.25, rel=0.8, amp=0.1, pan=0, cf0=200, cf1=2400, res=0.15,
    drive=1.5, wetSend=0.6, det=0.10|
    var env, fenv, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [1, 0, -3]), doneAction: 2);
    fenv = EnvGen.kr(Env([cf0, cf1, cf1 * 0.6], [atk.max(0.02) * 1.2, dur], [2, -2]));
    sig = Mix([Saw.ar(freq * (det.neg).midiratio), Saw.ar(freq), Saw.ar(freq * det.midiratio), Pulse.ar(freq * 0.5, 0.4) * 0.5]) * 0.3;
    sig = MoogFF.ar(sig, fenv.clip(40, 16000), res * 4);
    sig = (sig * drive).tanh;
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig * (1 - (wetSend * 0.4)));
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clAnaBass, { |out=4, sub=20, wet=10, freq=55, dur=0.09, amp=0.3, cf=1800, cfEnd=250, decay=0.12, res=0.3,
    drive=2.0, subAmp=0.5, pan=0, wetSend=0.05, hp=90|
    var env, fenv, sig, s;
    env = EnvGen.kr(Env([0, 1, 1, 0], [0.002, (dur - 0.012).max(0.005), 0.01]), doneAction: 2);
    fenv = EnvGen.kr(Env([cf, cfEnd], [decay], \exp));
    sig = (Saw.ar(freq * [0.998, 1.002]).sum * 0.5) + (Pulse.ar(freq, 0.45) * 0.4);
    sig = MoogFF.ar(sig, fenv, res * 4);
    sig = (sig * drive).tanh * env * amp;
    s = SinOsc.ar(freq) * env * amp * subAmp;
    Out.ar(out, Pan2.ar(HPF.ar(sig, hp), pan));
    Out.ar(sub, s ! 2);
    Out.ar(wet, Pan2.ar(sig, pan) * wetSend);
}).asBytes;

SynthDef(\clGatePad, { |out=4, wet=10, freq=220, dur=3, atk=0.05, rel=0.3, amp=0.08, pan=0, gateRate=10.6667,
    gateWidth=0.55, gateDepth=1.0, cf=3200, wetSend=0.7, det=0.14|
    var env, sig, g;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [1, 0, -3]), doneAction: 2);
    sig = Mix.fill(4, { |i| Saw.ar(freq * ((i - 1.5) * det).midiratio, 0.25) });
    sig = LPF.ar(sig, cf);
    g = LagUD.kr(LFPulse.kr(gateRate, 0, gateWidth), 0.003, 0.03);
    g = 1 - (gateDepth * (1 - g));
    sig = Pan2.ar(sig * env * amp * g, pan);
    Out.ar(out, sig * 0.7);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clSpicc, { |out=4, wet=10, freq=110, amp=0.2, dec=0.16, pan=0, cf=2400, wetSend=0.35|
    var env, sig;
    env = EnvGen.ar(Env.perc(0.006, dec, 1, -4), doneAction: 2);
    sig = (Saw.ar(freq * [0.997, 1.0, 1.004]).sum * 0.33) + (Pulse.ar(freq * 1.002, 0.3) * 0.3);
    sig = (BPF.ar(sig, freq * 3, 1.2) * 0.6) + LPF.ar(sig, cf);
    sig = sig + (BPF.ar(WhiteNoise.ar(1), 2500, 0.8) * EnvGen.ar(Env.perc(0.001, 0.02)) * 0.3);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clBraam, { |out=4, wet=10, freq=55, dur=1.2, atk=0.06, rel=1.2, amp=0.2, cf0=150, cf1=1600, drive=4, wetSend=0.7, pan=0|
    var env, fenv, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [2, 0, -4]), doneAction: 2);
    fenv = EnvGen.kr(Env([cf0, cf1, cf1 * 0.5], [0.35, dur], [3, -3]));
    sig = Mix.fill(5, { |i| Saw.ar(freq * (((i - 2) * 0.09).midiratio)) }) * 0.25;
    sig = sig + (Saw.ar(freq * 0.5) * 0.12);
    sig = (LPF.ar(sig, fenv) * drive).tanh;
    sig = LPF.ar(sig, fenv * 1.8);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clGateSnare, { |out=30, wet=10, buf=0, amp=0.5, rate=1, hold=0.16, rvAmp=0.8, pan=0, nzAmp=0.4|
    var smp, nz, dry, rv, g, sig;
    smp = PlayBuf.ar(1, buf, rate * BufRateScale.kr(buf), 1, 0, 0);
    nz = HPF.ar(WhiteNoise.ar(1), 1800) * EnvGen.ar(Env.perc(0.001, 0.09)) * nzAmp;
    dry = smp + nz;
    rv = FreeVerb.ar(dry, 1.0, 0.95, 0.25) * 4;
    g = EnvGen.ar(Env([0, 1, 1, 0], [0.002, hold, 0.012]), doneAction: 2);
    sig = (dry + (rv * rvAmp)) * g * amp;
    Out.ar(out, Pan2.ar(sig, pan));
    Out.ar(wet, Pan2.ar(sig, pan) * 0.1);
}).asBytes;

SynthDef(\cl808, { |out=20, top=30, freq=55, freq2=0, glide=0.0, amp=0.5, dec=0.6, drive=1.4, click=0.3, topAmp=0.5|
    var env, fr, sig, cl;
    env = EnvGen.ar(Env.perc(0.002, dec, 1, -4), doneAction: 2);
    fr = EnvGen.kr(Env([freq * 3.5, freq, freq, Select.kr(freq2 > 0, [freq, freq2])], [0.03, 0.05, glide.max(0.001)], [-4, 0, -2]));
    sig = (SinOsc.ar(fr) * drive).tanh * env * amp;
    cl = HPF.ar(WhiteNoise.ar(1), 3000) * EnvGen.ar(Env.perc(0.0005, 0.006)) * click * amp;
    Out.ar(out, sig ! 2);
    Out.ar(top, Pan2.ar(cl + (HPF.ar(sig, 180) * topAmp), 0));
}).asBytes;

SynthDef(\clRumble, { |out=20, freq=55, amp=0.4, dec=0.5, drive=3, verbMix=0.8, room=0.9, lp=180, len=0.36|
    var env, k, sig, rv;
    env = EnvGen.ar(Env.perc(0.002, dec, 1, -6));
    k = SinOsc.ar(EnvGen.kr(Env([freq * 4, freq], [0.04], -4))) * env;
    k = (k * drive).tanh;
    rv = FreeVerb.ar(k, 1.0, room, 0.4) * 3;
    sig = LPF.ar(LPF.ar((rv * verbMix) + (k * (1 - verbMix)), lp), lp);
    sig = sig * EnvGen.kr(Env([1, 1, 0], [len, 0.04]), doneAction: 2) * amp;
    Out.ar(out, sig ! 2);
}).asBytes;

SynthDef(\clKickSyn, { |out=30, amp=0.6, f0=320, f1=48, sweep=0.045, dec=0.32, click=0.4, drive=1.6|
    var env, fr, sig, cl;
    env = EnvGen.ar(Env.perc(0.001, dec, 1, -5), doneAction: 2);
    fr = EnvGen.kr(Env([f0, f1], [sweep], -6));
    sig = (SinOsc.ar(fr, 0.5pi) * drive).tanh * env;
    cl = HPF.ar(WhiteNoise.ar(1), 2500) * EnvGen.ar(Env.perc(0.0003, 0.004)) * click;
    Out.ar(out, ((sig + cl) * amp) ! 2);
}).asBytes;

SynthDef(\clZap, { |out=4, wet=10, f0=3200, f1=90, sweep=0.12, amp=0.15, pan=0, wetSend=0.5, width=0.5|
    var env, sig;
    env = EnvGen.ar(Env.perc(0.001, sweep * 1.3, 1, -4), doneAction: 2);
    sig = (Pulse.ar(EnvGen.kr(Env([f0, f1], [sweep], \exp)), width) * 0.5) + SinOsc.ar(EnvGen.kr(Env([f0 * 0.5, f1], [sweep], \exp)));
    sig = Pan2.ar(LPF.ar(sig, 9000) * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clStab, { |out=4, room=14, wet=10, f1=220, f2=293.66, f3=392, f4=523.25, f5=659.25, amp=0.1, dec=0.18,
    cf=2400, roomSend=0.7, wetSend=0.3, pan=0|
    var env, sig;
    env = EnvGen.ar(Env.perc(0.003, dec, 1, -4), doneAction: 2);
    sig = Mix(Saw.ar([f1, f2, f3, f4, f5] * LFNoise1.kr(3 ! 5).range(0.997, 1.003))) * 0.2;
    sig = RLPF.ar(sig, EnvGen.kr(Env([cf, cf * 0.35], [dec], \exp)), 0.5);
    sig = HPF.ar(sig, 180);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(room, sig * roomSend);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clSweep, { |out=4, wet=10, dur=1, amp=0.1, cf0=300, cf1=8000, rq=0.4, pan0= -0.8, pan1=0.8, wetSend=0.6|
    var env, sig, cf;
    env = EnvGen.kr(Env([0, 1, 0], [dur * 0.6, dur * 0.4], [2, -2]), doneAction: 2);
    cf = EnvGen.kr(Env([cf0, cf1], [dur], \exp));
    sig = BPF.ar(WhiteNoise.ar(1), cf, rq) * env * amp;
    sig = Pan2.ar(sig, EnvGen.kr(Env([pan0, pan1], [dur])));
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;
'''


# ------------------------------------------------------------------ score kit
class Kit:
    def __init__(self, spec):
        self.spec = spec
        self.events = []
        self.bufs = []
        self.bmap = {}
        self.extra_defs = ""      # extra SynthDef source appended by experiment scripts
        self.tail = []            # [(node_id, synthdef)] placed after the rack in group 20

    # ---- plumbing
    def b(self, key):
        if key not in self.bmap:
            path = os.path.join(base.VENDOR, SAMPLES[key]).replace("\\", "/")
            info = sf.info(path)
            self.bmap[key] = {"num": len(self.bufs), "frames": info.frames, "ch": info.channels, "dur": info.duration}
            self.bufs.append((len(self.bufs), path))
        return self.bmap[key]

    def s_new(self, t, sdef, **kw):
        if t < 0.0 or t > TARGET_DURATION - 0.05:
            return
        args = ", ".join(f"\\{k}, {v:.6f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kw.items())
        self.events.append((max(0.006, t), f"[\\s_new, \\{sdef}, -1, 0, 10, {args}]"))

    def rack(self, t, **kw):
        args = ", ".join(f"\\{k}, {float(v):.5f}" for k, v in kw.items())
        self.events.append((max(0.007, t), f"[\\n_set, 100, {args}]"))

    # ---- generic voices
    def one(self, t, key, amp, rate=1.0, pan=0.0, hp=20.0, lp=18000.0, room=0.0, wet=0.0, dur=None, out=30):
        bb = self.b(key)
        d = (bb["dur"] / max(0.05, abs(rate))) if dur is None else dur
        self.s_new(t, "clOne1" if bb["ch"] == 1 else "clOne2", out=out, room=14, wet=10, buf=bb["num"], rate=float(rate),
                   amp=float(amp), pan=float(pan), hp=float(hp), lp=float(lp), roomSend=float(room), wetSend=float(wet), dur=float(d))

    def chop(self, t, bkey, idx, dur, amp, rate=1.0, rate2=None, pan=0.0, room=0.08, hp=60.0, lp=15000.0):
        bb = self.b(bkey)
        nsl = BREAK_SLICES[bkey]
        start = int(round((idx % nsl) * bb["frames"] / nsl))
        self.s_new(t, "clChop", out=30, room=14, buf=bb["num"], start=start, rate=float(rate),
                   rate2=float(rate if rate2 is None else rate2), dur=float(dur), amp=float(amp), pan=float(pan),
                   hp=float(hp), lp=float(lp), roomSend=float(room))

    def key(self, t, depth=0.7, rel=0.18):
        self.s_new(t, "clKey", out=50, depth=float(depth), rel=float(rel))

    def halo(self, t, dur, notes, amp=0.08, atk=0.3, rel=1.0, bright=0.45, br=0.0, wetSend=0.85, det=0.12):
        for i, m in enumerate(notes):
            self.s_new(t + i * 0.004, "clHalo", out=4, wet=10, freq=mf(m), dur=float(dur), atk=float(atk), rel=float(rel),
                       amp=float(amp), pan=PAN5[i % 5], bright=float(bright), det=float(det), wetSend=float(wetSend),
                       brRate=(1.0 / (5.0 * S16)) if br > 0 else 0.0, brDepth=float(br))

    def brass(self, t, dur, notes, amp=0.07, atk=0.2, rel=0.7, cf0=250.0, cf1=2600.0, drive=1.6, wetSend=0.6, res=0.15):
        for i, m in enumerate(notes):
            self.s_new(t + i * 0.003, "clBrass", out=4, wet=10, freq=mf(m), dur=float(dur), atk=float(atk), rel=float(rel),
                       amp=float(amp), pan=[-0.85, 0.75, -0.45, 0.9, 0.1][i % 5], cf0=float(cf0), cf1=float(cf1),
                       res=float(res), drive=float(drive), wetSend=float(wetSend))

    def sub(self, t, dur, midi, amp=0.35, glide_from=None, atk=0.012, rel=0.2):
        f1 = mf(midi)
        f0 = mf(glide_from) if glide_from else f1
        self.s_new(t, "clSub", out=20, f0=f0, f1=f1, glide=0.06 if glide_from else 0.001, dur=float(dur),
                   atk=float(atk), rel=float(rel), amp=float(amp))

    def stab(self, t, notes, amp=0.1, dec=0.18, cf=2400.0, room=0.7, wet=0.3, pan=0.0):
        n = (list(notes) + list(notes))[:5]
        self.s_new(t, "clStab", out=4, room=14, wet=10, f1=mf(n[0]), f2=mf(n[1]), f3=mf(n[2]), f4=mf(n[3]), f5=mf(n[4]),
                   amp=float(amp), dec=float(dec), cf=float(cf), roomSend=float(room), wetSend=float(wet), pan=float(pan))

    def zap(self, t, f0=3200.0, f1=90.0, sweep=0.12, amp=0.12, pan=0.0, wet=0.5):
        self.s_new(t, "clZap", out=4, wet=10, f0=float(f0), f1=float(f1), sweep=float(sweep), amp=float(amp), pan=float(pan),
                   wetSend=float(wet))

    def sweep(self, t, dur, amp=0.1, cf0=300.0, cf1=8000.0, rq=0.4, pan0= -0.8, pan1=0.8, wet=0.6):
        self.s_new(t, "clSweep", out=4, wet=10, dur=float(dur), amp=float(amp), cf0=float(cf0), cf1=float(cf1), rq=float(rq),
                   pan0=float(pan0), pan1=float(pan1), wetSend=float(wet))

    def swell(self, t_end, dur, notes, amp=0.12, nz=0.5, cf0=280.0, cf1=8500.0, wet=0.45):
        n = (list(notes) + list(notes))[:5]
        self.s_new(t_end - dur, "clSwell", out=4, wet=10, dur=float(dur - 0.010), amp=float(amp), f1=mf(n[0]), f2=mf(n[1]),
                   f3=mf(n[2]), f4=mf(n[3]), f5=mf(n[4]), nzAmp=float(nz), wetSend=float(wet), cf0=float(cf0), cf1=float(cf1))

    def breath_in(self, t_end, dur=0.48, amp=7.0, rate=1.0):
        bb = self.b("breath")
        d = min(dur, bb["dur"] / rate - 0.01)
        self.s_new(t_end - d, "clRevOne2" if bb["ch"] == 2 else "clRevOne", out=4, wet=10, buf=bb["num"], rate=float(rate),
                   amp=float(amp), hp=180.0, lp=11000.0, wetSend=0.7, dur=float(d))

    def sigil(self, t, midi, amp=0.25, dur=3.0, pan=0.0, bright=0.55, wet=1.0):
        self.s_new(t, "clSigil", out=4, wet=10, midi=float(midi), amp=float(amp), dur=float(dur), struct=0.30,
                   bright=float(bright), damp=0.80, pos=0.17, model=0, pan=float(pan), wetSend=float(wet))

    def impact(self, t, big=1.0, taiko=True, crash=True, bright=6500.0):
        self.s_new(t, "clImpact", out=30, wet=10, amp=0.5 * big, f0=118.0, f1=34.0, boomDur=0.5 + 0.25 * big,
                   noiseAmp=0.32, wetSend=0.55, bright=float(bright))
        if taiko:
            self.one(t, "taiko", 0.55 * big, hp=35.0, lp=5000.0, room=0.15, wet=0.3)
        if crash:
            self.one(t + 0.002, "jazzOH", 0.28 * big, rate=0.82, hp=900.0, lp=14000.0, room=0.15, wet=0.55, pan=0.12)
        self.key(t, 0.92, 0.32)

    def shatter(self, t=T_WARDEN_KILL, amp=1.0):
        for i in range(8):
            self.one(t + i * 0.011, f"metal{i}", (0.30 - 0.02 * i) * amp, rate=0.9 + 0.07 * i, hp=500.0, lp=14000.0,
                     pan=(-0.7 + 0.2 * i), room=0.3, wet=0.9)
        self.one(t, "glass", 2.2 * amp, rate=0.8, hp=900.0, lp=16000.0, pan=0.3, room=0.2, wet=1.2)
        self.s_new(t, "clImpact", out=30, wet=10, amp=0.42 * amp, f0=95.0, f1=32.0, boomDur=0.36, noiseAmp=0.55,
                   wetSend=0.9, bright=4200.0)
        self.key(t, 0.6, 0.25)

    def emit(self, osc_path):
        if base.FINAL_ENDING:   # final mode: nothing new starts after the victory downbeat
            self.events = [e for e in self.events if e[0] <= base.FINAL_CUTOFF]
        self.events.sort(key=lambda e: e[0])
        defs = base.SC_SYNTHDEFS + "\n" + WORLD_DEFS + ("\n" + self.extra_defs if self.extra_defs else "")
        lines = ["(", "try {", "    var defs, scoreList;", "    defs = ["]
        blocks = [x.strip() for x in defs.split(".asBytes;") if x.strip()]
        for i, blk in enumerate(blocks):
            lines.append(f"        ({blk}.asBytes){',' if i < len(blocks) - 1 else ''}")
        lines.append("    ];")
        lines.append("    scoreList = List.new;")
        lines.append("    defs.do { |b| scoreList.add([0.0, [\\d_recv, b]]); };")
        lines.append("    scoreList.add([0.0, [\\g_new, 10, 0, 0]]);")
        lines.append("    scoreList.add([0.0, [\\g_new, 20, 3, 10]]);")
        for bnum, path in self.bufs:
            lines.append(f'    scoreList.add([0.0, [\\b_allocRead, {bnum}, "{path}"]]);')
        rack = dict(self.spec["rack"])
        stem = os.environ.get("RIHWAN_STEM", "")
        if stem == "drums":
            rack.update(musicGain=0.0, bassGain=0.0)
        elif stem == "music":
            rack.update(drumGain=0.0, bassGain=0.0, roomGain=0.0)
        elif stem == "bass":
            rack.update(drumGain=0.0, musicGain=0.0, roomGain=0.0)
        rk = ", ".join(f"\\{k}, {float(v):.5f}" for k, v in rack.items())
        lines.append(f"    scoreList.add([0.004, [\\s_new, \\clRack, 100, 0, 20, {rk}]]);")
        for nid, sdef in self.tail:
            lines.append(f"    scoreList.add([0.005, [\\s_new, \\{sdef}, {nid}, 1, 20]]);")
        for t, msg in self.events:
            lines.append(f"    scoreList.add([{t:.5f}, {msg}]);")
        lines.append(f"    scoreList.add([{TARGET_DURATION + 0.02:.3f}, [\\g_freeAll, 10]]);")
        lines.append(f"    scoreList.add([{TARGET_DURATION + 0.03:.3f}, [\\n_free, 100]]);")
        for nid, _ in self.tail:
            lines.append(f"    scoreList.add([{TARGET_DURATION + 0.035:.3f}, [\\n_free, {nid}]]);")
        lines.append(f"    scoreList.add([{TARGET_DURATION + 0.06:.3f}, [\\c_set, 0, 0]]);")
        lines.append(f'    Score(scoreList.asArray).write("{osc_path.replace(chr(92), "/")}");')
        lines.append('    "SCORE_WRITTEN_OK".postln;')
        lines.append("    0.exit;")
        lines.append("} { |err| err.reportError; 1.exit; };")
        lines.append(")")
        return "\n".join(lines)


def outro_fade(k, wet0=0.85):
    k.rack(T_TITLE_OUT, wetMix=wet0)
    k.rack(31.0, wetMix=0.6)
    k.rack(32.4, wetMix=0.4, master=0.7)


# ================================================================== cl3  HELLGRID (darksynth)
def world_hellgrid(k):
    prog1 = [("Am", "Am"), ("F", "G"), ("Am", "E")]
    prog3 = [("Am", "F"), ("C", "G"), ("F", "E")]
    oct_pat = [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 0, 12, 0, 12]

    def seqbass(t0, t1, chord, bright=1.0, amp=0.24):
        st = 0
        t = t0
        while t < t1 - 0.03:
            r = ROOT[chord] + 12
            r = r - 12 if r > 45 else r
            acc = 1.0 if st % 4 == 0 else 0.78
            k.s_new(t, "clAnaBass", out=4, sub=20, wet=10, freq=mf(r + oct_pat[st % 16]), dur=S16 * 0.92,
                    amp=amp * acc, cf=(1200.0 + 2600.0 * bright) * (1.15 if st % 4 == 0 else 1.0), cfEnd=240.0, decay=0.09,
                    res=0.32, drive=2.2, subAmp=0.75 if oct_pat[st % 16] == 0 else 0.35, pan=0.0, wetSend=0.06)
            st += 1
            t += S16

    def gsnare(t, amp=0.75, hold=0.17):
        k.s_new(t, "clGateSnare", out=30, wet=10, buf=k.b("feelSD180")["num"], amp=amp, rate=1.0, hold=hold, rvAmp=0.9,
                pan=0.0, nzAmp=0.35)
        k.one(t, "clap3", amp * 0.6, hp=400.0, lp=12000.0, room=0.3, pan=0.12)
        k.key(t, 0.35, 0.12)

    def kick(t, amp=1.0):
        k.s_new(t, "clKickSyn", out=30, amp=0.50 * amp, f0=260.0, f1=55.0, sweep=0.05, dec=0.30, click=0.35, drive=1.5)
        k.one(t, "k909", 0.22 * amp, hp=40.0, lp=3000.0)
        k.key(t, 0.85, 0.22)

    def toms(t0, n, amp=0.5):
        for j in range(n):
            k.one(t0 + j * S16, "taiko2", amp * (0.8 + 0.1 * j), rate=1.25 - 0.12 * j, hp=70.0, lp=8000.0,
                  pan=(0.5 - 0.33 * j), room=0.25, wet=0.25)

    def drums(t0, t1, act3):
        extra = (t1 - t0) - 2 * BAR
        for bi in range(2):
            tb = t0 + bi * BAR
            if act3:
                for s in (0, 4, 8, 12):
                    kick(tb + s * S16, 1.0 if s == 0 else 0.88)
                for s in (4, 12):
                    gsnare(tb + s * S16, 0.55)
                for s in range(16):
                    if bi == 1 and s == 15 and extra <= 0.12:
                        continue
                    k.one(tb + s * S16, "feelHH", 0.50 if s % 2 == 0 else 0.28, hp=5500.0, lp=16000.0,
                          pan=(0.45 if s % 2 else -0.35), dur=0.05)
                for s in (2, 6, 10, 14):
                    k.one(tb + s * S16, "jazzOH", 0.30, rate=1.3, hp=3500.0, lp=15000.0, pan=0.4, dur=0.14)
            else:
                kick(tb)
                if bi == 1:
                    kick(tb + 10 * S16, 0.8)
                gsnare(tb + 8 * S16, 0.6, hold=0.2)
                for s in range(0, 16, 2):
                    k.one(tb + s * S16, "jazzHH", 0.42, rate=1.05, hp=4200.0, lp=15000.0, pan=0.35, dur=0.06)
        if extra > 0.12:
            toms(t0 + 2 * BAR, 2, 0.55)
        else:
            toms(t0 + BAR + 12 * S16, 3, 0.45)

    # intro: dark brass bloom, portal boom, bass motor fades in through the blackout
    k.brass(T_TITLE_FULL, 2.0, [45, 52, 57], amp=0.05, atk=1.1, rel=0.8, cf0=120.0, cf1=900.0, drive=1.3, wetSend=0.9)
    k.zap(T_SIGIL, 4200.0, 120.0, 0.35, 0.10, pan=-0.3)
    k.zap(T_SIGIL + 0.12, 3600.0, 160.0, 0.30, 0.08, pan=0.4)
    k.brass(T_SIGIL, 1.3, CH["Am"], amp=0.05, atk=0.25, rel=0.9, cf0=300.0, cf1=1800.0, wetSend=0.9)
    k.sub(T_SIGIL, 1.4, 33, amp=0.16, atk=0.3, rel=0.5)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    t = T_DROP1 - BAR
    st = 0
    while t < T_DROP1 - 0.03:
        u = st / 16.0
        k.s_new(t, "clAnaBass", out=4, sub=20, wet=10, freq=mf(45 + oct_pat[st]), dur=S16 * 0.9, amp=0.12 + 0.16 * u,
                cf=300.0 + 1500.0 * u * u, cfEnd=200.0, decay=0.09, res=0.35, drive=2.0, subAmp=0.3, wetSend=0.1)
        st += 1
        t += S16
    for j in range(8):
        tt = T_DROP1 - 2 * BEAT + j * (BEAT / 4.0)
        k.s_new(tt, "clGateSnare", out=30, wet=10, buf=k.b("feelSD180")["num"], amp=0.18 + 0.05 * j, rate=1.0 + 0.03 * j,
                hold=0.05, rvAmp=0.6, nzAmp=0.3)
    k.sweep(T_DROP1 - 1.6, 1.58, amp=0.10, cf0=400.0, cf1=9000.0, pan0=-0.6, pan1=0.6)

    # Act I: halftime
    for si, (t0, t1) in enumerate(ACT1):
        c1, c2 = prog1[si]
        k.impact(t0, 1.0 if si == 0 else 0.85)
        k.zap(t0, 5200.0, 70.0, 0.20, 0.13, pan=(-0.4 if si % 2 else 0.4))
        drums(t0, t1, False)
        if c1 == c2:
            k.brass(t0, (t1 - t0) - 0.15, CH[c1], amp=0.09, atk=0.12, rel=0.4, cf0=600.0, cf1=3400.0)
            seqbass(t0, t1 - 0.02, c1, bright=0.45)
        else:
            k.brass(t0, BAR - 0.05, CH[c1], amp=0.09, atk=0.12, rel=0.35, cf0=600.0, cf1=3400.0)
            k.brass(t0 + BAR, (t1 - t0) - BAR - 0.15, CH[c2], amp=0.09, atk=0.10, rel=0.4, cf0=600.0, cf1=3600.0)
            seqbass(t0, t0 + BAR, c1, bright=0.45)
            seqbass(t0 + BAR, t1 - 0.02, c2, bright=0.55)
        nxt = {0: "F", 1: "Am", 2: "F"}[si]
        k.swell(t1 - 0.006, 0.5, CH[nxt] + [CH[nxt][0] + 12], amp=0.09, nz=0.5)

    # Bastion: F pedal, heartbeat, filtered pulse; Warden shatter
    k.rack(T_BASTION, jpT60=3.6, wetMix=0.9, clFreeze=1.0)
    k.rack(T_BASTION + 2.0, clFreeze=0.0)
    k.brass(T_BASTION, 3.2, [41, 48, 53, 57], amp=0.032, atk=1.0, rel=0.4, cf0=150.0, cf1=700.0, drive=1.2, wetSend=1.1)
    k.sub(T_BASTION, 3.25, 29, amp=0.07, atk=0.5, rel=0.1)
    for j in range(9):
        tb = T_BASTION + 0.375 + j * BEAT
        if tb > T_WARDEN_KILL - 0.08:
            break
        k.s_new(tb, "clKickSyn", out=30, amp=0.10, f0=120.0, f1=42.0, sweep=0.06, dec=0.25, click=0.0, drive=1.2)
        if tb + 0.18 < T_WARDEN_KILL - 0.05:
            k.s_new(tb + 0.18, "clKickSyn", out=30, amp=0.06, f0=110.0, f1=40.0, sweep=0.06, dec=0.2, click=0.0, drive=1.2)
    t = T_BASTION + 1.5
    st = 0
    while t < T_WARDEN_KILL - 0.05:
        u = (t - T_BASTION - 1.5) / (T_WARDEN_KILL - T_BASTION - 1.5)
        k.s_new(t, "clAnaBass", out=4, sub=20, wet=10, freq=mf(41 + (12 if st % 4 == 2 else 0)), dur=S16 * 0.8,
                amp=0.03 + 0.06 * u, cf=260.0 + 900.0 * u, cfEnd=180.0, decay=0.08, res=0.3, drive=1.8, subAmp=0.2, wetSend=0.2)
        st += 1
        t += S16
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=7.0, rate=0.85)
    k.shatter()
    k.sub(T_WARDEN_KILL, T_DROP2 - T_WARDEN_KILL - 0.02, 28, amp=0.25, rel=0.02)
    k.swell(T_DROP2 - 0.006, 0.36, CH["Am"] + [72], amp=0.15, nz=0.8, cf0=600.0, cf1=10000.0)
    k.rack(T_DROP2 - 0.01, jpT60=2.6, wetMix=1.0)

    # Act III: four-on-floor
    for si, (t0, t1) in enumerate(ACT3):
        c1, c2 = prog3[si]
        k.impact(t0, 1.1 if si == 0 else 0.95)
        k.zap(t0, 6000.0, 60.0, 0.22, 0.14, pan=(0.4 if si % 2 else -0.4))
        drums(t0, t1, True)
        k.brass(t0, BAR - 0.05, CH[c1], amp=0.10, atk=0.06, rel=0.35, cf0=800.0, cf1=4600.0, drive=1.8)
        k.brass(t0, BAR - 0.05, [n + 12 for n in CH[c1][1:]], amp=0.055, atk=0.08, rel=0.35, cf0=1000.0, cf1=5200.0, wetSend=0.8)
        k.brass(t0 + BAR, (t1 - t0) - BAR - 0.15, CH[c2], amp=0.10, atk=0.05, rel=0.4, cf0=800.0, cf1=4800.0, drive=1.8)
        k.brass(t0 + BAR, (t1 - t0) - BAR - 0.15, [n + 12 for n in CH[c2][1:]], amp=0.055, atk=0.06, rel=0.4, cf0=1000.0,
                cf1=5400.0, wetSend=0.8)
        seqbass(t0, t0 + BAR, c1, bright=0.85, amp=0.25)
        seqbass(t0 + BAR, t1 - 0.02, c2, bright=0.95, amp=0.25)
        nxt = {0: "C", 1: "F", 2: "Dm"}[si]
        k.swell(t1 - 0.006, 0.5, CH[nxt] + [CH[nxt][0] + 12], amp=0.10, nz=0.5)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.5)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.35)

    # Ritual: Dm, then the four nodes climb the E7 (phrygian-dominant) into A minor
    k.impact(T_CUT7, 1.15)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=3.8)
    k.brass(T_CUT7, 1.5, CH["Dm"], amp=0.05, atk=0.05, rel=0.3, cf0=400.0, cf1=1600.0)
    seqbass(T_CUT7, T_NODES[0] - 0.02, "Dm", bright=0.5, amp=0.26)
    kick(T_CUT7)
    gsnare(T_CUT7 + 2 * BEAT, 0.55)
    kick(T_CUT7 + 2.5 * BEAT, 0.7)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    node_chord = [[40, 52, 56], [44, 56, 59], [47, 59, 62], [50, 62, 64]]   # E, G#, B, D (+ E on top)
    for idx, tn in enumerate(T_NODES):
        nxt_t = T_NODES[idx + 1] if idx < 3 else T_VICTORY
        span = nxt_t - tn
        k.brass(tn, span - 0.04, node_chord[idx], amp=0.065, atk=0.01, rel=0.12, cf0=1600.0, cf1=3600.0, drive=2.0, wetSend=0.7)
        kick(tn, 1.0)
        k.one(tn, "taiko", 0.45 + 0.05 * idx, rate=1.0 + 0.06 * idx, hp=35.0, lp=4500.0, wet=0.3)
        k.sub(tn, span - 0.02, 28, amp=0.32, rel=0.03)
        n_roll = [2, 3, 4, 8][idx]
        for rj in range(n_roll):
            tr = tn + 0.04 + rj * ((span - 0.07) / n_roll)
            k.s_new(tr, "clGateSnare", out=30, wet=10, buf=k.b("feelSD180")["num"], amp=0.22 + 0.04 * idx, rate=1.0 + 0.04 * rj,
                    hold=0.04, rvAmp=0.5, nzAmp=0.3)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, CH["Am"] + [72], amp=0.18, nz=1.0, cf0=500.0, cf1=12000.0)
    # Victory
    k.rack(T_VICTORY, jpT60=4.2, wetMix=1.15)
    k.impact(T_VICTORY, 1.25)
    kick(T_VICTORY, 1.1)
    gsnare(T_VICTORY, 0.6, hold=0.3)
    k.brass(T_VICTORY, 0.45, [45] + CH["Am"] + [72, 76], amp=0.065, atk=0.01, rel=2.6, cf0=2400.0, cf1=3000.0, drive=1.6, wetSend=1.0)
    k.sub(T_VICTORY, 0.35, 33, amp=0.38, rel=1.5)
    k.zap(T_VICTORY, 7000.0, 50.0, 0.4, 0.12)
    outro_fade(k)


# ================================================================== cl4  TAIKO JUKE (ritual footwork)
def world_juke(k):
    A1, C2, D2, E2, G1 = 33, 36, 38, 40, 31
    pat_a = [(0, A1), (3, A1), (6, C2), (9, A1), (12, E2)]               # 3-3-3-3-4
    pat_b = [(0, A1), (3, A1), (6, G1), (10, A1), (11, A1), (14, D2)]
    pads1 = [[45, 52, 57], [41, 48, 57], [43, 50, 55]]

    def b808(t, midi, dec, amp=0.55, glide_to=None, glide=0.0):
        k.s_new(t, "cl808", out=20, top=30, freq=mf(midi), freq2=(mf(glide_to) if glide_to else 0.0), glide=float(glide),
                amp=float(amp), dec=float(dec), drive=1.6, click=0.35, topAmp=0.55)
        k.key(t, 0.5, 0.12)

    def bar(tb, kind, act3, shift=0, gap_end=False):
        pat = pat_a if kind == "a" else pat_b
        for i, (s, m) in enumerate(pat):
            nxt = pat[i + 1][0] if i + 1 < len(pat) else 16
            dec = (nxt - s) * S16 * 0.95
            g = None
            if kind == "b" and s == 14:
                g = m + 2
            mm = (m + shift) if m == A1 else m
            b808(tb + s * S16, mm, dec, amp=(0.55 if s == 0 else 0.46) * (1.0 if act3 else 0.82), glide_to=g, glide=0.08)
        for s in (4, 12):
            k.one(tb + s * S16, "clap", 0.55 if act3 else 0.42, hp=250.0, lp=12000.0, room=0.35, wet=0.12, pan=0.05)
            k.one(tb + s * S16, "feelSD", 0.22, hp=200.0, lp=9000.0)
        # triplet hats (6 per beat)
        n_trip = 24 if act3 else 12
        for j in range(n_trip):
            tt = tb + j * (BAR / n_trip)
            if gap_end and tt > tb + BAR - 0.06:
                continue
            acc = 1.0 if j % 3 == 0 else 0.55
            k.one(tt, "jazzHH", (0.42 if act3 else 0.32) * acc, rate=1.1, hp=5000.0, lp=16000.0,
                  pan=(0.45 if j % 2 else -0.3), dur=0.045)
        for s in (2, 7, 13):
            k.one(tb + s * S16, "block", 0.24, rate=0.92, hp=600.0, lp=9000.0, pan=-0.45, room=0.2)
        if act3:
            # shime ostinato, accented in fives (the sigil clock)
            for s in range(16):
                acc = 1.0 if ((s + int(tb / S16)) % 5 == 0) else 0.45
                k.one(tb + s * S16, "shime" if s % 2 == 0 else "shimeMute", 0.26 * acc, rate=1.0, hp=180.0, lp=10000.0,
                      pan=0.4, room=0.15)
        if kind == "b":
            k.one(tb + 10 * S16, "taiko", 0.36, rate=1.12, hp=40.0, lp=4500.0, room=0.2, wet=0.2, pan=-0.2)
            # breath stutter into the next bar
            for r in range(4):
                k.one(tb + 12 * S16 + r * (S16 / 2), "breath", 4.5, rate=1.25, hp=300.0, lp=12000.0,
                      pan=(-0.4 if r % 2 else 0.4), dur=S16 / 2 * 0.9, room=0.2)

    # intro: far taiko, shime roll with the sigil, 808 boom on the portal, oroshi through the blackout
    k.one(T_TITLE_FULL, "taiko", 0.30, rate=0.86, hp=30.0, lp=3000.0, wet=0.9)
    k.halo(0.5, 1.8, [45, 52], amp=0.06, atk=0.8, rel=0.8, bright=0.25, wetSend=1.1)
    for j in range(12):
        tt = T_SIGIL + 0.6 * (1 - (1 - j / 12.0) ** 1.6)
        k.one(tt, "shime2", 0.08 + 0.02 * j, hp=150.0, lp=10000.0, pan=(-0.3 + 0.05 * j), room=0.3, wet=0.3)
    b808(T_PORTAL, A1, 1.1, amp=0.28)
    taps = []
    t, gap = 2.65, 0.42
    while t < T_DROP1 - 0.05:
        taps.append(t)
        t += gap
        gap = max(0.045, gap * 0.80)
    for j, tt in enumerate(taps):
        k.one(tt, "taiko", 0.07 + 0.20 * (j / max(1, len(taps) - 1)), rate=1.0 + 0.004 * j, hp=40.0, lp=4800.0,
              pan=(-0.25 if j % 2 else 0.25), room=0.1, wet=0.2)
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=7.0)

    def segment(t0, t1, si, act3):
        extra = (t1 - t0) - 2 * BAR
        k.impact(t0, 1.0 if si == 0 else 0.85, crash=act3)
        bar(t0, "a", act3, shift=0)
        bar(t0 + BAR, "b", act3, shift=(0 if si != 1 else -4), gap_end=(extra <= 0.12))
        if extra > 0.12:
            for r in range(3):
                k.one(t0 + 2 * BAR + r * (S16 * 2 / 3), "clap2", 0.3 + 0.1 * r, rate=1.0 + 0.05 * r, hp=300.0, room=0.3)
        pv = pads1[si] if not act3 else [n + 12 for n in pads1[si]] + [64]
        k.halo(t0, (t1 - t0) - 0.1, pv, amp=0.08 if not act3 else 0.10, atk=0.2, rel=0.5, bright=0.45 if not act3 else 0.62,
               br=(0.35 if act3 else 0.0), wetSend=1.0)

    for si, (t0, t1) in enumerate(ACT1):
        segment(t0, t1, si, False)
    # Bastion
    k.rack(T_BASTION, jpT60=4.5, wetMix=0.9)
    k.one(T_BASTION, "taiko", 0.25, rate=0.8, hp=40.0, lp=2500.0, wet=0.8)
    k.halo(T_BASTION, 3.2, [40, 47, 52], amp=0.024, atk=0.8, rel=0.5, bright=0.18, wetSend=1.2)
    for j in range(9):
        tb = T_BASTION + 0.375 + j * BEAT
        if tb > T_WARDEN_KILL - 0.1:
            break
        b808(tb, 28, 0.3, amp=0.07)
        if tb + 0.19 < T_WARDEN_KILL - 0.1:
            b808(tb + 0.19, 28, 0.2, amp=0.04)
    t = T_BASTION + 0.375
    n = 0
    while t < T_WARDEN_KILL - 0.05:
        k.one(t, "shimeMute", 0.06 + 0.008 * n, rate=0.9, hp=150.0, lp=6000.0, pan=(-0.5 if n % 2 else 0.5), room=0.3, wet=0.3)
        n += 1
        t += 5 * S16
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=5.5, rate=0.85)
    k.shatter()
    b808(T_WARDEN_KILL, 28, 0.38, amp=0.4)
    for j in range(6):
        k.one(T_DROP2 - 0.33 + j * 0.05, "taiko2", 0.2 + 0.06 * j, rate=1.1 + 0.05 * j, hp=80.0, lp=8000.0, room=0.2)
    k.rack(T_DROP2 - 0.01, jpT60=3.2, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        segment(t0, t1, si, True)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.55)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.4)
    # Ritual: half-time taiko, then oroshi on the nodes
    k.impact(T_CUT7, 1.15)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.0)
    k.halo(T_CUT7, 1.5, [50, 57, 62], amp=0.05, atk=0.1, rel=0.3, bright=0.3)
    b808(T_CUT7, D2, 0.7, amp=0.5)
    b808(T_CUT7 + 0.75, D2, 0.5, amp=0.4)
    k.one(T_CUT7 + 0.75, "clap", 0.5, hp=250.0, room=0.4)
    k.one(T_CUT7 + 1.125, "taiko", 0.4, rate=1.1, wet=0.3)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    for idx, tn in enumerate(T_NODES):
        nxt_t = T_NODES[idx + 1] if idx < 3 else T_VICTORY
        span = nxt_t - tn
        b808(tn, [D2, G1 + 12, C2 + 12, E2][idx] - (12 if idx in (1, 2) else 0), span * 0.95, amp=0.5)
        k.one(tn, "taiko", 0.5 + 0.05 * idx, rate=1.0 + 0.05 * idx, hp=35.0, lp=5000.0, wet=0.35)
        k.sigil(tn, [62, 67, 72, 76][idx], amp=0.18, dur=2.0, pan=(-0.4 + 0.27 * idx))
        n_roll = [3, 4, 6, 10][idx]
        for rj in range(n_roll):
            tr = tn + 0.03 + rj * ((span - 0.06) / n_roll)
            k.one(tr, "shime" if rj % 2 == 0 else "shime2", 0.18 + 0.03 * idx, rate=1.0 + 0.02 * rj, hp=150.0,
                  pan=(-0.3 if rj % 2 else 0.3), room=0.2)
    k.breath_in(T_VICTORY - 0.012, 0.42, amp=9.0, rate=1.05)
    k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
    k.impact(T_VICTORY, 1.3)
    b808(T_VICTORY, A1, 1.2, amp=0.42)
    k.one(T_VICTORY, "clap", 0.5, hp=250.0, room=0.5, wet=0.3)
    k.halo(T_VICTORY, 0.4, [57, 64, 69, 72, 76], amp=0.07, atk=0.01, rel=2.6, bright=0.5, wetSend=1.2)
    outro_fade(k)


# ================================================================== cl5  BRAAM (hybrid cinematic)
def world_braam(k):
    prog1 = [("Am", "Am"), ("Am", "F"), ("Dm", "E")]
    prog3 = [("Am", "F"), ("C", "G"), ("F", "E")]
    ost = [0, 0, 3, 0, 7, 0, 3, 0, 5, 0, 3, 0, 7, 0, 10, 0]      # minor-pentatonic ostinato cell over the root

    def ostinato(t0, t1, chord, octave=0, amp=0.16, cf=3800.0):
        r = ROOT[chord] + 12 + octave
        if chord in ("E",):
            cell = [0, 0, 4, 0, 7, 0, 4, 0, 5, 0, 4, 0, 7, 0, 10, 0]
        elif chord in ("F", "C", "G"):
            cell = [0, 0, 4, 0, 7, 0, 4, 0, 9, 0, 4, 0, 7, 0, 12, 0]
        else:
            cell = ost
        st = 0
        t = t0
        while t < t1 - 0.04:
            acc = 1.0 if st % 4 == 0 else 0.72
            k.s_new(t, "clSpicc", out=4, wet=10, freq=mf(r + cell[st % 16]), amp=amp * acc, dec=0.15, pan=(0.45 if octave else -0.4),
                    cf=cf, wetSend=0.4)
            st += 1
            t += S16

    def braam(t, chord, amp=0.13, dur=1.0):
        r = ROOT[chord]
        for i, m in enumerate([r, r + 7, r + 12]):
            k.s_new(t + i * 0.004, "clBraam", out=4, wet=10, freq=mf(m), dur=float(dur), atk=0.04, rel=1.1,
                    amp=amp * (1.0 if i == 0 else 0.7), cf0=140.0, cf1=1500.0, drive=4.0, wetSend=0.8, pan=[0.0, -0.5, 0.5][i])

    def taiko_bar(tb, act3, gap_end=False):
        k.one(tb, "taiko", 0.42, hp=50.0, lp=5000.0, room=0.15, wet=0.3)
        k.one(tb + 8 * S16, "taiko", 0.34, rate=1.05, hp=50.0, lp=5000.0, room=0.15, wet=0.3, pan=-0.2)
        k.one(tb + 11 * S16, "ohkawaO", 0.22, hp=200.0, lp=9000.0, pan=0.4, room=0.2)
        for s in (4, 12):
            k.one(tb + s * S16, "ohkawaM", 0.26, hp=150.0, lp=8000.0, pan=-0.35, room=0.2)
        if act3:
            for s in range(16):
                if gap_end and s == 15:
                    continue
                k.chop(tb + s * S16, "rawcln", s, S16 * 1.02, 0.55 if s in (4, 12) else 0.38, pan=(-0.15 if s % 2 else 0.15))
            for s in (0, 10):
                k.one(tb + s * S16, "k909", 0.42, hp=35.0, lp=3500.0)
                k.key(tb + s * S16, 0.6, 0.2)

    def pulse(t0, t1, chord, amp=0.035):
        notes = [ROOT[chord] + 24, ROOT[chord] + 31]
        for i, m in enumerate(notes):
            k.s_new(t0, "clGatePad", out=4, wet=10, freq=mf(m), dur=float(t1 - t0 - 0.05), atk=0.01, rel=0.08, amp=amp,
                    pan=(-0.4 if i else 0.4), gateRate=1.0 / S16, gateWidth=0.45, gateDepth=0.95, cf=1400.0, wetSend=0.5)

    # intro
    k.s_new(0.3, "clDrone", out=20, wet=10, freq=mf(33), dur=2.1, atk=0.6, rel=0.4, amp=0.12, wetSend=0.4)
    k.swell(T_SIGIL - 0.004, 0.55, [45, 52, 57, 60, 64], amp=0.08, nz=0.6, cf0=200.0, cf1=5000.0)
    braam(T_SIGIL, "Am", amp=0.07, dur=0.7)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.25, f0=74.0, f1=31.0, boomDur=1.0, noiseAmp=0.0, wetSend=0.3, sweep=0.5)
    for j in range(13):
        tt = T_BLACK + 0.2 + j * (BEAT / 2.0)
        if tt > T_DROP1 - 0.05:
            break
        k.one(tt, "tik", 0.10 + 0.012 * j, hp=2500.0, lp=16000.0, pan=(-0.4 if j % 2 else 0.4), room=0.3, wet=0.3, dur=0.05)
    k.sweep(T_DROP1 - 1.8, 1.78, amp=0.09, cf0=250.0, cf1=7000.0, pan0=-0.3, pan1=0.3)
    for j in range(8):
        k.one(T_DROP1 - 0.75 + j * (0.75 / 8), "taiko", 0.2 + 0.05 * j, rate=1.0 + 0.01 * j, hp=40.0, lp=4800.0, pan=(-0.2 if j % 2 else 0.2))
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=6.0)

    def seg(t0, t1, si, act3, prog):
        c1, c2 = prog[si]
        extra = (t1 - t0) - 2 * BAR
        k.impact(t0, 1.0 if si == 0 else 0.88, crash=act3)
        braam(t0, c1, amp=0.14 if act3 else 0.12, dur=0.9)
        taiko_bar(t0, act3)
        taiko_bar(t0 + BAR, act3, gap_end=(extra <= 0.12))
        if extra > 0.12:
            for r in range(3):
                k.one(t0 + 2 * BAR + r * (0.2 / 3), "taiko2", 0.3 + 0.08 * r, rate=1.2 - 0.08 * r, hp=80.0, room=0.2)
        ostinato(t0, t0 + BAR, c1, amp=0.22 if act3 else 0.19)
        ostinato(t0 + BAR, t1 - 0.03, c2, amp=0.22 if act3 else 0.19)
        if act3:
            ostinato(t0, t0 + BAR, c1, octave=12, amp=0.11, cf=5000.0)
            ostinato(t0 + BAR, t1 - 0.03, c2, octave=12, amp=0.11, cf=5000.0)
            k.halo(t0, (t1 - t0) - 0.12, [69, 72, 76, 81], amp=0.075, atk=0.3, rel=0.5, bright=0.7, wetSend=1.1, det=0.08)
            for s16 in range(32):
                if (t0 + s16 * S16) > t1 - 0.06:
                    break
                k.one(t0 + s16 * S16, "feelHH2", 0.36 if s16 % 2 == 0 else 0.22, rate=1.1, hp=5500.0, lp=16000.0,
                      pan=(0.5 if s16 % 2 else -0.4), dur=0.06)
            k.brass(t0, BAR - 0.04, [n + 12 for n in CH[c1]], amp=0.03, atk=0.25, rel=0.4, cf0=500.0, cf1=1800.0, drive=1.1, wetSend=1.0)
            k.brass(t0 + BAR, (t1 - t0) - BAR - 0.12, [n + 12 for n in CH[c2]], amp=0.03, atk=0.2, rel=0.5, cf0=500.0, cf1=1900.0,
                    drive=1.1, wetSend=1.0)
        else:
            pulse(t0, t1, c1)
            ostinato(t0 + BAR, t1 - 0.03, c2, octave=12, amp=0.06, cf=4500.0)
        k.sub(t0, BAR - 0.02, ROOT[c1], amp=0.20)
        k.sub(t0 + BAR, (t1 - t0) - BAR - 0.04, ROOT[c2], amp=0.20, glide_from=(ROOT[c1] if c1 != c2 else None))
        nxt = {0: CH["Am"], 1: CH["Dm"], 2: CH["Am"]}[si]
        k.swell(t1 - 0.006, 0.5, nxt + [nxt[0] + 12], amp=0.09, nz=0.5)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, prog1)
    # Bastion
    k.rack(T_BASTION, jpT60=5.0, wetMix=0.9)
    braam(T_BASTION, "Dm", amp=0.06, dur=0.6)
    k.s_new(T_BASTION, "clDrone", out=20, wet=10, freq=mf(26), dur=3.2, atk=0.5, rel=0.1, amp=0.06, wetSend=0.5)
    k.halo(T_BASTION + 0.3, 2.9, [69, 70, 76], amp=0.022, atk=1.2, rel=0.5, bright=0.2, wetSend=1.3, det=0.2)   # eerie cluster
    for j in range(9):
        tb = T_BASTION + 0.375 + j * BEAT
        if tb > T_WARDEN_KILL - 0.1:
            break
        k.one(tb, "taiko", 0.06 + 0.012 * j, rate=0.78, hp=40.0, lp=2000.0, wet=0.3)
    t = T_BASTION + 0.375
    n = 0
    while t < T_WARDEN_KILL - 0.05:
        k.one(t, "tik", 0.08, hp=2500.0, lp=16000.0, pan=(-0.5 if n % 2 else 0.5), room=0.3, wet=0.3, dur=0.05)
        n += 1
        t += 2 * S16
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=7.0, rate=0.85)
    k.shatter()
    k.swell(T_DROP2 - 0.006, 0.36, CH["Am"] + [72], amp=0.15, nz=0.8, cf0=600.0, cf1=10000.0)
    k.rack(T_DROP2 - 0.01, jpT60=4.2, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, prog3)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.55)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.45)
    # Ritual: braams climb F-G-A-C on the nodes, victory on A minor
    k.impact(T_CUT7, 1.15)
    braam(T_CUT7, "Dm", amp=0.09, dur=1.2)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.8)
    ostinato(T_CUT7, T_NODES[0] - 0.02, "Dm", amp=0.12)
    k.one(T_CUT7 + 0.75, "taiko", 0.45, wet=0.3)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    for idx, tn in enumerate(T_NODES):
        nxt_t = T_NODES[idx + 1] if idx < 3 else T_VICTORY
        span = nxt_t - tn
        braam(tn, ["F", "G", "Am", "C"][idx], amp=0.085 + 0.008 * idx, dur=span * 0.8)
        k.one(tn, "taiko", 0.36 + 0.04 * idx, rate=1.0 + 0.05 * idx, hp=50.0, wet=0.35)
        k.sub(tn, span - 0.02, ROOT[["F", "G", "Am", "C"][idx]], amp=0.2, rel=0.03)
        for rj in range([3, 4, 6, 10][idx]):
            n_r = [3, 4, 6, 10][idx]
            k.one(tn + 0.03 + rj * ((span - 0.06) / n_r), "taiko2", 0.2 + 0.04 * idx, rate=1.1 + 0.02 * rj, hp=80.0,
                  pan=(-0.3 if rj % 2 else 0.3), room=0.2)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, CH["Am"] + [72], amp=0.18, nz=1.0, cf0=500.0, cf1=12000.0)
    k.rack(T_VICTORY, jpT60=4.6, wetMix=1.15)
    k.impact(T_VICTORY, 1.3)
    braam(T_VICTORY, "Am", amp=0.12, dur=0.5)
    k.brass(T_VICTORY, 0.45, [57, 64, 69, 72, 76], amp=0.045, atk=0.02, rel=2.6, cf0=1500.0, cf1=2400.0, drive=1.2, wetSend=1.1)
    k.sub(T_VICTORY, 0.35, 33, amp=0.38, rel=1.6)
    outro_fade(k)


# ================================================================== cl6  RUMBLE RITE (hard techno)
def world_rumble(k):
    rots = {"A": V["A"], "F": V["F"], "C": V["C2"], "D": V["D"], "G": V["G"], "E": V["E"], "A2": V["A2"]}
    prog1 = ["A", "F", "D"]
    prog3 = ["A", "F", "C"]

    def kick(t, amp=1.0, rumble=True, root=33, rlen=None):
        k.s_new(t, "clKickSyn", out=30, amp=0.6 * amp, f0=300.0, f1=55.0, sweep=0.04, dec=0.26, click=0.5, drive=2.0)
        if rumble:
            k.s_new(t, "clRumble", out=20, freq=mf(root), amp=0.16 * amp, dec=0.32, drive=3.0, verbMix=0.85, room=0.92, lp=170.0,
                    len=(BEAT - 0.02) if rlen is None else rlen)
        k.key(t, 0.8, 0.2)

    def bar(tb, root_name, act3, gap_end=False, bi=0):
        r = {"A": 33, "F": 29, "D": 38 - 12, "C": 36 - 12, "G": 31, "E": 28}[root_name]
        r = r + 12 if r < 28 else r
        for s in (0, 4, 8, 12):
            kick(tb + s * S16, (1.0 if s == 0 else 0.92) * (1.0 if act3 else 0.86), root=r)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(tb + s * S16, "jazzOH", 0.38, rate=1.35, hp=4000.0, lp=15000.0, pan=0.3, dur=0.12)
        if act3:
            for s in (4, 12):
                k.one(tb + s * S16, "clap", 0.62, hp=300.0, lp=11000.0, room=0.35, wet=0.1)
                k.one(tb + s * S16, "clap3", 0.3, hp=500.0, lp=12000.0, room=0.3, pan=0.15)
            for s in range(16):
                if gap_end and s == 15:
                    continue
                k.one(tb + s * S16, "feelHH2", 0.22 if s % 2 else 0.32, rate=1.2, hp=6000.0, lp=16000.0, pan=-0.4, dur=0.06)
        # 3-over-4 metal percussion, pitched into the pentatonic
        rates = [1.0, 1.122, 1.335, 1.498, 1.682]
        s = (bi * 16) % 3
        while s < 16:
            mi = (s // 3) % 5
            k.one(tb + s * S16, f"metal{mi}", 0.20 if not act3 else 0.26, rate=rates[mi] * 0.5, hp=400.0, lp=12000.0,
                  pan=(-0.6 if (s // 3) % 2 else 0.6), room=0.4, wet=0.2)
            s += 3
        # dub stabs on the offbeats
        notes = rots[root_name]
        for s in ((3, 10) if not act3 else (3, 6, 10, 14)):
            if gap_end and s == 14:
                continue
            k.stab(tb + s * S16, notes, amp=0.30, dec=0.16, cf=2600.0 if act3 else 1800.0, room=0.8, wet=0.35,
                   pan=(-0.2 if s % 2 else 0.2))

    # intro: one far echoing stab, rumble swell, kick roll through the blackout
    k.stab(T_TITLE_FULL, V["A"], amp=0.12, dec=0.25, cf=1500.0, room=1.0, wet=0.6)
    k.halo(T_BURN, 1.7, [45, 52, 57], amp=0.05, atk=0.8, rel=0.7, bright=0.25, wetSend=1.1)
    k.s_new(T_SIGIL, "clRumble", out=20, freq=mf(33), amp=0.09, dec=0.9, drive=3.0, verbMix=0.9, room=0.95, lp=160.0, len=1.4)
    k.stab(T_SIGIL, V["A"], amp=0.13, dec=0.2, cf=2200.0, room=0.9, wet=0.5)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    t = T_DROP1 - 2 * BAR + BEAT * 2
    step = BEAT
    while t < T_DROP1 - 0.05:
        u = (t - (T_DROP1 - 2 * BAR)) / (2 * BAR)
        k.s_new(t, "clKickSyn", out=30, amp=0.12 + 0.3 * u, f0=300.0, f1=52.0, sweep=0.04, dec=0.18, click=0.5, drive=2.0)
        if t > T_DROP1 - BEAT * 2:
            step = S16
        elif t > T_DROP1 - BAR:
            step = BEAT / 2
        t += step
    k.sweep(T_DROP1 - 2.0, 1.98, amp=0.10, cf0=300.0, cf1=9000.0, rq=0.3)

    def seg(t0, t1, si, act3, prog):
        extra = (t1 - t0) - 2 * BAR
        k.impact(t0, 1.0 if si == 0 else 0.85, taiko=False, crash=True)
        bar(t0, prog[si], act3, bi=0)
        bar(t0 + BAR, prog[si], act3, gap_end=(extra <= 0.12), bi=1)
        if extra > 0.12:
            for r in range(2):
                k.one(t0 + 2 * BAR + r * S16, "clap", 0.35 + 0.15 * r, rate=1.0 + 0.06 * r, hp=300.0, room=0.4)
        if act3:
            k.halo(t0, (t1 - t0) - 0.12, rots[prog[si]], amp=0.08, atk=0.4, rel=0.5, bright=0.4, br=0.3, wetSend=1.1)
        nxt = rots[{0: "F", 1: "D" if not act3 else "C", 2: "E" if not act3 else "D"}[si]]
        k.swell(t1 - 0.006, 0.5, nxt, amp=0.09, nz=0.5)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, prog1)
    # Bastion: kick out, one colossal rumble tail, echoing stabs
    k.rack(T_BASTION, jpT60=4.5, wetMix=0.9, clFreeze=1.0)
    k.rack(T_BASTION + 1.8, clFreeze=0.0)
    k.s_new(T_BASTION, "clRumble", out=20, freq=mf(28), amp=0.05, dec=1.6, drive=3.0, verbMix=0.95, room=0.97, lp=150.0, len=3.0)
    k.halo(T_BASTION, 3.2, V["E"], amp=0.03, atk=1.0, rel=0.5, bright=0.18, wetSend=1.2)
    for j, tt in enumerate([14.417, 15.167, 15.917, 16.479, 16.854]):
        k.stab(tt, V["E"], amp=0.12 + 0.03 * j, dec=0.14, cf=1200.0 + 300.0 * j, room=0.9, wet=0.4, pan=(-0.4 if j % 2 else 0.4))
    t = T_BASTION + 0.375
    n = 0
    while t < T_WARDEN_KILL - 0.05:
        k.one(t, "tik", 0.08 + 0.008 * n, hp=2500.0, lp=16000.0, pan=(-0.5 if n % 2 else 0.5), room=0.3, wet=0.3, dur=0.05)
        n += 1
        t += 5 * S16
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=7.0, rate=0.85)
    k.shatter()
    t = T_WARDEN_KILL + S16
    while t < T_DROP2 - 0.04:
        k.s_new(t, "clKickSyn", out=30, amp=0.3, f0=300.0, f1=52.0, sweep=0.04, dec=0.08, click=0.5, drive=2.0)
        t += S16
    k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, prog3)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.45)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.3)
    if base.FINAL_ENDING:   # final mode: groove through the nodes, then the original victory (no node stabs)
        for (t0, t1, si) in base.FINAL_SEGS:
            seg(t0, t1, si, True, prog3)
        k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
        k.impact(T_VICTORY, 1.25, taiko=False)
        kick(T_VICTORY, 1.1, root=33, rlen=1.6)
        k.stab(T_VICTORY, V["A2"], amp=0.32, dec=0.6, cf=3000.0, room=1.0, wet=0.6)
        k.halo(T_VICTORY, 0.4, V["A2"], amp=0.07, atk=0.01, rel=2.6, bright=0.5, wetSend=1.2)
        outro_fade(k)
        return
    # Ritual
    k.impact(T_CUT7, 1.15, taiko=False)
    k.rack(T_RITUAL_DARK, jpT60=3.8)
    t = T_CUT7
    while t < T_NODES[0] - 0.05:
        kick(t, 0.95, root=38 - 12 + 12)
        t += BEAT
    k.stab(T_CUT7 + 3 * S16, V["D"], amp=0.26, dec=0.2, room=0.9)
    for idx, tn in enumerate(T_NODES):
        nxt_t = T_NODES[idx + 1] if idx < 3 else T_VICTORY
        span = nxt_t - tn
        kick(tn, 1.0, root=[38, 31, 36, 40][idx], rlen=span - 0.02)
        k.stab(tn, [n + 2 * idx for n in V["D"]], amp=0.28, dec=0.25, cf=2400.0 + 600.0 * idx, room=0.8)
        k.one(tn, f"metal{idx * 2}", 0.3, rate=0.7, hp=300.0, wet=0.6)
        for rj in range([2, 3, 4, 8][idx]):
            n_r = [2, 3, 4, 8][idx]
            k.one(tn + 0.04 + rj * ((span - 0.07) / n_r), "clap", 0.25 + 0.05 * idx, rate=1.0 + 0.03 * rj, hp=300.0, room=0.3,
                  pan=(-0.25 if rj % 2 else 0.25))
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.18, nz=1.0, cf0=500.0, cf1=12000.0)
    k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
    k.impact(T_VICTORY, 1.25, taiko=False)
    kick(T_VICTORY, 1.1, root=33, rlen=1.6)
    k.stab(T_VICTORY, V["A2"], amp=0.32, dec=0.6, cf=3000.0, room=1.0, wet=0.6)
    k.halo(T_VICTORY, 0.4, V["A2"], amp=0.07, atk=0.01, rel=2.6, bright=0.5, wetSend=1.2)
    outro_fade(k)


# ================================================================== cl7  FRACTAL (dark psytrance)
def world_fractal(k):
    rots = {"A": V["A"], "F": V["F"], "G": V["G"], "C": V["C2"], "D": V["D"], "E": V["E"], "A2": V["A2"]}
    prog1 = [("A", "A"), ("A", "F"), ("A", "G")]
    prog3 = [("A", "A"), ("F", "F"), ("C", "G")]
    rng = random.Random(55)

    def kick(t, amp=1.0):
        k.s_new(t, "clKickSyn", out=30, amp=0.60 * amp, f0=420.0, f1=55.0, sweep=0.035, dec=0.21, click=0.6, drive=2.2)
        k.key(t, 0.5, 0.1)

    def roll(tb, root_name, bright, gap_end=False, last_bar=False, lvl=1.0):
        r = ROOT[root_name] + 12 if ROOT[root_name] < 31 else ROOT[root_name]
        for beat in range(4):
            for j in (1, 2, 3):
                s = beat * 4 + j
                if gap_end and s == 15:
                    continue
                off = 0
                if last_bar and beat == 3:
                    off = [12, 7, 12][j - 1]
                k.s_new(tb + s * S16, "clAnaBass", out=4, sub=20, wet=10, freq=mf(r + off), dur=S16 * 0.82,
                        amp=0.24 * lvl * (1.0 if j == 1 else 0.86), cf=700.0 + 2200.0 * bright, cfEnd=170.0, decay=0.06, res=0.25,
                        drive=2.4, subAmp=0.8, pan=0.0, wetSend=0.03, hp=120.0)

    def bar(tb, root_name, act3, bright, gap_end=False, last_bar=False):
        for s in (0, 4, 8, 12):
            kick(tb + s * S16, (1.0 if s == 0 else 0.93) * (1.0 if act3 else 0.85))
        roll(tb, root_name, bright, gap_end, last_bar, lvl=(1.0 if act3 else 0.85))
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(tb + s * S16, "jazzOH", 0.36, rate=1.5, hp=5000.0, lp=16000.0, pan=0.3, dur=0.1)
        if act3:
            for s in (4, 12):
                k.one(tb + s * S16, "clap", 0.55, hp=350.0, lp=11000.0, room=0.3, wet=0.15)
                k.one(tb + s * S16, "feelSD180", 0.25, hp=250.0, lp=9000.0)
            for s in range(16):
                if gap_end and s == 15:
                    continue
                k.one(tb + s * S16, "feelHH", 0.28 if s % 2 else 0.40, hp=6500.0, lp=16000.0, pan=(-0.45 if s % 4 == 1 else 0.45), dur=0.04)
        # psychedelic zaps on a few off-grid sixteenths
        for s in rng.sample([3, 5, 7, 11, 13], 2 if act3 else 1):
            k.zap(tb + s * S16, rng.choice([2400.0, 3600.0, 5200.0]), rng.choice([120.0, 220.0, 440.0]), 0.09, 0.08 if act3 else 0.06,
                  pan=rng.choice([-0.8, -0.5, 0.5, 0.8]), wet=0.7)

    def gate_pad(t0, t1, root_name, amp=0.035, cf=2600.0):
        for i, m in enumerate(rots[root_name]):
            k.s_new(t0 + i * 0.002, "clGatePad", out=4, wet=10, freq=mf(m), dur=float(t1 - t0 - 0.06), atk=0.01, rel=0.1, amp=amp,
                    pan=PAN5[i], gateRate=1.0 / S16, gateWidth=0.42, gateDepth=0.9, cf=cf, wetSend=0.9)

    # intro: portal sweep, zap cascade on the sigil, boom, bass roll + kick roll through the blackout
    k.sweep(0.25, 0.6, amp=0.08, cf0=200.0, cf1=6000.0, pan0=-0.9, pan1=0.9)
    for j in range(6):
        k.zap(T_SIGIL + j * 0.09, 5000.0 - 500.0 * j, 120.0 + 40.0 * j, 0.22, 0.07, pan=PAN5[j % 5], wet=1.0)
    k.halo(T_SIGIL, 1.5, V["A"], amp=0.04, atk=0.3, rel=0.8, bright=0.35, wetSend=1.2)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    tb = T_DROP1 - BAR
    for beat in range(4):
        for j in (1, 2, 3):
            s = beat * 4 + j
            u = s / 16.0
            k.s_new(tb + s * S16, "clAnaBass", out=4, sub=20, wet=10, freq=mf(45), dur=S16 * 0.8, amp=0.1 + 0.18 * u,
                    cf=250.0 + 1200.0 * u, cfEnd=150.0, decay=0.06, res=0.3, drive=2.2, subAmp=0.5, hp=120.0)
    t = T_DROP1 - BAR
    step = BEAT
    while t < T_DROP1 - 0.05:
        k.s_new(t, "clKickSyn", out=30, amp=0.25 + 0.3 * ((t - (T_DROP1 - BAR)) / BAR), f0=420.0, f1=50.0, sweep=0.035,
                dec=0.12, click=0.6, drive=2.2)
        if t > T_DROP1 - BEAT:
            step = S16
        elif t > T_DROP1 - 2 * BEAT:
            step = BEAT / 2
        t += step
    k.sweep(T_DROP1 - 1.5, 1.48, amp=0.10, cf0=300.0, cf1=10000.0, pan0=0.9, pan1=-0.9, rq=0.25)

    def seg(t0, t1, si, act3, prog):
        c1, c2 = prog[si]
        extra = (t1 - t0) - 2 * BAR
        k.impact(t0, 1.0 if si == 0 else 0.85, taiko=False)
        k.zap(t0, 7000.0, 60.0, 0.25, 0.12, pan=(-0.5 if si % 2 else 0.5))
        bar(t0, c1, act3, 0.55 if not act3 else 0.9)
        bar(t0 + BAR, c2, act3, 0.6 if not act3 else 1.0, gap_end=(extra <= 0.12), last_bar=True)
        if extra > 0.12:
            k.zap(t0 + 2 * BAR, 4000.0, 300.0, 0.15, 0.08, pan=0.6)
            k.zap(t0 + 2 * BAR + S16, 5000.0, 500.0, 0.1, 0.09, pan=-0.6)
        gate_pad(t0, t0 + BAR, c1, amp=0.05 if not act3 else 0.065, cf=2600.0 if not act3 else 5200.0)
        gate_pad(t0 + BAR, t1, c2, amp=0.05 if not act3 else 0.065, cf=2800.0 if not act3 else 5600.0)
        k.sweep(t0 + BAR * 0.5, BAR, amp=0.08, cf0=500.0, cf1=6000.0, pan0=(-0.9 if si % 2 else 0.9), pan1=(0.9 if si % 2 else -0.9))
        nxt = rots[{0: "A" if not act3 else "F", 1: "A" if not act3 else "C", 2: "E" if not act3 else "D"}[si]]
        k.swell(t1 - 0.006, 0.45, nxt, amp=0.08, nz=0.55)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, prog1)
    # Bastion: breakdown — no kick, slow gated pad, bass breathing, sweeps
    k.rack(T_BASTION, jpT60=4.5, wetMix=0.9, clPit=-12.0, clMix=0.7)
    k.rack(T_BASTION + 2.2, clPit=0.0)
    k.halo(T_BASTION, 3.2, V["E"], amp=0.022, atk=0.8, rel=0.5, bright=0.2, wetSend=1.2)
    t = T_BASTION + 0.75
    n = 0
    while t < T_WARDEN_KILL - 0.05:
        u = (t - T_BASTION) / (T_WARDEN_KILL - T_BASTION)
        k.s_new(t, "clAnaBass", out=4, sub=20, wet=10, freq=mf(40), dur=S16 * 1.6, amp=0.03 + 0.06 * u, cf=220.0 + 900.0 * u,
                cfEnd=150.0, decay=0.12, res=0.35, drive=2.0, subAmp=0.4, hp=110.0, wetSend=0.2)
        n += 1
        t += 2 * S16
    k.sweep(T_BASTION + 0.5, 2.5, amp=0.05, cf0=800.0, cf1=3000.0, pan0=-0.9, pan1=0.9)
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=7.0, rate=0.85)
    k.shatter()
    t = T_WARDEN_KILL + S16
    while t < T_DROP2 - 0.04:
        k.s_new(t, "clKickSyn", out=30, amp=0.3, f0=420.0, f1=50.0, sweep=0.035, dec=0.07, click=0.6, drive=2.2)
        t += S16
    k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0, clMix=0.6)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, prog3)
    k.rack(T_PETAL_SNAP, clPit=7.0, clMix=0.7)
    k.rack(T_CUT6 - 0.02, clPit=12.0, clMix=0.6)
    k.rack(T_CUT7 - 0.02, clPit=0.0, clMix=0.6)
    # Ritual: bass climbs D-G-C-E on the nodes
    k.impact(T_CUT7, 1.15, taiko=False)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=3.8)
    t = T_CUT7
    while t < T_NODES[0] - 0.05:
        kick(t)
        t += BEAT
    roll(T_CUT7, "D", 0.7)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    for idx, tn in enumerate(T_NODES):
        nxt_t = T_NODES[idx + 1] if idx < 3 else T_VICTORY
        span = nxt_t - tn
        kick(tn)
        m = [38, 43, 48, 40][idx]
        n_s = max(2, int(span / (S16 * 0.75)))
        for j in range(n_s):
            k.s_new(tn + j * (span / n_s), "clAnaBass", out=4, sub=20, wet=10, freq=mf(m + (12 if j % 2 else 0)), dur=(span / n_s) * 0.8,
                    amp=0.22, cf=900.0 + 300.0 * idx, cfEnd=200.0, decay=0.05, res=0.3, drive=2.4, subAmp=0.6, hp=120.0)
        k.zap(tn, 6000.0 + 800.0 * idx, 200.0, 0.18, 0.1, pan=(-0.6 + 0.4 * idx))
        k.sigil(tn, [62, 67, 72, 76][idx], amp=0.16, dur=1.6, pan=(0.5 - 0.33 * idx))
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.18, nz=1.0, cf0=500.0, cf1=12000.0)
    k.sweep(T_RUSH, T_VICTORY - T_RUSH, amp=0.1, cf0=1000.0, cf1=12000.0, rq=0.2, pan0=-0.9, pan1=0.9)
    k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15, clPit=0.0)
    k.impact(T_VICTORY, 1.25, taiko=False)
    kick(T_VICTORY, 1.1)
    k.sub(T_VICTORY, 0.35, 33, amp=0.38, rel=1.6)
    k.halo(T_VICTORY, 0.4, V["A2"], amp=0.07, atk=0.01, rel=2.6, bright=0.5, wetSend=1.2)
    for j in range(5):
        k.zap(T_VICTORY + j * 0.06, 8000.0 - 1000.0 * j, 80.0, 0.4, 0.06, pan=PAN5[j], wet=1.0)
    outro_fade(k)


WORLDS = {
    "cl3": ("CL3 — HELLGRID (darksynth: analog bass motor × Jupiter brass × gated snare)", world_hellgrid,
            {"jpT60": 2.8, "width": 1.55, "duckDepth": 0.6, "clMix": 0.35, "clDens": 0.45, "musicGain": 2.2, "bassGain": 0.72}),
    "cl4": ("CL4 — TAIKO JUKE (ritual footwork: 808 3-3-3-3-4 × taiko oroshi × triplet hats)", world_juke,
            {"jpT60": 3.2, "width": 1.35, "duckDepth": 0.4, "clMix": 0.4, "clDens": 0.5, "musicGain": 3.0, "bassGain": 0.75}),
    "cl5": ("CL5 — BRAAM (hybrid cinematic: braams × spiccato ostinato × taiko ensemble)", world_braam,
            {"jpT60": 4.2, "width": 1.3, "duckDepth": 0.35, "clMix": 0.45, "clDens": 0.5, "musicGain": 2.6, "bassGain": 0.72}),
    "cl6": ("CL6 — RUMBLE RITE (hard techno: 4x4 in-key rumble × quartal dub stabs × 3-over-4 metal)", world_rumble,
            {"jpT60": 3.0, "width": 1.35, "duckDepth": 0.5, "roomGain": 0.9, "ghFb": 0.55, "clMix": 0.3, "musicGain": 2.8,
             "bassGain": 0.8}),
    "cl7": ("CL7 — FRACTAL (dark psytrance: rolling KBBB bass × gated pentagram pads × laser zaps)", world_fractal,
            {"jpT60": 3.0, "width": 1.6, "duckDepth": 0.45, "clMix": 0.6, "clDens": 0.6, "musicGain": 2.6, "bassGain": 0.8}),
}


def render(vid):
    title, fn, rk = WORLDS[vid]
    k = Kit({"id": vid, "title": title, "rack": rk})
    fn(k)
    scd = os.path.join(base.WORK_DIR, f"{vid}.scd")
    osc = os.path.join(base.WORK_DIR, f"{vid}.osc")
    raw = os.path.join(base.WORK_DIR, f"{vid}_raw.wav")
    wav = os.path.join(base.OUT_DIR, f"candidate_{vid}.wav")
    mp3 = os.path.join(base.OUT_DIR, f"candidate_{vid}.mp3")
    for p in (osc, raw):
        if os.path.exists(p):
            os.remove(p)
    with open(scd, "w", encoding="utf-8") as f:
        f.write(k.emit(osc))
    env = dict(os.environ)
    if not base.IS_WIN:
        env.setdefault("QT_QPA_PLATFORM", "offscreen")
        env.setdefault("QTWEBENGINE_DISABLE_SANDBOX", "1")
    r1 = subprocess.run([base.SCLANG, "-l", base.SCLANG_CONF, scd], stdin=subprocess.DEVNULL, capture_output=True, text=True,
                        timeout=90, env=env)
    if not os.path.exists(osc):
        return vid, False, f"sclang rc={r1.returncode}\n{r1.stdout[-2000:]}\n{r1.stderr[-800:]}"
    r2 = subprocess.run([base.SCSYNTH, "-N", osc, "_", raw, str(base.SR), "WAV", "float", "-o", "2", "-m", "262144", "-w", "1024",
                         "-U", base.UGEN_PATHS], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=300)
    sz = os.path.getsize(raw) if os.path.exists(raw) else 0
    if sz < 10_000_000:
        return vid, False, f"scsynth rc={r2.returncode} raw={sz}\n{r2.stdout[-800:]}\n{r2.stderr[-800:]}"
    warn = [ln for ln in r2.stdout.splitlines() if "FAILURE" in ln or "mismatch" in ln or "not found" in ln]
    base.master(raw, wav, mp3)
    return vid, True, f"{title} -> {mp3} (bufs={len(k.bufs)}, events={len(k.events)}){' WARN ' + str(warn[:3]) if warn else ''}"


def main():
    vids = sys.argv[1:] or list(WORLDS.keys())
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
