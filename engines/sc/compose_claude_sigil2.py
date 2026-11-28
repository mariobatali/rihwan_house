#!/usr/bin/env python3
"""
Rihwan House — Claude line, SIGIL II: five new cue-locked breakbeat scores for the Superdemon 5.0
kinetic trailer (cl34..cl38), in the lineage of cl1/cl2 (the two muxed SIGIL takes), each pushed in
a different direction so none of them is a re-skin of cl2:

  cl34  SIGIL // REESE       neurofunk: tight synthetic two-step, talking Reese bass in A Phrygian,
                             cold low quartal pads, RawCln ghost texture
  cl35  SIGIL // HALFTIME    cinematic halftime (gated snare on 3, 808 glides, low brass, braams) that
                             flips into double-time Amen jungle after the Bastion
  cl36  SIGIL // DARKSIDE    '93 darkside: pitched-up Amen edits, hoover lines, minor stabs, angel pad,
                             tritone (Eb) colour, 808 booms
  cl37  SIGIL // JUNGLE TECHNO  4x4 hard kick + in-key rumble under plead/Amen edits, the pentagram halo
                             breathing in fives, dub stabs into the dotted-eighth Greyhole
  cl38  SIGIL // CATHEDRAL   formant choir singing the harmony (vowels open on every flash), Plead +
                             BllStmp breaks, rolling sub, the ritual nodes stack the star one voice at a time

Rules kept from the user's feedback: no high-pitched interjections — no bells, chimes, ticks, zaps or
FM chatter; the "sigil" moments are a low gong / growl / braam / choir bloom instead of MiRings bells.

Same cue lock as cl1/cl2: 160 BPM so every 3.0 s cut is two bars and every nuke flash is a downbeat
(3.2 s cuts get a two-sixteenth pickup), Bastion lull ~11-13 dB down, ritual nodes on 28.367/28.733/
29.050/29.417, victory 29.817, exact digital silence from 33.9 s for the Sanctus chime.

Usage:  python engines/sc/compose_claude_sigil2.py            # renders cl34..cl38
        python engines/sc/compose_claude_sigil2.py cl36
"""
import os
import sys
import random
import subprocess
import concurrent.futures

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose_claude_sigil as base  # noqa: E402
from compose_claude_sigil import (mf, V, PAN5, BEAT, S16, BAR,  # noqa: E402
                                  T_TITLE_FULL, T_BURN, T_SIGIL, T_PORTAL, T_DROP1, T_BASTION,
                                  T_WARDEN_KILL, T_DROP2, T_CUT7, T_RITUAL_DARK, T_NODES, T_RUSH, T_VICTORY)
import compose_claude_worlds as worlds  # noqa: E402
from compose_claude_worlds import Kit, ACT1, ACT3, outro_fade, BREAK_SLICES  # noqa: E402
from compose_claude_club import CLUB_DEFS, tkick, kick_roll  # noqa: E402
from compose_claude_groove import GROOVE_DEFS, filt, build_roll  # noqa: E402  (also registers groove samples)
from compose_claude_groove3 import soft_shatter  # noqa: E402

worlds.SAMPLES.update({"angel": "samples/pad/angelpads.wav", "worldBD": "samples/world/bd.wav"})
for _i in range(8):
    worlds.SAMPLES[f"acut{_i}"] = f"samples/amencutup/00{_i}_AMENCUT_00{_i + 1}.wav"
ANGEL_HZ = 296.0


# ================================================================== new SynthDefs (cl* namespace)
SIGIL2_DEFS = r'''
SynthDef(\clReese, { |out=4, sub=20, wet=10, freq=55, f1=0, glide=0.08, gt=0.0, dur=1, atk=0.008, rel=0.12, amp=0.2,
    cf=500, cf2=0, ct=0.3, res=0.2, lfoRate=0, lfoDepth=0, drive=2.4, det=0.16, subAmp=0.0, wetSend=0.04, hp=80, wid=0.35|
    var env, tgt, fr, ctgt, cfe, lfo, a, b, sig, s;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [1, 0, -3]), doneAction: 2);
    tgt = Select.kr(f1 > 0, [freq, f1]);
    fr = EnvGen.kr(Env([freq, freq, tgt], [gt.max(0.0001), glide.max(0.001)], [0, -3]));
    ctgt = Select.kr(cf2 > 0, [cf, cf2]);
    cfe = EnvGen.kr(Env([cf, ctgt], [ct.max(0.001)], \exp));
    lfo = SinOsc.kr(lfoRate, 1.5pi).range(1 - lfoDepth, 1 + lfoDepth);
    a = (Saw.ar(fr * (det.neg).midiratio) + Saw.ar(fr * (det * 0.31).midiratio) + (Pulse.ar(fr * 0.5, 0.5) * 0.4)) * 0.33;
    b = (Saw.ar(fr * det.midiratio) + Saw.ar(fr * (det * -0.37).midiratio) + (Pulse.ar(fr * 0.5 * 1.001, 0.5) * 0.4)) * 0.33;
    sig = MoogFF.ar([a, b], (cfe * lfo).clip(40, 9000), res * 4);
    sig = (sig * drive).tanh;
    sig = [sig[0] + (sig[1] * (1 - wid)), sig[1] + (sig[0] * (1 - wid))] * (1 / (2 - wid));
    sig = HPF.ar(sig, hp) * env * amp;
    s = SinOsc.ar(fr) * env * amp * subAmp;
    Out.ar(out, sig);
    Out.ar(sub, s ! 2);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clHoover, { |out=4, wet=10, freq=110, dur=1, atk=0.015, rel=0.35, amp=0.15, bend= -7, bendT=0.14, fall=0, fallT=0.3,
    cf=2400, pan=0, wetSend=0.5, det=0.25|
    var env, ben, fl, fr, pw, sig, ch;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [1, 0, -3]), doneAction: 2);
    ben = EnvGen.kr(Env([bend, 0], [bendT.max(0.001)], [-3])).midiratio;
    fl = EnvGen.kr(Env([0, 0, fall], [(dur - fallT).max(0.001), fallT.max(0.001)], [0, 3])).midiratio;
    fr = freq * ben * fl;
    pw = LFTri.kr([0.63, 0.81, 1.07], [0, 1, 2]).range(0.15, 0.85);
    sig = Mix(Pulse.ar(fr * [(det.neg).midiratio, 1, det.midiratio], pw)) * 0.28;
    sig = sig + (Mix(Saw.ar(fr * 0.5 * [0.994, 1.006])) * 0.2);
    sig = LPF.ar(sig, cf);
    ch = [DelayC.ar(sig, 0.03, SinOsc.kr(0.55).range(0.003, 0.011)), DelayC.ar(sig, 0.03, SinOsc.kr(0.71, 1).range(0.003, 0.012))];
    sig = ((ch + sig) * 0.6) * env * amp;
    sig = Balance2.ar(sig[0], sig[1], pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clChoir, { |out=4, wet=10, freq=220, dur=3, atk=0.6, rel=1.2, amp=0.1, pan=0, v0=0.2, v1=0.9, vt=1.0,
    wetSend=0.8, breath=0.05, lp=4200, vibD=0.0045|
    var env, vw, vibEnv, src, f1, f2, f3, a2, a3, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [1, 0, -3]), doneAction: 2);
    vw = EnvGen.kr(Env([v0, v1], [vt.max(0.01)], [0]));
    vibEnv = EnvGen.kr(Env([0, 0, 1], [0.25, 0.7]));
    src = Mix.fill(4, { |i|
        Saw.ar(freq * ((i - 1.5) * 0.07).midiratio * (1 + (SinOsc.kr(4.8 + (i * 0.37), i) * vibD * vibEnv) + LFNoise2.kr(1.2, 0.002)))
    }) * 0.25;
    src = src + PinkNoise.ar(breath);
    f1 = vw.linlin(0, 1, 320, 720);
    f2 = vw.linlin(0, 1, 640, 1180);
    f3 = vw.linlin(0, 1, 2300, 2650);
    a2 = vw.linlin(0, 1, 0.18, 0.55);
    a3 = vw.linlin(0, 1, 0.05, 0.16);
    sig = BBandPass.ar(src, f1, 0.35) + (BBandPass.ar(src, f2, 0.3) * a2) + (BBandPass.ar(src, f3, 0.25) * a3);
    sig = LPF.ar(sig, lp) * 2.2;
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig * 0.6);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clGong, { |out=4, wet=10, freq=55, amp=0.3, dec=4, pan=0, wetSend=0.6, lp=1600|
    var exc, sig, env;
    exc = (PinkNoise.ar(1) * EnvGen.ar(Env.perc(0.001, 0.04))) + (Impulse.ar(0) * 0.3);
    sig = Mix([
        Ringz.ar(exc, freq, dec) * 1.0,
        Ringz.ar(exc, freq * 1.48, dec * 0.8) * 0.55,
        Ringz.ar(exc, freq * 2.11, dec * 0.6) * 0.38,
        Ringz.ar(exc, freq * 2.63, dec * 0.45) * 0.25,
        Ringz.ar(exc, freq * 3.36, dec * 0.3) * 0.15
    ]);
    sig = LPF.ar(Sanitize.ar(sig), lp) * 0.04;
    sig = (sig * 1.4).tanh;
    env = EnvGen.kr(Env.linen(0, dec, 0.1), doneAction: 2);
    sig = Pan2.ar(sig * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;
'''


