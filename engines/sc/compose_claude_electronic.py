#!/usr/bin/env python3
"""
Rihwan House — Claude line, ELECTRONIC: three cue-locked tracks drawn from the electronic music the owner
listens to most (cl39..cl41), in the same 36.6 s trailer-cue shape as cl1..cl38 so song mode can turn each
into a full song.

  cl39  ATMOS      atmospheric jungle: chopped Amen with ghost edits, rolling sub, glossy pad wash and a
                   wordless "ah" choir, a two-step garage cut in Act I (optic core / Lone / Sewerslvt lineage)
  cl40  AIRGLOW    dream rave-house: four-on-the-floor + swung hats, M1-style organ bass, soft 9th chords,
                   rave-break layer and piano stabs in Act III (Lone / KAYTRANADA / Floating Points lineage)
  cl41  TAPE GARDEN  warm IDM: 80 BPM halftime groove, tape-wobbled pads and a dark electric piano, glitch
                   edits kept to the drums, then a 160 double-time Amen peak (Sweet Trip / Boards of Canada /
                   Casker lineage)

Rules kept from the owner's feedback: no high interjections (no bells, chimes, ticks, zaps, FM chatter, glass
shatters), lush wet space, breakdowns well under the peak, upbeat tempo (all on the 160 grid; cl41's
halftime is the 80 feel of that grid).

Usage:  python engines/sc/compose_claude_electronic.py          # renders cl39..cl41
        python engines/sc/compose_claude_electronic.py cl40
"""
import os
import sys
import random
import concurrent.futures

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose_claude_sigil as base  # noqa: E402
from compose_claude_sigil import (mf, PAN5, BEAT, S16, BAR,  # noqa: E402
                                  T_TITLE_FULL, T_SIGIL, T_PORTAL, T_DROP1, T_BASTION,
                                  T_WARDEN_KILL, T_DROP2, T_CUT7, T_RITUAL_DARK, T_VICTORY)
import compose_claude_worlds as worlds  # noqa: E402
from compose_claude_worlds import ACT1, ACT3, BREAK_SLICES  # noqa: E402
from compose_claude_club import tkick, kick_roll  # noqa: E402
from compose_claude_groove import filt, glitch, hkick, clap, ep, organ, build_roll  # noqa: E402
import compose_claude_sigil2 as s2  # noqa: E402  (registers angel / amen-cut samples, SIGIL2_DEFS, render plumbing)
from compose_claude_sigil2 import (choir, angel, b808, drone, low_boom, body, brk_bar, seg_drums, snare_fill,  # noqa: E402
                                   bars_of, victory_core)

SW = 0.014   # swing: odd sixteenths late by 14 ms (house and garage cuts)


# ================================================================== new SynthDefs (cl* namespace)
ELEC_DEFS = r'''
SynthDef(\clTapePad, { |out=4, wet=10, freq=220, dur=3, atk=0.4, rel=1.2, amp=0.08, pan=0, wow=0.18, wowRate=0.35,
    flut=0.035, cf=1800, wetSend=0.6, det=0.09|
    var env, wob, sig;
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.01), rel, 1, [2, 0, -3]), doneAction: 2);
    wob = ((SinOsc.kr(wowRate, Rand(0, 6.28)) * wow) + (LFNoise2.kr(6) * flut)).midiratio;
    sig = Mix([LFTri.ar(freq * wob), LFTri.ar(freq * wob * det.midiratio) * 0.7,
        VarSaw.ar(freq * wob * (det.neg).midiratio, 0, 0.4) * 0.35]) * 0.4;
    sig = LPF.ar(sig, cf);
    sig = (sig * 1.4).tanh * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig * 0.7);
    Out.ar(wet, sig * wetSend);
}).asBytes;
'''


# ================================================================== shared helpers
def tape_pad(k, t, dur, notes, amp=0.07, atk=0.5, rel=1.2, wow=0.18, cf=1800.0, wet=0.6):
    for i, m in enumerate(notes):
        k.s_new(t + i * 0.005, "clTapePad", out=4, wet=10, freq=mf(m), dur=float(dur), atk=float(atk), rel=float(rel),
                amp=float(amp), pan=PAN5[i % 5] * 0.8, wow=float(wow), cf=float(cf), wetSend=float(wet))


def swung_hats(k, tb, te, amp=0.26, key="feelHH2", steps=None, sw=SW, rate=1.2, lp=15000.0):
    for s in (range(16) if steps is None else steps):
        t = tb + s * S16 + (sw if s % 2 else 0.0)
        if t >= te - 0.04:
            break
        k.one(t, key, amp * (1.0 if s % 4 == 2 else (0.75 if s % 2 == 0 else 0.55)), rate=rate, hp=6000.0, lp=lp,
              pan=(-0.38 if s % 2 else 0.28), dur=0.05)


