#!/usr/bin/env python3
"""
Rihwan House — Claude line, groove batch for the Superdemon 5.0 trailer (cl13..cl17).

Upbeat, groove-first house and techno.  The harmony is free (not the SIGIL progression);
the only hard constraint is the promo timing: every nuke flash is a downbeat, the Bastion
breaks down, the ritual nodes and victory hit on their frames, and the music is digitally
silent from 33.9 s.

  cl13 NEON JACK         fast tech house, A Dorian Am9<->D9 vamp, rolling swung bass, tabla congas,
                         Plaits robot-vox chops, dub stabs, filtered intro + breakdown build   (160)
  cl14 HARDGROOVE TEMPLE hardgroove: chopped Sidestick/BllStmp funk-break loops over a hard 4x4,
                         ride, tom fills, drawbar-organ stabs with a Phrygian Bb push           (160)
  cl15 SEVEN GATES       deep tech house in 7/4 — every 3.0 s cut is exactly one 7/4 bar (4+3),
                         EP chords drifting Am9-Fmaj9-Cmaj9-Em9, swung hats, rolling bass      (140)
  cl16 AFRO RITUAL       afro / tribal tech: son clave, conga + tabla ensemble, amapiano-style
                         log-drum bass, Dm9<->Am9 pads, Plaits chants                          (160)
  cl17 PSYTECH GROOVE    psy-tech house: galloping psy bass under a swung house kit, Plaits FM
                         chatter, Phrygian stabs, glitch stutters into flashes, tape-stop drop  (160)

Usage:  python engines/sc/compose_claude_groove.py            # renders cl13..cl17
        python engines/sc/compose_claude_groove.py cl15
"""
import os
import sys
import random
import subprocess
import concurrent.futures

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose_claude_sigil as base  # noqa: E402
import compose_claude_worlds as worlds  # noqa: E402
from compose_claude_sigil import (mf, PAN5, BEAT, S16, BAR,  # noqa: E402
                                  T_TITLE_FULL, T_SIGIL, T_PORTAL, T_FADE, T_DROP1, T_BASTION,
                                  T_WARDEN_KILL, T_DROP2, T_PETAL_SNAP, T_CUT6, T_CUT7,
                                  T_NODES, T_VICTORY)
from compose_claude_worlds import Kit, ACT1, ACT3, outro_fade  # noqa: E402
from compose_claude_club import CLUB_DEFS, tkick  # noqa: E402

for _k, _p in {
    "tablaGe": "samples/tabla/000_bass_flick1.wav", "tablaNa": "samples/tabla/009_hi_hit1.wav",
    "tablaTin": "samples/tabla/010_hi_hit10.wav", "tablaTe": "samples/tabla/011_hi_hit2.wav",
    "tablaDead": "samples/tabla/005_dead_hit3.wav", "tablaKa": "samples/tabla/003_dead_hit1.wav",
    "cowbell": "samples/jazz/001_CB.wav", "jazzP1": "samples/jazz/005_P1.wav", "jazzP2": "samples/jazz/006_P2.wav",
    "sdstck": "prep/sdstck_1bar.wav", "bllstmp": "prep/bllstmp_1bar.wav", "hand16": "samples/hand/hand16-mono.wav",
    "hand1": "samples/hand/hand1-mono.wav", "hand21": "samples/hand/hand21-mono.wav",
}.items():
    worlds.SAMPLES[_k] = _p
worlds.BREAK_SLICES.update({"sdstck": 16, "bllstmp": 16})

GROOVE_DEFS = r'''
SynthDef(\clFilt, { |lpf=18000, hpf=15, lt=0.05, ht=0.05|
    var in, l, h, lm, hm, sig;
    in = Sanitize.ar(In.ar(0, 2)).clip2(4);
    l = VarLag.kr(lpf, lt, 0, \exp).clip(40, 18000);
    h = VarLag.kr(hpf, ht, 0, \exp).clip(10, 8000);
    lm = Lag.kr(l < 15000, 0.05);
    hm = Lag.kr(h > 25, 0.05);
    sig = (in * (1 - lm)) + (RLPF.ar(in, l, 0.75) * lm);
    sig = (sig * (1 - hm)) + (HPF.ar(sig, h) * hm);
    ReplaceOut.ar(0, sig);
}).asBytes;

SynthDef(\clPlaits, { |out=4, wet=10, midi=60, engine=7, harm=0.5, timbre=0.5, morph=0.5, decay=0.5, lpgc=0.5, amp=0.2,
    dur=0.3, pan=0, wetSend=0.4, hp=150, lp=12000|
    var trig, sig, env;
    trig = Impulse.kr(0);
    sig = MiPlaits.ar(midi, engine, harm, timbre, morph, trig, 0, 0, 0, 0, decay, lpgc);
    env = EnvGen.kr(Env.linen(0.001, dur, 0.05), doneAction: 2);
    sig = HPF.ar(LPF.ar(Sanitize.ar(sig[0]).clip2(1.5), lp), hp) * env * amp;
    sig = Pan2.ar(sig, pan);
    Out.ar(out, sig);
    Out.ar(wet, sig * wetSend);
}).asBytes;

SynthDef(\clLog, { |out=4, sub=20, freq=55, amp=0.3, dec=0.35, bend=0.5, knock=0.4, pan=0, drive=2.0, glideTo=0, glide=0.1|
    var env, fr, sig, kn, tgt;
    env = EnvGen.ar(Env.perc(0.002, dec, 1, -4), doneAction: 2);
    tgt = Select.kr(glideTo > 0, [freq, glideTo]);
    fr = EnvGen.kr(Env([freq * (1 + bend), freq, freq, tgt], [0.05, 0.02, glide], [-4, 0, -2]));
    sig = SinOsc.ar(fr) + (SinOsc.ar(fr * 2.02) * 0.25 * EnvGen.kr(Env.perc(0.001, 0.08)));
    sig = (sig * drive).tanh * env * amp;
    kn = BPF.ar(WhiteNoise.ar(1), 1800, 0.5) * EnvGen.ar(Env.perc(0.0005, 0.015)) * knock * amp;
    Out.ar(out, Pan2.ar(HPF.ar(sig, 90) + kn, pan));
    Out.ar(sub, LPF.ar(sig, 120) ! 2);
}).asBytes;

SynthDef(\clConga, { |out=30, room=14, freq=220, amp=0.3, dec=0.18, pan=0, slap=0.3, roomSend=0.2, bend=0.15|
    var env, fr, sig, sl;
    env = EnvGen.ar(Env.perc(0.001, dec, 1, -5), doneAction: 2);
    fr = freq * (1 + (bend * EnvGen.kr(Env([1, 0], [0.03]))));
    sig = SinOsc.ar(fr) + (SinOsc.ar(fr * 1.58) * 0.3 * EnvGen.kr(Env.perc(0.001, dec * 0.4)));
    sl = BPF.ar(WhiteNoise.ar(1), freq * 6, 0.6) * EnvGen.ar(Env.perc(0.0005, 0.02)) * slap;
    sig = Pan2.ar((sig + sl) * env * amp, pan);
    Out.ar(out, sig);
    Out.ar(room, sig * roomSend);
}).asBytes;
'''

