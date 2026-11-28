#!/usr/bin/env node
// Crystal-Clear Lush & Non-Square Organic Percussion Composer (Candidates H1..H4)
// Directly solves both diagnosed issues from FFT comparison against reference masters:
//   1. ZERO MUD / CRYSTAL HI-FI BALANCE:
//      - Cuts continuous 20-80 Hz sub-bass bloat by ~7 dB + adds breathing rhythmic sub envelopes
//        (shifting Sub 20-80 Hz from -0.7 dB -> ~-3.5 dB, unlocking +7 dB of Presence 1.5-5kHz & Air 5-16kHz!)
//      - Abbey Road Reverb/Echo Trick: 8-ch FDN Shimmer Hall HPF @ 450 Hz (damp 8.4 kHz),
//        Wet Tape Echo HPF @ 420 Hz (damp 7.0 kHz), Granular Cloud HPF @ 520 Hz!
//      - Airy upper-register Juno Pad voicing (strictly E4+ / HPF 360 Hz) -> zero 200-400 Hz pileup!
//      - True O(N) Lookahead Peak Limiter + Crystal Master EQ (ZERO master tanh sub-to-mid smear!)
//   2. REFURBISHED NON-SQUARE ORGANIC PERCUSSION (`organic_perc_dsp.mjs`):
//      - Zero robotic 16th-note hi-hat grid & zero copy-pasted snare-on-2-and-4!
//      - Multi-bar evolving phrases, real drunk-swing & pocket microtiming (-12..+18 ms),
//        displaced stereo multi-tap claps, reverse breath-suck pulls, Bessel modal shells,
//        pitched jungle break-chops, 32nd/triplet ghost-snare tumbles, wrist shakers & foley!
//
// Four Distinct Crystal-Lush Candidates:
//   H1: Crystal Cathedral & Drunk-Swing Foley     (135.2 BPM 7/4 — De-mudded lush G1/D4/D1 + organic broken-beat foley)
//   H2: Breakcore Heaven HD (Chopped Jungle)      (154.5 BPM 4/4 — De-mudded G2/3-FB/M2 + Akai chopped liquid jungle)
//   H3: Velvet Nocturne & Burial 2-Step Foley     (135.2 BPM 7/4 — De-mudded G3 dark cinema + unquantized foley garage)
//   H4: Iridescent 3-vs-4 Glass & Tabla Web       (154.5 BPM 4/4 — De-mudded G4/M3 x Waxcap + polyrhythmic tabla/clave)
//
// Usage:
//   node tools/music/compose_crystal_lush.mjs --variant all

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeChord,
  buildHarmonicChart,
  realizeThemeOnChart,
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
  applyAnalogChorus,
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
  synthFoundMetalTink,
  synthFoleyTick,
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

// ---------------------------------------------------------------- SUPPLEMENTARY BRIGHT-CLEAN INSTRUMENTS

// Sparkling Bell-Tine Rhodes (clean HPF @ 240Hz + crystalline bell harmonics!)
function renderCrystalRhodes(midi, durSec, vel = 0.80, { pan = 0, bellAmt = 0.62, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.85) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = rng() * TAU, p2 = rng() * TAU, pBell = rng() * TAU, pAir = rng() * TAU;
  const tremPh = rng() * TAU;
  const hp = new Biquad('highpass', 240, 0.707);
  const relStart = Math.round(durSec * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0028);
    const rel = i > relStart ? Math.exp(-(i - relStart) / (0.30 * SR)) : 1.0;
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.44, f0 * 2.0)) / SR;
    pBell += (TAU * Math.min(SR * 0.44, f0 * 7.01)) / SR;
    pAir += (TAU * Math.min(SR * 0.44, f0 * 11.0)) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 1.35) + 0.28 * Math.sin(p2) * Math.exp(-t / 0.58);
    const tine = (Math.sin(pBell) * Math.exp(-t / 0.075) + 0.34 * Math.sin(pAir) * Math.exp(-t / 0.032)) * bellAmt * vel;
    const trem = 0.86 + 0.14 * Math.sin(TAU * 4.1 * t + tremPh);
    const y = hp.tick(Math.tanh((body + tine) * 1.15)) * atk * rel * vel * 0.54;
    outL[i] = y * pL * (0.9 + 0.1 * trem);
    outR[i] = y * pR * (1.1 - 0.1 * trem);
  }
  return [outL, outR];
}

