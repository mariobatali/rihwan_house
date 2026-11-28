#!/usr/bin/env python3
"""
Rihwan House — Claude line, groove batch 3 for the Superdemon 5.0 trailer (cl25..cl33).

Three variations on each of the user's favourites from batch 2:
  cl22 TEMPLE JACK (tech house x hardgroove)  -> cl25 cl26 cl27
  cl19 BREAK FUNKTION (hardgroove funk)        -> cl28 cl29 cl30
  cl23 FULL-ON PENTAGRAM (full-on psytrance)   -> cl31 cl32 cl33

Feedback applied: no out-of-place "interjections" — no high chimes or bells, no random FM
chatter, no laser zaps, no modal/string chirps.  Everything that sounds is part of the groove
or the harmony.  The Warden-kill shatter is softened (low-passed metal, quieter glass).

All 160 BPM, cut-locked (two bars per 3.0 s cut, flashes on downbeats), Bastion breakdown with
filter build, ritual nodes + victory on their frames, digital silence from 33.9 s.

Usage:  python engines/sc/compose_claude_groove3.py            # renders cl25..cl33
"""
import os
import sys
import random
import subprocess
import concurrent.futures

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose_claude_sigil as base  # noqa: E402
from compose_claude_sigil import (BEAT, S16, BAR,  # noqa: E402
                                  T_SIGIL, T_PORTAL, T_FADE, T_DROP1, T_BASTION,
                                  T_WARDEN_KILL, T_DROP2, T_VICTORY)
from compose_claude_worlds import Kit  # noqa: E402
from compose_claude_club import CLUB_DEFS, tkick  # noqa: E402
from compose_claude_groove import (GROOVE_DEFS, HC, HROOT, G, filt, hkick, clap, plaits, bass,  # noqa: E402
                                   organ, build_roll, flash_hit)
from compose_claude_groove2 import arrange, hats_house, chop_loop, node_rolls, psykick, gate_pad  # noqa: E402

HC.update({"Dm7": [50, 53, 57, 60], "G9": [55, 59, 62, 65, 69], "Gm9": [55, 58, 62, 65, 69], "Bbmaj7": [58, 62, 65, 69]})
HROOT.update({"Dm7": 38, "G9": 31, "Gm9": 31, "Bbmaj7": 34})


# ------------------------------------------------------------------ shared, interjection-free pieces
def soft_shatter(k, t=T_WARDEN_KILL):
    for i in range(6):
        k.one(t + i * 0.012, f"metal{i}", 0.16 - 0.015 * i, rate=0.7 + 0.05 * i, hp=300.0, lp=7000.0, pan=(-0.6 + 0.24 * i),
              room=0.3, wet=0.7)
    k.one(t, "glass", 0.9, rate=0.7, hp=700.0, lp=8000.0, pan=0.25, room=0.2, wet=0.9)
    k.s_new(t, "clImpact", out=30, wet=10, amp=0.42, f0=95.0, f1=32.0, boomDur=0.36, noiseAmp=0.35, wetSend=0.8, bright=3500.0)
    k.key(t, 0.6, 0.25)


def build_drop(k, start=16.0, key="clap", amp1=0.42, hpf=False):
    kw = {"lpf": 18000.0, "lt": T_WARDEN_KILL - start}
    if hpf:
        kw.update(hpf=15.0, ht=T_WARDEN_KILL - start)
    filt(k, start, **kw)
    build_roll(k, start, T_WARDEN_KILL - 0.02, key=key, amp0=0.05, amp1=amp1)
    soft_shatter(k)
    k.swell(T_DROP2 - 0.006, 0.36, HC["Am9"], amp=0.12, nz=0.8, cf0=600.0, cf1=9000.0)