def exit_lull(k, swell_notes, rk_drop, sub_root=28, sub_amp=0.26):
    """Bastion -> Act III without the glass shatter: breath, low sub, chord swell, rack back up."""
    k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=7.5, rate=0.85)
    k.s_new(T_WARDEN_KILL, "clImpact", out=30, wet=10, amp=0.3, f0=90.0, f1=31.0, boomDur=0.36, noiseAmp=0.12,
            wetSend=0.6, bright=2600.0)
    k.sub(T_WARDEN_KILL, T_DROP2 - T_WARDEN_KILL - 0.02, sub_root, amp=sub_amp, rel=0.02)
    k.swell(T_DROP2 - 0.006, 0.36, swell_notes, amp=0.13, nz=0.7, cf0=600.0, cf1=8000.0)
    k.rack(T_DROP2 - 0.01, **rk_drop)


def lull_core(k, jp=4.8, drone_root=28, drone_amp=0.07):
    k.rack(T_BASTION, clFreeze=0.0, clDens=0.45, jpT60=jp, wetMix=0.95)
    low_boom(k, T_BASTION, amp=0.18, f0=70.0, f1=30.0, dur=0.9)
    drone(k, T_BASTION, drone_root, 3.25, amp=drone_amp, atk=0.6, rel=0.1, wet=0.5)
    k.rack(T_BASTION + 0.9, clFreeze=1.0)
    k.rack(15.70, clFreeze=0.0)


# ================================================================== cl39  ATMOS  (atmospheric jungle)
CH39 = {"Fmaj7": [53, 57, 60, 64, 69], "Em7": [52, 55, 59, 62, 67], "Dm9": [50, 53, 57, 60, 64],
        "Cmaj7": [52, 55, 59, 60, 64], "Bbmaj7": [50, 53, 57, 58, 62], "Am9": [48, 52, 55, 59, 60],
        "Gm9": [50, 53, 57, 58, 62], "A": [49, 52, 57, 61, 64]}
RT39 = {"Fmaj7": 29, "Em7": 28, "Dm9": 38, "Cmaj7": 36, "Bbmaj7": 34, "Am9": 33, "Gm9": 31, "A": 33}
ROLL39 = [(0, 6, 0), (6, 2, 7), (8, 4, 12), (12, 4, 0)]


def k39(k, t, amp):
    k.one(t, "jazzBD", 0.44 * amp, hp=30.0, lp=6000.0, dur=0.35)
    k.one(t, "k909", 0.16 * amp, hp=38.0, lp=2600.0, dur=0.3)
    k.key(t, 0.75, 0.2)


def s39(k, t, amp, act3):
    k.chop(t, "amen", 12, S16 * 1.8, 0.95 * amp, room=0.3, hp=150.0)
    k.one(t, "feelSD", 0.26 * amp, hp=170.0, lp=9500.0, room=0.35)
    if act3:
        k.one(t + 0.004, "clap2", 0.22 * amp, hp=320.0, lp=11000.0, room=0.5, wet=0.1)
    k.key(t, 0.3, 0.1)


def h39(k, t0, act3, gap_end):
    if act3:
        swung_hats(k, t0, t0 + BAR - (0.1 if gap_end else 0.0), amp=0.2, sw=0.006)
    else:
        for s in (2, 6, 10, 14):
            k.one(t0 + s * S16, "jazzHH", 0.24, rate=1.05, hp=4500.0, lp=14000.0, pan=0.25, dur=0.06)


P39 = dict(brk="amen", ghost="rawcln", amp=1.0, prob1=0.16, prob3=0.30, kick=k39, snare=s39, hats=h39,
           kicks=[0, 10], kicks_b3=[0, 7, 10], ghostAmp=0.2, pickup_idx=12, seed=39, lp=13000.0)


def roll_sub(k, tb, te, root, amp=0.36, prev=None, pattern=ROLL39, body_amp=0.04):
    for i, (s, n, o) in enumerate(pattern):
        t = tb + s * S16
        if t >= te - 0.03:
            break
        last = i == len(pattern) - 1
        d = min((te - t) if last else n * S16, te - t) - 0.02
        k.sub(t, d, root + o, amp=amp * (0.82 if o else 1.0), glide_from=prev)
        body(k, t, d, root + 12 + o, amp=body_amp, cf=300.0)
        prev = root + o
    return prev


def pad_wash(k, tb, dur, chord, amp=0.06, choir_amp=0.12, vowel=(0.3, 0.8), atk=0.25):
    """Glossy two-layer pad: detuned halo wash + low formant choir, both mostly wet."""
    notes = CH39[chord]
    k.halo(tb, dur, notes, amp=amp, atk=atk, rel=0.9, bright=0.42, wetSend=1.0, det=0.16)
    choir(k, tb, dur, notes[:4], amp=choir_amp, atk=atk + 0.1, rel=0.7, v0=vowel[0], v1=vowel[1], vt=0.6, lp=3800.0,
          wet=0.9, breath=0.04)


