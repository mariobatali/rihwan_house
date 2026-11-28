#!/usr/bin/env node
// Deeply Evocative, Dreamy, Mysterious & Frantic Composer (Candidates I1..I4)
// Combines our full studio-grade wet DSP (`lush_dsp.mjs`), refurbished non-square organic/frantic
// percussion (`organic_perc_dsp.mjs`), and phone-speaker-proof dynamic sidechained reverb —
// now driven 100% by REAL COMPOSED HAUNTING LEITMOTIFS & EMOTIONAL CONTRAST:
//   - Slow, aching, dreamy, mysterious melodies (human rubato phrasing, eerie glass harmonics,
//     intimate felt-tape piano, weeping portamento cello, ghostly vocal sighs)
//   - Contrasted against FRANTIC, restless, slicing kinetic percussion (32nd ghost-snare flurries,
//     nervous Akai pitched jungle bursts, haunting reverse air-sucks, sudden dead-stop freezes)
//   - Zero 5-layer midrange mush: max 1-2 spotlight melodic voices + dynamic auto-ducked cathedral!
//
// Four Distinct Emotional Worlds:
//   I1: Glass Sanctuary (Dreamy & Frantic)       (154.5 BPM 4/4 — Slow aching Phrygian-Aeolian motif x frantic liquid breakcore)
//   I2: Phantom Waltz in 7/4                     (135.2 BPM 7/4 — Haunting 5-note minor-9th cathedral motif x restless dark breaks)
//   I3: Liminal Mirror (Lament & Glitch-Breaks)  (154.5 BPM 4/4 — Descending lament bass Dm9->Am9/C->Bbmaj7#11->E7sus4 x nervous breaks)
//   I4: Valkyrie Spiral (Eerie Dread -> Frenzy)  (135.2 BPM 7/4 — Hypnotic eerie 5-vs-7 glass spiral accelerating into soaring frenzy)
//
// Usage:
//   node tools/music/compose_evocative_frantic.mjs --variant all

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

// ---------------------------------------------------------------- EVOCATIVE BOUTIQUE INSTRUMENTS (DREAMY & MYSTERIOUS!)

// 1. Eerie Bowed Glass / Crystal Celesta Harmonics (instant mysterious dreamy halo, zero midrange mud!)
function renderEerieGlassNote(midi, durSec, vel = 0.78, {
  pan = 0, bowed = false, shimmerRate = 3.8, rng,
} = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 1.25) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = rng() * TAU, p2 = rng() * TAU, p3 = rng() * TAU, pAir = rng() * TAU;
  const tremPh = rng() * TAU;
  const atkSec = bowed ? 0.14 : 0.004;
  const atkN = Math.max(1, Math.round(atkSec * SR));
  const relStart = Math.round(durSec * SR);
  const breathBP = new SVF(clamp(f0 * 2.2, 1800, 7200), 2.2);
  const hp = new Biquad('highpass', 360, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? Math.pow(i / atkN, bowed ? 1.8 : 1.0) : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (0.48 * SR)) : 1.0;
    const drift = 1 + 0.0022 * Math.sin(TAU * (shimmerRate * 0.45) * t + tremPh);
    p1 += (TAU * f0 * drift) / SR;
    p2 += (TAU * Math.min(SR * 0.44, f0 * 2.002 * drift)) / SR;
    p3 += (TAU * Math.min(SR * 0.44, f0 * 3.005 * drift)) / SR;
    pAir += (TAU * Math.min(SR * 0.44, f0 * 5.42)) / SR;

    const glass = Math.sin(p1) * Math.exp(-t / (bowed ? 2.4 : 1.35))
      + 0.34 * Math.sin(p2) * Math.exp(-t / (bowed ? 1.8 : 0.75))
      + 0.14 * Math.sin(p3) * Math.exp(-t / 0.42)
      + (bowed ? 0 : 0.18 * Math.sin(pAir) * Math.exp(-t / 0.055));
    const bowAir = breathBP.tick(rng() * 2 - 1) * (bowed ? 0.14 : (t < 0.012 ? Math.exp(-t / 0.003) * 0.32 : 0));
    const trem = 0.84 + 0.16 * Math.sin(TAU * shimmerRate * t + tremPh);

    const sig = hp.tick(Math.tanh((glass * 0.56 + bowAir) * 1.15)) * atk * rel * vel * 0.62;
    outL[i] = sig * pL * (0.92 + 0.08 * trem);
    outR[i] = sig * pR * (1.08 - 0.08 * trem);
  }
  return [outL, outR];
}

// 2. Haunting Dream-Rhodes (warm melancholic bell-tine shimmer with clean HPF)
function renderDreamRhodes(midi, durSec, vel = 0.78, { pan = 0, bellAmt = 0.54, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.95) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = rng() * TAU, p2 = rng() * TAU, pBell = rng() * TAU;
  const tremPh = rng() * TAU;
  const hp = new Biquad('highpass', 240, 0.707);
  const relStart = Math.round(durSec * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0035);
    const rel = i > relStart ? Math.exp(-(i - relStart) / (0.34 * SR)) : 1.0;
    const wow = 1 + 0.0014 * Math.sin(TAU * 0.55 * t + tremPh);
    p1 += (TAU * f0 * wow) / SR;
    p2 += (TAU * Math.min(SR * 0.44, f0 * 2.0 * wow)) / SR;
    pBell += (TAU * Math.min(SR * 0.44, f0 * 7.01)) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 1.45) + 0.25 * Math.sin(p2) * Math.exp(-t / 0.62);
    const tine = Math.sin(pBell) * Math.exp(-t / 0.072) * bellAmt * vel;
    const trem = 0.86 + 0.14 * Math.sin(TAU * 3.4 * t + tremPh);
    const y = hp.tick(Math.tanh((body + tine) * 1.15)) * atk * rel * vel * 0.52;
    outL[i] = y * pL * (0.9 + 0.1 * trem);
    outR[i] = y * pR * (1.1 - 0.1 * trem);
  }
  return [outL, outR];
}