def victory_house(k, chord="Am9", kick="house"):
    def v():
        k.rack(T_VICTORY, jpT60=4.2, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.1)
        if kick == "house":
            hkick(k, T_VICTORY, 1.1)
        elif kick == "techno":
            tkick(k, T_VICTORY, 1.0, root=33, rumble=0.05, rlen=1.0, drive=2.3)
        else:
            psykick(k, T_VICTORY, 1.1, dec=0.3)
        clap(k, T_VICTORY, 0.55)
        k.stab(T_VICTORY, HC[chord], amp=0.26, dec=0.7, cf=2800.0, room=0.9, wet=0.6)
        k.halo(T_VICTORY, 0.45, HC[chord], amp=0.08, atk=0.01, rel=2.4, bright=0.5, wetSend=1.2)
        k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)
    return v


# ================================================================== family A: TEMPLE JACK (cl22 lineage)
TJ = {
    0: dict(loop="bllstmp", ghost=None, swing=0.012,
            bpat=[(2, 0, 1.0), (3, 0, 0.7), (6, 12, 0.85), (7, 0, 0.7), (10, 0, 1.0), (11, 0, 0.7), (14, 7, 0.85), (15, 0, 0.6)],
            c1=[("Am9", "Dm9"), ("Am9", "Dm9"), ("Fmaj9", "G6")], c3=[("Am9", "Dm9"), ("Fmaj9", "G6"), ("Am9", "E7")],
            organ=(3, 10), vox=((6, 0.2, 0), (10, 0.45, 0), (11, 0.6, 5)), perc=((3, "tablaNa"), (7, "tablaTin"), (9, "tablaNa"), (14, "tablaTin")),
            cowbell=True, push="Bb", vox_base=57),
    1: dict(loop="sdstck", ghost="rawcln", swing=0.016,
            bpat=[(2, 0, 1.0), (3, 12, 0.75), (5, 0, 0.8), (7, 0, 0.7), (10, 0, 1.0), (11, 12, 0.75), (13, 7, 0.8), (15, 0, 0.65)],
            c1=[("Am7", "Bbmaj7"), ("Am7", "Bbmaj7"), ("Gm9", "Am7")], c3=[("Am7", "Bbmaj7"), ("Fmaj9", "Gm9"), ("Am7", "E7")],
            organ=(3, 6, 11), vox=((2, 0.3, 0), (10, 0.15, 0), (14, 0.55, 3)), perc=((1, "tablaNa"), (6, "tablaTe"), (9, "tablaNa"), (13, "tablaTin")),
            cowbell=False, push="E7", vox_base=55),
    2: dict(loop="plead", ghost="sdstck", swing=0.010,
            bpat=[(1, 0, 0.7), (2, 0, 1.0), (6, 12, 0.8), (7, 0, 0.7), (9, 0, 0.7), (10, 0, 1.0), (13, 10, 0.8), (14, 12, 0.85)],
            c1=[("Fmaj9", "G6"), ("Am9", "G6"), ("Fmaj9", "E7")], c3=[("Fmaj9", "G6"), ("Am9", "Am9"), ("Fmaj9", "E7")],
            organ=(2, 7, 10), vox=((6, 0.25, 0), (7, 0.4, 2), (14, 0.65, 7)), perc=((3, "tablaNa"), (5, "tablaTe"), (11, "tablaNa"), (14, "tablaTin")),
            cowbell=True, push="E7", vox_base=60),
}