HC = {
    "Am9": [57, 60, 64, 67, 71], "D9": [54, 57, 60, 64, 66], "Dm9": [53, 57, 60, 62, 64], "Fmaj9": [53, 57, 60, 64, 67],
    "Cmaj9": [52, 55, 59, 60, 62], "Em9": [55, 59, 62, 66, 67], "Am7": [57, 60, 64, 67], "Bb": [58, 62, 65, 70],
    "E7": [56, 59, 62, 64], "G6": [55, 59, 62, 64],
}
HROOT = {"Am9": 33, "D9": 38, "Dm9": 38, "Fmaj9": 29, "Cmaj9": 36, "Em9": 40, "Am7": 33, "Bb": 34, "E7": 40, "G6": 31}


# ------------------------------------------------------------------ helpers
class G:
    """Per-track groove context: tempo grid, swing, master nodes."""

    def __init__(self, k, beat=BEAT, swing=0.0):
        self.k = k
        self.beat = beat
        self.s16 = beat / 4.0
        self.swing = swing

    def t(self, t0, step):
        return t0 + step * self.s16 + (self.swing if step % 2 == 1 else 0.0)


def filt(k, t, **kw):
    args = ", ".join(f"\\{a}, {float(b):.5f}" for a, b in kw.items())
    k.events.append((max(0.008, t), f"[\\n_set, 102, {args}]"))


def glitch(k, t, **kw):
    args = ", ".join(f"\\{a}, {float(b):.5f}" for a, b in kw.items())
    k.events.append((max(0.008, t), f"[\\n_set, 101, {args}]"))


def hkick(k, t, amp=1.0, f0=220.0, dec=0.30, drive=1.8, click=0.4, layer=0.24, key=0.8):
    k.s_new(t, "clKickSyn", out=30, amp=0.6 * amp, f0=f0, f1=52.0, sweep=0.045, dec=dec, click=click, drive=drive)
    if layer > 0:
        k.one(t, "k909", layer * amp, hp=35.0, lp=4000.0)
    k.key(t, key, 0.2)


def clap(k, t, amp=0.55, room=0.32):
    k.one(t, "clap", amp, hp=280.0, lp=11500.0, room=room, wet=0.08)
    k.one(t + 0.006, "clap3", amp * 0.55, hp=420.0, lp=12000.0, room=room, pan=-0.12)


def plaits(k, t, midi, engine=7, harm=0.4, timbre=0.5, morph=0.5, decay=0.45, amp=0.2, dur=0.25, pan=0.0, wet=0.4,
           hp=180.0, lp=11000.0, lpgc=0.5):
    k.s_new(t, "clPlaits", out=4, wet=10, midi=float(midi), engine=int(engine), harm=float(harm), timbre=float(timbre),
            morph=float(morph), decay=float(decay), lpgc=float(lpgc), amp=float(amp), dur=float(dur), pan=float(pan),
            wetSend=float(wet), hp=float(hp), lp=float(lp))


def bass(k, t, midi, dur, amp=0.24, cf=1100.0, cfEnd=200.0, decay=0.08, res=0.35, drive=2.2, sub=0.85, hp=110.0):
    k.s_new(t, "clAnaBass", out=4, sub=20, wet=10, freq=mf(midi), dur=float(dur), amp=float(amp), cf=float(cf), cfEnd=float(cfEnd),
            decay=float(decay), res=float(res), drive=float(drive), subAmp=float(sub), pan=0.0, wetSend=0.04, hp=float(hp))


def ep(k, t, notes, dur=0.3, amp=0.06, bright=0.55, wet=0.45, spread=0.8):
    for i, m in enumerate(notes):
        k.s_new(t + i * 0.003, "clEP", out=4, wet=10, freq=mf(m), amp=float(amp), dur=float(dur), pan=PAN5[i % 5] * spread,
                wetSend=float(wet), bright=float(bright))


def organ(k, t, notes, dur=0.18, amp=0.07, bright=0.7, wet=0.3):
    for i, m in enumerate(notes):
        k.s_new(t + i * 0.002, "clOrgan", out=4, wet=10, freq=mf(m), dur=float(dur), amp=float(amp), pan=PAN5[i % 5] * 0.6,
                wetSend=float(wet), click=0.3, bright=float(bright))


def conga(k, t, midi, amp=0.3, dec=0.18, pan=0.0, slap=0.3):
    k.s_new(t, "clConga", out=30, room=14, freq=mf(midi), amp=float(amp), dec=float(dec), pan=float(pan), slap=float(slap),
            roomSend=0.18, bend=0.15)


def logdrum(k, t, midi, amp=0.32, dec=0.3, bend=0.6, glide_to=None, glide=0.12, pan=0.0):
    k.s_new(t, "clLog", out=4, sub=20, freq=mf(midi), amp=float(amp), dec=float(dec), bend=float(bend), knock=0.4,
            pan=float(pan), drive=2.0, glideTo=(mf(glide_to) if glide_to else 0.0), glide=float(glide))
    k.key(t, 0.25, 0.1)


def build_roll(k, t0, t1, key="clap", amp0=0.08, amp1=0.42, rate0=1.0, rate1=1.25, start_step=None):
    """Accelerating 8th -> 16th -> 32nd roll ending at t1."""
    span = t1 - t0
    t = t0
    while t < t1 - 0.02:
        u = (t - t0) / span
        k.one(t, key, amp0 + (amp1 - amp0) * u, rate=rate0 + (rate1 - rate0) * u, hp=250.0, lp=12000.0, room=0.3,
              pan=(-0.2 if int(t * 100) % 2 else 0.2))
        step = 2 * S16 if u < 0.5 else (S16 if u < 0.8 else S16 / 2)
        t += step


def flash_hit(k, t, big=0.8, crash=True):
    k.impact(t, big, taiko=False, crash=crash)


def segs160():
    out = []
    for act, segs in (("1", ACT1), ("3", ACT3)):
        for si, (t0, t1) in enumerate(segs):
            out.append((act, si, t0, t1, (t1 - t0) - 2 * BAR))
    if base.FINAL_ENDING:
        for (t0, t1, si) in base.FINAL_SEGS:
            out.append(("3", si, t0, t1, (t1 - t0) - 2 * BAR))
    return out


def ritual_and_victory(k, node_fn, victory_fn):
    if not base.FINAL_ENDING:   # final mode: the groove runs through the nodes instead (see segs160)
        for idx, tn in enumerate(T_NODES):
            span = (T_NODES[idx + 1] if idx < 3 else T_VICTORY) - tn
            node_fn(idx, tn, span)
    victory_fn()
    outro_fade(k)


