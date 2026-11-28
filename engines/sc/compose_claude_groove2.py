#!/usr/bin/env python3
"""
Rihwan House — Claude line, groove batch 2 for the Superdemon 5.0 trailer (cl18..cl24).

More of what landed in cl13 (fast tech house) and cl14 (hardgroove), plus two psytrance cuts.
All at 160 BPM: every 3.0 s cut is two bars, every nuke flash is a downbeat, the Bastion
breaks down and builds, ritual nodes + victory hit on their frames, silence from 33.9 s.

  cl18 GHETTO JACK        vocal-led tech house: jacking ghost claps, bouncy swung bass, Plaits
                          speech hooks on every bar, tabla + shaker, Am9/Dm9/Fmaj9/E7
  cl19 BREAK FUNKTION     hardgroove with Plead/Amen break chops, slap-style octave bass in A Dorian,
                          organ stabs, cowbell, ride and tom fills
  cl20 TRIBAL FLOOR       tribal hardgroove: rolling tom loops (taiko/ohkawa/P1/P2/tabla), shime
                          16ths, hypnotic modal-bell hits, minimal sub
  cl21 BASSLINE ROLLER    shuffled tech house roller: wobbling filter-sequenced bass, 2-step-ish hats,
                          rim syncopation, pitched-down vox, long dub echoes
  cl22 TEMPLE JACK        cl13 x cl14: Sidestick break loop + rolling tech-house bass + vox chops +
                          organ stabs + tabla congas + Phrygian push, peak-time
  cl23 FULL-ON PENTAGRAM  full-on psytrance: KBBB rolling bass with moving notes, gated pads, FM
                          chatter, swarm risers, A Phrygian colour
  cl24 NIGHT FOREST       dark / forest psy: rattling 32nd bass fills, modal/string chirps, breath,
                          metal, frozen clouds, glitch stutters + tape-stop into the Bastion

Usage:  python engines/sc/compose_claude_groove2.py            # renders cl18..cl24
"""
import os
import sys
import random
import subprocess
import concurrent.futures

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose_claude_sigil as base  # noqa: E402
from compose_claude_sigil import (mf, PAN5, BEAT, S16, BAR,  # noqa: E402
                                  T_TITLE_FULL, T_SIGIL, T_PORTAL, T_FADE, T_DROP1, T_BASTION,
                                  T_WARDEN_KILL, T_DROP2, T_PETAL_SNAP, T_CUT6, T_CUT7, T_VICTORY)
from compose_claude_worlds import Kit  # noqa: E402
from compose_claude_club import CLUB_DEFS, tkick  # noqa: E402
from compose_claude_groove import (GROOVE_DEFS, HC, HROOT, G, filt, glitch, hkick, clap, plaits, bass,  # noqa: E402
                                   organ, build_roll, flash_hit, segs160, ritual_and_victory)

HC.update({"Gm9": [55, 58, 62, 65, 69], "Bbmaj7": [58, 62, 65, 69], "Am(b9)": [57, 58, 64, 67]})
HROOT.update({"Gm9": 31, "Bbmaj7": 34, "Am(b9)": 33})


# ------------------------------------------------------------------ shared arrangement skeleton
def arrange(k, bar, chords1, chords3, intro, bastion, node, victory, ritual_chord, pickup=None, extras=None, swell=True):
    intro()
    for act, si, t0, t1, extra in segs160():
        act3 = act == "3"
        c = (chords3 if act3 else chords1)[si]
        flash_hit(k, t0, 0.95 if si == 0 else 0.8)
        bar(t0, c[0], act3, 0, False)
        bar(t0 + BAR, c[1], act3, 1, extra <= 0.12)
        if extra > 0.12 and pickup:
            pickup(t0 + 2 * BAR)
        if extras:
            extras(act3, si, t0, t1, c)
        if swell:
            k.swell(t1 - 0.006, 0.4, HC[c[0]], amp=0.06, nz=0.5)
        if act == "1" and si == 2:
            bastion()
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.5)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.4)
    if not base.FINAL_ENDING:
        flash_hit(k, T_CUT7, 1.0)
        bar(T_CUT7, ritual_chord, True, 0, False)
    ritual_and_victory(k, node, victory)


def breakdown_build(k, start=16.0, key="clap", amp1=0.42, lpf_from=None, hpf_from=None):
    kw = {"lpf": 18000.0, "lt": T_WARDEN_KILL - start}
    if hpf_from:
        kw.update(hpf=15.0, ht=T_WARDEN_KILL - start)
    filt(k, start, **kw)
    build_roll(k, start, T_WARDEN_KILL - 0.02, key=key, amp0=0.05, amp1=amp1)
    k.shatter(amp=0.75)
    k.swell(T_DROP2 - 0.006, 0.36, HC["Am9"], amp=0.12, nz=0.8, cf0=600.0, cf1=10000.0)


def std_victory(k, chord="Am9", kick=True):
    def v():
        k.rack(T_VICTORY, jpT60=4.2, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.12)
        if kick:
            hkick(k, T_VICTORY, 1.1)
        clap(k, T_VICTORY, 0.55)
        k.stab(T_VICTORY, HC[chord], amp=0.28, dec=0.7, cf=3200.0, room=0.9, wet=0.6)
        k.halo(T_VICTORY, 0.45, HC[chord], amp=0.08, atk=0.01, rel=2.4, bright=0.55, wetSend=1.2)
        k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)
    return v


def node_rolls(k, tn, span, idx, key="clap", amp=0.22):
    n_r = [2, 3, 4, 8][idx]
    for rj in range(n_r):
        k.one(tn + 0.04 + rj * ((span - 0.07) / n_r), key, amp + 0.05 * idx, rate=1.0 + 0.03 * rj, hp=280.0, room=0.3,
              pan=(-0.25 if rj % 2 else 0.25))


def hats_house(k, g, tb, gap_end, closed=0.42, opened=0.4, skip_open=False, shaker=0.0):
    for s in range(16):
        if gap_end and s == 15:
            continue
        if s % 4 == 2:
            if not skip_open:
                k.one(g.t(tb, s), "jazzOH", opened, rate=1.2, hp=3800.0, lp=14500.0, pan=0.32, dur=0.15)
        else:
            k.one(g.t(tb, s), "jazzHH", closed if s % 2 == 0 else closed * 0.72, rate=1.06, hp=5200.0, lp=15500.0,
                  pan=(-0.5 if s % 2 else 0.35), dur=0.05)
        if shaker > 0:
            k.one(g.t(tb, s), "feelHH2", shaker if s % 2 == 0 else shaker * 0.65, rate=1.3, hp=7000.0, lp=16000.0, pan=-0.55, dur=0.05)


