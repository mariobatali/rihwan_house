#!/usr/bin/env node
// Magic Reborn — Direct Texture-Driven Variants of 3-FB, M2, M3 & D4/D1/D3 (Candidates J1..J4)
// Synthesizes EVERYTHING that made our best rounds magic + every new DSP & clarity breakthrough:
//   - LESS melody-heavy, MORE hypnotic 36s trailer momentum, lush chord lift & rolling breakbeats!
//   - Restores `3-FB`'s exact 4-bar rotating sliced Amen/Think vocabulary, snare-choked silky rides,
//     monophonic drill-n-bass snare flurries, underwater intro break rise, and Act III Heaven Wash —
//     upgraded with Bessel-ratio modal drum shells, damped organic kicks & wrist-motion shakers!
//   - Uses our studio-grade wet toolkit (`lush_dsp.mjs`): 8-ch Modulated FDN Shimmer Hall,
//     Physical-Modeling Waveguide Plucks/Harps, Sympathetic Tape Piano, Granular Mist, Liquid Juno Pad,
//     and Wet Tape Flutter Echo!
//   - Phone-speaker-proof clarity: Abbey Road HPF (450Hz+) on reverb/echo/grains, 48ms pre-delay,
//     dynamic wet auto-ducking behind dry hits, balanced sub-bass, and transparent O(N) Lookahead Limiter!
//
// Four Faithful Upgraded Variants:
//   J1: Breakcore Heaven 2.0 (3-FB Reborn)       (154.5 BPM 4/4 — Underwater rise, Am9->Cmaj9->Fmaj9->Gadd9, rolling Amen/Think, beatless Bastion)
//   J2: Crystalline Cascade 2.0 (M2 x 3-FB)      (154.5 BPM 4/4 — Flash-synced waveguide glass waterfalls, delayed-tonic euphoria, first Am9 on Victory)
//   J3: Hypnotic 3-vs-4 Spiral 2.0 (M3 x Waxcap) (154.5 BPM 4/4 — Non-melodic orbiting 3-vs-4 pluck/marimba web, liquid chirps, Think/UKG breaks)
//   J4: Harp, Glass & 7/4 Flow 2.0 (D4 x D1 x D3)(135.2 BPM 7/4 — Effortless 5-vs-7 waveguide harp+marimba web, D1 Bastion lull, rolling 7/4 break)
//
// Usage:
//   node tools/music/compose_magic_reborn.mjs --variant all

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeChord,
  buildHarmonicChart,
  chordTonesInRange,
  tunedDrumMidis,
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
  mixAdd,
  mixAddStereo,
  applyWetTapeEcho,
  renderLushShimmerHall,
  renderGranularCloud,
  renderWaveguidePluck,
  emitWaveguideHarpWaterfall,
  renderTapeGrandPiano,
  renderLiquidJunoPad,
  renderLushVocalNote,
  renderLushCelloNote,
  renderLushReverseSwell,
} from './lush_dsp.mjs';
import {
  synthOrganicKick,
  synthModalSnare,
  synthMultiTapClap,
  synthFoleyWood,
  synthOrganicShaker,
  synthReverseAirSuck,
  synthOrganicTabla,
  synthSilkyRide,
  applyCrystalMasterEQ,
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

// Grid A: 135.2 BPM in flowing 7/4 (4+3, 28 steps = 3.1065s)
const BPM_74 = 135.2;
const BEAT_74 = 60.0 / BPM_74;
const STEP_74 = BEAT_74 / 4;
const CYCLE_74 = 7 * BEAT_74;
const T_INHALE_74 = T_DROP2 - 4 * BEAT_74; // 15.5919s

const SLOTS_74 = [
  { id: 0,  t0: 0.000,                  dur: T_DROP1 - CYCLE_74,               steps: 12, stepSec: STEP_74, role: 'void' },
  { id: 1,  t0: T_DROP1 - CYCLE_74,     dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'intro_build' },
  { id: 2,  t0: T_DROP1 + 0 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 0 },
  { id: 3,  t0: T_DROP1 + 1 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 1 },
  { id: 4,  t0: T_DROP1 + 2 * CYCLE_74, dur: T_BASTION - (T_DROP1 + 2*CYCLE_74), steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 2 },
  { id: 5,  t0: T_BASTION,              dur: T_INHALE_74 - T_BASTION,          steps: 16, stepSec: (T_INHALE_74 - T_BASTION)/16, role: 'bastion_float' },
  { id: 6,  t0: T_INHALE_74,            dur: 4 * BEAT_74,                      steps: 16, stepSec: STEP_74, role: 'bastion_inhale' },
  { id: 7,  t0: T_DROP2 + 0 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 0 },
  { id: 8,  t0: T_DROP2 + 1 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 1 },
  { id: 9,  t0: T_DROP2 + 2 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 2 },
  { id: 10, t0: T_DROP2 + 3 * CYCLE_74, dur: CYCLE_74 * 0.5,                   steps: 14, stepSec: STEP_74, role: 'act3', actIdx: 3 },
  { id: 11, t0: T_DROP2 + 3.5*CYCLE_74, dur: T_VICTORY - (T_DROP2 + 3.5*CYCLE_74), steps: 14, stepSec: STEP_74, role: 'act3_nodes', actIdx: 4 },
  { id: 12, t0: T_VICTORY,              dur: TARGET_DURATION - T_VICTORY,      steps: 16, stepSec: STEP_74, role: 'outro' },
];

// Grid B: 154.5 BPM in elastic 4/4 (16 steps = 1.5534s, 2 bars = 3.1068s)
const BPM_44 = 154.5;
const BAR_44 = 240.0 / BPM_44;
const STEP_44 = BAR_44 / 16;
const T_INHALE_44 = T_DROP2 - BAR_44; // 15.8136s

const SLOTS_44 = [
  { id: 0,  t0: 0.000,               dur: T_DROP1 - 2 * BAR_44,              steps: 14, stepSec: STEP_44, role: 'void' },
  { id: 1,  t0: T_DROP1 - 2*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'intro_pre' },
  { id: 2,  t0: T_DROP1 - BAR_44,    dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'intro_build' },
  { id: 3,  t0: T_DROP1 + 0*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act1', actIdx: 0 },
  { id: 4,  t0: T_DROP1 + 1*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act1', actIdx: 1 },
  { id: 5,  t0: T_DROP1 + 2*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act1', actIdx: 2 },
  { id: 6,  t0: T_DROP1 + 3*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act1', actIdx: 3 },
  { id: 7,  t0: T_DROP1 + 4*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act1', actIdx: 4 },
  { id: 8,  t0: T_DROP1 + 5*BAR_44,  dur: T_BASTION - (T_DROP1 + 5*BAR_44),  steps: 16, stepSec: STEP_44, role: 'act1', actIdx: 5 },
  { id: 9,  t0: T_BASTION,           dur: T_INHALE_44 - T_BASTION,           steps: 16, stepSec: (T_INHALE_44 - T_BASTION)/16, role: 'bastion_float' },
  { id: 10, t0: T_INHALE_44,         dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'bastion_inhale' },
  { id: 11, t0: T_DROP2 + 0*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 0 },
  { id: 12, t0: T_DROP2 + 1*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 1 },
  { id: 13, t0: T_DROP2 + 2*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 2 },
  { id: 14, t0: T_DROP2 + 3*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 3 },
  { id: 15, t0: T_DROP2 + 4*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 4 },
  { id: 16, t0: T_DROP2 + 5*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 5 },
  { id: 17, t0: T_DROP2 + 6*BAR_44,  dur: BAR_44,                            steps: 16, stepSec: STEP_44, role: 'act3', actIdx: 6 },
  { id: 18, t0: T_DROP2 + 7*BAR_44,  dur: T_VICTORY - (T_DROP2 + 7*BAR_44),  steps: 16, stepSec: STEP_44, role: 'act3_nodes', actIdx: 7 },
  { id: 19, t0: T_VICTORY,           dur: TARGET_DURATION - T_VICTORY,       steps: 16, stepSec: STEP_44, role: 'outro' },
];

function slotAtTimeIn(slots, t) {
  for (let i = slots.length - 1; i >= 0; i--) if (t >= slots[i].t0) return i;
  return 0;
}

// ---------------------------------------------------------------- SIGNATURE MAGIC TEXTURE INSTRUMENTS

// 1. D4 / Waxcap Wooden-Glass Marimba (crisp wooden bar + crystalline glass overtone, zero mud!)
function renderGlassMarimba(midi, vel = 0.80, { pan = 0, glassAmt = 0.52, decaySec = 0.34, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.6 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = 0, p2 = 0, p3 = 0;
  const malBP = new SVF(clamp(f0 * 4.8, 2000, 7400), 1.9);
  const hp = new Biquad('highpass', 220, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0010);
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.43, f0 * 3.98)) / SR;
    p3 += (TAU * Math.min(SR * 0.43, f0 * 2.00)) / SR;
    const bar = Math.sin(p1) * Math.exp(-t / decaySec)
      + (0.28 + 0.24 * glassAmt) * Math.sin(p2) * Math.exp(-t / (decaySec * 0.24))
      + 0.16 * Math.sin(p3) * Math.exp(-t / (decaySec * 0.50));
    const mal = t < 0.007 ? malBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0014) * 0.42 : 0;
    const y = hp.tick(Math.tanh((bar * 0.64 + mal) * 1.15)) * atk * vel * 0.64;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 2. Waxcap Liquid FM Water-Chirp (iridescent tactile sparkle!)
function synthLiquidChirp(midi, vel = 0.72, { bendSemis = 7, durSec = 0.088, pan = 0 } = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const fEnd = mtof(midi), fStart = mtof(midi - bendSemis);
  let phC = 0, phM = 0;
  const resBP = new SVF(clamp(fEnd * 2.0, 1000, 7200), 3.0);
  for (let i = 0; i < N; i++) {
    const t = i / SR, u = i / N;
    const env = Math.min(1, t / 0.0018) * Math.exp(-t / (durSec * 0.34)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    const f = clamp(fEnd + (fStart - fEnd) * Math.exp(-t / (durSec * 0.17)), 260, SR * 0.42);
    phM += (TAU * f * 2.0) / SR;
    phC += (TAU * f) / SR;
    const sig = Math.sin(phC + 1.9 * Math.exp(-t / 0.015) * Math.sin(phM));
    resBP.tick(sig);
    const y = Math.tanh((sig * 0.48 + resBP.bp * 0.72) * 1.18) * env * vel * 0.56;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 3. Warm Sparkling Rhodes Pad-Chord Voice (for M2/3-FB dreamy chord holds!)
function renderDreamRhodes(midi, durSec, vel = 0.76, { pan = 0, bellAmt = 0.54, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.90) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = rng() * TAU, p2 = rng() * TAU, pBell = rng() * TAU;
  const tremPh = rng() * TAU;
  const hp = new Biquad('highpass', 250, 0.707);
  const relStart = Math.round(durSec * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0035);
    const rel = i > relStart ? Math.exp(-(i - relStart) / (0.32 * SR)) : 1.0;
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.44, f0 * 2.0)) / SR;
    pBell += (TAU * Math.min(SR * 0.44, f0 * 7.01)) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 1.45) + 0.25 * Math.sin(p2) * Math.exp(-t / 0.60);
    const tine = Math.sin(pBell) * Math.exp(-t / 0.070) * bellAmt * vel;
    const trem = 0.86 + 0.14 * Math.sin(TAU * 4.2 * t + tremPh);
    const y = hp.tick(Math.tanh((body + tine) * 1.14)) * atk * rel * vel * 0.52;
    outL[i] = y * pL * (0.9 + 0.1 * trem);
    outR[i] = y * pR * (1.1 - 0.1 * trem);
  }
  return [outL, outR];
}

// 4. Tight Sliced Think-Break Tambourine Shuffle (3-FB signature rolling glue!)
function synthThinkShuffle(vel = 0.65, { accent = false, rng } = {}) {
  const N = Math.round((accent ? 0.054 : 0.034) * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(3900, 1.7), bp2 = new SVF(7800, 1.4), hp = new SVF(2200, 0.707);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    pink = 0.48 * pink + 0.52 * w;
    bp1.tick(pink); bp2.tick(0.40 * pink + 0.60 * w);
    hp.tick(bp1.bp * 0.60 + bp2.bp * 0.96);
    const env = Math.min(1, t / 0.0008) * Math.exp(-t / (accent ? 0.017 : 0.0095));
    out[i] = Math.tanh(hp.hp * 1.32) * env * vel * 0.54;
  }
  return out;
}

// 5. Rolling Gliding 808 Sub + Subtle Warm Reese Lift (clean & disciplined, NEVER bloats mids!)
function renderMagicBass(N, timeChordFn, bassStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(126, 0.72);
  const hp = new Biquad('highpass', 30, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = bassStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    const raw = Math.sin(TAU * ph) + (0.20 + 0.16 * st.drive) * Math.sin(TAU * 2 * ph) + 0.06 * st.drive * Math.sin(TAU * 3 * ph);
    if ((i & 31) === 0) lp.set(118 + 80 * st.drive, 0.72);
    const y = hp.tick(lp.tick(Math.tanh(raw * (1.14 + 0.50 * st.drive)))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

function renderCleanImpact(midi = 33, durSec = 0.85, vel = 0.60, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const airBP = new SVF(2400, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.80 * Math.exp(-t / 0.030));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.24) * (1 - Math.exp(-t / 0.0018));
    const air = airBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.044) * 0.34;
    const mono = Math.tanh((sub + air) * 1.18) * vel * 0.66;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

function highpassStereoInPlace(L, R, fcHz) {
  const hpL = new Biquad('highpass', fcHz, 0.707);
  const hpR = new Biquad('highpass', fcHz, 0.707);
  for (let i = 0; i < L.length; i++) { L[i] = hpL.tick(L[i]); R[i] = hpR.tick(R[i]); }
}

function computeDryDuckEnvelope(refL, refR, {
  attackMs = 4.5, releaseMs = 115, threshold = 0.065, maxDuck = 0.58,
} = {}) {
  const N = refL.length;
  const duck = new Float32Array(N);
  const atk = Math.exp(-1 / ((attackMs / 1000) * SR));
  const rel = Math.exp(-1 / ((releaseMs / 1000) * SR));
  let env = 0;
  for (let i = 0; i < N; i++) {
    const x = Math.max(Math.abs(refL[i]), Math.abs(refR[i]));
    env = x > env ? x + (env - x) * atk : x + (env - x) * rel;
    const over = clamp((env - threshold) / (threshold * 3.0), 0, 1);
    duck[i] = 1.0 - maxDuck * over;
  }
  return duck;
}

// ---------------------------------------------------------------- FOUR MAGIC-DNA VARIANTS (J1..J4)

function buildSpec(vId) {
  if (vId === 'j1') {
    // J1 — BREAKCORE HEAVEN 2.0 (3-FB REBORN, 154.5 BPM 4/4)
    // Direct descendant of Candidate 3 Fallback:
    //   - Underwater LP-filtered breakbeat rise through the blackout -> euphoric Flash #1 drop!
    //   - Classic 3-FB skyward chords (Am9 -> Cmaj9 -> Fmaj9 -> Gadd9 | beatless Bbmaj7#11 -> E7sus4 | Am9 -> Cmaj9 -> Abmaj7 -> Fm(maj7) -> E7sus4 -> Am9)
    //   - Hypnotic crystalline waveguide pluck ostinato + lush upper-register Juno/Choir Heaven Cloud (NO solo lead!)
    //   - Exact 4-bar rotating Amen/Think breaks + snare-choked rides + monophonic drill flurries + Act III Heaven Wash!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      // Act I (3-FB exact euphoria!)
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      // Beatless Dark Bastion (D1 elegance!)
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      // Act III Double-Drop (3-FB/3C peak!)
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 76, voices: 4 });

    return {
      id: 'j1',
      filename: 'candidate_j1.wav',
      title: 'J1 — Breakcore Heaven 2.0 (3-FB Reborn)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 10101,
      style: 'fb3_reborn',
      breakStyle: 'amen_think_44',
      underwaterIntro: true,
      heavenWash: true,
      chart,
      subWeight: 0.44,
      drumGain: 0.96,
      padBaseGain: 0.42,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.36,
      tapeEchoWet: 0.36,
      hallDecay: 0.87,
      hallDamp: 8400,
      hallHp: 460,
      hallShimmer: 0.30,
      hallWet: 0.56,
      grainCount: 125,
      grainGain: 0.34,
    };
  }

  if (vId === 'j2') {
    // J2 — CRYSTALLINE CASCADE 2.0 (M2 x 3-FB, 154.5 BPM 4/4)
    // Direct descendant of User Favorite M2:
    //   - Sparkling waveguide glass-harp cascades splashing right on every Invert Flash cut into glowing Rhodes/Piano holds!
    //   - Delayed-tonic euphoria (Fmaj7#11 -> Em9 -> Dm9 | beatless Bbmaj7#11 -> E7sus4 | Fmaj7#11 -> Gadd9 -> Abmaj7 -> Fm(maj7) -> E7sus4 -> FIRST Am9!)
    //   - Rolling Amen/Think jungle breaks + snare-choked rides + clean drill flurries + shimmering heaven cloud!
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
    ], { lo: 50, hi: 76, voices: 4 });

    return {
      id: 'j2',
      filename: 'candidate_j2.wav',
      title: 'J2 — Crystalline Cascade 2.0 (M2 x 3-FB)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 10202,
      style: 'm2_cascade',
      breakStyle: 'think_glitch_44',
      underwaterIntro: true,
      heavenWash: true,
      chart,
      subWeight: 0.44,
      drumGain: 0.96,
      padBaseGain: 0.40,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.36,
      tapeEchoWet: 0.38,
      hallDecay: 0.87,
      hallDamp: 8600,
      hallHp: 460,
      hallShimmer: 0.32,
      hallWet: 0.56,
      grainCount: 130,
      grainGain: 0.36,
    };
  }

  if (vId === 'j3') {
    // J3 — HYPNOTIC 3-VS-4 SPIRAL 2.0 (M3 x WAXCAP, 154.5 BPM 4/4)
    // Direct descendant of User Favorite M3:
    //   - Pure non-melodic hypnotic 3-against-4 orbiting waveguide pluck + wooden-glass marimba spiral!
    //   - Dorian sunrise lift (Am9 -> Dadd9 [F#] -> Fmaj9 | beatless Em9 -> Gadd9 | Fmaj7#11 -> Gadd9 -> Abmaj7 -> Fm(maj7) -> E7sus4 -> Am9)
    //   - Waxcap liquid FM water-chirps + gliding octave-bounce 808 sub + rolling Think/UKG breaks!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 76, voices: 4 });

    return {
      id: 'j3',
      filename: 'candidate_j3.wav',
      title: 'J3 — Hypnotic 3-vs-4 Spiral 2.0 (M3 x Waxcap)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 10303,
      style: 'm3_spiral',
      breakStyle: 'think_glitch_44',
      underwaterIntro: false,
      heavenWash: true,
      chart,
      subWeight: 0.44,
      drumGain: 0.96,
      padBaseGain: 0.36,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.38,
      tapeEchoWet: 0.40,
      hallDecay: 0.87,
      hallDamp: 8600,
      hallHp: 460,
      hallShimmer: 0.30,
      hallWet: 0.54,
      grainCount: 125,
      grainGain: 0.34,
    };
  }

  // J4 — HARP, GLASS & ROLLING 7/4 2.0 (D4 x D1 x D3 REBORN, 135.2 BPM 7/4)
  // Direct descendant of User Favorites D4, D1 & D3:
  //   - Effortless, hypnotic D4 5-vs-7 Waveguide Harp + Wooden-Glass Marimba web in relaxed 7/4!
  //   - D3 coiled syncopated piano stabs before 13s -> D1 iconic beatless Bbmaj7#11/E7sus4 lull -> D4 Act III blossom!
  //   - Soft background string swell inside the chords (NOT a loud solo lead!) + fluid rolling 7/4 jazz-tech breakbeat!
  const chart = buildHarmonicChart([
    makeChord('D',  'min9',     { label: 'Dm9' }),
    makeChord('D',  'min9',     { label: 'Dm9' }),
    makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
    makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
    makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
    makeChord('G',  'add9',     { label: 'Gadd9' }),
    makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
    makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
  ], { lo: 50, hi: 76, voices: 4 });

  return {
    id: 'j4',
    filename: 'candidate_j4.wav',
    title: 'J4 — Harp, Glass & 7/4 Flow 2.0 (D4 x D1 x D3)',
    grid: '7/4',
    bpm: BPM_74,
    meter: '7/4',
    slots: SLOTS_74,
    tInhale: T_INHALE_74,
    seed: 10404,
    style: 'd4_poly_74',
    breakStyle: 'rolling_jazztech_74',
    underwaterIntro: false,
    heavenWash: false,
    chart,
    subWeight: 0.44,
    drumGain: 0.94,
    padBaseGain: 0.34,
    tapeEchoSteps: 3,
    tapeEchoFb: 0.36,
    tapeEchoWet: 0.38,
    hallDecay: 0.87,
    hallDamp: 8600,
    hallHp: 460,
    hallShimmer: 0.28,
    hallWet: 0.56,
    grainCount: 125,
    grainGain: 0.34,
  };
}

// ---------------------------------------------------------------- MASTER MAGIC-REBORN RENDER ENGINE

function renderMagicVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const slots = spec.slots;
  const is74 = spec.grid === '7/4';
  const stepSecBase = is74 ? STEP_74 : STEP_44;
  const beatSec = is74 ? BEAT_74 : (BAR_44 / 4);
  const tWardenBeat = T_DROP2 - beatSec;

  const targetN = Math.round(TARGET_DURATION * SR);
  const N = targetN + Math.round(2.4 * SR);

  const texDryL = new Float32Array(N), texDryR = new Float32Array(N);     // Hypnotic waveguide harp / marimba / piano / Rhodes
  const cloudDryL = new Float32Array(N), cloudDryR = new Float32Array(N); // Soft background choir / cello / warm chord shimmer
  const hallSendL = new Float32Array(N), hallSendR = new Float32Array(N);
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);
  const rideDryL = new Float32Array(N), rideDryR = new Float32Array(N);
  const drumAmbSendL = new Float32Array(N), drumAmbSendR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);

  const pitchedEvents = [];
  const kickTimes = [];
  const mainSnareTimes = [];

  const slotAt = t => slotAtTimeIn(slots, t);
  const timeChord = t => spec.chart[slotAt(t)];

  // 1. SIGNATURE HEAVENLY LIQUID JUNO CLOUD (THE EMOTIONAL HEART OF 3-FB/M2/M3 — LIFTED ABOVE MUD!)
  // Strictly E4+ upper-register voicing + 360Hz HPF so it feels HUGE and dreamy without muddying phone speakers!
  const padChordAt = (t) => {
    const ch = timeChord(t);
    return { ...ch, voicing: ch.voicing.map(m => (m < 64 ? m + 12 : m)) };
  };
  const padState = (t) => {
    if (t < T_SIGIL) return { gain: 0.14 * spec.padBaseGain, cutoff: 820, res: 0.26 };
    if (t < T_DROP1) {
      const u = clamp((t - T_SIGIL) / (T_DROP1 - T_SIGIL), 0, 1);
      return { gain: lerp(0.24, 0.92, u * u) * spec.padBaseGain, cutoff: lerp(900, 3800, u * u), res: 0.44 };
    }
    if (t < T_BASTION) {
      const u = clamp((t - T_DROP1) / (T_BASTION - T_DROP1), 0, 1);
      return { gain: lerp(0.76, 0.96, u) * spec.padBaseGain, cutoff: lerp(2100, 3200, u), res: 0.34 };
    }
    if (t < spec.tInhale) return { gain: 0.68 * spec.padBaseGain, cutoff: 1750, res: 0.24 };
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: lerp(0.68, 1.24, u * u) * spec.padBaseGain, cutoff: lerp(1800, 5400, u * u), res: 0.52 };
    }
    if (t < T_VICTORY) {
      const u = clamp((t - T_DROP2) / (T_VICTORY - T_DROP2), 0, 1);
      return { gain: lerp(1.06, 1.28, u) * spec.padBaseGain, cutoff: lerp(3600, 5600, u), res: 0.40 };
    }
    const dt = t - T_VICTORY;
    return { gain: 1.02 * spec.padBaseGain * Math.exp(-dt * 0.65), cutoff: 3400 * Math.exp(-dt * 0.45) + 850, res: 0.24 };
  };
  const [padL, padR] = renderLiquidJunoPad(N, padChordAt, padState, { rng });
  highpassStereoInPlace(padL, padR, 360);
  for (let i = 0; i < N; i++) {
    hallSendL[i] += padL[i] * 0.52;
    hallSendR[i] += padR[i] * 0.52;
  }

  // 2. Signature Lush Reverse Shimmer Swells & Clean Impacts
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderLushReverseSwell(chord, durSec, gain, rng);
    highpassStereoInPlace(sL, sR, 380);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
    mixAddStereo(hallSendL, hallSendR, Math.round((tPeak - durSec) * SR), sL, sR, 0.58);
  };
  addSwell(T_DROP1, 1.55, spec.chart[is74 ? 2 : 3], 0.80);
  addSwell(tWardenBeat, 1.45, spec.chart[is74 ? 6 : 10], 0.86);
  addSwell(T_VICTORY, 1.00, spec.chart[spec.chart.length - 1], 0.68);

  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderCleanImpact(midi, 0.85, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.68);
  };
  addImpact(T_SIGIL, 33, 0.42);
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.62);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.50);
  addImpact(tWardenBeat, spec.chart[is74 ? 6 : 10].bassMidi, 0.64);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.72);
  addImpact(T_VICTORY, 33, 0.64);

  // 3. HYPNOTIC TEXTURAL ENGINES (NON-MELODIC, PURE ENTRANCING MOTION & HARMONIC LIFT!)
  let polyStepCounter = 0;
  const cycle5 = [0, 3, 1, 4, 2]; // D4's iconic 5-vs-7 crystalline cycle!

  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesMid = chordTonesInRange(ch, 62, 81, true);
    const tonesHigh = chordTonesInRange(ch, 67, 86, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';
    const isIntro = sl.role === 'void' || sl.role === 'intro_pre' || sl.role === 'intro_build';

    // Subtle Angelic Choir Harmony Halo (blended softly INSIDE the chord cloud, never a solo lead!)
    const addChoirHalo = (tSec, durSec, vel, vowelStart = 'oo', vowelEnd = 'ah') => {
      const m = tonesHigh[Math.min(tonesHigh.length - 1, Math.floor(tonesHigh.length * 0.58))];
      const [vL, vR] = renderLushVocalNote(m, durSec, vel, {
        vowelStart, vowelEnd, pan: (sIdx % 2 === 0 ? 0.14 : -0.14), attackSec: 0.28, releaseSec: 0.85, rng,
      });
      const idx = Math.round(tSec * SR);
      mixAddStereo(cloudDryL, cloudDryR, idx, vL, vR, 0.64);
      mixAddStereo(hallSendL, hallSendR, idx, vL, vR, 1.05);
      pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'choir_halo' });
    };

    if (isBastionInhale) addChoirHalo(sl.t0, sl.dur * 0.92, 0.84, 'oo', 'ah');
    else if (isOutro) addChoirHalo(sl.t0, 2.2, 0.86, 'ah', 'oo');
    else if (isAct3 && (is74 || sl.actIdx % 2 === 0)) addChoirHalo(sl.t0, sl.dur * (is74 ? 0.78 : 1.5), 0.76, 'oo', 'ah');
    else if (sl.role === 'intro_build') addChoirHalo(sl.t0, sl.dur * 0.9, 0.56, 'oo', 'ah');

    // ---- STYLE 1 (J1): 3-FB REBORN — HYPNOTIC 8TH-NOTE CRYSTALLINE WAVEGUIDE PLUCK CELL + ANGELIC CLOUD ----
    if (spec.style === 'fb3_reborn') {
      if (sl.role === 'void') {
        const [pL, pR] = renderWaveguidePluck(tonesHigh[2] ?? 76, 0.68, { pan: 0.24, brightness: 0.94, decaySec: 1.8, rng });
        mixAddStereo(texDryL, texDryR, Math.round(T_SIGIL * SR), pL, pR, 0.62);
        mixAddStereo(hallSendL, hallSendR, Math.round(T_SIGIL * SR), pL, pR, 0.95);
      } else if (sl.role === 'intro_pre' || sl.role === 'intro_build' || isAct1 || isAct3) {
        // Exact 3-FB hypnotic shimmering 8th-note crystalline contour (moves with chords, entrancing texture!)
        const pat = (sIdx % 2 === 0) ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 2, 4, 6, 8, 10, 12, 14];
        const shape = (sIdx % 2 === 0) ? [0, 2, 4, 5, 4, 3, 2, 1] : [2, 4, 5, 6, 5, 4, 3, 2];
        const isBuild = sl.role === 'intro_pre' || sl.role === 'intro_build';
        pat.forEach((st, idx) => {
          const tHit = sl.t0 + st * STEP_44;
          if (tHit >= sl.t0 + sl.dur - 0.025) return;
          if (isAct1 && sIdx === 8 && st >= 12) return;
          const pool = isAct3 ? tonesHigh : tonesMid;
          const m = pool[shape[idx] % pool.length];
          const isAcc = (st === 0 || st === 4 || st === 12);
          const vel = (isAcc ? 0.84 : 0.66) * (isBuild ? (0.45 + 0.55 * (st / 16)) : (isAct3 ? 1.02 : 0.90));
          const [hL, hR] = renderWaveguidePluck(m, vel, {
            pan: (idx % 2 === 0 ? -0.34 : 0.34), brightness: isAct3 ? 0.98 : 0.92, decaySec: isAcc ? 1.25 : 0.82, rng,
          });
          const g = isAct3 ? 0.56 : 0.50;
          mixAddStereo(texDryL, texDryR, Math.round(tHit * SR), hL, hR, g);
          mixAddStereo(hallSendL, hallSendR, Math.round(tHit * SR), hL, hR, g * 0.92);
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'crystal_ost' });
        });
        // Warm subtle felt-tape piano chord kiss ONLY on 2-bar chord changes
        if ((isAct1 || isAct3) && sl.actIdx % 2 === 0) {
          ch.voicing.slice(1).forEach((m, k) => {
            const [pL, pR] = renderTapeGrandPiano(m, 1.35, 0.68, { sympatheticMidis: ch.voicing, brightness: 1.08, sustainSec: 1.6, pan: lerp(-0.34, 0.34, k / 2), rng });
            mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + k * 0.018) * SR), pL, pR, 0.38);
            mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + k * 0.018) * SR), pL, pR, 0.36);
          });
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.05, 1.25, { lo: 60, hi: 86, dir: -1, vel: 0.74, gain: 0.58, brightness: 0.94, rng });
        ch.voicing.slice(1).forEach((m, k) => {
          const [pL, pR] = renderTapeGrandPiano(m, 1.6, 0.62, { sympatheticMidis: ch.voicing, brightness: 1.04, sustainSec: 2.0, pan: lerp(-0.32, 0.32, k / 2), rng });
          mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + 0.42 + k * 0.04) * SR), pL, pR, 0.42);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + 0.42 + k * 0.04) * SR), pL, pR, 0.48);
        });
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.35, 0.92, { lo: 62, hi: 88, dir: 1, vel: 0.78, gain: 0.58, brightness: 0.98, rng });
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 1.05, { lo: 58, hi: 89, dir: 1, vel: 0.86, gain: 0.66, brightness: 0.99, rng });
        ch.voicing.forEach((m, k) => {
          const [pL, pR] = renderTapeGrandPiano(m, 2.3, 0.76, { sympatheticMidis: ch.voicing, brightness: 1.14, sustainSec: 2.4, pan: lerp(-0.4, 0.4, k / 3), rng });
          mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + k * 0.02) * SR), pL, pR, 0.46);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + k * 0.02) * SR), pL, pR, 0.52);
        });
      }
    }

    // ---- STYLE 2 (J2): M2 CRYSTALLINE CASCADE 2.0 — FLASH WATERFALLS INTO GLOWING RHODES/PIANO HOLDS! ----
    if (spec.style === 'm2_cascade') {
      if (sl.role === 'void') {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, T_SIGIL, 0.95, { lo: 62, hi: 86, dir: 1, vel: 0.66, gain: 0.54, brightness: 0.96, rng });
      } else if (isIntro || isAct1 || isAct3) {
        const isFlash = isIntro ? (sl.role === 'intro_build') : (sl.actIdx % 2 === 0);
        if (isFlash) {
          // Signature M2 descending/ascending rapid crystalline splash right on EVERY Invert Flash!
          emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, isAct3 ? 0.36 : 0.44, {
            lo: 62, hi: isAct3 ? 89 : 86, dir: (sIdx % 4 === 0 ? 1 : -1), vel: isAct3 ? 0.84 : 0.74, gain: isAct3 ? 0.60 : 0.54, brightness: 0.99, rng,
          });
          // Warm glowing Rhodes chord hold underneath!
          ch.voicing.slice(1).forEach((m, k) => {
            const [rL, rR] = renderDreamRhodes(m, 2.2, isAct3 ? 0.76 : 0.66, { pan: lerp(-0.42, 0.42, k / 2), bellAmt: 0.58, rng });
            mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + 0.03 + k * 0.02) * SR), rL, rR, 0.44);
            mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + 0.03 + k * 0.02) * SR), rL, rR, 0.48);
          });
        } else if (isAct1 || isAct3) {
          // Answering crisp sparkling 16th-note shimmer ripple on bar 2 of each Flash pair!
          [0, 2, 4, 6, 10, 12].forEach((st, idx) => {
            const tHit = sl.t0 + st * STEP_44;
            if (tHit >= sl.t0 + sl.dur - 0.025) return;
            if (isAct1 && sIdx === 8 && st >= 12) return;
            const m = tonesHigh[(tonesHigh.length - 1 - (idx % 5)) % tonesHigh.length];
            const [hL, hR] = renderWaveguidePluck(m, isAct3 ? 0.78 : 0.68, {
              pan: lerp(-0.52, 0.52, idx / 5), brightness: 0.98, decaySec: 1.05, rng,
            });
            mixAddStereo(texDryL, texDryR, Math.round(tHit * SR), hL, hR, 0.50);
            mixAddStereo(hallSendL, hallSendR, Math.round(tHit * SR), hL, hR, 0.54);
            pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'cascade_ripple' });
          });
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.25, { lo: 60, hi: 88, dir: -1, vel: 0.76, gain: 0.60, brightness: 0.95, rng });
        ch.voicing.slice(1).forEach((m, k) => {
          const [rL, rR] = renderDreamRhodes(m, 1.8, 0.66, { pan: lerp(-0.36, 0.36, k / 2), bellAmt: 0.52, rng });
          mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + 0.45 + k * 0.035) * SR), rL, rR, 0.44);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + 0.45 + k * 0.035) * SR), rL, rR, 0.50);
        });
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.32, 0.95, { lo: 62, hi: 88, dir: 1, vel: 0.80, gain: 0.60, brightness: 0.99, rng });
      } else if (isOutro) {
        // FIRST EVER Am9!
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 1.00, { lo: 58, hi: 90, dir: 1, vel: 0.90, gain: 0.70, brightness: 1.00, rng });
        ch.voicing.forEach((m, k) => {
          const [rL, rR] = renderDreamRhodes(m, 2.4, 0.76, { pan: lerp(-0.42, 0.42, k / 3), bellAmt: 0.58, rng });
          mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + k * 0.02) * SR), rL, rR, 0.48);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + k * 0.02) * SR), rL, rR, 0.54);
        });
      }
    }

    // ---- STYLE 3 (J3): M3 3-VS-4 SPIRAL 2.0 — PURE HYPNOTIC ORBITING PLUCK + MARIMBA + LIQUID CHIRPS ----
    if (spec.style === 'm3_spiral') {
      if (sl.role === 'void') {
        const [hL, hR] = renderWaveguidePluck(tonesHigh[2] ?? 76, 0.74, { pan: -0.32, brightness: 0.96, decaySec: 1.7, rng });
        mixAddStereo(texDryL, texDryR, Math.round(T_SIGIL * SR), hL, hR, 0.60);
        mixAddStereo(hallSendL, hallSendR, Math.round(T_SIGIL * SR), hL, hR, 0.90);
        const [dL, dR] = synthLiquidChirp(tonesHigh[tonesHigh.length - 1] ?? 81, 0.72, { pan: 0.38 });
        mixAddStereo(texDryL, texDryR, Math.round((T_SIGIL + 0.32) * SR), dL, dR, 0.56);
        mixAddStereo(hallSendL, hallSendR, Math.round((T_SIGIL + 0.32) * SR), dL, dR, 0.80);
      } else if (isIntro || isAct1 || isAct3) {
        const barPhase = (sIdx * 16) % 3;
        for (let st = (3 - barPhase) % 3; st < sl.steps; st += 3) {
          const tHit = sl.t0 + st * STEP_44;
          if (tHit >= sl.t0 + sl.dur - 0.025) break;
          if (isAct1 && sIdx === 8 && st >= 12) break;
          const seqIdx = Math.floor((sIdx * 16 + st) / 3);
          const pool = isAct3 ? tonesHigh : tonesMid;
          const m = pool[(seqIdx * 2 + (seqIdx % 3 === 0 ? 1 : 0)) % pool.length];
          const pan = Math.sin(seqIdx * 1.15) * 0.62;
          const vel = (st === 0 ? 0.86 : (seqIdx % 3 === 0 ? 0.78 : 0.66)) * (isIntro ? 0.78 : 1.0);
          // Alternate waveguide pluck + wooden-glass marimba for tactile iridescent sparkle!
          const [hL, hR] = renderWaveguidePluck(m, vel, { pan, brightness: isAct3 ? 0.98 : 0.92, decaySec: 1.15, rng });
          const [mL, mR] = renderGlassMarimba(m, vel * 0.78, { pan: -pan * 0.75, glassAmt: 0.54, decaySec: 0.28, rng });
          mixAddStereo(texDryL, texDryR, Math.round(tHit * SR), hL, hR, 0.50);
          mixAddStereo(texDryL, texDryR, Math.round(tHit * SR), mL, mR, 0.38);
          mixAddStereo(hallSendL, hallSendR, Math.round(tHit * SR), hL, hR, 0.54);
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'spiral_3v4' });

          if (seqIdx % 3 === 2 && !isIntro) {
            const cm = tonesHigh[(seqIdx + 2) % tonesHigh.length];
            const [dL, dR] = synthLiquidChirp(cm, isAct3 ? 0.76 : 0.64, { pan: -pan * 0.85 });
            mixAddStereo(texDryL, texDryR, Math.round((tHit + STEP_44 * 1.5) * SR), dL, dR, 0.52);
            mixAddStereo(hallSendL, hallSendR, Math.round((tHit + STEP_44 * 1.5) * SR), dL, dR, 0.74);
          }
        }
        if ((isAct1 || isAct3) && sl.actIdx % 2 === 0 && isAct3) {
          emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 0.42, { lo: 62, hi: 88, dir: 1, vel: 0.76, gain: 0.50, brightness: 0.98, rng });
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.05, 1.20, { lo: 60, hi: 86, dir: -1, vel: 0.76, gain: 0.58, brightness: 0.94, rng });
        const [dL, dR] = synthLiquidChirp(tonesHigh[tonesHigh.length - 1], 0.72, { pan: 0.44 });
        mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + 0.85) * SR), dL, dR, 0.56);
        mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + 0.85) * SR), dL, dR, 0.82);
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.30, 0.95, { lo: 62, hi: 88, dir: 1, vel: 0.78, gain: 0.58, brightness: 0.98, rng });
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 1.00, { lo: 58, hi: 89, dir: 1, vel: 0.86, gain: 0.66, brightness: 0.99, rng });
      }
    }

    // ---- STYLE 4 (J4): D4 x D1 x D3 REBORN — EFFORTLESS 5-VS-7 WAVEGUIDE HARP + MARIMBA WEB IN 7/4! ----
    if (spec.style === 'd4_poly_74') {
      if (sl.role === 'void') {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, 0.25, 1.15, { lo: 60, hi: 86, dir: 1, vel: 0.68, gain: 0.56, brightness: 0.95, rng });
      } else if (sl.role === 'intro_build' || isAct1 || isAct3) {
        const isBuild = sl.role === 'intro_build';
        // Exact D4 magic: hypnotic 5-against-7 Waveguide Harp + Wooden-Glass Marimba web (leaving steps 13 & 26 to breathe!)
        for (let st = 0; st < sl.steps; st++) {
          const tHit = sl.t0 + st * STEP_74;
          if (tHit >= sl.t0 + sl.dur - 0.02) break;
          if (isAct1 && sIdx === 4 && st >= 24) break;
          if (st === 13 || st === 26) { polyStepCounter++; continue; } // D4's golden breathing pockets!
          const swingOff = (st % 2 === 1) ? STEP_74 * 0.12 : 0;
          const idx5 = cycle5[polyStepCounter % 5];
          const octShift = Math.floor(polyStepCounter / 5) % 2;
          const m = tonesHigh[(idx5 + octShift * 2) % tonesHigh.length];
          polyStepCounter++;

          const acc = (st === 0 || polyStepCounter % 5 === 1);
          const phraseSwell = 0.76 + 0.24 * Math.sin((st / sl.steps) * Math.PI);
          let vel = (acc ? (isAct3 ? 0.88 : 0.78) : (isAct3 ? 0.60 : 0.50)) * phraseSwell;
          if (isBuild) vel *= (0.42 + 0.58 * (st / sl.steps));
          const pan = Math.sin(polyStepCounter * 0.82) * 0.62;

          const [mL, mR] = renderGlassMarimba(m, vel, { pan, glassAmt: 0.56, decaySec: acc ? 0.36 : 0.22, rng });
          const [hL, hR] = renderWaveguidePluck(m, vel * (acc ? 0.84 : 0.46), { pan: -pan * 0.84, brightness: 0.96, decaySec: acc ? 1.20 : 0.70, rng });
          const idx = Math.round((tHit + swingOff) * SR);
          mixAddStereo(texDryL, texDryR, idx, mL, mR, 0.46);
          mixAddStereo(texDryL, texDryR, idx, hL, hR, 0.44);
          mixAddStereo(hallSendL, hallSendR, idx, hL, hR, 0.50);
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'poly_harp_74' });
        }
        // D3 coiled syncopated piano chord stabs in Act I + soft background weeping cello bed inside Act III!
        if (isAct1) {
          [0, 10, 16].forEach((st) => {
            const tP = sl.t0 + st * STEP_74;
            if (tP >= sl.t0 + sl.dur - 0.04) return;
            ch.voicing.slice(1).forEach((m, k) => {
              const [pL, pR] = renderTapeGrandPiano(m, 0.55, 0.66, { sympatheticMidis: ch.voicing, brightness: 1.12, sustainSec: 1.1, pan: lerp(-0.34, 0.34, k / 2), rng });
              mixAddStereo(texDryL, texDryR, Math.round((tP + k * 0.012) * SR), pL, pR, 0.34);
              mixAddStereo(hallSendL, hallSendR, Math.round((tP + k * 0.012) * SR), pL, pR, 0.34);
            });
          });
        }
        if (isAct3) {
          // Soft warm orchestral cello wash tucked INSIDE the chords (NOT loud solo lead!)
          const cm = ch.voicing[ch.voicing.length - 1];
          const [cL, cR] = renderLushCelloNote(cm, sl.dur * 0.88, 0.72, { pan: -0.14, pressure: 0.56, attackSec: 0.22, releaseSec: 0.65, rng });
          mixAddStereo(cloudDryL, cloudDryR, Math.round(sl.t0 * SR), cL, cR, 0.58);
          mixAddStereo(hallSendL, hallSendR, Math.round(sl.t0 * SR), cL, cR, 0.72);
        }
      } else if (isBastionFloat) {
        // D1's iconic ultra-elegant beatless lull!
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.35, { lo: 60, hi: 86, dir: -1, vel: 0.76, gain: 0.60, brightness: 0.94, rng });
        ch.voicing.slice(1).forEach((m, k) => {
          const [pL, pR] = renderTapeGrandPiano(m, 1.5, 0.68, { sympatheticMidis: ch.voicing, brightness: 1.06, sustainSec: 2.2, pan: lerp(-0.34, 0.34, k / 2), rng });
          mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + 0.38 + k * 0.04) * SR), pL, pR, 0.44);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + 0.38 + k * 0.04) * SR), pL, pR, 0.54);
        });
        const [cL, cR] = renderLushCelloNote(ch.voicing[2], sl.dur * 0.90, 0.82, { scoopSemis: -2, pan: -0.10, pressure: 0.52, attackSec: 0.20, releaseSec: 0.75, rng });
        mixAddStereo(cloudDryL, cloudDryR, Math.round((sl.t0 + 0.16) * SR), cL, cR, 0.76);
        mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + 0.16) * SR), cL, cR, 0.86);
      } else if (isBastionInhale) {
        // Calm rising Waxcap/D4 marimba+harp flourish peaking on Beat-4 Warden kill!
        for (let k = 0; k < 14; k++) {
          const u = k / 13;
          const tHit = sl.t0 + Math.pow(u, 0.80) * (13.2 * STEP_74);
          const m = tonesHigh[Math.min(tonesHigh.length - 1, Math.floor(u * tonesHigh.length))];
          const [mL, mR] = renderGlassMarimba(m, 0.54 + 0.40 * u, { pan: Math.sin(k * 1.1) * 0.54, glassAmt: 0.54, decaySec: 0.28, rng });
          const [hL, hR] = renderWaveguidePluck(m, 0.56 + 0.36 * u, { pan: -Math.sin(k * 1.1) * 0.50, brightness: 0.96, decaySec: 1.0, rng });
          mixAddStereo(texDryL, texDryR, Math.round(tHit * SR), mL, mR, 0.52);
          mixAddStereo(texDryL, texDryR, Math.round(tHit * SR), hL, hR, 0.44);
          mixAddStereo(hallSendL, hallSendR, Math.round(tHit * SR), hL, hR, 0.58);
        }
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(texDryL, texDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 1.25, { lo: 58, hi: 89, dir: 1, vel: 0.88, gain: 0.68, brightness: 0.99, rng });
        ch.voicing.forEach((m, k) => {
          const [pL, pR] = renderTapeGrandPiano(m, 2.3, 0.76, { sympatheticMidis: ch.voicing, brightness: 1.14, sustainSec: 2.5, pan: lerp(-0.4, 0.4, k / 3), rng });
          mixAddStereo(texDryL, texDryR, Math.round((sl.t0 + k * 0.025) * SR), pL, pR, 0.48);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + k * 0.025) * SR), pL, pR, 0.56);
        });
      }
    }
  }

  // 4. 4 Ritual Node Sparkling Chimes (exact frames 28.367..29.417s!)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 69, 88, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [hL, hR] = renderWaveguidePluck(m, 0.88, { pan: lerp(-0.46, 0.46, idx / 3), brightness: 0.99, decaySec: 1.15, rng });
    const [mL, mR] = renderGlassMarimba(m, 0.84, { pan: lerp(0.42, -0.42, idx / 3), glassAmt: 0.58, decaySec: 0.36, rng });
    mixAddStereo(texDryL, texDryR, Math.round(tNode * SR), hL, hR, 0.56);
    mixAddStereo(texDryL, texDryR, Math.round(tNode * SR), mL, mR, 0.48);
    mixAddStereo(hallSendL, hallSendR, Math.round(tNode * SR), hL, hR, 0.85);
    pitchedEvents.push({ bar: slots.length - 2, step: idx * 3, m, layer: 'ritual_node' });
  });

  // 5. CRYSTAL-CLEAR DYNAMIC AUTO-DUCKED SHIMMER CATHEDRAL (ZERO PHONE-SPEAKER MUD!)
  highpassStereoInPlace(texDryL, texDryR, 230);
  highpassStereoInPlace(cloudDryL, cloudDryR, 260);

  const echoDelaySamp = Math.round(spec.tapeEchoSteps * stepSecBase * SR);
  const [texWithEchoL, texWithEchoR] = applyWetTapeEcho(texDryL, texDryR, echoDelaySamp, {
    feedback: spec.tapeEchoFb, wet: spec.tapeEchoWet, dampHz: 7000, hpHz: 460, flutterDepthSamp: 5.0, flutterHz: 1.35,
  });
  const echoTailL = new Float32Array(N), echoTailR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    echoTailL[i] = texWithEchoL[i] - texDryL[i];
    echoTailR[i] = texWithEchoR[i] - texDryR[i];
  }

  const [grainL, grainR] = renderGranularCloud(texDryL, texDryR, {
    grainCount: spec.grainCount, minMs: 90, maxMs: 210,
    octaveProb: 0.48, reverseProb: 0.50, spreadSec: 0.38, wetGain: spec.grainGain, rng,
  });
  highpassStereoInPlace(grainL, grainR, 540);

  for (let i = 0; i < N; i++) {
    hallSendL[i] += echoTailL[i] * 0.48 + grainL[i] * 0.56;
    hallSendR[i] += echoTailR[i] * 0.48 + grainR[i] * 0.56;
  }

  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: spec.hallHp,
    preDelayMs: 48, shimmerMix: spec.hallShimmer, modDepth: 11.0,
  });

  const wetDuck = computeDryDuckEnvelope(texDryL, texDryR, {
    attackMs: 4.5, releaseMs: 115, threshold: 0.065, maxDuck: 0.56,
  });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const wd = wetDuck[i];
    musicL[i] = texDryL[i] * 1.04 + cloudDryL[i] * 0.94 + padL[i] * (0.58 + 0.42 * wd)
      + (echoTailL[i] * 0.92 + grainL[i] * 0.76 + hallL[i] * spec.hallWet) * wd;
    musicR[i] = texDryR[i] * 1.04 + cloudDryR[i] * 0.94 + padR[i] * (0.58 + 0.42 * wd)
      + (echoTailR[i] * 0.92 + grainR[i] * 0.76 + hallR[i] * spec.hallWet) * wd;
  }

  // 6. REFURBISHED ROLLING BREAKBEAT ENGINE (EXACT 3-FB MOMENTUM + ORGANIC MODAL DRUM TIMBRES!)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const drums = tunedDrumMidis(ch);
    const exactT = st => sl.t0 + st * stepSecBase;
    const ghostT = st => exactT(st) + (st % 2 === 1 ? stepSecBase * (is74 ? 0.12 : 0.06) : 0);

    // Clean monophonic drill-n-bass snare flurry helper (3-FB signature!)
    const emitDrill = (startSt, count, stepInc, pStart, pInc, vStart, vEnd) => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 1;
        const tHit = exactT(startSt + k * stepInc);
        if (tHit >= sl.t0 + sl.dur - 0.008) break;
        const [sL, sR] = synthModalSnare(lerp(vStart, vEnd, u), {
          style: 'jungle_chop', pitchSemis: pStart + k * pInc,
          pan: (k % 2 === 0 ? -1 : 1) * (0.10 + 0.24 * u), rng,
        });
        mixAddStereo(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.90);
        mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tHit * SR), sL, sR, 0.22);
      }
    };

    // Signature 3-FB Underwater LP-Filtered Breakbeat Rise right across intro_build!
    if (sl.role === 'intro_build' && spec.underwaterIntro) {
      const subL = new Float32Array(Math.round((sl.dur + 0.25) * SR));
      const subR = new Float32Array(subL.length);
      for (const [st, v] of [[0, 0.85], [2, 0.72], [10, 0.88]]) {
        const k = synthOrganicKick(v, { tight: true, rng });
        mixAdd(subL, subR, Math.round(st * stepSecBase * SR), k, null, 0.90, 0);
      }
      for (const [st, v, p] of [[4, 0.86, 0], [11, 0.78, 2], [13.5, 0.88, 3.5], [14.5, 0.94, 5]]) {
        const [sL, sR] = synthModalSnare(v, { style: 'jungle_chop', pitchSemis: p, rng });
        mixAddStereo(subL, subR, Math.round(st * stepSecBase * SR), sL, sR, 0.88);
      }
      for (let st = 0; st < 15; st++) {
        const th = synthThinkShuffle(st % 4 === 2 ? 0.72 : 0.40, { accent: st % 4 === 2, rng });
        mixAdd(subL, subR, Math.round(st * stepSecBase * SR), th, null, 0.62, st % 4 === 2 ? 0.16 : -0.16);
      }
      // Sweep underwater LP filter 480 Hz -> 5200 Hz cleanly into Flash #1!
      const lpL = new SVF(480, 1.3), lpR = new SVF(480, 1.3);
      for (let i = 0; i < subL.length; i++) {
        const u = clamp(i / (sl.dur * SR), 0, 1);
        if ((i & 15) === 0) { const c = 480 * Math.pow(12, u * u); lpL.set(c, 1.3); lpR.set(c, 1.3); }
        const env = (0.28 + 0.72 * u) * (u > 0.94 ? clamp((1 - u) / 0.06, 0, 1) : 1);
        subL[i] = lpL.tick(subL[i]) * env;
        subR[i] = lpR.tick(subR[i]) * env;
      }
      mixAddStereo(drumDryL, drumDryR, Math.round(sl.t0 * SR), subL, subR, 0.88);
      continue;
    }

    // ZERO drums in Void, Intro Pre, Dark Bastion, Bastion Inhale, or Victory Outro!
    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') {
      if (sl.role === 'intro_build' && !spec.underwaterIntro) {
        const [aL, aR] = synthReverseAirSuck(0.62, { durSec: 0.22, fc: 6400, rng });
        mixAddStereo(drumDryL, drumDryR, Math.round((sl.t0 + sl.dur - 0.225) * SR), aL, aR, 0.80);
      }
      continue;
    }

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isNodesBar = sl.role === 'act3_nodes';
    const isEndAct1 = is74 ? (sIdx === 4) : (sIdx === 8);
    const pIdx = sl.actIdx ?? 0;
    const chopVar = (pIdx + (isClimax ? 2 : 0)) % 4;
    const isTurnaround = !is74 && (pIdx % 2 === 1) && !isEndAct1 && !isNodesBar;

    // Clean monophonic slice muting so drill flurries NEVER collide with underlying beats!
    let muteFrom = sl.steps;
    if (isNodesBar) muteFrom = is74 ? 9.5 : 9.8;
    else if (isEndAct1) muteFrom = is74 ? 24.0 : 12.2;
    else if (isTurnaround && isClimax) muteFrom = 12.5;

    let kPat = [], sPat = [], gPat = [];
    if (spec.breakStyle === 'amen_think_44') {
      // Exact 3-FB / 3B rotating 4-bar sliced Amen Break!
      kPat = chopVar === 0 ? [[0, 1.00, 0], [2, 0.82, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.00, 0], [2, 0.78, 0], [9, 0.72, -0.8], [11, 0.94, 0]]
           : chopVar === 2 ? [[0, 0.98, 0], [3, 0.80, 0], [10, 0.96, 0], [14, 0.78, 1]]
           :                 [[0, 1.00, 0], [2, 0.84, 0], [7, 0.72, 0], [10, 0.96, 0]];
      sPat = chopVar === 0 ? [[4, 1.00, 0], [12, 0.98, 0]]
           : chopVar === 1 ? [[4, 1.00, 0], [10, 0.90, 1.5], [14, 0.96, -0.8]]
           : chopVar === 2 ? [[4, 0.98, 0], [11, 0.94, 2.2], [14, 0.86, 0]]
           :                 [[4, 1.00, 0], [12, 0.94, 0], [15, 0.88, 2.8]];
      gPat = chopVar === 0 ? [[6, 0.36, 1], [7, 0.46, 1.5], [9, 0.38, 0], [15, 0.44, 2]]
           : chopVar === 1 ? [[6, 0.36, 0], [7, 0.46, 1.5], [13, 0.40, 2.5], [15, 0.44, 1]]
           : chopVar === 2 ? [[6, 0.38, 1], [7.5, 0.38, 2.5], [8.5, 0.36, 0], [9, 0.36, 1]]
           :                 [[3, 0.34, 1], [6, 0.36, 0], [9, 0.44, 2], [13.5, 0.38, 3], [14, 0.42, 1.5]];
    } else if (spec.breakStyle === 'think_glitch_44') {
      // Exact 3-FB / M2 / M3 nimble Think-Break + sliced Amen hybrid!
      kPat = chopVar === 0 ? [[0, 1.00, 0], [2, 0.74, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.00, 0], [7, 0.74, 0], [10, 0.94, 0], [14, 0.78, 1]]
           : chopVar === 2 ? [[0, 0.98, 0], [2, 0.78, 0], [9, 0.72, -0.8], [11, 0.94, 0]]
           :                 [[0, 1.00, 0], [6, 0.78, 0], [10, 0.96, 0]];
      sPat = chopVar === 0 ? [[4, 0.98, 1.0], [12, 0.96, 1.0]]
           : chopVar === 1 ? [[4, 0.98, 1.0], [11, 0.90, 2.4], [14, 0.94, 0.5]]
           : chopVar === 2 ? [[4, 1.00, 1.0], [10, 0.88, 2.0], [14, 0.94, 0.0]]
           :                 [[4, 0.98, 1.0], [12, 0.94, 1.0], [15, 0.86, 3.2]];
      gPat = [[5.5, 0.34, 2], [7, 0.44, 2], [9, 0.36, 1], [13.5, 0.38, 2.5], [15, 0.44, 3]];
    } else {
      // J4: Fluid, propulsive rolling 7/4 jazz-tech break (4+3 = 16+12 steps, zero awkward stumbles!)
      kPat = (pIdx % 2 === 0)
        ? [[0, 1.00, 0], [6, 0.78, -0.4], [10, 0.90, 0], [16, 0.96, 0], [22, 0.82, 0.4]]
        : [[0, 1.00, 0], [3, 0.72, 0.5], [10, 0.88, 0], [16, 0.96, 0], [23, 0.82, 0]];
      sPat = (pIdx % 2 === 0)
        ? [[4, 0.96, 0.5], [12, 0.94, 0.8], [20, 0.98, 0.5], [26, 0.80, 2.0]]
        : [[4, 0.96, 0.5], [11, 0.90, 2.0], [14, 0.88, 0], [20, 0.98, 0.8]];
      gPat = [[7, 0.40, 1.5], [9, 0.36, 1], [15, 0.42, 2], [18, 0.34, 0.5], [23, 0.40, 2.2], [25, 0.44, 2.8]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthOrganicKick(v * (isClimax ? 1.05 : 0.95), { pitchSemis: p, tight: true, rng }), null, 0.96, 0);
    }
    for (const [st, v, p] of sPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      mainSnareTimes.push(tS);
      // Bessel-ratio modal snare shell layered subtly with micro-flammed stereo clap on Act III accents!
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.04 : 0.94), {
        style: is74 ? 'rimshot' : 'jungle_chop', pitchSemis: p, rng,
      });
      const idx = Math.round(tS * SR);
      mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.92);
      mixAddStereo(drumAmbSendL, drumAmbSendR, idx, sL, sR, 0.24);
      if (isClimax && (st === 4 || st === 12 || st === 20)) {
        const [cL, cR] = synthMultiTapClap(v * 0.52, { tight: true, snapMix: 0.45, rng });
        mixAddStereo(drumDryL, drumDryR, idx, cL, cR, 0.46);
      }
    }
    for (const [st, v, p] of gPat) {
      if (st >= muteFrom) continue;
      const tG = ghostT(st);
      if (tG >= sl.t0 + sl.dur) continue;
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.08 : 0.94), { style: 'ghost', pitchSemis: p, pan: (st % 2 === 0 ? -0.18 : 0.18), rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tG * SR), sL, sR, 0.80);
    }

    // Tightened Think-Break Shuffle + Organic Wrist Shaker + Snare-Choked Silky Ride Cymbal!
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tH = ghostT(st);
      if (tH >= sl.t0 + sl.dur) break;
      const isOff8 = (st % 4 === 2), isOn8 = (st % 4 === 0);
      if (isOff8 || st % 2 === 1) {
        const thVel = isOff8 ? (isClimax ? 0.86 : 0.72) : 0.42;
        if (isOff8) {
          const [shL, shR] = synthOrganicShaker(thVel, { accent: true, pan: 0.22, bright: 1.08, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(tH * SR), shL, shR, 0.66);
        } else {
          const th = synthThinkShuffle(thVel, { accent: false, rng });
          mixAdd(drumDryL, drumDryR, Math.round(tH * SR), th, null, 0.56, -0.18);
        }
      }
      if ((isClimax || pIdx >= 1) && (isOff8 || isOn8)) {
        const [rdL, rdR] = synthSilkyRide((isOff8 ? 0.78 : 0.42) * (isClimax ? 1.08 : 0.84), { bell: isClimax && st === 0, pan: -0.24, rng });
        mixAddStereo(rideDryL, rideDryR, Math.round(exactT(st) * SR), rdL, rdR, 0.72);
      }
    }

    // Subtle organic wood/tabla accents on J3 & J4 (tucked tastefully INSIDE the rolling groove!)
    if (spec.style === 'm3_spiral' || spec.style === 'd4_poly_74') {
      const accents = is74 ? [[3, 'lo', -0.34], [9, 'mid', 0.34], [18, 'hi', -0.36], [24, 'mid', 0.36]] : [[3, 'lo', -0.32], [13, 'hi', 0.34]];
      for (const [st, which, pan] of accents) {
        if (st >= muteFrom) continue;
        const m = which === 'lo' ? drums.lo : (which === 'hi' ? drums.hi : drums.mid);
        if (which === 'hi') {
          const [wL, wR] = synthFoleyWood(0.56, { midi: m + 12, pan, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(ghostT(st) * SR), wL, wR, 0.58);
        } else {
          const [tbL, tbR] = synthOrganicTabla(m, 0.62, { bendUp: which === 'lo', pan, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(ghostT(st) * SR), tbL, tbR, 0.60);
        }
      }
    }

    // Clean Monophonic Phrase-Turnaround Drill-n-Bass Flurries!
    if (isTurnaround && isClimax) {
      const down = (pIdx === 5);
      emitDrill(12.5, 6, 0.5, down ? 4.5 : 0.5, down ? -0.9 : 0.85, 0.74, 0.98);
    } else if (isTurnaround && !isClimax) {
      emitDrill(14.0, 4, 0.5, 1.0, 0.8, 0.64, 0.88);
    }

    // Smooth reverse-sucked exhale snare into Beatless Dark Bastion!
    if (isEndAct1) {
      const tEnd = exactT(is74 ? 24.0 : 12.2);
      const [aL, aR] = synthReverseAirSuck(0.62, { durSec: 0.16, fc: 6400, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round((tEnd - 0.164) * SR), aL, aR, 0.78);
      const [sL, sR] = synthModalSnare(0.92, { style: 'jungle_chop', pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEnd * SR), sL, sR, 0.90);
      mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tEnd * SR), sL, sR, 0.52);
    }

    // Clean Monophonic Climbing Finale Drill across the 4 Ritual Nodes into Victory Flash #8!
    if (isNodesBar) {
      const s0 = is74 ? 9.5 : 9.8;
      emitDrill(s0, 4, 0.5, 0.5, 0.8, 0.76, 0.90);
      emitDrill(s0 + 2.0, 6, 0.375, 2.5, 0.65, 0.86, 1.02);
      if (!is74) emitDrill(14.25, 5, 0.28, 4.8, 0.55, 0.92, 1.08);
    }
  }

  // Signature 3-FB Vinyl-Style Snare Micro-Choke on Jungle Rides (-7 dB, 24ms release -> laser-tight Amen bounce!)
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

  // Tight airy room ONLY on drum snares/claps (HPF 560 Hz, zero kick mud!)
  const [drumAmbL, drumAmbR] = renderLushShimmerHall(drumAmbSendL, drumAmbSendR, {
    decay: 0.52, dampHz: 8000, hpHz: 560, preDelayMs: 8, shimmerMix: 0.0, modDepth: 4.5,
  });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = (drumDryL[i] * 0.92 + Math.tanh(drumDryL[i] * 1.48) * 0.16 + drumAmbL[i] * 0.30) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.92 + Math.tanh(drumDryR[i] * 1.48) * 0.16 + drumAmbR[i] * 0.30) * spec.drumGain;
  }

  // 7. Signature 3-FB White-Hot Sidechained Heaven Wash in Act III Double-Drop (cuts DEAD on Victory Flash!)
  if (spec.heavenWash) {
    const startIdx = Math.round(T_DROP2 * SR), endIdx = Math.round(T_VICTORY * SR);
    const hpL = new SVF(5400, 0.72), hpR = new SVF(5800, 0.72);
    const lpL = new SVF(14000, 0.707), lpR = new SVF(14000, 0.707);
    for (let i = startIdx; i < endIdx && i < N; i++) {
      const t = i / SR;
      const u = clamp((t - T_DROP2) / (T_VICTORY - T_DROP2), 0, 1);
      const crash = t < T_DROP2 + 1.4 ? Math.exp(-(t - T_DROP2) * 2.1) * 0.18 : 0;
      const shimmer = 0.032 + 0.068 * u;
      const cutOut = t > T_VICTORY - 0.06 ? clamp((T_VICTORY - t) / 0.06, 0, 1) : 1.0;
      const env = (crash + shimmer) * cutOut;
      hpL.tick(rng() * 2 - 1); hpR.tick(rng() * 2 - 1);
      fxL[i] += lpL.tick(hpL.hp) * env;
      fxR[i] += lpR.tick(hpR.hp) * env;
    }
  }

  // 8. Disciplined Rolling Gliding 808 Sub-Bass (musical octave slides, NEVER bloats mids!)
  const bassState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.46, gain: spec.subWeight, drive: 0.20 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.15 ? Math.exp(-dt * 2.5) * 0.56 : 0, gain: spec.subWeight, drive: 0.12 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.74, gain: spec.subWeight, drive: 0.22 + 0.24 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 7.5) * 0.74, gain: spec.subWeight, drive: 0.36 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 14.0) * 0.56, gain: spec.subWeight, drive: 0.10 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    let targetMidi = ch.bassMidi, glideSec = 0.028;
    // Signature 3-FB / Waxcap smooth 808 octave slide at the end of chord holds!
    if (!is74 && (sl.actIdx % 2 === 1) && stepF >= 13.5 && stepF < 15.2 && sIdx !== 8 && sIdx !== 18) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.045;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.046;
    }
    const phrasePulse = is74
      ? (stepF < 15.5 ? Math.exp(-stepF * 0.055) : Math.exp(-(stepF - 15.5) * 0.075))
      : Math.exp(-(stepF % 8) * 0.080);
    return { targetMidi, glideSec, gate: (0.62 + 0.42 * phrasePulse) * (isClimax ? 1.06 : 0.94), gain: spec.subWeight, drive: isClimax ? 0.56 : 0.32 };
  };
  const [subL, subR] = renderMagicBass(N, timeChord, bassState);

  // 9. Agile Kick + Snare Sidechain Ducking (makes the whole Heaven Cloud & Wash pump organically!)
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.115 * SR), relS = Math.round(0.080 * SR), atk = Math.round(0.0025 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.040 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.38 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.68 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.026 * SR))));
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

  // 10. Master Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.16
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.12
      : (t >= T_VICTORY) ? 1.16
      : 1.06;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.98, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.64
      : t < T_DROP2 ? lerp(0.66, 1.08, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.16
      : 0.96;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    mixL[i] = (mid + side) * macroGain * outroGain;
    mixR[i] = (mid - side) * macroGain * outroGain;
  }

  // 11. Silky Crystal Master EQ + Transparent O(N) Lookahead Limiter
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));

  applyCrystalMasterEQ(trimL, trimR, {
    hpHz: 28,
    mudCutDb: -3.0,
    presenceBoostDb: 1.5,
    airBoostDb: 2.4,
  });

  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -10.5 / 20) / clRms, 0.30, 4.5) : 1.0;
  for (let i = 0; i < trimL.length; i++) { trimL[i] *= drive; trimR[i] *= drive; }

  applyCleanLookaheadLimiter(trimL, trimR, { ceilingDb: -0.8, lookaheadMs: 6.0, releaseMs: 62.0 });

  const fIn = Math.round(0.015 * SR), fOut = Math.round(0.025 * SR);
  for (let i = 0; i < fIn && i < trimL.length; i++) { const g = i / fIn; trimL[i] *= g; trimR[i] *= g; }
  for (let i = 0; i < fOut && i < trimL.length; i++) { const g = i / fOut; trimL[trimL.length - 1 - i] *= g; trimR[trimR.length - 1 - i] *= g; }

  const rmsDb = (t0, t1) => {
    const i0 = Math.round(t0 * SR), i1 = Math.min(trimL.length, Math.round(t1 * SR));
    let s = 0; for (let i = i0; i < i1; i++) s += trimL[i] * trimL[i] + trimR[i] * trimR[i];
    return 20 * Math.log10(Math.sqrt(s / (2 * Math.max(1, i1 - i0))) + 1e-12);
  };

  // 12. Automated Music-Theory Audit Gate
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
  const ids = vArg === 'all' ? ['j1', 'j2', 'j3', 'j4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderMagicVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