# ================================================================== cl13 NEON JACK (fast tech house)
def groove_neonjack(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.013)
    bass_pat = [(2, 0, 1.0), (3, 0, 0.7), (6, 12, 0.85), (7, 0, 0.7), (10, 0, 1.0), (11, 0, 0.7), (14, 7, 0.85), (15, 0, 0.6)]
    perc = [(3, "tablaNa"), (7, "tablaTin"), (9, "tablaNa"), (12, "tablaDead"), (14, "tablaTin")]

    def bar(tb, chord, act3, gap_end=False, vox=False, muffled=False):
        for s in (0, 4, 8, 12):
            hkick(k, tb + s * S16, (1.0 if s == 0 else 0.94) * (1.0 if act3 else 0.9))
        for s in (4, 12):
            clap(k, tb + s * S16, 0.6 if act3 else 0.52)
        r = HROOT[chord]
        for s, off, a in bass_pat:
            if gap_end and s == 15:
                continue
            bass(k, g.t(tb, s), r + off, S16 * 0.85, amp=0.25 * a, cf=(1300.0 if act3 else 950.0) * (1.2 if off else 1.0))
        if muffled:
            return
        for s in range(16):
            if gap_end and s == 15:
                continue
            if s % 4 != 2:
                k.one(g.t(tb, s), "jazzHH", 0.42 if s % 2 == 0 else 0.3, rate=1.06, hp=5200.0, lp=15500.0,
                      pan=(-0.5 if s % 2 else 0.35), dur=0.05)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "jazzOH", 0.4, rate=1.2, hp=3800.0, lp=14500.0, pan=0.32, dur=0.15)
        for s, key in perc:
            if gap_end and s >= 14:
                continue
            k.one(g.t(tb, s), key, 0.5, hp=120.0, lp=12000.0, pan=(0.65 if s % 2 else -0.6), room=0.18)
        k.stab(g.t(tb, 3), HC[chord], amp=0.2 if act3 else 0.17, dec=0.15, cf=2600.0, room=0.75, wet=0.3, pan=-0.2)
        if act3:
            k.stab(g.t(tb, 11), HC[chord], amp=0.18, dec=0.12, cf=3200.0, room=0.75, wet=0.3, pan=0.25)
            for s in (5, 13):
                k.one(g.t(tb, s), "cowbell", 0.2, rate=1.0 if s == 5 else 1.122, hp=400.0, pan=0.5, room=0.2)
            for s in range(16):
                k.one(g.t(tb, s), "feelHH2", 0.12 if s % 2 else 0.18, rate=1.3, hp=7000.0, lp=16000.0, pan=-0.5, dur=0.05)
        if vox:
            for s, morph in ((6, 0.2), (10, 0.45), (11, 0.6), (14, 0.3)):
                if gap_end and s == 14:
                    continue
                plaits(k, g.t(tb, s), 57 + (7 if s == 11 else 0), engine=7, harm=0.25, timbre=0.55, morph=morph, decay=0.35,
                       amp=0.42, dur=S16 * 1.6, pan=(-0.3 if s % 2 else 0.3), wet=0.5)

    # intro: muffled jack under the title, then a clap build through the blackout with the filter opening
    filt(k, 0.01, lpf=320.0, lt=0.01)
    plaits(k, T_TITLE_FULL, 57, harm=0.25, morph=0.3, amp=0.35, dur=0.4, wet=1.0)
    bar(T_SIGIL - 0.05, "Am9", False, muffled=True)
    filt(k, T_SIGIL, lpf=900.0, lt=1.2)
    filt(k, T_FADE, lpf=260.0, lt=0.3)
    filt(k, 2.6, lpf=18000.0, lt=1.85)
    build_roll(k, 2.6, T_DROP1 - 0.04, amp0=0.06, amp1=0.45)
    k.sweep(T_DROP1 - 1.8, 1.78, amp=0.1, cf0=300.0, cf1=9000.0, rq=0.3)
    for j, s in enumerate((0, 2, 3)):
        plaits(k, T_DROP1 - BEAT + s * S16, 57 + 5 * j, harm=0.25, morph=0.2 + 0.2 * j, amp=0.4, dur=S16, wet=0.4)

    for act, si, t0, t1, extra in segs160():
        if act == "3" and si == 0:
            continue
        act3 = act == "3"
        chords = [("Am9", "D9"), ("Am9", "D9"), ("Am9", "Fmaj9")][si] if not act3 else [("Am9", "D9"), ("Fmaj9", "G6"), ("Am9", "E7")][si]
        flash_hit(k, t0, 0.8 if si else 0.95)
        bar(t0, chords[0], act3, vox=act3)
        bar(t0 + BAR, chords[1], act3, gap_end=(extra <= 0.12), vox=True)
        if extra > 0.12:
            clap(k, t0 + 2 * BAR, 0.3)
            clap(k, t0 + 2 * BAR + S16, 0.45)
        if act3:
            k.halo(t0, (t1 - t0) - 0.12, [n + 12 for n in HC[chords[0]][1:]], amp=0.035, atk=0.3, rel=0.4, bright=0.55, wetSend=1.1)
        k.swell(t1 - 0.006, 0.4, HC["Am9"], amp=0.06, nz=0.5)
        if act == "1" and si == 2:
            # Bastion breakdown: kick out, filtered pad + vox through the delay, build from 15.6
            k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
            filt(k, T_BASTION, lpf=700.0, lt=0.05)
            k.halo(T_BASTION, 3.2, HC["Am9"], amp=0.032, atk=0.6, rel=0.4, bright=0.35, wetSend=1.2)
            for j, tt in enumerate((14.1, 14.5, 14.85, 15.3)):
                plaits(k, tt, 57 + (0, 7, 5, 12)[j], harm=0.25, morph=0.2 * j, amp=0.22, dur=0.3, pan=(-0.4 if j % 2 else 0.4), wet=0.9)
            for b in range(4):
                bass(k, T_BASTION + 0.375 + b * 2 * BEAT, 33, 0.3, amp=0.07, cf=500.0)
            filt(k, 16.0, lpf=18000.0, lt=0.95)
            build_roll(k, 16.0, T_WARDEN_KILL - 0.02, amp0=0.05, amp1=0.4, rate1=1.35)
            k.shatter(amp=0.8)
            k.swell(T_DROP2 - 0.006, 0.36, HC["Am9"], amp=0.12, nz=0.8, cf0=600.0, cf1=10000.0)
            k.rack(T_DROP2 - 0.01, jpT60=2.8, wetMix=1.0)
    # Act III seg 0 (separately so the drop gets an extra vox stutter)
    t0, t1 = ACT3[0]
    flash_hit(k, t0, 1.0)
    bar(t0, "Am9", True, vox=True)
    bar(t0 + BAR, "D9", True, vox=True)
    k.halo(t0, (t1 - t0) - 0.12, [n + 12 for n in HC["Am9"][1:]], amp=0.035, atk=0.3, rel=0.4, bright=0.55, wetSend=1.1)
    k.swell(t1 - 0.006, 0.4, HC["Fmaj9"], amp=0.06, nz=0.5)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.5)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.35)
    # ritual: groove on E7 tension, nodes climb with stabs + vox
    flash_hit(k, T_CUT7, 1.0)
    bar(T_CUT7, "E7", True, vox=True)

    def node(idx, tn, span):
        hkick(k, tn, 1.0)
        clap(k, tn, 0.5)
        k.stab(tn, [n + [0, 3, 5, 7][idx] for n in HC["Am9"]], amp=0.18, dec=0.25, cf=2800.0 + 500.0 * idx, room=0.7, wet=0.35)
        bass(k, tn, [40, 43, 45, 47][idx], span * 0.8, amp=0.2, cf=1400.0)
        plaits(k, tn + span * 0.5, 57 + [0, 3, 5, 7][idx], harm=0.25, morph=0.2 * idx, amp=0.38, dur=span * 0.4, wet=0.5)
        n_r = [2, 3, 4, 8][idx]
        for rj in range(n_r):
            k.one(tn + 0.04 + rj * ((span - 0.07) / n_r), "clap", 0.22 + 0.05 * idx, rate=1.0 + 0.03 * rj, hp=300.0, room=0.3)

    def victory():
        k.rack(T_VICTORY, jpT60=4.0, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.15)
        hkick(k, T_VICTORY, 1.1)
        clap(k, T_VICTORY, 0.6)
        k.stab(T_VICTORY, HC["Am9"], amp=0.3, dec=0.7, cf=3200.0, room=0.9, wet=0.6)
        k.halo(T_VICTORY, 0.45, HC["Am9"], amp=0.08, atk=0.01, rel=2.4, bright=0.55, wetSend=1.2)
        k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)
        plaits(k, T_VICTORY + 0.1, 69, harm=0.25, morph=0.5, amp=0.35, dur=0.5, wet=1.0)

    ritual_and_victory(k, node, victory)