def chop_loop(k, g, tb, key, amp, gap_end=False, hp=150.0, pan=0.0, edits=None, spread=0.3):
    for s in range(16):
        if gap_end and s == 15:
            continue
        si = edits.get(s, s) if edits else s
        k.chop(g.t(tb, s), key, si, S16 * 1.02, amp * (1.0 if s % 4 == 0 else 0.85), pan=pan + (spread if s % 2 else -spread),
               room=0.06, hp=hp)


# ================================================================== cl18 GHETTO JACK
def g_ghetto(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.014)
    bpat = [(2, 0, 1.0), (3, 12, 0.75), (5, 0, 0.8), (7, 0, 0.7), (10, 0, 1.0), (11, 12, 0.75), (13, 7, 0.8), (15, 0, 0.65)]
    vox = [(2, 0.15, 0), (3, 0.3, 0), (7, 0.55, 5), (10, 0.15, 0), (14, 0.7, 7)]

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            hkick(k, tb + s * S16, (1.0 if s == 0 else 0.94) * (1.0 if act3 else 0.9), f0=200.0, dec=0.28)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.6 if act3 else 0.52)
        for s in ((14,) if not act3 else (7, 14)):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "clap2", 0.24, hp=350.0, room=0.25, pan=(0.3 if s == 7 else -0.3))
        r = HROOT[chord]
        for s, off, a in bpat:
            if gap_end and s == 15:
                continue
            bass(k, g.t(tb, s), r + off, S16 * 0.85, amp=0.25 * a, cf=(1400.0 if act3 else 1000.0) * (1.15 if off else 1.0))
        hats_house(k, g, tb, gap_end, closed=0.4, shaker=(0.16 if act3 else 0.0))
        for s, key in ((1, "tablaNa"), (6, "tablaTin"), (9, "tablaTe"), (13, "tablaNa")):
            k.one(g.t(tb, s), key, 0.42, hp=150.0, pan=(0.6 if s % 2 else -0.55), room=0.2)
        base_m = 57 + (HROOT[chord] - 33) % 12
        for s, morph, off in vox:
            if gap_end and s == 14:
                continue
            if not act3 and s in (3, 7) and bi == 0:
                continue
            plaits(k, g.t(tb, s), base_m + off, engine=7, harm=0.6, timbre=0.5, morph=morph, decay=0.3, amp=0.42,
                   dur=S16 * 1.5, pan=(-0.35 if s % 2 else 0.35), wet=0.45)
        if act3:
            k.stab(g.t(tb, 11), HC[chord], amp=0.17, dec=0.12, cf=3000.0, room=0.75, wet=0.3, pan=0.25)

    def intro():
        filt(k, 0.01, lpf=300.0, lt=0.01)
        plaits(k, T_TITLE_FULL, 57, harm=0.6, morph=0.2, amp=0.35, dur=0.3, wet=1.0)
        bar(T_SIGIL - 0.05, "Am9", False, 1, False)
        filt(k, T_SIGIL, lpf=1000.0, lt=1.2)
        filt(k, T_FADE, lpf=260.0, lt=0.3)
        filt(k, 2.6, lpf=18000.0, lt=1.85)
        build_roll(k, 2.6, T_DROP1 - 0.04, amp0=0.06, amp1=0.45)
        for j in range(8):
            plaits(k, T_DROP1 - BEAT * 2 + j * S16, 57 + (j % 4) * 2, harm=0.6, morph=0.1 * j, amp=0.3 + 0.03 * j, dur=S16 * 0.8,
                   pan=(-0.3 if j % 2 else 0.3), wet=0.4)

    def bastion():
        k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
        filt(k, T_BASTION, lpf=700.0, lt=0.05)
        k.halo(T_BASTION, 3.2, HC["Dm9"], amp=0.022, atk=0.6, rel=0.4, bright=0.35, wetSend=1.2)
        for j, tt in enumerate((14.0, 14.375, 14.75, 15.125, 15.5)):
            plaits(k, tt, 57 + (0, 3, 5, 7, 10)[j], harm=0.6, morph=0.15 * j, amp=0.13, dur=0.25, pan=(-0.4 if j % 2 else 0.4), wet=1.0)
        breakdown_build(k, 16.0)
        k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)

    def node(idx, tn, span):
        hkick(k, tn, 1.0, f0=200.0)
        clap(k, tn, 0.5)
        k.stab(tn, [n + [0, 3, 5, 7][idx] for n in HC["Am9"]], amp=0.18, dec=0.25, cf=2800.0 + 500.0 * idx, room=0.7)
        bass(k, tn, [40, 43, 45, 47][idx], span * 0.8, amp=0.2, cf=1400.0)
        for j in range([2, 3, 4, 6][idx]):
            plaits(k, tn + j * span / [2, 3, 4, 6][idx], 57 + [0, 3, 5, 7][idx], harm=0.6, morph=0.1 * j, amp=0.3,
                   dur=span / [2, 3, 4, 6][idx] * 0.8, wet=0.5)

    arrange(k, bar, [("Am9", "Am9"), ("Dm9", "Am9"), ("Fmaj9", "E7")], [("Am9", "Dm9"), ("Fmaj9", "G6"), ("Am9", "E7")],
            intro, bastion, node, std_victory(k), "E7", pickup=lambda t: (clap(k, t, 0.3), clap(k, t + S16, 0.45)))