def family_templejack(k, v):
    P = TJ[v]
    k.tail.append((102, "clFilt"))
    g = G(k, swing=P["swing"])

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.95) * (1.0 if act3 else 0.9), root=33, rumble=0.04, drive=2.2, dec=0.26,
                  click=0.5, f0=280.0, key=0.78)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.62 if act3 else 0.54, room=0.36)
        chop_loop(k, g, tb, P["loop"], 0.42 if act3 else 0.38, gap_end, edits=(None if bi == 0 else {13: 4, 14: 12, 15: 15}), spread=0.35)
        if act3 and P["ghost"]:
            chop_loop(k, g, tb, P["ghost"], 0.2, gap_end, hp=280.0, pan=0.1, spread=0.5)
        r = HROOT[chord]
        for s, off, a in P["bpat"]:
            if gap_end and s == 15:
                continue
            bass(k, g.t(tb, s), r + off, S16 * 0.85, amp=0.24 * a, cf=(1300.0 if act3 else 1000.0) * (1.2 if off else 1.0))
        hats_house(k, g, tb, gap_end, closed=0.36, opened=0.36, shaker=(0.14 if act3 else 0.0))
        for s in range(0, 16, 4):
            k.one(g.t(tb, s), "jazzOH", 0.16, rate=1.7, hp=5500.0, lp=14000.0, pan=-0.55, dur=0.26)
        for s, key in P["perc"]:
            if gap_end and s >= 14:
                continue
            k.one(g.t(tb, s), key, 0.44, hp=120.0, lp=11000.0, pan=(0.62 if s % 2 else -0.58), room=0.18)
        for s in (P["organ"] if act3 else P["organ"][:2]):
            organ(k, g.t(tb, s), HC[chord][:4], dur=0.13, amp=0.062, bright=0.8)
        if act3:
            if P["cowbell"]:
                for s in (5, 13):
                    k.one(g.t(tb, s), "cowbell", 0.14, rate=1.0 if s == 5 else 1.122, hp=400.0, lp=6000.0, pan=0.55, room=0.2)
            else:
                for s in (5, 13):
                    k.one(g.t(tb, s), "block", 0.18, rate=0.95, hp=500.0, lp=7000.0, pan=0.55, room=0.2)
            if bi == 1 and not gap_end:
                organ(k, g.t(tb, 14), HC[P["push"]][:4], dur=0.2, amp=0.068, bright=0.8)
        if bi == 1:
            for s, morph, off in P["vox"]:
                if gap_end and s >= 14:
                    continue
                plaits(k, g.t(tb, s), P["vox_base"] + off, engine=7, harm=0.25, timbre=0.5, morph=morph, decay=0.35,
                       amp=0.36, dur=S16 * 1.6, pan=(-0.3 if s % 2 else 0.3), wet=0.5, lp=7000.0)

    def intro():
        filt(k, 0.01, lpf=300.0, lt=0.01)
        chop_loop(k, g, T_SIGIL - 0.05, P["loop"], 0.45)
        bar(T_SIGIL - 0.05, P["c1"][0][0], False, 0, False)
        filt(k, T_SIGIL, lpf=1100.0, lt=1.3)
        filt(k, T_FADE, lpf=280.0, lt=0.3)
        filt(k, 2.6, lpf=18000.0, lt=1.85)
        build_roll(k, 2.6, T_DROP1 - 0.04, amp0=0.06, amp1=0.45)
        k.sweep(T_DROP1 - 1.8, 1.78, amp=0.08, cf0=300.0, cf1=7000.0, rq=0.3)

    def bastion():
        k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
        filt(k, T_BASTION, lpf=650.0, hpf=170.0, lt=0.05, ht=0.05)
        for b in range(2):
            chop_loop(k, g, T_BASTION + 0.2 + b * BAR, P["loop"], 0.15)
        c = P["c1"][2]
        organ(k, T_BASTION + 0.1, HC[c[0]][:4], dur=1.4, amp=0.036, wet=1.0)
        organ(k, T_BASTION + 1.6, HC[c[1]][:4], dur=1.3, amp=0.036, wet=1.0)
        for j, tt in enumerate((14.1, 14.5, 14.85, 15.3)):
            plaits(k, tt, P["vox_base"] + (0, 7, 5, 3)[j], harm=0.25, morph=0.2 * j, amp=0.18, dur=0.3, pan=(-0.4 if j % 2 else 0.4),
                   wet=0.9, lp=6000.0)
        build_drop(k, 16.0, hpf=True)
        k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)

    def node(idx, tn, span):
        tkick(k, tn, 1.0, root=33, rumble=0.05, drive=2.2)
        clap(k, tn, 0.55)
        organ(k, tn, [n + [0, 2, 3, 5][idx] for n in HC["Am7"]], dur=span * 0.6, amp=0.072)
        bass(k, tn, [40, 43, 45, 47][idx], span * 0.8, amp=0.2, cf=1400.0)
        node_rolls(k, tn, span, idx, key="clap", amp=0.22)

    arrange(k, bar, P["c1"], P["c3"], intro, bastion, node, victory_house(k, "Am9", "techno"), "E7",
            pickup=lambda t: (clap(k, t, 0.3), clap(k, t + S16, 0.45)))