def two_step_bar(k, tb, te, gap_end=False):
    """Garage cut: shuffled kick (0, 7, 10), snares on 2 and 4, swung hats, Amen slices as a quiet texture."""
    for s in (0, 7, 10):
        if tb + s * S16 < te - 0.05:
            k39(k, tb + s * S16 + (SW if s % 2 else 0.0), 1.0 if s == 0 else 0.78)
    for s in (4, 12):
        s39(k, tb + s * S16, 0.92, False)
    for s in (3, 6, 9, 11, 14, 15):
        t = tb + s * S16 + (SW if s % 2 else 0.0)
        if t < te - 0.05:
            k.chop(t, "amen", (s * 3) % 48, S16 * 0.9, 0.34 if s % 2 else 0.42, room=0.08, hp=380.0, lp=11000.0,
                   pan=(-0.2 if s % 2 else 0.2))
    swung_hats(k, tb, te - (0.1 if gap_end else 0.0), amp=0.24, steps=(1, 2, 5, 6, 9, 10, 13, 14))


def track_atmos(k):
    P = P39
    # ---- intro: the wash fades up through a closed filter, choir breathes, Amen teaser under an LPF
    filt(k, 0.01, lpf=900.0, lt=0.05)
    pad_wash(k, T_TITLE_FULL, 2.2, "Fmaj7", amp=0.05, choir_amp=0.08, vowel=(0.05, 0.5), atk=1.0)
    angel(k, T_SIGIL, 57, 1.8, amp=0.07, atk=0.6, rel=0.9)
    low_boom(k, T_PORTAL, amp=0.14)
    pad_wash(k, 2.55, 1.85, "Em7", amp=0.05, choir_amp=0.08, vowel=(0.2, 0.6), atk=0.8)
    for st in range(16):
        tt = 2.55 + 0.4 + st * S16
        if tt >= T_DROP1 - 0.1:
            break
        if st % 2 == 0 or st in (7, 11):
            k.chop(tt, "amen", st, S16, 0.42 + 0.02 * st, room=0.1, hp=200.0)
    filt(k, 2.6, lpf=18000.0, lt=T_DROP1 - 2.6)
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=7.0, rate=0.92)
    snare_fill(k, T_DROP1, 6, "amen", amp0=0.12, amp1=0.55, rate1=1.08)

    # ---- Act I: cut 1 rolling jungle, cut 2 two-step garage, cut 3 rolling with more edits
    prog1 = [("Fmaj7", "Em7"), ("Dm9", "Cmaj7"), ("Bbmaj7", "Am9")]
    nxt1 = ["Dm9", "Bbmaj7", "Gm9"]
    prev = None
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 0.9 if si == 0 else 0.7, crash=(si == 0))
        bars = bars_of(t0, t1)
        if si == 1:
            for bi, (tb, te) in enumerate(bars):
                two_step_bar(k, tb, te, gap_end=(bi == 1))
        else:
            seg_drums(k, t0, t1, P, act3=False)
        for bi, (tb, te) in enumerate(bars):
            c = prog1[si][bi]
            pad_wash(k, tb, (te - tb) - 0.05, c, amp=0.058, choir_amp=0.12, vowel=((0.25, 0.75) if bi == 0 else (0.6, 0.85)))
            prev = roll_sub(k, tb, te, RT39[c], amp=0.36, prev=prev,
                            pattern=(ROLL39 if si != 1 else [(0, 7, 0), (7, 3, 0), (10, 6, 7)]))
        angel(k, t0, CH39[prog1[si][0]][2], (t1 - t0) - 0.1, amp=0.055, atk=0.25, rel=0.5)
        k.swell(t1 - 0.006, 0.5, CH39[nxt1[si]], amp=0.075, nz=0.45)

    # ---- lull: frozen wash, the choir alone, sub drone; snare build into Act III
    lull_core(k, drone_root=31, drone_amp=0.05)
    pad_wash(k, T_BASTION + 0.02, 2.2, "Gm9", amp=0.03, choir_amp=0.07, vowel=(0.1, 0.4), atk=0.9)
    choir(k, 15.8, T_WARDEN_KILL - 15.8, CH39["A"][:4], amp=0.06, atk=0.9, rel=0.05, v0=0.1, v1=0.95, vt=1.0, lp=4200.0)
    filt(k, 15.9, hpf=260.0, ht=T_WARDEN_KILL - 15.9)
    snare_fill(k, T_WARDEN_KILL - 0.02, 10, "amen", amp0=0.08, amp1=0.5, rate1=1.12)
    filt(k, T_WARDEN_KILL + 0.01, hpf=15.0, ht=0.05)
    exit_lull(k, CH39["Fmaj7"], dict(jpT60=4.2, wetMix=1.0, clDens=0.6, width=1.4), sub_root=33)

    # ---- Act III: full Amen edits, 16th hats, choir opens wider, ratchet into the ritual
    prog3 = [("Fmaj7", "Em7"), ("Dm9", "Cmaj7"), ("Bbmaj7", "A")]
    nxt3 = ["Dm9", "Bbmaj7", "Dm9"]
    prev = None
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 1.0 if si == 0 else 0.8, crash=(si != 1))
        seg_drums(k, t0, t1, P, act3=True, ratchet=(si == 2))
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog3[si][bi]
            pad_wash(k, tb, (te - tb) - 0.05, c, amp=0.066, choir_amp=0.14, vowel=((0.3, 0.9) if bi == 0 else (0.7, 0.95)),
                     atk=0.12)
            prev = roll_sub(k, tb, te, RT39[c], amp=0.38, prev=prev)
        angel(k, t0, CH39[prog3[si][0]][2], (t1 - t0) - 0.1, amp=0.065, atk=0.15, rel=0.5)
        k.swell(t1 - 0.006, 0.5, CH39[nxt3[si]], amp=0.085, nz=0.5)

    # ---- ritual: the groove itself keeps rolling under a closing filter, no pitched node pings
    k.rack(T_RITUAL_DARK, jpT60=4.8)
    filt(k, T_CUT7 + 0.4, lpf=2200.0, lt=1.6)
    seg_drums(k, T_CUT7, T_VICTORY, P, act3=True)
    for bi, (tb, te) in enumerate(bars_of(T_CUT7, T_VICTORY)):
        c = ["Dm9", "Gm9"][bi]
        pad_wash(k, tb, (te - tb) - 0.05, c, amp=0.06, choir_amp=0.13, vowel=(0.5, 0.9), atk=0.1)
        prev = roll_sub(k, tb, te, RT39[c], amp=0.36, prev=prev)
    k.swell(T_VICTORY - 0.006, 0.6, CH39["A"], amp=0.12, nz=0.8, cf0=500.0, cf1=9000.0)
    filt(k, T_VICTORY - 0.02, lpf=18000.0, lt=0.05)

    # ---- landing: A major wash, sub, one low hit
    victory_core(k, big=1.0)
    k39(k, T_VICTORY, 1.1)
    pad_wash(k, T_VICTORY, 0.6, "A", amp=0.07, choir_amp=0.15, vowel=(0.9, 0.95), atk=0.02)
    angel(k, T_VICTORY, 57, 2.4, amp=0.11, atk=0.02, rel=1.4)
    k.sub(T_VICTORY, 0.4, 33, amp=0.4, rel=1.6)