# ================================================================== shared voices
def reese(k, t, dur, midi, amp=0.6, cf=400.0, cf2=0.0, ct=0.3, res=0.22, lfo=0.0, lfoD=0.0, glide_to=None, gt=0.0,
          glide=0.08, drive=2.4, sub=0.5, det=0.16, wet=0.04, atk=0.008, rel=0.1, wid=0.6):
    k.s_new(t, "clReese", out=4, sub=20, wet=10, freq=mf(midi), f1=(mf(glide_to) if glide_to is not None else 0.0),
            glide=float(glide), gt=float(gt), dur=float(dur), atk=float(atk), rel=float(rel), amp=float(amp), cf=float(cf),
            cf2=float(cf2), ct=float(max(0.01, ct)), res=float(res), lfoRate=float(lfo), lfoDepth=float(lfoD),
            drive=float(drive), det=float(det), subAmp=float(sub), wetSend=float(wet), wid=float(wid))


def hoover(k, t, dur, midi, amp=0.38, bend=-7.0, bendT=0.14, fall=0.0, fallT=0.3, cf=2400.0, pan=0.0, wet=0.45, atk=0.015,
           rel=0.3):
    k.s_new(t, "clHoover", out=4, wet=10, freq=mf(midi), dur=float(dur), atk=float(atk), rel=float(rel), amp=float(amp),
            bend=float(bend), bendT=float(bendT), fall=float(fall), fallT=float(fallT), cf=float(cf), pan=float(pan),
            wetSend=float(wet))


def choir(k, t, dur, notes, amp=0.2, atk=0.3, rel=0.8, v0=0.3, v1=0.85, vt=0.5, lp=4200.0, wet=0.8, breath=0.05):
    for i, m in enumerate(notes):
        lvl = amp * 2.2 * (1.1 if m < 50 else (1.0 if m < 66 else 0.8))   # 2.2: formant filtering costs ~7 dB vs clHalo
        k.s_new(t + i * 0.006, "clChoir", out=4, wet=10, freq=mf(m), dur=float(dur), atk=float(atk), rel=float(rel),
                amp=float(lvl), pan=PAN5[i % 5] * 0.85, v0=float(v0), v1=float(v1), vt=float(vt), lp=float(lp),
                wetSend=float(wet), breath=float(breath))


def gong(k, t, midi, amp=0.3, dec=3.5, wet=0.6, pan=0.0, lp=1600.0):
    k.s_new(t, "clGong", out=4, wet=10, freq=mf(midi), amp=float(amp), dec=float(dec), pan=float(pan), wetSend=float(wet),
            lp=float(lp))


def angel(k, t, midi, dur, amp=0.18, atk=0.4, rel=1.0, hp=180.0, lp=4500.0, wet=0.9, pan=0.0):
    bb = k.b("angel")
    rate = mf(midi) / ANGEL_HZ
    maxd = bb["dur"] / rate - 0.08
    d = min(dur, maxd)
    k.s_new(t, "clBellPad", out=4, wet=10, buf=bb["num"], rate=float(rate), dur=float(d), atk=float(atk),
            rel=float(min(rel, max(0.05, maxd - d + rel * 0.3))), amp=float(amp), hp=float(hp), lp=float(lp),
            wetSend=float(wet), pan=float(pan))


def b808(k, t, midi, dec, amp=0.5, glide_to=None, glide=0.0, click=0.2):
    k.s_new(t, "cl808", out=20, top=30, freq=mf(midi), freq2=(mf(glide_to) if glide_to is not None else 0.0),
            glide=float(glide), amp=float(amp), dec=float(dec), drive=1.5, click=float(click), topAmp=0.35)


def braam(k, t, midi, dur=1.2, amp=0.18, cf1=1600.0, rel=1.2):
    k.s_new(t, "clBraam", out=4, wet=10, freq=mf(midi), dur=float(dur), atk=0.05, rel=float(rel), amp=float(amp),
            cf0=150.0, cf1=float(cf1), drive=4.0, wetSend=0.7, pan=0.0)


def body(k, t, dur, midi, amp=0.06, cf=360.0):
    k.s_new(t, "clBody", out=20, freq=mf(midi), dur=float(dur), atk=0.008, rel=0.12, amp=float(amp), cf=float(cf))


def low_boom(k, t, amp=0.22, f0=74.0, f1=31.0, dur=0.95):
    k.s_new(t, "clImpact", out=30, wet=10, amp=float(amp), f0=float(f0), f1=float(f1), boomDur=float(dur), noiseAmp=0.0,
            wetSend=0.2, sweep=0.5)


def drone(k, t, midi, dur, amp=0.14, atk=0.8, rel=0.12, wet=0.4):
    k.s_new(t, "clDrone", out=20, wet=10, freq=mf(midi), dur=float(dur), atk=float(atk), rel=float(rel), amp=float(amp),
            wetSend=float(wet))


# ================================================================== shared drum engine (16-step bars, cut-locked)
def brk_bar(k, t0, P, kind="a", act3=False, gap_end=False, ratchet=False):
    bkey = P["brk"]
    nsl = BREAK_SLICES[bkey]
    nb = max(1, nsl // 16)
    bar_no = int(round((t0 - T_DROP1) / BAR))
    off = 16 * (bar_no % nb)
    smap = [off + st for st in range(16)]
    if kind == "b":
        smap[13], smap[14], smap[15] = (off + 12, off + 12, off + 4) if P.get("jungle", True) else (off + 12, off + 4, off + 15)
    rng = random.Random(int(t0 * 1000) + P.get("seed", 0) + (7 if act3 else 3))
    pool = [i for i in range(nsl) if (i % 16) not in (4, 12)]
    prob = P["prob3"] if act3 else P["prob1"]
    for st in range(16):
        if st in (0, 4, 12) or (kind == "b" and st >= 13):
            continue
        if rng.random() < prob:
            smap[st] = rng.choice(pool)
    rate = P.get("rate", 1.0)
    a0 = P["amp"]
    snare_steps = P.get("snare_steps", (4, 12))
    for st in range(16):
        t = t0 + st * S16
        if ratchet and st >= 12:
            if st == 12:
                P["snare"](k, t, 1.0, act3)
            n32 = 2 if st < 14 else 4
            for r in range(n32):
                q = (st - 12) * 2 + r
                k.chop(t + r * (S16 / n32), bkey, off + 12, S16 / n32 * 1.05, a0 * (0.5 + 0.05 * q),
                       rate=rate * 2 ** ((q * 0.7) / 12.0), pan=(-0.3 if r % 2 else 0.3), room=0.22, hp=P.get("hp", 60.0))
            continue
        if st in snare_steps:
            P["snare"](k, t, 1.0, act3)
            continue
        lvl = a0 * (1.0 if st % 4 == 0 else (0.82 if st % 2 == 0 else 0.70)) * (1.0 if act3 else P.get("a1", 0.88))
        dlen = S16 * (0.45 if (gap_end and st == 15) else 1.02)
        k.chop(t, bkey, smap[st], dlen, lvl * 0.92, rate=rate, pan=(-0.18 if st % 2 else 0.18), room=0.06,
               hp=P.get("hp", 60.0), lp=P.get("lp", 15000.0))
        if act3 and P.get("ghost"):
            gk = P["ghost"]
            k.chop(t, gk, st % BREAK_SLICES[gk], S16, a0 * P.get("ghostAmp", 0.3), pan=(0.42 if st % 2 else -0.42),
                   room=0.04, hp=220.0, lp=11000.0)
    kicks = P.get("kicks_b3", [0, 7, 10]) if (kind == "b" and act3) else P.get("kicks", [0, 10])
    for kk in kicks:
        P["kick"](k, t0 + kk * S16, (1.0 if kk == 0 else 0.82) * (1.0 if act3 else 0.92))
    if P.get("hats"):
        P["hats"](k, t0, act3, gap_end)


def seg_drums(k, t0, t1, P, act3=False, ratchet=False):
    extra = (t1 - t0) - 2 * BAR
    brk_bar(k, t0, P, "a", act3)
    brk_bar(k, t0 + BAR, P, "b", act3, gap_end=(extra <= 0.12), ratchet=ratchet)
    if extra > 0.12:
        for j in range(2):
            tt = t0 + 2 * BAR + j * S16
            k.chop(tt, P["brk"], P.get("pickup_idx", 12), S16 * 0.8, P["amp"] * (0.78 + 0.18 * j),
                   rate=P.get("rate", 1.0) * (1.0 + 0.07 * (j + 1)), pan=(-0.25 if j == 0 else 0.25), room=0.30)
            k.key(tt, 0.25, 0.08)


def hats_feel16(k, t0, act3, gap_end, amp=1.0, key="feelHH"):
    if act3:
        for st in range(15 if gap_end else 16):
            k.one(t0 + st * S16 + (0.006 if st % 2 else 0.0), key, (0.24 if st % 2 == 0 else 0.13) * amp, hp=5000.0,
                  lp=16000.0, pan=(0.35 if st % 2 else -0.15), dur=0.05)
    else:
        for st in (2, 6, 10, 14):
            k.one(t0 + st * S16, "jazzHH", 0.30 * amp, rate=1.05, hp=4200.0, lp=15000.0, pan=0.25, dur=0.06)


def snare_fill(k, t_end, n, bkey, idx=12, amp0=0.2, amp1=0.8, rate1=1.12, hp=120.0):
    for j in range(n):
        u = j / max(1, n - 1)
        tt = t_end - (n - j) * S16
        k.chop(tt, bkey, idx, S16 * 0.9, amp0 + (amp1 - amp0) * u, rate=1.0 + (rate1 - 1.0) * u, pan=(-0.25 if j % 2 else 0.25),
               room=0.25, hp=hp)
        k.key(tt, 0.2 + 0.2 * u, 0.08)


# ================================================================== shared sections
def bastion_core(k, jp=4.6, drone_amp=0.11):
    k.rack(T_BASTION, clFreeze=0.0, clDens=0.42, jpT60=jp, wetMix=0.85)
    k.one(T_BASTION, "taiko", 0.42, rate=0.84, hp=30.0, lp=2200.0, room=0.1, wet=0.65)
    low_boom(k, T_BASTION, amp=0.22, f0=70.0, f1=30.0, dur=0.9)
    drone(k, T_BASTION, 28, 3.25, amp=drone_amp, atk=0.6, rel=0.1, wet=0.45)
    k.rack(T_BASTION + 0.9, clFreeze=1.0)
    k.rack(15.70, clFreeze=0.0)


def bastion_exit(k, swell_notes, rk_drop, sub_amp=0.28):
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=8.0, rate=0.85)
    soft_shatter(k)
    k.sub(T_WARDEN_KILL, T_DROP2 - T_WARDEN_KILL - 0.02, 28, amp=sub_amp, rel=0.02)
    k.swell(T_DROP2 - 0.006, 0.36, swell_notes, amp=0.15, nz=0.8, cf0=600.0, cf1=9000.0)
    k.rack(T_DROP2 - 0.01, **rk_drop)