# ================================================================== family B: BREAK FUNKTION (cl19 lineage)
BF = {
    0: dict(loop="amen", ghost="plead", swing=0.010,
            slap=[(0, 0, 1.0), (3, 12, 0.8), (6, 0, 0.9), (8, 10, 0.7), (10, 0, 0.9), (11, 12, 0.8), (14, 7, 0.85)],
            c1=[("Dm7", "G9"), ("Dm7", "G9"), ("Bbmaj7", "Am7")], c3=[("Dm7", "G9"), ("Bbmaj7", "Am7"), ("Dm7", "E7")],
            organ=(3, 10), toms=True, cowbell=True),
    1: dict(loop="rawcln", ghost="bllstmp", swing=0.012,
            slap=[(0, 0, 1.0), (2, 12, 0.7), (5, 0, 0.85), (7, 12, 0.7), (8, 0, 0.9), (10, 7, 0.8), (13, 12, 0.75), (14, 0, 0.85)],
            c1=[("Am7", "Am7"), ("Dm7", "Am7"), ("Fmaj9", "E7")], c3=[("Am7", "Dm7"), ("Fmaj9", "G6"), ("Am7", "E7")],
            organ=(2, 6, 11), toms=True, cowbell=False),
    2: dict(loop="sdstck", ghost="plead", swing=0.014,
            slap=[(0, 0, 1.0), (3, 0, 0.8), (4, 12, 0.7), (7, 10, 0.8), (8, 0, 0.9), (11, 12, 0.75), (12, 7, 0.8), (15, 0, 0.7)],
            c1=[("Fmaj9", "Am7"), ("Fmaj9", "G6"), ("Dm7", "E7")], c3=[("Fmaj9", "Am7"), ("Dm7", "G9"), ("Fmaj9", "E7")],
            organ=(3, 10, 13), toms=False, cowbell=True),
}