# ================================================================== cl19 BREAK FUNKTION
def g_funktion(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.01)
    slap = [(0, 0, 1.0), (3, 12, 0.8), (6, 0, 0.9), (8, 10, 0.7), (10, 0, 0.9), (11, 12, 0.8), (14, 7, 0.85)]

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.95) * (1.0 if act3 else 0.9), root=33, rumble=0.04, drive=2.3, dec=0.24,
                  click=0.55, f0=320.0, key=0.75)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.6 if act3 else 0.52, room=0.36)
        chop_loop(k, g, tb, "plead", 0.5 if act3 else 0.46, gap_end, edits=(None if bi == 0 else {13: 4, 14: 12}), spread=0.42)
        if act3:
            rng = random.Random(int(tb * 100))
            ed = {s: rng.randrange(48) for s in range(16) if s not in (0, 4, 12) and rng.random() < 0.35}
            for s in range(16):
                if gap_end and s == 15:
                    continue
                si = ed.get(s, s + 16 * (bi % 3))
                k.chop(g.t(tb, s), "amen", si, S16 * 1.02, 0.3, pan=(0.45 if s % 2 else -0.45), room=0.05, hp=300.0)
        r = HROOT[chord]
        for s, off, a in slap:
            bass(k, g.t(tb, s), r + off, S16 * (0.7 if off else 1.4), amp=0.26 * a, cf=2600.0 if off else 1500.0, cfEnd=260.0,
                 decay=0.05, res=0.2, drive=3.0, sub=0.8)
        for s in range(0, 16, 2):
            k.one(g.t(tb, s), "jazzOH", 0.2 if s % 4 else 0.26, rate=1.85, hp=6000.0, lp=16000.0, pan=-0.5, dur=0.28)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "jazzOH", 0.34, rate=1.3, hp=3800.0, lp=15000.0, pan=0.35, dur=0.12)
        for s in (3, 10):
            organ(k, g.t(tb, s), HC[chord][:4], dur=0.13, amp=0.07 if act3 else 0.062, bright=0.85)
        if act3:
            for s in (5, 13):
                k.one(g.t(tb, s), "cowbell", 0.2, rate=1.0 if s == 5 else 1.335, hp=400.0, pan=0.55, room=0.2)
        if bi == 1:
            for j, (s, key, rate) in enumerate(((12, "jazzP2", 1.0), (13, "jazzP2", 0.89), (14, "jazzP1", 1.2), (15, "jazzP1", 1.0))):
                if gap_end and s == 15:
                    continue
                k.one(g.t(tb, s), key, 0.3, rate=rate, hp=80.0, lp=9000.0, pan=(0.4 - 0.25 * j), room=0.25)

    def intro():
        filt(k, 0.01, lpf=300.0, lt=0.01)
        chop_loop(k, g, T_SIGIL - 0.05, "plead", 0.45)
        filt(k, T_SIGIL, lpf=1300.0, lt=1.3)
        filt(k, T_FADE, lpf=300.0, lt=0.3)
        organ(k, T_PORTAL, HC["Am7"], dur=0.6, amp=0.06, wet=0.8)
        filt(k, 2.7, lpf=18000.0, lt=1.75)
        t, j = 2.7, 0
        while t < T_DROP1 - 0.04:
            k.one(t, "jazzP2" if j % 2 else "jazzP1", 0.12 + 0.3 * ((t - 2.7) / 1.77), rate=1.0 + 0.01 * j, hp=80.0,
                  pan=(-0.3 if j % 2 else 0.3), room=0.2)
            t += BEAT / 2 if t < 3.9 else S16
            j += 1
        k.sweep(T_DROP1 - 1.8, 1.78, amp=0.1, cf0=300.0, cf1=9000.0, rq=0.3)

    def bastion():
        k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
        filt(k, T_BASTION, lpf=650.0, hpf=170.0, lt=0.05, ht=0.05)
        for b in range(2):
            chop_loop(k, g, T_BASTION + 0.2 + b * BAR, "plead", 0.15)
        organ(k, T_BASTION + 0.1, HC["Am7"], dur=1.4, amp=0.036, wet=1.0)
        organ(k, T_BASTION + 1.6, HC["D9"][:4], dur=1.3, amp=0.036, wet=1.0)
        breakdown_build(k, 16.0, hpf_from=True)
        k.rack(T_DROP2 - 0.01, jpT60=2.6, wetMix=1.0)

    def node(idx, tn, span):
        tkick(k, tn, 1.0, root=33, rumble=0.05, drive=2.3)
        clap(k, tn, 0.55)
        organ(k, tn, [n + [0, 2, 3, 5][idx] for n in HC["Am7"]], dur=span * 0.6, amp=0.075)
        bass(k, tn, [38, 40, 41, 43][idx], span * 0.8, amp=0.24, cf=2000.0, decay=0.08)
        node_rolls(k, tn, span, idx, key="jazzP2", amp=0.24)

    arrange(k, bar, [("Am7", "D9"), ("Am7", "D9"), ("Fmaj9", "G6")], [("Am7", "D9"), ("Fmaj9", "G6"), ("Am7", "E7")],
            intro, bastion, node, std_victory(k, "Am9"), "E7",
            pickup=lambda t: [k.one(t + r * S16, "jazzP2", 0.35 + 0.1 * r, rate=1.1 - 0.1 * r, hp=80.0, room=0.3) for r in range(2)])