def ritual_core(k, P, halftime=True):
    k.impact(T_CUT7, 1.15)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.8)
    if halftime:
        P["kick"](k, T_CUT7, 1.0)
        P["snare"](k, T_CUT7 + 2 * BEAT, 1.0, True)
        P["kick"](k, T_CUT7 + 2.5 * BEAT, 0.7)
    k.one(T_CUT7 + 3 * BEAT, "taiko", 0.38, rate=1.12, hp=40.0, lp=3500.0, room=0.2, wet=0.35, pan=-0.2)
    for st in range(16):
        tt = T_CUT7 + st * S16
        if tt >= T_NODES[0] - 0.03:
            break
        if st not in (0, 8):
            k.chop(tt, P["brk"], st, S16, P["amp"] * (0.30 + 0.03 * st), rate=P.get("rate", 1.0), pan=0.15 * ((-1) ** st),
                   room=0.10, hp=180.0)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)


def nodes_core(k, P, per_node, swell_notes, sidx=12):
    for idx, tn in enumerate(T_NODES):
        nxt = T_NODES[idx + 1] if idx < 3 else T_VICTORY
        span = nxt - tn
        k.one(tn, "taiko", 0.50 + 0.06 * idx, rate=1.0 + 0.06 * idx, hp=35.0, lp=4500.0, room=0.12, wet=0.35)
        k.key(tn, 0.7, 0.16)
        n_roll = [2, 3, 4, 8][idx]
        for rj in range(n_roll):
            tr = tn + 0.03 + rj * ((span - 0.06) / n_roll)
            k.chop(tr, P["brk"], sidx, max(0.03, (span - 0.06) / n_roll), P["amp"] * (0.58 + 0.06 * idx + 0.02 * rj),
                   rate=P.get("rate", 1.0) * 2 ** ((idx * 1.5 + rj * 0.45) / 12.0), pan=(-0.3 if rj % 2 else 0.3), room=0.25)
        per_node(idx, tn, span)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.18, swell_notes, amp=0.18, nz=1.0, cf0=500.0, cf1=10000.0)
    k.breath_in(T_VICTORY - 0.012, 0.42, amp=9.0, rate=1.05)


def victory_core(k, big=1.25):
    k.rack(T_VICTORY, clFreeze=0.0, jpT60=4.4, wetMix=1.2, clDens=0.5)
    k.impact(T_VICTORY, big)
    outro_fade(k, 0.85)


def bars_of(t0, t1):
    """[(tb, tend)] for the two bars of a cut; bar 2 runs to the cut (covers the 3.2 s pickup gap)."""
    return [(t0, t0 + BAR), (t0 + BAR, t1)]


# ================================================================== cl34  SIGIL // REESE  (neurofunk)
PAD34 = {"A": [45, 52, 55, 60], "F": [41, 48, 52, 57], "G": [43, 50, 55, 58], "Bb": [46, 53, 57, 62],
         "E": [40, 47, 53, 57], "C": [48, 55, 59, 64], "D": [50, 57, 60, 65]}
RT34 = {"A": 33, "F": 29, "G": 31, "Bb": 34, "E": 28, "C": 36, "D": 38}


def N(s, n, o=0, cf=400.0, cf2=0.0, g=None, lfo=0.0, ld=0.0, res=0.22):
    return dict(s=s, n=n, o=o, cf=cf, cf2=cf2, g=g, lfo=lfo, ld=ld, res=res)


RIFF34 = {
    "a1": [N(0, 6, 0, 280, 1200), N(6, 4, 0, 1400, 320), N(10, 2, 0, 500), N(12, 4, 0, 420, 1800, g=1)],
    "b1": [N(0, 3, 0, 1600, 300), N(3, 3, 12, 900, 300), N(6, 4, 0, 300, 1500), N(10, 6, 0, 700, 0, lfo=5.333, ld=0.55)],
    "a3": [N(0, 4, 0, 350, 0, lfo=10.667, ld=0.6), N(4, 2, 12, 2000, 400), N(6, 4, 0, 300, 1700), N(10, 2, 0, 1200, 300),
           N(12, 4, 0, 500, 2200, g=-2)],
    "b3": [N(0, 3, 0, 2000, 300), N(3, 3, 12, 1200, 300), N(6, 2, 0, 400), N(8, 2, 7, 1500, 400),
           N(10, 6, 0, 600, 0, lfo=10.667, ld=0.65)],
}


def reese_riff(k, tb, tend, root, riff, amp, drive=2.4):
    for i, n in enumerate(riff):
        t = tb + n["s"] * S16
        if t >= tend - 0.03:
            break
        last = i == len(riff) - 1
        d = (tend - t) if last else n["n"] * S16
        d = min(d, tend - t) - 0.012
        m = root + n["o"]
        reese(k, t, d, m, amp=amp, cf=n["cf"] * 1.3, cf2=n["cf2"] * 1.3, ct=d * 0.8, res=n["res"], lfo=n["lfo"], lfoD=n["ld"],
              glide_to=(m + n["g"]) if n["g"] is not None else None, gt=d * 0.55, glide=d * 0.4, drive=drive,
              sub=(0.5 if n["o"] == 0 else 0.22))


def k34(k, t, amp):
    k.s_new(t, "clKickSyn", out=30, amp=0.5 * amp, f0=260.0, f1=50.0, sweep=0.04, dec=0.26, click=0.55, drive=2.2)
    k.one(t, "k909", 0.22 * amp, hp=38.0, lp=3000.0, dur=0.3)
    k.key(t, 0.8, 0.2)


def s34(k, t, amp, act3):
    k.one(t, "feelSD180", 0.62 * amp, hp=150.0, lp=12000.0, room=0.14, pan=-0.05)
    k.chop(t, "rawcln", 12, S16 * 1.7, 1.05 * amp, room=0.14, hp=140.0)
    k.one(t + 0.003, "clap", (0.40 if act3 else 0.24) * amp, hp=420.0, lp=11000.0, room=0.22, pan=0.1)
    k.key(t, 0.32, 0.1)


def h34(k, t0, act3, gap_end):
    if act3:
        for st in range(15 if gap_end else 16):
            acc = 0.36 if st % 4 == 2 else (0.21 if st % 2 == 0 else 0.14)
            k.one(t0 + st * S16 + (0.005 if st % 2 else 0.0), "feelHH2", acc, hp=6500.0, lp=16000.0,
                  pan=(0.3 if st % 2 else -0.2), dur=0.05)
    else:
        for st in (2, 6, 10, 14):
            k.one(t0 + st * S16, "feelHH2", 0.32, hp=6000.0, lp=15000.0, pan=0.3, dur=0.06)


P34 = dict(brk="rawcln", ghost="sdstck", amp=0.62, prob1=0.10, prob3=0.22, kick=k34, snare=s34, hats=h34,
           kicks=[0, 10], kicks_b3=[0, 7, 10], hp=260.0, a1=0.85, ghostAmp=0.16, seed=34)


