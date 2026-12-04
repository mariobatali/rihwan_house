#!/usr/bin/env python3
"""
Rihwan House — Piano-Only Javanese Gamelan Variations (V1..V4)

100% REAL YAMAHA C5 CONCERT GRAND PIANO (29 minor-3rd multi-sampled lossless WAVs
from C1 to C8 — ZERO drum machines, ZERO synths, ZERO breakbeats, ZERO external gongs!).
Translates authentic Javanese Karawitan structures (Buka -> end-weighted gatra/seleh ->
Balungan, Peking nacah, Bonang Mipil/Imbal & Sekaran, Gambang cascades, colotomic Gong/
Kenong/Kempul bass pedals, Wayang Patetan lull -> Srepegan climax -> Suwuk final Gong)
into four wildly distinct piano-only worlds:

  V1: Pendopo Concert Grand (Two-Piano Microtonal Sléndro Manyura, 154.5 BPM)
      Colin McPhee / Lou Harrison two-piano interlocking gamelan in exact Casa da Musica
      microtonal Sléndro tuning — crisp concert hall clarity, thunderous bass Gong octaves
      and blistering two-hand Imbal & Gambang waterfalls!
  V2: Pagodes Nocturne (Debussy 12-TET Pélog Barang 7, 144.8 BPM)
      Impressionist solo concert grand in a lush 3.8s stone-hall reverb — Debussy Pagodes
      meets Ryuichi Sakamoto with singing Pelog Barang (7) octaves, open-9th bass pedals &
      shimmering treble waterfalls.
  V3: Drukqs Prepared Srepegan (Aphex Twin / Cage Prepared Piano, Microtonal Pélog Nem, 166.0 BPM)
      100% piano acoustics: damped/muted prepared low strings act as woody Kendang, Kethuk
      & syncopated jungle-like percussion underneath fierce hammered Srepegan octaves and
      blazing Nancarrow 32nd-note player-piano cascades!
  V4: Bawah Tanah Felt & Hammer (Subterranean Down-Tuned Pélog on E, 158.0 BPM)
      Intimate close-mic'd Felt Piano (Nils Frahm warmth) on Buka & Dark Bastion Patetan,
      erupting into monolithic subterranean (-5st -> E) hammered Grand Piano Gangsaran ->
      Srepegan with driving rhythmic left-hand ostinatos!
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
PIANO_DIR = os.path.join(PREP_DIR, "piano")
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

with open(os.path.join(GAM_FULL, "gamelan_full_meta.json"), "r", encoding="utf-8") as f:
    GFULL = json.load(f)
with open(os.path.join(PIANO_DIR, "piano_meta.json"), "r", encoding="utf-8") as f:
    PMETA = json.load(f)

PIANO_MIDIS = sorted(int(k) for k in PMETA.keys())

TARGET_DURATION = 36.57
T_SIGIL = 0.850
T_DROP1 = 4.467
T_BASTION = 13.667
T_DROP2 = 17.367
T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417]
T_VICTORY = 29.817

LARAS_RATE_A = 0.976   # tumbuk nem '6' -> exact A (220/440 Hz)
LARAS_RATE_E = 0.7312  # tumbuk nem '6' -> exact E (164.8/329.6 Hz)

# 12-TET Debussy Pelog Barang in A minor (V2): luminous concert-grand approximation of Pelog 2-3-5-6-7!
#   6=A(57), 7=Bb(58), 2=D(50), 3=E(52), 5=G#(56) -> haunting Debussy / Pelog Barang color!
DEBUSSY_PELOG7_MIDI = {
    "2": 50.0,   # D3
    "3": 52.0,   # E3
    "5": 56.0,   # G#3 (exotic Pelog Barang tension!)
    "6": 57.0,   # A3  (tonic!)
    "7": 58.0,   # Bb3 (signature barang!)
}

def raw_slenthem_hz(laras, deg):
    d = str(deg)
    if laras == "SL":
        return GFULL.get(f"GSSL{d}.wav", GFULL["GSSL6.wav"])["hz"]
    return GFULL.get(f"GSPL{d}.wav", GFULL["GSPL6.wav"])["hz"]

def get_note_midi(spec, deg, oct_shift=0):
    if spec["tuning"] == "debussy12":
        return DEBUSSY_PELOG7_MIDI.get(str(deg), 57.0) + 12.0 * oct_shift
    hz = raw_slenthem_hz(spec["laras"], deg) * spec["laras_rate"] * (2.0 ** oct_shift)
    return 69.0 + 12.0 * math.log2(max(hz, 20.0) / 440.0)

def nearest_piano_sample(target_midi):
    best_m = min(PIANO_MIDIS, key=lambda m: abs(m - target_midi))
    return best_m, PMETA[str(best_m)]

def neighbor_deg(scale_order, deg, offset):
    d = str(deg)
    idx = scale_order.index(d) if d in scale_order else len(scale_order) - 1
    return scale_order[(idx + offset) % len(scale_order)]

def kempyung_deg(scale_order, deg):
    return neighbor_deg(scale_order, deg, 3 if len(scale_order) >= 5 else 2)

# ---------------------------------------------------------------- SUPERCOLLIDER 100% PIANO SYNTHDEFS
SC_SYNTHDEFS = r'''
// 1. REAL YAMAHA C5 CONCERT GRAND NOTE (Velocity-mapped hammer brightness + natural stereo soundboard!)
SynthDef(\pianoNote, { |out=4, wetBus=10, buf=0, baseMidi=60.0, midi=60.0, dur=1.2, rel=0.45,
    vel=0.72, amp=0.45, felt=0.0, pan=0.0, hpHz=32, wetSend=0.55|
    var rate, sig, lpHz, atk, body, env;
    rate = (midi - baseMidi).midiratio * BufRateScale.kr(buf);
    sig = PlayBuf.ar(2, buf, rate, loop: 0);
    // Natural piano velocity -> hammer brilliance! Felt mode softens attack & warms upper harmonics!
    lpHz = (3200 + (vel.squared * 10500)) * (1.0 - (felt * 0.56));
    atk = 0.0012 + (felt * 0.011);
    env = EnvGen.kr(Env.linen(atk, (dur - atk).max(0.03), rel, 1.0, \sine), doneAction: 2);
    // Subtle hammer wood thump on felt piano notes
    body = Select.ar(felt > 0.2, [
        DC.ar(0),
        LPF.ar(PinkNoise.ar(0.06), 340) * EnvGen.ar(Env.perc(0.002, 0.025)) * vel
    ]);
    sig = HPF.ar(LPF.ar(sig + (body ! 2), lpHz.clip(800, 12500)), hpHz);
    // Natural piano dynamic curve
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp * (0.28 + (0.72 * vel.pow(1.25)));
    Out.ar(out, sig * 0.88);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 2. PREPARED PIANO PERCUSSION (100% Yamaha C5 strings muted/bolted -> woody Kendang, Kethuk & Aphex Drukqs groove!)
SynthDef(\pianoPrep, { |out=6, wetBus=10, buf=0, baseMidi=36.0, midi=36.0, dur=0.065, rel=0.055,
    amp=0.58, mode=0, pan=0.0, wetSend=0.32|
    var rate, raw, knock, metallic, sig, env;
    rate = (midi - baseMidi).midiratio * BufRateScale.kr(buf);
    raw = PlayBuf.ar(2, buf, rate, loop: 0);
    env = EnvGen.kr(Env.perc(0.0012, dur + rel, 1.0, -4.5), doneAction: 2);
    // Mode 0: Hand-damped low bass string (deep woody Kendang/kick thump!)
    knock = BPeakEQ.ar(LPF.ar(HPF.ar(raw, 42), 950), 130, 0.9, 5.5) * 1.35;
    // Mode 1: Screw/bolt prepared string (metallic Kethuk / snare snap!)
    metallic = BPeakEQ.ar(HPF.ar(LPF.ar((raw * 2.2).tanh, 6400), 260), 1850, 0.7, 4.5);
    sig = Select.ar(mode > 0.5, [knock, metallic]);
    sig = Balance2.ar(sig[0], sig[1], pan) * env * amp;
    Out.ar(out, sig * 0.92);
    Out.ar(wetBus, sig * wetSend);
}).asBytes;

// 3. ACOUSTIC CONCERT HALL & SOUNDBOARD RESONANCE RACK (Pure natural piano hall + gentle sympathetic pedal bloom!)
SynthDef(\pianoHallRack, { |musicBus=4, prepBus=6, wetBus=10,
    jpTime=2.8, jpDamp=0.40, jpMix=0.44, cloudsMix=0.14, cloudsPit=0.0, ghMix=0.14, ghTime=0.26,
    width=0.92, tDrop1=4.467, tBastion=13.667, tInhale=15.5, tDrop2=17.367, tVictory=29.817|
    var pianoIn, prepIn, wetIn, jpv, clouds, ghole, prepRoom, cPos;
    var macroEnv, mix, mid, side, outSig;

    pianoIn = In.ar(musicBus, 2);
    prepIn  = In.ar(prepBus, 2);
    wetIn   = In.ar(wetBus, 2);

    // Warm wooden concert hall / stone Pendopo acoustic space (Eventide JPverb)
    jpv = JPverb.ar(wetIn, t60: jpTime, damp: jpDamp, size: 1.55,
                    earlyDiff: 0.82, modDepth: 0.12, modFreq: 0.9, low: 0.52, mid: 1.0, high: 0.56,
                    lowcut: 160, highcut: 6200);

    // Subtle sympathetic pedal string halo (MiClouds gentle mist — stays 100% organic!)
    cPos = 0.25 + (0.40 * SinOsc.kr(0.12).unipolar);
    clouds = MiClouds.ar(wetIn, pit: cloudsPit, pos: cPos, size: 0.66, dens: 0.42,
                         tex: 0.50, drywet: 1.0, in_gain: 1.0, spread: 0.62, rvb: 0.52,
                         fb: 0.22, freeze: 0, mode: 0, lofi: 0);
    clouds = HPF.ar(LPF.ar(clouds, 4200), 260);

    ghole = Greyhole.ar(wetIn * 0.48, delayTime: ghTime, damp: 0.48, size: 1.30, diff: 0.72,
                        feedback: 0.36, modDepth: 0.10, modFreq: 0.8);
    ghole = HPF.ar(LPF.ar(ghole, 4400), 260);

    prepRoom = JPverb.ar(prepIn, t60: 0.95, damp: 0.42, size: 0.90, low: 0.25, mid: 0.95, high: 0.62, lowcut: 240, highcut: 5800);

    // Musical trailer dynamics: clear Buka -> bold Act I -> intimate Patetan (Bastion) -> ecstatic Act III -> natural fade!
    macroEnv = EnvGen.kr(Env(
        [0.88, 0.98, 1.00, 1.00, 0.48, 0.48, 1.06, 1.15, 1.15, 1.00, 1.00, 0.0, 0.0],
        [tDrop1, 0.04, (tBastion - tDrop1 - 0.04).max(0.1), 0.18, (tInhale - tBastion - 0.18).max(0.1),
         (tDrop2 - tInhale).max(0.1), 0.04, (tVictory - tDrop2 - 0.04).max(0.1), 0.06,
         (31.2 - tVictory - 0.06).max(0.1), 2.7, 4.0],
        [\lin, \lin, \lin, \lin, \lin, \exp, \lin, \lin, \lin, \lin, \sine, \lin]
    ));

    mix = (pianoIn + (prepIn * 0.94) + (prepRoom * 0.24) + (jpv * jpMix) + (clouds * cloudsMix) + (ghole * ghMix)) * macroEnv;
    mid = (mix[0] + mix[1]) * 0.5;
    side = (mix[0] - mix[1]) * 0.5 * width;
    outSig = [mid + side, mid - side];
    Out.ar(0, Limiter.ar(LeakDC.ar(outSig * 0.76), 0.94, 0.008));
}).asBytes;
'''

# ---------------------------------------------------------------- FOUR PIANO-ONLY GAMELAN VARIATIONS (V1..V4)
def get_spec(vid):
    if vid == "v1":
        # V1: PENDOPO CONCERT GRAND — Two-Piano Interlocking Microtonal Slendro Manyura (154.5 BPM)
        return {
            "id": "v1", "style": "two_piano", "tuning": "microtonal",
            "title": "V1 — Pendopo Concert Grand (Two-Piano Microtonal Sléndro)",
            "laras": "SL", "laras_rate": LARAS_RATE_A, "bpm": 154.5,
            "scale_order": ["6l", "1", "2", "3", "5", "6"],
            "buka": [(0,"3"),(1,"5"),(2,"6"),(3,"5"),(4,"3"),(5,"2"),(6,"1"),(7,"2"),(8,"3"),(9,"5"),(10,"3"),(11,"2")],
            "balungan_act1": [
                "3","5","6","5",  "3","2","1","6",
                "2","3","5","3",  "5","3","2","6",
            ],
            "patetan": ["6","5","3","2","1","2","3","6"],
            "balungan_act3": [
                "3","2","3","2",  "5","3","5","6",
                "2","3","2","1",  "3","2","1","6",
                "5","6","5","3",  "2","3","5","3",
                "6","5","3","2",  "3","5","3","6",
            ],
            "suwuk_nodes": ["5","3","2","1"], "final_seleh": "6",
            "felt_main": 0.0, "felt_patetan": 0.45, "use_prep": False,
            "jpTime": 2.4, "jpDamp": 0.42, "jpMix": 0.36, "cloudsMix": 0.10, "cloudsPit": 0.0, "ghMix": 0.10, "width": 0.88,
        }

    if vid == "v2":
        # V2: PAGODES NOCTURNE — Debussy Impressionist Solo Grand in 12-TET Pelog Barang (7) (144.8 BPM)
        return {
            "id": "v2", "style": "debussy", "tuning": "debussy12",
            "title": "V2 — Pagodes Nocturne (Debussy Piano · Pélog Barang 7)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 144.8,
            "scale_order": ["2", "3", "5", "6", "7"],
            "buka": [(0,"7"),(1,"6"),(2,"5"),(3,"3"),(4,"2"),(5,"3"),(6,"5"),(7,"6"),(8,"7"),(9,"6"),(10,"5"),(11,"7")],
            "balungan_act1": [
                "7","6","5","6",  "7","5","3","2",
                "3","5","6","7",  "5","3","2","6",
            ],
            "patetan": ["7","6","5","3","2","5","7","6"],
            "balungan_act3": [
                "7","6","7","6",  "5","3","2","3",
                "5","6","7","5",  "6","5","3","6",
                "2","3","5","6",  "7","6","5","3",
                "7","6","5","3",  "5","6","7","6",
            ],
            "suwuk_nodes": ["7","6","5","3"], "final_seleh": "6",
            "felt_main": 0.10, "felt_patetan": 0.55, "use_prep": False,
            "jpTime": 3.8, "jpDamp": 0.34, "jpMix": 0.56, "cloudsMix": 0.22, "cloudsPit": 12.0, "ghMix": 0.20, "width": 0.86,
        }

    if vid == "v3":
        # V3: DRUKQS PREPARED SREPEGAN — Aphex Twin / Cage Prepared Piano Percussion + Fierce Microtonal Pelog Nem (166.0 BPM)
        return {
            "id": "v3", "style": "prepared", "tuning": "microtonal",
            "title": "V3 — Drukqs Prepared Srepegan (Prepared Piano · Pélog Nem)",
            "laras": "PL", "laras_rate": LARAS_RATE_A, "bpm": 166.0,
            "scale_order": ["1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"5"),(2,"6"),(3,"5"),(4,"3"),(5,"2"),(6,"3"),(7,"5"),(8,"6"),(9,"5"),(10,"3"),(11,"2")],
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
            "felt_main": 0.0, "felt_patetan": 0.50, "use_prep": True,
            "jpTime": 2.9, "jpDamp": 0.38, "jpMix": 0.42, "cloudsMix": 0.14, "cloudsPit": -12.0, "ghMix": 0.16, "width": 0.88,
        }

    if vid == "v4":
        # V4: BAWAH TANAH FELT & HAMMER — Intimate Felt -> Monolithic Subterranean (-5st -> E) Pelog Grand (158.0 BPM)
        return {
            "id": "v4", "style": "felt_hammer", "tuning": "microtonal",
            "title": "V4 — Bawah Tanah Felt & Hammer (Subterranean Piano · Low Pélog)",
            "laras": "PL", "laras_rate": LARAS_RATE_E, "bpm": 158.0,
            "scale_order": ["1", "2", "3", "5", "6"],
            "buka": [(0,"6"),(1,"6"),(2,"5"),(3,"6"),(4,"5"),(5,"3"),(6,"2"),(7,"5"),(8,"6"),(9,"5"),(10,"3"),(11,"2")],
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
            "felt_main": 0.58, "felt_patetan": 0.92, "use_prep": True,
            "jpTime": 3.6, "jpDamp": 0.34, "jpMix": 0.52, "cloudsMix": 0.24, "cloudsPit": -12.0, "ghMix": 0.18, "width": 0.86,
        }
    raise ValueError(vid)

# ---------------------------------------------------------------- PIANO-ONLY KARAWITAN SCORE BUILDER
def build_sc_script(spec, osc_path):
    bpm = spec["bpm"]
    beat = 60.0 / bpm
    sub16 = beat / 4.0
    sub32 = beat / 8.0
    scale_ord = spec["scale_order"]
    style = spec["style"]

    # Load all 29 Yamaha C5 Concert Grand buffers
    buf_map = {}
    buf_files = []
    for idx, m in enumerate(PIANO_MIDIS):
        buf_map[m] = idx
        buf_files.append((idx, PMETA[str(m)]["file"]))

    events = []
    def add_synth(t, sdef, group=10, **kwargs):
        if t < 0.008 or t > TARGET_DURATION - 0.15:
            return
        args = ", ".join(f"\\{k}, {v:.5f}" if isinstance(v, float) else f"\\{k}, {v}" for k, v in kwargs.items())
        events.append((t, f"[\\s_new, \\{sdef}, -1, 0, {group}, {args}]"))

    def piano_pan(midi, bias=0.0):
        # Authentic pianist perspective: low bass strings left (-0.30) -> high treble strings right (+0.32)!
        natural = max(-0.34, min(0.34, ((midi - 60.0) / 36.0) * 0.30))
        return max(-0.62, min(0.62, natural + bias))

    def play_piano(t, midi, dur=0.85, rel=0.35, vel=0.72, amp=0.40, felt=0.0, pan_bias=0.0, wet=0.52, human_ms=0.0):
        m_clamped = max(24.0, min(106.0, float(midi)))
        base_m, _ = nearest_piano_sample(m_clamped)
        t_h = max(0.01, t + human_ms * 0.001)
        add_synth(t_h, "pianoNote", 10, out=4, wetBus=10, buf=buf_map[base_m],
                  baseMidi=float(base_m), midi=m_clamped, dur=dur, rel=rel,
                  vel=max(0.15, min(1.0, vel)), amp=amp, felt=felt,
                  pan=piano_pan(m_clamped, pan_bias), hpHz=30.0 if m_clamped < 48 else 85.0, wetSend=wet)

    def play_prep(t, midi, mode=0, dur=0.055, rel=0.05, amp=0.55, pan=0.0, wet=0.30):
        m_clamped = max(24.0, min(96.0, float(midi)))
        base_m, _ = nearest_piano_sample(m_clamped)
        add_synth(t, "pianoPrep", 10, out=6, wetBus=10, buf=buf_map[base_m],
                  baseMidi=float(base_m), midi=m_clamped, dur=dur, rel=rel,
                  amp=amp, mode=mode, pan=pan, wetSend=wet)

    def play_gong_pedal(t, deg, amp=0.62, dur=3.4, rel=1.4, felt=0.0, wet=0.72):
        """Colossal Concert Grand Gong Ageng = deep bass octave + resonant fifth (e.g., A1 + A2 + E2) with pedal down!"""
        m_lo = get_note_midi(spec, deg, -2)
        while m_lo < 26.0:
            m_lo += 12.0
        kdeg = kempyung_deg(scale_ord, deg)
        m_5 = get_note_midi(spec, kdeg, -2)
        while m_5 < m_lo + 4.0:
            m_5 += 12.0
        # Slight pianist roll (8ms spread) makes big bass Gong chords feel huge & human!
        play_piano(t, m_lo, dur=dur, rel=rel, vel=0.95, amp=amp, felt=felt, pan_bias=-0.10, wet=wet)
        play_piano(t + 0.008, m_lo + 12.0, dur=dur * 0.90, rel=rel * 0.9, vel=0.88, amp=amp * 0.80, felt=felt, pan_bias=-0.04, wet=wet)
        play_piano(t + 0.015, m_5, dur=dur * 0.80, rel=rel * 0.8, vel=0.74, amp=amp * 0.56, felt=felt, pan_bias=0.04, wet=wet)

    # ================================================================
    # SECTION 1: SOLO PIANO BUKA (0.85s -> 4.467s Flash #1!)
    # ================================================================
    f_buka = spec["felt_patetan"] if style in ("felt_hammer", "debussy") else 0.15
    play_gong_pedal(T_SIGIL, spec["final_seleh"], amp=0.46, dur=3.2, rel=1.4, felt=f_buka, wet=0.80)

    buka_len = 12
    buka_step = min(beat * 0.82, (T_DROP1 - 0.92) / buka_len)
    t_buka0 = T_DROP1 - buka_len * buka_step
    for idx, deg in spec["buka"]:
        # Gentle organic rubato accel on the Buka!
        u = idx / float(buka_len)
        tb = t_buka0 + idx * buka_step + math.sin(u * math.pi) * 0.018
        m_mid = get_note_midi(spec, deg, 1)
        m_hi = get_note_midi(spec, deg, 2)
        vel_b = 0.52 + 0.38 * u
        play_piano(tb, m_mid, dur=buka_step * 1.6, rel=0.55, vel=vel_b, amp=0.40 + 0.10 * u,
                   felt=f_buka * (1.0 - 0.6 * u), pan_bias=-0.10 if idx % 2 == 0 else 0.12, wet=0.68)
        if idx >= 6:
            play_piano(tb + 0.006, m_hi, dur=buka_step * 1.2, rel=0.40, vel=vel_b * 0.85, amp=0.28 + 0.08 * u,
                       felt=f_buka * 0.5, pan_bias=0.18, wet=0.72)
        if idx >= 8:
            # Left-hand bass pickup stepping down into Flash #1 Gong!
            play_piano(tb, get_note_midi(spec, deg, -1), dur=buka_step * 1.3, rel=0.45, vel=0.65 + 0.25 * u,
                       amp=0.38, felt=f_buka * 0.4, pan_bias=-0.16, wet=0.62)
        if spec["use_prep"] and idx >= 9:
            # Prepared piano woody Kendang pickup!
            play_prep(tb, 33.0, mode=0, amp=0.52 + 0.14 * u, pan=0.0)
            play_prep(tb + buka_step * 0.5, 52.0, mode=1, amp=0.42 + 0.12 * u, pan=-0.14)

    # ================================================================
    # HELPER: RENDER ONE FULL PIANO-ONLY GAMELAN ACT!
    # ================================================================
    def render_piano_act(t_start, t_end, balungan, is_act3=False):
        n_beats = int(math.floor((t_end - t_start) / beat))
        gongan_len = 8 if (is_act3 or style == "prepared") else 16
        # V4 shifts from warm Felt Piano in Act I to full Hammered Concert Grand in Act III!
        felt_now = (0.08 if is_act3 else spec["felt_main"]) if style == "felt_hammer" else spec["felt_main"]

        # Opening colossal piano Gong Ageng bass pedal right on Drop!
        play_gong_pedal(t_start, spec["final_seleh"], amp=0.74 if is_act3 else 0.66, dur=3.8, rel=1.5, felt=felt_now * 0.4, wet=0.74)
        if spec["use_prep"]:
            play_prep(t_start, 30.0, mode=0, dur=0.08, rel=0.07, amp=0.74, pan=0.0)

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
            kdeg = kempyung_deg(scale_ord, deg)
            # Authentic Javanese end-weighted gatra phrasing (crescendos into beat 4 seleh!)
            gw = [0.78, 0.84, 0.94, 1.14][pos_4]
            act_b = 1.10 if is_act3 else 1.00

            # Subtle deterministic human pianist micro-timing
            h_ms = math.sin(b_idx * 1.7) * 3.5

            # --------------------------------------------------------
            # A. COLOTOMIC BASS PEDALS (Gong Ageng, Kempul, Kenong -> Left-Hand Concert Grand!)
            # --------------------------------------------------------
            if is_gong_beat:
                play_gong_pedal(tb, deg, amp=0.70 * act_b, dur=3.5, rel=1.4, felt=felt_now * 0.3, wet=0.76)
            elif is_seleh:
                # Kenong: resonant bass-baritone octave + kempyung ringing across the gatra!
                m_ken = get_note_midi(spec, deg, -1)
                play_piano(tb, m_ken, dur=beat * 2.8, rel=0.90, vel=0.86 * act_b, amp=0.48 * act_b,
                           felt=felt_now * 0.5, pan_bias=-0.16, wet=0.66, human_ms=h_ms)
                play_piano(tb + 0.010, get_note_midi(spec, kdeg, 0), dur=beat * 2.4, rel=0.80, vel=0.72, amp=0.32 * act_b,
                           felt=felt_now * 0.5, pan_bias=-0.06, wet=0.68)
            elif pos_4 == 1 and (b_idx >= 4 or is_act3):
                # Kempul midpoint deep bass resonance!
                m_kmp = get_note_midi(spec, deg, -1)
                play_piano(tb, m_kmp, dur=beat * 2.0, rel=0.75, vel=0.76 * act_b, amp=0.42 * act_b,
                           felt=felt_now * 0.5, pan_bias=-0.18, wet=0.64, human_ms=h_ms)

            # Driving kinetic left-hand piano rhythmic pulse on V4 (Felt & Hammer) & V2 (Debussy rolling bass!)
            if style == "felt_hammer":
                # Tigran Hamasyan / Nils Frahm propulsive left-hand bass ostinato driving the piano solo!
                m_ost = get_note_midi(spec, deg, -1)
                play_piano(tb, m_ost, dur=beat * 0.65, rel=0.22, vel=0.80 * gw, amp=0.44 * act_b, felt=felt_now * 0.6, pan_bias=-0.20, wet=0.50)
                if pos_4 in (0, 2) or is_act3:
                    play_piano(tb + 2 * sub16, m_ost + 12.0, dur=sub16 * 1.8, rel=0.14, vel=0.62, amp=0.30 * act_b, felt=felt_now * 0.7, pan_bias=-0.14, wet=0.46)
                if is_act3 and pos_4 in (1, 3):
                    play_piano(tb + 3 * sub16, m_ost, dur=sub16 * 1.4, rel=0.12, vel=0.72, amp=0.34, felt=0.1, pan_bias=-0.22, wet=0.46)
            elif style == "debussy" and pos_4 in (0, 2):
                # Rolling Debussy Pagodes open-fifth arpeggio sweep from deep bass!
                m_b0 = get_note_midi(spec, deg, -2)
                while m_b0 < 28.0: m_b0 += 12.0
                for ai, semi_iv in enumerate([0.0, 7.0, 12.0]):
                    play_piano(tb + ai * 0.042, m_b0 + semi_iv, dur=beat * 2.4, rel=0.95, vel=0.68 - 0.06 * ai,
                               amp=0.34 * act_b, felt=felt_now, pan_bias=-0.22 + 0.08 * ai, wet=0.78)

            # --------------------------------------------------------
            # B. SINGING BALUNGAN LEAD MELODY (Middle-Register Piano Octaves + Kempyung!)
            # --------------------------------------------------------
            p1_bias = -0.24 if style == "two_piano" else -0.06
            m_bal0 = get_note_midi(spec, deg, 0)
            m_bal1 = get_note_midi(spec, deg, 1)
            play_piano(tb, m_bal0, dur=beat * (1.45 if is_seleh else 0.95), rel=0.38 if is_seleh else 0.22,
                       vel=0.78 * gw, amp=0.42 * gw * act_b, felt=felt_now, pan_bias=p1_bias, wet=0.56, human_ms=h_ms)
            play_piano(tb + 0.005, m_bal1, dur=beat * (1.35 if is_seleh else 0.88), rel=0.34 if is_seleh else 0.20,
                       vel=0.82 * gw, amp=0.38 * gw * act_b, felt=felt_now, pan_bias=p1_bias + 0.08, wet=0.58, human_ms=h_ms)

            # --------------------------------------------------------
            # C. PEKING DOUBLE-STRIKES (High Sparkling Piano Nacah: a a b b!)
            # --------------------------------------------------------
            pk_deg = deg if (not is_act3 or pos_4 % 2 == 0) else next_deg
            m_pk = get_note_midi(spec, pk_deg, 2)
            play_piano(tb, m_pk, dur=beat * 0.44, rel=0.16, vel=0.64 * gw, amp=0.22 * gw * act_b,
                       felt=felt_now * 0.5, pan_bias=0.28, wet=0.60, human_ms=h_ms * 0.6)
            play_piano(tb + beat * 0.5, m_pk, dur=beat * 0.44, rel=0.16, vel=0.56 * gw, amp=0.19 * gw * act_b,
                       felt=felt_now * 0.5, pan_bias=0.28, wet=0.60, human_ms=h_ms * 0.6)

            # --------------------------------------------------------
            # D. INTERLOCKING BONANG MIPIL (Act I) -> IMBAL & SEKARAN (Act III) + GAMBANG WATERFALLS!
            # --------------------------------------------------------
            p2_bias = 0.28 if style == "two_piano" else 0.16
            if not is_act3:
                pair_a = balungan[(b_idx - (pos_4 % 2)) % len(balungan)]
                pair_b = balungan[(b_idx - (pos_4 % 2) + 1) % len(balungan)]
                if pos_4 % 2 == 0:
                    play_piano(tb, get_note_midi(spec, pair_a, 1), dur=beat * 0.60, rel=0.22, vel=0.68, amp=0.28, felt=felt_now * 0.6, pan_bias=p2_bias, wet=0.60)
                    play_piano(tb + beat * 0.5, get_note_midi(spec, pair_b, 1), dur=beat * 0.56, rel=0.22, vel=0.62, amp=0.26, felt=felt_now * 0.6, pan_bias=p2_bias, wet=0.60)
                else:
                    play_piano(tb, get_note_midi(spec, pair_a, 1), dur=beat * 0.64, rel=0.24, vel=0.66, amp=0.27, felt=felt_now * 0.6, pan_bias=p2_bias, wet=0.60)
                    if is_seleh:
                        play_piano(tb, get_note_midi(spec, deg, 2), dur=beat * 1.10, rel=0.45, vel=0.80, amp=0.32, felt=felt_now * 0.4, pan_bias=p2_bias + 0.08, wet=0.70)
            else:
                # ACT III: BLISTERING TWO-HAND INTERLOCKING IMBAL + SEKARAN & NANCARROW/GAMBANG WATERFALLS!
                imbal_lo = deg
                imbal_hi = neighbor_deg(scale_ord, deg, 1)
                if pos_4 == 2:
                    # Sparkling SEKARAN flourish racing into beat 4 seleh!
                    sek = [neighbor_deg(scale_ord, next_deg, 2), neighbor_deg(scale_ord, next_deg, 1),
                           neighbor_deg(scale_ord, next_deg, -1), next_deg]
                    for si, sd in enumerate(sek):
                        play_piano(tb + si * sub16, get_note_midi(spec, sd, 2 if si < 2 else 1),
                                   dur=sub16 * 1.6, rel=0.18, vel=0.74 + 0.05 * si, amp=0.30,
                                   felt=felt_now * 0.3, pan_bias=-0.28 + 0.18 * si, wet=0.64)
                else:
                    # True interlocking left/right piano Imbal!
                    play_piano(tb + 0 * sub16, get_note_midi(spec, imbal_lo, 1), dur=sub16 * 1.9, rel=0.18, vel=0.76 * gw, amp=0.30, felt=felt_now * 0.4, pan_bias=-0.26, wet=0.58)
                    play_piano(tb + 1 * sub16, get_note_midi(spec, imbal_hi, 2), dur=sub16 * 1.5, rel=0.16, vel=0.66, amp=0.23, felt=felt_now * 0.4, pan_bias=0.30, wet=0.62)
                    play_piano(tb + 2 * sub16, get_note_midi(spec, imbal_lo, 1), dur=sub16 * 1.8, rel=0.18, vel=0.70, amp=0.28, felt=felt_now * 0.4, pan_bias=-0.24, wet=0.58)
                    play_piano(tb + 3 * sub16, get_note_midi(spec, imbal_hi, 2), dur=sub16 * 1.5, rel=0.16, vel=0.68, amp=0.24, felt=felt_now * 0.4, pan_bias=0.32, wet=0.62)

            # High sparkling Gambang-style treble waterfalls (especially lush on V1 & V2, blazing 32nd Nancarrow runs on V3!)
            if is_act3 or pos_4 in (2, 3) or style == "debussy":
                roffs = [1, 2, 1, 0] if is_seleh else [2, 1, 0, -1]
                for gi, roff in enumerate(roffs):
                    gd = deg if (is_seleh and gi == 3) else neighbor_deg(scale_ord, deg, roff)
                    play_piano(tb + gi * sub16, get_note_midi(spec, gd, 2 if gi in (1, 2) else 1) + (12.0 if style == "debussy" and gi == 1 else 0.0),
                               dur=sub16 * 1.4, rel=0.16, vel=0.58 if not is_act3 else 0.68,
                               amp=0.21 if is_act3 else 0.17, felt=felt_now * 0.5, pan_bias=0.20 + 0.06 * gi, wet=0.66)

            # V3 NANCARROW / DRUKQS 32nd-NOTE PLAYER-PIANO CASCADE RIGHT INTO GONG AGENG!
            if style == "prepared" and is_act3 and pos_4 == 3 and ((b_idx // 4) % 2 == 1):
                for ni in range(8):
                    tn = tb + ni * sub32
                    if tn < g_max_t:
                        nd = neighbor_deg(scale_ord, deg, (ni % 5) - 2)
                        play_piano(tn, get_note_midi(spec, nd, 2 if ni >= 4 else 1), dur=sub32 * 1.8, rel=0.12,
                                   vel=0.68 + 0.04 * ni, amp=0.26, felt=0.0, pan_bias=-0.34 + 0.10 * ni, wet=0.58)

            # --------------------------------------------------------
            # E. PREPARED PIANO PERCUSSION (V3 Aphex Drukqs & V4 subtle woody pulse — 100% Piano Strings!)
            # --------------------------------------------------------
            if spec["use_prep"]:
                p_scale = 1.00 if style == "prepared" else 0.62
                # Deep hand-damped low bass string (acts as Kendang Ageng / kick!) + bolted mid string (acts as Kethuk / snare!)
                if pos_4 == 0:
                    play_prep(tb, 30.0, mode=0, dur=0.07, rel=0.06, amp=0.66 * p_scale * act_b, pan=0.0)
                    play_prep(tb + 2 * sub16, 54.0, mode=1, dur=0.04, rel=0.04, amp=0.42 * p_scale * act_b, pan=-0.16)
                    if is_act3:
                        play_prep(tb + 3 * sub16, 48.0, mode=1, dur=0.035, rel=0.035, amp=0.36 * p_scale, pan=0.18)
                elif pos_4 == 1:
                    # Sharp bolted prepared-string backbeat (snare-like crack!)
                    play_prep(tb, 58.0, mode=1, dur=0.055, rel=0.05, amp=0.68 * p_scale * act_b, pan=0.08, wet=0.42)
                    play_prep(tb + 2 * sub16, 33.0, mode=0, dur=0.06, rel=0.05, amp=0.52 * p_scale * act_b, pan=-0.06)
                    if is_act3 and style == "prepared":
                        # Aphex Drukqs 32nd-note bolted string ratchet!
                        play_prep(tb + 3 * sub16, 62.0, mode=1, dur=0.03, rel=0.03, amp=0.48, pan=-0.24)
                        play_prep(tb + 3 * sub16 + sub32, 65.0, mode=1, dur=0.03, rel=0.03, amp=0.52, pan=0.24)
                elif pos_4 == 2:
                    play_prep(tb + 2 * sub16, 30.0, mode=0, dur=0.07, rel=0.06, amp=0.64 * p_scale * act_b, pan=0.0)
                    play_prep(tb + 3 * sub16, 56.0, mode=1, dur=0.04, rel=0.04, amp=0.46 * p_scale * act_b, pan=-0.18)
                else:
                    # Seleh slam: deep muted bass string + bright bolted crack!
                    play_prep(tb, 58.0, mode=1, dur=0.06, rel=0.055, amp=0.72 * p_scale * act_b, pan=0.0, wet=0.46)
                    play_prep(tb, 28.0, mode=0, dur=0.08, rel=0.07, amp=0.68 * p_scale * act_b, pan=0.0)
                    if is_act3 and style == "prepared":
                        for rj in range(3):
                            tr = tb + (2 * sub16) + rj * sub32
                            if tr < g_max_t:
                                play_prep(tr, 58.0 + 3.0 * rj, mode=1, dur=0.03, rel=0.03, amp=0.52, pan=-0.26 + 0.26 * rj)

    # Render Act I (4.467s -> 13.667s)
    render_piano_act(T_DROP1, T_BASTION, spec["balungan_act1"], is_act3=False)

    # ================================================================
    # SECTION 2: DARK BASTION = INTIMATE SOLO FELT PIANO PATETAN (13.667s -> 17.367s)
    # ================================================================
    t_inh = T_DROP2 - 4.0 * beat
    f_pat = spec["felt_patetan"]
    play_gong_pedal(T_BASTION + 0.04, spec["final_seleh"], amp=0.44, dur=3.4, rel=1.5, felt=f_pat, wet=0.88)

    pat = spec["patetan"]
    pat_span = t_inh - T_BASTION - 0.14
    pat_step = pat_span / max(1, len(pat))
    for pi, pdeg in enumerate(pat):
        tp = T_BASTION + 0.10 + pi * pat_step + math.sin(pi * 0.9) * 0.015
        # Tender, intimate singing solo piano phrasing with warm felt hammers & sustain pedal!
        play_piano(tp, get_note_midi(spec, pdeg, 1), dur=pat_step * 2.4, rel=0.95, vel=0.56, amp=0.44,
                   felt=f_pat, pan_bias=-0.16 + 0.32 * (pi % 2), wet=0.84)
        if pi in (0, 3, 6):
            play_piano(tp + 0.012, get_note_midi(spec, kempyung_deg(scale_ord, pdeg), 0), dur=pat_step * 3.0, rel=1.10,
                       vel=0.46, amp=0.34, felt=f_pat, pan_bias=-0.10, wet=0.86)
        if pi % 2 == 1:
            # Delicate high harp-like piano sparkle!
            play_piano(tp + pat_step * 0.42, get_note_midi(spec, neighbor_deg(scale_ord, pdeg, 1), 2), dur=pat_step * 1.5, rel=0.70,
                       vel=0.48, amp=0.26, felt=f_pat * 0.7, pan_bias=0.24, wet=0.88)

    # Inhale Pickup (t_inh -> 17.367s): Accelerating solo piano octave run + prepared piano roll into Act III!
    inh_dur = T_DROP2 - t_inh
    inh_notes = spec["balungan_act3"][-8:]
    for ii in range(8):
        u = ii / 8.0
        ti = t_inh + ii * (inh_dur / 8.0)
        ideg = inh_notes[ii % len(inh_notes)]
        play_piano(ti, get_note_midi(spec, ideg, 1), dur=0.32, rel=0.22, vel=0.55 + 0.40 * u,
                   amp=0.34 + 0.18 * u, felt=f_pat * (1.0 - 0.85 * u), pan_bias=-0.22 + 0.44 * (ii % 2), wet=0.68)
        play_piano(ti, get_note_midi(spec, ideg, 0), dur=0.32, rel=0.22, vel=0.50 + 0.42 * u,
                   amp=0.30 + 0.18 * u, felt=f_pat * (1.0 - 0.85 * u), pan_bias=-0.12, wet=0.64)
        if ii >= 4:
            # Sparkling rising upper-octave sweep right into Flash #4!
            play_piano(ti + (inh_dur / 16.0), get_note_midi(spec, neighbor_deg(scale_ord, ideg, 1), 2),
                       dur=0.22, rel=0.16, vel=0.66 + 0.28 * u, amp=0.26 + 0.12 * u, felt=0.05, pan_bias=0.26, wet=0.70)
            if spec["use_prep"]:
                play_prep(ti, 56.0 + 2.0 * (ii - 4), mode=1, dur=0.04, rel=0.04, amp=0.48 + 0.24 * u, pan=-0.16 + 0.32 * (ii % 2))

    # ================================================================
    # SECTION 3: ACT III = FULL-THROTTLE PIANO-ONLY SREPEGAN CLIMAX (17.367s -> 28.367s)
    # ================================================================
    render_piano_act(T_DROP2, T_VICTORY, spec["balungan_act3"], is_act3=True)

    # ================================================================
    # SECTION 4: 4 RITUAL NODES (28.367..29.417s) = SUWUK GRAND OCTAVES -> FINAL GONG CHORD (29.817s)!
    # ================================================================
    for idx, tn in enumerate(T_RITUAL_NODES):
        ndeg = spec["suwuk_nodes"][idx]
        play_gong_pedal(tn, ndeg, amp=0.56 + 0.05 * idx, dur=0.85, rel=0.45, felt=0.0, wet=0.72)
        play_piano(tn, get_note_midi(spec, ndeg, 1), dur=0.55, rel=0.35, vel=0.92, amp=0.50, felt=0.0, pan_bias=-0.10, wet=0.74)
        play_piano(tn + 0.008, get_note_midi(spec, ndeg, 2), dur=0.55, rel=0.35, vel=0.90, amp=0.40, felt=0.0, pan_bias=0.18, wet=0.76)
        # Sparkling arpeggio flourish bridging each Ritual Node!
        span_n = (T_RITUAL_NODES[idx + 1] - tn) if idx < 3 else (T_VICTORY - tn)
        for ri in range(1, 4):
            tr = tn + ri * (span_n / 4.0)
            rd = neighbor_deg(scale_ord, ndeg, ri)
            play_piano(tr, get_note_midi(spec, rd, 2), dur=0.20, rel=0.16, vel=0.76 + 0.06 * ri,
                       amp=0.28, felt=0.0, pan_bias=-0.20 + 0.16 * ri, wet=0.68)
        if spec["use_prep"]:
            play_prep(tn, 30.0, mode=0, dur=0.07, rel=0.06, amp=0.72, pan=0.0)
            play_prep(tn + span_n * 0.5, 58.0 + 2.0 * idx, mode=1, dur=0.04, rel=0.04, amp=0.60, pan=0.14)

    # FINAL COLOSSAL CONCERT GRAND GONG CHORD ON VICTORY (29.817s) -> Decays organically to silence by 33.9s!
    fdeg = spec["final_seleh"]
    k_fin = kempyung_deg(scale_ord, fdeg)
    play_gong_pedal(T_VICTORY, fdeg, amp=0.84, dur=3.8, rel=1.5, felt=0.0, wet=0.88)
    play_piano(T_VICTORY + 0.012, get_note_midi(spec, fdeg, 0), dur=3.4, rel=1.4, vel=0.92, amp=0.50, felt=0.0, pan_bias=-0.08, wet=0.86)
    play_piano(T_VICTORY + 0.022, get_note_midi(spec, k_fin, 1), dur=3.2, rel=1.4, vel=0.84, amp=0.40, felt=0.0, pan_bias=0.10, wet=0.88)
    play_piano(T_VICTORY + 0.032, get_note_midi(spec, fdeg, 1), dur=3.2, rel=1.4, vel=0.88, amp=0.44, felt=0.0, pan_bias=0.16, wet=0.88)
    play_piano(T_VICTORY + 0.044, get_note_midi(spec, fdeg, 2), dur=3.0, rel=1.3, vel=0.82, amp=0.34, felt=0.0, pan_bias=0.26, wet=0.92)
    if spec["use_prep"]:
        play_prep(T_VICTORY, 28.0, mode=0, dur=0.10, rel=0.08, amp=0.76, pan=0.0)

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
        f"    scoreList.add([0.005, [\\s_new, \\pianoHallRack, 100, 0, 20, "
        f"\\jpTime, {spec['jpTime']}, \\jpDamp, {spec['jpDamp']}, \\jpMix, {spec['jpMix']}, "
        f"\\cloudsMix, {spec['cloudsMix']}, \\cloudsPit, {spec['cloudsPit']}, "
        f"\\ghMix, {spec['ghMix']}, \\ghTime, {sub16 * 3.0:.4f}, \\width, {spec['width']}, "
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

# ---------------------------------------------------------------- 64-BIT CONCERT PIANO MASTERING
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

    # Pure acoustic concert grand mastering: clean 280 Hz soundboard boxiness, warm bass, crystal hammer brilliance!
    sos = np.vstack([
        biquad_sos("highpass", 28.0, 0.707, 0.0, sr),
        biquad_sos("peaking", 280.0, 0.82, -3.2, sr),
        biquad_sos("peaking", 1450.0, 0.72, 1.4, sr),
        biquad_sos("peaking", 3200.0, 0.75, 2.4, sr),
        biquad_sos("highshelf", 7200.0, 0.70, 3.0, sr),
    ])
    y[:, 0] = sosfilt(sos, y[:, 0])
    y[:, 1] = sosfilt(sos, y[:, 1])

    # Slightly more natural dynamic headroom (-11.6 dBFS Act III RMS) so acoustic piano hammers breathe!
    i0, i1 = int(T_DROP2 * sr), min(len(y), int(T_VICTORY * sr))
    cl_rms = math.sqrt(float(np.mean(y[i0:i1] ** 2)) + 1e-12)
    gain = min(6.0, max(0.20, (10.0 ** (-11.6 / 20.0)) / cl_rms))
    y *= gain

    ceil = 10.0 ** (-0.8 / 20.0)
    win = int(0.005 * sr)
    peak_env = np.maximum(np.abs(y[:, 0]), np.abs(y[:, 1]))
    la_peak = maximum_filter1d(peak_env, size=win, origin=-(win // 2))
    target_g = np.where(la_peak > ceil, ceil / (la_peak + 1e-12), 1.0)
    gr = np.ones_like(target_g)
    g_cur = 1.0
    rel_c = math.exp(-1.0 / (0.065 * sr))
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
    vids = sys.argv[1:] if len(sys.argv) > 1 else ["v1", "v2", "v3", "v4"]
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