// 3. Rhythmic Breathing Sub-Bass (clean <= 125 Hz, audible harmonics, NEVER bloats or clouds mids!)
function renderBreathingSub(N, timeChordFn, subStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(122, 0.72);
  const hp = new Biquad('highpass', 30, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = subStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    const raw = Math.sin(TAU * ph) + (0.20 + 0.16 * st.drive) * Math.sin(TAU * 2 * ph) + 0.05 * st.drive * Math.sin(TAU * 3 * ph);
    if ((i & 31) === 0) lp.set(114 + 75 * st.drive, 0.72);
    const y = hp.tick(lp.tick(Math.tanh(raw * (1.14 + 0.48 * st.drive)))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// 4. Tight Atmospheric Impact Boom
function renderCinematicImpact(midi = 33, durSec = 0.95, vel = 0.64, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const airBP = new SVF(2100, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.85 * Math.exp(-t / 0.032));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.28) * (1 - Math.exp(-t / 0.0018));
    const air = airBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.052) * 0.34;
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

// Dynamic Sidechained Wet Ducker (keeps every haunting dry note crystal-clear on phone speakers,
// then lets the dreamy cathedral shimmer bloom right up into every silence!)
function computeDryDuckEnvelope(refL, refR, {
  attackMs = 4.5, releaseMs = 130, threshold = 0.06, maxDuck = 0.66,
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

function realizeMotif(chart, specs, lo = 56, hi = 86) {
  const out = realizeThemeOnChart(chart, specs, { lo, hi });
  let idx = 0;
  for (let b = 0; b < specs.length; b++) {
    for (const orig of specs[b]) {
      if (out[idx]) {
        out[idx].scoop = orig.scoop ?? 0;
        out[idx].vowelStart = orig.vowelStart ?? 'oo';
        out[idx].vowelEnd = orig.vowelEnd ?? 'ah';
        out[idx].timbre = orig.timbre ?? 'piano';
        out[idx].rubatoMs = orig.rubatoMs ?? 0;
      }
      idx++;
    }
  }
  return out;
}

// ---------------------------------------------------------------- FOUR EVOCATIVE DREAMY-MYSTERIOUS-FRANTIC COMPOSITIONS (I1..I4)

function buildSpec(vId) {
  if (vId === 'i1') {
    // I1 — GLASS SANCTUARY (DREAMY & FRANTIC, 154.5 BPM 4/4)
    // Slow, heartbreaking, haunting leitmotif (E -> F -> E -> B -> C longing!) floating over
    // FRANTIC, slicing, darting liquid breakcore drums + delayed-tonic euphoria (FIRST Am9 on Victory!)
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      // Act I (bars 3..8): yearning suspended lift — NO Am yet!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      // Dark Bastion (bars 9..10): ghostly Bbmaj7#11 -> aching gothic E7b9 inhale!
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      // Act III (bars 11..18): tear-jerking ecstatic double-drop!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      // Victory (bar 19): FIRST EVER Am9!
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 76, voices: 4 });

    // COMPOSED HAUNTING LEITMOTIF (slow, aching, singable — played with human rubato!)
    // Motif signature: lingering E5 -> F5 sigh -> E5 -> B4 -> C5 (floating at HALF-SPEED above frantic drums!)
    const motifSpecs = [
      // Intro void + blackout: fragile lone eerie glass + piano whisper!
      [{ step: 4, dur: 9, targetMidi: 76, role: 'chord', vel: 0.72, timbre: 'glass', rubatoMs: 0 }],
      [{ step: 0, dur: 6, targetMidi: 76, role: 'chord', vel: 0.76, timbre: 'piano', rubatoMs: 6 },
       { step: 6, dur: 4, targetMidi: 77, role: 'chord', vel: 0.80, timbre: 'piano', rubatoMs: 14 },
       { step: 10, dur: 6, targetMidi: 76, role: 'chord', vel: 0.72, timbre: 'piano', rubatoMs: 10 }],
      [{ step: 0, dur: 8, targetMidi: 71, role: 'chord', vel: 0.78, timbre: 'piano', rubatoMs: 8 },
       { step: 10, dur: 5, targetMidi: 74, role: 'chord', vel: 0.82, timbre: 'glass', rubatoMs: 12 }],
      // Act I: Slow dreamy ache floating over FRANTIC breakcore drums!
      [{ step: 0, dur: 10, targetMidi: 76, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 4 },
       { step: 12, dur: 4, targetMidi: 77, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 16 }],
      [{ step: 0, dur: 8, targetMidi: 76, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 8 },
       { step: 10, dur: 6, targetMidi: 72, role: 'chord', vel: 0.80, timbre: 'glass', rubatoMs: 12 }],
      [{ step: 0, dur: 10, targetMidi: 71, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 6 },
       { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 14 }],
      [{ step: 0, dur: 9, targetMidi: 76, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 8 },
       { step: 11, dur: 5, targetMidi: 71, role: 'chord', vel: 0.78, timbre: 'glass', rubatoMs: 10 }],
      [{ step: 0, dur: 8, targetMidi: 77, role: 'apex', vel: 0.90, timbre: 'piano', rubatoMs: 8 },
       { step: 10, dur: 6, targetMidi: 76, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 14 }],
      [{ step: 0, dur: 9, targetMidi: 72, role: 'chord', vel: 0.82, timbre: 'piano', rubatoMs: 10 }],
      // Dark Bastion Lull (Bbmaj7#11): ghostly eerie glass harmonics answering solo cello!
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.78, timbre: 'glass', rubatoMs: 10 },
       { step: 9, dur: 7, targetMidi: 76, role: 'chord', vel: 0.74, timbre: 'glass', rubatoMs: 16 }],
      // Bastion Inhale (E7b9): haunting rising ache into Warden kill!
      [{ step: 0, dur: 6, targetMidi: 77, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 8 },
       { step: 6, dur: 5, targetMidi: 76, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 12 },
       { step: 11, dur: 5, targetMidi: 80, role: 'apex', vel: 0.94, timbre: 'glass', rubatoMs: 6 }],
      // Act III Double-Drop: SOARING OCTAVE-UP EMOTIONAL CATHARSIS!
      [{ step: 0, dur: 10, targetMidi: 81, role: 'apex', vel: 0.94, timbre: 'piano', rubatoMs: 4 },
       { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.90, timbre: 'piano', rubatoMs: 12 }],
      [{ step: 0, dur: 8, targetMidi: 84, role: 'apex', vel: 0.96, timbre: 'glass', rubatoMs: 6 },
       { step: 10, dur: 6, targetMidi: 81, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 10 }],
      [{ step: 0, dur: 10, targetMidi: 83, role: 'apex', vel: 0.94, timbre: 'piano', rubatoMs: 6 },
       { step: 12, dur: 4, targetMidi: 81, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 12 }],
      [{ step: 0, dur: 10, targetMidi: 79, role: 'chord', vel: 0.90, timbre: 'glass', rubatoMs: 8 }],
      [{ step: 0, dur: 10, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 6 },
       { step: 12, dur: 4, targetMidi: 82, role: 'chord', vel: 0.92, timbre: 'piano', rubatoMs: 12 }],
      [{ step: 0, dur: 10, targetMidi: 80, role: 'chord', vel: 0.94, timbre: 'glass', rubatoMs: 8 }],
      [{ step: 0, dur: 14, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 4 }],
      [{ step: 0, dur: 12, targetMidi: 83, role: 'chord', vel: 0.94, timbre: 'glass', rubatoMs: 6 }],
      // Victory Am9: pure tear-jerking resolution!
      [{ step: 0, dur: 16, targetMidi: 81, role: 'apex', vel: 0.96, timbre: 'piano', rubatoMs: 0 },
       { step: 6, dur: 12, targetMidi: 84, role: 'chord', vel: 0.86, timbre: 'glass', rubatoMs: 16 }],
    ];

    const celloSpecs = [
      [], [], [], [], [], [], [], [], [],
      // Owns Dark Bastion & Act III emotional counterline!
      [{ step: 2, dur: 13, targetMidi: 69, role: 'chord', vel: 0.90, scoop: -2 }],
      [{ step: 0, dur: 14, targetMidi: 68, role: 'chord', vel: 0.94, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 69, role: 'chord', vel: 0.84 }],
      [],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.88, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 75, role: 'apex', vel: 0.94, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [],
      [{ step: 0, dur: 15, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }],
    ];

    const choirSpecs = [
      [], [],
      [{ step: 6, dur: 9, targetMidi: 71, role: 'chord', vel: 0.64, vowelStart: 'oo', vowelEnd: 'ah' }],
      [], [], [], [], [], [],
      [],
      [{ step: 2, dur: 13, targetMidi: 76, role: 'chord', vel: 0.90, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 76, role: 'chord', vel: 0.86, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'eh' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 80, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.92, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 15, targetMidi: 81, role: 'apex', vel: 0.94, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'i1',
      filename: 'candidate_i1.wav',
      title: 'I1 — Glass Sanctuary (Dreamy & Frantic)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 9101,
      style: 'glass_sanctuary',
      percStyle: 'frantic_breakcore_44',
      chart,
      motifNotes: realizeMotif(chart, motifSpecs, 64, 88),
      celloNotes: realizeMotif(chart, celloSpecs, 57, 78),
      choirNotes: realizeMotif(chart, choirSpecs, 67, 84),
      subWeight: 0.44,
      drumGain: 0.94,
      padBaseGain: 0.26,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.36,
      tapeEchoWet: 0.36,
      hallDecay: 0.87,
      hallDamp: 7800,
      hallHp: 460,
      hallShimmer: 0.30,
      hallWet: 0.56,
      grainCount: 135,
      grainGain: 0.38,
      grainOctProb: 0.52,
      grainRevProb: 0.54,
    };
  }

  if (vId === 'i2') {
    // I2 — PHANTOM WALTZ IN 7/4 (MYSTERIOUS TENSION -> WEEPING CLIMAX, 135.2 BPM 7/4)
    // Haunted cathedral 7/4 leitmotif (A -> B -> C -> F -> E aching minor-9th leap!)
    // coiled over restless dark Phrygian tension, shattering into frantic double-time 7/4 breaks & soaring strings!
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

    // Haunting 5-note cathedral leitmotif (A4 -> B4 -> C5 -> F5 -> E5!)
    const motifSpecs = [
      [{ step: 4, dur: 8, targetMidi: 69, role: 'chord', vel: 0.72, timbre: 'piano', rubatoMs: 6 }],
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.74, timbre: 'piano', rubatoMs: 4 },
       { step: 6, dur: 5, targetMidi: 71, role: 'passing', vel: 0.78, timbre: 'piano', rubatoMs: 12 },
       { step: 11, dur: 6, targetMidi: 72, role: 'chord', vel: 0.82, timbre: 'piano', rubatoMs: 16 },
       { step: 17, dur: 5, targetMidi: 77, role: 'apex', vel: 0.86, timbre: 'glass', rubatoMs: 14 },
       { step: 22, dur: 6, targetMidi: 76, role: 'chord', vel: 0.80, timbre: 'piano', rubatoMs: 10 }],
      // Act I: Eerie stalking tension in 7/4!
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 4 },
       { step: 6, dur: 4, targetMidi: 71, role: 'chord', vel: 0.82, timbre: 'piano', rubatoMs: 12 },
       { step: 10, dur: 6, targetMidi: 72, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 14 },
       { step: 16, dur: 6, targetMidi: 76, role: 'apex', vel: 0.90, timbre: 'glass', rubatoMs: 10 },
       { step: 22, dur: 5, targetMidi: 74, role: 'chord', vel: 0.80, timbre: 'piano', rubatoMs: 14 }],
      [{ step: 0, dur: 8, targetMidi: 77, role: 'apex', vel: 0.88, timbre: 'piano', rubatoMs: 8 },
       { step: 10, dur: 6, targetMidi: 76, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 12 },
       { step: 16, dur: 6, targetMidi: 74, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 10 },
       { step: 22, dur: 6, targetMidi: 70, role: 'chord', vel: 0.82, timbre: 'glass', rubatoMs: 16 }],
      [{ step: 0, dur: 8, targetMidi: 76, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 6 },
       { step: 10, dur: 6, targetMidi: 74, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 12 },
       { step: 16, dur: 8, targetMidi: 72, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 14 }],
      // Dark Bastion Lull: sparse ghostly glass drops answering solo weeping cello!
      [{ step: 6, dur: 5, targetMidi: 81, role: 'chord', vel: 0.72, timbre: 'glass', rubatoMs: 12 },
       { step: 12, dur: 5, targetMidi: 77, role: 'chord', vel: 0.70, timbre: 'glass', rubatoMs: 16 }],
      // Gothic E7b9 Inhale!
      [{ step: 0, dur: 6, targetMidi: 77, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 8 },
       { step: 8, dur: 7, targetMidi: 80, role: 'apex', vel: 0.92, timbre: 'glass', rubatoMs: 10 }],
      // Act III: Leitmotif climbs into soaring tragedy -> sunlit Cmaj9 -> colossal Abmaj7 -> Fm(maj7)!
      [{ step: 0, dur: 8, targetMidi: 81, role: 'apex', vel: 0.94, timbre: 'piano', rubatoMs: 4 },
       { step: 10, dur: 6, targetMidi: 79, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 10 },
       { step: 16, dur: 6, targetMidi: 76, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 8 },
       { step: 22, dur: 6, targetMidi: 79, role: 'chord', vel: 0.86, timbre: 'glass', rubatoMs: 12 }],
      [{ step: 0, dur: 8, targetMidi: 83, role: 'apex', vel: 0.96, timbre: 'piano', rubatoMs: 6 },
       { step: 10, dur: 6, targetMidi: 81, role: 'chord', vel: 0.90, timbre: 'piano', rubatoMs: 12 },
       { step: 16, dur: 10, targetMidi: 84, role: 'apex', vel: 0.96, timbre: 'glass', rubatoMs: 8 }],
      [{ step: 0, dur: 10, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 6 },
       { step: 12, dur: 8, targetMidi: 82, role: 'chord', vel: 0.92, timbre: 'piano', rubatoMs: 10 },
       { step: 20, dur: 7, targetMidi: 80, role: 'chord', vel: 0.90, timbre: 'glass', rubatoMs: 12 }],
      [{ step: 0, dur: 13, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 4 }],
      [{ step: 0, dur: 12, targetMidi: 83, role: 'chord', vel: 0.94, timbre: 'glass', rubatoMs: 6 }],
      [{ step: 0, dur: 15, targetMidi: 81, role: 'apex', vel: 0.94, timbre: 'piano', rubatoMs: 0 },
       { step: 6, dur: 12, targetMidi: 84, role: 'chord', vel: 0.84, timbre: 'glass', rubatoMs: 14 }],
    ];

    const celloSpecs = [
      [], [],
      [],
      [{ step: 16, dur: 11, targetMidi: 65, role: 'chord', vel: 0.78, scoop: -2 }],
      [{ step: 0, dur: 13, targetMidi: 62, role: 'chord', vel: 0.82, legato: true }],
      // Bastion heartbreaking solo lament!
      [{ step: 0, dur: 8, targetMidi: 69, role: 'chord', vel: 0.92, scoop: -2 },
       { step: 8, dur: 8, targetMidi: 65, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 68, role: 'chord', vel: 0.94, legato: true },
       { step: 8, dur: 7, targetMidi: 71, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }],
      [{ step: 0, dur: 13, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [],
      [{ step: 0, dur: 15, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }],
    ];

    const choirSpecs = [
      [],
      [{ step: 14, dur: 12, targetMidi: 69, role: 'chord', vel: 0.62, vowelStart: 'oo', vowelEnd: 'ah' }],
      [], [], [],
      [],
      [{ step: 2, dur: 13, targetMidi: 71, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 14, dur: 12, targetMidi: 72, role: 'chord', vel: 0.84, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 14, dur: 12, targetMidi: 76, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 14, dur: 12, targetMidi: 75, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 76, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.90, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'i2',
      filename: 'candidate_i2.wav',
      title: 'I2 — Phantom Waltz in 7/4 (Mysterious & Frantic)',
      grid: '7/4',
      bpm: BPM_74,
      meter: '7/4',
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      seed: 9202,
      style: 'phantom_waltz',
      percStyle: 'frantic_broken_74',
      chart,
      motifNotes: realizeMotif(chart, motifSpecs, 64, 88),
      celloNotes: realizeMotif(chart, celloSpecs, 56, 78),
      choirNotes: realizeMotif(chart, choirSpecs, 62, 80),
      subWeight: 0.44,
      drumGain: 0.92,
      padBaseGain: 0.24,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.38,
      tapeEchoWet: 0.38,
      hallDecay: 0.88,
      hallDamp: 7400,
      hallHp: 460,
      hallShimmer: 0.26,
      hallWet: 0.58,
      grainCount: 135,
      grainGain: 0.38,
      grainOctProb: 0.36,
      grainRevProb: 0.64,
    };
  }

  if (vId === 'i3') {
    // I3 — LIMINAL MIRROR (DESCENDING LAMENT & NERVOUS GLITCH-BREAKS, 154.5 BPM 4/4)
    // Aphex Twin x Burial dreamy-mysterious lucid dream!
    // Unbearably aching descending lament bass (Dm9 -> Am9/C -> Bbmaj7#11 -> E7sus4) + fragile piano/Rhodes lament
    // contrasted against sudden skittering 32nd glitch-snare stutters & haunting reverse-breath drops!
    const chart = buildHarmonicChart([
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('A',  'min9',     { bassName: 'C', label: 'Am9/C' }),
      // Act I (bars 3..8): Hypnotic descending lament bass D -> C -> Bb!
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('A',  'min9',     { bassName: 'C', label: 'Am9/C' }),
      makeChord('A',  'min9',     { bassName: 'C', label: 'Am9/C' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      // Dark Bastion (bars 9..10): Glowing surreal Fmaj7#11 mirage -> gothic E7b9!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      // Act III (bars 11..18): Emotional floodgate!
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 76, voices: 4 });

    // Fragile, bittersweet, dreamy descending lament motif (A5 -> G5 -> F5 -> E5 -> D5!)
    const motifSpecs = [
      [{ step: 4, dur: 10, targetMidi: 81, role: 'chord', vel: 0.70, timbre: 'glass', rubatoMs: 6 }],
      [{ step: 0, dur: 8, targetMidi: 81, role: 'chord', vel: 0.76, timbre: 'rhodes', rubatoMs: 6 },
       { step: 8, dur: 8, targetMidi: 79, role: 'passing', vel: 0.74, timbre: 'piano', rubatoMs: 14 }],
      [{ step: 0, dur: 10, targetMidi: 76, role: 'chord', vel: 0.78, timbre: 'piano', rubatoMs: 10 },
       { step: 11, dur: 5, targetMidi: 79, role: 'chord', vel: 0.76, timbre: 'glass', rubatoMs: 12 }],
      // Act I: Dreamy fragile melody above nervous Burial/Aphex glitch-breaks!
      [{ step: 0, dur: 10, targetMidi: 81, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 6 },
       { step: 11, dur: 5, targetMidi: 77, role: 'chord', vel: 0.80, timbre: 'rhodes', rubatoMs: 14 }],
      [{ step: 0, dur: 12, targetMidi: 76, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 10 }],
      [{ step: 0, dur: 10, targetMidi: 79, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 8 },
       { step: 11, dur: 5, targetMidi: 76, role: 'chord', vel: 0.80, timbre: 'glass', rubatoMs: 14 }],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.82, timbre: 'rhodes', rubatoMs: 10 }],
      [{ step: 0, dur: 10, targetMidi: 77, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 6 },
       { step: 11, dur: 5, targetMidi: 76, role: 'chord', vel: 0.84, timbre: 'piano', rubatoMs: 16 }],
      [{ step: 0, dur: 10, targetMidi: 74, role: 'chord', vel: 0.84, timbre: 'glass', rubatoMs: 12 }],
      // Dark Bastion: surreal dream mirage!
      [{ step: 0, dur: 8, targetMidi: 83, role: 'chord', vel: 0.76, timbre: 'glass', rubatoMs: 12 },
       { step: 9, dur: 7, targetMidi: 81, role: 'chord', vel: 0.78, timbre: 'piano', rubatoMs: 16 }],
      [{ step: 0, dur: 7, targetMidi: 80, role: 'chord', vel: 0.86, timbre: 'rhodes', rubatoMs: 8 },
       { step: 8, dur: 8, targetMidi: 83, role: 'apex', vel: 0.92, timbre: 'glass', rubatoMs: 10 }],
      // Act III: Emotional catharsis climbing skyward!
      [{ step: 0, dur: 10, targetMidi: 81, role: 'apex', vel: 0.92, timbre: 'piano', rubatoMs: 4 },
       { step: 11, dur: 5, targetMidi: 84, role: 'apex', vel: 0.90, timbre: 'glass', rubatoMs: 10 }],
      [{ step: 0, dur: 12, targetMidi: 81, role: 'chord', vel: 0.88, timbre: 'rhodes', rubatoMs: 8 }],
      [{ step: 0, dur: 10, targetMidi: 83, role: 'apex', vel: 0.94, timbre: 'piano', rubatoMs: 6 },
       { step: 11, dur: 5, targetMidi: 81, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 12 }],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.88, timbre: 'glass', rubatoMs: 8 }],
      [{ step: 0, dur: 10, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 6 },
       { step: 11, dur: 5, targetMidi: 82, role: 'chord', vel: 0.92, timbre: 'rhodes', rubatoMs: 12 }],
      [{ step: 0, dur: 12, targetMidi: 80, role: 'chord', vel: 0.94, timbre: 'glass', rubatoMs: 8 }],
      [{ step: 0, dur: 14, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 4 }],
      [{ step: 0, dur: 12, targetMidi: 83, role: 'chord', vel: 0.94, timbre: 'glass', rubatoMs: 6 }],
      [{ step: 0, dur: 15, targetMidi: 81, role: 'apex', vel: 0.94, timbre: 'piano', rubatoMs: 0 },
       { step: 6, dur: 12, targetMidi: 84, role: 'chord', vel: 0.86, timbre: 'glass', rubatoMs: 14 }],
    ];

    const celloSpecs = [
      [], [], [], [], [], [], [], [], [],
      [{ step: 2, dur: 13, targetMidi: 69, role: 'chord', vel: 0.90, scoop: -2 }],
      [{ step: 0, dur: 14, targetMidi: 68, role: 'chord', vel: 0.94, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 69, role: 'chord', vel: 0.86 }],
      [],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.88, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }],
      [],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [],
      [{ step: 0, dur: 15, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }],
    ];

    const choirSpecs = [
      [], [],
      [{ step: 4, dur: 11, targetMidi: 72, role: 'chord', vel: 0.62, vowelStart: 'oo', vowelEnd: 'oo' }],
      [], [], [], [],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.70, vowelStart: 'oo', vowelEnd: 'ah' }],
      [], [],
      [{ step: 2, dur: 13, targetMidi: 74, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 77, role: 'chord', vel: 0.84, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 76, role: 'chord', vel: 0.86, vowelStart: 'ah', vowelEnd: 'eh' }],
      [],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 13, targetMidi: 80, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 15, targetMidi: 81, role: 'apex', vel: 0.92, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'i3',
      filename: 'candidate_i3.wav',
      title: 'I3 — Liminal Mirror (Lament & Glitch-Breaks)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 9303,
      style: 'liminal_mirror',
      percStyle: 'nervous_glitch_44',
      chart,
      motifNotes: realizeMotif(chart, motifSpecs, 64, 88),
      celloNotes: realizeMotif(chart, celloSpecs, 56, 78),
      choirNotes: realizeMotif(chart, choirSpecs, 64, 84),
      subWeight: 0.44,
      drumGain: 0.92,
      padBaseGain: 0.24,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.40,
      tapeEchoWet: 0.40,
      hallDecay: 0.88,
      hallDamp: 7600,
      hallHp: 460,
      hallShimmer: 0.28,
      hallWet: 0.56,
      grainCount: 140,
      grainGain: 0.40,
      grainOctProb: 0.44,
      grainRevProb: 0.62,
    };
  }

  // I4 — VALKYRIE SPIRAL (EERIE 5-VS-7 DREAD -> FRANTIC TRANSCENDENCE, 135.2 BPM 7/4)
  // Mysterious spinning 5-vs-7 glass-harp ostinato underneath crying cello + angelic choir!
  // Builds unbearable accelerating tension into 13.67s -> pin-drop Bbmaj7#11/E7b9 Bastion -> frantic euphoric Act III!
  const chart = buildHarmonicChart([
    makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
    makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
    makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
    makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
    makeChord('D',  'min9',     { label: 'Dm9' }),
    makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
    makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
    makeChord('G',  'add9',     { label: 'Gadd9' }),
    makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
    makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
  ], { lo: 50, hi: 76, voices: 4 });

  // Eerie high glass chimes kissing the crest of every 7/4 turn while cello/choir carry the weeping anthem!
  const motifSpecs = [
    [{ step: 4, dur: 9, targetMidi: 76, role: 'chord', vel: 0.72, timbre: 'glass', rubatoMs: 6 }],
    [{ step: 0, dur: 8, targetMidi: 76, role: 'chord', vel: 0.76, timbre: 'glass', rubatoMs: 6 },
     { step: 14, dur: 10, targetMidi: 81, role: 'chord', vel: 0.80, timbre: 'glass', rubatoMs: 12 }],
    [{ step: 0, dur: 9, targetMidi: 79, role: 'chord', vel: 0.82, timbre: 'glass', rubatoMs: 6 },
     { step: 16, dur: 9, targetMidi: 78, role: 'chord', vel: 0.80, timbre: 'piano', rubatoMs: 12 }],
    [{ step: 0, dur: 9, targetMidi: 81, role: 'chord', vel: 0.86, timbre: 'glass', rubatoMs: 6 },
     { step: 16, dur: 9, targetMidi: 76, role: 'chord', vel: 0.82, timbre: 'piano', rubatoMs: 10 }],
    [{ step: 0, dur: 9, targetMidi: 77, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 8 },
     { step: 14, dur: 9, targetMidi: 81, role: 'apex', vel: 0.88, timbre: 'glass', rubatoMs: 10 }],
    [{ step: 2, dur: 12, targetMidi: 81, role: 'chord', vel: 0.76, timbre: 'glass', rubatoMs: 12 }],
    [{ step: 0, dur: 8, targetMidi: 80, role: 'chord', vel: 0.86, timbre: 'piano', rubatoMs: 8 },
     { step: 8, dur: 7, targetMidi: 83, role: 'apex', vel: 0.92, timbre: 'glass', rubatoMs: 6 }],
    [{ step: 0, dur: 10, targetMidi: 84, role: 'apex', vel: 0.94, timbre: 'glass', rubatoMs: 4 },
     { step: 16, dur: 9, targetMidi: 81, role: 'chord', vel: 0.88, timbre: 'piano', rubatoMs: 10 }],
    [{ step: 0, dur: 10, targetMidi: 83, role: 'apex', vel: 0.94, timbre: 'glass', rubatoMs: 6 },
     { step: 16, dur: 9, targetMidi: 86, role: 'apex', vel: 0.94, timbre: 'glass', rubatoMs: 10 }],
    [{ step: 0, dur: 12, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 6 },
     { step: 16, dur: 9, targetMidi: 82, role: 'chord', vel: 0.92, timbre: 'glass', rubatoMs: 10 }],
    [{ step: 0, dur: 13, targetMidi: 84, role: 'apex', vel: 0.98, timbre: 'piano', rubatoMs: 4 }],
    [{ step: 0, dur: 12, targetMidi: 83, role: 'chord', vel: 0.94, timbre: 'glass', rubatoMs: 6 }],
    [{ step: 0, dur: 15, targetMidi: 81, role: 'apex', vel: 0.96, timbre: 'piano', rubatoMs: 0 },
     { step: 6, dur: 12, targetMidi: 84, role: 'chord', vel: 0.88, timbre: 'glass', rubatoMs: 14 }],
  ];

  // Sweeping crying cello anthem floating above the eerie 5-vs-7 spiral!
  const celloSpecs = [
    [],
    [{ step: 12, dur: 14, targetMidi: 64, role: 'chord', vel: 0.70, scoop: -2 }],
    [{ step: 0, dur: 14, targetMidi: 67, role: 'chord', vel: 0.84, legato: true },
     { step: 16, dur: 10, targetMidi: 66, role: 'chord', vel: 0.80, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 69, role: 'chord', vel: 0.88, legato: true },
     { step: 16, dur: 10, targetMidi: 67, role: 'chord', vel: 0.84, legato: true }],
    [{ step: 0, dur: 12, targetMidi: 65, role: 'chord', vel: 0.88, legato: true },
     { step: 14, dur: 10, targetMidi: 69, role: 'chord', vel: 0.90, legato: true }],
    [{ step: 0, dur: 8, targetMidi: 69, role: 'chord', vel: 0.92, scoop: -2 },
     { step: 8, dur: 8, targetMidi: 65, role: 'chord', vel: 0.88, legato: true }],
    [{ step: 0, dur: 8, targetMidi: 68, role: 'chord', vel: 0.94, legato: true },
     { step: 8, dur: 7, targetMidi: 71, role: 'chord', vel: 0.98, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.94, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.96, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 75, role: 'apex', vel: 0.98, legato: true }],
    [{ step: 0, dur: 13, targetMidi: 76, role: 'apex', vel: 1.00, legato: true }],
    [],
    [{ step: 0, dur: 15, targetMidi: 72, role: 'chord', vel: 0.88, legato: true }],
  ];

  const choirSpecs = [
    [], [], [], [], [],
    [],
    [{ step: 2, dur: 13, targetMidi: 76, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 14, dur: 12, targetMidi: 76, role: 'chord', vel: 0.86, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 14, dur: 12, targetMidi: 79, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'eh' }],
    [{ step: 14, dur: 12, targetMidi: 79, role: 'apex', vel: 0.96, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 0, dur: 12, targetMidi: 80, role: 'apex', vel: 0.98, vowelStart: 'ah', vowelEnd: 'ah' }],
    [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
    [{ step: 0, dur: 15, targetMidi: 81, role: 'apex', vel: 0.94, vowelStart: 'ah', vowelEnd: 'oo' }],
  ];

  return {
    id: 'i4',
    filename: 'candidate_i4.wav',
    title: 'I4 — Valkyrie Spiral (Eerie Dread -> Frenzy)',
    grid: '7/4',
    bpm: BPM_74,
    meter: '7/4',
    slots: SLOTS_74,
    tInhale: T_INHALE_74,
    seed: 9404,
    style: 'valkyrie_spiral',
    percStyle: 'accelerating_frenzy_74',
    chart,
    motifNotes: realizeMotif(chart, motifSpecs, 69, 88),
    celloNotes: realizeMotif(chart, celloSpecs, 56, 78),
    choirNotes: realizeMotif(chart, choirSpecs, 67, 84),
    subWeight: 0.44,
    drumGain: 0.92,
    padBaseGain: 0.24,
    tapeEchoSteps: 3,
    tapeEchoFb: 0.36,
    tapeEchoWet: 0.36,
    hallDecay: 0.88,
    hallDamp: 7800,
    hallHp: 460,
    hallShimmer: 0.30,
    hallWet: 0.56,
    grainCount: 135,
    grainGain: 0.38,
    grainOctProb: 0.48,
    grainRevProb: 0.56,
  };
}