def track_reese(k):
    P = P34
    # ---- intro: the growl wakes, the sigil is a deep gong + rising growl, blackout = menace
    reese(k, T_TITLE_FULL, 2.2, 33, amp=0.12, cf=90.0, cf2=700.0, ct=2.0, res=0.3, sub=0.3, atk=0.6, rel=0.3)
    k.halo(T_BURN, 1.75, PAD34["A"], amp=0.045, atk=0.85, rel=0.75, bright=0.2, wetSend=1.1)
    gong(k, T_SIGIL, 33, amp=0.04, dec=3.2, wet=0.8)
    reese(k, T_SIGIL, 0.62, 40, amp=0.10, cf=300.0, cf2=2200.0, ct=0.5, glide_to=45, gt=0.05, glide=0.5, sub=0.2)
    low_boom(k, T_PORTAL)
    k.key(T_PORTAL, 0.35, 0.6)
    drone(k, 2.55, 28, 1.75, amp=0.16, atk=0.9)
    reese(k, 2.55, 1.85, 28, amp=0.14, cf=80.0, cf2=520.0, ct=1.85, res=0.3, sub=0.15, atk=0.9, rel=0.05)
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)
    snare_fill(k, T_DROP1, 8, "rawcln", amp0=0.1, amp1=0.6, rate1=1.1, hp=150.0)

    # ---- Act I
    prog1 = [("A", "A"), ("F", "G"), ("Bb", "E")]
    nxt1 = ["F", "Bb", "A"]
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 1.0 if si == 0 else 0.82)
        seg_drums(k, t0, t1, P, act3=False)
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            r = prog1[si][bi]
            reese_riff(k, tb, te, RT34[r], RIFF34["a1" if bi == 0 else "b1"], amp=0.52)
            k.halo(tb, (te - tb) - 0.08, PAD34[r], amp=0.055, atk=0.12, rel=0.45, bright=0.30, wetSend=1.0)
        k.swell(t1 - 0.006, 0.55, PAD34[nxt1[si]], amp=0.09, nz=0.45)

    # ---- Bastion: growl out, sub + frozen cold pad, heartbeat, Reese riser into the kill
    bastion_core(k)
    k.halo(T_BASTION + 0.02, 3.2, PAD34["E"], amp=0.022, atk=0.9, rel=0.6, bright=0.14, wetSend=1.15)
    for j in range(9):
        tk = T_BASTION + 0.75 + j * BEAT
        if tk > T_WARDEN_KILL - 0.1:
            break
        k.s_new(tk, "clKickSyn", out=30, amp=0.07 + 0.018 * j, f0=120.0, f1=44.0, sweep=0.05, dec=0.38, click=0.0, drive=1.4)
    reese(k, 15.85, T_WARDEN_KILL - 15.85 - 0.01, 28, amp=0.13, cf=150.0, cf2=2600.0, ct=1.3, lfo=10.667, lfoD=0.25,
          sub=0.25, atk=0.25, rel=0.02)
    bastion_exit(k, PAD34["A"], dict(jpT60=2.8, wetMix=1.0, clDens=0.55, width=1.45))
    snare_fill(k, T_DROP2, 4, "rawcln", amp0=0.3, amp1=0.9, rate1=1.12, hp=150.0)

    # ---- Act III
    prog3 = [("A", "C"), ("F", "G"), ("Bb", "E")]
    nxt3 = ["F", "Bb", "D"]
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 1.1 if si == 0 else 0.95)
        seg_drums(k, t0, t1, P, act3=True, ratchet=(si == 2))
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            r = prog3[si][bi]
            reese_riff(k, tb, te, RT34[r], RIFF34["a3" if bi == 0 else "b3"], amp=0.60, drive=2.8)
            k.halo(tb, (te - tb) - 0.08, PAD34[r], amp=0.066, atk=0.08, rel=0.45, bright=0.42, wetSend=1.0)
        k.swell(t1 - 0.006, 0.55, PAD34[nxt3[si]], amp=0.10, nz=0.5)

    # ---- ritual: halftime, the growl breathes slow on D
    ritual_core(k, P)
    reese(k, T_CUT7, T_NODES[0] - T_CUT7 - 0.02, 38, amp=0.55, cf=320.0, lfo=2.667, lfoD=0.5, sub=0.5, rel=0.03)
    k.halo(T_CUT7, 1.55, PAD34["D"], amp=0.05, atk=0.08, rel=0.4, bright=0.22)

    node_roots = [38, 31, 36, 40]

    def per_node(idx, tn, span):
        reese(k, tn, span - 0.02, node_roots[idx], amp=0.6, cf=1800.0 + 300 * idx, cf2=380.0, ct=span * 0.9, sub=0.5,
              rel=0.03, drive=2.6)

    nodes_core(k, P, per_node, PAD34["A"])

    # ---- victory
    victory_core(k)
    k34(k, T_VICTORY, 1.1)
    reese(k, T_VICTORY, 1.0, 33, amp=0.34, cf=2400.0, cf2=200.0, ct=1.6, sub=0.55, rel=1.3, drive=2.6)
    k.halo(T_VICTORY, 0.4, PAD34["A"], amp=0.07, atk=0.02, rel=2.6, bright=0.35, wetSend=1.2)
    gong(k, T_VICTORY, 33, amp=0.21, dec=3.4, wet=0.8)


# ================================================================== cl35  SIGIL // HALFTIME  (cinematic halftime -> jungle)
BR35 = {"Am": [45, 52, 57, 60, 64], "F": [41, 48, 53, 57, 60], "G": [43, 50, 55, 59, 62], "Dm": [38, 45, 50, 53, 57],
        "E": [40, 47, 52, 56, 59], "C": [36, 43, 48, 52, 55]}
RT35 = {"Am": 33, "F": 29, "G": 31, "Dm": 38, "E": 28, "C": 36}


def k35(k, t, amp):
    k.one(t, "k909", 0.42 * amp, hp=32.0, lp=6000.0, dur=0.32)
    k.s_new(t, "clKickSyn", out=30, amp=0.3 * amp, f0=200.0, f1=46.0, sweep=0.05, dec=0.34, click=0.3, drive=1.8)
    k.key(t, 0.8, 0.22)


def s35(k, t, amp, act3):
    k.chop(t, "amen", 12, S16 * 1.9, 1.1 * amp, room=0.2)
    k.one(t, "feelSD223", 0.30 * amp, hp=160.0, lp=10000.0, room=0.25)
    k.one(t + 0.004, "clap", 0.38 * amp, hp=300.0, lp=12000.0, room=0.4, wet=0.1)
    k.key(t, 0.3, 0.1)


def gate_snare35(k, t, amp=1.0):
    k.s_new(t, "clGateSnare", out=30, wet=10, buf=k.b("feelSD223")["num"], amp=0.55 * amp, rate=0.95, hold=0.22, rvAmp=0.75,
            pan=0.0, nzAmp=0.3)
    k.chop(t, "rawcln", 12, S16 * 1.8, 0.95 * amp, room=0.3, hp=140.0)
    k.one(t + 0.004, "clap", 0.44 * amp, hp=320.0, lp=12000.0, room=0.45, wet=0.12)
    k.key(t, 0.4, 0.14)


P35 = dict(brk="amen", ghost="rawcln", amp=1.15, prob1=0.26, prob3=0.36, kick=k35, snare=s35,
           hats=lambda k, t0, a3, g: hats_feel16(k, t0, a3, g), kicks=[0, 10], kicks_b3=[0, 7, 10], seed=35)


def ht_bar(k, t0, kind, root, gap_end=False, amp=1.0):
    kicks = [0, 11] if kind == "a" else ([0, 6] if gap_end else [0, 6, 14])
    for st in kicks:
        k35(k, t0 + st * S16, (1.0 if st == 0 else 0.75) * amp)
    gate_snare35(k, t0 + 8 * S16, amp)
    if kind == "b" and not gap_end:
        k.chop(t0 + 15 * S16, "rawcln", 12, S16 * 0.9, 0.32 * amp, room=0.2, hp=200.0)
    for st in range(15 if gap_end else 16):
        a = 0.30 if st % 2 == 0 else 0.15
        k.one(t0 + st * S16 + (0.006 if st % 2 else 0.0), "feelHH2", a * amp, hp=6500.0, lp=16000.0,
              pan=(0.3 if st % 2 else -0.2), dur=0.05)
        if kind == "b" and st in (12, 13) and not gap_end:
            k.one(t0 + st * S16 + S16 / 2, "feelHH2", 0.09 * amp, hp=7000.0, lp=16000.0, pan=0.35, dur=0.04)
    if kind == "a":
        k.one(t0 + 4 * S16, "taiko2", 0.22 * amp, rate=0.9, hp=40.0, lp=3000.0, room=0.15, wet=0.25, pan=-0.25)
    else:
        k.one(t0 + 12 * S16, "taiko2", 0.26 * amp, rate=1.0, hp=40.0, lp=3000.0, room=0.15, wet=0.25, pan=0.25)
    for st in range(16):   # rawcln ghost texture keeps the halftime upbeat
        if st in (0, 8) or (gap_end and st == 15):
            continue
        k.chop(t0 + st * S16, "rawcln", st, S16, (0.62 if st % 2 == 0 else 0.44) * amp, pan=(-0.35 if st % 2 else 0.35),
               room=0.05, hp=320.0, lp=12000.0)
    b808(k, t0, RT35[root], dec=(1.4 if kind == "a" else 0.9), amp=0.62)
    k.sub(t0, BAR - 0.03, RT35[root], amp=0.2, atk=0.05, rel=0.1)
    if kind == "b":
        b808(k, t0 + 10 * S16, RT35[root], dec=0.6, amp=0.5)