# ================================================================== cl14 HARDGROOVE TEMPLE
def groove_hardgroove(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.008)

    def loop(tb, key, amp, gap_end=False, hp=150.0, pan=0.0, rate=1.0, edits=None):
        for s in range(16):
            if gap_end and s == 15:
                continue
            si = edits.get(s, s) if edits else s
            k.chop(g.t(tb, s), key, si, S16 * 1.02, amp * (1.0 if s % 4 == 0 else 0.85), rate=rate, pan=pan + (0.3 if s % 2 else -0.3),
                   room=0.06, hp=hp)

    def bar(tb, act3, bi, gap_end=False, stab_chord="Am7", push=False):
        for s in (0, 4, 8, 12):
            tkick(k, tb + s * S16, (1.0 if s == 0 else 0.95) * (1.0 if act3 else 0.9), root=33, rumble=0.05, drive=2.4, dec=0.24,
                  click=0.55, f0=320.0, key=0.75)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.62 if act3 else 0.55, room=0.38)
        edits = None if bi == 0 else {13: 4, 14: 12, 15: 15}
        loop(tb, "sdstck", 0.55 if act3 else 0.5, gap_end, edits=edits)
        if act3:
            loop(tb, "bllstmp", 0.36, gap_end, hp=250.0, pan=0.35, edits=({6: 4, 7: 12} if bi else None))
        for s in range(0, 16, 2):
            k.one(g.t(tb, s), "jazzOH", 0.16 if s % 4 else 0.22, rate=1.85, hp=6000.0, lp=16000.0, pan=-0.45, dur=0.3)   # ride
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "jazzOH", 0.34, rate=1.3, hp=3800.0, lp=15000.0, pan=0.3, dur=0.12)
        for s in (3, 10):
            organ(k, g.t(tb, s), HC[stab_chord], dur=0.14, amp=0.075 if act3 else 0.065, bright=0.8)
        if push and not gap_end:
            organ(k, g.t(tb, 14), HC["Bb"], dur=0.2, amp=0.075, bright=0.85)
        if bi == 1:
            for j, (s, key, rate) in enumerate(((12, "jazzP2", 1.0), (13, "jazzP2", 0.89), (14, "jazzP1", 1.2), (15, "jazzP1", 1.0))):
                if gap_end and s == 15:
                    continue
                k.one(g.t(tb, s), key, 0.32, rate=rate, hp=80.0, lp=9000.0, pan=(0.4 - 0.25 * j), room=0.25)

    # intro: the loop arrives through a closed filter, tom roll in the blackout
    filt(k, 0.01, lpf=280.0, lt=0.01)
    k.s_new(T_SIGIL, "clImpact", out=30, wet=10, amp=0.2, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    loop(T_SIGIL - 0.05, "sdstck", 0.5)
    filt(k, T_SIGIL, lpf=1200.0, lt=1.3)
    filt(k, T_FADE, lpf=300.0, lt=0.3)
    organ(k, T_PORTAL, HC["Am7"], dur=0.6, amp=0.06, wet=0.8)
    filt(k, 2.7, lpf=18000.0, lt=1.75)
    t = 2.7
    j = 0
    while t < T_DROP1 - 0.04:
        k.one(t, "jazzP2" if j % 2 else "jazzP1", 0.12 + 0.3 * ((t - 2.7) / 1.77), rate=1.0 + 0.01 * j, hp=80.0, pan=(-0.3 if j % 2 else 0.3), room=0.2)
        t += BEAT / 2 if t < 3.9 else S16
        j += 1
    k.sweep(T_DROP1 - 1.8, 1.78, amp=0.1, cf0=300.0, cf1=9000.0, rq=0.3)

    for act, si, t0, t1, extra in segs160():
        act3 = act == "3"
        flash_hit(k, t0, 0.85 if si else 1.0)
        k.one(t0, "jazzOH", 0.35, rate=0.85, hp=2000.0, wet=0.4)
        chords = ["Am7", "Am7", "G6"] if not act3 else ["Am7", "Fmaj9", "Am7"]
        bar(t0, act3, 0, stab_chord=chords[si])
        bar(t0 + BAR, act3, 1, gap_end=(extra <= 0.12), stab_chord=chords[si], push=act3)
        if extra > 0.12:
            for r in range(2):
                k.one(t0 + 2 * BAR + r * S16, "jazzP2", 0.35 + 0.1 * r, rate=1.1 - 0.1 * r, hp=80.0, room=0.3)
        if act == "1" and si == 2:
            k.rack(T_BASTION, jpT60=4.4, wetMix=0.95)
            filt(k, T_BASTION, lpf=600.0, hpf=180.0, lt=0.05, ht=0.05)
            for b in range(2):
                loop(T_BASTION + 0.2 + b * BAR, "sdstck", 0.15)
            organ(k, T_BASTION + 0.1, HC["Am7"], dur=1.4, amp=0.038, wet=1.0)
            organ(k, T_BASTION + 1.6, HC["Fmaj9"], dur=1.3, amp=0.038, wet=1.0)
            filt(k, 16.0, lpf=18000.0, hpf=15.0, lt=0.95, ht=0.9)
            build_roll(k, 16.0, T_WARDEN_KILL - 0.02, key="clap", amp0=0.05, amp1=0.42)
            k.shatter(amp=0.8)
            k.swell(T_DROP2 - 0.006, 0.36, HC["Am9"], amp=0.12, nz=0.8, cf0=600.0, cf1=10000.0)
            k.rack(T_DROP2 - 0.01, jpT60=2.6, wetMix=1.0)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.45)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.3)
    if not base.FINAL_ENDING:
        flash_hit(k, T_CUT7, 1.0)
        bar(T_CUT7, True, 0, stab_chord="E7")

    def node(idx, tn, span):
        tkick(k, tn, 1.0, root=33, rumble=0.06, drive=2.4)
        clap(k, tn, 0.55)
        organ(k, tn, [n + [0, 2, 3, 5][idx] for n in HC["Am7"]], dur=span * 0.6, amp=0.08)
        n_r = [3, 4, 6, 8][idx]
        for rj in range(n_r):
            k.one(tn + 0.03 + rj * ((span - 0.06) / n_r), "jazzP2" if rj % 2 else "jazzP1", 0.25 + 0.04 * idx, rate=1.0 + 0.04 * rj,
                  hp=80.0, pan=(-0.3 if rj % 2 else 0.3), room=0.25)

    def victory():
        k.rack(T_VICTORY, jpT60=4.0, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.15)
        tkick(k, T_VICTORY, 1.0, root=33, rumble=0.05, rlen=1.0, drive=2.4)
        clap(k, T_VICTORY, 0.6)
        organ(k, T_VICTORY, HC["Am9"], dur=0.8, amp=0.07, wet=0.9)
        k.halo(T_VICTORY, 0.4, HC["Am9"], amp=0.07, atk=0.01, rel=2.4, bright=0.5, wetSend=1.2)
        k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)

    ritual_and_victory(k, node, victory)