// ---------------------------------------------------------------- MASTER EVOCATIVE-FRANTIC RENDER ENGINE

function renderEvocativeVariant(spec, outPath) {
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
  const snapTimes = [];

  const slotAt = t => slotAtTimeIn(slots, t);
  const timeChord = t => spec.chart[slotAt(t)];

  // 1. Eerie Dream-Mist Juno Pad (SILENT during Act I so haunting motif pops! Blooms in blackout, Bastion & Act III climax!)
  const padChordAt = (t) => {
    const ch = timeChord(t);
    return { ...ch, voicing: ch.voicing.map(m => (m < 64 ? m + 12 : m)) };
  };
  const padState = (t) => {
    if (t < T_SIGIL) return { gain: 0.0, cutoff: 750, res: 0.25 };
    if (t < T_DROP1) {
      const u = clamp((t - T_SIGIL) / (T_DROP1 - T_SIGIL), 0, 1);
      return { gain: lerp(0.14, 0.78, u * u) * spec.padBaseGain, cutoff: lerp(950, 3400, u * u), res: 0.42 };
    }
    if (t < T_BASTION) return { gain: 0.0, cutoff: 1800, res: 0.25 };
    if (t < spec.tInhale) return { gain: 0.60 * spec.padBaseGain, cutoff: 1650, res: 0.26 };
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: lerp(0.60, 1.18, u * u) * spec.padBaseGain, cutoff: lerp(1700, 4800, u * u), res: 0.50 };
    }
    if (t < T_VICTORY) {
      const u = clamp((t - 22.5) / (T_VICTORY - 22.5), 0, 1);
      return { gain: lerp(0.24, 1.12, u * u) * spec.padBaseGain, cutoff: lerp(2400, 5000, u), res: 0.36 };
    }
    const dt = t - T_VICTORY;
    return { gain: 0.96 * spec.padBaseGain * Math.exp(-dt * 0.68), cutoff: 3200 * Math.exp(-dt * 0.45) + 800, res: 0.25 };
  };
  const [padL, padR] = renderLiquidJunoPad(N, padChordAt, padState, { rng });
  highpassStereoInPlace(padL, padR, 380);
  for (let i = 0; i < N; i++) {
    hallSendL[i] += padL[i] * 0.48;
    hallSendR[i] += padR[i] * 0.48;
  }

  // 2. Signature Dream-Swells & Impacts at Cinematic Cuts
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderLushReverseSwell(chord, durSec, gain, rng);
    highpassStereoInPlace(sL, sR, 380);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
    mixAddStereo(hallSendL, hallSendR, Math.round((tPeak - durSec) * SR), sL, sR, 0.60);
  };
  addSwell(T_DROP1, 1.60, spec.chart[is74 ? 2 : 3], 0.80);
  addSwell(tWardenBeat, 1.50, spec.chart[is74 ? 6 : 10], 0.88);
  addSwell(T_VICTORY, 1.05, spec.chart[spec.chart.length - 1], 0.70);

  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderCinematicImpact(midi, 0.95, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.72);
  };
  addImpact(T_SIGIL, 33, 0.46);
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.64);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.54);
  addImpact(tWardenBeat, spec.chart[is74 ? 6 : 10].bassMidi, 0.66);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.74);
  addImpact(T_VICTORY, 33, 0.66);

  // 3. RENDER COMPOSED HAUNTING LEITMOTIFS (HUMAN RUBATO PHRASING — THE EMOTIONAL SOUL!)
  for (const n of spec.motifNotes) {
    const sl = slots[n.bar];
    const ch = spec.chart[n.bar];
    const t0 = sl.t0 + n.step * sl.stepSec + (n.rubatoMs ?? 0) / 1000;
    const dur = Math.max(0.35, n.dur * sl.stepSec);
    const idx = Math.round(t0 * SR);

    if (n.timbre === 'glass') {
      const [gL, gR] = renderEerieGlassNote(n.m, dur, n.vel, {
        pan: (n.bar % 2 === 0 ? 0.22 : -0.22), bowed: dur > 0.85, shimmerRate: 3.6, rng,
      });
      mixAddStereo(melDryL, melDryR, idx, gL, gR, 0.82);
      mixAddStereo(hallSendL, hallSendR, idx, gL, gR, 1.05);
    } else if (n.timbre === 'rhodes') {
      const [rL, rR] = renderDreamRhodes(n.m, dur, n.vel, { pan: -0.18, bellAmt: 0.60, rng });
      mixAddStereo(melDryL, melDryR, idx, rL, rR, 0.80);
      mixAddStereo(hallSendL, hallSendR, idx, rL, rR, 0.92);
    } else {
      const [pL, pR] = renderTapeGrandPiano(n.m, dur, n.vel, {
        sympatheticMidis: ch.voicing, brightness: 1.14, sustainSec: 1.85, pan: -0.10, tapeWow: 1.15, rng,
      });
      mixAddStereo(melDryL, melDryR, idx, pL, pR, 0.84);
      mixAddStereo(hallSendL, hallSendR, idx, pL, pR, 0.96);
    }
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'melody' });
  }

  // 4. SPARSE HARMONIC ACCOMPANIMENT & MYSTERIOUS TEXTURE (NEVER DROWNING THE LEITMOTIF!)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesHigh = chordTonesInRange(ch, 67, 86, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';

    const playChordBloom = (tSec, gain = 0.42, useRhodes = false) => {
      // Open upper-3 voices only (keeps 180-360 Hz clean!)
      ch.voicing.slice(1).forEach((m, k) => {
        const idx = Math.round((tSec + k * 0.024) * SR);
        if (useRhodes) {
          const [rL, rR] = renderDreamRhodes(m, 1.35, 0.68, { pan: lerp(-0.38, 0.38, k / 2), bellAmt: 0.56, rng });
          mixAddStereo(melDryL, melDryR, idx, rL, rR, gain);
          mixAddStereo(hallSendL, hallSendR, idx, rL, rR, gain * 0.92);
        } else {
          const [pL, pR] = renderTapeGrandPiano(m, 1.25, 0.64, {
            sympatheticMidis: ch.voicing, brightness: 1.06, sustainSec: 1.5, pan: lerp(-0.34, 0.34, k / 2), tapeWow: 1.1, rng,
          });
          mixAddStereo(melDryL, melDryR, idx, pL, pR, gain);
          mixAddStereo(hallSendL, hallSendR, idx, pL, pR, gain * 0.90);
        }
        pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'chord' });
      });
    };

    // Waveguide Harp waterfalls ONLY at key emotional punctuation cuts (Flashes, Bastion & Victory!)
    if (isBastionFloat) {
      emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.35, {
        lo: 60, hi: 86, dir: -1, vel: 0.76, gain: 0.60, brightness: 0.92, rng,
      });
    } else if (isBastionInhale) {
      emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.42, 0.95, {
        lo: 62, hi: 86, dir: 1, vel: 0.76, gain: 0.56, brightness: 0.96, rng,
      });
    } else if (isOutro) {
      emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 1.10, {
        lo: 58, hi: 89, dir: 1, vel: 0.88, gain: 0.68, brightness: 0.98, rng,
      });
      playChordBloom(sl.t0, 0.54, spec.style === 'liminal_mirror');
    } else if (isAct1 || isAct3) {
      const isFlashDownbeat = is74 ? true : (sl.actIdx % 2 === 0);
      if (isFlashDownbeat) {
        playChordBloom(sl.t0, isAct3 ? 0.44 : 0.38, spec.style === 'liminal_mirror');
      }
      // Lush harp waterfall ONLY on Act III Flash cuts (huge emotional lift!)
      if (isAct3 && isFlashDownbeat) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, 0.48, {
          lo: 62, hi: 88, dir: (sIdx % 2 === 0 ? 1 : -1), vel: 0.78, gain: 0.52, brightness: 0.96, rng,
        });
      }
      // I4 signature: Eerie spinning 5-against-7 high waveguide harp spiral!
      if (spec.style === 'valkyrie_spiral') {
        for (let st = 0; st < sl.steps; st += 5) {
          const tP = sl.t0 + st * STEP_74;
          if (tP >= sl.t0 + sl.dur - 0.03) break;
          const m = tonesHigh[(Math.floor((sIdx * 28 + st) / 5) * 2) % tonesHigh.length];
          const [hL, hR] = renderWaveguidePluck(m, isAct3 ? 0.72 : 0.62, {
            pan: Math.sin((sIdx * 28 + st) * 0.45) * 0.58, brightness: 0.92, decaySec: 1.15, rng,
          });
          mixAddStereo(melDryL, melDryR, Math.round(tP * SR), hL, hR, isAct3 ? 0.48 : 0.44);
          mixAddStereo(hallSendL, hallSendR, Math.round(tP * SR), hL, hR, 0.66);
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'spiral' });
        }
      }
    } else if (sl.role === 'intro_build') {
      if (spec.style === 'valkyrie_spiral') {
        for (let st = 0; st < 25; st += 5) {
          const m = tonesHigh[(st) % tonesHigh.length];
          const [hL, hR] = renderWaveguidePluck(m, 0.52 + 0.01 * st, { pan: lerp(-0.5, 0.5, st / 25), brightness: 0.90, decaySec: 1.35, rng });
          mixAddStereo(melDryL, melDryR, Math.round((sl.t0 + st * STEP_74) * SR), hL, hR, 0.46);
          mixAddStereo(hallSendL, hallSendR, Math.round((sl.t0 + st * STEP_74) * SR), hL, hR, 0.72);
        }
      } else {
        playChordBloom(sl.t0, 0.40, spec.style === 'liminal_mirror');
      }
    }
  }

  // 5. 4 Ritual Node Eerie Glass-Harp Chimes (frame-exact at 28.367..29.417s!)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 69, 88, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [hL, hR] = renderWaveguidePluck(m, 0.88, { pan: lerp(-0.46, 0.46, idx / 3), brightness: 0.98, decaySec: 1.15, rng });
    mixAddStereo(melDryL, melDryR, Math.round(tNode * SR), hL, hR, 0.62);
    mixAddStereo(hallSendL, hallSendR, Math.round(tNode * SR), hL, hR, 0.90);
    pitchedEvents.push({ bar: slots.length - 2, step: idx * 3, m, layer: 'ritual_node' });
  });

  // 6. Weeping Portamento Cello + Ghostly Morphing Choir (Phase-Coherent Mono-Safe!)
  for (const n of spec.celloNotes) {
    const sl = slots[n.bar];
    const t0 = sl.t0 + n.step * sl.stepSec;
    const dur = Math.max(0.32, n.dur * sl.stepSec);
    const [cL, cR] = renderLushCelloNote(n.m, dur, n.vel, {
      glideFrom: n.glideFrom, scoopSemis: n.scoop ?? 0, pan: -0.10, pressure: 0.62,
      attackSec: n.glideFrom ? 0.08 : 0.16, releaseSec: 0.72, rng,
    });
    const idx = Math.round(t0 * SR);
    const g = sl.role === 'bastion_float' ? 0.96 : 0.84;
    mixAddStereo(orchDryL, orchDryR, idx, cL, cR, g);
    mixAddStereo(hallSendL, hallSendR, idx, cL, cR, g * 1.02);
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'cello' });
  }

  for (const n of spec.choirNotes) {
    const sl = slots[n.bar];
    const t0 = sl.t0 + n.step * sl.stepSec;
    const dur = Math.max(0.45, n.dur * sl.stepSec);
    const [vL, vR] = renderLushVocalNote(n.m, dur, n.vel, {
      vowelStart: n.vowelStart ?? 'oo', vowelEnd: n.vowelEnd ?? 'ah',
      pan: 0.12, attackSec: 0.24, releaseSec: 0.88, rng,
    });
    const idx = Math.round(t0 * SR);
    const g = (sl.role === 'act3' || sl.role === 'act3_nodes' || sl.role === 'bastion_inhale') ? 0.80 : 0.66;
    mixAddStereo(orchDryL, orchDryR, idx, vL, vR, g);
    mixAddStereo(hallSendL, hallSendR, idx, vL, vR, g * 1.18);
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'choir' });
  }

  // 7. DYNAMIC AUTO-DUCKED DREAM CATHEDRAL FX CHAIN (DREAMY + RAZOR-SEPARATED ON PHONE SPEAKERS!)
  highpassStereoInPlace(melDryL, melDryR, 230);
  highpassStereoInPlace(orchDryL, orchDryR, 250);

  const echoDelaySamp = Math.round(spec.tapeEchoSteps * stepSecBase * SR);
  const [melWithEchoL, melWithEchoR] = applyWetTapeEcho(melDryL, melDryR, echoDelaySamp, {
    feedback: spec.tapeEchoFb, wet: spec.tapeEchoWet, dampHz: 6400, hpHz: 460, flutterDepthSamp: 6.2, flutterHz: 1.25,
  });
  const echoTailL = new Float32Array(N), echoTailR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    echoTailL[i] = melWithEchoL[i] - melDryL[i];
    echoTailR[i] = melWithEchoR[i] - melDryR[i];
  }

  const [grainL, grainR] = renderGranularCloud(melDryL, melDryR, {
    grainCount: spec.grainCount, minMs: 95, maxMs: 225,
    octaveProb: spec.grainOctProb, reverseProb: spec.grainRevProb,
    spreadSec: 0.42, wetGain: spec.grainGain, rng,
  });
  highpassStereoInPlace(grainL, grainR, 540);

  for (let i = 0; i < N; i++) {
    hallSendL[i] += echoTailL[i] * 0.48 + grainL[i] * 0.58;
    hallSendR[i] += echoTailR[i] * 0.48 + grainR[i] * 0.58;
  }

  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: spec.hallHp,
    preDelayMs: 52, shimmerMix: spec.hallShimmer, modDepth: 11.5,
  });

  const dryRefL = new Float32Array(N), dryRefR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dryRefL[i] = melDryL[i] + orchDryL[i];
    dryRefR[i] = melDryR[i] + orchDryR[i];
  }
  const wetDuck = computeDryDuckEnvelope(dryRefL, dryRefR, {
    attackMs: 4.5, releaseMs: 135, threshold: 0.06, maxDuck: 0.64,
  });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const wd = wetDuck[i];
    musicL[i] = melDryL[i] * 1.08 + orchDryL[i] * 1.04 + padL[i] * (0.48 + 0.52 * wd)
      + (echoTailL[i] * 0.94 + grainL[i] * 0.78 + hallL[i] * spec.hallWet) * wd;
    musicR[i] = melDryR[i] * 1.08 + orchDryR[i] * 1.04 + padR[i] * (0.48 + 0.52 * wd)
      + (echoTailR[i] * 0.94 + grainR[i] * 0.78 + hallR[i] * spec.hallWet) * wd;
  }

  // 8. FRANTIC, RESTLESS, SLICING KINETIC PERCUSSION ENGINE (ZERO QUIRKY DEMO FEEL — PURE TENSION & FRENZY!)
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
  const emitClap = (tSec, vel, opts = {}, ambSend = 0.38) => {
    if (tSec < 0 || tSec >= TARGET_DURATION) return;
    snapTimes.push(tSec);
    const [cL, cR] = synthMultiTapClap(vel, { ...opts, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, cL, cR, 0.90);
    if (ambSend > 0) mixAddStereo(drumAmbSendL, drumAmbSendR, idx, cL, cR, ambSend);
  };
  const emitAirSuck = (tTarget, vel, durSec = 0.14, pan = 0) => {
    const tStart = tTarget - durSec - 0.004;
    if (tStart < 0) return;
    const [aL, aR] = synthReverseAirSuck(vel, { durSec, pan, fc: 6400, rng });
    mixAddStereo(drumDryL, drumDryR, Math.round(tStart * SR), aL, aR, 0.84);
  };
  const emitTick = (tSec, vel, pan = 0, fc = 7800) => {
    const [fL, fR] = synthFoleyTick(vel, { pan, fc, rng });
    mixAddStereo(drumDryL, drumDryR, Math.round(tSec * SR), fL, fR, 0.70);
  };
  const emitShaker = (tSec, vel, accent = false, pan = 0.24) => {
    const [shL, shR] = synthOrganicShaker(vel, { accent, pan, bright: 1.05, rng });
    mixAddStereo(drumDryL, drumDryR, Math.round(tSec * SR), shL, shR, 0.74);
  };
  const emitRide = (tSec, vel, bell = false, pan = -0.30) => {
    const [rL, rR] = synthSilkyRide(vel, { bell, pan, rng });
    const idx = Math.round(tSec * SR);
    mixAddStereo(drumDryL, drumDryR, idx, rL, rR, 0.74);
    mixAddStereo(drumAmbSendL, drumAmbSendR, idx, rL, rR, 0.24);
  };

  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const tAt = (st, microMs = 0) => sl.t0 + st * stepSecBase + microMs / 1000;

    // ZERO drums in Intro Void, Dark Bastion, Bastion Inhale, or Victory Outro!
    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') {
      // Nervous accelerating ghost-snare whisper right before Flash #1!
      if (sl.role === 'intro_build') {
        const preEnd = sl.t0 + sl.dur;
        emitAirSuck(preEnd, 0.70, 0.24, 0);
        const startS = is74 ? 22.0 : 12.0, endS = is74 ? 27.5 : 15.6;
        for (let k = 0; k < 6; k++) {
          const u = k / 5;
          emitSnare(tAt(lerp(startS, endS, Math.pow(u, 0.85))), 0.34 + 0.34 * u, {
            style: 'ghost', pitchSemis: u * 4.5, pan: (k % 2 === 0 ? -0.24 : 0.24),
          }, 0.28);
        }
      }
      continue;
    }

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isNodesBar = sl.role === 'act3_nodes';
    const isEndAct1 = is74 ? (sIdx === 4) : (sIdx === 8);
    const pIdx = sl.actIdx ?? 0;

    // ---- FRANTIC BREAKCORE / LIQUID JUNGLE (I1) ----
    if (spec.percStyle === 'frantic_breakcore_44') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 12.0 : sl.steps);
      const ph = pIdx % 4;

      if (ph === 0) {
        // Slicing 2-step + rapid 32nd-note pitched ghost-snare skitter!
        emitKick(tAt(0), 1.04, { tight: true });
        emitKick(tAt(2.5), 0.72, { ghost: true });
        emitKick(tAt(10), 0.96, { tight: true });
        emitAirSuck(tAt(4, 5), 0.56, 0.11, 0);
        emitSnare(tAt(4, 5), 1.00, { style: 'jungle_chop', pitchSemis: 0.5 }, 0.30);
        // Frantic 32nd ghost-snare flutter between beats 2 & 3!
        [[6.5, 0.58, 2.0, -0.26], [7.0, 0.68, 3.5, 0.24], [7.5, 0.56, 1.5, -0.18]].forEach(([st, v, p, pan]) => {
          if (st < lim) emitSnare(tAt(st), v, { style: 'ghost', pitchSemis: p, pan }, 0.20);
        });
        if (12 < lim) emitSnare(tAt(12, 4), 1.02, { style: 'jungle_chop', pitchSemis: 1.5 }, 0.34);
        if (14.5 < lim) emitSnare(tAt(14.5), 0.78, { style: 'jungle_chop', pitchSemis: 4.0, pan: 0.24 }, 0.26);
      } else if (ph === 1) {
        // Sudden 1-beat tension drop -> blistering climbing 32nd breakcore burst!
        emitKick(tAt(0), 1.04, { tight: true });
        emitKick(tAt(6), 0.88, { tight: true });
        emitClap(tAt(4, 8), 0.94, { snapMix: 0.62 }, 0.36);
        const burst = isClimax
          ? [[10.5, 0.66, 0], [11.0, 0.74, 1.5], [11.5, 0.80, 3], [12.0, 0.98, 1], [13.0, 0.78, 4], [13.5, 0.84, 5.5], [14.25, 0.90, 7], [15.0, 0.96, 3.5]]
          : [[11.0, 0.66, 1], [11.5, 0.74, 2.5], [12.0, 0.96, 1], [14.0, 0.76, 3.5], [14.75, 0.86, 5.0]];
        burst.forEach(([st, v, p], k) => {
          if (st < lim) emitSnare(tAt(st), v, { style: 'jungle_chop', pitchSemis: p, pan: k % 2 === 0 ? -0.26 : 0.26 }, 0.26);
        });
      } else if (ph === 2) {
        // Halftime cliff-drop on 0..8 -> frantic doubletime eruption on 9..16!
        emitKick(tAt(0), 1.08, { pitchSemis: -0.5 });
        emitAirSuck(tAt(8, 8), 0.72, 0.16, 0);
        emitClap(tAt(8, 8), 1.00, { snapMix: 0.68 }, 0.44);
        emitSnare(tAt(8, 4), 0.96, { style: 'jungle_chop', pitchSemis: -1.0 }, 0.34);
        emitKick(tAt(10.5), 0.90, { tight: true });
        [[11.5, 0.70, 2], [12.5, 0.86, 3.5], [13.25, 0.78, 5], [14.0, 0.94, 2], [14.75, 0.82, 6], [15.25, 0.92, 4]].forEach(([st, v, p], k) => {
          if (st < lim) emitSnare(tAt(st), v, { style: 'jungle_chop', pitchSemis: p, pan: k % 2 === 0 ? 0.28 : -0.28 }, 0.24);
        });
      } else {
        // Frantic rolling break into next Flash cut!
        emitKick(tAt(0), 1.04, { tight: true });
        emitKick(tAt(3), 0.74, { ghost: true });
        emitKick(tAt(9.5), 0.94, { tight: true });
        emitSnare(tAt(4, 4), 0.98, { style: 'jungle_chop', pitchSemis: 1.0 }, 0.30);
        emitSnare(tAt(6.5), 0.68, { style: 'ghost', pitchSemis: 3.0, pan: -0.24 }, 0.22);
        emitSnare(tAt(7.5), 0.72, { style: 'ghost', pitchSemis: 4.5, pan: 0.24 }, 0.22);
        if (12 < lim) {
          emitAirSuck(tAt(12, 4), 0.64, 0.12, 0);
          emitSnare(tAt(12, 4), 1.04, { style: 'jungle_chop', pitchSemis: 2.0 }, 0.38);
          emitSnare(tAt(14.0), 0.80, { style: 'jungle_chop', pitchSemis: 4.5, pan: -0.24 }, 0.26);
          emitSnare(tAt(14.5), 0.86, { style: 'jungle_chop', pitchSemis: 6.0, pan: 0.24 }, 0.26);
          emitSnare(tAt(15.25), 0.94, { style: 'jungle_chop', pitchSemis: 3.0 }, 0.28);
        }
      }
      // Nervous breathy ride & darting micro-ticks (propulsive frenzy, zero flat hi-hat!)
      [0, 2, 5.5, 6.5, 10, 14].forEach((st, idx) => {
        if (st >= lim) return;
        if (isClimax && (st === 0 || st === 2 || st === 6.5 || st === 10 || st === 14)) {
          emitRide(tAt(st, idx % 2 === 1 ? 6 : 0), st === 0 ? 0.80 : 0.60, st === 0, -0.28);
        } else {
          emitShaker(tAt(st, idx % 2 === 1 ? 8 : 0), isClimax ? 0.76 : 0.60, st === 2, idx % 2 === 0 ? 0.28 : -0.28);
        }
      });
      if (isEndAct1) {
        emitAirSuck(tAt(12.2, 6), 0.68, 0.18, 0);
        emitClap(tAt(12.2, 6), 0.94, { snapMix: 0.68 }, 0.56);
      }
    }

    // ---- RESTLESS FRANTIC BROKEN-BEAT IN 7/4 (I2) & ACCELERATING FRENZY (I4) ----
    if (spec.percStyle === 'frantic_broken_74' || spec.percStyle === 'accelerating_frenzy_74') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 22.0 : sl.steps);
      const tensionRamp = isClimax ? 1.0 : lerp(0.55, 1.0, pIdx / 2);

      // Driving, uneasy 7/4 kicks with nervous double-kicks!
      const kList = (pIdx % 2 === 0)
        ? [[0, 1.02, 0, false], [3.5, 0.68, 1.2, true], [11.5, 0.90, -0.4, false], [16, 0.96, 0, false], [22.5, 0.84, 0.5, false]]
        : [[0, 1.04, 0, false], [6.0, 0.84, -0.3, false], [15.0, 0.70, 1.0, true], [16.0, 0.96, 0, false], [24.0, 0.82, 0, false]];
      for (const [st, v, p, g] of kList) {
        if (st >= lim) continue;
        emitKick(tAt(st, g ? -6 : 0), v * (isClimax ? 1.06 : 0.92), { pitchSemis: p, ghost: g, tight: true });
      }

      // Dramatic reverse-sucked displaced claps & sharp slicing rimshots!
      const hits = (pIdx % 2 === 0)
        ? [[6, 'clap', 0.96, 10, true], [18, 'rim', 0.94, 6, false], [24, 'jungle_chop', 0.94, 4, true]]
        : [[4, 'jungle_chop', 0.94, 6, false], [12.5, 'clap', 0.98, 12, true], [20.5, 'jungle_chop', 0.96, 6, true]];
      for (const [st, kind, v, ms, suck] of hits) {
        if (st >= lim) continue;
        const th = tAt(st, ms);
        if (suck) emitAirSuck(th, 0.66 * tensionRamp, 0.15, kind === 'clap' ? 0.14 : -0.14);
        if (kind === 'clap') emitClap(th, v * (isClimax ? 1.06 : 0.92), { snapMix: 0.66 }, 0.42);
        else emitSnare(th, v * (isClimax ? 1.05 : 0.92), { style: kind, pitchSemis: isClimax ? 1.5 : 0.5 }, 0.32);
      }

      // FRANTIC skittering 32nd-note pitched snare flurries (intensifies across Act I -> explodes in Act III!)
      const flurry = isClimax
        ? [[8.5, 0.66, 1], [9.0, 0.74, 2.5], [9.5, 0.80, 4], [14.0, 0.70, 2], [14.5, 0.80, 4], [15.0, 0.86, 5.5], [25.0, 0.74, 2], [25.5, 0.82, 4], [26.0, 0.90, 6], [26.75, 0.94, 3]]
        : (pIdx >= 1
            ? [[9.0, 0.58, 1.5], [9.5, 0.68, 3], [14.2, 0.62, 2], [14.8, 0.72, 4], [25.2, 0.68, 2.5], [26.0, 0.78, 4.5]]
            : [[14.0, 0.52, 1], [14.75, 0.62, 2.5], [25.5, 0.60, 2]]);
      for (const [st, v, p] of flurry) {
        if (st >= lim) continue;
        emitSnare(tAt(st), v, { style: isClimax ? 'jungle_chop' : 'ghost', pitchSemis: p, pan: (Math.round(st * 2) % 2 === 0 ? -0.28 : 0.28) }, 0.24);
      }

      // Nervous taut ticking pulse & shimmering ride in Act III
      [2, 5, 8, 11, 16, 19, 22, 26].forEach((st, idx) => {
        if (st >= lim) return;
        if (isClimax && (idx % 2 === 0)) emitRide(tAt(st, 4), idx === 0 ? 0.78 : 0.56, st === 16, -0.30);
        else emitTick(tAt(st, idx % 2 === 1 ? 8 : -3), 0.54 * tensionRamp, idx % 2 === 0 ? 0.34 : -0.34, 8200);
      });
      if (isEndAct1) {
        const tB = tAt(23.0, 10);
        emitAirSuck(tB, 0.72, 0.20, 0);
        emitClap(tB, 0.96, { snapMix: 0.70 }, 0.56);
      }
    }

    // ---- NERVOUS APHEX x BURIAL GLITCH-BREAKS IN 4/4 (I3) ----
    if (spec.percStyle === 'nervous_glitch_44') {
      const lim = isNodesBar ? 9.5 : (isEndAct1 ? 12.0 : sl.steps);
      const ph = pIdx % 4;
      emitKick(tAt(0), 1.04, { tight: true });
      if (ph % 2 === 0) {
        emitKick(tAt(10.5, 4), 0.92, { tight: true });
        emitAirSuck(tAt(6, 14), 0.66, 0.16, -0.14);
        emitClap(tAt(6, 14), isClimax ? 1.00 : 0.90, { snapMix: 0.72, pitchSemis: -1.0 }, 0.46); // Deeply haunting displaced clap!
        // Sudden Aphex-style razor 32nd micro-stutter burst!
        [[11.5, 0.62, 3], [11.85, 0.72, 5], [12.2, 0.80, 7], [13.5, 0.92, 1]].forEach(([st, v, p], k) => {
          if (st < lim) emitSnare(tAt(st), v, { style: 'jungle_chop', pitchSemis: p, pan: k % 2 === 0 ? -0.32 : 0.32 }, 0.24);
        });
      } else {
        emitKick(tAt(5.5, -5), 0.72, { ghost: true });
        emitKick(tAt(9.5), 0.92, { tight: true });
        emitAirSuck(tAt(4, 12), 0.60, 0.14, 0.12);
        emitSnare(tAt(4, 12), 0.96, { style: 'rimshot', pitchSemis: 1.0 }, 0.34);
        if (12 < lim) {
          emitAirSuck(tAt(12, 12), 0.66, 0.15, 0);
          emitClap(tAt(12, 12), 0.98, { snapMix: 0.68 }, 0.44);
        }
        // Nervous trailing 32nd glitch-flurry into next bar!
        [[14.0, 0.64, 2], [14.35, 0.74, 4.5], [14.7, 0.82, 6.5], [15.15, 0.90, 3]].forEach(([st, v, p], k) => {
          if (st < lim) emitSnare(tAt(st), v, { style: 'jungle_chop', pitchSemis: p, pan: k % 2 === 0 ? 0.30 : -0.30 }, 0.24);
        });
      }
      // Darting unquantized vinyl foley ticks & brushed ghost air
      [1.8, 3.4, 7.6, 8.9, 10.8, 13.8].forEach((st, idx) => {
        if (st >= lim) return;
        if (idx % 2 === 0) emitTick(tAt(st, (rng() - 0.5) * 12), isClimax ? 0.68 : 0.54, idx % 4 === 0 ? -0.44 : 0.44, 6800 + idx * 500);
        else emitShaker(tAt(st, 8), isClimax ? 0.70 : 0.56, idx === 3, idx % 4 === 1 ? 0.34 : -0.34);
      });
      if (isClimax) emitRide(tAt(0), 0.78, true, -0.28);
      if (isEndAct1) {
        emitAirSuck(tAt(12.2, 12), 0.70, 0.20, 0);
        emitClap(tAt(12.2, 12), 0.94, { snapMix: 0.74, pitchSemis: -1.0 }, 0.58);
      }
    }

    // ---- CLIMBING FRANTIC BREAKBEAT ROLL ACROSS THE 4 RITUAL NODES (ALL TRACKS!) ----
    if (isNodesBar) {
      const startSt = is74 ? 9.5 : 9.8, endSt = is74 ? 13.75 : 15.72;
      for (let k = 0; k < 12; k++) {
        const u = k / 11;
        const tHit = tAt(lerp(startSt, endSt, Math.pow(u, 0.84)));
        if (tHit >= T_VICTORY - 0.015) break;
        const vel = lerp(0.70, 1.08, u);
        emitSnare(tHit, vel, {
          style: 'jungle_chop',
          pitchSemis: u * 8.0,
          pan: (k % 2 === 0 ? -1 : 1) * (0.12 + 0.30 * u),
        }, 0.28);
      }
    }
  }

  // Tight airy room space ONLY for drum snares/claps (HPF 580 Hz, zero kick mud!)
  const [drumAmbL, drumAmbR] = renderLushShimmerHall(drumAmbSendL, drumAmbSendR, {
    decay: 0.56, dampHz: 7800, hpHz: 580, preDelayMs: 9, shimmerMix: 0.0, modDepth: 5.0,
  });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = (drumDryL[i] * 0.92 + Math.tanh(drumDryL[i] * 1.42) * 0.16 + drumAmbL[i] * 0.34) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.92 + Math.tanh(drumDryR[i] * 1.42) * 0.16 + drumAmbR[i] * 0.34) * spec.drumGain;
  }

  // 9. Breathing, Emotional Sub-Bass
  const subState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.48, gain: spec.subWeight, drive: 0.20 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.2 ? Math.exp(-dt * 2.4) * 0.58 : 0, gain: spec.subWeight, drive: 0.12 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.74, gain: spec.subWeight, drive: 0.22 + 0.24 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 7.5) * 0.76, gain: spec.subWeight, drive: 0.36 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 14.0) * 0.56, gain: spec.subWeight, drive: 0.10 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    const phrasePulse = is74
      ? (stepF < 15.5 ? Math.exp(-stepF * 0.060) : Math.exp(-(stepF - 15.5) * 0.080))
      : Math.exp(-(stepF % 8) * 0.090);
    const gate = (0.60 + 0.44 * phrasePulse) * (isClimax ? 1.06 : 0.94);
    return { targetMidi: ch.bassMidi, glideSec: 0.032, gate, gain: spec.subWeight, drive: isClimax ? 0.54 : 0.32 };
  };
  const [subL, subR] = renderBreathingSub(N, timeChord, subState);

  // 10. Dual-Trigger Sidechain Pocket
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.115 * SR), relS = Math.round(0.080 * SR), atk = Math.round(0.0025 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.040 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.36 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.68 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.026 * SR))));
    }
  }
  for (const ts of snapTimes) {
    const sIdx = Math.round(ts * SR), rel = Math.round(0.068 * SR), atk = Math.round(0.002 * SR);
    for (let i = 0; i < rel; i++) {
      const idx = sIdx + i; if (idx >= N) break;
      const env = i < atk ? i / atk : Math.exp(-(i - atk) / (0.024 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.22 * env);
    }
  }

  // 11. Master Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.16
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.10
      : (t >= T_VICTORY) ? 1.16
      : 1.05;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.98, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.62
      : t < T_DROP2 ? lerp(0.64, 1.06, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.16
      : 0.96;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    mixL[i] = (mid + side) * macroGain * outroGain;
    mixR[i] = (mid - side) * macroGain * outroGain;
  }

  // 12. Velvety Crystal Master EQ + Transparent Lookahead Limiter (Dreamy silk, zero brittle harshness!)
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));

  applyCrystalMasterEQ(trimL, trimR, {
    hpHz: 28,
    mudCutDb: -2.8,
    presenceBoostDb: 1.2,
    airBoostDb: 2.0,
  });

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

  // 13. Automated Music-Theory Audit Gate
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
  const ids = vArg === 'all' ? ['i1', 'i2', 'i3', 'i4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderEvocativeVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