def spicc_pulse(k, tb, te, midi, amp=0.11, step=2, cf=1800.0):
    st = 0
    while tb + st * S16 < te - 0.04:
        k.s_new(tb + st * S16, "clSpicc", out=4, wet=10, freq=mf(midi), amp=float(amp * (1.0 if st % 4 == 0 else 0.8)),
                dec=0.12, pan=(-0.6 if (st // step) % 2 else 0.6), cf=float(cf), wetSend=0.3)
        st += step


def track_halftime(k):
    P = P35
    # ---- intro: low brass rises, sigil = braam + gong, blackout = string tremolo crescendo
    k.brass(T_TITLE_FULL, 2.0, [33 + 12, 52, 57], amp=0.035, atk=1.0, rel=0.5, cf0=200.0, cf1=900.0)
    braam(k, T_SIGIL, 33, dur=0.6, amp=0.03, cf1=1300.0, rel=1.0)
    gong(k, T_SIGIL, 33, amp=0.06, dec=3.0, wet=0.8)
    k.one(T_SIGIL, "taiko", 0.12, rate=0.9, hp=35.0, lp=4000.0, room=0.2, wet=0.4)
    low_boom(k, T_PORTAL)
    k.key(T_PORTAL, 0.35, 0.6)
    drone(k, 2.55, 28, 1.75, amp=0.15, atk=0.9)
    t = 2.6
    while t < T_DROP1 - 0.05:
        u = (t - 2.6) / (T_DROP1 - 2.6)
        k.s_new(t, "clSpicc", out=4, wet=10, freq=mf(40), amp=float(0.015 + 0.085 * u ** 1.5), dec=0.08,
                pan=(-0.25 if int(t / (S16 / 2)) % 2 else 0.25), cf=float(900 + 1400 * u), wetSend=0.4)
        t += S16 / 2
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)
    for j, a in enumerate([0.14, 0.2, 0.26, 0.34]):
        k.one(T_DROP1 - (4 - j) * (BEAT / 2), "taiko", a, rate=0.95 + 0.04 * j, hp=35.0, lp=4500.0, room=0.15, wet=0.3)

    # ---- Act I: halftime
    prog1 = [("Am", "Am"), ("F", "G"), ("Dm", "E")]
    nxt1 = ["F", "Dm", "Am"]
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 1.0 if si == 0 else 0.85)
        braam(k, t0, RT35[prog1[si][0]] if RT35[prog1[si][0]] < 36 else RT35[prog1[si][0]] - 12, dur=1.0, amp=0.15)
        extra = (t1 - t0) - 2 * BAR
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog1[si][bi]
            ht_bar(k, tb, "a" if bi == 0 else "b", c, gap_end=(bi == 1 and extra <= 0.12))
            k.brass(tb, (te - tb) - 0.06, BR35[c], amp=0.095, atk=0.2, rel=0.5, cf0=250.0, cf1=2400.0)
            spicc_pulse(k, tb, te, RT35[c] + 12 if RT35[c] < 36 else RT35[c], amp=0.12)
        if extra > 0.12:
            for j in range(2):
                k.chop(t0 + 2 * BAR + j * S16, "rawcln", 12, S16 * 0.8, 0.6 + 0.2 * j, rate=1.05 + 0.06 * j,
                       pan=(-0.25 if j == 0 else 0.25), room=0.3)
        k.swell(t1 - 0.006, 0.55, BR35[nxt1[si]], amp=0.09, nz=0.45)

    # ---- Bastion
    bastion_core(k)
    k.brass(T_BASTION + 0.05, 3.15, [40, 47, 52], amp=0.04, atk=1.0, rel=0.6, cf0=200.0, cf1=600.0)
    for j in range(9):
        tk = T_BASTION + 0.75 + j * BEAT
        if tk > T_WARDEN_KILL - 0.1:
            break
        k.one(tk, "taiko2", 0.10 + 0.03 * j, rate=0.8, hp=35.0, lp=2000.0, room=0.3, wet=0.2, pan=-0.1)
    build_roll(k, 16.0, T_WARDEN_KILL - 0.02, key="feelSD223", amp0=0.05, amp1=0.4, rate0=0.95, rate1=1.15)
    bastion_exit(k, BR35["Am"], dict(jpT60=3.6, wetMix=1.0, clDens=0.58, width=1.8))

    # ---- Act III: the floor doubles — Amen jungle under the brass
    prog3 = [("Am", "F"), ("C", "G"), ("Dm", "E")]
    nxt3 = ["C", "Dm", "Dm"]
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 1.1 if si == 0 else 0.95)
        braam(k, t0, RT35[prog3[si][0]] if RT35[prog3[si][0]] < 36 else RT35[prog3[si][0]] - 12, dur=1.1, amp=0.17,
              cf1=2000.0)
        seg_drums(k, t0, t1, P, act3=True, ratchet=(si == 2))
        prev = None
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog3[si][bi]
            k.brass(tb, (te - tb) - 0.06, BR35[c], amp=0.075, atk=0.12, rel=0.5, cf0=300.0, cf1=3000.0, drive=1.8)
            k.sub(tb, (te - tb) - 0.03, RT35[c], amp=0.38, glide_from=prev)
            body(k, tb, (te - tb) - 0.03, RT35[c] + 12, amp=0.06)
            spicc_pulse(k, tb, te, RT35[c] + 12 if RT35[c] < 36 else RT35[c], amp=0.07, step=1, cf=2200.0)
            prev = RT35[c]
        k.swell(t1 - 0.006, 0.55, BR35[nxt3[si]], amp=0.10, nz=0.5)

    # ---- ritual: halftime again, iv - VII - III - V brass cadence on the nodes
    ritual_core(k, dict(P, kick=k35, snare=lambda kk, t, a, x: gate_snare35(kk, t, a)))
    k.brass(T_CUT7, 1.55, BR35["Dm"], amp=0.055, atk=0.08, rel=0.4, cf0=250.0, cf1=1500.0)
    b808(k, T_CUT7, 38, dec=1.4, amp=0.5)
    node_ch = [("Dm", 38), ("G", 31), ("C", 36), ("E", 28)]

    def per_node(idx, tn, span):
        c, r = node_ch[idx]
        k.brass(tn, span - 0.03, BR35[c], amp=0.06 + 0.004 * idx, atk=0.03, rel=0.25, cf0=400.0, cf1=1800.0 + 500 * idx,
                drive=1.8)
        k.sub(tn, span - 0.02, r, amp=0.36, rel=0.03)

    nodes_core(k, dict(P, brk="rawcln", amp=0.9), per_node, BR35["Am"])

    # ---- victory
    victory_core(k)
    k35(k, T_VICTORY, 1.1)
    braam(k, T_VICTORY, 33, dur=0.7, amp=0.085, cf1=2000.0, rel=1.8)
    k.brass(T_VICTORY, 0.5, BR35["Am"], amp=0.04, atk=0.02, rel=2.4, cf0=500.0, cf1=2600.0, drive=1.8)
    k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)
    gong(k, T_VICTORY, 33, amp=0.196, dec=3.4, wet=0.8)


# ================================================================== cl36  SIGIL // DARKSIDE  ('93 darkside jungle)
RT36 = {"A": 33, "F": 29, "Eb": 27, "D": 38, "E": 28, "C": 36}
HV36 = {"A": 45, "F": 41, "Eb": 39, "D": 38, "E": 40, "C": 48}
ST36 = {"A": [57, 60, 64, 67], "F": [53, 57, 60, 64], "Eb": [51, 55, 58, 62], "D": [50, 53, 57, 60],
        "E": [52, 56, 59, 62], "C": [48, 52, 55, 59]}
AN36 = {"A": 57, "F": 53, "Eb": 51, "D": 50, "E": 52, "C": 48}
HRIFF = {
    "a1": [(0, 8, 0, -7.0, 0.0)],
    "b1": [(0, 6, 0, -5.0, 0.0), (6, 6, 3, -3.0, 0.0), (12, 4, 0, -2.0, -12.0)],
    "a3": [(0, 3, 0, -7.0, 0.0), (3, 3, 0, -2.0, 0.0), (6, 4, 3, -4.0, 0.0), (10, 6, 0, -3.0, 0.0)],
    "b3": [(0, 4, 0, -7.0, 0.0), (4, 2, 7, -2.0, 0.0), (6, 4, 3, -3.0, 0.0), (10, 2, 0, -2.0, 0.0), (12, 4, -2, -2.0, -12.0)],
}


def hoover_riff(k, tb, tend, root, riff, amp, cf):
    for i, (s, n, o, bend, fall) in enumerate(riff):
        t = tb + s * S16
        if t >= tend - 0.03:
            break
        last = i == len(riff) - 1
        d = min((tend - t) if last else n * S16, tend - t) - 0.01
        hoover(k, t, d, root + o, amp=amp, bend=bend, bendT=0.12, fall=fall, fallT=min(0.3, d * 0.8), cf=cf,
               pan=(-0.12 if i % 2 else 0.12), rel=0.12)


def k36(k, t, amp):
    k.one(t, "k909", 0.40 * amp, hp=30.0, lp=7000.0, dur=0.32)
    k.one(t, "acut0", 0.32 * amp, hp=40.0, lp=8000.0)
    k.key(t, 0.8, 0.2)


def s36(k, t, amp, act3):
    k.chop(t, "amen", 12, S16 * 1.9, 1.05 * amp, rate=1.07, room=0.22)
    k.one(t, "acut2", 0.42 * amp, rate=1.07, hp=150.0, room=0.2)
    if act3:
        k.one(t + 0.003, "worldSN", 0.22 * amp, hp=250.0, lp=11000.0, room=0.3)
    k.key(t, 0.3, 0.1)


