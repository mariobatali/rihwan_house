#!/usr/bin/env node
// 90s Atmospheric Rave-Breakbeat x Dream-Pop Trailer Composer — Inspired by Vitesse X "Us Ephemeral" (Candidates P1..P4)
// Captures the exact hypnotic, clean-low-mid, club-punch, cosmic-wet magic of "Us Ephemeral" (140 BPM, C major / A minor):
//   - Bouncy Syncopated 16th-Note Resonant Acid/Moog Bassline (`Sub ~-4.2dB, Bass 80-180Hz ~-6.5dB` — massive on phones!)
//   - Liquid Cosmic 90s Juno/JP-8000 Rave-Trance Pad Chords (HPF @ 340Hz -> crystal clean `LoM ~-9.3dB`, ZERO mud!)
//   - Ping-Pong Tape-Echo Wet Rave Shimmer Pulse (soft-attack, resonant, drowned in delay + 8-ch Shimmer Hall)
//   - Breathy Soaring Dream-Pop Vocal Haze + Subtle Act III Euphoric Rave-Vocal Shimmer Chops
//   - Punchy 909/Electro-Breakbeat Club Kit + Underwater Lowpass-Sweep Dark Bastion Build (Us Ephemeral 1:35 blueprint!)
//   - Warm 90s Analog Cassette/Vinyl Top-End Roll-Off (`Pres ~-11.5dB, Air ~-17.5dB`, `MonoCorr ~+0.80`)
//
// Four Focused Us Ephemeral Variants:
//   P1: Ephemeral Pulse (Pure Us Ephemeral 145 BPM Rave-Break)  (144.8 BPM 4/4 — Cosmic intro -> 90s breakbeat + acid bass -> underwater Bastion rise -> 4x4+break rave peak)
//   P2: Sanctuary Sky (Us Ephemeral x Eternal Hybrid)           (154.5 BPM 4/4 — Clean Us Ephemeral acid bass & cosmic pads + Eternal Liquid D&B & velvet guitar glow)
//   P3: Lucid Rave Mirage (Nocturnal Acid-Break Trance)         (144.8 BPM 4/4 — Mysterious Dm9->Am9/C->Bbmaj7#11 rolling acid hook -> Fmaj7#11->E7b9 underwater rise -> trance peak)
//   P4: Ephemeral Drift in 7/4 (Cosmic Rave x 7/4 Flow)         (135.2 BPM 7/4 — Exact ~135-140 BPM Us Ephemeral pocket, club acid bass & underwater Bastion rise in 7/4)
//
// Usage:
//   node tools/music/compose_ephemeral_rave.mjs --variant all

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeChord,
  buildHarmonicChart,
  chordTonesInRange,
  auditComposition,
} from './theory.mjs';
import {
  SR,
  TAU,
  mulberry,
  mtof,
  clamp,
  lerp,
  panGains,
  SVF,
  Biquad,
  polyblep,
  mixAdd,
  mixAddStereo,
  applyAnalogChorus,
  applyWetTapeEcho,
  renderLushShimmerHall,
  renderLushVocalNote,
} from './lush_dsp.mjs';
import {
  synthModalSnare,
  synthMultiTapClap,
  synthOrganicShaker,
  synthReverseAirSuck,
  synthSilkyRide,
  applyCleanLookaheadLimiter,
} from './organic_perc_dsp.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PARENT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DEFAULT_OUT_DIR = fs.existsSync(path.join(PARENT_ROOT, 'other_resources'))
  ? path.join(PARENT_ROOT, 'renders')
  : path.join(SCRIPT_DIR, 'renders');

const TARGET_DURATION = 36.57;

// Exact Kinetic Trailer Landmarks (TRAILER_KINETIC_TIMINGS.md)
const T_SIGIL   = 0.850;
const T_BLACK   = 2.500;
const T_DROP1   = 4.467;
const T_BASTION = 13.667;
const T_DROP2   = 17.367;
const T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417];
const T_VICTORY = 29.817;

// ---------------------------------------------------------------- THREE TRAILER-LOCKED RHYTHM GRIDS

// Grid A: 144.8 BPM 4/4 (EXACT "Us Ephemeral" 90s Rave-Breakbeat tempo pocket!)
// 1 bar = 1.65746s | Act I = 5.5 bars (4.467 -> 13.583s) | Bastion = 2.23 bars (13.667 -> 17.367s) | Act III = 7.5 bars (17.367 -> 29.798s!)
const BPM_145 = 144.8;
const BAR_145 = 240.0 / BPM_145; // 1.657458s
const STEP_145 = BAR_145 / 16;   // 0.103591s
const T_INHALE_145 = T_DROP2 - 1.25 * BAR_145; // 15.2952s (1 full bar weightless float, 1.25 bars underwater filter-sweep rise!)