# ================================================================== cl20 TRIBAL FLOOR
def g_tribal(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.008)
    toms_a = [(0, "taiko2", 1.0), (2, "ohkawaM", 1.0), (3, "jazzP2", 1.0), (5, "ohkawaO", 1.12), (6, "taiko2", 1.12), (8, "jazzP1", 1.2),
              (10, "ohkawaM", 1.12), (11, "jazzP2", 0.89), (13, "tablaGe", 1.0), (14, "taiko2", 0.9)]
    toms_b = [(0, "taiko2", 1.0), (3, "jazzP2", 1.0), (4, "ohkawaM", 1.0), (6, "taiko2", 1.12), (7, "ohkawaO", 1.0), (9, "jazzP1", 1.2),
              (10, "ohkawaM", 1.12), (12, "jazzP2", 1.0), (13, "jazzP2", 0.89), (14, "jazzP1", 1.2), (15, "jazzP1", 1.0)]

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.95) * (1.0 if act3 else 0.9), root=HROOT[chord], rumble=0.07, drive=2.4,
                  dec=0.24, click=0.55, f0=320.0, key=0.75)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.58 if act3 else 0.5, room=0.38)
        for s, key, rate in (toms_a if bi == 0 else toms_b):
            if gap_end and s == 15:
                continue
            k.one(g.t(tb, s), key, 0.32 if act3 else 0.27, rate=rate, hp=80.0, lp=9000.0, pan=PAN5[s % 5] * 0.7, room=0.25)
        for s in range(16):
            if gap_end and s == 15:
                continue
            acc = 1.0 if ((s + bi * 16) % 5 == 0) else 0.5
            k.one(g.t(tb, s), "shime" if s % 2 == 0 else "shimeMute", 0.15 * acc, hp=180.0, lp=10000.0, pan=0.5, room=0.15)
        for s in range(0, 16, 2):
            k.one(g.t(tb, s), "jazzOH", 0.18 if s % 4 else 0.24, rate=1.85, hp=6000.0, lp=16000.0, pan=-0.5, dur=0.28)
        if act3:
            for s in (2, 6, 10, 14):
                if gap_end and s == 14:
                    continue
                k.one(g.t(tb, s), "jazzOH", 0.32, rate=1.3, hp=3800.0, lp=15000.0, pan=0.35, dur=0.12)
        r = HROOT[chord]
        for s in (3, 10):
            plaits(k, g.t(tb, s), r + 36 + (7 if s == 10 else 0), engine=12, harm=0.3, timbre=0.7, morph=0.6, decay=0.6,
                   amp=0.32 if act3 else 0.26, dur=0.5, pan=(-0.35 if s == 3 else 0.35), wet=0.7, hp=250.0)
        for s in (2, 10):
            k.sub(g.t(tb, s), S16 * 2.5, r, amp=0.2, rel=0.05)

    def extras(act3, si, t0, t1, c):
        if act3:
            k.halo(t0, (t1 - t0) - 0.12, HC[c[0]], amp=0.045, atk=0.3, rel=0.4, bright=0.55, br=0.4, wetSend=1.1)

    def intro():
        filt(k, 0.01, lpf=350.0, lt=0.01)
        k.one(T_TITLE_FULL, "taiko", 0.3, rate=0.86, hp=30.0, lp=3000.0, wet=0.9)
        for s, key, rate in toms_a:
            k.one(T_SIGIL + s * S16, key, 0.36, rate=rate, hp=80.0, pan=PAN5[s % 5] * 0.7, room=0.3)
        filt(k, T_SIGIL, lpf=1400.0, lt=1.3)
        filt(k, T_FADE, lpf=320.0, lt=0.3)
        filt(k, 2.6, lpf=18000.0, lt=1.85)
        t, gap, j = 2.65, 0.42, 0
        while t < T_DROP1 - 0.05:
            k.one(t, "taiko", 0.07 + 0.2 * (j / 14.0), rate=1.0 + 0.004 * j, hp=40.0, lp=4800.0, pan=(-0.25 if j % 2 else 0.25), room=0.1)
            t += gap
            gap = max(0.045, gap * 0.8)
            j += 1

    def bastion():
        k.rack(T_BASTION, jpT60=4.6, wetMix=0.95)
        filt(k, T_BASTION, lpf=800.0, lt=0.05)
        for b in range(2):
            for s, key, rate in toms_a:
                k.one(T_BASTION + 0.2 + b * BAR + s * S16, key, 0.2, rate=rate, hp=80.0, pan=PAN5[s % 5] * 0.7, room=0.3)
        for j, tt in enumerate((14.1, 14.85, 15.6)):
            plaits(k, tt, 69 + (0, 7, 3)[j], engine=12, harm=0.3, timbre=0.7, morph=0.6, decay=0.8, amp=0.32, dur=0.8, wet=1.2, hp=250.0)
        breakdown_build(k, 16.0, key="taiko2", amp1=0.4)
        k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)

    def node(idx, tn, span):
        tkick(k, tn, 1.0, root=33, rumble=0.07, drive=2.4)
        k.one(tn, "taiko", 0.45 + 0.04 * idx, rate=1.0 + 0.05 * idx, hp=50.0, wet=0.35)
        plaits(k, tn, [62, 67, 72, 76][idx], engine=12, harm=0.3, timbre=0.7, morph=0.6, decay=0.7, amp=0.32, dur=span, wet=1.0, hp=250.0)
        node_rolls(k, tn, span, idx, key="ohkawaM", amp=0.26)

    arrange(k, bar, [("Am7", "Am7"), ("Am7", "Am7"), ("Fmaj9", "G6")], [("Am9", "Am9"), ("Fmaj9", "Fmaj9"), ("Am9", "G6")],
            intro, bastion, node, std_victory(k, "Am9"), "Dm9", extras=extras,
            pickup=lambda t: [k.one(t + r * S16, "taiko2", 0.3 + 0.1 * r, rate=1.15 + 0.1 * r, hp=100.0, room=0.3) for r in range(2)])


# ================================================================== cl21 BASSLINE ROLLER
def g_roller(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.02)
    cfseq = [700, 1500, 1100, 2400, 900, 1800, 1300, 2800, 800, 1600, 1200, 2600, 950, 2000, 1400, 3000]
    notes = [0, 0, 12, 0, 0, 0, 7, 0, 0, 12, 0, 0, 10, 0, 7, 12]

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            hkick(k, tb + s * S16, (1.0 if s == 0 else 0.94) * (1.0 if act3 else 0.9), f0=210.0, dec=0.28)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.58 if act3 else 0.5)
        r = HROOT[chord]
        for s in range(16):
            if s % 4 == 0 or (gap_end and s == 15):
                continue
            bass(k, g.t(tb, s), r + notes[s], S16 * 0.9, amp=0.19 if s % 2 else 0.22, cf=cfseq[s] * (1.0 if act3 else 0.75), cfEnd=220.0,
                 decay=0.07, res=0.5, drive=2.6, sub=0.8)
        for s in (2, 3, 6, 10, 11, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "jazzHH", 0.5 if s % 2 == 0 else 0.36, rate=1.1, hp=5200.0, pan=(-0.6 if s % 2 else 0.5), dur=0.05)
        for s in (2, 10):
            k.one(g.t(tb, s), "jazzOH", 0.36, rate=1.25, hp=3800.0, pan=0.35, dur=0.14)
        for s in (3, 6, 11, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "block", 0.26, rate=1.15, hp=700.0, pan=(-0.7 if s % 2 else 0.7), room=0.2)
        if act3:
            for s in range(16):
                k.one(g.t(tb, s), "feelHH2", 0.12 if s % 2 else 0.18, rate=1.3, hp=7000.0, lp=16000.0, pan=-0.5, dur=0.05)
            k.stab(g.t(tb, 7), HC[chord], amp=0.17, dec=0.2, cf=2400.0, room=0.95, wet=0.4, pan=0.2)
            k.halo(tb, BAR - 0.05, HC[chord], amp=0.03, atk=0.2, rel=0.3, bright=0.55, wetSend=1.1)
        if bi == 1:
            plaits(k, g.t(tb, 6), 50, engine=7, harm=0.6, timbre=0.35, morph=0.25, decay=0.35, amp=0.42, dur=S16 * 2.5, pan=-0.2, wet=0.6)
            if not gap_end:
                plaits(k, g.t(tb, 14), 50, engine=7, harm=0.6, timbre=0.35, morph=0.25, decay=0.35, amp=0.36, dur=S16 * 1.5, pan=0.2, wet=0.6)

    def intro():
        filt(k, 0.01, lpf=280.0, lt=0.01)
        k.stab(T_TITLE_FULL, HC["Dm9"], amp=0.14, dec=0.3, cf=1500.0, room=1.0, wet=0.6)
        bar(T_SIGIL - 0.05, "Dm9", False, 1, False)
        filt(k, T_SIGIL, lpf=900.0, lt=1.2)
        filt(k, T_FADE, lpf=250.0, lt=0.3)
        filt(k, 2.6, lpf=18000.0, lt=1.85)
        build_roll(k, 2.6, T_DROP1 - 0.04, key="block", amp0=0.06, amp1=0.4, rate0=1.0, rate1=1.3)
        k.sweep(T_DROP1 - 1.8, 1.78, amp=0.1, cf0=300.0, cf1=9000.0, rq=0.3)

    def bastion():
        k.rack(T_BASTION, jpT60=4.6, wetMix=0.95)
        filt(k, T_BASTION, lpf=600.0, lt=0.05)
        for j, tt in enumerate((14.0, 14.75, 15.5)):
            k.stab(tt, HC[("Dm9", "Am9", "Fmaj9")[j]], amp=0.2, dec=0.35, cf=1600.0, room=1.0, wet=0.6)
        t = T_BASTION + 0.375
        while t < 15.9:
            bass(k, t, 38, S16 * 1.5, amp=0.08, cf=450.0, cfEnd=200.0)
            t += 2 * S16
        plaits(k, 15.2, 50, harm=0.6, timbre=0.35, morph=0.25, decay=0.6, amp=0.25, dur=0.4, wet=1.2)
        breakdown_build(k, 16.0, key="block", amp1=0.38)
        k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)

    def node(idx, tn, span):
        hkick(k, tn, 1.0, f0=210.0)
        clap(k, tn, 0.5)
        n_s = max(2, int(span / S16))
        for j in range(n_s):
            bass(k, tn + j * (span / n_s), [38, 40, 41, 43][idx] + (12 if j % 2 else 0), (span / n_s) * 0.85, amp=0.22,
                 cf=1200.0 + 400.0 * idx, res=0.5)
        k.stab(tn, [n + [0, 2, 3, 5][idx] for n in HC["Dm9"]], amp=0.18, dec=0.3, room=0.9)
        node_rolls(k, tn, span, idx, key="block", amp=0.22)

    arrange(k, bar, [("Dm9", "Am9"), ("Dm9", "Am9"), ("Fmaj9", "E7")], [("Dm9", "Am9"), ("Bbmaj7", "Am9"), ("Fmaj9", "E7")],
            intro, bastion, node, std_victory(k, "Am9"), "E7",
            pickup=lambda t: [k.one(t + r * S16, "block", 0.3 + 0.1 * r, rate=1.2 + 0.1 * r, hp=600.0, room=0.3) for r in range(2)])