def h36(k, t0, act3, gap_end):
    keys = ["acut3", "acut4", "acut5", "acut6"]
    if act3:
        for st in range(15 if gap_end else 16):
            k.one(t0 + st * S16 + (0.005 if st % 2 else 0.0), keys[st % 4], 0.26 if st % 2 == 0 else 0.15, rate=1.07,
                  hp=4500.0, lp=15000.0, pan=(0.3 if st % 2 else -0.2), dur=0.06)
    else:
        for st in (2, 6, 10, 14):
            k.one(t0 + st * S16, keys[(st // 4) % 4], 0.28, rate=1.07, hp=4000.0, lp=14000.0, pan=0.25, dur=0.07)


P36 = dict(brk="amen", ghost="rawcln", amp=1.2, prob1=0.32, prob3=0.5, rate=1.07, kick=k36, snare=s36, hats=h36,
           kicks=[0, 10], kicks_b3=[0, 7, 10], ghostAmp=0.22, seed=36)


def dark_stabs(k, tb, te, chord, kind, act3, amp=0.10):
    steps = (3, 6) if kind == "a" else ((2, 7, 11) if act3 else (2, 7))
    for st in steps:
        t = tb + st * S16
        if t < te - 0.05:
            k.stab(t, ST36[chord], amp=amp, dec=0.24, cf=1600.0, room=0.6, wet=0.35, pan=(-0.2 if st % 2 else 0.2))


def track_darkside(k):
    P = P36
    # ---- intro: angel pad, the sigil is a hoover dive + gong, blackout = reversed Amen
    angel(k, T_TITLE_FULL, 57, 2.2, amp=0.22, atk=0.8, rel=0.6)
    k.halo(T_BURN, 1.75, [45, 52, 57, 60], amp=0.035, atk=0.85, rel=0.75, bright=0.2, wetSend=1.1)
    hoover(k, T_SIGIL, 0.58, 45, amp=0.11, bend=-12.0, bendT=0.32, fall=-12.0, fallT=0.25, cf=2200.0)
    gong(k, T_SIGIL, 33, amp=0.06, dec=3.0, wet=0.8)
    low_boom(k, T_PORTAL)
    k.sub(T_PORTAL, 0.9, 28, amp=0.1, atk=0.02, rel=0.4)
    k.key(T_PORTAL, 0.35, 0.6)
    drone(k, 2.55, 28, 1.75, amp=0.15, atk=0.9)
    angel(k, 2.6, 52, 1.85, amp=0.09, atk=0.9, rel=0.1, lp=2500.0)
    ab = k.b("amen")
    k.s_new(2.75, "clRevOne", out=4, wet=10, buf=ab["num"], rate=1.07, amp=0.3, pan=0.0, hp=150.0, lp=3500.0, wetSend=0.4,
            dur=float(T_DROP1 - 0.2 - 2.75))
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)
    # amen roll into the drop: 4 sixteenths then 8 thirty-seconds
    seq = [T_DROP1 - 2 * BEAT + j * S16 for j in range(4)] + [T_DROP1 - BEAT + j * S16 / 2 for j in range(8)]
    for j, tt in enumerate(seq):
        u = j / (len(seq) - 1)
        k.chop(tt, "amen", 12, S16 * (0.9 if j < 4 else 0.48), 0.12 + 0.4 * u, rate=1.07 + 0.08 * u,
               pan=(-0.25 if j % 2 else 0.25), room=0.25)

    # ---- Act I
    prog1 = [("A", "A"), ("F", "Eb"), ("D", "E")]
    nxt1 = ["F", "D", "A"]
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 1.0 if si == 0 else 0.85)
        seg_drums(k, t0, t1, P, act3=False, ratchet=(si == 2))
        angel(k, t0, AN36[prog1[si][0]], (t1 - t0) - 0.1, amp=0.12, atk=0.2, rel=0.5)
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog1[si][bi]
            hoover_riff(k, tb, te, HV36[c], HRIFF["a1" if bi == 0 else "b1"], amp=0.42, cf=2200.0)
            dark_stabs(k, tb, te, c, "a" if bi == 0 else "b", False, amp=0.09)
            for st, dec, a in ((0, 0.9, 0.5), (10, 0.5, 0.42)):
                b808(k, tb + st * S16, RT36[c], dec=dec, amp=a)
        k.swell(t1 - 0.006, 0.55, ST36[nxt1[si]], amp=0.09, nz=0.5)

    # ---- Bastion: the hoover sinks, tritone angel, Amen-kick heartbeat
    bastion_core(k)
    angel(k, T_BASTION + 0.05, 51, 3.2, amp=0.10, atk=0.9, rel=0.6, hp=300.0, lp=3000.0)
    hoover(k, T_BASTION + 0.1, 3.0, 33, amp=0.10, bend=0.0, bendT=0.01, fall=-5.0, fallT=2.4, cf=900.0, atk=0.6, rel=0.4)
    for j in range(9):
        tk = T_BASTION + 0.75 + j * BEAT
        if tk > T_WARDEN_KILL - 0.1:
            break
        k.one(tk, "acut0", 0.07 + 0.02 * j, hp=35.0, lp=1800.0, room=0.3, wet=0.2)
    build_roll(k, 16.0, T_WARDEN_KILL - 0.02, key="acut2", amp0=0.05, amp1=0.45, rate0=1.0, rate1=1.2)
    bastion_exit(k, ST36["A"], dict(jpT60=3.8, wetMix=1.0, clDens=0.58, width=1.2))

    # ---- Act III
    prog3 = [("A", "C"), ("F", "Eb"), ("D", "E")]
    nxt3 = ["F", "D", "D"]
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 1.1 if si == 0 else 0.95)
        seg_drums(k, t0, t1, P, act3=True, ratchet=(si in (0, 2)))
        angel(k, t0, AN36[prog3[si][0]], (t1 - t0) - 0.1, amp=0.13, atk=0.1, rel=0.5)
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog3[si][bi]
            hoover_riff(k, tb, te, HV36[c], HRIFF["a3" if bi == 0 else "b3"], amp=0.46, cf=2800.0)
            dark_stabs(k, tb, te, c, "a" if bi == 0 else "b", True, amp=0.10)
            for st, dec, a in ((0, 0.8, 0.52), (10, 0.5, 0.44)):
                b808(k, tb + st * S16, RT36[c], dec=dec, amp=a)
        k.swell(t1 - 0.006, 0.55, ST36[nxt3[si]], amp=0.10, nz=0.5)

    # ---- ritual
    ritual_core(k, P)
    hoover(k, T_CUT7, T_NODES[0] - T_CUT7 - 0.02, 38, amp=0.3, bend=-7.0, bendT=0.2, cf=1300.0, rel=0.05)
    angel(k, T_CUT7, 50, 1.55, amp=0.12, atk=0.1, rel=0.3)
    b808(k, T_CUT7, 38, dec=1.4, amp=0.5)
    node_h = [38, 43, 48, 52]
    node_r = [38, 31, 36, 28]

    def per_node(idx, tn, span):
        hoover(k, tn, span - 0.03, node_h[idx], amp=0.32, bend=-5.0, bendT=0.08, cf=1800.0 + 300 * idx, rel=0.05)
        b808(k, tn, node_r[idx], dec=span, amp=0.48)

    nodes_core(k, P, per_node, ST36["A"])

    # ---- victory
    victory_core(k)
    k36(k, T_VICTORY, 1.1)
    hoover(k, T_VICTORY, 1.6, 45, amp=0.36, bend=-7.0, bendT=0.2, cf=2600.0, rel=1.2)
    angel(k, T_VICTORY, 57, 2.4, amp=0.18, atk=0.02, rel=1.4)
    k.stab(T_VICTORY, ST36["A"], amp=0.16, dec=0.8, cf=2200.0, room=0.9, wet=0.6)
    k.sub(T_VICTORY, 0.35, 33, amp=0.42, rel=1.6)
    gong(k, T_VICTORY, 33, amp=0.182, dec=3.4, wet=0.8)


# ================================================================== cl37  SIGIL // JUNGLE TECHNO
RT37 = {"A": 33, "F": 29, "G": 31, "C": 36, "D": 38, "E": 28}


def h37(k, t0, act3, gap_end):
    for st in (2, 6, 10, 14):
        if gap_end and st == 14:
            k.one(t0 + st * S16, "jazzOH", 0.10, rate=1.2, hp=7000.0, lp=15000.0, pan=0.2, dur=0.08)
            continue
        k.one(t0 + st * S16, "jazzOH", 0.16, rate=1.2, hp=7000.0, lp=15000.0, pan=0.2, dur=0.12)
    if act3:
        for st in range(15 if gap_end else 16):
            if st % 4 == 2:
                continue
            k.one(t0 + st * S16 + (0.005 if st % 2 else 0.0), "feelHH2", 0.17 if st % 2 == 0 else 0.10, hp=7000.0, lp=16000.0,
                  pan=(-0.3 if st % 2 else 0.1), dur=0.04)


def s37a(k, t, amp, act3):
    k.chop(t, "plead", 12, S16 * 1.6, 0.6 * amp, room=0.25, hp=250.0)
    k.one(t + 0.003, "clap", 0.34 * amp, hp=320.0, lp=11500.0, room=0.3)
    k.key(t, 0.2, 0.08)


def s37b(k, t, amp, act3):
    k.chop(t, "amen", 12, S16 * 1.8, 0.95 * amp, room=0.2, hp=160.0)
    k.one(t + 0.003, "clap", 0.42 * amp, hp=320.0, lp=11500.0, room=0.32)
    k.one(t + 0.008, "clap3", 0.24 * amp, hp=420.0, lp=12000.0, room=0.3, pan=-0.12)
    k.key(t, 0.25, 0.08)


_nokick = lambda k, t, a: None  # noqa: E731
P37a = dict(brk="plead", amp=0.62, prob1=0.10, prob3=0.10, kick=_nokick, snare=s37a, hats=h37, kicks=[], kicks_b3=[],
            hp=260.0, a1=1.0, seed=37)
P37b = dict(brk="amen", ghost="rawcln", amp=0.95, prob1=0.3, prob3=0.38, kick=_nokick, snare=s37b, hats=h37, kicks=[],
            kicks_b3=[], hp=150.0, ghostAmp=0.16, seed=137)