# ================================================================== cl40  AIRGLOW  (dream rave-house)
CH40 = {"Am9": [57, 60, 64, 67, 71], "Fmaj9": [53, 57, 60, 64, 67], "Cmaj9": [52, 55, 59, 60, 62],
        "G6": [55, 59, 62, 64], "Dm9": [53, 57, 60, 62, 64], "Em7": [55, 59, 62, 64], "E7": [56, 59, 62, 64]}
RT40 = {"Am9": 33, "Fmaj9": 29, "Cmaj9": 36, "G6": 31, "Dm9": 38, "Em7": 40, "E7": 40}
# M1-style organ bass: (step, length in steps, interval)
OBASS = [(0, 2, 0), (3, 1, 0), (6, 2, 12), (8, 2, 0), (11, 1, 7), (14, 2, 12)]


def org_bass(k, tb, te, root, amp=0.11, sub_amp=0.24):
    for s, n, o in OBASS:
        t = tb + s * S16 + (SW if s % 2 else 0.0)
        if t >= te - 0.04:
            break
        d = n * S16 * 0.85
        organ(k, t, [root + 12 + o], dur=d, amp=amp * 1.3, bright=0.55, wet=0.12)
        k.sub(t, d, root + o, amp=sub_amp * (0.75 if o else 1.0), atk=0.004, rel=0.04)


def house_bar(k, tb, te, act3, gap_end=False, kick_amp=1.0):
    for b in range(4):
        t = tb + b * BEAT
        if t >= te - 0.05:
            break
        hkick(k, t, kick_amp * (1.0 if b == 0 else 0.94), f0=200.0, dec=0.32, drive=1.7, layer=0.26)
    for s in (4, 12):
        clap(k, tb + s * S16, 0.5 if act3 else 0.44)
    for s in (2, 6, 10, 14):
        if gap_end and s == 14:
            continue
        k.one(tb + s * S16, "jazzOH", 0.24 if act3 else 0.2, rate=1.3, hp=5000.0, lp=14500.0, pan=0.25, dur=0.11)
    swung_hats(k, tb, te - (0.1 if gap_end else 0.0), amp=(0.22 if act3 else 0.15),
               steps=(None if act3 else (1, 3, 5, 7, 9, 11, 13, 15)))


def _rave_snare(k, t, amp, act3):
    k.chop(t, "amen", 12, S16 * 1.5, 0.5 * amp, room=0.25, hp=320.0)


_nokick = lambda k, t, a: None  # noqa: E731
P40 = dict(brk="amen", amp=0.5, prob1=0.12, prob3=0.28, kick=_nokick, snare=_rave_snare, hats=None, kicks=[], kicks_b3=[],
           hp=330.0, a1=0.75, seed=40, lp=12000.0)