# ================================================================== cl15 SEVEN GATES (7/4 deep tech, 140 BPM)
def groove_seven(k):
    k.tail.append((102, "clFilt"))
    B7 = 60.0 / 140.0                # 0.428571 s
    s7 = B7 / 4.0
    g = G(k, beat=B7, swing=0.014)
    prog1 = ["Am9", "Fmaj9", "Cmaj9"]
    prog3 = ["Am9", "Fmaj9", "Em9"]
    bass7 = [(2, 0), (3, 0), (6, 12), (10, 0), (11, 7), (14, 0), (18, 0), (19, 12), (22, 7), (26, 0)]
    ep7 = [0, 3, 6, 10, 14, 17, 21, 24]

    def bar7(tb, chord, act3, gap):
        for b in range(7):
            hkick(k, tb + b * B7, (1.0 if b in (0, 4) else 0.9) * (1.0 if act3 else 0.9), f0=200.0, dec=0.32)
        for b in (1, 3, 5):
            clap(k, tb + b * B7, 0.58 if act3 else 0.5)
        if act3:
            k.one(tb + 6 * B7 + 2 * s7, "clap2", 0.3, hp=300.0, room=0.3, pan=0.2)
        r = HROOT[chord]
        for s, off in bass7:
            bass(k, g.t(tb, s), r + off, s7 * 0.9, amp=0.25, cf=1200.0 if act3 else 900.0)
        for s in range(28):
            if s % 4 == 2:
                k.one(g.t(tb, s), "jazzOH", 0.36, rate=1.25, hp=3800.0, lp=15000.0, pan=0.3, dur=0.14)
            else:
                k.one(g.t(tb, s), "jazzHH", 0.42 if s % 2 == 0 else 0.3, rate=1.05, hp=5200.0, lp=15500.0,
                      pan=(-0.32 if s % 2 else 0.22), dur=0.05)
            if act3:
                k.one(g.t(tb, s), "feelHH2", 0.1 if s % 2 else 0.15, rate=1.3, hp=7000.0, lp=16000.0, pan=-0.5, dur=0.05)
        for s, key in ((3, "tablaNa"), (9, "tablaTin"), (13, "tablaNa"), (17, "tablaTe"), (23, "tablaTin"), (26, "tablaDead")):
            k.one(g.t(tb, s), key, 0.45, hp=120.0, lp=12000.0, pan=(0.4 if s % 2 else -0.4), room=0.2)
        for s in ep7:
            ep(k, g.t(tb, s), HC[chord], dur=0.25 if s else 0.6, amp=0.055 if act3 else 0.05, bright=0.6 if act3 else 0.5)
        k.halo(tb, 3.0 - 0.12, [n + 12 for n in HC[chord][1:]], amp=0.03 if not act3 else 0.04, atk=0.5, rel=0.5, bright=0.5,
               wetSend=1.1, det=0.08)
        if gap > 0.1:
            clap(k, tb + 7 * B7, 0.3)
            clap(k, tb + 7 * B7 + 0.08, 0.45)

    # intro: EP + filtered groove, then a 7-step count through the blackout
    filt(k, 0.01, lpf=350.0, lt=0.01)
    ep(k, T_SIGIL, HC["Am9"], dur=1.4, amp=0.05, wet=0.9)
    for b in range(3):
        hkick(k, T_SIGIL + b * B7, 0.7, f0=200.0, dec=0.32)
    filt(k, 2.5, lpf=18000.0, lt=1.9)
    for b in range(7):
        tt = T_DROP1 - (7 - b) * (1.9 / 7)
        k.one(tt, "tablaNa", 0.15 + 0.06 * b, rate=1.0 + 0.03 * b, hp=120.0, pan=(-0.3 + 0.1 * b), room=0.3)
    k.sweep(T_DROP1 - 1.8, 1.78, amp=0.09, cf0=300.0, cf1=9000.0, rq=0.3)

    for act, segs, prog in (("1", ACT1, prog1), ("3", ACT3, prog3)):
        for si, (t0, t1) in enumerate(segs):
            act3 = act == "3"
            flash_hit(k, t0, 0.8 if si else 0.95)
            bar7(t0, prog[si], act3, (t1 - t0) - 7 * B7)
            k.swell(t1 - 0.006, 0.4, HC[prog[(si + 1) % 3]], amp=0.06, nz=0.45)
        if act == "1":
            k.rack(T_BASTION, jpT60=4.6, wetMix=0.95)
            filt(k, T_BASTION, lpf=900.0, lt=0.05)
            ep(k, T_BASTION + 0.05, HC["Em9"], dur=1.6, amp=0.045, wet=1.1)
            ep(k, T_BASTION + 1.75, HC["Cmaj9"], dur=1.4, amp=0.045, wet=1.1)
            for b in range(7):
                k.one(T_BASTION + 0.2 + b * B7, "tablaTin", 0.12 + 0.03 * b, hp=200.0, pan=(-0.4 if b % 2 else 0.4), room=0.3, wet=0.3)
            filt(k, 15.7, lpf=18000.0, lt=1.25)
            build_roll(k, 15.6, T_WARDEN_KILL - 0.02, amp0=0.06, amp1=0.48)
            k.shatter(amp=0.75)
            k.swell(T_DROP2 - 0.006, 0.36, HC["Am9"], amp=0.12, nz=0.8, cf0=600.0, cf1=10000.0)
            k.rack(T_DROP2 - 0.01, jpT60=3.2, wetMix=1.0)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.5)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.4)
    flash_hit(k, T_CUT7, 1.0)
    for b in range(3):
        hkick(k, T_CUT7 + b * B7, 0.95, f0=200.0)
        if b == 1:
            clap(k, T_CUT7 + b * B7, 0.55)
    ep(k, T_CUT7, HC["Dm9"], dur=1.4, amp=0.06, wet=0.7)

    def node(idx, tn, span):
        hkick(k, tn, 1.0, f0=200.0)
        clap(k, tn, 0.5)
        ep(k, tn, [n + [0, 2, 3, 5][idx] for n in HC["Am9"]], dur=span * 0.8, amp=0.06, bright=0.6)
        bass(k, tn, [38, 40, 41, 43][idx], span * 0.8, amp=0.25, cf=1300.0)
        n_r = [3, 4, 5, 7][idx]
        for rj in range(n_r):
            k.one(tn + 0.03 + rj * ((span - 0.06) / n_r), "tablaNa" if rj % 2 else "tablaTin", 0.3 + 0.04 * idx, hp=150.0,
                  pan=(-0.3 if rj % 2 else 0.3), room=0.25)

    def victory():
        k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.1)
        hkick(k, T_VICTORY, 1.1, f0=200.0)
        ep(k, T_VICTORY, HC["Am9"] + [76], dur=2.0, amp=0.07, bright=0.65, wet=1.0)
        k.sub(T_VICTORY, 0.35, 33, amp=0.32, rel=1.5)

    ritual_and_victory(k, node, victory)