def four_floor(k, tb, te, root, amp=1.0, rumble=0.13):
    for b in range(4):
        t = tb + b * BEAT
        if t >= te - 0.05:
            break
        tkick(k, t, amp * (1.0 if b == 0 else 0.93), root=root, rumble=rumble, drive=2.3, dec=0.26)


def track_jungletechno(k):
    pa, p3 = P37a, P37b
    # ---- intro: the pentagram halo rises (cl1/cl2 DNA), sigil = gong + rumbling thud, kick-roll into the drop
    k.halo(T_BURN, 1.75, V["A"], amp=0.07, atk=0.85, rel=0.75, bright=0.30, wetSend=1.1)
    gong(k, T_SIGIL, 33, amp=0.06, dec=3.0, wet=0.8)
    tkick(k, T_SIGIL, 0.3, root=33, rumble=0.07, rlen=0.9, drive=2.0)
    low_boom(k, T_PORTAL)
    k.s_new(T_PORTAL, "clRumble", out=20, freq=mf(28), amp=0.06, dec=0.5, drive=3.0, verbMix=0.85, room=0.92, lp=170.0, len=0.9)
    k.key(T_PORTAL, 0.35, 0.6)
    drone(k, 2.55, 28, 1.75, amp=0.15, atk=0.9)
    k.halo(2.6, 1.8, V["E"], amp=0.03, atk=1.0, rel=0.1, bright=0.15, wetSend=1.0)
    kick_roll(k, T_DROP1 - 0.01, 1.5, amp0=0.04, amp1=0.2, f0=300.0, drive=2.0)
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)

    # ---- Act I: four-on-floor + plead texture + halo per bar
    prog1 = [(("A", "A"), ("A", "A")), (("F", "F"), ("G", "G")), (("D", "D"), ("E", "E"))]
    nxt1 = ["F", "D", "A2"]
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 1.0 if si == 0 else 0.85)
        seg_drums(k, t0, t1, pa, act3=False)
        bars = bars_of(t0, t1)
        for bi, (tb, te) in enumerate(bars):
            root, vk = prog1[si][bi]
            four_floor(k, tb, te, RT37[root])
            if bi == 1 and te - tb > BAR + 0.12:
                tkick(k, tb + BAR, 0.5, root=RT37[root], rumble=0.0, dec=0.12)
            k.halo(tb, (te - tb) - 0.08, V[vk], amp=0.066, atk=0.14, rel=0.45, bright=0.45)
            k.stab(tb + 3 * S16, V[vk][1:4], amp=0.08, dec=0.16, cf=1500.0, room=0.85, wet=0.25)
        k.swell(t1 - 0.006, 0.55, V[nxt1[si]], amp=0.09, nz=0.45)

    # ---- Bastion: floor out, rumble + frozen halo, kick returns as a roll under a rising HPF
    bastion_core(k, drone_amp=0.07)
    k.rack(T_BASTION, roomGain=0.15, ghFb=0.2)
    k.halo(T_BASTION + 0.02, 3.2, V["E"], amp=0.022, atk=0.9, rel=0.6, bright=0.16, wetSend=1.15)
    for j in range(8):
        tk = T_BASTION + 0.75 + j * BEAT
        if tk > 15.9:
            break
        k.s_new(tk, "clKickSyn", out=30, amp=0.04 + 0.01 * j, f0=120.0, f1=44.0, sweep=0.05, dec=0.38, click=0.0, drive=1.4)
    filt(k, 16.2, hpf=320.0, ht=T_WARDEN_KILL - 16.2)
    kick_roll(k, T_WARDEN_KILL - 0.02, 0.76, amp0=0.08, amp1=0.30, f0=320.0, drive=2.2)
    filt(k, T_WARDEN_KILL + 0.01, hpf=15.0, ht=0.05)
    bastion_exit(k, V["A2"], dict(jpT60=3.4, wetMix=1.0, clDens=0.58, width=1.2, roomGain=0.65, ghFb=0.5))

    # ---- Act III: Amen over the floor, halo breathes in fives
    prog3 = [(("A", "A2"), ("C", "C")), (("F", "F2"), ("G", "G")), (("D", "D"), ("E", "E"))]
    nxt3 = ["F2", "D", "D"]
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 1.1 if si == 0 else 0.95)
        seg_drums(k, t0, t1, p3, act3=True, ratchet=(si == 2))
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            root, vk = prog3[si][bi]
            four_floor(k, tb, te, RT37[root], rumble=0.14)
            if bi == 1 and te - tb > BAR + 0.12:
                tkick(k, tb + BAR, 0.5, root=RT37[root], rumble=0.0, dec=0.12)
            k.halo(tb, (te - tb) - 0.08, V[vk], amp=0.078, atk=0.08, rel=0.45, bright=0.48, br=0.5)
            for st in (3, 11):
                k.stab(tb + st * S16, V[vk][1:4], amp=0.08, dec=0.16, cf=1800.0, room=0.85, wet=0.25)
        k.swell(t1 - 0.006, 0.55, V[nxt3[si]], amp=0.10, nz=0.5)

    # ---- ritual: the floor keeps going under a closing LPF, nodes ring the star
    k.impact(T_CUT7, 1.15)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.8)
    filt(k, T_RITUAL_DARK, lpf=900.0, lt=0.25)
    four_floor(k, T_CUT7, T_NODES[0], 38, rumble=0.14)
    k.halo(T_CUT7, 1.55, V["D"], amp=0.07, atk=0.08, rel=0.4, bright=0.30)
    for st in range(16):
        tt = T_CUT7 + st * S16
        if tt >= T_NODES[0] - 0.03:
            break
        if st not in (0, 4, 8, 12):
            k.chop(tt, "amen", st, S16, 0.95 * (0.30 + 0.03 * st), pan=0.15 * ((-1) ** st), room=0.1, hp=180.0)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    filt(k, T_NODES[0] - 0.02, lpf=18000.0, lt=1.3)
    node_v = ["D", "G", "C", "E"]

    def per_node(idx, tn, span):
        tkick(k, tn, 0.9, root=RT37[node_v[idx]], rumble=0.16, rlen=span - 0.03, drive=2.3)
        k.halo(tn, span - 0.03, V[node_v[idx]], amp=0.075, atk=0.02, rel=0.25, bright=0.5 + 0.05 * idx)

    nodes_core(k, P37b, per_node, V["A2"])

    # ---- victory
    victory_core(k)
    tkick(k, T_VICTORY, 0.85, root=33, rumble=0.08, rlen=0.6, drive=2.3)
    k.halo(T_VICTORY, 0.4, V["A2"], amp=0.06, atk=0.02, rel=2.6, bright=0.5, wetSend=1.2)
    k.sub(T_VICTORY, 0.35, 33, amp=0.3, rel=1.5)
    gong(k, T_VICTORY, 33, amp=0.14, dec=3.4, wet=0.8)


# ================================================================== cl38  SIGIL // CATHEDRAL  (choir jungle)
CH38 = {"Am": [45, 52, 57, 60, 64], "F": [41, 48, 57, 60, 65], "C": [48, 55, 60, 64, 67], "G": [43, 50, 59, 62, 67],
        "Em": [40, 47, 55, 59, 64], "E": [40, 47, 56, 59, 64], "Dm": [50, 57, 62, 65, 69], "A": [45, 52, 57, 61, 64, 69]}
RT38 = {"Am": 33, "F": 29, "C": 36, "G": 31, "Em": 28, "E": 28, "Dm": 38, "A": 33}
BASSLINE38 = [(0, 6, 0), (6, 4, 12), (10, 6, 0)]


def k38(k, t, amp):
    k.one(t, "jazzBD", 0.42 * amp, hp=30.0, lp=6000.0, dur=0.35)
    k.one(t, "k909", 0.14 * amp, hp=38.0, lp=2600.0, dur=0.3)
    k.key(t, 0.75, 0.2)


def s38(k, t, amp, act3):
    k.chop(t, "rawcln", 12, S16 * 1.9, 1.0 * amp, room=0.35)
    k.one(t, "feelSD", 0.32 * amp, hp=150.0, lp=9000.0, room=0.35)
    if act3:
        k.one(t + 0.004, "clap2", 0.34 * amp, hp=300.0, lp=12000.0, room=0.5, wet=0.12)
    k.key(t, 0.3, 0.1)


P38 = dict(brk="plead", ghost="bllstmp", amp=1.15, prob1=0.14, prob3=0.28, kick=k38, snare=s38,
           hats=lambda k, t0, a3, g: hats_feel16(k, t0, a3, g), kicks=[0, 10], kicks_b3=[0, 7, 10], ghostAmp=0.26,
           pickup_idx=12, seed=38)


def roll_bass(k, tb, te, root, amp=0.38, prev=None):
    for i, (s, n, o) in enumerate(BASSLINE38):
        t = tb + s * S16
        if t >= te - 0.03:
            break
        last = i == len(BASSLINE38) - 1
        d = min((te - t) if last else n * S16, te - t) - 0.02
        k.sub(t, d, root + o, amp=amp * (0.8 if o else 1.0), glide_from=prev)
        body(k, t, d, root + 12 + o, amp=0.045)
        prev = root + o
    return prev