def rave_layer(k, t0, t1, act3):
    seg_drums(k, t0, t1, dict(P40, amp=(0.55 if act3 else 0.38)), act3=act3)


def dream_chords(k, tb, te, chord, act3, bi):
    notes = CH40[chord]
    k.halo(tb, (te - tb) - 0.05, notes, amp=(0.085 if act3 else 0.075), atk=0.18, rel=0.8, bright=0.5, wetSend=0.95,
           det=0.14)
    ep(k, tb, notes[:4], dur=0.9, amp=0.085, bright=0.35, wet=0.5)
    steps = (3, 6, 11) if act3 else ((6,) if bi == 0 else (3, 11))
    for s in steps:
        k.stab(tb + s * S16 + (SW if s % 2 else 0.0), notes[:5], amp=(0.1 if act3 else 0.08), dec=0.2, cf=2000.0,
               room=0.8, wet=0.4, pan=(-0.2 if s % 2 else 0.2))


def track_airglow(k):
    # ---- intro: soft 9ths through a closed filter, organ bass alone, kick roll into the drop
    filt(k, 0.01, lpf=700.0, lt=0.05)
    k.halo(T_TITLE_FULL, 2.2, CH40["Am9"], amp=0.05, atk=1.0, rel=0.6, bright=0.35, wetSend=1.1)
    low_boom(k, T_PORTAL, amp=0.12)
    k.halo(2.5, 1.9, CH40["Fmaj9"], amp=0.045, atk=0.8, rel=0.2, bright=0.35, wetSend=1.0)
    org_bass(k, 2.5 + 0.47, T_DROP1, 29, amp=0.08, sub_amp=0.16)
    filt(k, 2.5, lpf=18000.0, lt=T_DROP1 - 2.5)
    kick_roll(k, T_DROP1 - 0.01, 1.5, amp0=0.04, amp1=0.2, f0=260.0, drive=1.6)
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=6.5, rate=0.95)

    # ---- Act I: the house groove, organ bass, 9ths; the rave break creeps in on cut 3
    prog1 = [("Am9", "Fmaj9"), ("Cmaj9", "G6"), ("Am9", "Em7")]
    nxt1 = ["Cmaj9", "Am9", "Fmaj9"]
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 0.75 if si == 0 else 0.6, taiko=False, crash=(si == 0))
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog1[si][bi]
            house_bar(k, tb, te, False, gap_end=(bi == 1 and te - tb <= BAR + 0.12))
            org_bass(k, tb, te, RT40[c], amp=0.1, sub_amp=0.18)
            dream_chords(k, tb, te, c, False, bi)
        if si == 2:
            rave_layer(k, t0, t1, False)
        k.swell(t1 - 0.006, 0.5, CH40[nxt1[si]], amp=0.07, nz=0.45)

    # ---- lull: kick out, the chords hang in the freeze, organ chords swell, clap roll under a rising HPF
    lull_core(k, jp=4.4, drone_root=29, drone_amp=0.05)
    k.halo(T_BASTION + 0.02, 2.3, CH40["Fmaj9"], amp=0.032, atk=0.8, rel=0.6, bright=0.3, wetSend=1.1)
    organ(k, T_BASTION + 0.75, CH40["Fmaj9"][:4], dur=1.4, amp=0.035, bright=0.35, wet=0.6)
    organ(k, 15.25, CH40["G6"], dur=1.4, amp=0.04, bright=0.4, wet=0.6)
    filt(k, 16.0, hpf=300.0, ht=T_WARDEN_KILL - 16.0)
    build_roll(k, 16.0, T_WARDEN_KILL - 0.02, key="clap", amp0=0.05, amp1=0.36, rate0=1.0, rate1=1.12)
    filt(k, T_WARDEN_KILL + 0.01, hpf=15.0, ht=0.05)
    exit_lull(k, CH40["Am9"], dict(jpT60=3.0, wetMix=1.0, clDens=0.55, width=1.25), sub_root=33, sub_amp=0.22)

    # ---- Act III: rave breaks over the floor, 16th hats, piano stabs on the offbeats
    prog3 = [("Am9", "Fmaj9"), ("Cmaj9", "G6"), ("Dm9", "E7")]
    nxt3 = ["Cmaj9", "Dm9", "Am9"]
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 0.85 if si == 0 else 0.65, taiko=False, crash=(si != 1))
        rave_layer(k, t0, t1, True)
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog3[si][bi]
            house_bar(k, tb, te, True, gap_end=(bi == 1 and te - tb <= BAR + 0.12))
            org_bass(k, tb, te, RT40[c], amp=0.11, sub_amp=0.2)
            dream_chords(k, tb, te, c, True, bi)
        k.swell(t1 - 0.006, 0.5, CH40[nxt3[si]], amp=0.08, nz=0.5)

    # ---- ritual: the groove keeps going, filter closes, then opens on the landing
    k.rack(T_RITUAL_DARK, jpT60=4.0)
    filt(k, T_CUT7 + 0.4, lpf=1800.0, lt=1.6)
    rave_layer(k, T_CUT7, T_VICTORY, True)
    for bi, (tb, te) in enumerate(bars_of(T_CUT7, T_VICTORY)):
        c = ["Fmaj9", "E7"][bi]
        house_bar(k, tb, te, True)
        org_bass(k, tb, te, RT40[c], amp=0.1, sub_amp=0.18)
        dream_chords(k, tb, te, c, True, bi)
    k.swell(T_VICTORY - 0.006, 0.6, CH40["Am9"], amp=0.11, nz=0.8, cf0=500.0, cf1=9000.0)
    filt(k, T_VICTORY - 0.02, lpf=18000.0, lt=0.05)

    # ---- landing
    victory_core(k, big=0.85)
    hkick(k, T_VICTORY, 1.1)
    clap(k, T_VICTORY, 0.5)
    k.stab(T_VICTORY, CH40["Am9"], amp=0.16, dec=0.7, cf=2400.0, room=0.9, wet=0.6)
    k.halo(T_VICTORY, 0.45, CH40["Am9"], amp=0.07, atk=0.01, rel=2.4, bright=0.45, wetSend=1.2)
    ep(k, T_VICTORY, CH40["Am9"][:4], dur=2.0, amp=0.06, bright=0.3, wet=0.7)
    k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)