def family_funktion(k, v):
    P = BF[v]
    k.tail.append((102, "clFilt"))
    g = G(k, swing=P["swing"])

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.95) * (1.0 if act3 else 0.9), root=33, rumble=0.04, drive=2.3, dec=0.24,
                  click=0.55, f0=320.0, key=0.75)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.6 if act3 else 0.52, room=0.36)
        main_edits = None if bi == 0 else {13: 4, 14: 12}
        if P["loop"] == "amen":
            rng = random.Random(int(tb * 100) + v)
            main_edits = {s: rng.randrange(48) for s in range(16) if s not in (0, 4, 12) and rng.random() < (0.3 if act3 else 0.15)}
        chop_loop(k, g, tb, P["loop"], 0.5 if act3 else 0.46, gap_end, edits=main_edits, spread=0.42)
        if act3:
            chop_loop(k, g, tb, P["ghost"], 0.24, gap_end, hp=300.0, pan=0.0, spread=0.55,
                      edits=({6: 4, 7: 12} if bi else None))
        r = HROOT[chord]
        for s, off, a in P["slap"]:
            if gap_end and s == 15:
                continue
            bass(k, g.t(tb, s), r + off, S16 * (0.7 if off else 1.4), amp=0.26 * a, cf=2400.0 if off else 1400.0, cfEnd=260.0,
                 decay=0.05, res=0.2, drive=3.0, sub=0.8)
        for s in range(0, 16, 2):
            k.one(g.t(tb, s), "jazzOH", 0.18 if s % 4 else 0.24, rate=1.7, hp=5500.0, lp=14000.0, pan=-0.5, dur=0.28)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "jazzOH", 0.34, rate=1.3, hp=3800.0, lp=14500.0, pan=0.35, dur=0.12)
        for s in (P["organ"] if act3 else P["organ"][:2]):
            organ(k, g.t(tb, s), HC[chord][:4], dur=0.13, amp=0.066 if act3 else 0.06, bright=0.8)
        if act3 and P["cowbell"]:
            for s in (5, 13):
                k.one(g.t(tb, s), "cowbell", 0.14, rate=1.0 if s == 5 else 1.335, hp=400.0, lp=6000.0, pan=0.55, room=0.2)
        if bi == 1 and P["toms"]:
            for j, (s, key, rate) in enumerate(((12, "jazzP2", 1.0), (13, "jazzP2", 0.89), (14, "jazzP1", 1.2), (15, "jazzP1", 1.0))):
                if gap_end and s == 15:
                    continue
                k.one(g.t(tb, s), key, 0.3, rate=rate, hp=80.0, lp=8000.0, pan=(0.4 - 0.25 * j), room=0.25)
        elif bi == 1:
            for s in (13, 14, 15):
                if gap_end and s == 15:
                    continue
                k.chop(g.t(tb, s), P["loop"], 12, S16 * 0.9, 0.3 + 0.06 * (s - 13), rate=1.0 + 0.04 * (s - 13), pan=0.2, room=0.25)

    def intro():
        filt(k, 0.01, lpf=300.0, lt=0.01)
        chop_loop(k, g, T_SIGIL - 0.05, P["loop"], 0.45)
        filt(k, T_SIGIL, lpf=1300.0, lt=1.3)
        filt(k, T_FADE, lpf=300.0, lt=0.3)
        organ(k, T_PORTAL, HC[P["c1"][0][0]][:4], dur=0.6, amp=0.055, wet=0.8)
        filt(k, 2.7, lpf=18000.0, lt=1.75)
        t, j = 2.7, 0
        while t < T_DROP1 - 0.04:
            k.one(t, "jazzP2" if j % 2 else "jazzP1", 0.12 + 0.3 * ((t - 2.7) / 1.77), rate=1.0 + 0.01 * j, hp=80.0, lp=8000.0,
                  pan=(-0.3 if j % 2 else 0.3), room=0.2)
            t += BEAT / 2 if t < 3.9 else S16
            j += 1
        k.sweep(T_DROP1 - 1.8, 1.78, amp=0.08, cf0=300.0, cf1=7000.0, rq=0.3)

    def bastion():
        k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
        filt(k, T_BASTION, lpf=650.0, hpf=170.0, lt=0.05, ht=0.05)
        for b in range(2):
            chop_loop(k, g, T_BASTION + 0.2 + b * BAR, P["loop"], 0.15)
        c = P["c1"][2]
        organ(k, T_BASTION + 0.1, HC[c[0]][:4], dur=1.4, amp=0.036, wet=1.0)
        organ(k, T_BASTION + 1.6, HC[c[1]][:4], dur=1.3, amp=0.036, wet=1.0)
        build_drop(k, 16.0, hpf=True)
        k.rack(T_DROP2 - 0.01, jpT60=2.6, wetMix=1.0)

    def node(idx, tn, span):
        tkick(k, tn, 1.0, root=33, rumble=0.05, drive=2.3)
        clap(k, tn, 0.55)
        organ(k, tn, [n + [0, 2, 3, 5][idx] for n in HC["Am7"]], dur=span * 0.6, amp=0.072)
        bass(k, tn, [38, 40, 41, 43][idx], span * 0.8, amp=0.24, cf=1800.0, decay=0.08)
        node_rolls(k, tn, span, idx, key="jazzP2", amp=0.24)

    arrange(k, bar, P["c1"], P["c3"], intro, bastion, node, victory_house(k, "Am9", "techno"), "E7",
            pickup=lambda t: [k.one(t + r * S16, "jazzP2", 0.35 + 0.1 * r, rate=1.1 - 0.1 * r, hp=80.0, lp=8000.0, room=0.3)
                              for r in range(2)])