// Sparkling Wet Liquid FM Water-Droplet (crystal air!)
function synthCrystalDroplet(midi, vel = 0.74, { bendSemis = 7, durSec = 0.090, pan = 0 } = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const fEnd = mtof(midi), fStart = mtof(midi - bendSemis);
  let phC = 0, phM = 0;
  const resBP = new SVF(clamp(fEnd * 2.1, 1100, 7400), 3.0);
  for (let i = 0; i < N; i++) {
    const t = i / SR, u = i / N;
    const env = Math.min(1, t / 0.0018) * Math.exp(-t / (durSec * 0.34)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    const f = clamp(fEnd + (fStart - fEnd) * Math.exp(-t / (durSec * 0.17)), 280, SR * 0.42);
    phM += (TAU * f * 2.0) / SR;
    phC += (TAU * f) / SR;
    const sig = Math.sin(phC + 2.0 * Math.exp(-t / 0.015) * Math.sin(phM));
    resBP.tick(sig);
    const y = Math.tanh((sig * 0.46 + resBP.bp * 0.74) * 1.2) * env * vel * 0.58;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// Rhythmic, Controlled, Punchy Sub-Bass (strictly <= 130 Hz, NEVER bloats or drowns 1-16 kHz!)
function renderTightSubTrack(N, timeChordFn, subStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(124, 0.72);
  const hp = new Biquad('highpass', 30, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = subStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    // Slight clean 2nd & 3rd harmonic presence makes sub audible on laptops/headphones at LOWER sub dB!
    const raw = Math.sin(TAU * ph) + (0.22 + 0.16 * st.drive) * Math.sin(TAU * 2 * ph) + 0.06 * st.drive * Math.sin(TAU * 3 * ph);
    if ((i & 31) === 0) lp.set(116 + 75 * st.drive, 0.72);
    const y = hp.tick(lp.tick(Math.tanh(raw * (1.14 + 0.50 * st.drive)))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// Tight Clean Sub-Drop Impact (short controlled tail so it never clouds the first 2 beats!)
function renderTightImpact(midi = 33, durSec = 0.85, vel = 0.62, rng) {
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
    const air = airBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.042) * 0.34;
    const mono = Math.tanh((sub + air) * 1.18) * vel * 0.68;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

function highpassStereoInPlace(L, R, fcHz) {
  const hpL = new Biquad('highpass', fcHz, 0.707);
  const hpR = new Biquad('highpass', fcHz, 0.707);
  for (let i = 0; i < L.length; i++) { L[i] = hpL.tick(L[i]); R[i] = hpR.tick(R[i]); }
}

// Dynamic Sidechained Wet Ducker (THE Phone-Speaker Clarity Secret!):
// Follows the fast envelope of the dry spotlight instruments & drums and ducks wet reverb/echo/grains
// while notes play, then lets the lush cathedral bloom right up into the breathing space between notes!
function computeDryDuckEnvelope(refL, refR, {
  attackMs = 4.5, releaseMs = 125, threshold = 0.08, maxDuck = 0.68,
} = {}) {
  const N = refL.length;
  const duck = new Float32Array(N);
  const atk = Math.exp(-1 / ((attackMs / 1000) * SR));
  const rel = Math.exp(-1 / ((releaseMs / 1000) * SR));
  let env = 0;
  for (let i = 0; i < N; i++) {
    const x = Math.max(Math.abs(refL[i]), Math.abs(refR[i]));
    env = x > env ? x + (env - x) * atk : x + (env - x) * rel;
    const over = clamp((env - threshold) / (threshold * 3.2), 0, 1);
    duck[i] = 1.0 - maxDuck * over;
  }
  return duck;
}

function realizeLine(chart, specs, lo = 56, hi = 84) {
  const out = realizeThemeOnChart(chart, specs, { lo, hi });
  let idx = 0;
  for (let b = 0; b < specs.length; b++) {
    for (const orig of specs[b]) {
      if (out[idx]) {
        out[idx].scoop = orig.scoop ?? 0;
        out[idx].vowelStart = orig.vowelStart ?? 'oo';
        out[idx].vowelEnd = orig.vowelEnd ?? 'ah';
      }
      idx++;
    }
  }
  return out;
}

// ---------------------------------------------------------------- FOUR CRYSTAL-LUSH COMPOSITIONS (H1..H4)

function buildSpec(vId) {
  if (vId === 'h1') {
    // H1 — CRYSTAL CATHEDRAL & DRUNK-SWING FOLEY (135.2 BPM 7/4)
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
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

    // Sparse spotlight cello: silent during busy piano Act I opener, enters as dramatic voice in Bastion & Act III crests!
    const celloSpecs = [
      [],
      [],
      [],
      [{ step: 14, dur: 11, targetMidi: 67, role: 'chord', vel: 0.78, scoop: -2 }],
      [{ step: 0, dur: 12, targetMidi: 64, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 1, dur: 7, targetMidi: 69, role: 'chord', vel: 0.90, scoop: -2 }, { step: 8, dur: 8, targetMidi: 65, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 69, role: 'chord', vel: 0.88, legato: true }, { step: 8, dur: 7, targetMidi: 71, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 10, targetMidi: 72, role: 'chord', vel: 0.92, legato: true }, { step: 16, dur: 9, targetMidi: 69, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 11, targetMidi: 74, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
    ];

    // Sparse spotlight choir: blooms ONLY in Bastion inhale, Act III peaks (leaving gaps for piano/harp!), and Victory!
    const choirSpecs = [
      [],
      [{ step: 18, dur: 9, targetMidi: 72, role: 'chord', vel: 0.56, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [],
      [],
      [],
      [{ step: 2, dur: 13, targetMidi: 76, role: 'chord', vel: 0.88, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 14, dur: 12, targetMidi: 79, role: 'chord', vel: 0.86, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 14, dur: 12, targetMidi: 79, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 80, role: 'apex', vel: 0.94, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.92, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.86, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'h1',
      filename: 'candidate_h1.wav',
      title: 'H1 — Crystal Cathedral & Drunk-Swing Foley',
      grid: '7/4',
      bpm: BPM_74,
      meter: '7/4',
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      seed: 8101,
      mode: 'cathedral_harp',
      percStyle: 'drunk_foley_74',
      chart,
      celloNotes: realizeLine(chart, celloSpecs, 57, 79),
      choirNotes: realizeLine(chart, choirSpecs, 69, 84),
      subWeight: 0.42,
      drumGain: 0.96,
      padBaseGain: 0.24, // Whisper-thin upper cloud ONLY on swells & peak bars!
      padCutAct1: 2400,
      padCutAct3: 4800,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.34,  // Crisp 1-2 repeats, zero mud pileup!
      tapeEchoWet: 0.34,
      hallDecay: 0.85,   // ~2.4s silky tail, auto-ducked behind dry hits!
      hallDamp: 8800,
      hallHp: 480,
      hallShimmer: 0.28,
      hallWet: 0.50,
      grainCount: 120,
      grainGain: 0.34,
      grainOctProb: 0.48,
      grainRevProb: 0.52,
    };
  }

  if (vId === 'h2') {
    // H2 — BREAKCORE HEAVEN HD (CHOPPED LIQUID JUNGLE, 154.5 BPM 4/4)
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

    // Sparse spotlight cello: owns Bastion + selective Act III answer bars (NEVER competes with choir!)
    const celloSpecs = [
      [], [], [], [], [], [], [], [], [],
      [{ step: 2, dur: 12, targetMidi: 69, role: 'chord', vel: 0.88, scoop: -2 }],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.92, legato: true }],
      [],
      [{ step: 0, dur: 11, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
      [],
      [{ step: 0, dur: 11, targetMidi: 71, role: 'chord', vel: 0.84, legato: true }],
      [],
      [{ step: 0, dur: 12, targetMidi: 72, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 13, targetMidi: 76, role: 'apex', vel: 0.96, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
    ];

    // Crisp breathing choir blooms ONLY on Flash downbeats (half-bar sighs with breathing space!)
    const choirSpecs = [
      [],
      [],
      [{ step: 4, dur: 11, targetMidi: 74, role: 'chord', vel: 0.72, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 9, targetMidi: 76, role: 'chord', vel: 0.74, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 9, targetMidi: 74, role: 'chord', vel: 0.74, vowelStart: 'oo', vowelEnd: 'eh' }],
      [],
      [{ step: 0, dur: 9, targetMidi: 76, role: 'chord', vel: 0.78, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [],
      [{ step: 2, dur: 13, targetMidi: 76, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 10, targetMidi: 76, role: 'chord', vel: 0.88, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 10, targetMidi: 79, role: 'chord', vel: 0.90, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 10, targetMidi: 79, role: 'apex', vel: 0.96, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 10, targetMidi: 80, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 81, role: 'apex', vel: 0.94, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'h2',
      filename: 'candidate_h2.wav',
      title: 'H2 — Breakcore Heaven HD (Chopped Jungle)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 8202,
      mode: 'breakcore_heaven',
      percStyle: 'chopped_jungle_44',
      chart,
      celloNotes: realizeLine(chart, celloSpecs, 58, 78),
      choirNotes: realizeLine(chart, choirSpecs, 69, 84),
      subWeight: 0.42,
      drumGain: 1.00,
      padBaseGain: 0.28,
      padCutAct1: 2800,
      padCutAct3: 5400,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.34,
      tapeEchoWet: 0.34,
      hallDecay: 0.86,
      hallDamp: 9000,
      hallHp: 480,
      hallShimmer: 0.30,
      hallWet: 0.50,
      grainCount: 125,
      grainGain: 0.34,
      grainOctProb: 0.50,
      grainRevProb: 0.48,
    };
  }

  if (vId === 'h3') {
    // H3 — VELVET NOCTURNE & BURIAL 2-STEP FOLEY (135.2 BPM 7/4)
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 76, voices: 4 });

    // Call-and-response spotlight cello & haunted choir (50% breathing space so piano/Rhodes/foley POP!)
    const celloSpecs = [
      [],
      [],
      [{ step: 14, dur: 10, targetMidi: 64, role: 'chord', vel: 0.80, scoop: -2 }],
      [],
      [{ step: 0, dur: 11, targetMidi: 62, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 62, role: 'chord', vel: 0.90, scoop: -2 }, { step: 8, dur: 8, targetMidi: 65, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 68, role: 'chord', vel: 0.92, legato: true }, { step: 8, dur: 7, targetMidi: 71, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 11, targetMidi: 69, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 11, targetMidi: 71, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
    ];

    const choirSpecs = [
      [{ step: 2, dur: 9, targetMidi: 64, role: 'chord', vel: 0.58, vowelStart: 'oo', vowelEnd: 'oo' }],
      [{ step: 16, dur: 10, targetMidi: 65, role: 'chord', vel: 0.66, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 14, dur: 11, targetMidi: 69, role: 'chord', vel: 0.72, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [],
      [{ step: 2, dur: 13, targetMidi: 71, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 16, dur: 10, targetMidi: 72, role: 'chord', vel: 0.86, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 16, dur: 10, targetMidi: 74, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 14, dur: 12, targetMidi: 75, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'h3',
      filename: 'candidate_h3.wav',
      title: 'H3 — Velvet Nocturne & Burial 2-Step Foley',
      grid: '7/4',
      bpm: BPM_74,
      meter: '7/4',
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      seed: 8303,
      mode: 'velvet_haunted',
      percStyle: 'burial_foley_74',
      chart,
      celloNotes: realizeLine(chart, celloSpecs, 56, 78),
      choirNotes: realizeLine(chart, choirSpecs, 62, 79),
      subWeight: 0.44,
      drumGain: 0.94,
      padBaseGain: 0.24,
      padCutAct1: 1950,
      padCutAct3: 3900,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.36,
      tapeEchoWet: 0.38,
      hallDecay: 0.86,
      hallDamp: 8200,
      hallHp: 460,
      hallShimmer: 0.24,
      hallWet: 0.52,
      grainCount: 120,
      grainGain: 0.34,
      grainOctProb: 0.36,
      grainRevProb: 0.62,
    };
  }

  // H4 — IRIDESCENT 3-VS-4 GLASS & POLYRHYTHMIC TABLA WEB (154.5 BPM 4/4)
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

  const celloSpecs = [
    [], [], [], [], [], [], [], [], [],
    [{ step: 1, dur: 14, targetMidi: 67, role: 'chord', vel: 0.86, scoop: -2 }],
    [{ step: 0, dur: 15, targetMidi: 71, role: 'chord', vel: 0.92, legato: true }],
    [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
    [],
    [{ step: 0, dur: 16, targetMidi: 74, role: 'chord', vel: 0.88, legato: true }],
    [],
    [{ step: 0, dur: 16, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.90, legato: true }],
    [{ step: 0, dur: 15, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.94, legato: true }],
    [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }],
  ];

  // Sparse spotlight choir on H4: leaves huge clean space for 3-vs-4 Waveguide Plucks, Droplets & Tabla!
  const choirSpecs = [
    [], [],
    [{ step: 4, dur: 11, targetMidi: 74, role: 'chord', vel: 0.68, vowelStart: 'oo', vowelEnd: 'ah' }],
    [], [], [], [], [], [],
    [],
    [{ step: 2, dur: 13, targetMidi: 79, role: 'chord', vel: 0.90, vowelStart: 'oo', vowelEnd: 'ah' }],
    [],
    [{ step: 0, dur: 10, targetMidi: 79, role: 'chord', vel: 0.86, vowelStart: 'oo', vowelEnd: 'ah' }],
    [],
    [{ step: 0, dur: 10, targetMidi: 81, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'eh' }],
    [{ step: 0, dur: 11, targetMidi: 79, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
    [],
    [{ step: 0, dur: 12, targetMidi: 80, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'eh' }],
    [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.92, vowelStart: 'eh', vowelEnd: 'ah' }],
    [{ step: 0, dur: 14, targetMidi: 81, role: 'apex', vel: 0.90, vowelStart: 'ah', vowelEnd: 'oo' }],
  ];

  return {
    id: 'h4',
    filename: 'candidate_h4.wav',
    title: 'H4 — Iridescent 3-vs-4 Glass & Tabla Web',
    grid: '4/4',
    bpm: BPM_44,
    meter: '4/4',
    slots: SLOTS_44,
    tInhale: T_INHALE_44,
    seed: 8404,
    mode: 'liquid_poly',
    percStyle: 'polyrhythm_tabla_44',
    chart,
    celloNotes: realizeLine(chart, celloSpecs, 58, 79),
    choirNotes: realizeLine(chart, choirSpecs, 69, 84),
    subWeight: 0.42,
    drumGain: 0.98,
    padBaseGain: 0.24,
    padCutAct1: 2600,
    padCutAct3: 5100,
    tapeEchoSteps: 3,
    tapeEchoFb: 0.34,
    tapeEchoWet: 0.34,
    hallDecay: 0.85,
    hallDamp: 8800,
    hallHp: 480,
    hallShimmer: 0.28,
    hallWet: 0.48,
    grainCount: 120,
    grainGain: 0.34,
    grainOctProb: 0.48,
    grainRevProb: 0.46,
  };
}

// ---------------------------------------------------------------- MASTER CRYSTAL-LUSH RENDER ENGINE

function renderCrystalLushVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const slots = spec.slots;
  const is74 = spec.grid === '7/4';
  const stepSecBase = is74 ? STEP_74 : STEP_44;
  const beatSec = is74 ? BEAT_74 : (BAR_44 / 4);
  const tWardenBeat = T_DROP2 - beatSec;

  const targetN = Math.round(TARGET_DURATION * SR);
  const N = targetN + Math.round(2.4 * SR);

  const melDryL = new Float32Array(N), melDryR = new Float32Array(N);
  const orchDryL = new Float32Array(N), orchDryR = new Float32Array(N);
  const hallSendL = new Float32Array(N), hallSendR = new Float32Array(N);
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);
  const drumAmbSendL = new Float32Array(N), drumAmbSendR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);

  const pitchedEvents = [];
  const kickTimes = [];
  const snapTimes = []; // Secondary crisp transient pocket for claps/snares!

  const slotAt = t => slotAtTimeIn(slots, t);
  const timeChord = t => spec.chart[slotAt(t)];

  // 1. Airy Upper-Register Liquid Juno Pad (OFF in Act I so dry instruments pop! Blooms ONLY on swells/Bastion/Act III peak!)
  const padChordAt = (t) => {
    const ch = timeChord(t);
    return { ...ch, voicing: ch.voicing.map(m => (m < 64 ? m + 12 : m)) };
  };
  const padState = (t) => {
    if (t < T_BLACK) return { gain: 0.0, cutoff: 900, res: 0.25 };
    if (t < T_DROP1) {
      const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
      return { gain: lerp(0.18, 0.72, u * u) * spec.padBaseGain, cutoff: lerp(1400, 3800, u * u), res: 0.40 };
    }
    if (t < T_BASTION) {
      // ZERO continuous pad blanket during Act I — keeps Piano/Harp/Drums 100% razor-separated on phone speakers!
      return { gain: 0.0, cutoff: 2000, res: 0.25 };
    }
    if (t < spec.tInhale) {
      return { gain: 0.56 * spec.padBaseGain, cutoff: 1850, res: 0.24 };
    }
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: lerp(0.56, 1.15, u * u) * spec.padBaseGain, cutoff: lerp(1900, 5200, u * u), res: 0.48 };
    }
    if (t < T_VICTORY) {
      // Gently rises only across the final emotional ascent (23.5s..29.8s) instead of blanketing all of Act III!
      const u = clamp((t - 22.8) / (T_VICTORY - 22.8), 0, 1);
      return { gain: lerp(0.28, 1.10, u * u) * spec.padBaseGain, cutoff: lerp(2800, 5400, u), res: 0.36 };
    }
    const dt = t - T_VICTORY;
    return { gain: 0.92 * spec.padBaseGain * Math.exp(-dt * 0.70), cutoff: 3400 * Math.exp(-dt * 0.45) + 850, res: 0.24 };
  };
  const [padL, padR] = renderLiquidJunoPad(N, padChordAt, padState, { rng });
  highpassStereoInPlace(padL, padR, 360);
  for (let i = 0; i < N; i++) {
    hallSendL[i] += padL[i] * 0.42;
    hallSendR[i] += padR[i] * 0.42;
  }

  // 2. Signature Lush Reverse Shimmer Swells & Tight Sub-Impacts at Cinematic Cuts
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderLushReverseSwell(chord, durSec, gain, rng);
    highpassStereoInPlace(sL, sR, 380);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
    mixAddStereo(hallSendL, hallSendR, Math.round((tPeak - durSec) * SR), sL, sR, 0.55);
  };
  addSwell(T_DROP1, 1.50, spec.chart[is74 ? 2 : 3], 0.76);
  addSwell(tWardenBeat, 1.40, spec.chart[is74 ? 6 : 10], 0.84);
  addSwell(T_VICTORY, 1.00, spec.chart[spec.chart.length - 1], 0.68);

  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderTightImpact(midi, 0.85, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.72);
  };
  addImpact(T_SIGIL, 33, 0.44);
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.62);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.50);
  addImpact(tWardenBeat, spec.chart[is74 ? 6 : 10].bassMidi, 0.64);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.72);
  addImpact(T_VICTORY, 33, 0.64);

  // 3. Crystal-Bright Melodic / Harmonic Acoustic-Waveguide Architecture
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesLow  = chordTonesInRange(ch, 55, 74, true); // Lifted slightly above mud zone!
    const tonesMid  = chordTonesInRange(ch, 62, 81, true);
    const tonesHigh = chordTonesInRange(ch, 69, 88, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';
    const isIntro = sl.role === 'void' || sl.role === 'intro_pre' || sl.role === 'intro_build';

    const playPiano = (tSec, midi, durSec, vel, { pan = null, brightness = 1.24, gain = 0.68, hallSend = 0.86, layer = 'piano' } = {}) => {
      const [pL, pR] = renderTapeGrandPiano(midi, durSec, vel, {
        sympatheticMidis: ch.voicing, brightness, sustainSec: 1.65, pan, tapeWow: 0.95, rng,
      });
      const idx = Math.round(tSec * SR);
      mixAddStereo(melDryL, melDryR, idx, pL, pR, gain);
      mixAddStereo(hallSendL, hallSendR, idx, pL, pR, gain * hallSend);
      pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer });
    };

    const playPluck = (tSec, midi, vel, { pan = 0, brightness = 0.98, decaySec = 1.40, gain = 0.62, hallSend = 0.94, layer = 'harp' } = {}) => {
      const [hL, hR] = renderWaveguidePluck(midi, vel, { pan, brightness, decaySec, pluckPos: 0.21, bodyMix: 0.20, rng });
      const idx = Math.round(tSec * SR);
      mixAddStereo(melDryL, melDryR, idx, hL, hR, gain);
      mixAddStereo(hallSendL, hallSendR, idx, hL, hR, gain * hallSend);
      pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer });
    };

    const playRhodes = (tSec, midi, durSec, vel, { pan = 0, gain = 0.56, hallSend = 0.86 } = {}) => {
      const [rL, rR] = renderCrystalRhodes(midi, durSec, vel, { pan, bellAmt: 0.65, rng });
      const idx = Math.round(tSec * SR);
      mixAddStereo(melDryL, melDryR, idx, rL, rR, gain);
      mixAddStereo(hallSendL, hallSendR, idx, rL, rR, gain * hallSend);
      pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer: 'rhodes' });
    };

    // ---- MODE A: H1 — CRYSTAL CATHEDRAL HARP & TAPE PIANO ----
    if (spec.mode === 'cathedral_harp') {
      if (sl.role === 'void') {
        playPiano(T_SIGIL, ch.voicing[2], 1.7, 0.74, { pan: -0.22, gain: 0.74 });
        playPluck(T_SIGIL + 0.14, ch.voicing[3] + 12, 0.78, { pan: 0.34, decaySec: 2.0, gain: 0.66 });
      } else if (sl.role === 'intro_build') {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.35, { lo: 60, hi: 86, dir: 1, vel: 0.74, gain: 0.56, brightness: 0.98, rng });
        [4, 10, 16, 20, 24].forEach((st, k) => {
          const m = tonesMid[(k * 2 + 1) % tonesMid.length];
          playPiano(sl.t0 + st * STEP_74, m, 0.95, 0.66 + 0.06 * k, { pan: lerp(-0.36, 0.36, k / 4), gain: 0.68 });
        });
      } else if (isAct1 || isAct3) {
        if (isAct3 || sIdx === 2) {
          emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, isAct3 ? 0.56 : 0.70, {
            lo: 60, hi: isAct3 ? 88 : 84, dir: (sIdx % 2 === 0 ? 1 : -1), vel: isAct3 ? 0.82 : 0.72, gain: isAct3 ? 0.62 : 0.52, brightness: 0.99, rng,
          });
        }
        const pat = sl.steps >= 28 ? [0, 3, 6, 10, 14, 16, 19, 22, 25] : [0, 3, 6, 9, 12];
        const contour = [0, 2, 4, 3, 5, 1, 3, 6, 4];
        pat.forEach((st, idx) => {
          const tNote = sl.t0 + st * STEP_74;
          if (tNote >= sl.t0 + sl.dur - 0.03) return;
          const m = tonesMid[contour[idx % contour.length] % tonesMid.length];
          const isAccent = (st === 0 || st === 16);
          playPiano(tNote, m, isAccent ? 0.85 : 0.42, isAccent ? 0.88 : 0.72, {
            pan: (idx % 2 === 0 ? -0.34 : 0.34), brightness: isAct3 ? 1.32 : 1.22, gain: isAct3 ? 0.70 : 0.64,
          });
          if ((st === 6 || st === 19 || (isAct3 && st === 25)) && tonesHigh.length) {
            const hm = tonesHigh[(idx + sIdx) % tonesHigh.length];
            playPluck(tNote + 0.012, hm, 0.78, { pan: (st === 6 ? 0.50 : -0.50), decaySec: 1.40, gain: 0.54 });
          }
        });
        // Open upper-mid chord anchor (skipping muddy bottom note!)
        ch.voicing.slice(1).forEach((m, k) => {
          playPiano(sl.t0 + k * 0.018, m, 1.15, 0.64, { pan: -0.22 + 0.20 * k, brightness: 1.12, gain: 0.38 });
        });
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.05, 1.25, {
          lo: 60, hi: 86, dir: -1, vel: 0.78, gain: 0.62, brightness: 0.96, rng,
        });
        playPiano(sl.t0 + 0.45, ch.voicing[2], 1.5, 0.72, { pan: -0.26, brightness: 1.14, gain: 0.68 });
        playPiano(sl.t0 + 1.18, ch.voicing[3], 1.3, 0.68, { pan: 0.24, brightness: 1.18, gain: 0.64 });
      } else if (isBastionInhale) {
        ch.voicing.slice(1).forEach((m, k) => {
          playPiano(sl.t0 + k * 0.04, m, 1.55, 0.70, { pan: lerp(-0.35, 0.35, k / 2), brightness: 1.18, gain: 0.52 });
        });
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.48, 0.95, {
          lo: 62, hi: 86, dir: 1, vel: 0.76, gain: 0.58, brightness: 0.98, rng,
        });
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, 1.05, {
          lo: 60, hi: 89, dir: 1, vel: 0.86, gain: 0.68, brightness: 0.99, rng,
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + 0.015 * k, m, 2.3, 0.78, { pan: lerp(-0.4, 0.4, k / 3), brightness: 1.24, gain: 0.56 });
        });
        playPiano(sl.t0 + 0.68, 81, 2.0, 0.70, { pan: 0.28, brightness: 1.28, gain: 0.56 });
      }
    }

    // ---- MODE B: H2 — BREAKCORE HEAVEN HD ----
    if (spec.mode === 'breakcore_heaven') {
      if (sl.role === 'void') {
        playPluck(T_SIGIL, ch.voicing[3] + 12, 0.80, { pan: 0.28, decaySec: 2.0, gain: 0.66 });
        playPiano(T_SIGIL + 0.12, ch.voicing[2], 1.5, 0.72, { pan: -0.24, gain: 0.64 });
      } else if (sl.role === 'intro_pre' || sl.role === 'intro_build') {
        [0, 3, 6, 8, 11, 14].forEach((st, idx) => {
          const m = tonesHigh[(idx + (sl.role === 'intro_build' ? 2 : 0)) % tonesHigh.length];
          playPluck(sl.t0 + st * STEP_44, m, 0.70 + 0.04 * idx, {
            pan: lerp(-0.56, 0.56, idx / 5), brightness: 0.99, decaySec: 1.30, gain: 0.60,
          });
        });
        ch.voicing.slice(1).forEach((m, k) => {
          playPiano(sl.t0 + k * 0.025, m, 1.3, 0.64, { pan: lerp(-0.35, 0.35, k / 2), brightness: 1.18, gain: 0.42 });
        });
      } else if (isAct1 || isAct3) {
        const isFlashBar = (sl.actIdx % 2 === 0);
        if (isFlashBar) {
          emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, isAct3 ? 0.42 : 0.50, {
            lo: 62, hi: isAct3 ? 89 : 86, dir: (sIdx % 4 === 0 ? 1 : -1), vel: isAct3 ? 0.86 : 0.76, gain: isAct3 ? 0.64 : 0.54, brightness: 0.99, rng,
          });
        }
        const steps = isAct3 ? [0, 3, 6, 8, 10, 12, 14] : [0, 3, 6, 10, 12];
        const shape = isAct3 ? [4, 6, 5, 7, 6, 8, 5] : [2, 4, 3, 5, 4];
        steps.forEach((st, idx) => {
          const tNote = sl.t0 + st * STEP_44;
          if (tNote >= sl.t0 + sl.dur - 0.03) return;
          const mH = tonesHigh[shape[idx % shape.length] % tonesHigh.length];
          playPluck(tNote, mH, (st === 0 || st === 8) ? 0.88 : 0.74, {
            pan: (idx % 2 === 0 ? -0.48 : 0.48), brightness: 0.99, decaySec: 1.25, gain: isAct3 ? 0.60 : 0.52,
          });
          if (st === 0 || st === 6 || st === 12) {
            const mP = tonesMid[(shape[idx % shape.length]) % tonesMid.length];
            playPiano(tNote, mP, 0.60, 0.80, { pan: (st === 6 ? 0.25 : -0.25), brightness: 1.28, gain: 0.58 });
          }
        });
        if (isFlashBar) {
          ch.voicing.slice(1).forEach((m, k) => {
            playPiano(sl.t0 + k * 0.015, m, 1.2, 0.74, { pan: lerp(-0.32, 0.32, k / 2), brightness: 1.22, gain: 0.40 });
          });
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.20, {
          lo: 62, hi: 88, dir: -1, vel: 0.80, gain: 0.64, brightness: 0.96, rng,
        });
        playPiano(sl.t0 + 0.60, ch.voicing[3], 1.4, 0.72, { pan: -0.22, brightness: 1.20, gain: 0.62 });
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.35, 0.90, {
          lo: 62, hi: 88, dir: 1, vel: 0.82, gain: 0.62, brightness: 0.99, rng,
        });
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 0.95, {
          lo: 60, hi: 90, dir: 1, vel: 0.90, gain: 0.72, brightness: 1.00, rng,
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.016, m, 2.4, 0.84, { pan: lerp(-0.42, 0.42, k / 3), brightness: 1.26, gain: 0.60 });
        });
        playPluck(sl.t0 + 0.55, 81, 0.80, { pan: 0.30, brightness: 0.99, decaySec: 2.1, gain: 0.60 });
      }
    }

    // ---- MODE C: H3 — VELVET NOCTURNE & BURIAL FOLEY ----
    if (spec.mode === 'velvet_haunted') {
      if (sl.role === 'void') {
        playPiano(T_SIGIL, ch.voicing[2], 1.7, 0.76, { pan: -0.28, brightness: 1.12, gain: 0.76 });
        playPiano(T_SIGIL + 0.32, ch.voicing[3], 1.5, 0.68, { pan: 0.32, brightness: 1.16, gain: 0.66 });
      } else if (sl.role === 'intro_build') {
        ch.voicing.slice(1).forEach((m, k) => {
          playRhodes(sl.t0 + k * 0.04, m, 2.0, 0.72, { pan: lerp(-0.45, 0.45, k / 2), gain: 0.50 });
        });
        [6, 12, 18, 22].forEach((st, idx) => {
          const m = tonesLow[(idx * 2 + 2) % tonesLow.length];
          playPiano(sl.t0 + st * STEP_74, m, 0.90, 0.72, { pan: idx % 2 === 0 ? -0.35 : 0.35, brightness: 1.16, gain: 0.70 });
        });
      } else if (isAct1 || isAct3) {
        ch.voicing.slice(1).forEach((m, k) => {
          playRhodes(sl.t0 + k * 0.022, m, 1.35, isAct3 ? 0.78 : 0.68, { pan: lerp(-0.48, 0.48, k / 2), gain: isAct3 ? 0.50 : 0.44 });
        });
        const pat = sl.steps >= 28 ? [0, 6, 12, 16, 22] : [0, 5, 10];
        pat.forEach((st, idx) => {
          const tNote = sl.t0 + st * STEP_74;
          if (tNote >= sl.t0 + sl.dur - 0.04) return;
          const pool = isAct3 ? tonesMid : tonesLow;
          const m = pool[(idx * 2 + sIdx) % pool.length];
          playPiano(tNote, m, 0.80, isAct3 ? 0.86 : 0.76, {
            pan: (idx % 2 === 0 ? -0.38 : 0.38), brightness: isAct3 ? 1.28 : 1.16, gain: 0.70,
          });
        });
        if (isAct3 && (sIdx === 8 || sIdx === 9 || sIdx === 10)) {
          emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.03, 0.65, {
            lo: 58, hi: 84, dir: (sIdx === 9 ? 1 : -1), vel: 0.78, gain: 0.56, brightness: 0.94, rng,
          });
        }
      } else if (isBastionFloat) {
        playPiano(sl.t0 + 0.05, ch.voicing[2], 1.7, 0.76, { pan: -0.34, brightness: 1.12, gain: 0.74 });
        playPiano(sl.t0 + 0.58, ch.voicing[3], 1.6, 0.72, { pan: 0.38, brightness: 1.18, gain: 0.70 });
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.92, 0.95, {
          lo: 58, hi: 82, dir: -1, vel: 0.68, gain: 0.50, brightness: 0.92, rng,
        });
      } else if (isBastionInhale) {
        ch.voicing.slice(1).forEach((m, k) => {
          playRhodes(sl.t0 + k * 0.035, m, 1.6, 0.78, { pan: lerp(-0.45, 0.45, k / 2), gain: 0.54 });
        });
        playPiano(sl.t0 + 0.62, ch.voicing[3] + 12, 1.2, 0.74, { pan: 0.25, brightness: 1.20, gain: 0.60 });
      } else if (isOutro) {
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.025, m, 2.4, 0.80, { pan: lerp(-0.42, 0.42, k / 3), brightness: 1.22, gain: 0.62 });
          playRhodes(sl.t0 + 0.04 + k * 0.025, m, 2.3, 0.72, { pan: lerp(0.42, -0.42, k / 3), gain: 0.46 });
        });
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.14, 1.05, {
          lo: 60, hi: 86, dir: 1, vel: 0.78, gain: 0.58, brightness: 0.96, rng,
        });
      }
    }

    // ---- MODE D: H4 — IRIDESCENT 3-VS-4 GLASS & TABLA WEB ----
    if (spec.mode === 'liquid_poly') {
      const addDroplet = (tSec, midi, vel, pan) => {
        const [dL, dR] = synthCrystalDroplet(midi, vel, { bendSemis: 7, durSec: 0.092, pan });
        const idx = Math.round(tSec * SR);
        mixAddStereo(melDryL, melDryR, idx, dL, dR, 0.60);
        mixAddStereo(hallSendL, hallSendR, idx, dL, dR, 0.84);
        pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer: 'droplet' });
      };

      if (sl.role === 'void') {
        playPluck(T_SIGIL, ch.voicing[2] + 12, 0.80, { pan: -0.34, decaySec: 1.8, gain: 0.64 });
        addDroplet(T_SIGIL + 0.28, ch.voicing[3] + 12, 0.78, 0.42);
      } else if (isIntro || isAct1 || isAct3) {
        const barPhase = (sIdx * 16) % 3;
        for (let st = (3 - barPhase) % 3; st < sl.steps; st += 3) {
          const tNote = sl.t0 + st * STEP_44;
          if (tNote >= sl.t0 + sl.dur - 0.025) break;
          const seqIdx = Math.floor((sIdx * 16 + st) / 3);
          const pool = isAct3 ? tonesHigh : tonesMid;
          const m = pool[(seqIdx * 2 + (seqIdx % 3 === 0 ? 1 : 0)) % pool.length];
          const pan = Math.sin(seqIdx * 1.15) * 0.66;
          const vel = (st === 0 ? 0.88 : (seqIdx % 3 === 0 ? 0.80 : 0.70));
          playPluck(tNote, m, vel, {
            pan, brightness: isAct3 ? 0.99 : 0.94, decaySec: isAct3 ? 1.30 : 1.15, gain: isAct3 ? 0.60 : 0.54,
          });
          if (seqIdx % 3 === 2 && !isIntro) {
            const dm = tonesHigh[(seqIdx + 2) % tonesHigh.length];
            addDroplet(tNote + STEP_44 * 1.5, dm, isAct3 ? 0.80 : 0.68, -pan * 0.85);
          }
        }
        if ((isAct1 || isAct3) && sl.actIdx % 2 === 0) {
          ch.voicing.slice(1).forEach((m, k) => {
            playPiano(sl.t0 + k * 0.018, m, 1.35, isAct3 ? 0.80 : 0.70, { pan: lerp(-0.34, 0.34, k / 2), brightness: 1.24, gain: 0.50 });
          });
          if (isAct3) {
            emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, 0.45, {
              lo: 62, hi: 88, dir: 1, vel: 0.78, gain: 0.54, brightness: 0.99, rng,
            });
          }
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.05, 1.15, {
          lo: 60, hi: 86, dir: -1, vel: 0.78, gain: 0.62, brightness: 0.96, rng,
        });
        addDroplet(sl.t0 + 0.82, tonesHigh[tonesHigh.length - 1], 0.76, 0.48);
        playPiano(sl.t0 + 0.52, ch.voicing[2], 1.4, 0.70, { pan: -0.25, brightness: 1.18, gain: 0.60 });
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.32, 0.95, {
          lo: 62, hi: 88, dir: 1, vel: 0.80, gain: 0.62, brightness: 0.99, rng,
        });
        addDroplet(tWardenBeat - 0.06, tonesHigh[tonesHigh.length - 2], 0.82, -0.35);
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 0.98, {
          lo: 60, hi: 89, dir: 1, vel: 0.88, gain: 0.68, brightness: 1.00, rng,
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.016, m, 2.3, 0.80, { pan: lerp(-0.38, 0.38, k / 3), brightness: 1.24, gain: 0.56 });
        });
        addDroplet(sl.t0 + 0.56, 81, 0.76, 0.38);
      }
    }
  }

  // 4. 4 Ritual Node Shimmer Plucks (exact trailer frames!)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 69, 88, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [hL, hR] = renderWaveguidePluck(m, 0.90, { pan: lerp(-0.48, 0.48, idx / 3), brightness: 0.99, decaySec: 1.15, rng });
    mixAddStereo(melDryL, melDryR, Math.round(tNode * SR), hL, hR, 0.66);
    mixAddStereo(hallSendL, hallSendR, Math.round(tNode * SR), hL, hR, 0.92);
    pitchedEvents.push({ bar: slots.length - 2, step: idx * 3, m, layer: 'ritual_node' });
  });

  // 5. Expressive Weeping Cello + Morphing Ethereal Choir (Cleanly High-Passed!)
  for (const n of spec.celloNotes) {
    const sl = slots[n.bar];
    const t0 = sl.t0 + n.step * sl.stepSec;
    const dur = Math.max(0.28, n.dur * sl.stepSec);
    const [cL, cR] = renderLushCelloNote(n.m, dur, n.vel, {
      glideFrom: n.glideFrom, scoopSemis: n.scoop ?? 0, pan: -0.14, pressure: 0.64,
      attackSec: n.glideFrom ? 0.08 : 0.15, releaseSec: 0.68, rng,
    });
    const idx = Math.round(t0 * SR);
    const g = sl.role === 'bastion_float' ? 0.90 : 0.78;
    mixAddStereo(orchDryL, orchDryR, idx, cL, cR, g);
    mixAddStereo(hallSendL, hallSendR, idx, cL, cR, g * 0.95);
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'melody' });
  }

  for (const n of spec.choirNotes) {
    const sl = slots[n.bar];
    const t0 = sl.t0 + n.step * sl.stepSec;
    const dur = Math.max(0.45, n.dur * sl.stepSec);
    const [vL, vR] = renderLushVocalNote(n.m, dur, n.vel, {
      vowelStart: n.vowelStart ?? 'oo', vowelEnd: n.vowelEnd ?? 'ah',
      pan: 0.14, attackSec: 0.22, releaseSec: 0.84, rng,
    });
    const idx = Math.round(t0 * SR);
    const g = (sl.role === 'act3' || sl.role === 'act3_nodes' || sl.role === 'bastion_inhale') ? 0.76 : 0.62;
    mixAddStereo(orchDryL, orchDryR, idx, vL, vR, g);
    mixAddStereo(hallSendL, hallSendR, idx, vL, vR, g * 1.15);
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'choir' });
  }

  // 6. DYNAMIC AUTO-DUCKED CRYSTAL-WET SPATIAL FX CHAIN (PHONE-SPEAKER MONO PROOF!)
  highpassStereoInPlace(melDryL, melDryR, 230);
  highpassStereoInPlace(orchDryL, orchDryR, 250);

  //   a) Bright High-Passed Analog Tape Echo (separated into pure tail so we can auto-duck it behind dry attacks!)
  const echoDelaySamp = Math.round(spec.tapeEchoSteps * stepSecBase * SR);
  const [melWithEchoL, melWithEchoR] = applyWetTapeEcho(melDryL, melDryR, echoDelaySamp, {
    feedback: spec.tapeEchoFb, wet: spec.tapeEchoWet, dampHz: 7200, hpHz: 460, flutterDepthSamp: 4.8, flutterHz: 1.38,
  });
  const echoTailL = new Float32Array(N), echoTailR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    echoTailL[i] = melWithEchoL[i] - melDryL[i];
    echoTailR[i] = melWithEchoR[i] - melDryR[i];
  }

  //   b) Sparkling Granular Micro-Cloud (HPF 560 Hz -> crystal dust ONLY in breathing gaps!)
  const [grainL, grainR] = renderGranularCloud(melDryL, melDryR, {
    grainCount: spec.grainCount, minMs: 85, maxMs: 200,
    octaveProb: spec.grainOctProb, reverseProb: spec.grainRevProb,
    spreadSec: 0.38, wetGain: spec.grainGain, rng,
  });
  highpassStereoInPlace(grainL, grainR, 560);

  //   c) KEEP CELLO & CHOIR PHASE-COHERENT (NO phase-smearing stereo chorus on lead voices -> crystal-clear in mono!)
  const orchWetL = orchDryL, orchWetR = orchDryR;

  for (let i = 0; i < N; i++) {
    hallSendL[i] += echoTailL[i] * 0.45 + grainL[i] * 0.55;
    hallSendR[i] += echoTailR[i] * 0.45 + grainR[i] * 0.55;
  }

  //   d) 8-Channel Modulated Hadamard FDN Shimmer Hall with 52ms Pre-Delay (dry attacks finish 100% BEFORE bloom!)
  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: spec.hallHp,
    preDelayMs: 52, shimmerMix: spec.hallShimmer, modDepth: 10.5,
  });

  //   e) DYNAMIC WET AUTO-DUCKING: Whenever dry instruments sing, reverb/echo/grains step back -7 to -9 dB,
  //      then bloom gorgeously right into every gap & pause! Zero mush even on a mono phone speaker!
  const dryRefL = new Float32Array(N), dryRefR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dryRefL[i] = melDryL[i] + orchWetL[i];
    dryRefR[i] = melDryR[i] + orchWetR[i];
  }
  const wetDuck = computeDryDuckEnvelope(dryRefL, dryRefR, {
    attackMs: 4.5, releaseMs: 120, threshold: 0.065, maxDuck: 0.68,
  });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const wd = wetDuck[i];
    musicL[i] = melDryL[i] * 1.06 + orchWetL[i] * 1.02 + padL[i] * (0.45 + 0.55 * wd)
      + (echoTailL[i] * 0.92 + grainL[i] * 0.72 + hallL[i] * spec.hallWet) * wd;
    musicR[i] = melDryR[i] * 1.06 + orchWetR[i] * 1.02 + padR[i] * (0.45 + 0.55 * wd)
      + (echoTailR[i] * 0.92 + grainR[i] * 0.72 + hallR[i] * spec.hallWet) * wd;
  }

  // 7. REFURBISHED NON-SQUARE ORGANIC PERCUSSION ENGINE (FOUR COMPLETELY DISTINCT GROOVES!)
  const emitKick = (tSec, vel, opts = {}) => {
    if (tSec < 0 || tSec >= TARGET_DURATION) return;
    if (!opts.ghost) kickTimes.push(tSec);
    const k = synthOrganicKick(vel, { ...opts, rng });
    mixAdd(drumDryL, drumDryR, Math.round(tSec * SR), k, null, 0.96, 0);
  };
  const emitSnare = (tSec, vel, opts = {}, ambSend = 0.24) => {
    if (tSec < 0 || tSec >= TARGET_DURATION) return;
    if (opts.style !== 'ghost' && opts.style !== 'brush') snapTimes.push(tSec);
    const [sL, sR] = synthModalSnare(vel, { ...opts, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.92);
    if (ambSend > 0) mixAddStereo(drumAmbSendL, drumAmbSendR, idx, sL, sR, ambSend);
  };
  const emitClap = (tSec, vel, opts = {}, ambSend = 0.36) => {
    if (tSec < 0 || tSec >= TARGET_DURATION) return;
    snapTimes.push(tSec);
    const [cL, cR] = synthMultiTapClap(vel, { ...opts, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, cL, cR, 0.92);
    if (ambSend > 0) mixAddStereo(drumAmbSendL, drumAmbSendR, idx, cL, cR, ambSend);
  };
  const emitAirSuck = (tTarget, vel, durSec = 0.135, pan = 0) => {
    const tStart = tTarget - durSec - 0.004;
    if (tStart < 0) return;
    const [aL, aR] = synthReverseAirSuck(vel, { durSec, pan, fc: 6600, rng });
    mixAddStereo(drumDryL, drumDryR, Math.round(tStart * SR), aL, aR, 0.82);
  };
  const emitWood = (tSec, midi, vel, pan = 0, ambSend = 0.28) => {
    const [wL, wR] = synthFoleyWood(vel, { midi, pan, hollow: 0.55, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, wL, wR, 0.84);
    if (ambSend > 0) mixAddStereo(drumAmbSendL, drumAmbSendR, idx, wL, wR, ambSend);
  };
  const emitShaker = (tSec, vel, accent = false, pan = 0.24) => {
    const [shL, shR] = synthOrganicShaker(vel, { accent, pan, bright: 1.05, rng });
    mixAddStereo(drumDryL, drumDryR, Math.round(tSec * SR), shL, shR, 0.78);
  };
  const emitTink = (tSec, vel, baseHz = 3600, pan = -0.35) => {
    const [tL, tR] = synthFoundMetalTink(vel, { baseHz, pan, decaySec: 0.10, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, tL, tR, 0.74);
    mixAddStereo(drumAmbSendL, drumAmbSendR, idx, tL, tR, 0.42);
  };
  const emitTick = (tSec, vel, pan = 0, fc = 7200) => {
    const [fL, fR] = synthFoleyTick(vel, { pan, fc, rng });
    mixAddStereo(drumDryL, drumDryR, Math.round(tSec * SR), fL, fR, 0.74);
  };
  const emitTabla = (tSec, midi, vel, { slap = false, bendUp = false, pan = 0 } = {}) => {
    const [tbL, tbR] = synthOrganicTabla(midi, vel, { slap, bendUp, pan, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, tbL, tbR, 0.80);
    mixAddStereo(drumAmbSendL, drumAmbSendR, idx, tbL, tbR, 0.22);
  };
  const emitRide = (tSec, vel, bell = false, pan = -0.30) => {
    const [rL, rR] = synthSilkyRide(vel, { bell, pan, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, rL, rR, 0.72);
    mixAddStereo(drumAmbSendL, drumAmbSendR, idx, rL, rR, 0.22);
  };

  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const drums = tunedDrumMidis(ch);
    const barEnd = sl.t0 + sl.dur - 0.015;
    const tAt = (st, microMs = 0) => sl.t0 + st * stepSecBase + microMs / 1000;

    // ZERO drums in Dark Bastion Lull, Bastion Inhale, or Victory Outro!
    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') {
      // Subtle organic foley-breath anticipation in intro_build right before Flash #1
      if (sl.role === 'intro_build') {
        const preEnd = sl.t0 + sl.dur;
        emitAirSuck(preEnd, 0.62, 0.22, 0);
        if (is74) {
          emitWood(tAt(18, -6), drums.hi + 12, 0.44, -0.40);
          emitTick(tAt(21.5, 8), 0.46, 0.36, 7800);
          emitWood(tAt(24, 4), drums.mid + 12, 0.56, 0.28);
          emitShaker(tAt(26, -4), 0.52, true, -0.22);
        } else {
          emitTick(tAt(10, 6), 0.44, -0.34, 8200);
          emitWood(tAt(12.5, -5), drums.hi + 12, 0.52, 0.32);
          emitSnare(tAt(14.5, 0), 0.52, { style: 'ghost', pitchSemis: 2, pan: -0.22 }, 0.30);
          emitSnare(tAt(15.25, 0), 0.62, { style: 'ghost', pitchSemis: 4, pan: 0.22 }, 0.30);
        }
      }
      continue;
    }

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isNodesBar = sl.role === 'act3_nodes';
    const isEndAct1 = is74 ? (sIdx === 4) : (sIdx === 8);
    const pIdx = sl.actIdx ?? 0; // Evolving multi-bar phrase index!

    // ---- PERC STYLE 1 (H1): DRUNK-SWING ORGANIC BROKEN-BEAT FOLEY IN 7/4 ----
    if (spec.percStyle === 'drunk_foley_74') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 22.0 : sl.steps);
      // Evolving asymmetrical kicks (skipping square downbeats, using human ghost kicks!)
      const kList = (pIdx % 3 === 0)
        ? [[0, 1.00, 0, false], [10.5, 0.72, 1.0, true], [11.5, 0.88, -0.5, false], [16, 0.94, 0, false], [23.5, 0.80, 0.5, false]]
        : (pIdx % 3 === 1)
          ? [[0, 1.00, 0, false], [5.5, 0.68, 1.5, true], [15.5, 0.66, 0.5, true], [16.5, 0.92, 0, false], [22, 0.84, -0.4, false]]
          : [[0, 1.02, 0, false], [6.5, 0.82, -0.3, false], [13.5, 0.72, 1.2, true], [16, 0.92, 0, false]]; // Bar 2 opens negative space!
      for (const [st, v, p, g] of kList) {
        if (st >= lim) continue;
        emitKick(tAt(st, g ? -8 : 0), v * (isClimax ? 1.04 : 0.94), { pitchSemis: p, ghost: g, tight: true });
      }

      // Displaced laid-back (+13ms) multi-tap claps & modal rimshots pulled by reverse air-sucks!
      const mainHits = (pIdx % 2 === 0)
        ? [[6, 'clap', 0.94, 14, true], [19.5, 'rim', 0.92, 10, true]]
        : [[4, 'rim', 0.90, 12, false], [12.5, 'clap', 0.94, 16, true], [22, 'rim', 0.88, 11, false]];
      for (const [st, kind, v, ms, suck] of mainHits) {
        if (st >= lim) continue;
        const th = tAt(st, ms);
        if (suck) emitAirSuck(th, isClimax ? 0.64 : 0.50, 0.145, kind === 'clap' ? 0.16 : -0.18);
        if (kind === 'clap') emitClap(th, v * (isClimax ? 1.05 : 0.92), { snapMix: 0.55, pan: 0.10 }, 0.38);
        else emitSnare(th, v * (isClimax ? 1.04 : 0.92), { style: 'rimshot', pitchSemis: isClimax ? 1.2 : 0, pan: -0.10 }, 0.30);
      }

      // Tumbling organic triplet/32nd ghost-brush drags (human jazz-tech pocket!)
      const drags = isClimax
        ? [[13.0, 0.52, -1], [13.7, 0.64, 0.5], [14.4, 0.74, 2.0], [25.0, 0.56, 0], [25.65, 0.68, 2.2], [26.3, 0.78, 4.0]]
        : [[13.2, 0.48, 0], [14.0, 0.60, 1.5], [24.8, 0.52, 0.5], [25.6, 0.64, 2.5]];
      for (const [st, v, p] of drags) {
        if (st >= lim) continue;
        emitSnare(tAt(st, -6 + rng() * 10), v, { style: 'ghost', pitchSemis: p, pan: (rng() * 2 - 1) * 0.34 }, 0.22);
      }

      // Organic wrist-motion shakers + hollow birch wood + glass/metal foley (NO robotic 16th hats!)
      const foleyGrid = [2.2, 5.0, 8.5, 11.2, 15.0, 17.8, 21.3, 24.4, 26.8];
      foleyGrid.forEach((st, idx) => {
        if (st >= lim) return;
        const th = tAt(st, (idx % 2 === 1 ? 14 : -5) + (rng() - 0.5) * 6);
        if (idx % 3 === 0) emitShaker(th, isClimax ? 0.76 : 0.62, idx % 6 === 0, idx % 2 === 0 ? 0.34 : -0.34);
        else if (idx % 3 === 1) emitWood(th, (idx % 2 === 0 ? drums.hi : drums.mid) + 12, isClimax ? 0.68 : 0.56, idx % 2 === 0 ? -0.44 : 0.44);
        else emitTink(th, isClimax ? 0.58 : 0.46, 3200 + (idx % 4) * 950, idx % 2 === 0 ? 0.48 : -0.48);
      });
      // Silky jazz ride breathing asymmetrically in Act III
      if (isClimax) {
        [0, 6, 10, 16, 20, 25].forEach((st, idx) => {
          if (st >= lim) return;
          emitRide(tAt(st, idx % 2 === 1 ? 10 : 0), idx === 0 ? 0.78 : 0.58, idx === 0 || st === 16, -0.32);
        });
      }
      // Dramatic pre-Bastion reverse-sucked rim-clap breath!
      if (isEndAct1) {
        const tBreath = tAt(23.5, 12);
        emitAirSuck(tBreath, 0.66, 0.19, 0);
        emitClap(tBreath, 0.92, { snapMix: 0.65, pan: 0 }, 0.55);
      }
    }

    // ---- PERC STYLE 2 (H2): AUTHENTIC CHOPPED LIQUID JUNGLE / UKG 2-STEP IN 4/4 ----
    if (spec.percStyle === 'chopped_jungle_44') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 12.5 : sl.steps);
      const phrase = pIdx % 4;

      if (phrase === 0) {
        // Bar A: Elastic UKG 2-step + pitched jungle chops!
        emitKick(tAt(0), 1.04, { tight: true });
        emitKick(tAt(9.5, -5), 0.72, { ghost: true, pitchSemis: 1 });
        emitKick(tAt(10.5, 4), 0.96, { tight: true });
        emitAirSuck(tAt(4, 8), 0.54, 0.12, 0.14);
        emitSnare(tAt(4, 8), 0.98, { style: 'jungle_chop', pitchSemis: 0, pan: -0.06 }, 0.30);
        emitSnare(tAt(7, 11), 0.60, { style: 'ghost', pitchSemis: 2.0, pan: 0.24 }, 0.20);
        emitSnare(tAt(13.5, 9), 0.96, { style: 'rimshot', pitchSemis: 1.5, pan: 0.12 }, 0.34); // Displaced off beat 4!
      } else if (phrase === 1) {
        // Bar B: Pitched triplet jungle-snare tumble answering Bar A!
        emitKick(tAt(0), 1.02, { tight: true });
        emitKick(tAt(6, 5), 0.86, { tight: true });
        emitClap(tAt(4, 10), 0.94, { snapMix: 0.60, pan: 0.08 }, 0.36);
        emitSnare(tAt(9, 8), 0.62, { style: 'ghost', pitchSemis: 1.5, pan: -0.26 }, 0.20);
        // Climbing triplet Akai break-chop flurry!
        [[11.5, 0.68, 1.5, -0.28], [12.17, 0.78, 3.2, 0.24], [12.83, 0.88, 5.0, -0.18], [13.5, 1.02, 2.0, 0.10]].forEach(([st, v, p, pan]) => {
          if (st < lim) emitSnare(tAt(st), v, { style: 'jungle_chop', pitchSemis: p, pan }, 0.28);
        });
      } else if (phrase === 2) {
        // Bar C: Heavyweight halftime pocket -> sudden 32nd breakbeat burst!
        emitKick(tAt(0), 1.06, { tight: false, pitchSemis: -0.5 });
        emitKick(tAt(3, 6), 0.66, { ghost: true });
        emitAirSuck(tAt(8, 10), 0.68, 0.16, 0);
        emitClap(tAt(8, 10), 0.98, { snapMix: 0.70 }, 0.42);
        emitSnare(tAt(8, 6), 0.96, { style: 'jungle_chop', pitchSemis: -1.0 }, 0.32);
        if (isClimax) {
          [[11.0, 0.66, 0], [12.0, 0.84, 2], [12.5, 0.72, 3], [13.5, 0.88, 4.5], [14.25, 0.76, 6], [15.0, 0.94, 3]].forEach(([st, v, p], k) => {
            if (st < lim) emitSnare(tAt(st), v, { style: 'jungle_chop', pitchSemis: p, pan: k % 2 === 0 ? -0.28 : 0.28 }, 0.24);
          });
        } else {
          emitKick(tAt(11.5), 0.86, { tight: true });
          emitSnare(tAt(14, 8), 0.90, { style: 'rimshot', pitchSemis: 2 }, 0.32);
        }
      } else {
        // Bar D: Crisp syncopated jungle skip + stutter-breath into next Flash!
        emitKick(tAt(0), 1.02, { tight: true });
        emitKick(tAt(10, 4), 0.92, { tight: true });
        emitSnare(tAt(4, 8), 0.96, { style: 'jungle_chop', pitchSemis: 1.0 }, 0.30);
        emitSnare(tAt(7, 10), 0.64, { style: 'ghost', pitchSemis: 3.0, pan: -0.22 }, 0.22);
        if (12 < lim) {
          emitAirSuck(tAt(12, 6), 0.60, 0.13, 0);
          emitSnare(tAt(12, 6), 1.02, { style: 'jungle_chop', pitchSemis: 2.5 }, 0.36);
        }
        if (14.5 < lim) emitSnare(tAt(14.5), 0.80, { style: 'jungle_chop', pitchSemis: 5.5, pan: 0.26 }, 0.28);
      }

      // Organic swung wrist-shakers + crisp foley ticks + silky ride splashes (zero flat 16th hats!)
      [2, 5.5, 6.5, 10, 14.5].forEach((st, idx) => {
        if (st >= lim) return;
        const th = tAt(st, idx % 2 === 1 ? 11 : -4);
        if (idx % 2 === 0) emitShaker(th, isClimax ? 0.78 : 0.62, idx === 0, idx % 4 === 0 ? 0.32 : -0.32);
        else emitTick(th, isClimax ? 0.66 : 0.52, idx % 3 === 0 ? -0.38 : 0.38, 8600);
      });
      if (isClimax) {
        [0, 2, 6, 10, 14].forEach((st, idx) => {
          if (st >= lim) return;
          emitRide(tAt(st, idx % 2 === 1 ? 8 : 0), st === 0 ? 0.80 : 0.60, st === 0, -0.30);
        });
      }
      if (isEndAct1) {
        emitAirSuck(tAt(12.5, 8), 0.64, 0.17, 0);
        emitClap(tAt(12.5, 8), 0.92, { snapMix: 0.62 }, 0.50);
      }
    }

    // ---- PERC STYLE 3 (H3): BURIAL x FOUR TET UNQUANTIZED FOLEY-GARAGE IN 7/4 ----
    if (spec.percStyle === 'burial_foley_74') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 22.0 : sl.steps);
      // Spacious deep kicks with breathing negative space!
      const kList = (pIdx % 2 === 0)
        ? [[0, 1.00, -0.6, false], [10.5, 0.86, 0, false], [19, 0.92, -0.4, false]]
        : [[0, 1.00, -0.6, false], [6.5, 0.66, 1.0, true], [15.5, 0.88, 0, false], [24.5, 0.76, -0.4, false]];
      for (const [st, v, p, g] of kList) {
        if (st >= lim) continue;
        emitKick(tAt(st, g ? -7 : 4), v * (isClimax ? 1.04 : 0.94), { pitchSemis: p, ghost: g, woody: 0.65 });
      }

      // Signature Burial extra-laid-back (+18ms!) multi-tap stereo claps with long 165ms reverse air-sucks!
      const claps = (pIdx % 2 === 0) ? [6.0, 20.5] : [5.0, 16.5];
      for (const st of claps) {
        if (st >= lim) continue;
        const th = tAt(st, 18); // Deeply swung late in the pocket!
        emitAirSuck(th, isClimax ? 0.68 : 0.56, 0.165, -0.14);
        emitClap(th, isClimax ? 0.98 : 0.86, { snapMix: 0.72, pitchSemis: -1.5, pan: 0.08 }, 0.48);
      }

      // Loose unquantized vinyl/lighter-flick foley ticks & hollow wood knocks skittering in stereo!
      const foley = [2.3, 4.1, 8.7, 12.4, 14.1, 17.6, 22.2, 25.4];
      foley.forEach((st, idx) => {
        if (st >= lim) return;
        const jitter = (rng() - 0.5) * 14 + (idx % 2 === 1 ? 12 : -4);
        const th = tAt(st, jitter);
        if (idx % 4 === 0) emitTick(th, 0.64, -0.48, 6200 + idx * 450);
        else if (idx % 4 === 1) emitShaker(th, 0.64, idx === 1, 0.42);
        else if (idx % 4 === 2) emitWood(th, drums.mid + 12, 0.60, -0.34, 0.34);
        else emitTink(th, 0.52, 2900 + idx * 480, 0.52);
      });

      // Pitch-bending organic tabla accents weaving through the dark groove!
      [[3.5, 'lo', false, -0.30], [13.5, 'mid', true, 0.36], [23.0, 'hi', false, -0.36]].forEach(([st, w, bend, pan]) => {
        if (st >= lim) return;
        const m = w === 'lo' ? drums.lo : (w === 'hi' ? drums.hi : drums.mid);
        emitTabla(tAt(st, 8), m, isClimax ? 0.78 : 0.64, { slap: w === 'hi', bendUp: bend, pan });
      });

      // Soft brushed ghost-snare drags in Act III
      if (isClimax) {
        [9.0, 14.5, 25.0].forEach((st, idx) => {
          if (st < lim) emitSnare(tAt(st, 6), 0.64, { style: 'brush', pan: idx % 2 === 0 ? -0.26 : 0.26 }, 0.34);
        });
      }
      if (isEndAct1) {
        const tB = tAt(23.0, 16);
        emitAirSuck(tB, 0.68, 0.20, 0);
        emitClap(tB, 0.90, { snapMix: 0.75, pitchSemis: -1.5 }, 0.56);
      }
    }

    // ---- PERC STYLE 4 (H4): INTERLOCKING 3-VS-4 TABLA, BAMBOO CLAVE & BROKEN-BEAT IN 4/4 ----
    if (spec.percStyle === 'polyrhythm_tabla_44') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 12.5 : sl.steps);
      const phrase = pIdx % 4;

      // Continuous 3-against-4 orbiting acoustic tabla + bamboo clave + glass tink web!
      const barPhase = (sIdx * 16) % 3;
      for (let st = (3 - barPhase) % 3; st < lim; st += 3) {
        const seqIdx = Math.floor((sIdx * 16 + st) / 3);
        const th = tAt(st, (seqIdx % 2 === 1 ? 9 : -3));
        const pan = Math.sin(seqIdx * 1.25) * 0.60;
        if (seqIdx % 3 === 0) {
          emitTabla(th, drums.lo, isClimax ? 0.84 : 0.72, { bendUp: true, pan });
        } else if (seqIdx % 3 === 1) {
          emitWood(th, drums.hi + 12, isClimax ? 0.74 : 0.62, -pan, 0.30);
        } else {
          emitTabla(th, drums.hi, isClimax ? 0.78 : 0.66, { slap: true, pan });
          if (isClimax) emitTink(th + 0.008, 0.52, 4100 + (seqIdx % 4) * 700, -pan * 0.9);
        }
      }

      // Elastic non-square club kick + displaced rim-clap alternating across 4-bar phrases!
      if (phrase % 2 === 0) {
        emitKick(tAt(0), 1.02, { tight: true });
        emitKick(tAt(6, 5), 0.84, { tight: true });
        emitKick(tAt(10.5, 4), 0.90, { tight: true });
        emitAirSuck(tAt(4, 10), 0.52, 0.12, 0.12);
        emitClap(tAt(4, 10), isClimax ? 0.96 : 0.86, { snapMix: 0.58 }, 0.34);
        if (12.5 < lim) emitSnare(tAt(12.5, 11), isClimax ? 0.94 : 0.84, { style: 'rimshot', pitchSemis: 1.5, pan: -0.10 }, 0.30);
      } else {
        // Broken-beat displacement: claps land on 6 & 13 instead of 4 & 12!
        emitKick(tAt(0), 1.02, { tight: true });
        emitKick(tAt(9.5, -4), 0.86, { tight: true });
        emitAirSuck(tAt(6, 12), 0.56, 0.13, -0.14);
        emitClap(tAt(6, 12), isClimax ? 0.96 : 0.88, { snapMix: 0.64 }, 0.38);
        if (13 < lim) {
          emitSnare(tAt(13, 10), isClimax ? 0.92 : 0.82, { style: 'rimshot', pitchSemis: 2.2, pan: 0.14 }, 0.32);
        }
        // Quintuplet 5-hit bamboo/ghost micro-flurry turnaround before Flash on bar 3!
        if (phrase === 3 && !isNodesBar && !isEndAct1) {
          for (let q = 0; q < 5; q++) {
            const qSt = 13.5 + q * 0.45;
            if (qSt < lim) emitSnare(tAt(qSt), 0.58 + 0.08 * q, { style: 'ghost', pitchSemis: q * 1.2, pan: lerp(-0.35, 0.35, q / 4) }, 0.24);
          }
        }
      }
      // Swung wrist-motion shakers + silky ride bell
      [2, 7.5, 11.5, 14.5].forEach((st, idx) => {
        if (st < lim) emitShaker(tAt(st, 8), isClimax ? 0.76 : 0.62, idx === 0, idx % 2 === 0 ? 0.32 : -0.32);
      });
      if (isClimax) emitRide(tAt(0), 0.78, true, -0.32);
      if (isEndAct1) {
        emitAirSuck(tAt(12.5, 10), 0.62, 0.16, 0);
        emitClap(tAt(12.5, 10), 0.90, { snapMix: 0.64 }, 0.48);
      }
    }

    // ---- CLIMBING PITCHED ORGANIC BREAKBEAT ROLL ACROSS THE 4 RITUAL NODES (ALL TRACKS!) ----
    if (isNodesBar) {
      const startSt = is74 ? 9.5 : 9.8, endSt = is74 ? 13.75 : 15.70;
      for (let k = 0; k < 11; k++) {
        const u = k / 10;
        const tHit = tAt(lerp(startSt, endSt, Math.pow(u, 0.86)));
        if (tHit >= T_VICTORY - 0.015) break;
        const vel = lerp(0.72, 1.06, u);
        emitSnare(tHit, vel, {
          style: spec.percStyle === 'chopped_jungle_44' ? 'jungle_chop' : 'rimshot',
          pitchSemis: u * 7.5,
          pan: (k % 2 === 0 ? -1 : 1) * (0.14 + 0.28 * u),
        }, 0.26);
        if (k % 3 === 0) emitWood(tHit + 0.005, drums.hi + 12 + Math.round(u * 5), vel * 0.62, (k % 2 === 0 ? 0.36 : -0.36), 0.22);
      }
    }
  }

  // Tight airy room space ONLY for drum snares/claps/foley (HPF 580 Hz, zero kick/sub mud!)
  const [drumAmbL, drumAmbR] = renderLushShimmerHall(drumAmbSendL, drumAmbSendR, {
    decay: 0.56, dampHz: 8200, hpHz: 580, preDelayMs: 9, shimmerMix: 0.0, modDepth: 5.0,
  });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // Crisp parallel punch on drum transients (NO sub bloat!)
    drumL[i] = (drumDryL[i] * 0.92 + Math.tanh(drumDryL[i] * 1.45) * 0.16 + drumAmbL[i] * 0.34) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.92 + Math.tanh(drumDryR[i] * 1.45) * 0.16 + drumAmbR[i] * 0.34) * spec.drumGain;
  }

  // 8. Disciplined, Rhythmic, Breathing Sub-Bass (NEVER eats 85% of mix power!)
  // Envelopes track the kick/phrase rhythm so sub punches & glides instead of droning flat!
  const subState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.45, gain: spec.subWeight, drive: 0.20 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.15 ? Math.exp(-dt * 2.5) * 0.58 : 0, gain: spec.subWeight, drive: 0.12 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.72, gain: spec.subWeight, drive: 0.22 + 0.22 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 7.5) * 0.74, gain: spec.subWeight, drive: 0.36 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 14.0) * 0.55, gain: spec.subWeight, drive: 0.10 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    // Breathing rhythmic sub-shape (leaves subtle air between phrases instead of a 100% flat brick!)
    const phrasePulse = is74
      ? (stepF < 15.5 ? Math.exp(-stepF * 0.065) : Math.exp(-(stepF - 15.5) * 0.085))
      : Math.exp(-(stepF % 8) * 0.095);
    const gate = (0.58 + 0.46 * phrasePulse) * (isClimax ? 1.06 : 0.94);

    let targetMidi = ch.bassMidi, glideSec = 0.028;
    if (spec.mode === 'liquid_poly' && stepF >= 12.8 && stepF < 14.8 && (sIdx % 2 === 1)) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.042;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.046;
    }
    return { targetMidi, glideSec, gate, gain: spec.subWeight, drive: isClimax ? 0.54 : 0.32 };
  };
  const [subL, subR] = renderTightSubTrack(N, timeChord, subState);

  // 9. Dual-Trigger Sidechain Pocket (Kicks + Displaced Claps/Snares carve crystal 3D space!)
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
  for (const ts of snapTimes) {
    const sIdx = Math.round(ts * SR), rel = Math.round(0.070 * SR), atk = Math.round(0.002 * SR);
    for (let i = 0; i < rel; i++) {
      const idx = sIdx + i; if (idx >= N) break;
      const env = i < atk ? i / atk : Math.exp(-(i - atk) / (0.024 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.24 * env); // Crisp 3D pocket for every organic clap/snare!
    }
  }

  // 10. Master Crystal Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    // Tighter mono-safe stereo width (1.02..1.14 -> never collapses hollow on phone speakers!)
    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.14
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.08
      : (t >= T_VICTORY) ? 1.14
      : 1.04;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.98, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.62 // Pin-drop intimate Bastion dynamic contrast (~10-13 dB swing!)
      : t < T_DROP2 ? lerp(0.64, 1.06, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.16
      : 0.94;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    mixL[i] = (mid + side) * macroGain * outroGain;
    mixR[i] = (mid - side) * macroGain * outroGain;
  }

  // 11. Crystal Mastering EQ + Transparent Lookahead Limiter (ZERO master tanh smear!)
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));

  applyCrystalMasterEQ(trimL, trimR, {
    hpHz: 28,
    mudCutDb: -3.2,
    presenceBoostDb: 2.6,
    airBoostDb: 3.6,
  });

  // Calibrate Act III RMS cleanly to -11.0 dBFS before lookahead peak limiting (preserves crisp 10.5-12 dB crest!)
  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -10.8 / 20) / clRms, 0.30, 4.5) : 1.0;
  for (let i = 0; i < trimL.length; i++) { trimL[i] *= drive; trimR[i] *= drive; }

  applyCleanLookaheadLimiter(trimL, trimR, { ceilingDb: -0.8, lookaheadMs: 6.0, releaseMs: 65.0 });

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
  const ids = vArg === 'all' ? ['h1', 'h2', 'h3', 'h4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderCrystalLushVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