# ================================================================== cl41  TAPE GARDEN  (warm IDM)
CH41 = {"Dmaj9": [54, 57, 61, 64], "Bm9": [50, 54, 57, 61], "Gmaj9": [54, 57, 59, 62], "Em9": [50, 54, 55, 59],
        "Asus": [50, 52, 57, 59], "A": [49, 52, 57, 61], "F#m7": [52, 54, 57, 61]}
RT41 = {"Dmaj9": 38, "Bm9": 35, "Gmaj9": 31, "Em9": 28, "Asus": 33, "A": 33, "F#m7": 30}


def k41(k, t, amp):
    k.one(t, "jazzBD", 0.48 * amp, hp=30.0, lp=4500.0, dur=0.4)
    k.one(t, "worldBD", 0.2 * amp, hp=35.0, lp=3000.0)
    k.key(t, 0.6, 0.22)


def s41(k, t, amp, act3):
    k.chop(t, "rawcln", 12, S16 * 2.0, 0.85 * amp, room=0.4, hp=140.0, lp=(12000.0 if act3 else 7000.0))
    k.one(t, "feelSD180", 0.22 * amp, hp=180.0, lp=8000.0, room=0.4)
    k.key(t, 0.25, 0.1)


def half_bar(k, tb, te, bi, glitch_end=False):
    """80-feel bar on the 160 grid: kick 0 (+ ghost 10/11), snare on step 8, dusty ghost slices, swung 8th hats."""
    k41(k, tb, 1.0)
    k41(k, tb + (11 if bi % 2 else 10) * S16 + (SW if bi % 2 else 0.0), 0.62)
    s41(k, tb + 8 * S16, 1.0, False)
    rng = random.Random(int(tb * 1000) + 41)
    for s in (2, 3, 5, 6, 13, 14):
        if rng.random() < 0.7:
            t = tb + s * S16 + (SW if s % 2 else 0.0)
            k.chop(t, "rawcln", rng.choice([1, 3, 5, 9, 11, 13]), S16 * 0.9, 0.3 if s % 2 else 0.38, room=0.1, hp=250.0,
                   lp=6500.0, pan=(-0.25 if s % 2 else 0.25))
    for s in (0, 2, 4, 6, 8, 10, 12, 14):
        t = tb + s * S16 + (0.018 if s % 4 == 2 else 0.0)
        if t >= te - 0.04:
            break
        k.one(t, "jazzHH", 0.22 if s % 4 == 2 else 0.14, rate=0.95, hp=4200.0, lp=11000.0, pan=0.2, dur=0.06)
    if glitch_end:
        # the edit: last beat of the cut stutters the snare in 32nds, falling in pitch (drum bus only)
        for r in range(8):
            t = tb + 12 * S16 + r * (S16 / 2)
            if t >= te - 0.03:
                break
            k.chop(t, "rawcln", 12, S16 / 2 * 0.95, 0.5 + 0.04 * r, rate=2 ** (-r * 0.9 / 12.0), room=0.15, hp=200.0,
                   lp=9000.0, pan=(-0.3 if r % 2 else 0.3))


def k41b(k, t, amp):
    k.one(t, "jazzBD", 0.46 * amp, hp=30.0, lp=6000.0, dur=0.35)
    k.one(t, "k909", 0.14 * amp, hp=38.0, lp=2600.0, dur=0.3)
    k.key(t, 0.7, 0.2)