const SLOTS_145 = [
  { id: 0,  t0: 0.000,                   dur: T_DROP1 - 2 * BAR_145,             steps: 12, stepSec: STEP_145, role: 'void' },
  { id: 1,  t0: T_DROP1 - 2 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'intro_pre' },
  { id: 2,  t0: T_DROP1 - 1 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'intro_build' },
  { id: 3,  t0: T_DROP1 + 0 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act1', actIdx: 0 },
  { id: 4,  t0: T_DROP1 + 1 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act1', actIdx: 1 },
  { id: 5,  t0: T_DROP1 + 2 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act1', actIdx: 2 },
  { id: 6,  t0: T_DROP1 + 3 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act1', actIdx: 3 },
  { id: 7,  t0: T_DROP1 + 4 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act1', actIdx: 4 },
  { id: 8,  t0: T_DROP1 + 5 * BAR_145,   dur: T_BASTION - (T_DROP1 + 5*BAR_145), steps: 9,  stepSec: STEP_145, role: 'act1', actIdx: 5 },
  { id: 9,  t0: T_BASTION,               dur: T_INHALE_145 - T_BASTION,          steps: 16, stepSec: (T_INHALE_145 - T_BASTION) / 16, role: 'bastion_float' },
  { id: 10, t0: T_INHALE_145,            dur: T_DROP2 - T_INHALE_145,            steps: 20, stepSec: STEP_145, role: 'bastion_inhale' },
  { id: 11, t0: T_DROP2 + 0 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 0 },
  { id: 12, t0: T_DROP2 + 1 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 1 },
  { id: 13, t0: T_DROP2 + 2 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 2 },
  { id: 14, t0: T_DROP2 + 3 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 3 },
  { id: 15, t0: T_DROP2 + 4 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 4 },
  { id: 16, t0: T_DROP2 + 5 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 5 },
  { id: 17, t0: T_DROP2 + 6 * BAR_145,   dur: BAR_145,                           steps: 16, stepSec: STEP_145, role: 'act3', actIdx: 6 },
  { id: 18, t0: T_DROP2 + 7 * BAR_145,   dur: T_VICTORY - (T_DROP2 + 7*BAR_145), steps: 8,  stepSec: STEP_145, role: 'act3_nodes', actIdx: 7 },
  { id: 19, t0: T_VICTORY,               dur: TARGET_DURATION - T_VICTORY,       steps: 16, stepSec: STEP_145, role: 'outro' },
];

// Grid B: 154.5 BPM 4/4 (Exact zero-warp Flash-locked Hybrid: Us Ephemeral x Eternal)
const BPM_154 = 154.5;
const BAR_154 = 240.0 / BPM_154;
const STEP_154 = BAR_154 / 16;
const T_INHALE_154 = T_DROP2 - 1.25 * BAR_154; // 15.4253s

const SLOTS_154 = [
  { id: 0,  t0: 0.000,                   dur: T_DROP1 - 2 * BAR_154,             steps: 14, stepSec: STEP_154, role: 'void' },
  { id: 1,  t0: T_DROP1 - 2 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'intro_pre' },
  { id: 2,  t0: T_DROP1 - 1 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'intro_build' },
  { id: 3,  t0: T_DROP1 + 0 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act1', actIdx: 0 },
  { id: 4,  t0: T_DROP1 + 1 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act1', actIdx: 1 },
  { id: 5,  t0: T_DROP1 + 2 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act1', actIdx: 2 },
  { id: 6,  t0: T_DROP1 + 3 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act1', actIdx: 3 },
  { id: 7,  t0: T_DROP1 + 4 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act1', actIdx: 4 },
  { id: 8,  t0: T_DROP1 + 5 * BAR_154,   dur: T_BASTION - (T_DROP1 + 5*BAR_154), steps: 16, stepSec: STEP_154, role: 'act1', actIdx: 5 },
  { id: 9,  t0: T_BASTION,               dur: T_INHALE_154 - T_BASTION,          steps: 16, stepSec: (T_INHALE_154 - T_BASTION) / 16, role: 'bastion_float' },
  { id: 10, t0: T_INHALE_154,            dur: T_DROP2 - T_INHALE_154,            steps: 20, stepSec: STEP_154, role: 'bastion_inhale' },
  { id: 11, t0: T_DROP2 + 0 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 0 },
  { id: 12, t0: T_DROP2 + 1 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 1 },
  { id: 13, t0: T_DROP2 + 2 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 2 },
  { id: 14, t0: T_DROP2 + 3 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 3 },
  { id: 15, t0: T_DROP2 + 4 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 4 },
  { id: 16, t0: T_DROP2 + 5 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 5 },
  { id: 17, t0: T_DROP2 + 6 * BAR_154,   dur: BAR_154,                           steps: 16, stepSec: STEP_154, role: 'act3', actIdx: 6 },
  { id: 18, t0: T_DROP2 + 7 * BAR_154,   dur: T_VICTORY - (T_DROP2 + 7*BAR_154), steps: 16, stepSec: STEP_154, role: 'act3_nodes', actIdx: 7 },
  { id: 19, t0: T_VICTORY,               dur: TARGET_DURATION - T_VICTORY,       steps: 16, stepSec: STEP_154, role: 'outro' },
];

// Grid C: 135.2 BPM 7/4 (Us Ephemeral ~135-140 BPM feel in flowing 7/4!)
const BPM_74 = 135.2;
const BEAT_74 = 60.0 / BPM_74;
const STEP_74 = BEAT_74 / 4;
const CYCLE_74 = 7 * BEAT_74;
const T_INHALE_74 = T_DROP2 - 4.5 * BEAT_74; // 15.370s

const SLOTS_74 = [
  { id: 0,  t0: 0.000,                   dur: T_DROP1 - CYCLE_74,                steps: 12, stepSec: STEP_74, role: 'void' },
  { id: 1,  t0: T_DROP1 - CYCLE_74,      dur: CYCLE_74,                          steps: 28, stepSec: STEP_74, role: 'intro_build' },
  { id: 2,  t0: T_DROP1 + 0 * CYCLE_74,  dur: CYCLE_74,                          steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 0 },
  { id: 3,  t0: T_DROP1 + 1 * CYCLE_74,  dur: CYCLE_74,                          steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 1 },
  { id: 4,  t0: T_DROP1 + 2 * CYCLE_74,  dur: T_BASTION - (T_DROP1 + 2*CYCLE_74), steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 2 },
  { id: 5,  t0: T_BASTION,               dur: T_INHALE_74 - T_BASTION,           steps: 16, stepSec: (T_INHALE_74 - T_BASTION) / 16, role: 'bastion_float' },
  { id: 6,  t0: T_INHALE_74,             dur: T_DROP2 - T_INHALE_74,             steps: 18, stepSec: STEP_74, role: 'bastion_inhale' },
  { id: 7,  t0: T_DROP2 + 0 * CYCLE_74,  dur: CYCLE_74,                          steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 0 },
  { id: 8,  t0: T_DROP2 + 1 * CYCLE_74,  dur: CYCLE_74,                          steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 1 },
  { id: 9,  t0: T_DROP2 + 2 * CYCLE_74,  dur: CYCLE_74,                          steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 2 },
  { id: 10, t0: T_DROP2 + 3 * CYCLE_74,  dur: CYCLE_74 * 0.5,                    steps: 14, stepSec: STEP_74, role: 'act3', actIdx: 3 },
  { id: 11, t0: T_DROP2 + 3.5*CYCLE_74,  dur: T_VICTORY - (T_DROP2 + 3.5*CYCLE_74), steps: 14, stepSec: STEP_74, role: 'act3_nodes', actIdx: 4 },
  { id: 12, t0: T_VICTORY,               dur: TARGET_DURATION - T_VICTORY,       steps: 16, stepSec: STEP_74, role: 'outro' },
];

function slotAtTimeIn(slots, t) {
  for (let i = slots.length - 1; i >= 0; i--) if (t >= slots[i].t0) return i;
  return 0;
}

// ---------------------------------------------------------------- "US EPHEMERAL" 90s RAVE-BREAKBEAT x DREAM-POP SYNTH ENGINE

// 1. COSMIC 90s JUNO / JP-8000 LIQUID SHIMMER PAD (HPF @ 340Hz -> crystal clean LoM -9.3dB, ZERO mud!)
// Recreates the luminous, glassy, nostalgic opening & floating chord heavens of "Us Ephemeral"
function emitEphemeralCosmicPad(dstL, dstR, chord, startSec, durSec, {
  vel = 0.80, gain = 0.62, cutoffStart = 950, cutoffPeak = 3400, attackSec = 0.24, releaseSec = 0.85,
  addFifthShimmer = true, rng,
} = {}) {
  const voicing = chord.voicing.map(m => (m < 55 ? m + 12 : m)); // Keep pad clean above G3 (196Hz)!
  const notes = [...voicing];
  if (addFifthShimmer) {
    const topHi = voicing[voicing.length - 1] + 12;
    if (topHi <= 86 && !notes.includes(topHi)) notes.push(topHi);
  }
  const N = Math.round((durSec + releaseSec) * SR);
  const stIdx = Math.round(startSec * SR);
  const maxN = dstL.length;
  const sc = (gain * vel) / Math.sqrt(notes.length);

  for (let nIdx = 0; nIdx < notes.length; nIdx++) {
    const f0 = mtof(notes[nIdx]);
    const isTop = nIdx === notes.length - 1;
    // 5-voice warm JP-8000 / Juno detuned stack (center-anchored mono-safe spread!)
    const dets = [-0.0062, -0.0028, 0.0, 0.0030, 0.0064];
    const pans = [-0.36, -0.18, 0.0, 0.18, 0.36];
    const vScale = isTop ? 0.56 : 1.0;

    for (let o = 0; o < dets.length; o++) {
      let ph = rng();
      const dt = (f0 * (1 + dets[o])) / SR;
      const [pL, pR] = panGains(pans[o]);
      const lp = new SVF(cutoffStart, 1.35); // Subtle liquid resonant sheen!
      const hp = new Biquad('highpass', 330, 0.707); // Keeps 180-330Hz spotless for acid bass + 909 kick!
      for (let i = 0; i < N; i++) {
        const k = stIdx + i;
        if (k < 0 || k >= maxN) continue;
        const t = i / SR;
        const u = clamp(t / Math.max(0.12, durSec), 0, 1);
        const atk = t < attackSec ? Math.pow(t / attackSec, 1.2) : 1.0;
        const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / releaseSec) : 1.0;
        const env = atk * rel * rel;
        if ((i & 31) === 0) {
          // Gentle organic liquid filter breathing!
          const sweep = Math.sin(Math.PI * clamp(u * 0.92 + 0.04, 0, 1));
          const fc = lerp(cutoffStart, cutoffPeak, sweep) * (1 + 0.10 * Math.sin(TAU * 0.45 * t + o));
          lp.set(clamp(fc, 480, 4800), 1.32);
        }
        ph = (ph + dt) % 1;
        const saw = (2 * ph - 1) - polyblep(ph, dt);
        const bell = Math.sin(TAU * ph) * 0.32 + Math.sin(TAU * 2 * ph) * 0.14;
        const y = hp.tick(lp.tick(saw * 0.62 + bell * 0.38)) * env * sc * vScale * 0.28;
        dstL[k] += y * pL;
        dstR[k] += y * pR;
      }
    }
  }
}

// 2. BOUNCY 16TH-NOTE RESONANT 90s ACID / SH-101 BASSLINE ("Us Ephemeral" signature -6.5dB 80-180Hz club groove!)
function emitAcidBassNote(dstL, dstR, midi, startSec, durSec, {
  vel = 0.85, accent = false, filterOpen = 1.0, gain = 0.46, rng,
} = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.045) * SR);
  const stIdx = Math.round(startSec * SR);
  const maxN = dstL.length;
  let ph1 = rng() * 0.1, ph2 = ph1 + 0.25;
  const lp = new SVF(clamp(220 * filterOpen, 110, 1500), accent ? 1.75 : 1.25);
  const punchPeak = new Biquad('peaking', 118, 0.95, 2.4); // Smooth warm club punch without eating the mids!
  const hp = new Biquad('highpass', 34, 0.707);

  for (let i = 0; i < N; i++) {
    const k = stIdx + i;
    if (k < 0 || k >= maxN) continue;
    const t = i / SR;
    const atk = Math.min(1, t / 0.005);
    const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / 0.045) : Math.exp(-t / Math.max(0.09, durSec * 1.40));
    const env = atk * rel;
    if ((i & 15) === 0) {
      const fEnv = Math.exp(-t / (accent ? 0.090 : 0.065));
      const fc = clamp((130 + (accent ? 680 : 380) * fEnv) * filterOpen, 100, 1800);
      lp.set(fc, accent ? 1.70 : 1.25);
    }
    const dt = f0 / SR;
    ph1 = (ph1 + dt) % 1;
    ph2 = (ph2 + dt * 1.0025) % 1;
    // Pure tight sub sine + warm punchy SH-101 square/saw hybrid!
    const sub = Math.sin(TAU * ph1);
    const saw = (2 * ph1 - 1) - polyblep(ph1, dt);
    const sq = (ph2 < 0.5 ? 1 : -1) + polyblep(ph2, dt) - polyblep((ph2 + 0.5) % 1, dt);
    const raw = sub * 0.68 + saw * 0.32 + sq * 0.18;
    const y = punchPeak.tick(hp.tick(Math.tanh(lp.tick(raw) * (accent ? 1.62 : 1.38)))) * env * vel * gain;
    dstL[k] += y;
    dstR[k] += y;
  }
}

// 3. WET PING-PONG RAVE-DREAM SHIMMER PULSE (Soft liquid synth bubble — zero dry MIDI pluck!)
function renderWetRavePulse(midi, durSec, vel = 0.72, {
  pan = 0, bright = 1.0, res = 2.0, rng,
} = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.22) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let ph1 = rng(), ph2 = rng();
  const lp = new SVF(clamp(1600 * bright, 500, 4200), res);
  const hp = new Biquad('highpass', 380, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // Soft 18ms liquid bloom (NO sharp plucked transient!)
    const env = Math.min(1, t / 0.018) * Math.exp(-t / Math.max(0.08, durSec * 0.72));
    if ((i & 15) === 0) {
      lp.set(clamp((560 + 2100 * Math.exp(-t / 0.11)) * bright, 360, 4600), res);
    }
    const dt1 = f0 / SR, dt2 = (f0 * 1.004) / SR;
    ph1 = (ph1 + dt1) % 1; ph2 = (ph2 + dt2) % 1;
    const s1 = (2 * ph1 - 1) - polyblep(ph1, dt1);
    const s2 = (2 * ph2 - 1) - polyblep(ph2, dt2);
    const y = hp.tick(lp.tick((s1 + s2) * 0.32 + Math.sin(TAU * ph1) * 0.28)) * env * vel * 0.62;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 4. WHISPERED SOARING DREAM-POP VOCAL WASH + RHYTHMIC ACT III EUPHORIC RAVE CHOP!
function renderEphemeralVocal(midi, durSec, vel = 0.78, {
  vowelStart = 'oo', vowelEnd = 'ah', pan = 0, attackSec = 0.34, releaseSec = 1.15,
  raveChopHz = 0, rng,
} = {}) {
  const [vL, vR] = renderLushVocalNote(midi, durSec, vel, {
    vowelStart, vowelEnd, pan: pan * 0.55, attackSec, releaseSec, rng,
  });
  const N = vL.length;
  const lpL = new SVF(3100, 0.68), lpR = new SVF(3100, 0.68);
  const hpL = new Biquad('highpass', 380, 0.707), hpR = new Biquad('highpass', 380, 0.707);
  const airBP = new SVF(3500, 1.3);
  const [pL, pR] = panGains(pan * 0.45);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = t < attackSec ? (t / attackSec) : 1.0;
    const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / releaseSec) : 1.0;
    const env = atk * rel * rel;
    const w = rng() * 2 - 1;
    pink = 0.65 * pink + 0.35 * w;
    airBP.tick(pink);
    const breath = airBP.bp * env * vel * 0.08;
    // Optional Us Ephemeral 3:08-style hypnotic rhythmic rave gate/trance-chop!
    const chop = raveChopHz > 0 ? (0.48 + 0.52 * Math.pow(0.5 + 0.5 * Math.cos(TAU * raveChopHz * t), 2.2)) : 1.0;
    vL[i] = (hpL.tick(lpL.tick(vL[i])) * 0.88 + breath * pL) * chop;
    vR[i] = (hpR.tick(lpR.tick(vR[i])) * 0.88 + breath * pR) * chop;
  }
  return [vL, vR];
}

// 5. SUBTLE VELVET SHOEGAZE GLOW (For P2 Us Ephemeral x Eternal Hybrid!)
function emitVelvetGlowChord(dstL, dstR, chord, startSec, durSec, { vel = 0.70, gain = 0.44, rng } = {}) {
  const voicing = chord.voicing.map(m => (m < 53 ? m + 12 : m));
  const N = Math.round((durSec + 0.45) * SR);
  const stIdx = Math.round(startSec * SR);
  const maxN = dstL.length;
  const sc = (gain * vel) / Math.sqrt(voicing.length);
  for (let v = 0; v < voicing.length; v++) {
    const f0 = mtof(voicing[v]);
    const dets = [-0.0042, 0.0045];
    const pans = [-0.28, 0.28];
    for (let o = 0; o < 2; o++) {
      let ph = rng();
      const dt = (f0 * (1 + dets[o])) / SR;
      const [pL, pR] = panGains(pans[o]);
      const lp = new SVF(2600, 0.72);
      const hp = new Biquad('highpass', 300, 0.707);
      for (let i = 0; i < N; i++) {
        const k = stIdx + i; if (k < 0 || k >= maxN) continue;
        const t = i / SR;
        const env = Math.min(1, t / 0.14) * (t > durSec ? Math.max(0, 1 - (t - durSec) / 0.45) : 1.0);
        ph = (ph + dt) % 1;
        const saw = (2 * ph - 1) - polyblep(ph, dt);
        const y = hp.tick(lp.tick(Math.tanh(saw * 2.3))) * env * sc * 0.34;
        dstL[k] += y * pL; dstR[k] += y * pR;
      }
    }
  }
}

// 6. PUNCHY 909 / ELECTRO-BREAKBEAT CLUB KICK (Massive 80-150Hz chest knock matching Us Ephemeral's -6.5dB Bass!)
function synth909RaveKick(vel = 0.95, { pitchSemis = 0, clubBody = 1.0, rng } = {}) {
  const N = Math.round(0.24 * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  const clickBP = new SVF(2600, 1.2);
  const hp = new Biquad('highpass', 34, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // Classic 909 dual-stage pitch drop: snappy 240Hz -> punchy 108Hz chest knock -> tight 50Hz sub tail!
    const f = (49 + 72 * Math.exp(-t / 0.036) + 145 * Math.exp(-t / 0.0085)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / (0.095 * clubBody)) * (1 - Math.exp(-t / 0.0012));
    const punch = Math.sin(ph * 1.99) * 0.24 * Math.exp(-t / 0.032);
    const click = clickBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0038) * 0.36;
    out[i] = hp.tick(Math.tanh((body + punch + click) * 1.42)) * vel * 0.88;
  }
  return out;
}

// 7. CRISP WARM 909 BREAKBEAT CLOSED/OPEN HI-HAT (Silky warm 90s tape rolloff — zero harsh digital fizz!)
function synth909RaveHat(vel = 0.62, { open = false, rng } = {}) {
  const dur = open ? 0.145 : 0.038;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  // Classic 6-oscillator metallic 909 cymbal ratios + filtered pink hiss (warmly LP'd @ 8.5kHz!)
  const freqs = [318, 472, 619, 845, 1122, 1489];
  const phs = freqs.map(() => rng());
  const hp = new Biquad('highpass', 3400, 0.707);
  const lp = new SVF(open ? 7800 : 6800, 0.85);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) {
      phs[k] = (phs[k] + freqs[k] / SR) % 1;
      m += phs[k] < 0.5 ? 1 : -1;
    }
    const noise = rng() * 2 - 1;
    const raw = (m / freqs.length) * 0.42 + noise * 0.58;
    const env = Math.min(1, t / 0.0008) * Math.exp(-t / (open ? 0.048 : 0.0115));
    out[i] = lp.tick(hp.tick(raw)) * env * vel * 0.54;
  }
  return out;
}

// 8. COSMIC RAVE REVERSE SWELL + CLEAN IMPACT
function renderCosmicReverseSwell(chord, durSec = 1.5, gain = 0.80, rng) {
  const revN = Math.round((durSec + 0.45) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  emitEphemeralCosmicPad(dryL, dryR, chord, 0.0, 0.90, { vel: 0.88, gain: 0.80, cutoffStart: 1200, cutoffPeak: 3800, attackSec: 0.08, releaseSec: 0.65, rng });
  const [vL, vR] = renderEphemeralVocal(chord.voicing[chord.voicing.length - 1] + 12, 0.65, 0.78, { vowelStart: 'oo', vowelEnd: 'ah', attackSec: 0.06, releaseSec: 0.85, rng });
  mixAddStereo(dryL, dryR, 0, vL, vR, 0.52);
  const [wetL, wetR] = renderLushShimmerHall(dryL, dryR, { decay: 0.90, dampHz: 5600, hpHz: 340, preDelayMs: 12, shimmerMix: 0.22, modDepth: 11.0 });
  const outN = Math.round(durSec * SR);
  const outL = new Float32Array(outN), outR = new Float32Array(outN);
  for (let i = 0; i < outN; i++) {
    const u = i / outN;
    const srcIdx = Math.min(revN - 1, outN - 1 - i + Math.round(0.06 * SR));
    const env = Math.pow(u, 2.3) * (u > 0.96 ? clamp((1 - u) / 0.04, 0, 1) : 1.0);
    outL[i] = wetL[srcIdx] * env * gain;
    outR[i] = wetR[srcIdx] * env * gain;
  }
  return [outL, outR];
}

function renderCleanBoom(midi = 33, durSec = 0.80, vel = 0.50, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const airBP = new SVF(2200, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.82 * Math.exp(-t / 0.030));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.22) * (1 - Math.exp(-t / 0.0018));
    const air = airBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.040) * 0.30;
    const mono = Math.tanh((sub + air) * 1.18) * vel * 0.62;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

// 9. "US EPHEMERAL" 90s ANALOG TAPE/VINYL MASTERING EQ
// Targets Us Ephemeral's exact curve: Sub -4.2 | Bass -6.5 | LoM -9.3 | Mid -7.4 | Pres -11.3 | Air -17.5 | MonoCorr +0.80!
function applyEphemeralMasterEQ(L, R) {
  const hpL = new Biquad('highpass', 30, 0.707), hpR = new Biquad('highpass', 30, 0.707);
  const lomL = new Biquad('peaking', 280, 0.85, -2.0), lomR = new Biquad('peaking', 280, 0.85, -2.0);
  const midL = new Biquad('peaking', 1050, 0.72, 2.2), midR = new Biquad('peaking', 1050, 0.72, 2.2);
  const presL = new Biquad('peaking', 2400, 0.75, 2.0), presR = new Biquad('peaking', 2400, 0.75, 2.0);
  const airL = new Biquad('highshelf', 6000, 0.70, -3.4), airR = new Biquad('highshelf', 6000, 0.70, -3.4);
  for (let i = 0; i < L.length; i++) {
    L[i] = airL.tick(presL.tick(midL.tick(lomL.tick(hpL.tick(L[i])))));
    R[i] = airR.tick(presR.tick(midR.tick(lomR.tick(hpR.tick(R[i])))));
  }
}

// ---------------------------------------------------------------- FOUR "US EPHEMERAL" VARIANTS (P1..P4)

function buildSpec(vId) {
  if (vId === 'p1') {
    // P1 — EPHEMERAL PULSE (PURE "US EPHEMERAL" 144.8 BPM 90s RAVE-BREAKBEAT x DREAM-POP!)
    // Opens with cosmic liquid Juno/DX swells -> snaps into bouncy 145 BPM syncopated 90s breakbeat + acid bass ->
    // Dark Bastion weightless cosmic hold + underwater lowpass-swept rave-break build -> 4x4+breakbeat euphoric Act III peak!
    const chart = buildHarmonicChart([
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      // Act I: Classic Us Ephemeral C-major / A-minor bittersweet euphoric sweep!
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      // Dark Bastion: Weightless Bbmaj7#11 cosmic pad -> underwater filtered rave-breakbuild on E7sus4!
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      // Act III Double-Drop: Euphoric 4x4 + Breakbeat Rave-Trance Skyward Ascent!
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 53, hi: 77, voices: 4 });

    return {
      id: 'p1',
      filename: 'candidate_p1.wav',
      title: 'P1 — Ephemeral Pulse (145 BPM 90s Rave-Break)',
      grid: '145',
      bpm: BPM_145,
      meter: '4/4',
      slots: SLOTS_145,
      tInhale: T_INHALE_145,
      seed: 16101,
      chart,
      padGain: 1.62,
      velvetGlow: false,
      vocalGain: 1.28,
      raveChopAct3: true,
      pulseGain: 0.84,
      bassGain: 0.44,
      drumGain: 0.86,
      act3FourOnFloor: true, // Classic Us Ephemeral 3:08 euphoric rave-kick lift!
      hallDecay: 0.90,
      hallDamp: 5000,
      hallHp: 360,
      hallShimmer: 0.20,
      hallWet: 0.74,
    };
  }

  if (vId === 'p2') {
    // P2 — SANCTUARY SKY ("US EPHEMERAL" x "ETERNAL" HYBRID AT 154.5 BPM!)
    // Clean Us Ephemeral bouncy acid bass (-6.5dB) & cosmic Juno pads (-9.3dB LoM) + Eternal's 154.5 BPM Liquid D&B & velvet shoegaze glow!
    // Delayed-tonic arc (Fmaj7#11 -> Em9 -> Dm9, saving first Am9 for Victory Flash!)
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 53, hi: 77, voices: 4 });

    return {
      id: 'p2',
      filename: 'candidate_p2.wav',
      title: 'P2 — Sanctuary Sky (Us Ephemeral x Eternal)',
      grid: '154',
      bpm: BPM_154,
      meter: '4/4',
      slots: SLOTS_154,
      tInhale: T_INHALE_154,
      seed: 16202,
      chart,
      padGain: 1.50,
      velvetGlow: true, // Subtle Eternal-style fuzzy shoegaze warmth behind the cosmic rave pads!
      vocalGain: 1.32,
      raveChopAct3: true,
      pulseGain: 0.86,
      bassGain: 0.42,
      drumGain: 0.86,
      act3FourOnFloor: false, // Pure Liquid D&B x 90s Rave-Breakbeat propulsion!
      hallDecay: 0.91,
      hallDamp: 5200,
      hallHp: 360,
      hallShimmer: 0.22,
      hallWet: 0.76,
    };
  }

  if (vId === 'p3') {
    // P3 — LUCID RAVE MIRAGE (NOCTURNAL ACID-BREAKBEAT x DREAM-TRANCE AT 144.8 BPM!)
    // Deeper mysterious descending Act I (Dm9 -> Am9/C -> Bbmaj7#11) with hypnotic acid-bass bounce,
    // glowing Fmaj7#11 -> E7b9 underwater Bastion filter-sweep, then ecstatic 90s rave-trance explosion!
    const chart = buildHarmonicChart([
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('A',  'min9',     { bassName: 'C', label: 'Am9/C' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('A',  'min9',     { bassName: 'C', label: 'Am9/C' }),
      makeChord('A',  'min9',     { bassName: 'C', label: 'Am9/C' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 53, hi: 77, voices: 4 });

    return {
      id: 'p3',
      filename: 'candidate_p3.wav',
      title: 'P3 — Lucid Rave Mirage (Nocturnal Acid-Break)',
      grid: '145',
      bpm: BPM_145,
      meter: '4/4',
      slots: SLOTS_145,
      tInhale: T_INHALE_145,
      seed: 16303,
      chart,
      padGain: 1.58,
      velvetGlow: false,
      vocalGain: 1.24,
      raveChopAct3: false, // Pure floating angelic vocal over darker hypnotic acid-break!
      pulseGain: 0.94,     // Richer wet ping-pong acid-shimmer counter-pulse!
      bassGain: 0.46,      // Punchy hypnotic acid bassline hook!
      drumGain: 0.88,
      act3FourOnFloor: true,
      hallDecay: 0.91,
      hallDamp: 4800,
      hallHp: 360,
      hallShimmer: 0.18,
      hallWet: 0.76,
    };
  }

  // P4 — EPHEMERAL DRIFT IN 7/4 (COSMIC 90s RAVE-BREAKBEAT x RELAXED 7/4 FLOW, 135.2 BPM!)
  // Right inside Us Ephemeral's ~135-140 BPM feel, with bouncy acid bass, clean cosmic pads & underwater Bastion build in 7/4!
  const chart = buildHarmonicChart([
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('C',  'maj9',     { label: 'Cmaj9' }),
    makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('G',  'add9',     { label: 'Gadd9' }),
    makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
    makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
  ], { lo: 53, hi: 77, voices: 4 });

  return {
    id: 'p4',
    filename: 'candidate_p4.wav',
    title: 'P4 — Ephemeral Drift in 7/4 (Cosmic Rave)',
    grid: '74',
    bpm: BPM_74,
    meter: '7/4',
    slots: SLOTS_74,
    tInhale: T_INHALE_74,
    seed: 16404,
    chart,
    padGain: 1.56,
    velvetGlow: true,
    vocalGain: 1.26,
    raveChopAct3: true,
    pulseGain: 0.88,
    bassGain: 0.44,
    drumGain: 0.86,
    act3FourOnFloor: false,
    hallDecay: 0.90,
    hallDamp: 5000,
    hallHp: 360,
    hallShimmer: 0.20,
    hallWet: 0.74,
  };
}

// ---------------------------------------------------------------- RENDER ENGINE

function renderEphemeralVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const slots = spec.slots;
  const is74 = spec.grid === '74';
  const stepSecBase = is74 ? STEP_74 : (spec.grid === '145' ? STEP_145 : STEP_154);
  const beatSec = stepSecBase * 4;
  const tWardenBeat = T_DROP2 - beatSec;

  const targetN = Math.round(TARGET_DURATION * SR);
  const N = targetN + Math.round(2.4 * SR);

  const padRawL = new Float32Array(N), padRawR = new Float32Array(N);
  const pulseRawL = new Float32Array(N), pulseRawR = new Float32Array(N);
  const voxDryL = new Float32Array(N), voxDryR = new Float32Array(N);
  const hallSendL = new Float32Array(N), hallSendR = new Float32Array(N);
  const bassL = new Float32Array(N), bassR = new Float32Array(N);
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);
  const uwDrumL = new Float32Array(N), uwDrumR = new Float32Array(N); // Underwater filtered Bastion rise break!
  const rideDryL = new Float32Array(N), rideDryR = new Float32Array(N);
  const drumAmbSendL = new Float32Array(N), drumAmbSendR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);

  const pitchedEvents = [];
  const kickTimes = [];
  const mainSnareTimes = [];

  // 1. COSMIC 90s RAVE PADS + WET PING-PONG RAVE PULSE + BOUNCY ACID BASS + DREAM-POP VOCALS!
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesHigh = chordTonesInRange(ch, 69, 84, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';
    const isIntro = sl.role === 'void' || sl.role === 'intro_pre' || sl.role === 'intro_build';

    // A) LIQUID COSMIC 90s RAVE-TRANCE PAD CHORDS (Us Ephemeral 0:00 cosmic glow!)
    if (sl.role === 'void') {
      emitEphemeralCosmicPad(padRawL, padRawR, ch, 0.12, sl.dur + 0.50, {
        vel: 0.72, gain: 0.62, cutoffStart: 620, cutoffPeak: 2400, attackSec: 0.45, releaseSec: 0.85, rng,
      });
    } else if (sl.role === 'intro_pre' || sl.role === 'intro_build') {
      emitEphemeralCosmicPad(padRawL, padRawR, ch, sl.t0, sl.dur + 0.20, {
        vel: sl.role === 'intro_build' ? 0.84 : 0.74, gain: 0.64,
        cutoffStart: 780, cutoffPeak: sl.role === 'intro_build' ? 3200 : 2200, attackSec: 0.22, releaseSec: 0.65, rng,
      });
    } else if (isAct1 || isAct3) {
      // Sustained luminous rave-trance chords floating cleanly above 340Hz!
      const isChordStart = is74 || (sl.actIdx % 2 === 0) || sl.actIdx >= 5;
      if (isChordStart) {
        const nextSame = !is74 && (sIdx + 1 < slots.length) && spec.chart[sIdx + 1].label === ch.label && slots[sIdx + 1].role === sl.role;
        const holdDur = nextSame ? (sl.dur + slots[sIdx + 1].dur) : sl.dur;
        emitEphemeralCosmicPad(padRawL, padRawR, ch, sl.t0, holdDur + 0.10, {
          vel: isAct3 ? 0.96 : 0.84, gain: isAct3 ? 0.66 : 0.58,
          cutoffStart: isAct3 ? 1300 : 950, cutoffPeak: isAct3 ? 3800 : 2800,
          attackSec: 0.14, releaseSec: 0.55, rng,
        });
        if (spec.velvetGlow) {
          emitVelvetGlowChord(padRawL, padRawR, ch, sl.t0, holdDur + 0.08, { vel: isAct3 ? 0.84 : 0.72, gain: 0.42, rng });
        }
      }
      ch.voicing.forEach(m => pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'cosmic_pad' }));
    } else if (isBastionFloat) {
      // Weightless suspended cosmic pad floating in vast space (Us Ephemeral 1:30 moment!)
      emitEphemeralCosmicPad(padRawL, padRawR, ch, sl.t0, sl.dur + 0.25, {
        vel: 0.64, gain: 0.54, cutoffStart: 900, cutoffPeak: 2200, attackSec: 0.28, releaseSec: 0.90, rng,
      });
    } else if (isBastionInhale) {
      // Swelling liquid trance chord rising out of underwater filter!
      emitEphemeralCosmicPad(padRawL, padRawR, ch, sl.t0, sl.dur + 0.15, {
        vel: 0.88, gain: 0.64, cutoffStart: 650, cutoffPeak: 3600, attackSec: 0.25, releaseSec: 0.50, rng,
      });
    } else if (isOutro) {
      emitEphemeralCosmicPad(padRawL, padRawR, ch, sl.t0, 2.5, {
        vel: 0.82, gain: 0.64, cutoffStart: 1400, cutoffPeak: 3000, attackSec: 0.12, releaseSec: 1.40, rng,
      });
    }

    // B) WET PING-PONG RAVE-DREAM SHIMMER PULSE (Soft liquid synth halo in Intro, Bastion & Act III!)
    if (isBastionFloat || isBastionInhale || sl.role === 'intro_build' || isAct3) {
      const pool = chordTonesInRange(ch, 64, 81, true);
      if (pool.length) {
        // Syncopated 90s rave-trance 3-3-2 liquid shimmer pattern (subtle & wet behind pads!)
        const stepIndices = is74 ? [0, 3, 6, 10, 14, 17, 20, 24]
          : (isBastionInhale ? [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]
          : (isBastionFloat ? [0, 3, 6, 9, 12]
          : [0, 3, 6, 10, 12, 14]));
        stepIndices.forEach((st, idx) => {
          if (st >= sl.steps) return;
          const tP = sl.t0 + st * sl.stepSec;
          if (tP >= sl.t0 + sl.dur - 0.03) return;
          const u = st / Math.max(1, sl.steps - 1);
          const m = pool[(idx * 2 + (sIdx % 3)) % pool.length];
          const v = isBastionInhale ? lerp(0.44, 0.90, u) : (isAct3 ? 0.60 : 0.56);
          const br = isBastionInhale ? lerp(0.52, 1.38, u * u) : (isAct3 ? 1.05 : 0.78);
          const [pL, pR] = renderWetRavePulse(m, sl.stepSec * 2.1, v, {
            pan: Math.sin(idx * 1.15) * 0.34, bright: br, res: isBastionInhale ? 2.6 : 1.9, rng,
          });
          const gMul = isAct3 ? 0.56 : (isBastionFloat ? 0.70 : 0.88);
          mixAddStereo(pulseRawL, pulseRawR, Math.round(tP * SR), pL, pR, spec.pulseGain * gMul);
          pitchedEvents.push({ bar: sIdx, step: Math.min(sl.steps - 1, st), m, layer: 'rave_pulse' });
        });
      }
    }

    // C) BOUNCY 16TH-NOTE RESONANT 90s ACID / SH-101 BASSLINE (Us Ephemeral's signature -6.5dB club bounce!)
    if (isAct1 || isAct3 || isBastionInhale || sl.role === 'intro_build') {
      const rootM = ch.bassMidi; // e.g. F1..E2 (MIDI 29..40)
      const octM = rootM + 12;
      const fifthM = rootM + 7;
      // Classic syncopated 90s rave-breakbeat bouncing bass groove: [step, midi, durSteps, vel, accent]
      let bPat = [];
      if (sl.role === 'intro_build') {
        bPat = is74
          ? [[12, rootM, 3, 0.50, false], [16, rootM, 3, 0.62, false], [20, octM, 2, 0.70, true], [24, rootM, 3, 0.80, true]]
          : [[4, rootM, 2, 0.44, false], [8, rootM, 2, 0.58, false], [10, octM, 2, 0.68, true], [12, rootM, 2, 0.78, false], [14, octM, 1.8, 0.86, true]];
      } else if (isBastionInhale) {
        // Us Ephemeral 1:40-style rising underwater acid bass pulse sweeping open into Flash #4!
        for (let st = 0; st < sl.steps; st += 2) {
          const u = st / Math.max(1, sl.steps - 2);
          const m = (st % 6 === 4) ? octM : rootM;
          bPat.push([st, m, 1.6, lerp(0.40, 0.96, u), st >= sl.steps - 6]);
        }
      } else if (is74) {
        bPat = [
          [0, rootM, 2.5, 0.98, true],  [3, rootM, 2.2, 0.78, false], [6, octM, 1.8, 0.84, true],
          [8, rootM, 2.0, 0.72, false], [10, rootM, 2.5, 0.94, true], [14, fifthM, 1.8, 0.78, false],
          [16, rootM, 2.5, 0.96, true], [19, octM, 1.8, 0.82, false], [22, rootM, 2.2, 0.92, true],
          [25, fifthM, 2.0, 0.80, false],
        ];
      } else {
        // Syncopated bouncy 4/4 Us Ephemeral club-acid bassline (16 steps)
        bPat = [
          [0, rootM, 2.4, 0.98, true],  [3, rootM, 2.2, 0.80, false], [6, octM, 1.8, 0.86, true],
          [8, rootM, 1.8, 0.74, false], [10, rootM, 2.5, 0.96, true], [13, octM, 1.6, 0.82, false],
          [14.5, (sl.actIdx % 2 === 1 ? fifthM : rootM), 1.4, 0.78, true],
        ];
      }

      for (const [st, m, durSt, v, acc] of bPat) {
        if (st >= sl.steps) continue;
        const tB = sl.t0 + st * sl.stepSec;
        if (tB >= sl.t0 + sl.dur - 0.02) continue;
        const u = st / Math.max(1, sl.steps - 1);
        const fOpen = isBastionInhale ? lerp(0.32, 1.35, u * u)
          : sl.role === 'intro_build' ? lerp(0.38, 1.05, u)
          : (isAct3 ? 1.24 : 0.95);
        emitAcidBassNote(bassL, bassR, m, tB, Math.min(durSt * sl.stepSec, sl.t0 + sl.dur - tB), {
          vel: v * (isAct3 ? 1.06 : 0.95), accent: acc, filterOpen: fOpen, gain: spec.bassGain, rng,
        });
      }
    } else if (isBastionFloat || isOutro) {
      // Single deep warm sub release into silence
      emitAcidBassNote(bassL, bassR, ch.bassMidi, sl.t0, 0.95, {
        vel: isOutro ? 0.56 : 0.44, accent: false, filterOpen: 0.45, gain: spec.bassGain * 0.78, rng,
      });
    }

    // D) SOARING ETHEREAL DREAM-POP VOCAL WASH + ACT III EUPHORIC RAVE CHOP!
    const isVocalBar = (sl.role === 'intro_pre' || sl.role === 'intro_build') || isBastionFloat || isBastionInhale || isOutro
      || (isAct1 && (is74 || sl.actIdx % 2 === 0))
      || (isAct3 && (is74 || sl.actIdx % 2 === 0));

    if (isVocalBar && tonesHigh.length) {
      const hiIdx = Math.min(tonesHigh.length - 1, Math.floor(tonesHigh.length * (isAct3 ? 0.72 : 0.50)));
      const loIdx = Math.max(0, hiIdx - 2);
      const vDur = isOutro ? 2.4 : (is74 ? sl.dur * 0.88 : (isBastionFloat || isBastionInhale || isIntro ? sl.dur * 0.90 : sl.dur * 1.85));
      const vVel = isAct3 || isBastionInhale ? 0.86 : (isBastionFloat ? 0.64 : 0.70);
      // In Act III, optionally pulse the upper vocal harmony at 8th-note rave tempo (Us Ephemeral 3:08 lift!)
      const chopHz = (spec.raveChopAct3 && isAct3 && (sl.actIdx >= 2)) ? (1 / (stepSecBase * 2)) : 0;
      const [v1L, v1R] = renderEphemeralVocal(tonesHigh[hiIdx], vDur, vVel, {
        vowelStart: 'oo', vowelEnd: isAct3 || isBastionInhale ? 'ah' : 'oo',
        pan: 0.14, attackSec: 0.34, releaseSec: 1.15, raveChopHz: chopHz, rng,
      });
      const [v2L, v2R] = renderEphemeralVocal(tonesHigh[loIdx], vDur, vVel * 0.72, {
        vowelStart: 'oo', vowelEnd: 'oo',
        pan: -0.14, attackSec: 0.40, releaseSec: 1.15, raveChopHz: 0, rng,
      });
      const idx = Math.round(sl.t0 * SR);
      mixAddStereo(voxDryL, voxDryR, idx, v1L, v1R, spec.vocalGain * 0.50);
      mixAddStereo(voxDryL, voxDryR, idx, v2L, v2R, spec.vocalGain * 0.34);
      mixAddStereo(hallSendL, hallSendR, idx, v1L, v1R, spec.vocalGain * 1.38);
      mixAddStereo(hallSendL, hallSendR, idx, v2L, v2R, spec.vocalGain * 0.96);
      pitchedEvents.push({ bar: sIdx, step: 0, m: tonesHigh[hiIdx], layer: 'dream_vox' });
    }
  }

  // 4 Ritual Node glowing rave-shimmer sparks (exact frames 28.367..29.417s!)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 72, 86, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [pL, pR] = renderWetRavePulse(m, 0.36, 0.84, { pan: lerp(-0.36, 0.36, idx / 3), bright: 1.32, res: 2.2, rng });
    mixAddStereo(pulseRawL, pulseRawR, Math.round(tNode * SR), pL, pR, 0.78);
    pitchedEvents.push({ bar: slots.length - 2, step: Math.min(slots[slots.length - 2].steps - 1, idx * 2), m, layer: 'ritual_spark' });
  });

  // Apply BBD Analog Chorus to Cosmic Pads + Ping-Pong Tape Echo to Wet Rave Pulse!
  const [padChL, padChR] = applyAnalogChorus(padRawL, padRawR, { rateHz: 0.44, depthMs: 3.0, baseDelayMs: 9.5, wet: 0.40 });
  const [pulseEchoL, pulseEchoR] = applyWetTapeEcho(pulseRawL, pulseRawR, Math.round(stepSecBase * 3 * SR), {
    feedback: 0.46, dampHz: 3600, hpHz: 380, wet: 0.62,
  });

  for (let i = 0; i < N; i++) {
    hallSendL[i] += padChL[i] * spec.padGain * 0.58 + pulseEchoL[i] * 0.85;
    hallSendR[i] += padChR[i] * spec.padGain * 0.58 + pulseEchoR[i] * 0.85;
  }

  // Reverse Cosmic Swells & Clean Impacts at major trailer flashes
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderCosmicReverseSwell(chord, durSec, gain, rng);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
  };
  addSwell(T_DROP1, 1.60, spec.chart[is74 ? 2 : 3], 0.84);
  addSwell(tWardenBeat, 1.45, spec.chart[is74 ? 6 : 10], 0.86);
  addSwell(T_VICTORY, 1.00, spec.chart[spec.chart.length - 1], 0.70);

  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderCleanBoom(midi, 0.80, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.60);
  };
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.58);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.46);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.68);
  addImpact(T_VICTORY, 33, 0.60);

  // Huge Liquid Shimmer Hall!
  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: spec.hallHp,
    preDelayMs: 26, shimmerMix: spec.hallShimmer, modDepth: 11.0,
  });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    musicL[i] = padChL[i] * spec.padGain * 0.88 + pulseEchoL[i] * 0.78 + voxDryL[i] * 0.82 + hallL[i] * spec.hallWet;
    musicR[i] = padChR[i] * spec.padGain * 0.88 + pulseEchoR[i] * 0.78 + voxDryR[i] * 0.82 + hallR[i] * spec.hallWet;
  }

  // 2. PUNCHY 90s RAVE-BREAKBEAT CLUB KIT + UNDERWATER BASTION FILTER-SWEEP BUILD!
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const exactT = st => sl.t0 + st * stepSecBase;
    const ghostT = st => exactT(st) + (st % 2 === 1 ? stepSecBase * (is74 ? 0.08 : 0.04) : 0);

    const emitFill = (dstL, dstR, startSt, count, stepInc, pStart, pInc, vStart, vEnd) => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 1;
        const tHit = exactT(startSt + k * stepInc);
        if (tHit >= sl.t0 + sl.dur - 0.008) break;
        const [sL, sR] = synthModalSnare(lerp(vStart, vEnd, u), {
          style: 'jungle_chop', pitchSemis: pStart + k * pInc,
          pan: (k % 2 === 0 ? -1 : 1) * (0.06 + 0.16 * u), rng,
        });
        mixAddStereo(dstL, dstR, Math.round(tHit * SR), sL, sR, 0.90);
        mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tHit * SR), sL, sR, 0.24);
      }
    };

    if (sl.role === 'intro_build') {
      // Filtered 90s rave breakbeat teasing in right before Flash #1!
      const startSt = is74 ? 20.0 : 10.0;
      emitFill(drumDryL, drumDryR, startSt, is74 ? 7 : 8, is74 ? 0.9 : 0.65, -1.0, 0.60, 0.36, 0.96);
      continue;
    }

    if (sl.role === 'bastion_inhale') {
      // SIGNATURE "US EPHEMERAL" 1:40 UNDERWATER LOWPASS-SWEPT BREAKBEAT RISE INTO FLASH #4!!
      for (let st = 0; st < sl.steps; st++) {
        const tH = exactT(st);
        if (tH >= sl.t0 + sl.dur - 0.01) break;
        const u = st / Math.max(1, sl.steps - 1);
        if (st % 8 === 0 || st % 8 === 6) {
          mixAdd(uwDrumL, uwDrumR, Math.round(tH * SR), synth909RaveKick(lerp(0.55, 0.98, u), { clubBody: 0.85, rng }), null, 0.92, 0);
        }
        if (st % 8 === 4 || (u > 0.62 && st % 2 === 0) || (u > 0.82)) {
          const [sL, sR] = synthModalSnare(lerp(0.45, 0.98, u * u), {
            style: 'jungle_chop', pitchSemis: lerp(-1.5, 4.0, u), pan: (st % 2 === 0 ? -0.10 : 0.10), rng,
          });
          mixAddStereo(uwDrumL, uwDrumR, Math.round(tH * SR), sL, sR, 0.88);
        }
        const h = synth909RaveHat(lerp(0.32, 0.72, u), { open: st % 4 === 2, rng });
        mixAdd(uwDrumL, uwDrumR, Math.round(tH * SR), h, null, 0.60, 0.10);
      }
      continue;
    }

    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') continue;

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isNodesBar = sl.role === 'act3_nodes';
    const isEndAct1 = is74 ? (sIdx === 4) : (sIdx === 8);
    const pIdx = sl.actIdx ?? 0;
    const chopVar = (pIdx + (isClimax ? 2 : 0)) % 4;
    const isTurnaround = !is74 && (pIdx % 2 === 1) && !isEndAct1 && !isNodesBar;

    let muteFrom = sl.steps;
    if (isNodesBar) muteFrom = is74 ? 9.5 : Math.min(sl.steps, sl.steps === 8 ? 4.0 : 10.0);
    else if (isEndAct1) muteFrom = is74 ? 24.0 : Math.min(sl.steps, sl.steps <= 10 ? 5.0 : 12.2);
    else if (isTurnaround && isClimax) muteFrom = 12.5;

    let kPat = [], sPat = [], gPat = [];
    if (is74) {
      // Driving 7/4 90s Rave-Breakbeat (exact Us Ephemeral groove feel in 7/4!)
      kPat = [[0, 1.04, 0], [6, 0.80, 0], [10, 0.96, 0], [16, 1.02, 0], [22, 0.88, 0.3]];
      sPat = [[4, 1.02, 0.5], [12, 1.00, 0.5], [20, 1.04, 0.5], [26, 0.82, 1.8]];
      gPat = [[7, 0.38, 1.5], [9, 0.36, 1.0], [15, 0.42, 2.0], [23, 0.40, 2.0], [25, 0.44, 2.4]];
    } else if (spec.act3FourOnFloor && isClimax && pIdx >= 2 && !isNodesBar) {
      // SIGNATURE "US EPHEMERAL" 3:08 EUPHORIC 4-ON-THE-FLOOR + BREAKBEAT RAVE CLIMAX!!
      kPat = [[0, 1.06, 0], [4, 0.94, 0], [8, 1.02, 0], [10, 0.72, 0], [12, 0.96, 0]];
      sPat = [[4, 1.04, 0.5], [12, 1.04, 0.5]];
      gPat = [[6, 0.36, 1.2], [7, 0.46, 1.8], [9, 0.38, 1.0], [14, 0.40, 2.0], [15, 0.46, 2.4]];
    } else {
      // Classic 90s Orbital / Underworld / Vitesse X Syncopated Electro-Breakbeat!
      kPat = chopVar === 0 ? [[0, 1.06, 0], [6, 0.80, 0], [10, 1.00, 0]]
           : chopVar === 1 ? [[0, 1.06, 0], [3, 0.74, 0], [10, 0.98, 0], [14, 0.76, 0.5]]
           : chopVar === 2 ? [[0, 1.06, 0], [6, 0.82, 0], [10, 1.00, 0], [13.5, 0.70, 0]]
           :                 [[0, 1.06, 0], [6, 0.78, 0], [10, 1.00, 0]];
      sPat = chopVar === 1 ? [[4, 1.04, 0.5], [12, 1.02, 0.5], [15, 0.78, 2.0]]
           :                 [[4, 1.04, 0.5], [12, 1.04, 0.5]];
      gPat = [[6, 0.34, 1.2], [7, 0.44, 1.8], [9, 0.38, 1.0], [13.5, 0.36, 2.0], [15, 0.44, 2.4]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synth909RaveKick(v * (isClimax ? 1.05 : 0.96), { pitchSemis: p, clubBody: isClimax ? 1.05 : 0.95, rng }), null, 1.02, 0);
    }
    for (const [st, v, p] of sPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      mainSnareTimes.push(tS);
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.06 : 0.96), { style: 'jungle_chop', pitchSemis: p, rng });
      const idx = Math.round(tS * SR);
      mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.94);
      mixAddStereo(drumAmbSendL, drumAmbSendR, idx, sL, sR, 0.26);
      if (isClimax && (st === 4 || st === 12 || st === 20)) {
        const [cL, cR] = synthMultiTapClap(v * 0.52, { tight: true, snapMix: 0.48, rng });
        mixAddStereo(drumDryL, drumDryR, idx, cL, cR, 0.44);
      }
    }
    for (const [st, v, p] of gPat) {
      if (st >= muteFrom) continue;
      const tG = ghostT(st);
      if (tG >= sl.t0 + sl.dur) continue;
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.06 : 0.92), { style: 'ghost', pitchSemis: p, pan: (st % 2 === 0 ? -0.14 : 0.14), rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tG * SR), sL, sR, 0.78);
    }

    // Crisp rolling 909 hats + offbeat open-hat rave lift + snare-choked rides!
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tH = ghostT(st);
      if (tH >= sl.t0 + sl.dur) break;
      const isOff8 = (st % 4 === 2), isOn8 = (st % 4 === 0);
      if (isOff8) {
        const hO = synth909RaveHat(isClimax ? 0.80 : 0.64, { open: true, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tH * SR), hO, null, 0.66, 0.14);
      } else {
        const hC = synth909RaveHat(st % 2 === 1 ? 0.46 : 0.34, { open: false, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tH * SR), hC, null, 0.56, -0.12);
      }
      if ((isClimax || pIdx >= 1) && (isOff8 || isOn8)) {
        const [rdL, rdR] = synthSilkyRide((isOff8 ? 0.72 : 0.38) * (isClimax ? 1.06 : 0.80), { bell: isClimax && st === 0, pan: -0.16, rng });
        mixAddStereo(rideDryL, rideDryR, Math.round(exactT(st) * SR), rdL, rdR, 0.62);
      }
    }

    if (isTurnaround && isClimax) {
      const down = (pIdx === 5);
      emitFill(drumDryL, drumDryR, 12.5, 6, 0.5, down ? 4.0 : 0.5, down ? -0.8 : 0.8, 0.74, 0.98);
    }
    if (isEndAct1) {
      const tEnd = exactT(muteFrom);
      const [aL, aR] = synthReverseAirSuck(0.60, { durSec: 0.15, fc: 5600, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round((tEnd - 0.154) * SR), aL, aR, 0.78);
      const [sL, sR] = synthModalSnare(0.94, { style: 'jungle_chop', pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEnd * SR), sL, sR, 0.92);
      mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tEnd * SR), sL, sR, 0.54);
    }
    if (isNodesBar) {
      emitFill(drumDryL, drumDryR, muteFrom, 8, (sl.steps - muteFrom) / 8.5, 0.5, 0.65, 0.76, 1.06);
    }
  }

  // Sweep the Underwater Bastion Breakbeat from 340Hz -> 6200Hz right into Flash #4!
  const uwLpL = new SVF(360, 1.6), uwLpR = new SVF(360, 1.6);
  const inhStartIdx = Math.round(spec.tInhale * SR), inhEndIdx = Math.round(T_DROP2 * SR);
  for (let i = Math.max(0, inhStartIdx - 100); i < Math.min(N, inhEndIdx + Math.round(0.2 * SR)); i++) {
    const u = clamp((i - inhStartIdx) / Math.max(1, inhEndIdx - inhStartIdx), 0, 1);
    if ((i & 31) === 0) {
      const fc = clamp(320 * Math.pow(20, u * u), 320, 6600);
      uwLpL.set(fc, 1.55); uwLpR.set(fc, 1.55);
    }
    const g = lerp(0.45, 1.05, u);
    drumDryL[i] += uwLpL.tick(uwDrumL[i]) * g;
    drumDryR[i] += uwLpR.tick(uwDrumR[i]) * g;
  }

  // Snare-choked silky rides!
  const rideChoke = new Float32Array(N).fill(1.0);
  for (const tS of mainSnareTimes) {
    const sIdx = Math.round(tS * SR), chokeN = Math.round(0.055 * SR);
    for (let i = 0; i < chokeN; i++) {
      const idx = sIdx + i; if (idx >= N) break;
      rideChoke[idx] = Math.min(rideChoke[idx], 1.0 - 0.58 * Math.exp(-i / (0.022 * SR)));
    }
  }
  for (let i = 0; i < N; i++) {
    drumDryL[i] += rideDryL[i] * rideChoke[i];
    drumDryR[i] += rideDryR[i] * rideChoke[i];
  }

  const [drumAmbL, drumAmbR] = renderLushShimmerHall(drumAmbSendL, drumAmbSendR, {
    decay: 0.52, dampHz: 6200, hpHz: 520, preDelayMs: 8, shimmerMix: 0.0, modDepth: 4.0,
  });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = (drumDryL[i] * 0.90 + Math.tanh(drumDryL[i] * 1.52) * 0.18 + drumAmbL[i] * 0.28) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.90 + Math.tanh(drumDryR[i] * 1.52) * 0.18 + drumAmbR[i] * 0.28) * spec.drumGain;
  }

  // 3. CLUB KICK + SNARE SIDECHAIN PUMP (Makes the cosmic rave pads & acid bass breathe together like Bicep / Vitesse X!)
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckBass = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.145 * SR), relB = Math.round(0.085 * SR), atk = Math.round(0.0022 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.052 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.44 * envM);
      if (i < relB) duckBass[idx] = Math.min(duckBass[idx], 1.0 - 0.66 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.026 * SR))));
    }
  }
  for (const ts of mainSnareTimes) {
    const sIdx = Math.round(ts * SR), rel = Math.round(0.065 * SR), atk = Math.round(0.002 * SR);
    for (let i = 0; i < rel; i++) {
      const idx = sIdx + i; if (idx >= N) break;
      const env = i < atk ? i / atk : Math.exp(-(i - atk) / (0.022 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.22 * env);
    }
  }

  // Master Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    // Mono-safe stereo width matching Us Ephemeral's +0.80 stereo correlation!
    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.02
      : (t >= T_DROP2 && t < T_VICTORY) ? 0.98
      : (t >= T_VICTORY) ? 1.04
      : 0.96;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.98, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.66
      : t < T_DROP2 ? lerp(0.68, 1.08, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.18
      : 0.96;

    const dm = duckMusic[i], db = duckBass[i];
    const sL = (musicL[i] + fxL[i]) * dm + bassL[i] * db + drumL[i];
    const sR = (musicR[i] + fxR[i]) * dm + bassR[i] * db + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    mixL[i] = (mid + side) * macroGain * outroGain;
    mixR[i] = (mid - side) * macroGain * outroGain;
  }

  // Warm 90s Tape Master EQ + Transparent O(N) Lookahead Limiter
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));

  applyEphemeralMasterEQ(trimL, trimR);

  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -10.2 / 20) / clRms, 0.30, 4.5) : 1.0;
  for (let i = 0; i < trimL.length; i++) { trimL[i] *= drive; trimR[i] *= drive; }

  applyCleanLookaheadLimiter(trimL, trimR, { ceilingDb: -0.8, lookaheadMs: 6.0, releaseMs: 55.0 });

  const fIn = Math.round(0.015 * SR), fOut = Math.round(0.025 * SR);
  for (let i = 0; i < fIn && i < trimL.length; i++) { const g = i / fIn; trimL[i] *= g; trimR[i] *= g; }
  for (let i = 0; i < fOut && i < trimL.length; i++) { const g = i / fOut; trimL[trimL.length - 1 - i] *= g; trimR[trimR.length - 1 - i] *= g; }

  const rmsDb = (t0, t1) => {
    const i0 = Math.round(t0 * SR), i1 = Math.min(trimL.length, Math.round(t1 * SR));
    let s = 0; for (let i = i0; i < i1; i++) s += trimL[i] * trimL[i] + trimR[i] * trimR[i];
    return 20 * Math.log10(Math.sqrt(s / (2 * Math.max(1, i1 - i0))) + 1e-12);
  };

  const audit = auditComposition({ chart: spec.chart, chordBars: 1, bars: slots.length, pitchedEvents });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  writeWav16(outPath, trimL, trimR, SR);

  const swing = rmsDb(T_DROP2, T_VICTORY) - rmsDb(T_BASTION, spec.tInhale);
  console.log(`\n[${spec.title}]`);
  console.log(`  Output: ${outPath} (${(trimL.length / SR).toFixed(2)}s @ ${spec.bpm} BPM [${spec.meter}])`);
  console.log(`  Dynamics (RMS dBFS): Intro=${rmsDb(0, T_DROP1).toFixed(1)} | ActI=${rmsDb(T_DROP1, T_BASTION).toFixed(1)} | Bastion=${rmsDb(T_BASTION, spec.tInhale).toFixed(1)} | ActIII=${rmsDb(T_DROP2, T_VICTORY).toFixed(1)} (Swing: ${swing.toFixed(1)} dB)`);
  console.log(`  Harmony Audit: passed=${audit.passed} | checked=${audit.totalChecked} | avoidHits=${audit.avoidHits} | lowM2=${audit.lowM2Clashes} | avgVoiceStep=${audit.avgVoiceStepSemis}st`);
  if (!audit.passed) {
    console.log(`  CLASHES: ${audit.clashDetails.join('; ')}`);
    throw new Error(`Harmony audit FAILED for ${spec.title}!`);
  }
}

function writeWav16(filePath, L, R, sr) {
  const numFrames = L.length, dataBytes = numFrames * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataBytes, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < numFrames; i++) {
    buf.writeInt16LE(Math.round(clamp(L[i], -1, 1) * 32767), off);
    buf.writeInt16LE(Math.round(clamp(R[i], -1, 1) * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(filePath, buf);
}

function main() {
  const args = process.argv.slice(2);
  let vArg = 'all', outDir = DEFAULT_OUT_DIR;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--variant' && args[i + 1]) vArg = args[++i].toLowerCase();
    else if (args[i] === '--outdir' && args[i + 1]) outDir = args[++i];
  }
  const ids = vArg === 'all' ? ['p1', 'p2', 'p3', 'p4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderEphemeralVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
