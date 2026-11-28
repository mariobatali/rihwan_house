#!/usr/bin/env python3
"""
Rihwan House — Claude line, club batch for the Superdemon 5.0 trailer (cl8..cl12).

Three more hard techno takes plus one Detroit techno and one Chicago house, all built on the
SIGIL engine (compose_claude_sigil.py) and Kit (compose_claude_worlds.py).

  cl8  CATHEDRAL RUMBLE   hard techno x SIGIL: pentagram halo breathing in fives over a 4x4 in-key
                          rumble, quartal dub stabs, sigil bells on every flash, RawCln breaks on top
                          in Act III                                                    (160 BPM)
  cl9  SCHRANZ WARDEN     industrial / schranz: overdriven kick, noise-loop percussion, metal
                          clangs, master glitch rig — beat-repeat stutters into every flash,
                          tape-stop power-down into the Bastion, bit-crushed Bastion, five-step
                          master gate in Act III, accelerating stutter on the ritual     (160 BPM)
  cl10 PENTAGRAM PHASE    hypnotic hardgroove: a 5-note star-path bassline (A-D-G-C-E) phasing
                          against 4x4, tribal tom loops (taiko/shime/ohkawa), pad pulsing in fives
                                                                                         (160 BPM)
  cl11 MOTOR CITY         Detroit techno: swelling string pads on the pentagram chords, syncopated
                          chord stabs, warm analog bass, 909-style kit with ride        (120 BPM)
  cl12 JACKIN' RITUAL     Chicago house: jacking 4x4, layered claps, swung hats, organ bass, FM
                          electric-piano stabs on m11/maj9 chords, breath chops         (120 BPM)

Cue lock: at 160 BPM every 3.0 s cut is two bars; at 120 BPM every 3.0 s cut is six beats, so the
kick, backbeat and every flash stay on the grid (3.2 s cuts get a 0.2 s pre-hit gap / pickup).
Bastion lull, Warden shatter at 16.983, ritual nodes, victory at 29.817, silence from 33.9 s.

Usage:  python engines/sc/compose_claude_club.py            # renders cl8..cl12
        python engines/sc/compose_claude_club.py cl9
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
                                  T_WARDEN_KILL, T_DROP2, T_PETAL_SNAP, T_CUT6, T_CUT7, T_RITUAL_DARK,
                                  T_NODES, T_RUSH, T_VICTORY)
from compose_claude_worlds import Kit, ACT1, ACT3, outro_fade  # noqa: E402

SUBR = {"A": 33, "F": 29, "G": 31, "C": 36, "D": 38, "E": 28}
VK = {"A": "A", "F": "F", "G": "G", "C": "C", "D": "D", "E": "E"}

CLUB_DEFS = r'''
SynthDef(\clGlitch, { |rep=0, repLen=0.046875, stop=0, stopDur=0.4, crush=0, gate=0, gateRate=2.13333, gateWidth=0.55|
    var sr, in, buf, wpos, repTrig, repLatch, repSamps, ph, rpos, rsig, rwin, stopTrigK, stopTrig, stopLatch, rateEnv,
        spos, ssig, gateTrig, gph, g, mixR, mixS, mixG, sig, crushed, bits, crushOn;
    sr = SampleRate.ir;
    in = In.ar(0, 2);
    buf = LocalBuf(176400, 2).clear;
    wpos = Phasor.ar(0, 1, 0, 176400);
    BufWr.ar(in, buf, wpos);
    repTrig = T2A.ar(Changed.kr(rep) * (rep > 0.5));
    repLatch = Latch.ar(wpos, repTrig);
    repSamps = (repLen * sr).max(64);
    ph = Phasor.ar(repTrig, 1, 0, repSamps);
    rpos = (repLatch - repSamps + ph).wrap(0, 176400);
    rwin = (ph.min(repSamps - ph) / (0.0015 * sr)).clip(0, 1);
    rsig = BufRd.ar(2, buf, rpos, 1, 2) * rwin;
    stopTrigK = Changed.kr(stop) * (stop > 0.5);
    stopTrig = T2A.ar(stopTrigK);
    stopLatch = Latch.ar(wpos, stopTrig);
    rateEnv = EnvGen.ar(Env([1, 1, 0], [0.0001, stopDur], [0, -2]), stopTrigK);
    spos = (stopLatch - (0.004 * sr) + Sweep.ar(stopTrig, sr * rateEnv)).wrap(0, 176400);
    ssig = BufRd.ar(2, buf, spos, 1, 4) * rateEnv.sqrt;
    gateTrig = T2A.ar(Changed.kr(gate) * (gate > 0.5));
    gph = Phasor.ar(gateTrig, gateRate / sr, 0, 1);
    g = Lag.ar((gph < gateWidth), 0.003);
    mixR = Lag.ar(K2A.ar(rep > 0.5), 0.002);
    mixS = Lag.ar(K2A.ar(stop > 0.5), 0.002);
    mixG = Lag.ar(K2A.ar(gate > 0.5), 0.005);
    sig = (in * (1 - mixR) * (1 - mixS)) + (rsig * mixR * (1 - mixS)) + (ssig * mixS);
    sig = sig * (1 - (mixG * (1 - g)));
    bits = 2 ** (16 - (crush * 11));
    crushed = Latch.ar((sig * bits).round / bits, Impulse.ar(sr / (1 + (crush * 14))));
    crushOn = Lag.kr(crush > 0.001, 0.02);
    sig = (sig * (1 - crushOn)) + (crushed * crushOn);
    ReplaceOut.ar(0, LeakDC.ar(sig));
}).asBytes;

SynthDef(\clOrgan, { |out=4, wet=10, freq=110, dur=0.3, amp=0.1, pan=0, wetSend=0.3, click=0.2, bright=0.6|
    var env, sig, cl;
    env = EnvGen.kr(Env([0, 1, 0.8, 0.8, 0], [0.003, 0.05, (dur - 0.05).max(0.01), 0.04]), doneAction: 2);
    sig = SinOsc.ar(freq * [0.5, 1, 1.5, 2, 3, 4], 0, [0.8, 1.0, 0.5 * bright, 0.6 * bright, 0.35 * bright, 0.25 * bright]).sum * 0.3;
    cl = HPF.ar(WhiteNoise.ar(1), 2000) * EnvGen.ar(Env.perc(0.0005, 0.008)) * click;
    sig = (sig + cl) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clEP, { |out=4, wet=10, freq=220, amp=0.1, dur=1.0, pan=0, wetSend=0.4, bright=0.6|
    var env, idx, mod, car, tine, sig;
    idx = EnvGen.kr(Env([(2.5 * bright) + 0.5, 0.4], [0.35], -4));
    env = EnvGen.kr(Env([0, 1, 0.5, 0], [0.002, 0.4, dur.max(0.05)], [0, -3, -4]), doneAction: 2);
    mod = SinOsc.ar(freq) * freq * idx;
    car = SinOsc.ar(freq + mod);
    tine = SinOsc.ar(freq * 14) * EnvGen.ar(Env.perc(0.0005, 0.03)) * 0.15 * bright;
    sig = (car + tine) * env * amp * (1 + (SinOsc.kr(4.5) * 0.12));
    sig = Pan2.ar(sig, pan + (SinOsc.kr(4.5, pi / 2) * 0.25));
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;
'''


# ------------------------------------------------------------------ shared techno helpers (160 BPM grid)
def tkick(k, t, amp=1.0, root=33, rumble=0.16, rlen=None, drive=2.0, dec=0.26, click=0.5, f0=300.0, key=0.8):
    k.s_new(t, "clKickSyn", out=30, amp=0.6 * amp, f0=f0, f1=55.0, sweep=0.04, dec=dec, click=click, drive=drive)
    if rumble > 0:
        k.s_new(t, "clRumble", out=20, freq=mf(root), amp=rumble * amp, dec=0.32, drive=3.0, verbMix=0.85, room=0.92,
                lp=170.0, len=(BEAT - 0.02) if rlen is None else rlen)
    k.key(t, key, 0.2)


def offhats(k, tb, amp=0.36, skip14=False, rate=1.35):
    for s in (2, 6, 10, 14):
        if skip14 and s == 14:
            continue
        k.one(tb + s * S16, "jazzOH", amp, rate=rate, hp=4000.0, lp=15000.0, pan=0.3, dur=0.12)


def hats16(k, tb, amp=0.3, skip15=False, key="feelHH2", rate=1.2):
    for s in range(16):
        if skip15 and s == 15:
            continue
        k.one(tb + s * S16, key, amp * (1.0 if s % 2 == 0 else 0.68), rate=rate, hp=6000.0, lp=16000.0,
              pan=(-0.42 if s % 2 else 0.3), dur=0.06)


def claps(k, tb, amp=0.6, steps=(4, 12)):
    for s in steps:
        k.one(tb + s * S16, "clap", amp, hp=300.0, lp=11000.0, room=0.35, wet=0.1)
        k.one(tb + s * S16, "clap3", amp * 0.55, hp=500.0, lp=12000.0, room=0.3, pan=0.15)


def metal_poly(k, tb, bi, amp=0.2, period=3):
    rates = [1.0, 1.122, 1.335, 1.498, 1.682]
    s = (bi * 16) % period
    while s < 16:
        mi = (s // period) % 5
        k.one(tb + s * S16, f"metal{mi}", amp, rate=rates[mi] * 0.5, hp=400.0, lp=12000.0,
              pan=(-0.6 if (s // period) % 2 else 0.6), room=0.4, wet=0.2)
        s += period


def stabs(k, tb, notes, steps, amp=0.28, cf=2200.0, dec=0.16, skip_after=None):
    for s in steps:
        if skip_after is not None and s > skip_after:
            continue
        k.stab(tb + s * S16, notes, amp=amp, dec=dec, cf=cf, room=0.8, wet=0.35, pan=(-0.2 if s % 2 else 0.2))


def kick_roll(k, t_end, span, amp0=0.12, amp1=0.42, f0=300.0, drive=2.0):
    t = t_end - span
    step = BEAT
    while t < t_end - 0.05:
        u = (t - (t_end - span)) / span
        k.s_new(t, "clKickSyn", out=30, amp=amp0 + (amp1 - amp0) * u, f0=f0, f1=55.0, sweep=0.04, dec=0.18, click=0.5,
                drive=drive)
        if t > t_end - 2 * BEAT:
            step = S16
        elif t > t_end - BAR:
            step = BEAT / 2
        t += step


def sigil_intro(k, rumble=True):
    k.sigil(T_TITLE_FULL, 69, amp=0.20, dur=4.0, bright=0.48, wet=1.2)
    k.halo(T_BURN, 1.75, V["A"], amp=0.04, atk=0.85, rel=0.75, bright=0.3, wetSend=1.1)
    for i, m in enumerate([69, 74, 79, 84, 88]):
        k.sigil(T_SIGIL + i * 0.115, m, amp=0.085 - 0.008 * i, dur=2.4, pan=PAN5[i], bright=0.62, wet=1.3)
    if rumble:
        k.s_new(T_SIGIL, "clRumble", out=20, freq=mf(33), amp=0.09, dec=0.9, drive=3.0, verbMix=0.9, room=0.95, lp=160.0, len=1.4)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)


def quint_countin(k, amp=0.3):
    for i, m in enumerate([0, 2, 5, 7, 10]):
        tq = T_DROP1 - 2 * BEAT + i * (2 * BEAT / 5.0)
        k.one(tq, "shime", amp + 0.06 * i, rate=(2 ** (m / 12.0)) * 0.94, hp=120.0, lp=11000.0, pan=(-0.3 + 0.15 * i),
              room=0.25, wet=0.25)


def five_clock(k, t0, t1, amp=0.08, accel=False):
    n = 0
    t = t0
    while t < t1 - 0.02:
        a = amp * (1.0 if n % 2 == 0 else 0.7)
        if accel:
            a *= 0.5 + 0.5 * ((t - t0) / max(0.1, t1 - t0))
        k.one(t, "tik", a, rate=1.0 + 0.04 * (n % 5), hp=3000.0, lp=17000.0, pan=(-0.55 if n % 2 else 0.55), room=0.25, wet=0.25,
              dur=0.05)
        n += 1
        t += 5 * S16


def bastion_core(k, halo_amp=0.026, rumble_amp=0.05):
    k.rack(T_BASTION, jpT60=4.5, wetMix=0.9, clFreeze=1.0)
    k.rack(T_BASTION + 1.8, clFreeze=0.0)
    if rumble_amp > 0:
        k.s_new(T_BASTION, "clRumble", out=20, freq=mf(28), amp=rumble_amp, dec=1.6, drive=3.0, verbMix=0.95, room=0.97,
                lp=150.0, len=3.0)
    k.halo(T_BASTION, 3.2, V["E"], amp=halo_amp, atk=1.0, rel=0.5, bright=0.18, wetSend=1.2)
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=6.0, rate=0.85)
    k.shatter()


# ================================================================== cl8 CATHEDRAL RUMBLE
def club_cathedral(k):
    prog1 = [("A", "A"), ("F", "G"), ("C", "D")]
    prog3 = [("A", "C"), ("F", "F"), ("C", "G")]
    v3 = {"A": "A2", "C": "C", "F": "F2", "G": "G", "D": "D"}

    def bar(tb, root, vkey, act3, bi, gap_end=False, ratchet=False, seg_seed=0):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.92) * (1.0 if act3 else 0.86), root=SUBR[root])
        offhats(k, tb, 0.36 if act3 else 0.32, skip14=gap_end)
        metal_poly(k, tb, bi, 0.22 if act3 else 0.14)
        stabs(k, tb, V[vkey], (3, 6, 10, 14) if act3 else (3, 10), amp=0.28 if act3 else 0.24, cf=2600.0 if act3 else 1800.0,
              skip_after=(13 if gap_end else None))
        if act3:
            claps(k, tb, 0.58)
            hats16(k, tb, 0.30, skip15=gap_end)
            rng = random.Random(seg_seed * 31 + bi)
            for s in range(16):
                if ratchet and s >= 12:
                    for r in range(2 if s < 14 else 4):
                        n32 = 2 if s < 14 else 4
                        kk = (s - 12) * 2 + r
                        k.chop(tb + s * S16 + r * (S16 / n32), "rawcln", 12, S16 / n32 * 1.05, 0.5 + 0.05 * kk,
                               rate=2 ** (kk * 0.7 / 12.0), pan=(-0.3 if r % 2 else 0.3), room=0.22)
                    continue
                if gap_end and s == 15:
                    continue
                si = s if (bi == 0 or rng.random() > 0.35 or s in (4, 12)) else rng.choice([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15])
                k.chop(tb + s * S16, "rawcln", si, S16 * 1.02, (0.62 if s in (4, 12) else 0.42), pan=(-0.2 if s % 2 else 0.2),
                       room=0.08, hp=180.0)

    sigil_intro(k)
    kick_roll(k, T_DROP1, BAR + 2 * BEAT)
    k.sweep(T_DROP1 - 2.0, 1.98, amp=0.10, cf0=300.0, cf1=9000.0, rq=0.3)
    quint_countin(k)
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=6.0)

    def seg(t0, t1, si, act3, prog):
        r1, r2 = prog[si]
        extra = (t1 - t0) - 2 * BAR
        k.impact(t0, 1.0 if si == 0 else 0.85, taiko=False)
        k.sigil(t0, SUBR[r1] + 36, amp=0.22, dur=3.0)
        if act3:
            k.sigil(t0 + 0.003, SUBR[r1] + 48, amp=0.09, dur=2.2, pan=0.25, bright=0.66, wet=1.2)
        vk1 = v3[r1] if act3 else VK[r1]
        vk2 = v3[r2] if act3 else VK[r2]
        bar(t0, r1, vk1, act3, 0, seg_seed=si)
        bar(t0 + BAR, r2, vk2, act3, 1, gap_end=(extra <= 0.12), ratchet=(act3 and si == 2), seg_seed=si)
        if extra > 0.12:
            for r in range(2):
                k.one(t0 + 2 * BAR + r * S16, "clap", 0.35 + 0.15 * r, rate=1.0 + 0.06 * r, hp=300.0, room=0.4)
        hamp, br, bright = (0.08, 0.42, 0.6) if act3 else (0.07, 0.3, 0.45)
        if vk1 == vk2:
            k.halo(t0, (t1 - t0) - 0.12, V[vk1], amp=hamp, atk=0.12, rel=0.45, bright=bright, br=br, wetSend=1.0)
        else:
            k.halo(t0, BAR - 0.02, V[vk1], amp=hamp, atk=0.12, rel=0.45, bright=bright, br=br, wetSend=1.0)
            k.halo(t0 + BAR, (t1 - t0) - BAR - 0.12, V[vk2], amp=hamp, atk=0.08, rel=0.45, bright=bright, br=br, wetSend=1.0)
        nxt = {0: "F", 1: "C", 2: "E"}[si] if not act3 else {0: "F2", 1: "C", 2: "D"}[si]
        k.swell(t1 - 0.006, 0.5, V[nxt], amp=0.09, nz=0.5)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, prog1)
    bastion_core(k)
    for j, tt in enumerate([14.417, 15.167, 15.917, 16.479, 16.854]):
        k.stab(tt, V["E"], amp=0.12 + 0.03 * j, dec=0.14, cf=1200.0 + 300.0 * j, room=0.9, wet=0.4, pan=(-0.4 if j % 2 else 0.4))
    five_clock(k, T_BASTION + 0.375, T_WARDEN_KILL - 0.05, accel=True)
    t = T_WARDEN_KILL + S16
    while t < T_DROP2 - 0.04:
        k.s_new(t, "clKickSyn", out=30, amp=0.3, f0=300.0, f1=55.0, sweep=0.04, dec=0.08, click=0.5, drive=2.0)
        t += S16
    k.swell(T_DROP2 - 0.006, 0.36, V["A2"], amp=0.15, nz=0.8, cf0=600.0, cf1=10000.0)
    k.rack(T_DROP2 - 0.01, jpT60=3.6, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, prog3)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.6)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.5)
    # ritual
    k.impact(T_CUT7, 1.15, taiko=False)
    k.sigil(T_CUT7, 62, amp=0.24, dur=3.0)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.4)
    k.halo(T_CUT7, 1.55, V["D"], amp=0.07, atk=0.08, rel=0.4, bright=0.3)
    t = T_CUT7
    while t < T_NODES[0] - 0.05:
        tkick(k, t, 0.95, root=38)
        t += BEAT
    k.stab(T_CUT7 + 3 * S16, V["D"], amp=0.26, dec=0.2, room=0.9)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    for idx, tn in enumerate(T_NODES):
        span = (T_NODES[idx + 1] if idx < 3 else T_VICTORY) - tn
        tkick(k, tn, 1.0, root=[38, 31, 36, 40][idx], rlen=span - 0.02)
        k.sigil(tn, [62, 67, 72, 76][idx], amp=0.24, dur=2.2, pan=(-0.4 + 0.27 * idx))
        k.sigil(tn + 0.002, [74, 79, 84, 88][idx], amp=0.08, dur=1.4, pan=(0.4 - 0.27 * idx), bright=0.66, wet=1.3)
        k.stab(tn, [n + 2 * idx for n in V["D"]], amp=0.26, dec=0.25, cf=2400.0 + 600.0 * idx, room=0.8)
        n_r = [2, 3, 4, 8][idx]
        for rj in range(n_r):
            k.one(tn + 0.04 + rj * ((span - 0.07) / n_r), "clap", 0.25 + 0.05 * idx, rate=1.0 + 0.03 * rj, hp=300.0, room=0.3,
                  pan=(-0.25 if rj % 2 else 0.25))
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.18, nz=1.0, cf0=500.0, cf1=12000.0)
    k.breath_in(T_VICTORY - 0.012, 0.42, amp=8.0, rate=1.05)
    k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
    k.impact(T_VICTORY, 1.25, taiko=True)
    tkick(k, T_VICTORY, 1.1, root=33, rlen=1.6)
    k.stab(T_VICTORY, V["A2"], amp=0.3, dec=0.6, cf=3000.0, room=1.0, wet=0.6)
    k.halo(T_VICTORY, 0.4, V["A2"], amp=0.09, atk=0.01, rel=2.6, bright=0.55, wetSend=1.2)
    k.sigil(T_VICTORY, 57, amp=0.28, dur=3.6)
    k.sigil(T_VICTORY + 0.002, 81, amp=0.1, dur=3.0, pan=0.2, bright=0.62, wet=1.3)
    outro_fade(k)


# ================================================================== cl9 SCHRANZ WARDEN (glitch rig)
def club_schranz(k):
    k.tail.append((101, "clGlitch"))
    roots1 = ["A", "A", "F"]
    roots3 = ["A", "F", "C"]

    def g(t, **kw):
        args = ", ".join(f"\\{a}, {float(b):.5f}" for a, b in kw.items())
        k.events.append((max(0.008, t), f"[\\n_set, 101, {args}]"))

    def skick(t, amp=1.0, root=33):
        tkick(k, t, amp, root=root, rumble=0.12, rlen=BEAT * 0.86, drive=4.2, dec=0.22, click=0.7, f0=380.0, key=0.85)

    def noise_loop(tb, act3, gap_end):
        pat = [0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1] if act3 else [0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1]
        for s in range(16):
            if gap_end and s == 15:
                continue
            if pat[s]:
                k.one(tb + s * S16, "feelSD223", 0.20 if s % 4 == 3 else 0.14, rate=1.6, hp=1200.0, lp=13000.0,
                      pan=(-0.5 if s % 2 else 0.5), room=0.15, dur=0.07)
        for s in (4, 12):
            k.one(tb + s * S16, "worldSN", 0.36 if act3 else 0.28, rate=0.9, hp=250.0, lp=10000.0, room=0.3, wet=0.08)
            if act3:
                k.one(tb + s * S16, "clap", 0.4, hp=400.0, room=0.3)

    def drone(t, dur, root, amp=0.04, cf1=900.0):
        r = SUBR[root] + 12
        k.brass(t, dur, [r, r + 7, r + 12], amp=amp, atk=0.4, rel=0.3, cf0=200.0, cf1=cf1, drive=4.0, wetSend=0.9, res=0.3)

    def bar(tb, root, act3, bi, gap_end=False):
        for s in (0, 4, 8, 12):
            skick(tb + s * S16, (1.0 if s == 0 else 0.93) * (1.0 if act3 else 0.8), root=SUBR[root])
        offhats(k, tb, 0.36 if act3 else 0.3, skip14=gap_end, rate=1.55)
        noise_loop(tb, act3, gap_end)
        metal_poly(k, tb, bi, 0.26 if act3 else 0.18, period=3)
        if act3:
            hats16(k, tb, 0.26, skip15=gap_end, key="feelHH")

    # intro: industrial power-up
    k.s_new(T_TITLE_FULL, "clRumble", out=20, freq=mf(33), amp=0.07, dec=1.2, drive=3.0, verbMix=0.9, room=0.96, lp=150.0, len=2.0)
    drone(T_BURN, 1.7, "A", amp=0.03, cf1=500.0)
    for j in range(5):
        k.one(T_SIGIL + j * 0.12, f"metal{j}", 0.24 - 0.03 * j, rate=0.6 + 0.05 * j, hp=300.0, wet=0.8, pan=PAN5[j])
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.24, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.2, wetSend=0.3, sweep=0.5)
    kick_roll(k, T_DROP1, BAR + 2 * BEAT, amp1=0.45, f0=380.0, drive=4.0)
    k.sweep(T_DROP1 - 2.0, 1.98, amp=0.12, cf0=250.0, cf1=9000.0, rq=0.25)
    g(T_DROP1 - 2 * S16, rep=1, repLen=S16 / 2)
    g(T_DROP1 - S16, rep=2, repLen=S16 / 4)
    g(T_DROP1 - 0.004, rep=0)

    def seg(t0, t1, si, act3, roots):
        extra = (t1 - t0) - 2 * BAR
        root = roots[si]
        k.impact(t0, 1.0 if si == 0 else 0.88, taiko=False, bright=5000.0)
        k.one(t0, "metal0", 0.4, rate=0.5, hp=200.0, wet=0.7)
        bar(t0, root, act3, 0)
        bar(t0 + BAR, root, act3, 1, gap_end=(extra <= 0.12))
        drone(t0, (t1 - t0) - 0.1, root, amp=0.05 if act3 else 0.04, cf1=1400.0 if act3 else 900.0)
        if extra > 0.12:
            k.one(t0 + 2 * BAR, "worldSN", 0.3, rate=1.1, hp=300.0, room=0.3)
        # stutter into the next flash
        g(t1 - 2 * S16, rep=1, repLen=S16 / 2)
        g(t1 - S16, rep=2, repLen=S16 / 4)
        g(t1 - S16 / 2, rep=3, repLen=S16 / 8)
        g(t1 - 0.004, rep=0)
        if act3 and si in (0, 1):
            g(t0 + BAR, gate=1, gateRate=1.0 / (5 * S16), gateWidth=0.62)
            g(t1 - 2 * S16 - 0.01, gate=0)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, roots1)
    # tape-stop power-down into the Bastion (overrides the last stutter)
    g(T_BASTION - 0.5, rep=0, stop=1, stopDur=0.46)
    g(T_BASTION, stop=0, crush=0.45)
    bastion_core(k, halo_amp=0.016, rumble_amp=0.035)
    for j, tt in enumerate([14.2, 14.95, 15.7, 16.3, 16.75]):
        k.one(tt, f"metal{j + 2}", 0.09 + 0.02 * j, rate=0.45, hp=200.0, wet=0.9, pan=(-0.5 if j % 2 else 0.5))
    t = T_BASTION + 0.375
    j = 0
    while t < T_WARDEN_KILL - 0.08:
        k.s_new(t, "clKickSyn", out=30, amp=0.04 + 0.006 * j, f0=200.0, f1=45.0, sweep=0.05, dec=0.2, click=0.0, drive=3.0)
        t += BEAT
        j += 1
    g(T_WARDEN_KILL, crush=0.0)
    t = T_WARDEN_KILL + S16
    while t < T_DROP2 - 0.04:
        k.s_new(t, "clKickSyn", out=30, amp=0.32, f0=380.0, f1=55.0, sweep=0.04, dec=0.08, click=0.6, drive=4.0)
        t += S16
    g(T_DROP2 - S16, rep=1, repLen=S16 / 4)
    g(T_DROP2 - 0.004, rep=0)
    k.rack(T_DROP2 - 0.01, jpT60=2.6, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, roots3)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.45)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.3)
    # ritual: pounding, then accelerating stutters on the nodes
    k.impact(T_CUT7, 1.15, taiko=False)
    t = T_CUT7
    while t < T_NODES[0] - 0.05:
        skick(t, 1.0, root=38)
        t += BEAT
    drone(T_CUT7, 1.55, "D", amp=0.05, cf1=1600.0)
    for idx, tn in enumerate(T_NODES):
        span = (T_NODES[idx + 1] if idx < 3 else T_VICTORY) - tn
        g(tn, rep=0)
        skick(tn, 1.0, root=[38, 31, 36, 40][idx])
        k.one(tn, f"metal{idx * 2}", 0.36, rate=0.6, hp=250.0, wet=0.7)
        k.one(tn, "worldSN", 0.4, rate=1.0 + 0.05 * idx, hp=250.0, room=0.3)
        k.sigil(tn, [62, 67, 72, 76][idx], amp=0.16, dur=1.4, pan=(-0.4 + 0.27 * idx))
        g(tn + span * 0.45, rep=1 + idx, repLen=S16 / (2 ** idx))
    g(T_VICTORY - 0.004, rep=0)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.16, nz=1.0, cf0=500.0, cf1=12000.0)
    k.rack(T_VICTORY, jpT60=4.0, wetMix=1.1)
    k.impact(T_VICTORY, 1.05, taiko=True)
    skick(T_VICTORY, 1.0, root=33)
    k.s_new(T_VICTORY, "clRumble", out=20, freq=mf(33), amp=0.07, dec=1.2, drive=3.0, verbMix=0.9, room=0.95, lp=160.0, len=1.6)
    drone(T_VICTORY, 0.6, "A", amp=0.06, cf1=2000.0)
    k.halo(T_VICTORY, 0.4, V["A2"], amp=0.07, atk=0.01, rel=2.4, bright=0.5, wetSend=1.2)
    g(31.2, stop=1, stopDur=1.6)          # final power-down under the title
    outro_fade(k)


# ================================================================== cl10 PENTAGRAM PHASE (hypnotic hardgroove)
def club_phase(k):
    star = [33, 38, 43, 36, 40]          # A1 D2 G2 C2 E2 — the pentagram path
    cfm = [1.0, 1.25, 1.5, 1.1, 1.35]
    pads = ["A", "D", "G", "C", "E"]

    def bassline(t0, t1, start_idx, act3):
        n = start_idx
        t = t0
        st = 0
        while t < t1 - 0.03:
            if (st % 16) in (2, 3, 6, 7, 10, 11, 14, 15):
                i = n % 5
                oct_up = 12 if (act3 and n % 5 == 2) else 0
                k.s_new(t, "clAnaBass", out=4, sub=20, wet=10, freq=mf(star[i] + oct_up), dur=S16 * 0.85,
                        amp=0.22 if (st % 4) == 2 else 0.17, cf=(800.0 + (1300.0 if act3 else 700.0)) * cfm[i], cfEnd=190.0,
                        decay=0.07, res=0.35, drive=2.2, subAmp=0.85, pan=0.0, wetSend=0.05, hp=110.0)
                n += 1
            st += 1
            t += S16
        return n

    def toms(tb, bi, act3, gap_end):
        # 3-3-2 tribal tom loop
        for s, key, rate, pan in [(0, "taiko2", 1.0, -0.3), (3, "ohkawaM", 1.0, 0.35), (6, "taiko2", 1.12, 0.2),
                                  (8, "shimeMute", 1.0, -0.4), (11, "ohkawaM", 1.12, 0.4), (14, "taiko2", 0.9, -0.2)]:
            if gap_end and s >= 14:
                continue
            k.one(tb + s * S16, key, 0.26 if act3 else 0.2, rate=rate, hp=120.0, lp=9000.0, pan=pan, room=0.25)

    def bar(tb, root, act3, bi, gap_end=False):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.93) * (1.0 if act3 else 0.88), root=SUBR[root], rumble=0.08)
        offhats(k, tb, 0.42 if act3 else 0.34, skip14=gap_end, rate=1.4)
        toms(tb, bi, act3, gap_end)
        if act3:
            claps(k, tb, 0.5)
            hats16(k, tb, 0.42, skip15=gap_end, key="jazzHH", rate=1.1)
            for s in (1, 5, 9, 13):
                k.one(tb + s * S16, "block", 0.16, rate=0.9, hp=600.0, pan=-0.5, room=0.2)

    def gate_pad5(t0, t1, vkey, amp=0.045, cf=3000.0):
        for i, m in enumerate(V[vkey]):
            k.s_new(t0 + i * 0.002, "clGatePad", out=4, wet=10, freq=mf(m), dur=float(t1 - t0 - 0.06), atk=0.01, rel=0.12,
                    amp=amp, pan=PAN5[i], gateRate=1.0 / (5 * S16), gateWidth=0.5, gateDepth=0.85, cf=cf, wetSend=0.95)

    sigil_intro(k)
    kick_roll(k, T_DROP1, BAR + 2 * BEAT)
    bassline(T_DROP1 - BAR, T_DROP1 - 0.05, 0, False)
    quint_countin(k)
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=6.0)

    seg_count = [0]

    def seg(t0, t1, si, act3):
        extra = (t1 - t0) - 2 * BAR
        rot = seg_count[0] % 5
        seg_count[0] += 1
        root = pads[rot]
        k.impact(t0, 1.0 if si == 0 else 0.85, taiko=True)
        k.sigil(t0, star[rot] + 36, amp=0.2, dur=2.6)
        bar(t0, root, act3, 0)
        bar(t0 + BAR, root, act3, 1, gap_end=(extra <= 0.12))
        bassline(t0, t1 - (0.02 if extra > 0.12 else 0.1), rot, act3)
        gate_pad5(t0, t1, pads[rot], amp=0.05 if act3 else 0.04, cf=4200.0 if act3 else 2600.0)
        if act3:
            # bells ring the star every five sixteenths (5-against-16)
            t = t0
            n = rot
            while t < t1 - 0.1:
                k.sigil(t, star[n % 5] + 36, amp=0.06, dur=1.2, pan=(-0.5 if n % 2 else 0.5), bright=0.6, wet=1.3)
                n += 1
                t += 5 * S16
        if extra > 0.12:
            for r in range(2):
                k.one(t0 + 2 * BAR + r * S16, "taiko2", 0.3 + 0.1 * r, rate=1.15 + 0.1 * r, hp=100.0, room=0.3)
        k.swell(t1 - 0.006, 0.5, V[pads[(rot + 1) % 5]], amp=0.08, nz=0.5)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False)
    bastion_core(k, halo_amp=0.022, rumble_amp=0.05)
    t = T_BASTION + 0.375
    n = 0
    while t < T_WARDEN_KILL - 0.1:
        k.sigil(t, star[n % 5] + 24, amp=0.05 + 0.006 * n, dur=1.4, pan=(-0.4 if n % 2 else 0.4), bright=0.4, wet=1.4)
        n += 1
        t += 5 * S16
    t = T_WARDEN_KILL + S16
    while t < T_DROP2 - 0.04:
        k.s_new(t, "clKickSyn", out=30, amp=0.3, f0=300.0, f1=55.0, sweep=0.04, dec=0.08, click=0.5, drive=2.0)
        t += S16
    k.swell(T_DROP2 - 0.006, 0.36, V["A2"], amp=0.15, nz=0.8, cf0=600.0, cf1=10000.0)
    k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0)
    seg_count[0] = 0
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.55)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.45)
    # ritual: the star is walked out on the nodes
    k.impact(T_CUT7, 1.15, taiko=True)
    k.rack(T_RITUAL_DARK, clFreeze=1.0, jpT60=4.0)
    t = T_CUT7
    while t < T_NODES[0] - 0.05:
        tkick(k, t, 0.95, root=38, rumble=0.08)
        t += BEAT
    bassline(T_CUT7, T_NODES[0] - 0.03, 1, True)
    k.rack(T_NODES[0] - 0.02, clFreeze=0.0)
    for idx, tn in enumerate(T_NODES):
        span = (T_NODES[idx + 1] if idx < 3 else T_VICTORY) - tn
        tkick(k, tn, 1.0, root=star[idx + 1] if idx < 4 else 33, rlen=span - 0.02, rumble=0.12)
        k.sigil(tn, star[(idx + 1) % 5] + 36, amp=0.24, dur=2.0, pan=(-0.4 + 0.27 * idx))
        k.one(tn, "taiko", 0.42 + 0.04 * idx, rate=1.0 + 0.05 * idx, hp=50.0, wet=0.35)
        n_r = [3, 4, 6, 10][idx]
        for rj in range(n_r):
            k.one(tn + 0.03 + rj * ((span - 0.06) / n_r), "shime", 0.18 + 0.03 * idx, rate=1.0 + 0.02 * rj, hp=150.0,
                  pan=(-0.3 if rj % 2 else 0.3), room=0.2)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.18, nz=1.0, cf0=500.0, cf1=12000.0)
    k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
    k.impact(T_VICTORY, 1.25, taiko=True)
    tkick(k, T_VICTORY, 1.1, root=33, rlen=1.6)
    k.halo(T_VICTORY, 0.4, V["A2"], amp=0.09, atk=0.01, rel=2.6, bright=0.55, wetSend=1.2)
    k.sigil(T_VICTORY, 57, amp=0.28, dur=3.6)
    outro_fade(k)


# ================================================================== 120 BPM grid (Detroit / Chicago)
B2 = 0.5          # beat at 120 BPM
S2 = 0.125        # sixteenth at 120 BPM


def seg_beats(t0, t1):
    """Six beats per 3.0 s cut; 3.2 s cuts leave a 0.2 s pre-hit gap."""
    gap = (t1 - t0) - 6 * B2
    return 6, gap


def house_kick(k, t, amp=1.0, f0=180.0, dec=0.42):
    k.s_new(t, "clKickSyn", out=30, amp=0.58 * amp, f0=f0, f1=52.0, sweep=0.055, dec=dec, click=0.3, drive=1.3)
    k.one(t, "k909", 0.26 * amp, hp=35.0, lp=4000.0)
    k.key(t, 0.6, 0.24)


# ================================================================== cl11 MOTOR CITY (Detroit techno)
def club_detroit(k):
    act1 = [("A", "A"), ("F", "G"), ("C", "E")]
    act3 = [("A", "F"), ("F", "G"), ("C", "G")]
    vmap = {"A": "A", "F": "F", "G": "G", "C": "C2", "E": "E", "D": "D"}
    stab_steps = [0, 3, 6, 10, 13, 16, 19, 22]          # syncopated, across a six-beat cut (24 sixteenths)
    bass_steps = [(0, 0), (3, 12), (6, 0), (8, 7), (11, 0), (14, 12), (16, 0), (19, 7), (22, 12)]

    def strings(t, dur, vkey, amp=0.07, bright=0.5):
        k.halo(t, dur, V[vkey], amp=amp, atk=0.5, rel=0.9, bright=min(1.0, bright + 0.15), wetSend=1.0, det=0.07)

    def drums(t0, n_beats, act3, gap):
        for b in range(n_beats):
            tb = t0 + b * B2
            house_kick(k, tb, 1.0 if act3 else 0.9)
            if b % 2 == 1:
                k.one(tb, "clap", 0.5, hp=300.0, lp=11000.0, room=0.35, wet=0.12)
                k.one(tb, "feelSD", 0.3, hp=200.0, lp=9000.0)
            k.one(tb + 2 * S2, "jazzOH", 0.42, rate=1.3, hp=4000.0, lp=15000.0, pan=0.35, dur=0.16)
            for s in range(4):
                k.one(tb + s * S2, "feelHH", (0.52 if s == 2 else 0.32), hp=6000.0, lp=16000.0, pan=(-0.45 if s % 2 else 0.35),
                      dur=0.05)
            if act3:
                for s in (0, 2):
                    k.one(tb + s * S2, "jazzOH", 0.2, rate=1.9, hp=6000.0, lp=16000.0, pan=-0.5, dur=0.25)   # ride
                k.one(tb + 3 * S2, "block", 0.14, rate=1.05, hp=700.0, pan=0.5, room=0.2)
        if gap > 0.1:
            k.one(t0 + n_beats * B2, "clap", 0.32, hp=300.0, room=0.4)
            k.one(t0 + n_beats * B2 + 0.06, "clap", 0.42, rate=1.05, hp=300.0, room=0.4)

    def chord_stabs(t0, vkey1, vkey2, act3):
        for s in stab_steps:
            vk = vkey1 if s < 12 else vkey2
            k.stab(t0 + s * S2, V[vk], amp=0.24 if act3 else 0.2, dec=0.22, cf=3200.0 if act3 else 2400.0, room=0.55, wet=0.35,
                   pan=(-0.25 if s % 2 else 0.25))

    def bassline(t0, r1, r2, amp=0.26):
        for s, off in bass_steps:
            r = SUBR[r1 if s < 12 else r2] + 12
            r = r - 12 if r > 45 else r
            k.s_new(t0 + s * S2, "clAnaBass", out=4, sub=20, wet=10, freq=mf(r + off), dur=S2 * 1.6, amp=amp, cf=900.0,
                    cfEnd=260.0, decay=0.14, res=0.25, drive=1.6, subAmp=0.9, wetSend=0.05, hp=100.0)

    # intro: strings swell from the dark, hats count in through the blackout
    strings(T_BURN, 2.1, "A", amp=0.05, bright=0.3)
    k.sigil(T_SIGIL, 69, amp=0.16, dur=3.0)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    for b in range(4):
        tb = T_DROP1 - 4 * B2 + b * B2
        for s in range(4):
            k.one(tb + s * S2, "feelHH", 0.06 + 0.04 * b + (0.06 if s == 2 else 0.0), hp=6000.0, pan=0.3, dur=0.05)
    k.swell(T_DROP1 - 0.006, 1.2, V["A"], amp=0.1, nz=0.5)
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=5.0)

    def seg(t0, t1, si, act3, prog):
        r1, r2 = prog[si]
        n, gap = seg_beats(t0, t1)
        k.impact(t0, 0.9 if si == 0 else 0.78, taiko=False)
        drums(t0, n, act3, gap)
        chord_stabs(t0, vmap[r1], vmap[r2], act3)
        bassline(t0, r1, r2)
        strings(t0, 1.5 - 0.05, vmap[r1], amp=0.06 if not act3 else 0.075, bright=0.45 if not act3 else 0.6)
        strings(t0 + 1.5, (t1 - t0) - 1.5 - 0.15, vmap[r2], amp=0.06 if not act3 else 0.075, bright=0.5 if not act3 else 0.65)
        nxt = {0: "F", 1: "C2", 2: "E"}[si] if not act3 else {0: "F", 1: "C2", 2: "D"}[si]
        k.swell(t1 - 0.006, 0.45, V[nxt], amp=0.08, nz=0.45)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, act1)
    # Bastion: strings alone in the dark, a Detroit chord memory
    k.rack(T_BASTION, jpT60=4.8, wetMix=0.95)
    strings(T_BASTION, 3.25, "E", amp=0.055, bright=0.25)
    for j, tt in enumerate([14.167, 14.917, 15.667, 16.417]):
        k.stab(tt, V["E"], amp=0.08 + 0.02 * j, dec=0.3, cf=1400.0 + 300.0 * j, room=0.9, wet=0.5)
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=5.5, rate=0.85)
    k.shatter()
    for b in range(3):
        k.one(T_WARDEN_KILL + 0.06 + b * 0.1, "feelHH", 0.15 + 0.05 * b, hp=6000.0, dur=0.05)
    k.swell(T_DROP2 - 0.006, 0.36, V["A2"], amp=0.14, nz=0.8, cf0=600.0, cf1=10000.0)
    k.rack(T_DROP2 - 0.01, jpT60=3.4, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, act3)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.55)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.45)
    # ritual
    k.impact(T_CUT7, 1.0, taiko=True)
    strings(T_CUT7, 1.55, "D", amp=0.07, bright=0.4)
    for b in range(3):
        house_kick(k, T_CUT7 + b * B2, 0.95)
        if b == 1:
            k.one(T_CUT7 + b * B2, "clap", 0.5, hp=300.0, room=0.35)
    for idx, tn in enumerate(T_NODES):
        span = (T_NODES[idx + 1] if idx < 3 else T_VICTORY) - tn
        house_kick(k, tn, 1.0)
        k.stab(tn, [n + 2 * idx for n in V["D"]], amp=0.26, dec=0.35, cf=2600.0 + 500.0 * idx, room=0.6, wet=0.4)
        k.sub(tn, span - 0.02, [38, 31, 36, 40][idx], amp=0.26, rel=0.03)
        k.sigil(tn, [62, 67, 72, 76][idx], amp=0.16, dur=1.6, pan=(-0.4 + 0.27 * idx))
        n_r = [2, 3, 4, 6][idx]
        for rj in range(n_r):
            k.one(tn + 0.04 + rj * ((span - 0.07) / n_r), "clap", 0.22 + 0.05 * idx, rate=1.0 + 0.03 * rj, hp=300.0, room=0.3)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.16, nz=0.9, cf0=500.0, cf1=12000.0)
    k.rack(T_VICTORY, jpT60=4.6, wetMix=1.15)
    k.impact(T_VICTORY, 1.15, taiko=True)
    house_kick(k, T_VICTORY, 1.1)
    k.stab(T_VICTORY, V["A2"], amp=0.3, dec=0.8, cf=3400.0, room=0.8, wet=0.6)
    strings(T_VICTORY, 0.5, "A2", amp=0.08, bright=0.6)
    k.sub(T_VICTORY, 0.35, 33, amp=0.34, rel=1.6)
    outro_fade(k)


# ================================================================== cl12 JACKIN' RITUAL (Chicago house)
def club_chicago(k):
    act1 = [("A", "A"), ("F", "G"), ("C", "E")]
    act3 = [("A", "F"), ("C", "G"), ("F", "E")]
    vmap = {"A": "A", "F": "F", "G": "G", "C": "C", "E": "E", "D": "D"}
    SW = 0.026                                    # 16th swing (~60%)
    ep_steps = [0, 3, 6, 10, 14, 16, 19, 22]
    organ_pat = [(0, 0), (2, 12), (3, 0), (6, 12), (8, 0), (10, 12), (11, 0), (14, 12),
                 (16, 0), (18, 12), (19, 0), (22, 12)]

    def sw(t, s):
        return t + (SW if s % 2 == 1 else 0.0)

    def drums(t0, n_beats, act3, gap):
        for b in range(n_beats):
            tb = t0 + b * B2
            house_kick(k, tb, 1.0 if act3 else 0.9, f0=160.0, dec=0.38)
            k.one(tb, "jazzBD", 0.22, hp=35.0, lp=3000.0)
            if b % 2 == 1:
                k.one(tb, "clap", 0.55, hp=280.0, lp=11000.0, room=0.3, wet=0.1)
                k.one(tb + 0.008, "clap2", 0.35, hp=350.0, lp=12000.0, room=0.3, pan=-0.12)
            k.one(sw(tb + 2 * S2, 2), "jazzOH", 0.44, rate=1.15, hp=3500.0, lp=14000.0, pan=0.3, dur=0.2)
            for s in range(4):
                k.one(sw(tb + s * S2, s), "feelHH2", 0.12 if s % 2 else 0.18, rate=1.3, hp=7000.0, lp=16000.0, pan=0.45, dur=0.05)
            for s in range(4):
                if s == 2:
                    continue
                k.one(sw(tb + s * S2, s), "jazzHH", 0.44 if s == 0 else 0.32, rate=1.05, hp=5000.0, lp=15000.0,
                      pan=(-0.3 if s % 2 else 0.2), dur=0.05)
            if act3:
                k.one(sw(tb + 3 * S2, 3), "block", 0.16, rate=1.0, hp=700.0, pan=0.5, room=0.2)
                k.one(sw(tb + 1 * S2, 1), "shimeMute", 0.12, rate=1.3, hp=300.0, pan=-0.5, room=0.2)
        if gap > 0.1:
            k.one(t0 + n_beats * B2, "clap", 0.3, hp=300.0, room=0.4)
            k.one(t0 + n_beats * B2 + 0.07, "clap", 0.42, rate=1.06, hp=300.0, room=0.4)

    def ep(t0, vkey1, vkey2, act3):
        for s in ep_steps:
            vk = vkey1 if s < 12 else vkey2
            notes = V[vk][1:] if not act3 else V[vk]
            for i, m in enumerate(notes):
                k.s_new(sw(t0 + s * S2, s) + i * 0.004, "clEP", out=4, wet=10, freq=mf(m), amp=(0.07 if act3 else 0.06),
                        dur=0.22 if s not in (0, 16) else 0.5, pan=PAN5[i] * 0.8, wetSend=0.45, bright=0.6 if act3 else 0.45)

    def organ_bass(t0, r1, r2, amp=0.2):
        for s, off in organ_pat:
            r = SUBR[r1 if s < 12 else r2] + 12
            r = r - 12 if r > 45 else r
            k.s_new(sw(t0 + s * S2, s), "clOrgan", out=4, wet=10, freq=mf(r + off), dur=S2 * 1.4, amp=amp * (1.0 if off == 0 else 0.75),
                    pan=0.0, wetSend=0.08, click=0.25, bright=0.5)
            if off == 0:
                k.sub(sw(t0 + s * S2, s), S2 * 1.6, SUBR[r1 if s < 12 else r2], amp=0.2, rel=0.05)

    def breath_chops(t0, n_beats):
        for b in range(1, n_beats, 2):
            k.one(t0 + b * B2 + 2 * S2 + SW, "breath", 3.5, rate=1.18, hp=400.0, lp=12000.0, pan=0.35, dur=0.09, room=0.25)

    # intro: EP chord at the sigil, filtered jack building through the blackout
    k.sigil(T_TITLE_FULL, 69, amp=0.14, dur=3.0)
    for i, m in enumerate(V["A"]):
        k.s_new(T_SIGIL + i * 0.03, "clEP", out=4, wet=10, freq=mf(m), amp=0.06, dur=1.4, pan=PAN5[i], wetSend=0.9, bright=0.5)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.2, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    for b in range(4):
        tb = T_DROP1 - 4 * B2 + b * B2
        k.s_new(tb, "clKickSyn", out=30, amp=0.12 + 0.06 * b, f0=160.0, f1=52.0, sweep=0.055, dec=0.3, click=0.1, drive=1.2)
        for s in range(4):
            k.one(sw(tb + s * S2, s), "jazzHH", 0.05 + 0.03 * b, rate=1.05, hp=7000.0, pan=0.2, dur=0.05)
    k.swell(T_DROP1 - 0.006, 1.0, V["A"], amp=0.09, nz=0.5)
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=5.0)

    def seg(t0, t1, si, act3, prog):
        r1, r2 = prog[si]
        n, gap = seg_beats(t0, t1)
        k.impact(t0, 0.85 if si == 0 else 0.72, taiko=False)
        drums(t0, n, act3, gap)
        ep(t0, vmap[r1], vmap[r2], act3)
        organ_bass(t0, r1, r2, amp=0.2 if act3 else 0.17)
        if act3:
            breath_chops(t0, n)
            k.halo(t0, (t1 - t0) - 0.15, [n_ + 12 for n_ in V[vmap[r1]][2:]], amp=0.035, atk=0.4, rel=0.5, bright=0.55, wetSend=1.1)
        nxt = {0: "F", 1: "C", 2: "E"}[si] if not act3 else {0: "C", 1: "F", 2: "D"}[si]
        k.swell(t1 - 0.006, 0.4, V[nxt], amp=0.07, nz=0.45)

    for si, (t0, t1) in enumerate(ACT1):
        seg(t0, t1, si, False, act1)
    # Bastion: a lone EP in a big room
    k.rack(T_BASTION, jpT60=4.8, wetMix=0.95)
    for j, tt in enumerate([13.75, 14.75, 15.75]):
        for i, m in enumerate(V["E"]):
            k.s_new(tt + i * 0.03, "clEP", out=4, wet=10, freq=mf(m), amp=0.026, dur=0.9, pan=PAN5[i], wetSend=1.2, bright=0.35)
    k.sub(T_BASTION, 3.2, 28, amp=0.05, atk=0.6, rel=0.1)
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=5.0, rate=0.85)
    k.shatter()
    for b in range(3):
        k.one(T_WARDEN_KILL + 0.08 + b * 0.1, "clap", 0.2 + 0.08 * b, hp=300.0, room=0.3)
    k.swell(T_DROP2 - 0.006, 0.36, V["A2"], amp=0.13, nz=0.8, cf0=600.0, cf1=10000.0)
    k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)
    for si, (t0, t1) in enumerate(ACT3):
        seg(t0, t1, si, True, act3)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.5)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.35)
    # ritual
    k.impact(T_CUT7, 0.95, taiko=True)
    for b in range(3):
        house_kick(k, T_CUT7 + b * B2, 0.95, f0=160.0, dec=0.38)
        if b == 1:
            k.one(T_CUT7 + b * B2, "clap", 0.5, hp=300.0, room=0.3)
    for i, m in enumerate(V["D"]):
        k.s_new(T_CUT7 + i * 0.004, "clEP", out=4, wet=10, freq=mf(m), amp=0.06, dur=1.3, pan=PAN5[i], wetSend=0.8, bright=0.5)
    for idx, tn in enumerate(T_NODES):
        span = (T_NODES[idx + 1] if idx < 3 else T_VICTORY) - tn
        house_kick(k, tn, 1.0, f0=160.0)
        for i, m in enumerate([n_ + 2 * idx for n_ in V["D"]]):
            k.s_new(tn + i * 0.004, "clEP", out=4, wet=10, freq=mf(m), amp=0.065, dur=span * 0.8, pan=PAN5[i], wetSend=0.6, bright=0.6)
        k.sub(tn, span - 0.02, [38, 31, 36, 40][idx], amp=0.24, rel=0.03)
        n_r = [2, 3, 4, 6][idx]
        for rj in range(n_r):
            k.one(tn + 0.04 + rj * ((span - 0.07) / n_r), "clap", 0.22 + 0.05 * idx, rate=1.0 + 0.03 * rj, hp=300.0, room=0.3)
    k.swell(T_VICTORY - 0.006, T_VICTORY - T_RUSH + 0.15, V["A2"], amp=0.15, nz=0.9, cf0=500.0, cf1=12000.0)
    k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
    k.impact(T_VICTORY, 1.1, taiko=True)
    house_kick(k, T_VICTORY, 1.1, f0=160.0)
    for i, m in enumerate(V["A2"] + [81]):
        k.s_new(T_VICTORY + i * 0.004, "clEP", out=4, wet=10, freq=mf(m), amp=0.075, dur=2.0, pan=PAN5[i % 5], wetSend=1.0, bright=0.65)
    k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.6)
    outro_fade(k)


CLUB = {
    "cl8": ("CL8 — CATHEDRAL RUMBLE (hard techno × SIGIL halo × breaks)", club_cathedral,
            {"jpT60": 3.6, "width": 1.35, "duckDepth": 0.55, "roomGain": 0.8, "ghFb": 0.5, "clMix": 0.5, "clDens": 0.55,
             "musicGain": 2.6, "bassGain": 0.8}),
    "cl9": ("CL9 — SCHRANZ WARDEN (industrial hard techno × master glitch rig)", club_schranz,
            {"jpT60": 2.6, "width": 1.3, "duckDepth": 0.6, "roomGain": 0.6, "ghFb": 0.4, "clMix": 0.3, "musicGain": 2.4,
             "bassGain": 0.8}),
    "cl10": ("CL10 — PENTAGRAM PHASE (hypnotic hardgroove × 5-note star bassline)", club_phase,
             {"jpT60": 3.0, "width": 1.4, "duckDepth": 0.5, "roomGain": 0.7, "ghFb": 0.45, "clMix": 0.45, "musicGain": 2.6,
              "bassGain": 0.85}),
    "cl11": ("CL11 — MOTOR CITY (Detroit techno × pentagram strings, 120 BPM)", club_detroit,
             {"jpT60": 3.4, "width": 1.5, "duckDepth": 0.45, "roomGain": 0.6, "ghFb": 0.4, "ghDelay": 0.375, "clMix": 0.45,
              "musicGain": 2.6, "bassGain": 0.8}),
    "cl12": ("CL12 — JACKIN' RITUAL (Chicago house × FM EP × organ bass, 120 BPM)", club_chicago,
             {"jpT60": 2.8, "width": 1.3, "duckDepth": 0.5, "roomGain": 0.5, "ghFb": 0.35, "ghDelay": 0.375, "clMix": 0.35,
              "musicGain": 2.6, "bassGain": 0.85}),
}


def render(vid):
    title, fn, rk = CLUB[vid]
    k = Kit({"id": vid, "title": title, "rack": rk})
    k.extra_defs = CLUB_DEFS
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
        r1 = subprocess.run([base.SCLANG, "-l", base.SCLANG_CONF, scd], stdin=subprocess.DEVNULL, capture_output=True, text=True,
                            timeout=90, env=env)
    except subprocess.TimeoutExpired:
        return vid, False, "sclang timed out (likely a SynthDef parse error)"
    if not os.path.exists(osc):
        return vid, False, f"sclang rc={r1.returncode}\n{r1.stdout[-2000:]}\n{r1.stderr[-800:]}"
    r2 = subprocess.run([base.SCSYNTH, "-N", osc, "_", raw, str(base.SR), "WAV", "float", "-o", "2", "-m", "262144", "-w", "1024",
                         "-U", base.UGEN_PATHS], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=300)
    sz = os.path.getsize(raw) if os.path.exists(raw) else 0
    if sz < 10_000_000:
        return vid, False, f"scsynth rc={r2.returncode} raw={sz}\n{r2.stdout[-800:]}\n{r2.stderr[-800:]}"
    warn = [ln for ln in r2.stdout.splitlines() if "FAILURE" in ln or "mismatch" in ln or "not found" in ln]
    tone = {"cl11": (1.5, 2.0), "cl12": (2.0, 2.5), "cl10": (0.0, 1.0)}.get(vid, (-1.5, 0.0))
    base.master(raw, wav, mp3, hs_gain=tone[0], pres_gain=tone[1])
    return vid, True, f"{title} -> {mp3} (bufs={len(k.bufs)}, events={len(k.events)}){' WARN ' + str(warn[:3]) if warn else ''}"


def main():
    vids = sys.argv[1:] or list(CLUB.keys())
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