def s41b(k, t, amp, act3):
    k.chop(t, "amen", 12, S16 * 1.8, 0.95 * amp, room=0.3, hp=150.0)
    k.one(t, "feelSD180", 0.22 * amp, hp=180.0, lp=9000.0, room=0.35)
    k.key(t, 0.3, 0.1)


P41 = dict(brk="amen", ghost="rawcln", amp=1.0, prob1=0.2, prob3=0.36, kick=k41b, snare=s41b,
           hats=lambda k, t0, a3, g: s2.hats_feel16(k, t0, a3, g, amp=0.8), kicks=[0, 10], kicks_b3=[0, 7, 10],
           ghostAmp=0.2, pickup_idx=12, seed=41, lp=12500.0)


def warm_chords(k, tb, te, chord, act3, bi):
    notes = CH41[chord]
    tape_pad(k, tb, (te - tb) - 0.05, notes, amp=(0.09 if act3 else 0.085), atk=0.3, rel=0.9, wow=0.2, cf=2300.0)
    ep(k, tb, notes, dur=1.1, amp=0.11, bright=0.3, wet=0.55, spread=0.7)
    tape_pad(k, tb + 0.02, (te - tb) - 0.07, [n + 12 for n in notes[1:3]], amp=0.032, atk=0.4, rel=0.9, wow=0.2, cf=3200.0)
    if bi == 1 or act3:
        ep(k, tb + 10 * S16 + SW, notes[1:], dur=0.6, amp=0.08, bright=0.22, wet=0.6, spread=0.7)


def half_bass(k, tb, te, root, prev, act3):
    d = (te - tb) - 0.03
    k.sub(tb, d * (0.5 if act3 else 0.9), root, amp=0.38, glide_from=prev)
    body(k, tb, d * 0.6, root + 12, amp=0.03, cf=260.0)
    if act3:
        k.sub(tb + 10 * S16, d * 0.4, root + (7 if root < 34 else -5), amp=0.3, glide_from=root)
    return root


def track_tapegarden(k):
    # ---- intro: tape pad + EP alone, wow wide, a halftime teaser of the kit through a filter
    filt(k, 0.01, lpf=1200.0, lt=0.05)
    tape_pad(k, T_TITLE_FULL, 2.2, CH41["Dmaj9"], amp=0.05, atk=0.9, rel=0.6, wow=0.32, cf=1400.0)
    ep(k, T_SIGIL, CH41["Dmaj9"], dur=1.6, amp=0.06, bright=0.2, wet=0.7)
    low_boom(k, T_PORTAL, amp=0.12)
    tape_pad(k, 2.55, 1.85, CH41["Bm9"], amp=0.05, atk=0.7, rel=0.2, wow=0.32, cf=1400.0)
    ep(k, 2.55, CH41["Bm9"], dur=1.4, amp=0.055, bright=0.2, wet=0.7)
    half_bar(k, 2.95, T_DROP1, 0)
    filt(k, 2.6, lpf=18000.0, lt=T_DROP1 - 2.6)
    k.breath_in(T_DROP1 - 0.04, 0.48, amp=6.0, rate=0.9)

    # ---- Act I: halftime, chords on the bar, sub holds and glides, the snare stutters at each cut's end
    prog1 = [("Dmaj9", "Bm9"), ("Gmaj9", "Asus"), ("Em9", "Asus")]
    nxt1 = ["Gmaj9", "Em9", "Gmaj9"]
    prev = None
    for si, (t0, t1) in enumerate(ACT1):
        k.impact(t0, 0.6 if si == 0 else 0.45, taiko=False, crash=False)
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog1[si][bi]
            half_bar(k, tb, te, bi, glitch_end=(bi == 1))
            warm_chords(k, tb, te, c, False, bi)
            prev = half_bass(k, tb, te, RT41[c], prev, False)
        k.swell(t1 - 0.006, 0.45, CH41[nxt1[si]], amp=0.06, nz=0.4)

    # ---- lull: EP alone with the wow pushed, then a tape stop into the double-time
    lull_core(k, jp=5.0, drone_root=31, drone_amp=0.05)
    tape_pad(k, T_BASTION + 0.02, 2.2, CH41["Gmaj9"], amp=0.04, atk=0.8, rel=0.6, wow=0.45, cf=1200.0)
    ep(k, T_BASTION + 0.02, CH41["Gmaj9"], dur=1.5, amp=0.06, bright=0.2, wet=0.8)
    ep(k, 15.2, CH41["F#m7"], dur=1.2, amp=0.055, bright=0.2, wet=0.8)
    tape_pad(k, 15.2, T_WARDEN_KILL - 15.2, CH41["A"], amp=0.045, atk=0.6, rel=0.05, wow=0.3, cf=1600.0)
    build_roll(k, 15.9, T_WARDEN_KILL - 0.45, key="feelSD180", amp0=0.05, amp1=0.3, rate0=1.0, rate1=1.08)
    glitch(k, T_WARDEN_KILL - 0.42, stop=1.0, stopDur=0.4)
    glitch(k, T_WARDEN_KILL + 0.02, stop=0.0)
    exit_lull(k, CH41["Dmaj9"], dict(jpT60=3.8, wetMix=1.0, clDens=0.5, width=1.3), sub_root=38, sub_amp=0.24)

    # ---- Act III: double-time Amen under the same warm chords; ratchet on the last cut
    prog3 = [("Dmaj9", "Bm9"), ("Gmaj9", "Em9"), ("Gmaj9", "A")]
    nxt3 = ["Gmaj9", "Gmaj9", "Em9"]
    prev = None
    for si, (t0, t1) in enumerate(ACT3):
        k.impact(t0, 0.9 if si == 0 else 0.7, crash=(si != 1))
        seg_drums(k, t0, t1, P41, act3=True, ratchet=(si == 2))
        for bi, (tb, te) in enumerate(bars_of(t0, t1)):
            c = prog3[si][bi]
            warm_chords(k, tb, te, c, True, bi)
            prev = half_bass(k, tb, te, RT41[c], prev, True)
        k.swell(t1 - 0.006, 0.5, CH41[nxt3[si]], amp=0.075, nz=0.5)

    # ---- ritual: back to halftime under a closing filter (the song breathing out), no pitched pings
    k.rack(T_RITUAL_DARK, jpT60=4.6)
    filt(k, T_CUT7 + 0.3, lpf=2400.0, lt=1.6)
    for bi, (tb, te) in enumerate(bars_of(T_CUT7, T_VICTORY)):
        c = ["Em9", "Asus"][bi]
        half_bar(k, tb, te, bi, glitch_end=(bi == 1))
        warm_chords(k, tb, te, c, False, bi)
        prev = half_bass(k, tb, te, RT41[c], prev, False)
    k.swell(T_VICTORY - 0.006, 0.6, CH41["Dmaj9"], amp=0.1, nz=0.7, cf0=500.0, cf1=8000.0)
    filt(k, T_VICTORY - 0.02, lpf=18000.0, lt=0.05)

    # ---- landing: D major 9, tape pad left ringing
    victory_core(k, big=0.7)
    k41(k, T_VICTORY, 1.0)
    ep(k, T_VICTORY, CH41["Dmaj9"], dur=2.6, amp=0.075, bright=0.22, wet=0.8)
    tape_pad(k, T_VICTORY, 0.6, CH41["Dmaj9"], amp=0.06, atk=0.05, rel=2.4, wow=0.25, cf=1600.0)
    k.sub(T_VICTORY, 0.45, 38, amp=0.38, rel=1.6)