# ================================================================== family C: FULL-ON (cl23 lineage)
PADS = {"A": [57, 60, 64, 69], "G": [55, 59, 62, 67], "F": [57, 60, 65, 69], "E": [56, 59, 64, 68], "Bb": [58, 62, 65, 70],
        "D": [57, 62, 65, 69], "C": [55, 60, 64, 67]}
PROOT = {"A": 33, "G": 31, "F": 41, "E": 40, "Bb": 34, "D": 38, "C": 36}
MINOR = {"A", "D"}
FO = {
    0: dict(lines_min=[[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 3, 7]], lines_maj=[[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 4, 7]],
            c1=[("A", "A"), ("A", "F"), ("A", "G")], c3=[("A", "A"), ("F", "Bb"), ("A", "E")],
            gate=1.0, width=0.42, swarm=True, claps1=False, cf_ramp=False),
    1: dict(lines_min=[[0, 12, 0], [0, 0, 12], [0, 7, 0], [0, 12, 7]], lines_maj=[[0, 12, 0], [0, 0, 12], [0, 7, 0], [0, 12, 7]],
            c1=[("A", "G"), ("F", "E"), ("A", "G")], c3=[("A", "G"), ("F", "E"), ("F", "E")],
            gate=0.5, width=0.5, swarm=False, claps1=False, cf_ramp=False),
    2: dict(lines_min=[[0, 0, 0], [0, 0, 12], [0, 0, 0], [0, 12, 10]], lines_maj=[[0, 0, 0], [0, 0, 12], [0, 0, 0], [0, 12, 10]],
            c1=[("A", "Bb"), ("A", "Bb"), ("D", "E")], c3=[("A", "Bb"), ("F", "Bb"), ("D", "E")],
            gate=1.0, width=0.3, swarm=False, claps1=True, cf_ramp=True),
}