# ================================================================== cl16 AFRO RITUAL (afro / tribal tech)
def groove_afro(k):
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.012)
    clave = [0, 3, 6, 10, 12]
    conga_pat = [(2, 62, 0.3), (3, 62, 0.22), (6, 67, 0.28), (7, 62, 0.2), (10, 69, 0.3), (11, 67, 0.22), (14, 62, 0.28), (15, 60, 0.2)]
    logs = {"Dm9": [(0, 38, None), (3, 38, None), (6, 45, None), (8, 41, None), (11, 38, None), (14, 36, 38)],
            "Am9": [(0, 33, None), (3, 33, None), (6, 40, None), (8, 36, None), (11, 33, None), (14, 31, 33)]}

    def bar(tb, chord, act3, gap_end=False):
        for s in (0, 4, 8, 12):
            hkick(k, tb + s * S16, (1.0 if s == 0 else 0.93) * (1.0 if act3 else 0.9), f0=180.0, dec=0.3, layer=0.18)
        for s in (4, 12):
            k.one(tb + s * S16, "hand16", 0.5, hp=300.0, lp=12000.0, room=0.3, wet=0.08)
            k.one(tb + s * S16 + 0.005, "clap", 0.35 if act3 else 0.28, hp=300.0, room=0.3)
        for s in clave:
            k.one(g.t(tb, s), "block", 0.26, rate=1.1, hp=700.0, lp=12000.0, pan=-0.45, room=0.2)
        for s, m, a in conga_pat:
            if gap_end and s == 15:
                continue
            conga(k, g.t(tb, s), m - 12, amp=a * (1.0 if act3 else 0.85), dec=0.17, pan=(0.45 if m > 62 else 0.25))
        for s in range(16):
            if gap_end and s == 15:
                continue
            k.one(g.t(tb, s), "feelHH2", 0.2 if s % 2 == 0 else 0.13, rate=1.25, hp=6500.0, lp=16000.0, pan=0.4, dur=0.05)
        for s in (2, 6, 10, 14):
            if gap_end and s == 14:
                continue
            k.one(g.t(tb, s), "jazzOH", 0.3, rate=1.3, hp=4000.0, lp=15000.0, pan=-0.25, dur=0.12)
        for s, m, gl in logs[chord]:
            logdrum(k, g.t(tb, s), m, amp=0.34 if act3 else 0.3, dec=0.26, bend=0.5, glide_to=gl, glide=0.08)
        if act3:
            for s, key in ((1, "tablaNa"), (5, "tablaTe"), (9, "tablaNa"), (13, "tablaTin")):
                k.one(g.t(tb, s), key, 0.32, hp=150.0, pan=(0.5 if s % 4 == 1 else -0.5), room=0.2)
            k.one(g.t(tb, 7), "cowbell", 0.16, rate=1.122, hp=400.0, pan=0.5)
            for s, morph in ((10, 0.15), (14, 0.35)):
                if gap_end and s == 14:
                    continue
                plaits(k, g.t(tb, s), 62 if chord == "Dm9" else 57, engine=7, harm=0.15, timbre=0.4, morph=morph, decay=0.55,
                       amp=0.32, dur=S16 * 2.5, pan=(-0.35 if s == 10 else 0.35), wet=0.7)

    # intro: chant + clave in the void, drum ensemble rolls into the drop
    filt(k, 0.01, lpf=18000.0, lt=0.01)
    plaits(k, T_TITLE_FULL, 57, harm=0.15, timbre=0.4, morph=0.2, decay=0.7, amp=0.3, dur=0.6, wet=1.2)
    for j in range(5):
        k.one(T_SIGIL + j * 0.125, "block", 0.15 + 0.03 * j, rate=1.1, hp=700.0, pan=-0.4, room=0.3, wet=0.3)
    k.halo(T_SIGIL, 1.5, HC["Dm9"], amp=0.04, atk=0.3, rel=0.8, bright=0.4, wetSend=1.1)
    logdrum(k, T_PORTAL, 33, amp=0.3, dec=0.7, bend=0.9)
    t = 2.6
    j = 0
    while t < T_DROP1 - 0.04:
        u = (t - 2.6) / (T_DROP1 - 2.6)
        conga(k, t, [50, 55, 57, 60][j % 4], amp=0.1 + 0.3 * u, dec=0.15, pan=(-0.3 if j % 2 else 0.3))
        t += BEAT / 2 if u < 0.5 else (S16 if u < 0.85 else S16 / 2)
        j += 1
    k.breath_in(T_DROP1 - 0.03, 0.45, amp=5.0)

    for act, si, t0, t1, extra in segs160():
        act3 = act == "3"
        chords = ("Dm9", "Am9")
        flash_hit(k, t0, 0.8 if si else 0.95)
        bar(t0, chords[0], act3)
        bar(t0 + BAR, chords[1], act3, gap_end=(extra <= 0.12))
        k.halo(t0, BAR - 0.02, HC[chords[0]], amp=0.045 if not act3 else 0.055, atk=0.2, rel=0.4, bright=0.45 if not act3 else 0.6,
               wetSend=1.0)
        k.halo(t0 + BAR, (t1 - t0) - BAR - 0.12, HC[chords[1]], amp=0.045 if not act3 else 0.055, atk=0.15, rel=0.4,
               bright=0.45 if not act3 else 0.6, wetSend=1.0)
        if act3:
            ep(k, g.t(t0, 3), HC["Dm9"], dur=0.3, amp=0.045)
            ep(k, g.t(t0 + BAR, 3), HC["Am9"], dur=0.3, amp=0.045)
        if extra > 0.12:
            conga(k, t0 + 2 * BAR, 57, amp=0.3, dec=0.12)
            conga(k, t0 + 2 * BAR + S16, 62, amp=0.35, dec=0.12)
        if act == "1" and si == 2:
            k.rack(T_BASTION, jpT60=4.6, wetMix=0.95)
            filt(k, T_BASTION, lpf=1200.0, hpf=200.0, lt=0.05, ht=0.05)
            for b in range(2):
                for s in clave:
                    k.one(T_BASTION + 0.2 + b * BAR + s * S16, "block", 0.16, rate=1.1, hp=700.0, pan=-0.4, room=0.35, wet=0.3)
            for j, tt in enumerate((14.0, 14.6, 15.2)):
                plaits(k, tt, (62, 57, 64)[j], harm=0.15, timbre=0.4, morph=0.2 + 0.2 * j, decay=0.7, amp=0.32, dur=0.5,
                       pan=(-0.4 if j % 2 else 0.4), wet=1.2)
            k.halo(T_BASTION, 3.2, HC["Dm9"], amp=0.035, atk=0.8, rel=0.4, bright=0.3, wetSend=1.2)
            filt(k, 15.7, lpf=18000.0, hpf=15.0, lt=1.2, ht=1.0)
            t = 15.6
            j = 0
            while t < T_WARDEN_KILL - 0.03:
                u = (t - 15.6) / (T_WARDEN_KILL - 15.6)
                conga(k, t, [50, 55, 57, 60][j % 4], amp=0.1 + 0.3 * u, dec=0.14, pan=(-0.3 if j % 2 else 0.3))
                t += BEAT / 2 if u < 0.45 else (S16 if u < 0.8 else S16 / 2)
                j += 1
            k.shatter(amp=0.75)
            k.swell(T_DROP2 - 0.006, 0.36, HC["Am9"], amp=0.12, nz=0.8, cf0=600.0, cf1=10000.0)
            k.rack(T_DROP2 - 0.01, jpT60=3.2, wetMix=1.0)
    k.rack(T_PETAL_SNAP, clPit=12.0, clMix=0.5)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.4)
    flash_hit(k, T_CUT7, 1.0)
    bar(T_CUT7, "Dm9", True)

    def node(idx, tn, span):
        hkick(k, tn, 1.0, f0=180.0)
        logdrum(k, tn, [38, 40, 43, 45][idx], amp=0.38, dec=span * 0.8, bend=0.6)
        k.halo(tn, span * 0.7, [n + [0, 2, 3, 5][idx] for n in HC["Dm9"]], amp=0.05, atk=0.02, rel=0.3, bright=0.6)
        n_r = [3, 4, 6, 10][idx]
        for rj in range(n_r):
            conga(k, tn + 0.03 + rj * ((span - 0.06) / n_r), [57, 60, 62, 64][rj % 4], amp=0.26 + 0.03 * idx, dec=0.12,
                  pan=(-0.35 if rj % 2 else 0.35))

    def victory():
        k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15)
        flash_hit(k, T_VICTORY, 1.1)
        hkick(k, T_VICTORY, 1.1, f0=180.0)
        logdrum(k, T_VICTORY, 33, amp=0.4, dec=1.2, bend=0.8)
        k.halo(T_VICTORY, 0.45, HC["Am9"], amp=0.08, atk=0.01, rel=2.4, bright=0.55, wetSend=1.2)
        plaits(k, T_VICTORY + 0.08, 69, harm=0.15, timbre=0.4, morph=0.3, decay=0.8, amp=0.32, dur=0.8, wet=1.2)

    ritual_and_victory(k, node, victory)