# ================================================================== cl22 TEMPLE JACK (13 x 14)
def g_templejack(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.012)
    bpat = [(2, 0, 1.0), (3, 0, 0.7), (6, 12, 0.85), (7, 0, 0.7), (10, 0, 1.0), (11, 0, 0.7), (14, 7, 0.85), (15, 0, 0.6)]

    def bar(tb, chord, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.95) * (1.0 if act3 else 0.9), root=33, rumble=0.04, drive=2.2, dec=0.26,
                  click=0.5, f0=280.0, key=0.78)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.62 if act3 else 0.54, room=0.36)
        chop_loop(k, g, tb, "sdstck", 0.42 if act3 else 0.38, gap_end, edits=(None if bi == 0 else {13: 4, 14: 12, 15: 15}))
        r = HROOT[chord]
        for s, off, a in bpat:
            if gap_end and s == 15:
                continue
            bass(k, g.t(tb, s), r + off, S16 * 0.85, amp=0.24 * a, cf=(1300.0 if act3 else 1000.0) * (1.2 if off else 1.0))
        hats_house(k, g, tb, gap_end, closed=0.36, opened=0.36, shaker=(0.14 if act3 else 0.0))
        for s in range(0, 16, 4):
            k.one(g.t(tb, s), "jazzOH", 0.18, rate=1.85, hp=6000.0, lp=16000.0, pan=-0.55, dur=0.28)
        for s, key in ((3, "tablaNa"), (7, "tablaTin"), (9, "tablaNa"), (14, "tablaTin")):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), key, 0.44, hp=120.0, pan=(0.62 if s % 2 else -0.58), room=0.18)
        organ(k, g.t(tb, 3), HC[chord][:4], dur=0.13, amp=0.06, bright=0.85)
        if act3:
            organ(k, g.t(tb, 10), HC[chord][:4], dur=0.13, amp=0.06, bright=0.85)
            for s in (5, 13):
                k.one(g.t(tb, s), "cowbell", 0.18, rate=1.0 if s == 5 else 1.122, hp=400.0, pan=0.55, room=0.2)
            if bi == 1 and not gap_end:
                organ(k, g.t(tb, 14), HC["Bb"], dur=0.2, amp=0.07, bright=0.85)
        if bi == 1:
            for s, morph in ((6, 0.2), (10, 0.45), (11, 0.6)):
                plaits(k, g.t(tb, s), 57 + (7 if s == 11 else 0), engine=7, harm=0.25, timbre=0.55, morph=morph, decay=0.35,
                       amp=0.38, dur=S16 * 1.6, pan=(-0.3 if s % 2 else 0.3), wet=0.5)

    def intro():
        filt(k, 0.01, lpf=300.0, lt=0.01)
        plaits(k, T_TITLE_FULL, 57, harm=0.25, morph=0.3, amp=0.32, dur=0.4, wet=1.0)
        chop_loop(k, g, T_SIGIL - 0.05, "sdstck", 0.45)
        bar(T_SIGIL - 0.05, "Am9", False, 0, False)
        filt(k, T_SIGIL, lpf=1100.0, lt=1.3)
        filt(k, T_FADE, lpf=280.0, lt=0.3)
        filt(k, 2.6, lpf=18000.0, lt=1.85)
        build_roll(k, 2.6, T_DROP1 - 0.04, amp0=0.06, amp1=0.45)
        k.sweep(T_DROP1 - 1.8, 1.78, amp=0.1, cf0=300.0, cf1=9000.0, rq=0.3)

    def bastion():
        k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
        filt(k, T_BASTION, lpf=650.0, hpf=170.0, lt=0.05, ht=0.05)
        for b in range(2):
            chop_loop(k, g, T_BASTION + 0.2 + b * BAR, "sdstck", 0.15)
        organ(k, T_BASTION + 0.1, HC["Am7"], dur=1.4, amp=0.036, wet=1.0)
        organ(k, T_BASTION + 1.6, HC["Fmaj9"], dur=1.3, amp=0.036, wet=1.0)
        for j, tt in enumerate((14.1, 14.5, 14.85, 15.3)):
            plaits(k, tt, 57 + (0, 7, 5, 12)[j], harm=0.25, morph=0.2 * j, amp=0.2, dur=0.3, pan=(-0.4 if j % 2 else 0.4), wet=0.9)
        breakdown_build(k, 16.0, hpf_from=True)
        k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)

    def node(idx, tn, span):
        tkick(k, tn, 1.0, root=33, rumble=0.05, drive=2.2)
        clap(k, tn, 0.55)
        organ(k, tn, [n + [0, 2, 3, 5][idx] for n in HC["Am7"]], dur=span * 0.6, amp=0.075)
        bass(k, tn, [40, 43, 45, 47][idx], span * 0.8, amp=0.2, cf=1400.0)
        plaits(k, tn + span * 0.5, 57 + [0, 3, 5, 7][idx], harm=0.25, morph=0.2 * idx, amp=0.35, dur=span * 0.4, wet=0.5)
        node_rolls(k, tn, span, idx, key="jazzP2", amp=0.24)

    arrange(k, bar, [("Am9", "D9"), ("Am9", "D9"), ("Am9", "Fmaj9")], [("Am9", "D9"), ("Fmaj9", "G6"), ("Am9", "E7")],
            intro, bastion, node, std_victory(k, "Am9"), "E7",
            pickup=lambda t: (clap(k, t, 0.3), clap(k, t + S16, 0.45)))