def family_fullon(k, v):
    P = FO[v]
    k.tail.append((102, "clFilt"))

    def bar(tb, ch, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            psykick(k, tb + s * S16, (1.0 if s == 0 else 0.94) * (1.0 if act3 else 0.88))
        r = PROOT[ch]
        lines = P["lines_min"] if ch in MINOR else P["lines_maj"]
        for beat in range(4):
            for j in (1, 2, 3):
                s = beat * 4 + j
                if gap_end and s == 15:
                    continue
                off = lines[beat if bi == 1 else 0][j - 1]
                ramp = (0.6 + 0.4 * (s / 15.0)) if P["cf_ramp"] else 1.0
                bass(k, tb + s * S16, r + off, S16 * 0.82, amp=0.24 * (1.0 if j == 1 else 0.86),
                     cf=(900.0 + (2200.0 if act3 else 1300.0)) * ramp, cfEnd=170.0, decay=0.06, res=0.25, drive=2.4, sub=0.8, hp=120.0)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(tb + s * S16, "jazzOH", 0.36, rate=1.45, hp=5000.0, lp=14000.0, pan=0.3, dur=0.1)
        if act3 or P["claps1"]:
            for s in (4, 12):
                clap(k, tb + s * S16, 0.5 if act3 else 0.4)
        if act3:
            for s in range(16):
                if gap_end and s == 15:
                    continue
                k.one(tb + s * S16, "feelHH", 0.38 if s % 2 == 0 else 0.26, hp=6500.0, lp=14000.0, pan=(-0.6 if s % 4 == 1 else 0.6), dur=0.04)
        if bi == 1 and not gap_end and v == 2:
            for j, s in enumerate((13, 14, 15)):
                k.one(tb + s * S16, "jazzP2", 0.22 + 0.05 * j, rate=1.1 - 0.08 * j, hp=90.0, lp=7000.0, pan=(0.3 - 0.3 * j), room=0.25)

    def extras(act3, si, t0, t1, c):
        rate = 1.0 / (S16 if P["gate"] == 1.0 else 2 * S16)
        gate_pad(k, t0, t0 + BAR, PADS[c[0]], amp=0.062 if act3 else 0.048, cf=4200.0 if act3 else 2800.0, rate=rate, width=P["width"])
        gate_pad(k, t0 + BAR, t1, PADS[c[1]], amp=0.062 if act3 else 0.048, cf=4400.0 if act3 else 3000.0, rate=rate, width=P["width"])
        k.sweep(t0 + BAR * 0.5, BAR, amp=0.06, cf0=400.0, cf1=5000.0, pan0=(-0.9 if si % 2 else 0.9), pan1=(0.9 if si % 2 else -0.9))
        if act3 and P["swarm"]:
            plaits(k, t0 + BAR, 45, engine=8, harm=0.5, timbre=0.4, morph=0.7, decay=0.9, amp=0.06, dur=BAR - 0.1, wet=1.2, hp=200.0, lp=6000.0)

    def intro():
        filt(k, 0.01, lpf=18000.0, lt=0.01)
        k.sweep(0.25, 0.6, amp=0.06, cf0=200.0, cf1=5000.0, pan0=-0.9, pan1=0.9)
        gate_pad(k, T_SIGIL, 2.3, PADS[P["c1"][0][0]], amp=0.03, cf=1800.0)
        k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
        filt(k, 2.9, lpf=400.0, lt=0.05)
        bar(T_DROP1 - BAR, P["c1"][0][0], False, 0, False)
        filt(k, T_DROP1 - BAR + 0.01, lpf=18000.0, lt=BAR - 0.05)
        k.sweep(T_DROP1 - 1.5, 1.48, amp=0.08, cf0=300.0, cf1=8000.0, rq=0.25, pan0=0.9, pan1=-0.9)

    def bastion():
        k.rack(T_BASTION, jpT60=4.5, wetMix=0.95, clPit=12.0, clMix=0.6)
        k.rack(T_BASTION + 2.0, clPit=0.0, clMix=0.5)
        filt(k, T_BASTION, lpf=1500.0, lt=0.05)
        gate_pad(k, T_BASTION, 16.9, PADS[P["c1"][1][1]], amp=0.025, cf=2000.0, rate=1.0 / (2 * S16), width=0.5)
        t = T_BASTION + 0.75
        while t < T_WARDEN_KILL - 0.05:
            u = (t - T_BASTION) / (T_WARDEN_KILL - T_BASTION)
            bass(k, t, PROOT[P["c1"][1][1]], S16 * 1.6, amp=0.025 + 0.05 * u, cf=250.0 + 900.0 * u, cfEnd=150.0, decay=0.12)
            t += 2 * S16
        filt(k, 16.1, lpf=18000.0, lt=0.85)
        t = T_WARDEN_KILL - 0.6
        while t < T_WARDEN_KILL - 0.03:
            psykick(k, t, 0.35 + 0.4 * ((t - (T_WARDEN_KILL - 0.6)) / 0.6), dec=0.08)
            t += S16
        soft_shatter(k)
        t = T_WARDEN_KILL + S16
        while t < T_DROP2 - 0.04:
            psykick(k, t, 0.4, dec=0.07)
            t += S16
        k.swell(T_DROP2 - 0.006, 0.36, PADS["A"] + [72], amp=0.12, nz=0.8, cf0=600.0, cf1=9000.0)
        k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0, clMix=0.5)

    def node(idx, tn, span):
        psykick(k, tn, 1.0)
        m = [38, 43, 46, 40][idx]
        n_s = max(2, int(span / (S16 * 0.75)))
        for j in range(n_s):
            bass(k, tn + j * (span / n_s), m + (12 if j % 2 else 0), (span / n_s) * 0.8, amp=0.22, cf=1000.0 + 300.0 * idx)
        gate_pad(k, tn, tn + span, [n + [0, 2, 3, 5][idx] for n in PADS["A"]], amp=0.045, cf=3500.0 + 400.0 * idx)
        node_rolls(k, tn, span, idx, key="clap", amp=0.2)

    def victory():
        k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15, clPit=0.0)
        flash_hit(k, T_VICTORY, 1.12)
        psykick(k, T_VICTORY, 1.1, dec=0.3)
        k.sub(T_VICTORY, 0.35, 33, amp=0.34, rel=1.5)
        k.halo(T_VICTORY, 0.45, PADS["A"] + [72], amp=0.08, atk=0.01, rel=2.4, bright=0.5, wetSend=1.2)

    arrange(k, bar, P["c1"], P["c3"], intro, bastion, node, victory, "E", extras=extras, swell=False,
            pickup=lambda t: [k.one(t + r * S16, "clap", 0.3 + 0.12 * r, rate=1.0 + 0.05 * r, hp=300.0, room=0.3) for r in range(2)])