# ================================================================== cl17 PSYTECH GROOVE
def groove_psytech(k):
    k.tail.append((101, "clGlitch"))
    k.tail.append((102, "clFilt"))
    g = G(k, swing=0.011)
    rng = random.Random(17)
    gallop = [1, 2, 5, 6, 7, 9, 10, 13, 14, 15]          # KB_B galloping psy-tech bass

    def bar(tb, root, act3, gap_end=False, last=False):
        for s in (0, 4, 8, 12):
            k.s_new(tb + s * S16, "clKickSyn", out=30, amp=0.58 * (1.0 if act3 else 0.9), f0=380.0, f1=55.0, sweep=0.035, dec=0.22,
                    click=0.6, drive=2.2)
            k.key(tb + s * S16, 0.55, 0.1)
        for s in gallop:
            if gap_end and s == 15:
                continue
            off = 12 if (last and s >= 13) else 0
            bass(k, tb + s * S16, root + off, S16 * 0.8, amp=0.22 * (1.0 if s % 4 == 1 else 0.85), cf=(900.0 + 1600.0 * (1.0 if act3 else 0.6)),
                 cfEnd=170.0, decay=0.06, res=0.25, drive=2.4, sub=0.8, hp=120.0)
        for s in (4, 12):
            clap(k, tb + s * S16, 0.55 if act3 else 0.45)
        for s in range(16):
            if gap_end and s == 15:
                continue
            if s % 4 == 2:
                k.one(g.t(tb, s), "jazzOH", 0.38, rate=1.45, hp=4500.0, lp=16000.0, pan=0.3, dur=0.1)
            elif act3 or s % 2 == 0:
                k.one(g.t(tb, s), "feelHH", 0.36 if s % 2 == 0 else 0.24, hp=6500.0, lp=16000.0, pan=(-0.42 if s % 2 else 0.3), dur=0.04)
        for s in rng.sample([3, 5, 7, 9, 11, 13], 3 if act3 else 2):
            plaits(k, g.t(tb, s), rng.choice([69, 72, 74, 76, 79, 81]), engine=2, harm=rng.random(), timbre=0.6, morph=0.5,
                   decay=0.2, amp=0.16, dur=S16 * 1.2, pan=rng.choice([-0.7, -0.4, 0.4, 0.7]), wet=0.8, lpgc=0.3)
        k.stab(g.t(tb, 3), HC["Am7"] if not last else HC["Bb"], amp=0.16, dec=0.14, cf=2600.0, room=0.8, wet=0.35, pan=-0.25)
        if act3:
            for s in (6, 14):
                if gap_end and s == 14:
                    continue
                k.zap(g.t(tb, s), rng.choice([3600.0, 5200.0]), rng.choice([150.0, 300.0]), 0.08, 0.06, pan=rng.choice([-0.7, 0.7]), wet=0.8)

    def stutter_into(t1):
        glitch(k, t1 - 2 * S16, rep=1, repLen=S16 / 2)
        glitch(k, t1 - S16, rep=2, repLen=S16 / 4)
        glitch(k, t1 - 0.004, rep=0)

    # intro
    filt(k, 0.01, lpf=18000.0, lt=0.01)
    k.sweep(0.25, 0.6, amp=0.07, cf0=200.0, cf1=6000.0, pan0=-0.9, pan1=0.9)
    for j in range(6):
        plaits(k, T_SIGIL + j * 0.09, [81, 76, 74, 72, 69, 64][j], engine=2, harm=0.3 + 0.1 * j, timbre=0.6, decay=0.3, amp=0.14,
               dur=0.3, pan=PAN5[j % 5], wet=1.0)
    k.s_new(T_PORTAL, "clImpact", out=30, wet=10, amp=0.22, f0=74.0, f1=31.0, boomDur=0.9, noiseAmp=0.0, wetSend=0.2, sweep=0.5)
    filt(k, 2.6, lpf=500.0, lt=0.05)
    bar(T_DROP1 - BAR, 33, False)
    filt(k, T_DROP1 - BAR + 0.01, lpf=18000.0, lt=BAR - 0.05)
    k.sweep(T_DROP1 - 1.5, 1.48, amp=0.1, cf0=300.0, cf1=10000.0, rq=0.25, pan0=0.9, pan1=-0.9)
    stutter_into(T_DROP1)

    roots = {("1", 0): (33, 33), ("1", 1): (33, 29), ("1", 2): (33, 31), ("3", 0): (33, 33), ("3", 1): (29, 31), ("3", 2): (33, 40)}
    for act, si, t0, t1, extra in segs160():
        act3 = act == "3"
        r1, r2 = roots[(act, si)]
        flash_hit(k, t0, 0.8 if si else 0.95)
        k.zap(t0, 7000.0, 60.0, 0.25, 0.1, pan=(-0.5 if si % 2 else 0.5))
        bar(t0, r1, act3)
        bar(t0 + BAR, r2, act3, gap_end=(extra <= 0.12), last=True)
        if act3:
            k.halo(t0, (t1 - t0) - 0.12, HC["Am9"][1:], amp=0.04, atk=0.3, rel=0.4, bright=0.6, br=0.4, wetSend=1.1)
        if not (act == "1" and si == 2):
            stutter_into(t1)
        if act == "1" and si == 2:
            glitch(k, T_BASTION - 0.5, stop=1, stopDur=0.46)
            glitch(k, T_BASTION, stop=0)
            k.rack(T_BASTION, jpT60=4.5, wetMix=0.95, clPit=-12.0, clMix=0.7)
            k.rack(T_BASTION + 2.2, clPit=0.0, clMix=0.5)
            filt(k, T_BASTION, lpf=1500.0, lt=0.05)
            k.halo(T_BASTION, 3.2, HC["Em9"], amp=0.02, atk=0.8, rel=0.4, bright=0.3, wetSend=1.2)
            t = T_BASTION + 0.75
            while t < T_WARDEN_KILL - 0.05:
                u = (t - T_BASTION) / (T_WARDEN_KILL - T_BASTION)
                bass(k, t, 40, S16 * 1.6, amp=0.025 + 0.05 * u, cf=250.0 + 900.0 * u, cfEnd=150.0, decay=0.12)
                t += 2 * S16
            filt(k, 16.1, lpf=18000.0, lt=0.85)
            build_roll(k, 16.05, T_WARDEN_KILL - 0.02, amp0=0.05, amp1=0.4)
            k.shatter(amp=0.8)
            stutter_into(T_DROP2)
            k.rack(T_DROP2 - 0.01, jpT60=3.0, wetMix=1.0, clMix=0.55)
    k.rack(T_PETAL_SNAP, clPit=7.0, clMix=0.65)
    k.rack(T_CUT6 - 0.02, clPit=0.0, clMix=0.55)
    if not base.FINAL_ENDING:
        flash_hit(k, T_CUT7, 1.0)
        bar(T_CUT7, 40, True)
        k.stab(T_CUT7, HC["E7"], amp=0.2, dec=0.4, room=0.8)

    def node(idx, tn, span):
        glitch(k, tn, rep=0)
        k.s_new(tn, "clKickSyn", out=30, amp=0.62, f0=380.0, f1=55.0, sweep=0.035, dec=0.22, click=0.6, drive=2.2)
        clap(k, tn, 0.5)
        m = [38, 43, 48, 40][idx]
        n_s = max(2, int(span / (S16 * 0.75)))
        for j in range(n_s):
            bass(k, tn + j * (span / n_s), m + (12 if j % 2 else 0), (span / n_s) * 0.8, amp=0.22, cf=1000.0 + 300.0 * idx)
        k.stab(tn, [n + [0, 2, 3, 5][idx] for n in HC["E7"]], amp=0.2, dec=0.2, cf=2600.0 + 500.0 * idx, room=0.7)
        plaits(k, tn + 0.02, [74, 79, 84, 88][idx], engine=2, harm=0.5, timbre=0.6, decay=0.4, amp=0.16, dur=0.4, wet=1.0)
        glitch(k, tn + span * 0.55, rep=1 + idx, repLen=S16 / (2 ** idx))

    def victory():
        glitch(k, T_VICTORY - 0.004, rep=0)
        k.rack(T_VICTORY, jpT60=4.4, wetMix=1.15, clPit=0.0)
        flash_hit(k, T_VICTORY, 1.15)
        k.s_new(T_VICTORY, "clKickSyn", out=30, amp=0.66, f0=380.0, f1=55.0, sweep=0.035, dec=0.3, click=0.6, drive=2.2)
        k.sub(T_VICTORY, 0.35, 33, amp=0.34, rel=1.5)
        k.halo(T_VICTORY, 0.45, HC["Am9"], amp=0.08, atk=0.01, rel=2.4, bright=0.55, wetSend=1.2)
        if not base.FINAL_ENDING:   # final mode: no 5-note Plaits cascade (the old end chime)
            for j in range(5):
                plaits(k, T_VICTORY + j * 0.06, [88, 84, 81, 76, 69][j], engine=2, harm=0.4, timbre=0.6, decay=0.5, amp=0.12,
                       dur=0.6, pan=PAN5[j], wet=1.2)

    ritual_and_victory(k, node, victory)