# ================================================================== psytrance helpers
def psykick(k, t, amp=1.0, dec=0.21):
    k.s_new(t, "clKickSyn", out=30, amp=0.6 * amp, f0=420.0, f1=55.0, sweep=0.035, dec=dec, click=0.6, drive=2.2)
    k.key(t, 0.5, 0.1)


def gate_pad(k, t0, t1, notes, amp=0.05, cf=4000.0, rate=None, width=0.42):
    for i, m in enumerate(notes):
        k.s_new(t0 + i * 0.002, "clGatePad", out=4, wet=10, freq=mf(m), dur=float(t1 - t0 - 0.06), atk=0.01, rel=0.1, amp=amp,
                pan=PAN5[i % 5], gateRate=(1.0 / S16) if rate is None else rate, gateWidth=width, gateDepth=0.9, cf=cf, wetSend=0.9)


# ================================================================== cl23 FULL-ON PENTAGRAM
def g_fullon(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.0)
    rng = random.Random(23)
    # moving full-on bassline: per beat, three notes after the kick
    lines = {"A": [[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 3, 7]], "F": [[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 4, 7]],
             "Bb": [[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 2, 4]], "G": [[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 2, 5]],
             "E": [[0, 0, 12], [0, 0, 7], [0, 12, 0], [0, 1, 4]]}
    root = {"A": 33, "F": 29 + 12, "Bb": 34, "G": 31, "E": 40}
    pads = {"A": [57, 60, 64, 69], "F": [57, 60, 65, 69], "Bb": [58, 62, 65, 70], "G": [55, 59, 62, 67], "E": [56, 59, 64, 68]}

    def bar(tb, ch, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            psykick(k, tb + s * S16, (1.0 if s == 0 else 0.94) * (1.0 if act3 else 0.88))
        r = root[ch]
        for beat in range(4):
            for j in (1, 2, 3):
                s = beat * 4 + j
                if gap_end and s == 15:
                    continue
                off = lines[ch][beat if bi == 1 else 0][j - 1]
                bass(k, tb + s * S16, r + off, S16 * 0.82, amp=0.24 * (1.0 if j == 1 else 0.86), cf=(900.0 + (2200.0 if act3 else 1300.0)),
                     cfEnd=170.0, decay=0.06, res=0.25, drive=2.4, sub=0.8, hp=120.0)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(tb + s * S16, "jazzOH", 0.38, rate=1.5, hp=5000.0, lp=16000.0, pan=0.3, dur=0.1)
        if act3:
            for s in (4, 12):
                clap(k, tb + s * S16, 0.5)
            for s in range(16):
                if gap_end and s == 15:
                    continue
                k.one(tb + s * S16, "feelHH", 0.4 if s % 2 == 0 else 0.28, hp=6500.0, lp=16000.0, pan=(-0.6 if s % 4 == 1 else 0.6), dur=0.04)
        for s in rng.sample([3, 5, 7, 9, 11, 13], 3 if act3 else 2):
            plaits(k, tb + s * S16, rng.choice([69, 72, 76, 81, 84]), engine=2, harm=rng.uniform(0.2, 0.7), timbre=0.6, morph=0.4,
                   decay=0.2, amp=0.15, dur=S16 * 1.2, pan=rng.choice([-0.7, -0.4, 0.4, 0.7]), wet=0.8, lpgc=0.3)

    def extras(act3, si, t0, t1, c):
        gate_pad(k, t0, t0 + BAR, pads[c[0]], amp=0.05 if act3 else 0.04, cf=5200.0 if act3 else 3000.0)
        gate_pad(k, t0 + BAR, t1, pads[c[1]], amp=0.05 if act3 else 0.04, cf=5400.0 if act3 else 3200.0)
        k.sweep(t0 + BAR * 0.5, BAR, amp=0.08, cf0=500.0, cf1=7000.0, pan0=(-0.9 if si % 2 else 0.9), pan1=(0.9 if si % 2 else -0.9))
        if act3:
            plaits(k, t0 + BAR, 45, engine=8, harm=0.5, timbre=0.5, morph=0.7, decay=0.9, amp=0.08, dur=BAR - 0.1, wet=1.2, hp=200.0)

    def intro():
        filt(k, 0.01, lpf=18000.0, lt=0.01)
        k.sweep(0.25, 0.6, amp=0.07, cf0=200.0, cf1=6000.0, pan0=-0.9, pan1=0.9)
        for j in range(6):
            plaits(k, T_SIGIL + j * 0.09, [81, 76, 72, 69, 64, 57][j], engine=2, harm=0.3 + 0.1 * j, timbre=0.6, decay=0.3, amp=0.14,
                   dur=0.3, pan=PAN5[j % 5], wet=1.0)
        gate_pad(k, T_SIGIL, 2.3, pads["A"], amp=0.03, cf=1800.0)
        k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
        filt(k, 2.9, lpf=400.0, lt=0.05)
        bar(T_DROP1 - BAR, "A", False, 0, False)
        filt(k, T_DROP1 - BAR + 0.01, lpf=18000.0, lt=BAR - 0.05)
        k.sweep(T_DROP1 - 1.5, 1.48, amp=0.1, cf0=300.0, cf1=10000.0, rq=0.25, pan0=0.9, pan1=-0.9)

    def bastion():
        k.rack(T_BASTION, jpT60=4.5, wetMix=0.95, clPit=12.0, clMix=0.7)
        k.rack(T_BASTION + 2.0, clPit=0.0, clMix=0.5)
        filt(k, T_BASTION, lpf=1500.0, lt=0.05)
        gate_pad(k, T_BASTION, 16.9, pads["F"], amp=0.025, cf=2000.0, rate=1.0 / (2 * S16), width=0.5)
        t = T_BASTION + 0.75
        while t < T_WARDEN_KILL - 0.05:
            u = (t - T_BASTION) / (T_WARDEN_KILL - T_BASTION)
            bass(k, t, 41, S16 * 1.6, amp=0.025 + 0.05 * u, cf=250.0 + 900.0 * u, cfEnd=150.0, decay=0.12)
            t += 2 * S16
        plaits(k, 15.4, 45, engine=8, harm=0.5, timbre=0.5, morph=0.7, decay=0.9, amp=0.08, dur=1.5, wet=1.2, hp=200.0)
        filt(k, 16.1, lpf=18000.0, lt=0.85)
        t = T_WARDEN_KILL - 0.6
        while t < T_WARDEN_KILL - 0.03:
            psykick(k, t, 0.35 + 0.4 * ((t - (T_WARDEN_KILL - 0.6)) / 0.6), dec=0.08)
            t += S16
        k.shatter(amp=0.75)
        t = T_WARDEN_KILL + S16
        while t < T_DROP2 - 0.04:
            psykick(k, t, 0.4, dec=0.07)
            t += S16
        k.swell(T_DROP2 - 0.006, 0.36, pads["A"] + [72], amp=0.12, nz=0.8, cf0=600.0, cf1=10000.0)
        k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0, clMix=0.55)

    def node(idx, tn, span):
        psykick(k, tn, 1.0)
        m = [38, 43, 46, 40][idx]
        n_s = max(2, int(span / (S16 * 0.75)))
        for j in range(n_s):
            bass(k, tn + j * (span / n_s), m + (12 if j % 2 else 0), (span / n_s) * 0.8, amp=0.22, cf=1000.0 + 300.0 * idx)
        plaits(k, tn + 0.02, [74, 79, 82, 88][idx], engine=2, harm=0.5, timbre=0.6, decay=0.4, amp=0.16, dur=0.4, wet=1.0)
        k.zap(tn, 6000.0 + 800.0 * idx, 200.0, 0.18, 0.1, pan=(-0.6 + 0.4 * idx))

    def victory():
        k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15, clPit=0.0)
        flash_hit(k, T_VICTORY, 1.15)
        psykick(k, T_VICTORY, 1.1, dec=0.3)
        k.sub(T_VICTORY, 0.35, 33, amp=0.34, rel=1.5)
        k.halo(T_VICTORY, 0.45, pads["A"] + [72], amp=0.08, atk=0.01, rel=2.4, bright=0.55, wetSend=1.2)
        if not base.FINAL_ENDING:   # final mode: no 5-note Plaits cascade (the old end chime)
            for j in range(5):
                plaits(k, T_VICTORY + j * 0.06, [88, 84, 81, 76, 69][j], engine=2, harm=0.4, timbre=0.6, decay=0.5, amp=0.12,
                       dur=0.6, pan=PAN5[j], wet=1.2)

    arrange(k, bar, [("A", "A"), ("A", "F"), ("A", "G")], [("A", "A"), ("F", "Bb"), ("A", "E")], intro, bastion, node, victory, "E",
            extras=extras, swell=False,
            pickup=lambda t: [k.zap(t + r * S16, 4000.0 + 1000.0 * r, 300.0, 0.1, 0.09, pan=(0.6 if r else -0.6)) for r in range(2)])