def track_cathedral(k):
    P = P38
    # ---- intro: hum -> the sigil blooms as a quartal choir "ah" + gong; blackout = dark "oo" on E
    choir(k, T_TITLE_FULL, 0.7, [52, 57], amp=0.08, atk=0.5, rel=0.4, v0=0.05, v1=0.15, vt=0.6, lp=2200.0)
    choir(k, T_SIGIL, 1.4, [45, 52, 57, 62, 67], amp=0.11, atk=0.18, rel=0.9, v0=0.1, v1=0.85, vt=0.6, lp=4200.0)
    angel(k, T_SIGIL, 57, 1.6, amp=0.1, atk=0.3, rel=0.8)
    gong(k, T_SIGIL, 33, amp=0.04, dec=3.2, wet=0.8)
    low_boom(k, T_PORTAL)
    k.key(T_PORTAL, 0.35, 0.6)
    drone(k, 2.55, 28, 1.75, amp=0.15, atk=0.9)
    choir(k, 2.55, 1.85, [40, 47, 52, 59], amp=0.09, atk=0.9, rel=0.08, v0=0.05, v1=0.25, vt=1.8, lp=1800.0)
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)
    snare_fill(k, T_DROP1, 8, "rawcln", amp0=0.1, amp1=0.62, rate1=1.1)

    # ---- Act I
    prog1 = [("Am", "Am"), ("F", "C"), ("G", "E")]
    nxt1 = ["F", "G", "F"]
    prev = None
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 1.0 if si == 0 else 0.85)
        seg_drums(k, t0, t1, P, act3=False)
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog1[si][bi]
            choir(k, tb, (te - tb) - 0.06, CH38[c], amp=0.19, atk=0.12, rel=0.5, v0=(0.3 if bi == 0 else 0.7), v1=0.85,
                  vt=0.5, lp=4000.0)
            prev = roll_bass(k, tb, te, RT38[c], amp=0.36, prev=prev)
        angel(k, t0, CH38[prog1[si][0]][2], (t1 - t0) - 0.1, amp=0.08, atk=0.2, rel=0.5)
        k.swell(t1 - 0.006, 0.55, CH38[nxt1[si]], amp=0.08, nz=0.45)

    # ---- Bastion: low "oo" frozen, gong heartbeat, the choir swells open into the kill
    bastion_core(k)
    choir(k, T_BASTION + 0.05, 2.1, [40, 47, 52], amp=0.06, atk=0.9, rel=0.6, v0=0.08, v1=0.1, vt=1.0, lp=1600.0)
    for j in range(5):
        tk = T_BASTION + 0.75 + j * 2 * BEAT
        if tk > 15.9:
            break
        gong(k, tk, 28, amp=0.045 + 0.012 * j, dec=1.4, wet=0.5, lp=900.0)
    choir(k, 15.85, T_WARDEN_KILL - 15.85, [52, 57, 62, 67], amp=0.075, atk=1.0, rel=0.05, v0=0.1, v1=0.95, vt=1.0,
          lp=4200.0)
    build_roll(k, 16.0, T_WARDEN_KILL - 0.02, key="feelSD", amp0=0.05, amp1=0.42, rate0=1.0, rate1=1.15)
    bastion_exit(k, CH38["F"], dict(jpT60=4.2, wetMix=1.0, clDens=0.6, width=1.25))

    # ---- Act III
    prog3 = [("F", "G"), ("Am", "Em"), ("F", "E")]
    nxt3 = ["Am", "F", "Dm"]
    prev = None
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 1.1 if si == 0 else 0.95)
        seg_drums(k, t0, t1, P, act3=True, ratchet=(si == 2))
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog3[si][bi]
            choir(k, tb, (te - tb) - 0.06, CH38[c], amp=0.22, atk=0.08, rel=0.5, v0=(0.2 if bi == 0 else 0.7), v1=0.95,
                  vt=0.4, lp=4500.0)
            prev = roll_bass(k, tb, te, RT38[c], amp=0.38, prev=prev)
        angel(k, t0, CH38[prog3[si][0]][2], (t1 - t0) - 0.1, amp=0.09, atk=0.1, rel=0.5)
        k.swell(t1 - 0.006, 0.55, CH38[nxt3[si]], amp=0.09, nz=0.5)

    # ---- ritual: the star assembles one sung voice per node, held into victory
    ritual_core(k, P)
    choir(k, T_CUT7, 1.55, CH38["Dm"], amp=0.17, atk=0.1, rel=0.3, v0=0.3, v1=0.5, vt=0.8, lp=3200.0)
    k.sub(T_CUT7, T_NODES[0] - T_CUT7 - 0.02, 38, amp=0.38, rel=0.05)
    node_m = [50, 55, 60, 64]
    node_r = [38, 31, 36, 28]

    def per_node(idx, tn, span):
        choir(k, tn, T_VICTORY - tn - 0.02, [node_m[idx]], amp=0.26, atk=0.05, rel=0.25, v0=0.3, v1=0.9, vt=0.3, lp=4200.0)
        k.sub(tn, span - 0.02, node_r[idx], amp=0.36, rel=0.03)

    nodes_core(k, dict(P, brk="rawcln", amp=0.95), per_node, CH38["Am"])

    # ---- victory: A major, full "ah"
    victory_core(k)
    k38(k, T_VICTORY, 1.1)
    choir(k, T_VICTORY, 0.5, CH38["A"], amp=0.16, atk=0.02, rel=2.8, v0=0.9, v1=0.95, vt=0.5, lp=4500.0, wet=1.0)
    angel(k, T_VICTORY, 57, 2.4, amp=0.14, atk=0.02, rel=1.4)
    k.sub(T_VICTORY, 0.35, 33, amp=0.42, rel=1.6)
    gong(k, T_VICTORY, 33, amp=0.21, dec=3.4, wet=0.8)


# ================================================================== registry + render
RACK_BASE = {"jpT60": 3.4, "width": 1.2, "clMix": 0.5, "musicGain": 2.4, "bassGain": 0.72, "roomGain": 0.5}
TRACKS = {
    "cl34": ("CL34 — SIGIL // REESE (neurofunk: talking Reese in A Phrygian × synthetic two-step × cold quartal pads)",
             track_reese, {"jpT60": 2.8, "width": 1.45, "clMix": 0.42, "clDens": 0.5, "duckDepth": 0.6, "bassGain": 0.75,
                           "roomGain": 0.45}),
    "cl35": ("CL35 — SIGIL // HALFTIME (cinematic halftime brass + 808 glides -> double-time Amen jungle)",
             track_halftime, {"jpT60": 3.6, "width": 1.8, "clMix": 0.5, "roomGain": 0.55}),
    "cl36": ("CL36 — SIGIL // DARKSIDE ('93 darkside: pitched Amen edits × hoovers × minor stabs × angel pad)",
             track_darkside, {"jpT60": 3.8, "width": 1.2, "clMix": 0.55, "ghFb": 0.45}),
    "cl37": ("CL37 — SIGIL // JUNGLE TECHNO (4x4 kick + rumble under Plead/Amen edits × pentagram halo in fives)",
             track_jungletechno, {"jpT60": 3.4, "width": 1.2, "ghDelay": 0.28125, "ghFb": 0.5, "roomGain": 0.65,
                                  "clMix": 0.5}),
    "cl38": ("CL38 — SIGIL // CATHEDRAL (formant choir × Plead/BllStmp breaks × rolling sub, the star sung node by node)",
             track_cathedral, {"jpT60": 4.2, "width": 1.25, "clMix": 0.58, "clDens": 0.6}),
}
TONE = {"cl34": (0.0, 2.0), "cl35": (-1.0, 0.5), "cl36": (-1.0, 0.5), "cl37": (-1.0, 0.5), "cl38": (-1.0, 0.5)}


def render(vid):
    title, fn, rk_over = TRACKS[vid]
    rk = dict(RACK_BASE)
    rk.update(rk_over)
    k = Kit({"id": vid, "title": title, "rack": rk})
    k.extra_defs = CLUB_DEFS + "\n" + GROOVE_DEFS + "\n" + SIGIL2_DEFS
    k.tail = [(102, "clFilt")]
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
    try:
        r1 = subprocess.run([base.SCLANG, "-l", base.SCLANG_CONF, scd], stdin=subprocess.DEVNULL, capture_output=True,
                            text=True, timeout=90, env=env)
    except subprocess.TimeoutExpired:
        return vid, False, "sclang timed out (likely a SynthDef parse error)"
    if not os.path.exists(osc):
        return vid, False, f"sclang rc={r1.returncode}\n{r1.stdout[-2000:]}\n{r1.stderr[-800:]}"
    r2 = subprocess.run([base.SCSYNTH, "-N", osc, "_", raw, str(base.SR), "WAV", "float", "-o", "2", "-m", "262144", "-w",
                         "1024", "-U", base.UGEN_PATHS], stdin=subprocess.DEVNULL, capture_output=True, text=True,
                        timeout=300)
    sz = os.path.getsize(raw) if os.path.exists(raw) else 0
    if sz < 10_000_000:
        return vid, False, f"scsynth rc={r2.returncode} raw={sz}\n{r2.stdout[-800:]}\n{r2.stderr[-800:]}"
    warn = [ln for ln in r2.stdout.splitlines() if "FAILURE" in ln or "mismatch" in ln or "not found" in ln]
    hs, pr = TONE.get(vid, (-1.5, 0.0))
    base.master(raw, wav, mp3, hs_gain=hs, pres_gain=pr)
    return vid, True, f"{title} -> {mp3} (bufs={len(k.bufs)}, events={len(k.events)}){' WARN ' + str(warn[:3]) if warn else ''}"


def main():
    vids = sys.argv[1:] or list(TRACKS.keys())
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