GROOVE = {
    "cl13": ("CL13 — NEON JACK (fast tech house · A Dorian vamp · tabla congas · Plaits vox)", groove_neonjack,
             {"jpT60": 2.8, "width": 1.65, "duckDepth": 0.5, "roomGain": 0.7, "ghFb": 0.45, "clMix": 0.35, "musicGain": 2.6,
              "bassGain": 0.85}),
    "cl14": ("CL14 — HARDGROOVE TEMPLE (funk-break loops · organ stabs · ride · toms)", groove_hardgroove,
             {"jpT60": 2.6, "width": 1.65, "duckDepth": 0.45, "roomGain": 0.6, "ghFb": 0.4, "clMix": 0.3, "musicGain": 2.6,
              "bassGain": 0.8}),
    "cl15": ("CL15 — SEVEN GATES (7/4 deep tech house · one bar per cut · 140 BPM)", groove_seven,
             {"jpT60": 3.2, "width": 1.4, "duckDepth": 0.45, "roomGain": 0.6, "ghFb": 0.4, "ghDelay": 0.3214, "clMix": 0.4,
              "musicGain": 2.6, "bassGain": 0.85}),
    "cl16": ("CL16 — AFRO RITUAL (afro-tech · clave · congas · log-drum bass)", groove_afro,
             {"jpT60": 3.2, "width": 1.4, "duckDepth": 0.45, "roomGain": 0.6, "ghFb": 0.4, "clMix": 0.4, "musicGain": 2.6,
              "bassGain": 0.85}),
    "cl17": ("CL17 — PSYTECH GROOVE (galloping psy bass · swung house kit · glitch)", groove_psytech,
             {"jpT60": 3.0, "width": 1.65, "duckDepth": 0.45, "roomGain": 0.6, "ghFb": 0.4, "clMix": 0.55, "clDens": 0.6,
              "musicGain": 2.6, "bassGain": 0.85}),
}
TONE = {"cl13": (1.0, 1.5), "cl14": (0.5, 1.0), "cl15": (1.0, 1.5), "cl16": (1.0, 1.5), "cl17": (0.0, 1.0)}


def render(vid):
    title, fn, rk = GROOVE[vid]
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
    vids = sys.argv[1:] or list(GROOVE.keys())
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        results = list(ex.map(render, vids))
    ok = True
    for vid, success, msg in results:
        print(f"=== {vid.upper()} {'OK' if success else 'FAIL'} ===\n  {msg}")
        ok &= success
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