# ================================================================== cl24 NIGHT FOREST (dark / forest psy)
def g_forest(k):
    k.tail.append((101, "clGlitch"))
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.0)
    rng = random.Random(24)
    root = {"A": 33, "Bb": 34, "F": 41, "E": 40, "D": 38}
    pads = {"A": [57, 58, 64, 67], "Bb": [58, 62, 65, 69], "F": [53, 57, 60, 64], "E": [52, 56, 59, 62], "D": [50, 53, 57, 60]}

    def bar(tb, ch, act3, bi, gap_end):
        for s in (0, 4, 8, 12):
            psykick(k, tb + s * S16, (1.0 if s == 0 else 0.94) * (1.0 if act3 else 0.88), dec=0.18)
        r = root[ch]
        for beat in range(4):
            rattle = act3 and beat == 3 and bi == 1
            for j in (1, 2, 3):
                s = beat * 4 + j
                if gap_end and s == 15:
                    continue
                if rattle and j >= 2:
                    for h in range(2):
                        bass(k, tb + s * S16 + h * S16 / 2, r + (1 if h else 0), S16 * 0.4, amp=0.22, cf=1800.0, cfEnd=200.0, decay=0.03,
                             res=0.3, drive=2.6, sub=0.7, hp=120.0)
                    continue
                bass(k, tb + s * S16, r, S16 * 0.8, amp=0.24 * (1.0 if j == 1 else 0.85), cf=(700.0 + (1600.0 if act3 else 900.0)),
                     cfEnd=150.0, decay=0.05, res=0.3, drive=2.6, sub=0.8, hp=120.0)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(tb + s * S16, "jazzOH", 0.34, rate=1.6, hp=5500.0, lp=16000.0, pan=0.35, dur=0.08)
        for s in range(16):
            if gap_end and s == 15:
                continue
            if act3 or s % 2 == 1:
                k.one(tb + s * S16, "feelHH", 0.34 if s % 2 else 0.24, hp=6500.0, lp=16000.0, pan=(-0.5 if s % 4 == 1 else 0.4), dur=0.04)
        if act3:
            for s in (4, 12):
                k.one(tb + s * S16, "worldSN", 0.32, rate=0.95, hp=250.0, lp=10000.0, room=0.3, wet=0.1)
                k.one(tb + s * S16, "clap", 0.3, hp=350.0, room=0.3)
        for s in rng.sample([3, 5, 7, 9, 11, 13, 15], 3 if act3 else 2):
            eng = rng.choice([11, 12])
            plaits(k, tb + s * S16, rng.choice([64, 69, 70, 76, 81, 82]), engine=eng, harm=rng.uniform(0.2, 0.8), timbre=rng.uniform(0.3, 0.8),
                   morph=rng.uniform(0.3, 0.8), decay=0.35, amp=0.2, dur=0.35, pan=rng.choice([-0.8, -0.5, 0.5, 0.8]), wet=0.9, hp=300.0)
        if bi == 1 and rng.random() < 0.6:
            k.one(tb + rng.choice([5, 9, 13]) * S16, f"metal{rng.randrange(8)}", 0.16, rate=0.5, hp=300.0, wet=0.8, pan=rng.choice([-0.6, 0.6]))

    def stutter_into(t1):
        glitch(k, t1 - 2 * S16, rep=1, repLen=S16 / 2)
        glitch(k, t1 - S16, rep=2, repLen=S16 / 4)
        glitch(k, t1 - 0.004, rep=0)

    def extras(act3, si, t0, t1, c):
        k.halo(t0, (t1 - t0) - 0.12, pads[c[0]], amp=0.03 if not act3 else 0.04, atk=0.4, rel=0.4, bright=0.35, br=(0.35 if act3 else 0.0),
               wetSend=1.2)
        if not (si == 2 and not act3) and not (act3 and si == 2):
            stutter_into(t1)

    def intro():
        filt(k, 0.01, lpf=18000.0, lt=0.01)
        k.breath_in(0.9, 0.45, amp=6.0, rate=0.8)
        for j in range(5):
            plaits(k, T_SIGIL + j * 0.12, [76, 70, 69, 64, 58][j], engine=12, harm=0.4, timbre=0.6, morph=0.6, decay=0.6, amp=0.16,
                   dur=0.6, pan=PAN5[j], wet=1.2, hp=300.0)
        k.halo(T_SIGIL, 1.5, pads["A"], amp=0.03, atk=0.4, rel=0.6, bright=0.3, wetSend=1.2)
        k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
        filt(k, 2.9, lpf=450.0, lt=0.05)
        bar(T_DROP1 - BAR, "A", False, 0, False)
        filt(k, T_DROP1 - BAR + 0.01, lpf=18000.0, lt=BAR - 0.05)
        stutter_into(T_DROP1)

    def bastion():
        glitch(k, T_BASTION - 0.5, rep=0, stop=1, stopDur=0.46)
        glitch(k, T_BASTION, stop=0)
        k.rack(T_BASTION, jpT60=5.0, wetMix=0.8, clFreeze=1.0, clMix=0.55)
        k.rack(T_BASTION + 1.6, clFreeze=0.0, clMix=0.55)
        filt(k, T_BASTION, lpf=1300.0, lt=0.05)
        k.halo(T_BASTION, 3.2, pads["E"], amp=0.015, atk=0.8, rel=0.4, bright=0.25, wetSend=1.3)
        for j in range(6):
            plaits(k, 13.9 + j * 0.45, [58, 64, 70, 57, 63, 69][j], engine=12, harm=0.5, timbre=0.5, morph=0.7, decay=0.8, amp=0.07,
                   dur=0.6, pan=PAN5[j % 5], wet=1.3, hp=300.0)
        t = T_BASTION + 0.75
        while t < T_WARDEN_KILL - 0.05:
            u = (t - T_BASTION) / (T_WARDEN_KILL - T_BASTION)
            bass(k, t, 40, S16 * 1.6, amp=0.018 + 0.035 * u, cf=220.0 + 900.0 * u, cfEnd=150.0, decay=0.12)
            t += 2 * S16
        k.breath_in(T_WARDEN_KILL - 0.02, 0.46, amp=6.0, rate=0.85)
        filt(k, 16.2, lpf=18000.0, lt=0.75)
        k.shatter(amp=0.8)
        stutter_into(T_DROP2)
        k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0, clMix=0.55)

    def node(idx, tn, span):
        glitch(k, tn, rep=0)
        psykick(k, tn, 1.0)
        m = [38, 41, 46, 40][idx]
        n_s = max(2, int(span / (S16 * 0.5)))
        for j in range(n_s):
            bass(k, tn + j * (span / n_s), m + (1 if j % 3 == 2 else 0), (span / n_s) * 0.8, amp=0.22, cf=1000.0 + 300.0 * idx, decay=0.04)
        plaits(k, tn, [62, 65, 70, 76][idx], engine=12, harm=0.4, timbre=0.6, morph=0.6, decay=0.6, amp=0.2, dur=span, wet=1.2, hp=300.0)
        glitch(k, tn + span * 0.55, rep=1 + idx, repLen=S16 / (2 ** idx))

    def victory():
        glitch(k, T_VICTORY - 0.004, rep=0)
        k.rack(T_VICTORY, jpT60=4.6, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.15)
        psykick(k, T_VICTORY, 1.1, dec=0.3)
        k.sub(T_VICTORY, 0.35, 33, amp=0.34, rel=1.5)
        k.halo(T_VICTORY, 0.45, [57, 60, 64, 69, 76], amp=0.08, atk=0.01, rel=2.4, bright=0.5, wetSend=1.2)
        for j in range(5):
            plaits(k, T_VICTORY + j * 0.07, [81, 76, 69, 64, 57][j], engine=12, harm=0.4, timbre=0.6, morph=0.6, decay=0.8, amp=0.14,
                   dur=1.0, pan=PAN5[j], wet=1.3, hp=300.0)

    arrange(k, bar, [("A", "A"), ("A", "Bb"), ("D", "E")], [("A", "A"), ("F", "Bb"), ("A", "E")], intro, bastion, node, victory, "E",
            extras=extras, swell=False,
            pickup=lambda t: [plaits(k, t + r * S16, 70 + 5 * r, engine=12, harm=0.4, timbre=0.7, morph=0.6, decay=0.3, amp=0.2, dur=0.15,
                                     wet=0.8, hp=300.0) for r in range(2)])