# ================================================================== registry + render
RACK_BASE = {"jpT60": 3.4, "width": 1.2, "clMix": 0.5, "musicGain": 2.4, "bassGain": 0.72, "roomGain": 0.5}
TRACKS = {
    "cl39": ("CL39 — ATMOS (atmospheric jungle: Amen edits × rolling sub × glossy wash + choir × a two-step cut)",
             track_atmos, {"jpT60": 4.2, "width": 1.4, "clMix": 0.58, "clDens": 0.6, "roomGain": 0.5}),
    "cl40": ("CL40 — AIRGLOW (dream rave-house: 4x4 + swung hats × M1 organ bass × soft 9ths × rave breaks)",
             track_airglow, {"jpT60": 3.0, "width": 1.25, "clMix": 0.45, "clDens": 0.5, "duckDepth": 0.4,
                             "roomGain": 0.45}),
    "cl41": ("CL41 — TAPE GARDEN (warm IDM: 80 halftime × tape-wobble pads × dark EP -> double-time Amen)",
             track_tapegarden, {"jpT60": 3.8, "width": 1.3, "clMix": 0.55, "clDens": 0.5, "roomGain": 0.5}),
}
TONE = {"cl39": (-1.0, 0.5), "cl40": (-1.0, 0.5), "cl41": (-2.0, 0.0)}


def render(vid):
    # same plumbing as SIGIL II, with this module's tracks, defs and the glitch + filter tail nodes
    title, fn, rk_over = TRACKS[vid]
    rk = dict(RACK_BASE)
    rk.update(rk_over)
    k = worlds.Kit({"id": vid, "title": title, "rack": rk})
    k.extra_defs = s2.CLUB_DEFS + "\n" + s2.GROOVE_DEFS + "\n" + s2.SIGIL2_DEFS + "\n" + ELEC_DEFS
    k.tail = [(101, "clGlitch"), (102, "clFilt")]
    fn(k)
    return _emit_and_render(k, vid, title)


def _emit_and_render(k, vid, title):
    import subprocess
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
    try:
        r1 = subprocess.run([base.SCLANG, "-l", base.SCLANG_CONF, scd], stdin=subprocess.DEVNULL, capture_output=True,
                            text=True, timeout=90, **base.sclang_popen_kwargs())
    except subprocess.TimeoutExpired:
        return vid, False, "sclang timed out (likely a SynthDef parse error)"
    if r1.returncode != 0 or not os.path.exists(osc):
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