TRACKS = {
    "cl25": ("CL25 — TEMPLE JACK II (BllStmp loop · Am9/Dm9 · tech house × hardgroove)", lambda k: family_templejack(k, 0), {}),
    "cl26": ("CL26 — TEMPLE JACK III (Sidestick + RawCln · Phrygian Bb · deep swing)", lambda k: family_templejack(k, 1), {}),
    "cl27": ("CL27 — TEMPLE JACK IV (Plead loop · Fmaj9/G6 lift)", lambda k: family_templejack(k, 2), {}),
    "cl28": ("CL28 — BREAK FUNKTION II (Amen re-edits · D Dorian slap bass)", lambda k: family_funktion(k, 0), {}),
    "cl29": ("CL29 — BREAK FUNKTION III (RawCln + BllStmp · A minor blues slap)", lambda k: family_funktion(k, 1), {}),
    "cl30": ("CL30 — BREAK FUNKTION IV (Sidestick + Plead · Fmaj9 funk)", lambda k: family_funktion(k, 2), {}),
    "cl31": ("CL31 — FULL-ON II (classic full-on · A–F–G · Phrygian lift)", lambda k: family_fullon(k, 0), {"width": 1.9}),
    "cl32": ("CL32 — FULL-ON III (Andalusian A–G–F–E · eighth-gated pads)", lambda k: family_fullon(k, 1), {"width": 1.9}),
    "cl33": ("CL33 — FULL-ON IV (driving dark · A–Bb · bass filter ramps)", lambda k: family_fullon(k, 2), {"width": 1.9}),
}
RACK_BASE = {"jpT60": 2.8, "width": 1.65, "duckDepth": 0.48, "roomGain": 0.65, "ghFb": 0.45, "clMix": 0.35, "musicGain": 2.6,
             "bassGain": 0.85}
PSY_RACK = {"clMix": 0.5, "clDens": 0.55, "jpT60": 3.0}
TONE = {"cl25": (0.0, 1.0), "cl26": (0.0, 1.0), "cl27": (0.0, 1.0), "cl28": (0.0, 0.8), "cl29": (0.0, 0.8), "cl30": (0.0, 0.8),
        "cl31": (-0.5, 0.5), "cl32": (-0.5, 0.5), "cl33": (-0.5, 0.5)}


def render(vid):
    title, fn, rk_over = TRACKS[vid]
    rk = dict(RACK_BASE)
    if vid in ("cl31", "cl32", "cl33"):
        rk.update(PSY_RACK)
    rk.update(rk_over)
    k = Kit({"id": vid, "title": title, "rack": rk})
    k.extra_defs = CLUB_DEFS + "\n" + GROOVE_DEFS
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
    hs, pr = TONE.get(vid, (-1.5, 0.0))
    base.master(raw, wav, mp3, hs_gain=hs, pres_gain=pr)
    return vid, True, f"{title} -> {mp3} (bufs={len(k.bufs)}, events={len(k.events)}){' WARN ' + str(warn[:3]) if warn else ''}"


def main():
    vids = sys.argv[1:] or list(TRACKS.keys())
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