GROOVE2 = {
    "cl18": ("CL18 — GHETTO JACK (vocal-led tech house)", g_ghetto, {}),
    "cl19": ("CL19 — BREAK FUNKTION (hardgroove · Plead/Amen chops · slap octave bass)", g_funktion, {"roomGain": 0.6}),
    "cl20": ("CL20 — TRIBAL FLOOR (tribal hardgroove · tom loops · modal bells)", g_tribal, {"roomGain": 0.6}),
    "cl21": ("CL21 — BASSLINE ROLLER (shuffled tech house roller · wobble bass)", g_roller, {"roomGain": 0.85, "ghFb": 0.5, "width": 1.9}),
    "cl22": ("CL22 — TEMPLE JACK (tech house × hardgroove · peak time)", g_templejack, {}),
    "cl23": ("CL23 — FULL-ON PENTAGRAM (full-on psytrance)", g_fullon, {"clMix": 0.55, "clDens": 0.6, "width": 1.9}),
    "cl24": ("CL24 — NIGHT FOREST (dark / forest psytrance · glitch)", g_forest, {"clMix": 0.55, "clDens": 0.6, "jpT60": 3.4}),
}
RACK_BASE = {"jpT60": 2.8, "width": 1.65, "duckDepth": 0.48, "roomGain": 0.7, "ghFb": 0.45, "clMix": 0.35, "musicGain": 2.6,
             "bassGain": 0.85}
TONE = {"cl18": (1.0, 1.5), "cl19": (0.5, 1.0), "cl20": (0.5, 1.0), "cl21": (1.0, 1.5), "cl22": (0.5, 1.2), "cl23": (0.0, 1.0),
        "cl24": (-0.5, 0.5)}


def render(vid):
    title, fn, rk_over = GROOVE2[vid]
    rk = dict(RACK_BASE)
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
    vids = sys.argv[1:] or list(GROOVE2.keys())
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
