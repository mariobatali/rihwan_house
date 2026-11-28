#!/usr/bin/env node
// Organic-Virtuoso & Liquid Micro-Percussion Kinetic Trailer Composer
// Deeply inspired by the musical & sonic DNA of:
//   - Djrum — "A Tune For Us" (136 BPM chamber piano cascades, weeping portamento cello, tactile jazz-tech broken beat)
//   - Djrum — "Waxcap" (132.5 BPM harp glissandos, liquid FM chirps, wooden-glass marimba rolls, Phrygian-Dorian dark sub bounce)
// Frame-locked to `promo/5.0/TRAILER_KINETIC_TIMINGS.md` (36.57s, 8 Invert Flashes, Beatless Bastion + Warden Kill, 4 Ritual Nodes, Am9 Sanctus Outro).
//
// Usage:
//   node tools/music/compose_djrum_study.mjs --variant all
//   node tools/music/compose_djrum_study.mjs --variant d1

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
  pc,
} from './theory.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PARENT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DEFAULT_OUT_DIR = fs.existsSync(path.join(PARENT_ROOT, 'other_resources'))
  ? path.join(PARENT_ROOT, 'renders')
  : path.join(SCRIPT_DIR, 'renders');

const SR = 44100;
const TAU = Math.PI * 2;
const TARGET_DURATION = 36.57;

// Exact trailer landmarks from TRAILER_KINETIC_TIMINGS.md
const T_SIGIL   = 0.850;
const T_BLACK   = 2.500;
const T_DROP1   = 4.467;  // Flash #1
const T_BASTION = 13.667; // Dark Bastion breather begins (no flash)
const T_KILL_BW = 16.983; // Bastion Warden shatter
const T_DROP2   = 17.367; // Flash #4 (Double-Drop)
const T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417];
const T_VICTORY = 29.817; // Flash #8 (Native Victory Flash)

// ---------------------------------------------------------------- Two Zero-Warp Frame-Locked Grids
// Grid A: 135.2 BPM in flowing 7/4 (4+3, 28 sixteenth-steps per cycle = 3.1065s -> exact 8-flash lock!)
const BPM_74   = 135.2;
const BEAT_74  = 60.0 / BPM_74;        // 0.443787 s
const STEP_74  = BEAT_74 / 4;          // 0.110947 s
const CYCLE_74 = 7 * BEAT_74;          // 3.106509 s (exact match to 3.10s average flash window!)
const T_INHALE_74 = T_DROP2 - 4 * BEAT_74; // 15.5919 s (exact 4-beat inhale; Beat 4 = 16.923s near 16.983s Warden kill!)

const SLOTS_74 = [
  { id: 0,  t0: 0.000,                  dur: T_DROP1 - CYCLE_74,               steps: 12, stepSec: STEP_74, role: 'void' },
  { id: 1,  t0: T_DROP1 - CYCLE_74,     dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'intro_build' },
  // Act I: 3 x 7/4 cycles (Flashes #1, #2, #3)
  { id: 2,  t0: T_DROP1 + 0 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 0 },
  { id: 3,  t0: T_DROP1 + 1 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 1 },
  { id: 4,  t0: T_DROP1 + 2 * CYCLE_74, dur: T_BASTION - (T_DROP1 + 2*CYCLE_74), steps: 28, stepSec: STEP_74, role: 'act1', actIdx: 2 },
  // Act II: Beatless Bastion Float (1.925s) + Exact 4-Beat Inhale (1.775s)
  { id: 5,  t0: T_BASTION,              dur: T_INHALE_74 - T_BASTION,          steps: 16, stepSec: (T_INHALE_74 - T_BASTION)/16, role: 'bastion_float' },
  { id: 6,  t0: T_INHALE_74,            dur: 4 * BEAT_74,                      steps: 16, stepSec: STEP_74, role: 'bastion_inhale' },
  // Act III: 4 x 7/4 cycles (Flashes #4, #5, #6, #7 -> 4 Ritual Nodes -> Flash #8 Victory!)
  { id: 7,  t0: T_DROP2 + 0 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 0 },
  { id: 8,  t0: T_DROP2 + 1 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 1 },
  { id: 9,  t0: T_DROP2 + 2 * CYCLE_74, dur: CYCLE_74,                         steps: 28, stepSec: STEP_74, role: 'act3', actIdx: 2 },
  { id: 10, t0: T_DROP2 + 3 * CYCLE_74, dur: CYCLE_74 * 0.5,                   steps: 14, stepSec: STEP_74, role: 'act3', actIdx: 3 },
  { id: 11, t0: T_DROP2 + 3.5*CYCLE_74, dur: T_VICTORY - (T_DROP2 + 3.5*CYCLE_74), steps: 14, stepSec: STEP_74, role: 'act3_nodes', actIdx: 4 },
  // Sanctus Victory Outro
  { id: 12, t0: T_VICTORY,              dur: TARGET_DURATION - T_VICTORY,      steps: 16, stepSec: STEP_74, role: 'outro' },
];

// Grid B: 154.5 BPM in elastic 4/4 (16 sixteenth-steps per bar = 1.5534s, 2 bars = 3.1068s, Beat 4 inhale = 16.979s [4ms from Warden kill!])
const BPM_44  = 154.5;
const BAR_44  = 240.0 / BPM_44;       // 1.553398 s
const STEP_44 = BAR_44 / 16;          // 0.097087 s
const T_INHALE_44 = T_DROP2 - BAR_44; // 15.8136 s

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

// ---------------------------------------------------------------- DSP Utilities
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mtof = (m, detCents = 0) => 440 * Math.pow(2, (m - 69 + detCents / 100) / 12);
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
function panGains(pan) {
  const c = clamp(pan, -1, 1);
  return [Math.cos((c + 1) * Math.PI / 4), Math.sin((c + 1) * Math.PI / 4)];
}

class SVF {
  constructor(fc = 1000, q = 0.707) {
    this.ic1 = 0; this.ic2 = 0; this.lp = 0; this.bp = 0; this.hp = 0;
    this.set(fc, q);
  }
  set(fc, q = 0.707) {
    const g = Math.tan(Math.PI * clamp(fc, 14, SR * 0.44) / SR);
    this.k = 1 / Math.max(0.10, q);
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  tick(x) {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = x - this.k * v1 - v2;
    return v2;
  }
}

function polyblep(t, dt) {
  if (dt <= 0) return 0;
  if (t < dt) { const u = t / dt; return u + u - u * u - 1; }
  if (t > 1 - dt) { const u = (t - 1) / dt; return u * u + u + u + 1; }
  return 0;
}

function mixAdd(L, R, startIdx, srcL, srcR, gain = 1, pan = 0) {
  const [gL, gR] = panGains(pan);
  const len = srcL.length, maxN = L.length;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= maxN) continue;
    L[idx] += srcL[i] * gain * gL;
    R[idx] += (srcR ? srcR[i] : srcL[i]) * gain * gR;
  }
}

function mixAddStereo(L, R, startIdx, srcL, srcR, gain = 1) {
  const len = srcL.length, maxN = L.length;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= maxN) continue;
    L[idx] += srcL[i] * gain;
    R[idx] += srcR[i] * gain;
  }
}

// ---------------------------------------------------------------- BESPOKE DJRUM-INSPIRED INSTRUMENTS

// 1. Intimate Virtuoso Concert Piano ("A Tune For Us" — crisp woody hammer knock, sparkling harmonic bloom, natural string chorus)
function renderConcertPianoNote(midi, durSec, vel = 0.82, { brightness = 1.08, sustainSec = 1.65, pan = null, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const B = 0.00024 * Math.pow(2, (midi - 60) / 24); // Realistic piano string inharmonicity!
  const partials = [
    { k: 1, amp: 1.00, decayMul: 1.00 },
    { k: 2, amp: 0.62, decayMul: 0.72 },
    { k: 3, amp: 0.36, decayMul: 0.50 },
    { k: 4, amp: 0.22, decayMul: 0.34 },
    { k: 5, amp: 0.13, decayMul: 0.24 },
    { k: 6, amp: 0.07, decayMul: 0.17 },
    { k: 7, amp: 0.04, decayMul: 0.12 },
  ];
  const baseTau = clamp(2.40 * Math.pow(60 / Math.max(36, midi), 0.74), 0.65, 3.2);
  const velBright = clamp((0.40 + 0.65 * vel) * brightness, 0.35, 1.55);
  // Triple-string unison chorus micro-detuning (genuine acoustic shimmer!)
  const det2 = Math.pow(2, 1.15 / 1200), det3 = Math.pow(2, -0.95 / 1200);
  const ph1 = partials.map(() => rng() * TAU);
  const ph2 = partials.map(() => rng() * TAU);
  const ph3 = partials.map(() => rng() * TAU);
  const hammerWood = new SVF(clamp(320 + (midi - 48) * 26, 220, 2100), 1.6);
  const keyClickBP = new SVF(clamp(1600 + (midi - 55) * 45, 1100, 4200), 1.4);
  const soundboard1 = new SVF(255, 1.7), soundboard2 = new SVF(720, 1.5);
  const toneLP = new SVF(clamp((1700 + 4600 * velBright) * Math.pow(69 / Math.max(45, midi), 0.28), 1100, 9600), 0.68);
  const pPos = pan !== null ? pan : clamp((midi - 62) / 24, -0.58, 0.58);
  const [pL, pR] = panGains(pPos);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.18, sustainSec * 0.42);
  const atkN = Math.round(0.0022 * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    let s1 = 0, s2 = 0, s3 = 0;
    for (let j = 0; j < partials.length; j++) {
      const p = partials[j];
      const fHz = f0 * p.k * Math.sqrt(1 + B * p.k * p.k);
      if (fHz > SR * 0.43) continue;
      const inc = (TAU * fHz) / SR;
      const pw = j === 0 ? 1.0 : Math.pow(velBright, 0.42 * j);
      const env = Math.exp(-t / (baseTau * p.decayMul));
      s1 += Math.sin(ph1[j]) * p.amp * pw * env;
      s2 += Math.sin(ph2[j]) * p.amp * pw * env;
      s3 += Math.sin(ph3[j]) * p.amp * pw * env;
      ph1[j] += inc; ph2[j] += inc * det2; ph3[j] += inc * det3;
    }
    let knock = 0;
    if (t < 0.024) {
      const n = rng() * 2 - 1;
      const wEnv = Math.exp(-t / 0.0042) * (1 - Math.exp(-t / 0.0005));
      const cEnv = Math.exp(-t / 0.0018);
      knock = (hammerWood.tick(n * 0.65 + Math.sin(TAU * 185 * t) * 0.35) * wEnv * 0.46 + keyClickBP.tick(n) * cEnv * 0.24) * (0.45 + 0.55 * vel);
    }
    const core = (s1 * 0.42 + s2 * 0.30 + s3 * 0.28) * 0.46 + knock;
    soundboard1.tick(core); soundboard2.tick(core);
    const body = Math.tanh((core + soundboard1.bp * 0.20 + soundboard2.bp * 0.14) * 1.12);
    const y = toneLP.tick(body) * atk * rel * vel;
    const spread = (s2 - s3) * 0.11 * atk * rel * vel;
    outL[i] = y * pL + spread;
    outR[i] = y * pR - spread;
  }
  return [outL, outR];
}

// 2. Expressive Weeping Solo Cello / Bowed Violin ("A Tune For Us" — soulful portamento slides, rosin bite, vocal formants)
function renderExpressiveCelloNote(midi, durSec, vel = 0.86, {
  glideFrom = null, scoopSemis = 0, pan = -0.14, brightness = 1.0, pressure = 0.62,
  attackSec = 0.13, releaseSec = 0.55, rng,
} = {}) {
  const isCello = midi < 66;
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fTarget = mtof(midi);
  const fStart = glideFrom !== null ? mtof(glideFrom) : mtof(midi + scoopSemis);
  const glideTau = glideFrom !== null ? 0.095 : (scoopSemis !== 0 ? 0.080 : 0.001);
  const detunes = [-8.5, -3.2, 0.0, 3.4, 8.8];
  const ph = detunes.map(() => rng());
  const vibPhase = rng() * TAU;
  const vibRate = isCello ? 4.9 : 5.5;
  const vibDepth = (isCello ? 13.5 : 15.0) * (0.75 + 0.45 * pressure);
  // Rich woody cello / viola vocal-like body formants (warm acoustic timbre, zero harsh synth edge!)
  const f1 = new SVF(isCello ? 205 : 285, 2.4);
  const f2 = new SVF(isCello ? 495 : 640, 2.4);
  const f3 = new SVF(isCello ? 1180 : 1850, 2.0);
  const rosinBP = new SVF(isCello ? 1700 : 2500, 1.5);
  const hiRoll = midi > 74 ? clamp(1.0 - (midi - 74) * 0.035, 0.58, 1.0) : 1.0;
  const topLP = new SVF((isCello ? 1750 + 950 * pressure : 2200 + 1150 * pressure) * brightness * hiRoll, 0.65);
  const bodyHP = new SVF(isCello ? 75 : 180, 0.707);
  const [pL, pR] = panGains(pan);
  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));
  const panW = [0.80, 0.64, 0.50, 0.36, 0.20];

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    // Expressive bow-pressure phrasing curve (swells warmly through the middle of the note!)
    const phrase = 0.74 + 0.36 * Math.sin(Math.min(1, t / Math.max(0.22, durSec)) * Math.PI);
    const vibOn = clamp((t - 0.14) / 0.26, 0, 1);
    const fNow = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau))
      * Math.pow(2, (Math.sin(TAU * vibRate * t + vibPhase) * vibDepth * vibOn * vibOn) / 1200);
    let sumL = 0, sumR = 0;
    const sawAmt = (0.48 + 0.22 * pressure) * hiRoll;
    for (let v = 0; v < 5; v++) {
      const dt = (fNow * Math.pow(2, detunes[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const voice = (saw * sawAmt + Math.sin(TAU * ph[v]) * (1 - sawAmt)) * 0.22;
      sumL += voice * panW[v]; sumR += voice * (1 - panW[v]);
    }
    const mono = (sumL + sumR) * 0.5, diff = (sumL - sumR) * 0.68;
    const bite = (glideFrom === null && t < 0.11 ? Math.sin(clamp(t / 0.11, 0, 1) * Math.PI) * 0.13 : 0) + 0.036 * pressure;
    const rosin = rosinBP.tick(rng() * 2 - 1) * bite;
    f1.tick(mono); f2.tick(mono); f3.tick(mono);
    let body = mono * 0.36 + f1.bp * 0.58 + f2.bp * 0.44 + f3.bp * (0.18 + 0.12 * pressure) + rosin;
    body = Math.tanh(body * (1.05 + pressure * 0.72));
    bodyHP.tick(body);
    const sig = topLP.tick(bodyHP.hp) * env * phrase * vel * 0.62;
    outL[i] = sig * pL + diff * env * vel * 0.20;
    outR[i] = sig * pR - diff * env * vel * 0.20;
  }
  return [outL, outR];
}

// 3. Celestial Concert Harp ("Waxcap" 0:00-0:20 shimmering glissandos & plucked arpeggios)
function renderHarpNote(midi, vel = 0.78, { pan = 0, brightness = 1.05, decaySec = 1.15, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.4 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const harmonics = [
    { k: 1, amp: 1.00, tau: decaySec * 1.00 },
    { k: 2, amp: 0.46, tau: decaySec * 0.62 },
    { k: 3, amp: 0.21, tau: decaySec * 0.36 },
    { k: 4, amp: 0.09, tau: decaySec * 0.22 },
    { k: 5, amp: 0.04, tau: decaySec * 0.14 },
  ];
  const ph1 = harmonics.map(() => rng() * TAU), ph2 = harmonics.map(() => rng() * TAU);
  const det = Math.pow(2, 2.2 / 1200);
  const fingerBP = new SVF(clamp(f0 * 3.0, 1400, 5400), 1.5);
  const bodyBP = new SVF(360, 1.4);
  const lp = new SVF(clamp(6400 * brightness, 2800, 10000), 0.7);
  const atkN = Math.round(0.0018 * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    let s1 = 0, s2 = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const hm = harmonics[h];
      if (f0 * hm.k > SR * 0.43) continue;
      const e = hm.amp * Math.exp(-t / hm.tau);
      s1 += Math.sin(ph1[h]) * e; s2 += Math.sin(ph2[h]) * e;
      const inc = (TAU * f0 * hm.k) / SR;
      ph1[h] += inc; ph2[h] += inc * det;
    }
    const finger = t < 0.009 ? fingerBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0022) * 0.24 : 0;
    const raw = (s1 + s2) * 0.23 + finger;
    bodyBP.tick(raw);
    const y = lp.tick(raw + bodyBP.bp * 0.15) * atk * vel;
    const sp = (s1 - s2) * 0.07 * atk * vel;
    outL[i] = y * pL + sp; outR[i] = y * pR - sp;
  }
  return [outL, outR];
}

// Sweeping Stereo Harp Glissando (strictly chord + safe extension tones!)
function emitHarpGliss(dstL, dstR, revL, revR, chord, startSec, durSec, {
  lo = 60, hi = 88, dir = 1, vel = 0.72, gain = 0.50, rng,
} = {}) {
  const tones = chordTonesInRange(chord, lo, hi, true);
  if (tones.length < 3) return;
  const seq = dir >= 0 ? tones : [...tones].reverse();
  const n = seq.length;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const tNote = startSec + Math.pow(u, 0.92) * durSec;
    const pan = (u * 2 - 1) * 0.68 * (dir >= 0 ? 1 : -1);
    const [hL, hR] = renderHarpNote(seq[i], vel * (0.72 + 0.28 * Math.sin(u * Math.PI)), {
      pan, brightness: 1.08, decaySec: 1.35, rng,
    });
    const idx = Math.round(tNote * SR);
    mixAddStereo(dstL, dstR, idx, hL, hR, gain);
    mixAddStereo(revL, revR, idx, hL, hR, gain * 0.85);
  }
}

// 4. Wooden-Glass Marimba / Kalimba Mallet ("Waxcap" rapid cascading rolls & woody-glass polyrhythms!)
function renderGlassMarimbaNote(midi, vel = 0.82, { pan = 0, glassAmt = 0.45, decaySec = 0.36, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.5 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = 0, p2 = 0, p3 = 0;
  // Classic marimba bar ratios: 1.00, 3.98 (2 octaves!), + subtle glass 2.756 overtone
  const malBP = new SVF(clamp(f0 * 4.5, 1800, 6800), 1.8);
  const lp = new SVF(clamp(7600, 3000, 10500), 0.7);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0012);
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.43, f0 * 3.98)) / SR;
    p3 += (TAU * Math.min(SR * 0.43, f0 * 2.00)) / SR;
    const wood = Math.sin(p1) * Math.exp(-t / decaySec)
      + 0.32 * Math.sin(p2) * Math.exp(-t / (decaySec * 0.22))
      + glassAmt * 0.24 * Math.sin(p3) * Math.exp(-t / (decaySec * 0.55));
    const mallet = t < 0.008 ? malBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0015) * 0.40 : 0;
    const y = lp.tick(Math.tanh((wood * 0.65 + mallet) * 1.18)) * atk * vel;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 5. "Waxcap" Springy Liquid FM Droplet / Formant Chirp (harmonically tuned organic micro-sound!)
function synthLiquidChirp(midi, vel = 0.70, { bendSemis = 5, durSec = 0.085, pan = 0, mode = 'bubble', rng } = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const fEnd = mtof(midi);
  const fStart = mtof(midi - bendSemis);
  let phC = 0, phM = 0;
  const fmRatio = mode === 'chirp' ? 2.5 : (mode === 'spring' ? 1.5 : 2.0);
  const resBP = new SVF(clamp(fEnd * 1.8, 500, 7200), mode === 'bubble' ? 3.2 : 4.2);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const u = i / N;
    const env = Math.min(1, t / 0.0025) * Math.exp(-t / (durSec * 0.32)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    const pitchEnv = mode === 'spring'
      ? Math.exp(-t / (durSec * 0.22)) * Math.cos(TAU * 18 * t)
      : Math.exp(-t / (durSec * 0.18));
    const f = clamp(fEnd + (fStart - fEnd) * pitchEnv, 120, SR * 0.42);
    const modIdx = (mode === 'chirp' ? 3.2 : 1.6) * Math.exp(-t / (durSec * 0.16));
    phM += (TAU * f * fmRatio) / SR;
    phC += (TAU * f) / SR;
    const sig = Math.sin(phC + modIdx * Math.sin(phM));
    if ((i & 15) === 0) resBP.set(clamp(f * (1.2 + 1.8 * (1 - u)), 300, 8200), mode === 'bubble' ? 2.6 : 3.6);
    resBP.tick(sig);
    const y = Math.tanh((sig * 0.52 + resBP.bp * 0.65) * 1.25) * env * vel * 0.56;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 6. Warm Breathing Analog Organ / Angelic Haze Pad (used subtly under Waxcap/Chamber climaxes)
function renderOrganicHazePad(N, timeChordFn, padStateFn, { rng } = {}) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const dets = [-10, -3.5, 0, 3.8, 10.5];
  const ph = Array.from({ length: 4 }, () => dets.map(() => rng()));
  const curFreq = new Float64Array(4);
  const initCh = timeChordFn(0);
  for (let v = 0; v < 4; v++) curFreq[v] = mtof(initCh.voicing[v % initCh.voicing.length]);
  const lpL = new SVF(950, 0.72), lpR = new SVF(980, 0.72), hpL = new SVF(190, 0.707), hpR = new SVF(190, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const st = padStateFn(t);
    if (st.gain <= 0.0004) continue;
    const ch = timeChordFn(t);
    if ((i & 31) === 0) { lpL.set(st.cutoff, 0.74); lpR.set(st.cutoff * 1.04, 0.74); }
    let sL = 0, sR = 0;
    for (let v = 0; v < 4; v++) {
      const targetF = mtof(ch.voicing[v % ch.voicing.length]);
      curFreq[v] += (targetF - curFreq[v]) * 0.00045;
      const f = curFreq[v];
      let vL = 0, vR = 0;
      for (let d = 0; d < 5; d++) {
        const dt = (f * Math.pow(2, dets[d] / 1200)) / SR;
        ph[v][d] = (ph[v][d] + dt) % 1;
        const tri = 1 - 4 * Math.abs(ph[v][d] - 0.5);
        const sine = Math.sin(TAU * ph[v][d]);
        const saw = (2 * ph[v][d] - 1) - polyblep(ph[v][d], dt);
        const w = sine * 0.45 + tri * 0.35 + saw * (0.20 + 0.22 * st.warmth);
        const pw = d / 4;
        vL += w * (1 - pw) * 0.24; vR += w * pw * 0.24;
      }
      sL += vL; sR += vR;
    }
    hpL.tick(lpL.tick(Math.tanh(sL * 0.85)));
    hpR.tick(lpR.tick(Math.tanh(sR * 0.85)));
    outL[i] = hpL.hp * st.gain; outR[i] = hpR.hp * st.gain;
  }
  return [outL, outR];
}

// 7. Colossal Warm Rubber Sub-Bass ("Waxcap" -10 dBFS tactile round sub weight + smooth pitch glide!)
function renderRubberSubTrack(N, timeChordFn, subStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(165, 0.72);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = subStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    // Rich warm rubber sub: pure fundamental + tasteful 2nd & subtle 3rd harmonic warmth
    const raw = Math.sin(TAU * ph) + (0.18 + 0.14 * st.drive) * Math.sin(TAU * 2 * ph) + 0.04 * st.drive * Math.sin(TAU * 3 * ph);
    if ((i & 31) === 0) lp.set(130 + 135 * st.drive, 0.72);
    const y = lp.tick(Math.tanh(raw * (1.20 + 0.85 * st.drive))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- TACTILE BROKEN-BEAT / JAZZ-TECH PERCUSSION KIT

function synthBrokenKick(vel = 1.0, { pitchSemis = 0, punch = 1.15, deep = true } = {}) {
  const N = Math.round(0.24 * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = ((deep ? 46 : 54) + 145 * punch * Math.exp(-t / 0.010) + 26 * Math.exp(-t / 0.045)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / (deep ? 0.088 : 0.062)) * (1 - Math.exp(-t / 0.0006));
    const click = Math.sin(TAU * 1900 * pMul * t) * Math.exp(-t / 0.0018) * 0.30 * punch;
    out[i] = Math.tanh((body + click) * 1.78) * vel * 0.96;
  }
  return out;
}

// Razor-dry woody rimshot / rim-knock (signature Djrum broken-beat backbone!)
function synthRimSnap(vel = 0.90, { pitchSemis = 0, woody = 0.65, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const N = Math.round(0.065 * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(clamp(920 * pMul, 450, 2600), 3.4);
  const bp2 = new SVF(clamp(2350 * pMul, 1100, 6200), 2.4);
  const snapHP = new SVF(1800, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * 540 * pMul * (1 + 0.35 * Math.exp(-t / 0.003))) / SR;
    p2 += (TAU * 1380 * pMul) / SR;
    const n = rng() * 2 - 1;
    bp1.tick(n); bp2.tick(n); snapHP.tick(n);
    const wood = (Math.sin(p1) * 0.62 + Math.sin(p2) * 0.34 + bp1.bp * 0.85) * Math.exp(-t / 0.011) * woody;
    const crack = (bp2.bp * 0.78 + snapHP.hp * 0.38) * Math.exp(-t / 0.016);
    out[i] = Math.tanh((wood + crack) * 1.95) * Math.min(1, t / 0.0004) * vel * 0.88;
  }
  return out;
}

// Crisp dry jazz-kit snare (ghostable, tight, organic wire buzz!)
function synthJazzSnare(vel = 0.92, { ghost = false, tight = false, pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const dur = tight ? 0.055 : (ghost ? 0.068 : 0.135);
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const wireBP = new SVF(clamp(4400 * pMul, 2000, 10500), 1.0);
  const crackBP = new SVF(clamp(2100 * pMul, 900, 6500), 1.9);
  const hp = new SVF(155, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * (225 + 95 * Math.exp(-t / 0.006)) * pMul) / SR;
    p2 += (TAU * 430 * pMul) / SR;
    const shell = (Math.sin(p1) * 0.72 + Math.sin(p2) * 0.34) * Math.exp(-t / (tight ? 0.013 : (ghost ? 0.016 : 0.028)));
    const n = rng() * 2 - 1;
    wireBP.tick(n); crackBP.tick(n);
    const wTau = tight ? 0.014 : (ghost ? 0.019 : 0.044);
    const wires = (wireBP.bp * 0.85 + crackBP.bp * 0.65) * Math.exp(-t / wTau);
    const fizz = (rng() * 2 - 1) * Math.exp(-t / (wTau * 0.55)) * (ghost ? 0.04 : 0.09);
    hp.tick(shell * 0.84 + wires * 0.88);
    const mono = Math.tanh(hp.hp * 1.55) * Math.min(1, t / 0.0005);
    const g = vel * (tight ? 0.82 : (ghost ? 0.54 : 0.90));
    outL[i] = (mono + fizz) * g; outR[i] = (mono - fizz) * g;
  }
  return [outL, outR];
}

// Tuned Acoustic Hand-Drum / Tabla-Conga Knock (strictly tuned via theory.mjs `tunedDrumMidis(chord)`!)
function synthHandDrum(midi, vel = 0.76, { slap = false, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((slap ? 0.09 : 0.16) * SR);
  const out = new Float32Array(N);
  let p1 = 0, p2 = 0;
  const slapBP = new SVF(clamp(f0 * 5.2, 1200, 4600), 1.8);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = f0 * (1 + (slap ? 0.42 : 0.22) * Math.exp(-t / 0.014));
    p1 += (TAU * f) / SR; p2 += (TAU * f * 1.58) / SR;
    const skin = (Math.sin(p1) * 0.84 + Math.sin(p2) * 0.28 * Math.exp(-t / 0.024)) * Math.exp(-t / (slap ? 0.032 : 0.068));
    const n = t < 0.012 ? slapBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.003) * (slap ? 0.55 : 0.24) : 0;
    out[i] = Math.tanh((skin + n) * 1.48) * Math.min(1, t / 0.0008) * vel * 0.82;
  }
  return out;
}

// Crisp Brushed / Skittering Micro-Hat & Organic Jazz Ride
function synthMicroHat(vel = 0.52, { open = false, metallic = 0.55, rng } = {}) {
  const dur = open ? 0.115 : 0.034;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(6800, 0.8), bp = new SVF(9800, 1.8);
  const freqs = [5310, 6890, 8740, 10620], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * 0.075; }
    hp.tick((rng() * 2 - 1) * (1 - metallic * 0.35) + m * metallic);
    bp.tick(hp.hp);
    const gate = t > dur - 0.009 ? clamp((dur - t) / 0.009, 0, 1) : 1.0;
    out[i] = (hp.hp * 0.55 + bp.bp * 0.72) * Math.exp(-t / (open ? 0.038 : 0.010)) * Math.min(1, t / 0.0004) * gate * vel * 0.56;
  }
  return out;
}

function synthJazzRide(vel = 0.54, { bell = false, rng } = {}) {
  const dur = bell ? 0.19 : 0.125;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(5200, 0.75), ping = new SVF(bell ? 6400 : 8200, 2.8);
  const freqs = [4120, 5680, 7420, 9650], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * (bell ? 0.14 : 0.07); }
    hp.tick((rng() * 2 - 1) * 0.72 + m * Math.exp(-t / 0.025));
    ping.tick(hp.hp);
    const gate = t > dur - 0.014 ? clamp((dur - t) / 0.014, 0, 1) : 1.0;
    out[i] = (ping.bp * 0.85 + hp.hp * 0.38) * (Math.exp(-t / 0.009) * 0.85 + Math.exp(-t / (bell ? 0.068 : 0.036)) * 0.55) * Math.min(1, t / 0.0005) * gate * vel * 0.52;
  }
  return out;
}

function renderImpactBoom(midi = 33, durSec = 1.6, vel = 0.88, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0, ph5 = 0;
  const hitLP = new SVF(1500, 0.8), washBP = new SVF(680, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.85 * Math.exp(-t / 0.040));
    ph += (TAU * f) / SR; ph5 += (TAU * f * 1.5) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.52) * (1 - Math.exp(-t / 0.0025));
    const fifth = Math.sin(ph5) * Math.exp(-t / 0.30) * 0.20;
    const noise = hitLP.tick(rng() * 2 - 1) * Math.exp(-t / 0.05) * 0.36;
    const wash = washBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.35) * 0.14;
    const mono = Math.tanh((sub + fifth + noise) * 1.28) * vel * 0.82;
    outL[i] = mono + wash * vel; outR[i] = mono - wash * vel;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- Spatial FX
function applyPingPongDelay(L, R, delaySamples, feedback = 0.42, wet = 0.42) {
  const N = L.length;
  const dL = new Float32Array(delaySamples), dR = new Float32Array(delaySamples);
  const lpL = new SVF(3600, 0.7), lpR = new SVF(3600, 0.7);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let idx = 0;
  for (let i = 0; i < N; i++) {
    const tapL = dL[idx], tapR = dR[idx];
    outL[i] = L[i] + tapL * wet; outR[i] = R[i] + tapR * wet;
    dL[idx] = lpL.tick(L[i] + tapR * feedback);
    dR[idx] = lpR.tick(R[i] + tapL * feedback);
    if (++idx >= delaySamples) idx = 0;
  }
  return [outL, outR];
}

function renderConcertHallReverb(inL, inR, { decay = 0.86, dampHz = 3900, preDelayMs = 22 } = {}) {
  const N = inL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const preN = Math.max(1, Math.round((preDelayMs / 1000) * SR));
  const preBufL = new Float32Array(preN), preBufR = new Float32Array(preN);
  let preIdx = 0;
  const combsL = [1557, 1617, 1791, 2027].map(len => ({ buf: new Float32Array(len), idx: 0, lp: 0 }));
  const combsR = [1583, 1657, 1823, 2063].map(len => ({ buf: new Float32Array(len), idx: 0, lp: 0 }));
  const apsL = [225, 341, 441, 556].map(len => ({ buf: new Float32Array(len), idx: 0 }));
  const apsR = [225, 341, 441, 556].map(len => ({ buf: new Float32Array(len + 19), idx: 0 }));
  const dampAlpha = Math.exp(-TAU * dampHz / SR);
  const hpL = new SVF(180, 0.707), hpR = new SVF(180, 0.707);

  for (let i = 0; i < N; i++) {
    const pL = preBufL[preIdx], pR = preBufR[preIdx];
    preBufL[preIdx] = inL[i]; preBufR[preIdx] = inR[i];
    if (++preIdx >= preN) preIdx = 0;
    const feedL = pL * 0.76 + pR * 0.24, feedR = pR * 0.76 + pL * 0.24;
    let accL = 0, accR = 0;
    for (let c = 0; c < 4; c++) {
      const cL = combsL[c], yL = cL.buf[cL.idx];
      cL.lp = yL * (1 - dampAlpha) + cL.lp * dampAlpha;
      cL.buf[cL.idx] = feedL + cL.lp * decay;
      if (++cL.idx >= cL.buf.length) cL.idx = 0;
      accL += yL;
      const cR = combsR[c], yR = cR.buf[cR.idx];
      cR.lp = yR * (1 - dampAlpha) + cR.lp * dampAlpha;
      cR.buf[cR.idx] = feedR + cR.lp * decay;
      if (++cR.idx >= cR.buf.length) cR.idx = 0;
      accR += yR;
    }
    let yL = accL * 0.25, yR = accR * 0.25;
    for (let a = 0; a < 4; a++) {
      const aL = apsL[a], dL = aL.buf[aL.idx];
      aL.buf[aL.idx] = yL + dL * 0.5; yL = dL - yL * 0.5;
      if (++aL.idx >= aL.buf.length) aL.idx = 0;
      const aR = apsR[a], dR = aR.buf[aR.idx];
      aR.buf[aR.idx] = yR + dR * 0.5; yR = dR - yR * 0.5;
      if (++aR.idx >= aR.buf.length) aR.idx = 0;
    }
    hpL.tick(yL); hpR.tick(yR);
    outL[i] = hpL.hp; outR[i] = hpR.hp;
  }
  return [outL, outR];
}

function renderReverseSuck(chord, durSec = 1.4, gain = 0.70, rng) {
  const revN = Math.round((durSec + 0.35) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  chord.voicing.forEach((m, idx) => {
    const [hL, hR] = renderHarpNote(m + 12, 0.74, { brightness: 1.10, decaySec: 1.0, rng });
    mixAddStereo(dryL, dryR, Math.round(idx * 0.012 * SR), hL, hR, 0.44);
  });
  const [wetL, wetR] = renderConcertHallReverb(dryL, dryR, { decay: 0.89, dampHz: 4600, preDelayMs: 10 });
  const outN = Math.round(durSec * SR);
  const outL = new Float32Array(outN), outR = new Float32Array(outN);
  for (let i = 0; i < outN; i++) {
    const u = i / outN;
    const srcIdx = Math.min(revN - 1, outN - 1 - i + Math.round(0.06 * SR));
    const env = Math.pow(u, 2.2) * (u > 0.96 ? clamp((1 - u) / 0.04, 0, 1) : 1.0);
    outL[i] = wetL[srcIdx] * env * gain;
    outR[i] = wetR[srcIdx] * env * gain;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- FOUR DJRUM-INSPIRED COMPOSITIONS

function buildSpec(vId) {
  if (vId === 'd1') {
    // D1 — TANGLED PIANO & WEEPING CELLO ("A Tune For Us" DNA — 135.2 BPM, flowing 7/4 [4+3] chamber-broken-beat!)
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 0 Void
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 1 Intro 7/4 build
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 2 Act I Flash #1
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),                 // 3 Act I Flash #2 (Lydian ache!)
      makeChord('D',  'min9',     { label: 'Dm9' }),                      // 4 Act I Flash #3
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 5 Beatless Bastion Float!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                   // 6 Calm 4-beat Inhale -> Warden Shatter!
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 7 Act III Flash #4
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                    // 8 Act III Flash #5 (Eclipse!)
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                   // 9 Act III Flash #6 (High-Heat Dome!)
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }), // 10 Act III Flash #7 (Ritual!)
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                   // 11 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 12 Victory Sanctus Halo!
    ], { lo: 50, hi: 74, voices: 4 });

    // Expressive weeping cello portamento phrases across the 13 7/4 slots!
    const celloSpecs = [
      [],                                                                                              // 0
      [{ step: 6, dur: 12, targetMidi: 64, role: 'chord', vel: 0.72, scoop: -2 }, { step: 18, dur: 10, targetMidi: 69, role: 'chord', vel: 0.80, legato: true }], // 1 Intro weeping E4 -> A4!
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }, { step: 14, dur: 14, targetMidi: 71, role: 'chord', vel: 0.82, legato: true }], // 2 Am9: C5 -> B4
      [{ step: 0, dur: 12, targetMidi: 71, role: 'chord', vel: 0.86, legato: true }, { step: 12, dur: 8, targetMidi: 76, role: 'chord', vel: 0.90, legato: true }, { step: 20, dur: 8, targetMidi: 72, role: 'chord', vel: 0.82, legato: true }], // 3 Fmaj7#11: B4 -> E5 -> C5
      [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.88, legato: true }, { step: 14, dur: 12, targetMidi: 69, role: 'chord', vel: 0.80, legato: true }], // 4 Dm9: D5 -> A4
      // 5 Beatless Bastion Bbmaj7#11: Solo weeping cello aching glissando A4 -> E5 -> D5!
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.86, scoop: -1 }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }],
      // 6 Calm 4-beat E7sus4 inhale rising E5 -> A5 -> B5 right into Beat 4 Warden Shatter!
      [{ step: 0, dur: 6, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }, { step: 6, dur: 6, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      // Act III: High soaring violin/cello counter-line!
      [{ step: 0, dur: 14, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }, { step: 14, dur: 14, targetMidi: 79, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 79, role: 'chord', vel: 0.92, legato: true }, { step: 14, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 84, role: 'chord', vel: 0.98, legato: true }, { step: 14, dur: 14, targetMidi: 80, role: 'chord', vel: 0.94, legato: true }], // Abmaj7 C6 -> Ab5!
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.96, legato: true }], // Fm(maj7) piercing E5!
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 7, dur: 7, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }], // Pure Sanctus A5 harmonic!
    ];
    const cello = realizeThemeOnChart(chart, celloSpecs, { lo: 55, hi: 86 });
    // Preserve scoop tags
    let ci = 0;
    for (let b = 0; b < celloSpecs.length; b++) {
      for (const orig of celloSpecs[b]) { if (cello[ci]) cello[ci].scoop = orig.scoop ?? 0; ci++; }
    }

    return {
      id: 'd1',
      filename: 'candidate_d1.wav',
      title: 'Candidate D1 — Tangled Piano & Weeping Cello (135.2 BPM 7/4 Chamber-Broken-Beat)',
      seed: 135201,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      style: 'a_tune_for_us',
      cello,
      pianoOstinato: 'virtuoso_74',
      harpGlissCues: [
        { sec: T_SIGIL, slotIdx: 0, dur: 0.95, lo: 64, hi: 88, dir: 1, vel: 0.52 },
        { sec: T_BASTION + 0.04, slotIdx: 5, dur: 1.25, lo: 60, hi: 88, dir: -1, vel: 0.62 },
        { sec: T_VICTORY, slotIdx: 12, dur: 1.35, lo: 57, hi: 88, dir: 1, vel: 0.72 },
      ],
      liquidChirps: 'subtle',
      subWeight: 0.62,
      padGain: 0.22,
    };
  }

  if (vId === 'd2') {
    // D2 — WAXCAP MYCELIUM ("Waxcap" DNA — 154.5 BPM swung UK-techno/broken-beat, Phrygian-Dorian pedal hypnosis, liquid FM chirps & marimba rolls!)
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),                                   // 3 Flash #1 (Obsidian A sub!)
      makeChord('A',  'min9',     { label: 'Am9' }),                                   // 4
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }), // 5 Flash #2 (Waxcap Phrygian b2 over A pedal!!)
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }), // 6
      makeChord('D',  'min9',     { label: 'Dm9' }),                                   // 7 Flash #3 (Deep warm release!)
      makeChord('D',  'min9',     { label: 'Dm9' }),                                   // 8
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),                   // 9 Beatless Harp + Water-Droplet Bastion!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                                // 10 Accelerating Marimba Roll Inhale -> Warden Kill!
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),                   // 11 Flash #4 Colossal Sub Detonation!
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),                   // 12
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),                 // 13 Flash #5 Bright Dorian F# Eclipse Lift!
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),                 // 14
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),           // 15 Flash #6 Hallucinatory Phrygian Dome!
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),           // 16
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                                // 17 Flash #7 Final Ritual Shock!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                                // 18 4 Marimba-Chime Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                                   // 19 Victory Flash + Celestial Harp Waterfall!
    ], { lo: 50, hi: 74, voices: 4 });

    // Jazz-inflected piano stabs & cascading chords floating over the Waxcap sub/marimba/chirp ecosystem!
    const pianoLeadSpecs = Array.from({ length: SLOTS_44.length }, () => []);
    pianoLeadSpecs[0] = [{ step: 8, dur: 6, targetMidi: 76, role: 'chord', vel: 0.45 }];
    pianoLeadSpecs[2] = [
      { step: 4, dur: 4, targetMidi: 72, role: 'chord', vel: 0.56 },
      { step: 8, dur: 4, targetMidi: 76, role: 'chord', vel: 0.68 },
      { step: 12, dur: 4, targetMidi: 79, role: 'chord', vel: 0.80 },
    ];
    const jazzJab = (a, b, c, d, v = 0.90) => [
      { step: 0,  dur: 3, targetMidi: a, role: 'chord', vel: v,        accent: true },
      { step: 3,  dur: 3, targetMidi: b, role: 'chord', vel: v * 0.88 },
      { step: 6,  dur: 4, targetMidi: c, role: 'chord', vel: v * 0.96, accent: true },
      { step: 11, dur: 3, targetMidi: d, role: 'chord', vel: v * 0.92 },
      { step: 14, dur: 2, targetMidi: b, role: 'chord', vel: v * 0.84 },
    ];
    pianoLeadSpecs[3]  = jazzJab(76, 79, 83, 81, 0.92); // Am9
    pianoLeadSpecs[4]  = jazzJab(72, 76, 81, 79, 0.88);
    pianoLeadSpecs[5]  = jazzJab(77, 81, 86, 82, 0.95); // Bbmaj7#11/A (eerie F5-A5-D6-Bb5!)
    pianoLeadSpecs[6]  = jazzJab(76, 81, 82, 77, 0.92);
    pianoLeadSpecs[7]  = jazzJab(76, 77, 81, 79, 0.94); // Dm9
    pianoLeadSpecs[8]  = [{ step: 0, dur: 6, targetMidi: 81, role: 'chord', vel: 0.90, accent: true }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.82 }];
    pianoLeadSpecs[9]  = [{ step: 0, dur: 8, targetMidi: 79, role: 'chord', vel: 0.78, accent: true }, { step: 8, dur: 8, targetMidi: 78, role: 'chord', vel: 0.74 }]; // Beatless Em9
    pianoLeadSpecs[10] = [{ step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.78 }, { step: 4, dur: 4, targetMidi: 81, role: 'chord', vel: 0.84 }, { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.92, accent: true }, { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 0.98, accent: true }];
    pianoLeadSpecs[11] = jazzJab(81, 83, 84, 79, 0.98);
    pianoLeadSpecs[12] = jazzJab(76, 81, 83, 81, 0.95);
    pianoLeadSpecs[13] = jazzJab(78, 81, 86, 83, 0.99); // Dadd9 Dorian F#5-A5-D6-B5!
    pianoLeadSpecs[14] = jazzJab(76, 78, 81, 86, 0.96);
    pianoLeadSpecs[15] = jazzJab(81, 82, 86, 81, 1.00); // Bbmaj7#11 Phrygian surge!
    pianoLeadSpecs[16] = jazzJab(77, 81, 86, 82, 0.97);
    pianoLeadSpecs[17] = jazzJab(80, 84, 87, 84, 1.00); // Abmaj7 summit!
    pianoLeadSpecs[18] = [{ step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true }, { step: 4, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true }, { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true }];
    pianoLeadSpecs[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, accent: true }];

    return {
      id: 'd2',
      filename: 'candidate_d2.wav',
      title: 'Candidate D2 — Waxcap Mycelium (154.5 BPM Phrygian-Dorian Sub Bounce, Liquid FM Chirps & Marimba)',
      seed: 132502,
      meter: '4/4',
      bpm: BPM_44,
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      chart,
      style: 'waxcap',
      pianoLead: realizeThemeOnChart(chart, pianoLeadSpecs, { lo: 64, hi: 88 }),
      marimbaEngine: 'waxcap_44',
      harpGlissCues: [
        { sec: 0.20, slotIdx: 0, dur: 1.35, lo: 60, hi: 88, dir: 1, vel: 0.68 },
        { sec: 1.85, slotIdx: 1, dur: 1.05, lo: 64, hi: 88, dir: -1, vel: 0.58 },
        { sec: T_BASTION + 0.05, slotIdx: 9, dur: 1.45, lo: 60, hi: 88, dir: 1, vel: 0.72 },
        { sec: T_VICTORY, slotIdx: 19, dur: 1.45, lo: 57, hi: 88, dir: 1, vel: 0.78 },
      ],
      liquidChirps: 'waxcap_rich',
      subWeight: 0.78, // Colossal Waxcap rubber sub!
      padGain: 0.28,
    };
  }

  if (vId === 'd3') {
    // D3 — KINETIC PIANO MACHINE ("A Tune For Us" Climax x "Waxcap" Precision — 154.5 BPM 4/4 High-Velocity Jazz-Tech Virtuosity!)
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),                    // 3 Flash #1
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),                    // 4
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),         // 5 Flash #2
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),         // 6
      makeChord('A',  'min9',     { label: 'Am9' }),                         // 7 Flash #3
      makeChord('A',  'min9',     { label: 'Am9' }),                         // 8
      makeChord('D',  'min9',     { label: 'Dm9' }),                         // 9 Beatless Intimate Piano + Solo Cello!
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),// 10 Gothic 3-Octave Piano Sweep -> Warden Shatter!
      makeChord('A',  'min9',     { label: 'Am9' }),                         // 11 Flash #4 Piano-Machine Climax!
      makeChord('A',  'min9',     { label: 'Am9' }),                         // 12
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                       // 13 Flash #5 Eclipse!
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                       // 14
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                      // 15 Flash #6 High-Heat Dome!
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                      // 16
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }), // 17 Flash #7 Final Ritual!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                      // 18 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                         // 19 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    // Soaring weeping cello / violin counter-melody over the relentless 16th-note concert piano machine!
    const celloSpecs = Array.from({ length: SLOTS_44.length }, () => []);
    celloSpecs[1]  = [{ step: 0, dur: 16, targetMidi: 69, role: 'chord', vel: 0.68, scoop: -2 }];
    celloSpecs[2]  = [{ step: 0, dur: 16, targetMidi: 71, role: 'chord', vel: 0.78, legato: true }];
    celloSpecs[5]  = [{ step: 0, dur: 16, targetMidi: 71, role: 'chord', vel: 0.80, legato: true }];
    celloSpecs[6]  = [{ step: 0, dur: 16, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }];
    celloSpecs[7]  = [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }];
    celloSpecs[8]  = [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.80, legato: true }];
    // Beatless Bastion: Heartbreaking solo cello Dm9 -> Gothic E7b9 (F5 -> G#5 -> B5!)
    celloSpecs[9]  = [{ step: 0, dur: 9, targetMidi: 74, role: 'chord', vel: 0.86, scoop: -1 }, { step: 9, dur: 7, targetMidi: 77, role: 'chord', vel: 0.90, legato: true }];
    celloSpecs[10] = [{ step: 0, dur: 6, targetMidi: 77, role: 'chord', vel: 0.88, legato: true }, { step: 6, dur: 6, targetMidi: 80, role: 'chord', vel: 0.94, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 1.00, legato: true }];
    // Act III Soaring Strings!
    celloSpecs[11] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }];
    celloSpecs[12] = [{ step: 0, dur: 16, targetMidi: 79, role: 'chord', vel: 0.90, legato: true }];
    celloSpecs[13] = [{ step: 0, dur: 16, targetMidi: 79, role: 'chord', vel: 0.94, legato: true }];
    celloSpecs[14] = [{ step: 0, dur: 16, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }];
    celloSpecs[15] = [{ step: 0, dur: 16, targetMidi: 84, role: 'chord', vel: 0.98, legato: true }];
    celloSpecs[16] = [{ step: 0, dur: 16, targetMidi: 80, role: 'chord', vel: 0.96, legato: true }];
    celloSpecs[17] = [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.96, legato: true }];
    celloSpecs[18] = [{ step: 0, dur: 8, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 8, dur: 8, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }];
    celloSpecs[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }];
    const cello = realizeThemeOnChart(chart, celloSpecs, { lo: 55, hi: 86 });
    let ci = 0;
    for (let b = 0; b < celloSpecs.length; b++) {
      for (const orig of celloSpecs[b]) { if (cello[ci]) cello[ci].scoop = orig.scoop ?? 0; ci++; }
    }

    return {
      id: 'd3',
      filename: 'candidate_d3.wav',
      title: 'Candidate D3 — Kinetic Piano Machine (154.5 BPM Virtuoso 16th Piano Ostinato + Waxcap Micro-Kit)',
      seed: 154503,
      meter: '4/4',
      bpm: BPM_44,
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      chart,
      style: 'piano_machine',
      cello,
      pianoOstinato: 'virtuoso_44',
      harpGlissCues: [
        { sec: T_SIGIL, slotIdx: 0, dur: 1.0, lo: 60, hi: 88, dir: 1, vel: 0.56 },
        { sec: T_BASTION + 0.04, slotIdx: 9, dur: 1.2, lo: 60, hi: 86, dir: -1, vel: 0.58 },
        { sec: T_VICTORY, slotIdx: 19, dur: 1.4, lo: 57, hi: 88, dir: 1, vel: 0.76 },
      ],
      liquidChirps: 'tactical',
      subWeight: 0.72,
      padGain: 0.24,
    };
  }

  if (vId === 'd4') {
    // D4 — HARP, SUB & POLYRHYTHMIC GLASS (135.2 BPM 7/4 [4+3] — 5-vs-7 Concert Harp + Glass Marimba Web over Colossal Sub + Weeping Cello!)
    const chart = buildHarmonicChart([
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),                     // 2 Flash #1
      makeChord('A',  'min9',     { label: 'Am9' }),                     // 3 Flash #2
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),                // 4 Flash #3
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),     // 5 Beatless Harp Gliss + Cello Bastion!
      makeChord('G',  'add9',     { label: 'Gadd9' }),                   // 6 Calm 4-Beat Harp/Marimba Inhale -> Warden Kill!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),                // 7 Flash #4 Euphoric Staircase Step 1!
      makeChord('G',  'add9',     { label: 'Gadd9' }),                   // 8 Flash #5 Eclipse Step 2!
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                  // 9 Flash #6 Chromatic Summit Step 3!
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }), // 10 Flash #7 Ritual!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                  // 11 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                     // 12 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const celloSpecs = [
      [],
      [{ step: 4, dur: 14, targetMidi: 69, role: 'chord', vel: 0.72, scoop: -2 }, { step: 18, dur: 10, targetMidi: 72, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 74, role: 'chord', vel: 0.86, legato: true }, { step: 16, dur: 12, targetMidi: 76, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.88, legato: true }, { step: 16, dur: 12, targetMidi: 79, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 81, role: 'chord', vel: 0.90, legato: true }, { step: 14, dur: 12, targetMidi: 83, role: 'chord', vel: 0.90, legato: true }], // B5 #11!
      // Beatless Em9 Bastion: Lone cello F#5 -> G5 -> D5!
      [{ step: 0, dur: 6, targetMidi: 78, role: 'chord', vel: 0.86, scoop: -1 }, { step: 6, dur: 6, targetMidi: 79, role: 'chord', vel: 0.88, legato: true }, { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.82, legato: true }],
      // Calm 4-beat Gadd9 inhale: D5 -> G5 -> B5!
      [{ step: 0, dur: 6, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }, { step: 6, dur: 6, targetMidi: 79, role: 'chord', vel: 0.90, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      // Act III Staircase Cello/Violin Soar!
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.94, legato: true }, { step: 14, dur: 14, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }, { step: 14, dur: 14, targetMidi: 86, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 87, role: 'chord', vel: 1.00, legato: true }, { step: 14, dur: 14, targetMidi: 84, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 80, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 7, dur: 7, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }],
    ];
    const cello = realizeThemeOnChart(chart, celloSpecs, { lo: 55, hi: 88 });
    let ci = 0;
    for (let b = 0; b < celloSpecs.length; b++) {
      for (const orig of celloSpecs[b]) { if (cello[ci]) cello[ci].scoop = orig.scoop ?? 0; ci++; }
    }

    return {
      id: 'd4',
      filename: 'candidate_d4.wav',
      title: 'Candidate D4 — Harp, Sub & Polyrhythmic Glass (135.2 BPM 7/4 5-vs-7 Harp/Marimba Web + Weeping Cello)',
      seed: 135204,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      style: 'harp_poly_74',
      cello,
      marimbaEngine: 'poly_harp_74',
      harpGlissCues: [
        { sec: 0.15, slotIdx: 0, dur: 1.25, lo: 60, hi: 88, dir: 1, vel: 0.68 },
        { sec: 2.35, slotIdx: 1, dur: 1.15, lo: 62, hi: 88, dir: -1, vel: 0.64 },
        { sec: T_BASTION + 0.04, slotIdx: 5, dur: 1.50, lo: 59, hi: 88, dir: 1, vel: 0.74 },
        { sec: T_VICTORY, slotIdx: 12, dur: 1.55, lo: 57, hi: 88, dir: 1, vel: 0.78 },
      ],
      liquidChirps: 'waxcap_subtle',
      subWeight: 0.74,
      padGain: 0.26,
    };
  }

  // Helper to realize cello/viola lines while preserving scoop metadata
  const realizeStrings = (chart, specs, lo = 55, hi = 88) => {
    const out = realizeThemeOnChart(chart, specs, { lo, hi });
    let idx = 0;
    for (let b = 0; b < specs.length; b++) {
      for (const orig of specs[b]) { if (out[idx]) out[idx].scoop = orig.scoop ?? 0; idx++; }
    }
    return out;
  };

  if (vId === 'd5') {
    // D5 — THE GOLDEN SYNTHESIS: D3 Pre-13s Tension (Fmaj7#11->Em9->Am9 coiled concert piano) ->
    // D1 Elegant Beatless Lull (Bbmaj7#11->E7sus4 descending harp + lone piano + weeping cello) ->
    // D4 Transcendent Act III Blossom (5-vs-7 Concert Harp + Glass Marimba Web over Fmaj7#11->Gadd9->Abmaj7->FmMaj7->E7sus4->Am9)!
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 0 Void
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 1 Intro 7/4 build
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 2 Flash #1 (Coiled Lydian #11 tension!)
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }), // 3 Flash #2 (Tightening velvet half-step!)
      makeChord('A',  'min9',     { label: 'Am9' }),      // 4 Flash #3 (Coiled dark focus into 13.67s!)
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 5 Beatless Bastion (D1 Elegance!)
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),   // 6 Calm Piano + Cello Inhale -> Beat-4 Warden Shatter!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 7 Flash #4 (D4 5-vs-7 Harp+Marimba Blossom!)
      makeChord('G',  'add9',     { label: 'Gadd9' }),    // 8 Flash #5 Eclipse!
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),   // 9 Flash #6 High-Heat Dome!
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }), // 10 Flash #7 Final Ritual!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),   // 11 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),      // 12 Victory Sanctus Waterfall!
    ], { lo: 50, hi: 74, voices: 4 });

    const cello = realizeStrings(chart, [
      [],
      [{ step: 6, dur: 12, targetMidi: 69, role: 'chord', vel: 0.70, scoop: -2 }, { step: 18, dur: 10, targetMidi: 71, role: 'chord', vel: 0.78, legato: true }], // A4 -> B4 (#11 yearning!)
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.84, legato: true }, { step: 14, dur: 14, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }], // B4 -> C5
      [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.88, legato: true }, { step: 14, dur: 14, targetMidi: 78, role: 'chord', vel: 0.90, legato: true }], // D5 -> F#5 (tightening tension!)
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.90, legato: true }, { step: 14, dur: 11, targetMidi: 72, role: 'chord', vel: 0.82, legato: true }], // E5 -> C5 exhale!
      // 5 Beatless Bastion Bbmaj7#11 (D1 signature weeping arc: A4 -> E5 -> D5!)
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.86, scoop: -1 }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }],
      // 6 Calm E7sus4 inhale rising E5 -> A5 -> B5 right into Beat-4 Warden shatter!
      [{ step: 0, dur: 6, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }, { step: 6, dur: 6, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      // Act III: D4 transcendent soaring cello staircase!
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.94, legato: true }, { step: 14, dur: 14, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }, { step: 14, dur: 14, targetMidi: 86, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 87, role: 'chord', vel: 1.00, legato: true }, { step: 14, dur: 14, targetMidi: 84, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 7, dur: 7, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }],
    ]);

    return {
      id: 'd5',
      filename: 'candidate_d5.wav',
      title: 'Candidate D5 — The Golden Synthesis (135.2 BPM 7/4: D3 Coiled Act I -> D1 Elegant Lull -> D4 Harp Blossom)',
      seed: 135205,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      style: 'harp_poly_74',
      cello,
      pianoOstinato: 'virtuoso_74',
      pianoScope: 'act1_and_bastion',
      marimbaEngine: 'poly_harp_74',
      marimbaScope: 'act3_only',
      act1TensionDrive: true,
      harpGlissCues: [
        { sec: T_SIGIL, slotIdx: 0, dur: 1.05, lo: 62, hi: 88, dir: 1, vel: 0.56 },
        { sec: T_BASTION + 0.04, slotIdx: 5, dur: 1.35, lo: 60, hi: 88, dir: -1, vel: 0.66 }, // D1 descending harp wash!
        { sec: T_DROP2 + 0.02, slotIdx: 7, dur: 0.90, lo: 64, hi: 88, dir: 1, vel: 0.68 },   // Heavens open on Flash #4!
        { sec: T_VICTORY, slotIdx: 12, dur: 1.55, lo: 57, hi: 88, dir: 1, vel: 0.78 },
      ],
      liquidChirps: 'tactical',
      subWeight: 0.74,
      padGain: 0.25,
    };
  }

  if (vId === 'd6') {
    // D6 — PHRYGIAN DUSK INTO HARP DAWN: Dark coiled Waxcap Phrygian pedal tension before 13s (Am9->Bbmaj7#11/A->Dm9) ->
    // D1 Beatless Bbmaj7#11 + Gothic E7b9 Piano/Cello Lull -> D4 Radiant 5-vs-7 Harp/Marimba Act III (Am9->Cmaj9->Abmaj7->FmMaj7->E7sus4->Am9)!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),                                         // 2 Flash #1 (Obsidian coil!)
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),// 3 Flash #2 (Dark Phrygian b2 over A pedal!)
      makeChord('D',  'min9',     { label: 'Dm9' }),                                         // 4 Flash #3 (Deepening dark pull!)
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),                 // 5 Beatless Bastion Float!
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),                // 6 Gothic Superdemon Piano+Cello Inhale!
      makeChord('A',  'min9',     { label: 'Am9' }),                                         // 7 Flash #4 (D4 Harp+Marimba Dawn!)
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                                       // 8 Flash #5 Eclipse!
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                                      // 9 Flash #6 High-Heat Dome!
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),            // 10 Flash #7 Ritual!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                                      // 11 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                                         // 12 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const cello = realizeStrings(chart, [
      [],
      [{ step: 5, dur: 13, targetMidi: 64, role: 'chord', vel: 0.72, scoop: -2 }, { step: 18, dur: 10, targetMidi: 69, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }, { step: 14, dur: 14, targetMidi: 71, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 70, role: 'chord', vel: 0.88, legato: true }, { step: 14, dur: 14, targetMidi: 76, role: 'chord', vel: 0.92, legato: true }], // Bb4 -> E5 Phrygian bite!
      [{ step: 0, dur: 14, targetMidi: 77, role: 'chord', vel: 0.90, legato: true }, { step: 14, dur: 11, targetMidi: 74, role: 'chord', vel: 0.82, legato: true }], // F5 -> D5 exhale!
      // 5 Beatless Bbmaj7#11: A4 -> E5 -> F5!
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.86, scoop: -1 }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.90, legato: true }, { step: 12, dur: 4, targetMidi: 77, role: 'chord', vel: 0.86, legato: true }],
      // 6 Gothic E7b9 Inhale: F5 -> G#5 -> B5 right into Beat-4 Warden shatter!!
      [{ step: 0, dur: 6, targetMidi: 77, role: 'chord', vel: 0.88, legato: true }, { step: 6, dur: 6, targetMidi: 80, role: 'chord', vel: 0.94, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 1.00, legato: true }],
      // Act III: Radiant soaring violin/cello!
      [{ step: 0, dur: 14, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 14, dur: 14, targetMidi: 79, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }, { step: 14, dur: 14, targetMidi: 86, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 84, role: 'chord', vel: 1.00, legato: true }, { step: 14, dur: 14, targetMidi: 80, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 7, dur: 7, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }],
    ]);

    return {
      id: 'd6',
      filename: 'candidate_d6.wav',
      title: 'Candidate D6 — Phrygian Dusk into Harp Dawn (135.2 BPM 7/4 Dark Pedal Tension -> Gothic E7b9 Lull -> D4 Climax)',
      seed: 135206,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      style: 'harp_poly_74',
      cello,
      pianoOstinato: 'virtuoso_74',
      pianoScope: 'act1_and_bastion',
      marimbaEngine: 'poly_harp_74',
      marimbaScope: 'act3_only',
      act1TensionDrive: true,
      harpGlissCues: [
        { sec: T_SIGIL, slotIdx: 0, dur: 1.0, lo: 60, hi: 86, dir: 1, vel: 0.54 },
        { sec: T_BASTION + 0.04, slotIdx: 5, dur: 1.35, lo: 60, hi: 88, dir: -1, vel: 0.66 },
        { sec: T_DROP2 + 0.02, slotIdx: 7, dur: 0.85, lo: 64, hi: 88, dir: 1, vel: 0.68 },
        { sec: T_VICTORY, slotIdx: 12, dur: 1.55, lo: 57, hi: 88, dir: 1, vel: 0.78 },
      ],
      liquidChirps: 'tactical',
      subWeight: 0.76,
      padGain: 0.25,
    };
  }

  if (vId === 'd7') {
    // D7 — DOUBLE-STRING CHAMBER POLYRHYTHM: Lament-bass coiled Act I (Am9->Am7/G->Fmaj7#11) with crisp piano stabs + soft 5-vs-7 harp ->
    // D1 Beatless Bbmaj7#11->E7sus4 Lull with TWO-VOICE Weeping Cello + Viola Duet -> D4 Full Harp+Marimba+Double-String Climax!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),                  // 2 Flash #1 (Bass A)
      makeChord('A',  'min7',     { bassName: 'G', label: 'Am7/G' }), // 3 Flash #2 (Lament bass drops to G!)
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),             // 4 Flash #3 (Bass drops to F, #11 tension swells!)
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 5 Beatless Double-String Bastion!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),               // 6 Calm Piano + Double-String Inhale!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),             // 7 Flash #4
      makeChord('G',  'add9',     { label: 'Gadd9' }),                // 8 Flash #5 Eclipse!
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),               // 9 Flash #6 High-Heat Dome!
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }), // 10 Flash #7 Ritual!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),               // 11 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                  // 12 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const cello = realizeStrings(chart, [
      [],
      [{ step: 6, dur: 12, targetMidi: 64, role: 'chord', vel: 0.70, scoop: -2 }, { step: 18, dur: 10, targetMidi: 69, role: 'chord', vel: 0.78, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }, { step: 14, dur: 14, targetMidi: 71, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }, { step: 14, dur: 14, targetMidi: 76, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.90, legato: true }, { step: 14, dur: 11, targetMidi: 71, role: 'chord', vel: 0.84, legato: true }],
      // 5 Beatless Bastion top string (A4 -> E5 -> D5)
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.86, scoop: -1 }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }],
      // 6 Calm E7sus4 inhale
      [{ step: 0, dur: 6, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }, { step: 6, dur: 6, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      // Act III Soaring Top String
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.94, legato: true }, { step: 14, dur: 14, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }, { step: 14, dur: 14, targetMidi: 86, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 87, role: 'chord', vel: 1.00, legato: true }, { step: 14, dur: 14, targetMidi: 84, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 80, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 7, dur: 7, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }],
    ]);

    // Warm lower Viola/Cello counterpoint singing rich 3rds & 6ths in Bastion & Act III!
    const celloHarmony = realizeStrings(chart, [
      [], [], [], [],
      [{ step: 0, dur: 25, targetMidi: 69, role: 'chord', vel: 0.72, scoop: -1 }], // A4 enters warmly before Bastion!
      // 5 Beatless Bastion lower duet voice (F4 -> A4 -> F4 against A4 -> E5 -> D5!)
      [{ step: 0, dur: 6, targetMidi: 65, role: 'chord', vel: 0.76 }, { step: 6, dur: 6, targetMidi: 69, role: 'chord', vel: 0.82, legato: true }, { step: 12, dur: 4, targetMidi: 65, role: 'chord', vel: 0.74, legato: true }],
      // 6 Calm E7sus4 lower duet voice (B4 -> E5 -> A5!)
      [{ step: 0, dur: 6, targetMidi: 71, role: 'chord', vel: 0.76, legato: true }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.82, legato: true }, { step: 12, dur: 4, targetMidi: 81, role: 'chord', vel: 0.86, legato: true }],
      // Act III Warm Lower Harmony!
      [{ step: 0, dur: 28, targetMidi: 76, role: 'chord', vel: 0.78, legato: true }], // E5 under B5->A5
      [{ step: 0, dur: 28, targetMidi: 79, role: 'chord', vel: 0.80, legato: true }], // G5 under B5->D6
      [{ step: 0, dur: 28, targetMidi: 79, role: 'chord', vel: 0.82, legato: true }], // G5 under Eb6->C6
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.80, legato: true }], // C5 under Ab5
      [{ step: 0, dur: 14, targetMidi: 76, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.74, legato: true }], // C5 under A5 -> pure minor 6th Sanctus glow!
    ], 50, 82);

    return {
      id: 'd7',
      filename: 'candidate_d7.wav',
      title: 'Candidate D7 — Double-String Chamber Polyrhythm (135.2 BPM 7/4 Lament Tension + Cello/Viola Duet + D4 Harp Web)',
      seed: 135207,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      style: 'harp_poly_74',
      cello,
      celloHarmony,
      pianoOstinato: 'virtuoso_74',
      pianoScope: 'tension_stabs_and_bastion',
      marimbaEngine: 'poly_harp_74',
      marimbaScope: 'act1_and_act3_piano_lull',
      act1TensionDrive: true,
      harpGlissCues: [
        { sec: 0.15, slotIdx: 0, dur: 1.15, lo: 60, hi: 88, dir: 1, vel: 0.62 },
        { sec: T_BASTION + 0.04, slotIdx: 5, dur: 1.40, lo: 60, hi: 88, dir: -1, vel: 0.68 },
        { sec: T_VICTORY, slotIdx: 12, dur: 1.55, lo: 57, hi: 88, dir: 1, vel: 0.78 },
      ],
      liquidChirps: 'subtle',
      subWeight: 0.74,
      padGain: 0.25,
    };
  }

  if (vId === 'd8') {
    // D8 — LUMINOUS GLASS & LIQUID DRIFT: Full D4 5-vs-7 Harp/Marimba Web from Flash #1 + D3 Coiled Piano Stabs & Waxcap Liquid Chatter ->
    // D1 Pure Beatless Bbmaj7#11->E7sus4 Piano/Cello Lull (ZERO frantic marimba roll!) -> Wide-Open Sunlit D4 Climax (Fmaj7#11->Gadd9->Cmaj9->Abmaj7->E7sus4->Am9)!
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),              // 2 Flash #1 (Radiant D4 sparkle + coiled piano tension!)
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),   // 3 Flash #2 (Velvet tightening!)
      makeChord('D',  'min9',     { label: 'Dm9' }),                   // 4 Flash #3 (Deep yearning descent!)
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 5 Pure D1 Beatless Lull!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                // 6 Pure D1 Calm Piano Inhale!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),              // 7 Flash #4
      makeChord('G',  'add9',     { label: 'Gadd9' }),                 // 8 Flash #5 Eclipse!
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                 // 9 Flash #6 Sunlit Wide-Open Sky Dome!
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                // 10 Flash #7 Final Ritual Chromatic Shock!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                // 11 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                   // 12 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const cello = realizeStrings(chart, [
      [],
      [{ step: 4, dur: 14, targetMidi: 69, role: 'chord', vel: 0.72, scoop: -2 }, { step: 18, dur: 10, targetMidi: 71, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.86, legato: true }, { step: 14, dur: 14, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.88, legato: true }, { step: 14, dur: 14, targetMidi: 78, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 77, role: 'chord', vel: 0.90, legato: true }, { step: 14, dur: 11, targetMidi: 74, role: 'chord', vel: 0.82, legato: true }],
      // 5 Beatless Bbmaj7#11: A4 -> E5 -> D5!
      [{ step: 0, dur: 6, targetMidi: 69, role: 'chord', vel: 0.86, scoop: -1 }, { step: 6, dur: 6, targetMidi: 76, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }],
      // 6 Calm E7sus4 inhale
      [{ step: 0, dur: 6, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }, { step: 6, dur: 6, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }, { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      // Act III Sunlit Soar!
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.94, legato: true }, { step: 14, dur: 14, targetMidi: 81, role: 'chord', vel: 0.92, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }, { step: 14, dur: 14, targetMidi: 86, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 84, role: 'chord', vel: 1.00, legato: true }, { step: 14, dur: 14, targetMidi: 83, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 80, role: 'chord', vel: 0.98, legato: true }], // Ab5 piercing shock!
      [{ step: 0, dur: 7, targetMidi: 81, role: 'chord', vel: 0.94, legato: true }, { step: 7, dur: 7, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, legato: true }],
    ]);

    return {
      id: 'd8',
      filename: 'candidate_d8.wav',
      title: 'Candidate D8 — Luminous Glass & Liquid Drift (135.2 BPM 7/4 Full D4 Sparkle + Coiled Piano + D1 Lull)',
      seed: 135208,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      style: 'harp_poly_74',
      cello,
      pianoOstinato: 'virtuoso_74',
      pianoScope: 'tension_stabs_and_bastion',
      marimbaEngine: 'poly_harp_74',
      marimbaScope: 'act1_and_act3_piano_lull',
      act1TensionDrive: true,
      harpGlissCues: [
        { sec: 0.15, slotIdx: 0, dur: 1.25, lo: 60, hi: 88, dir: 1, vel: 0.66 },
        { sec: 2.35, slotIdx: 1, dur: 1.10, lo: 62, hi: 88, dir: -1, vel: 0.60 },
        { sec: T_BASTION + 0.04, slotIdx: 5, dur: 1.45, lo: 60, hi: 88, dir: -1, vel: 0.70 },
        { sec: T_VICTORY, slotIdx: 12, dur: 1.55, lo: 57, hi: 88, dir: 1, vel: 0.78 },
      ],
      liquidChirps: 'waxcap_rich',
      subWeight: 0.76,
      padGain: 0.26,
    };
  }

  throw new Error(`Unknown variant: ${vId}`);
}

// ---------------------------------------------------------------- RENDER ENGINE

function renderDjrumVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const N = Math.round((TARGET_DURATION + 0.25) * SR);
  const targetN = Math.round(TARGET_DURATION * SR);
  const slots = spec.slots;
  const is74 = spec.meter === '7/4';
  const stepSecBase = is74 ? STEP_74 : STEP_44;
  const slotAt = t => slotAtTimeIn(slots, t);
  const slotChord = s => spec.chart[clamp(s, 0, spec.chart.length - 1)];
  const timeChord = t => slotChord(slotAt(t));

  const pitchedEvents = [];
  if (spec.cello) for (const n of spec.cello) pitchedEvents.push({ ...n, layer: 'cello' });
  if (spec.celloHarmony) for (const n of spec.celloHarmony) pitchedEvents.push({ ...n, layer: 'cello_harmony' });
  if (spec.pianoLead) for (const n of spec.pianoLead) pitchedEvents.push({ ...n, layer: 'piano_lead' });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  const ostL = new Float32Array(N), ostR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);
  const revSendL = new Float32Array(N), revSendR = new Float32Array(N);
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);
  const chirpL = new Float32Array(N), chirpR = new Float32Array(N);

  const kickTimes = [];
  const snareTimes = [];

  // 1. Reverse Cathedral Harp Sucks landing cleanly on Flash #1 (4.467s) and Flash #4 (17.367s)!
  const drop1Slot = is74 ? 2 : 3;
  const drop2Slot = is74 ? 7 : 11;
  const domeSlot  = is74 ? 9 : 15;
  const outroSlot = slots.length - 1;
  const inhaleSlot = is74 ? 6 : 10;
  const tWardenBeat = slots[inhaleSlot].t0 + 12 * stepSecBase;

  for (const rc of [
    { landSec: T_DROP1 - 0.01, slotIdx: drop1Slot, dur: 1.55, gain: 0.62 },
    { landSec: T_DROP2 - 0.01, slotIdx: drop2Slot, dur: slots[inhaleSlot].dur - 0.02, gain: 0.78 },
  ]) {
    const [rL, rR] = renderReverseSuck(slotChord(rc.slotIdx), rc.dur, rc.gain, rng);
    mixAddStereo(fxL, fxR, Math.round((rc.landSec - rc.dur) * SR), rL, rR, 1.0);
  }

  // 2. Focused Sub-Impact Booms on Flash #1, Beat-4 Warden Shatter, Flash #4, Flash #6 Dome, and Victory Flash #8!
  for (const [tHit, sIdx, vel, dur] of [
    [T_DROP1,     drop1Slot,  0.76, 1.2],
    [tWardenBeat, inhaleSlot, 0.56, 0.48],
    [T_DROP2,     drop2Slot,  0.96, 1.6],
    [23.567,      domeSlot,   0.68, 1.1],
    [T_VICTORY,   outroSlot,  0.94, 2.5],
  ]) {
    const [bL, bR] = renderImpactBoom(slotChord(sIdx).bassMidi, dur, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 1.0);
  }

  // 3. Sweeping Stereo Concert Harp Glissandos!
  for (const hc of (spec.harpGlissCues ?? [])) {
    emitHarpGliss(musicL, musicR, revSendL, revSendR, slotChord(hc.slotIdx), hc.sec, hc.dur, {
      lo: hc.lo, hi: hc.hi, dir: hc.dir, vel: hc.vel, gain: 0.52, rng,
    });
  }

  // 4. HUMAN-PHRASED VIRTUOSO CONCERT PIANO ENGINE ("A Tune For Us" — singing syncopated top motif + breathing Impressionist ripples!)
  if (spec.pianoOstinato) {
    // Rhythmic phrase masks with genuine breathing pockets & clear recurring melodic shape (NEVER a robotic constant 16th-note grid!)
    // Each entry: [step, toneOffsetFromTop, durSteps, velMul, isMelodicTop]
    const phrase74 = [
      // Beats 1-4 (0..15): Singing syncopated top motif + delicate inner ripple pocket
      [0,  -1, 4, 1.00, true],   // Ringing top melody anchor on Flash!
      [2,  -4, 2, 0.52, false],  // Soft inner left-hand ripple
      [3,  -2, 3, 0.88, true],   // Syncopated melodic climb!
      [6,  0,  4, 0.98, true],   // Soaring peak!
      [9,  -3, 2, 0.54, false],
      [10, -2, 3, 0.86, true],   // Sighing melodic answer
      [13, -4, 2, 0.56, false],
      // Beats 5-7 (16..27): Sparkling Impressionist 3-beat flourish breathing cleanly before next cycle!
      [16, -1, 3, 0.94, true],
      [18, -3, 2, 0.56, false],
      [19, 0,  3, 0.96, true],
      [22, -2, 3, 0.86, true],
      [24, -4, 2, 0.54, false],
      [25, -3, 3, 0.78, true],
    ];
    const phrase44A = [
      // Bar A: Unforgettable syncopated Jazz-Impressionist hook + crisp sparkle pockets!
      [0,  -1, 3, 1.00, true],
      [2,  -4, 2, 0.52, false],
      [3,  0,  3, 0.96, true],   // Crisp upward syncopation!
      [6,  -2, 3, 0.88, true],
      [9,  -4, 2, 0.54, false],
      [10, -1, 3, 0.94, true],
      [13, -3, 2, 0.56, false],
      [14, -2, 2, 0.84, true],
    ];
    const phrase44B = [
      // Bar B: Sweeping answering cascade with open breathing space on Beat 3!
      [0,  0,  4, 0.98, true],
      [4,  -2, 2, 0.86, true],
      [5,  -3, 2, 0.62, false],
      [6,  -4, 3, 0.88, true],
      [10, -2, 3, 0.90, true],
      [13, -1, 3, 0.94, true],
    ];

    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const sl = slots[sIdx];
      const ch = slotChord(sIdx);
      if (sl.role === 'outro') {
        // 29.817s Victory Flash: Sweeping 3-octave Impressionist Concert Piano Arpeggio Waterfall!
        const tones = chordTonesInRange(ch, 57, 88, true);
        tones.forEach((m, k) => {
          const [pL, pR] = renderConcertPianoNote(m, 1.8, 0.78 - k * 0.02, { brightness: 1.04, sustainSec: 3.4, rng });
          const idx = Math.round((sl.t0 + k * 0.042) * SR);
          mixAddStereo(musicL, musicR, idx, pL, pR, 0.44);
          mixAddStereo(revSendL, revSendR, idx, pL, pR, 0.66);
        });
        continue;
      }

      const loR = sl.role === 'act3' || sl.role === 'act3_nodes' ? 60 : (sl.role === 'bastion_float' ? 64 : 57);
      const hiR = sl.role === 'act3' || sl.role === 'act3_nodes' ? 86 : 83;
      const tones = chordTonesInRange(ch, loR, hiR, true);
      if (tones.length < 4) continue;

      if (sl.role === 'void') {
        const openSteps = [1, 4, 7, 10];
        openSteps.forEach((st, idx) => {
          const tHit = sl.t0 + st * sl.stepSec;
          if (tHit >= sl.t0 + sl.dur - 0.02) return;
          const m = tones[clamp(tones.length - 4 + idx, 0, tones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'piano_ostinato' });
          const [pL, pR] = renderConcertPianoNote(m, 0.65, 0.62 + idx * 0.04, { brightness: 0.98, sustainSec: 1.9, rng });
          mixAddStereo(ostL, ostR, Math.round(tHit * SR), pL, pR, 0.60);
        });
        continue;
      }

      if (sl.role === 'bastion_float') {
        // Beatless Bastion: 4 ultra-expressive lone concert piano chords/notes hanging in reverb silence!
        const floatSteps = [0, 5, 9, 13];
        const pick = [tones.length - 1, tones.length - 3, tones.length - 2, tones.length - 4];
        floatSteps.forEach((st, k) => {
          const tHit = sl.t0 + st * sl.stepSec;
          const m = tones[clamp(pick[k], 0, tones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'piano_ostinato' });
          const [pL, pR] = renderConcertPianoNote(m, 1.05, 0.74 - k * 0.03, { brightness: 0.98, sustainSec: 2.5, rng });
          mixAddStereo(ostL, ostR, Math.round(tHit * SR), pL, pR, 0.62);
          mixAddStereo(revSendL, revSendR, Math.round(tHit * SR), pL, pR, 0.68);
        });
        continue;
      }

      if (sl.role === 'bastion_inhale') {
        // Calm accelerating upward Impressionist concert piano flourish sweeping smoothly into the Beat-4 Warden kill!
        const seq = chordTonesInRange(ch, 57, 86, true);
        const stepsToPlay = [0, 3, 6, 8, 10, 11, 12, 13, 14, 15];
        stepsToPlay.forEach((st, k) => {
          const tHit = sl.t0 + st * stepSecBase;
          const m = seq[Math.min(seq.length - 1, Math.floor((k / stepsToPlay.length) * seq.length))];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'piano_ostinato' });
          const vel = 0.64 + 0.34 * (k / (stepsToPlay.length - 1));
          const [pL, pR] = renderConcertPianoNote(m, 0.42, vel, { brightness: 1.02 + 0.14 * (k / stepsToPlay.length), sustainSec: 1.45, rng });
          mixAddStereo(ostL, ostR, Math.round(tHit * SR), pL, pR, 0.62);
        });
        continue;
      }

      // Active Human-Phrased Virtuoso Concert Piano (Intro Build, Act I, Act III!)
      const pianoScope = spec.pianoScope ?? 'all';
      const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
      const isBuild = sl.role === 'intro_pre' || sl.role === 'intro_build';
      if (isClimax && (pianoScope === 'act1_and_bastion' || pianoScope === 'tension_stabs_and_bastion')) continue;
      if (isBuild && pianoScope === 'tension_stabs_and_bastion') continue;

      const phrase = is74 ? phrase74 : ((sIdx % 2 === 1) ? phrase44A : phrase44B);
      const topIdx = tones.length - 1;
      const act1Ramp = (spec.act1TensionDrive && sl.role === 'act1') ? (0.88 + 0.09 * (sl.actIdx ?? 0)) : 1.0;

      for (const [st, off, durSt, vMul, isTop] of phrase) {
        if (st >= sl.steps) continue;
        if (pianoScope === 'tension_stabs_and_bastion' && !isTop) continue; // Coiled punchy syncopated stabs weaving with Harp!
        const tHit = sl.t0 + st * stepSecBase;
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        if (sl.role === 'intro_pre' && !isTop) continue;
        if (sl.role === 'act1' && sIdx === (is74 ? 4 : 8) && st >= (is74 ? 24 : 12)) continue;

        const m = tones[clamp(topIdx + off, 0, topIdx)];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'piano_ostinato' });

        let vel = clamp((isClimax ? 0.94 : 0.86) * vMul * act1Ramp, 0.35, 1.0);
        if (isBuild) vel *= (0.48 + 0.52 * (st / sl.steps));
        const durSec = Math.max(0.18, durSt * stepSecBase);
        const [pL, pR] = renderConcertPianoNote(m, durSec, vel, {
          brightness: isTop ? (isClimax ? 1.14 : (spec.act1TensionDrive ? 1.10 : 1.06)) : 0.92,
          sustainSec: isTop ? 1.65 : 0.90,
          rng,
        });
        const stabGain = pianoScope === 'tension_stabs_and_bastion' ? 0.52 : (isTop ? 0.66 : 0.44);
        mixAddStereo(ostL, ostR, Math.round(tHit * SR), pL, pR, stabGain);

        // Sparkling resonant left-hand jazz shell voicing on Flash downbeats & 7/4 Beat 5!
        if (st === 0 || (is74 && st === 16)) {
          [ch.voicing[0], ch.voicing[2]].forEach((vm, vi) => {
            const [bL, bR] = renderConcertPianoNote(vm, 0.95, clamp((isClimax ? 0.82 : 0.72) * act1Ramp, 0.4, 0.95), { brightness: 0.92, sustainSec: 1.85, pan: -0.34 + vi * 0.16, rng });
            mixAddStereo(ostL, ostR, Math.round((tHit + vi * 0.014) * SR), bL, bR, 0.40);
          });
        }
      }
    }
  }

  // 5. WAXCAP MARIMBA / POLYRHYTHMIC HARP-GLASS ENGINE (with per-section scope so D1's piano inhale can own Bastion!)
  if (spec.marimbaEngine) {
    const isPoly74 = spec.marimbaEngine === 'poly_harp_74';
    const marimbaScope = spec.marimbaScope ?? 'all';
    const cycle5 = [0, 3, 1, 4, 2];
    let gStep = 0;
    for (let sIdx = 1; sIdx < slots.length; sIdx++) {
      const sl = slots[sIdx], ch = slotChord(sIdx);
      if (sl.role === 'outro' || sl.role === 'bastion_float') continue;
      if (marimbaScope === 'act3_only' && sl.role !== 'act3' && sl.role !== 'act3_nodes') continue;
      if (marimbaScope === 'act1_and_act3_piano_lull' && sl.role === 'bastion_inhale') continue;
      const tones = chordTonesInRange(ch, isPoly74 ? 62 : 66, 88, true);
      if (tones.length < 4) continue;

      if (sl.role === 'bastion_inhale') {
        // Signature "Waxcap" accelerating wooden-glass marimba roll climbing right onto Beat-4 Warden kill!
        const rollHits = 16;
        for (let k = 0; k < rollHits; k++) {
          const u = k / (rollHits - 1);
          const tHit = sl.t0 + Math.pow(u, 0.78) * (13.5 * stepSecBase);
          const m = tones[Math.min(tones.length - 1, Math.floor(u * tones.length))];
          pitchedEvents.push({ bar: sIdx, step: Math.min(15, Math.floor(u * 15)), m, layer: 'marimba_roll' });
          const [mL, mR] = renderGlassMarimbaNote(m, 0.56 + 0.42 * u, {
            pan: Math.sin(k * 1.1) * 0.56, glassAmt: 0.52, decaySec: 0.28, rng,
          });
          mixAddStereo(ostL, ostR, Math.round(tHit * SR), mL, mR, 0.64);
          if (isPoly74) {
            const [hL, hR] = renderHarpNote(m, 0.54 + 0.36 * u, { pan: -Math.sin(k * 1.1) * 0.52, decaySec: 0.95, rng });
            mixAddStereo(ostL, ostR, Math.round(tHit * SR), hL, hR, 0.42);
          }
        }
        continue;
      }

      const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
      const isBuild = sl.role === 'intro_pre' || sl.role === 'intro_build';
      for (let st = 0; st < sl.steps; st++) {
        const tHit = sl.t0 + st * stepSecBase;
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        if (sl.role === 'act1' && sIdx === (is74 ? 4 : 8) && st >= (is74 ? 25 : 13)) continue;
        const swingOff = (st % 2 === 1) ? stepSecBase * 0.14 : 0;

        // D2 Waxcap surgical negative space: crisp marimba call-and-response bursts ONLY on steps [0, 2, 3, 10, 12, 14] (leaving Beats 2 & 3 wide open for liquid FM chirps & huge sub!)
        if (!isPoly74 && ![0, 2, 3, 10, 12, 14].includes(st)) continue;
        // D4 7/4 dynamic breathing pockets: leave steps 13 & 26 open so the 7/4 groove breathes!
        if (isPoly74 && (st === 13 || st === 26)) { gStep++; continue; }

        const idx5 = cycle5[gStep % 5];
        const octShift = Math.floor(gStep / 5) % 2;
        const m = tones[(idx5 + octShift * 2) % tones.length];
        gStep++;

        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'marimba_web' });

        const acc = (st === 0) || (gStep % 5 === 1);
        const phraseSwell = isPoly74 ? (0.76 + 0.24 * Math.sin((st / sl.steps) * Math.PI)) : 1.0;
        let vel = (acc ? (isClimax ? 0.92 : 0.82) : (isClimax ? 0.64 : 0.52)) * phraseSwell;
        if (isBuild) vel *= (0.42 + 0.58 * (st / sl.steps));
        const pan = Math.sin(gStep * 0.82) * 0.64;

        const [mL, mR] = renderGlassMarimbaNote(m, vel, { pan, glassAmt: isPoly74 ? 0.55 : 0.42, decaySec: acc ? 0.40 : 0.22, rng });
        mixAddStereo(ostL, ostR, Math.round((tHit + swingOff) * SR), mL, mR, isPoly74 ? 0.50 : 0.60);

        if (isPoly74) {
          const [hL, hR] = renderHarpNote(m, vel * (acc ? 0.88 : 0.50), { pan: -pan * 0.85, brightness: 1.08, decaySec: acc ? 1.25 : 0.70, rng });
          mixAddStereo(ostL, ostR, Math.round((tHit + swingOff) * SR), hL, hR, 0.48);
        }
      }
    }
  }

  // 6. Lush Floating ECM-Jazz Rolled Piano Chords (D2 Waxcap contrast against dry micro-percussion + liquid chirps!)
  if (spec.pianoLead) {
    for (const note of spec.pianoLead) {
      const sl = slots[note.bar];
      const ch = slotChord(note.bar);
      const gridStep = sl.role === 'bastion_float' ? sl.stepSec : stepSecBase;
      // In Waxcap mode, only play the spacious accented anchor hits as lush rolled jazz voicings so negative space shines!
      if (spec.style === 'waxcap' && !note.accent && sl.role !== 'bastion_float' && sl.role !== 'bastion_inhale' && sl.role !== 'outro' && sl.role !== 'intro_build' && sl.role !== 'void') continue;
      const startSec = sl.t0 + note.step * gridStep;
      if (sl.role !== 'outro' && startSec >= sl.t0 + sl.dur - 0.015) continue;
      const durSec = Math.max(0.32, note.dur * gridStep * 1.4);
      const isSusp = sl.role === 'bastion_float';
      const isOutro = sl.role === 'outro';
      const [pL, pR] = renderConcertPianoNote(note.m, durSec, note.vel, {
        brightness: isSusp ? 0.96 : 1.08, sustainSec: isOutro ? 3.5 : (isSusp ? 2.4 : 1.75), rng,
      });
      const idx = Math.round(startSec * SR);
      mixAddStereo(ostL, ostR, idx, pL, pR, 0.62);
      if (note.accent && sl.role !== 'outro') {
        // Lush rolled inner jazz chord tone underneath the top note!
        const innerM = ch.voicing[ch.voicing.length - 1];
        const [iL, iR] = renderConcertPianoNote(innerM, durSec, note.vel * 0.68, { brightness: 0.94, sustainSec: 1.75, pan: -0.22, rng });
        mixAddStereo(ostL, ostR, Math.round((startSec - 0.018) * SR), iL, iR, 0.42);
      }
      if (note.accent || isOutro) {
        const [hL, hR] = renderHarpNote(note.m, note.vel * 0.60, { pan: 0.28, brightness: 1.08, decaySec: isOutro ? 2.6 : 1.2, rng });
        mixAddStereo(ostL, ostR, idx, hL, hR, 0.44);
      }
    }
  }

  // Tempo-locked dotted-16th ping-pong delay on Piano/Marimba/Harp Ostinato stem!
  const [ostWetL, ostWetR] = applyPingPongDelay(ostL, ostR, Math.round(3 * stepSecBase * SR), 0.38, 0.38);
  mixAddStereo(musicL, musicR, 0, ostWetL, ostWetR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, ostWetL, ostWetR, 0.46);

  // 7. Expressive Weeping Solo Cello / Bowed Violin (+ Optional Lower Viola Counterpoint in D7!)
  const renderStringLayer = (notes, { panBase = -0.14, gainMul = 1.0 } = {}) => {
    for (const note of notes) {
      const sl = slots[note.bar];
      const gridStep = sl.role === 'bastion_float' ? sl.stepSec : stepSecBase;
      const startSec = sl.t0 + note.step * gridStep;
      if (sl.role !== 'outro' && startSec >= sl.t0 + sl.dur - 0.015) continue;
      const durSec = Math.max(0.32, note.dur * gridStep);
      const isSusp = sl.role === 'bastion_float';
      const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
      const isOutro = sl.role === 'outro';
      const [cL, cR] = renderExpressiveCelloNote(note.m, durSec, note.vel, {
        glideFrom: note.glideFrom,
        scoopSemis: note.scoop ?? 0,
        pan: isSusp ? (panBase * 0.5) : panBase,
        brightness: isClimax ? 1.08 : 0.98,
        pressure: isClimax ? 0.72 : (isSusp ? 0.54 : 0.60),
        attackSec: isSusp ? 0.16 : 0.11,
        releaseSec: isOutro ? 2.8 : 0.55,
        rng,
      });
      const idx = Math.round(startSec * SR);
      mixAddStereo(musicL, musicR, idx, cL, cR, (isSusp ? 0.86 : 0.74) * gainMul);
      mixAddStereo(revSendL, revSendR, idx, cL, cR, (isSusp ? 0.82 : 0.62) * gainMul);
    }
  };
  if (spec.cello) renderStringLayer(spec.cello, { panBase: spec.celloHarmony ? -0.22 : -0.14, gainMul: 1.0 });
  if (spec.celloHarmony) renderStringLayer(spec.celloHarmony, { panBase: 0.24, gainMul: 0.76 });

  // 8. Exact 4 Ritual-Node Crystalline Marimba + Piano Chimes (`28.367, 28.733, 29.050, 29.417` -> E5, A5, B5, D6!)
  {
    const nodeSlotIdx = slots.length - 2;
    const nodePitches = [76, 81, 83, 86];
    T_RITUAL_NODES.forEach((tNode, idx) => {
      const m = nodePitches[idx];
      pitchedEvents.push({ bar: nodeSlotIdx, step: idx * 3, m, layer: 'ritual_chime' });
      const [mL, mR] = renderGlassMarimbaNote(m, 0.94, { pan: (idx % 2 === 0 ? -0.38 : 0.38), glassAmt: 0.58, decaySec: 0.45, rng });
      const [pL, pR] = renderConcertPianoNote(m, 0.55, 0.88, { brightness: 1.14, sustainSec: 1.1, rng });
      const nIdx = Math.round(tNode * SR);
      mixAddStereo(musicL, musicR, nIdx, mL, mR, 0.58);
      mixAddStereo(musicL, musicR, nIdx, pL, pR, 0.52);
      mixAddStereo(revSendL, revSendR, nIdx, pL, pR, 0.56);
    });
  }

  // 9. Resonant Piano Chord Voicing Blooms on Harmonic Shifts + Warm Organic Haze Pad
  for (let s = 1; s < slots.length; s++) {
    const sl = slots[s], ch = slotChord(s);
    for (const m of ch.voicing) pitchedEvents.push({ bar: s, step: 0, m, layer: 'chord_voicing' });
    if (sl.role === 'outro') {
      ch.voicing.forEach((m, vi) => {
        const [pL, pR] = renderConcertPianoNote(m, 1.8, 0.70 - vi * 0.04, { brightness: 0.90, sustainSec: 3.6, rng });
        const idx = Math.round((sl.t0 + vi * 0.032) * SR);
        mixAddStereo(musicL, musicR, idx, pL, pR, 0.42);
        mixAddStereo(revSendL, revSendR, idx, pL, pR, 0.68);
      });
      continue;
    }
    const changed = (s === drop1Slot) || (spec.chart[s].symbol !== spec.chart[s - 1].symbol);
    if (changed && s >= drop1Slot) {
      const isSusp = sl.role === 'bastion_float';
      ch.voicing.forEach((m, vi) => {
        const idx = Math.round((sl.t0 + vi * (isSusp ? 0.034 : 0.018)) * SR);
        const [pL, pR] = renderConcertPianoNote(m, 1.25, isSusp ? 0.68 : 0.56, { brightness: 0.94, sustainSec: isSusp ? 2.5 : 1.7, rng });
        mixAddStereo(musicL, musicR, idx, pL, pR, isSusp ? 0.38 : 0.28);
        mixAddStereo(revSendL, revSendR, idx, pL, pR, isSusp ? 0.66 : 0.36);
      });
    }
  }

  const padState = t => {
    if (t < 0.8) return { gain: 0.08 * (t / 0.8), cutoff: 520, warmth: 0.1 };
    if (t < T_DROP1) {
      const u = clamp((t - 0.8) / (T_DROP1 - 0.8), 0, 1);
      return { gain: spec.padGain * (0.35 + 0.65 * u), cutoff: 550 + 1350 * u * u, warmth: 0.15 + 0.2 * u };
    }
    if (t < T_BASTION) return { gain: spec.padGain * 0.88, cutoff: 1250, warmth: 0.28 };
    if (t < spec.tInhale) return { gain: spec.padGain * 1.15, cutoff: 1380, warmth: 0.15 }; // Warm Bastion cathedral cloud!
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: spec.padGain * (1.0 + 0.35 * u), cutoff: 1380 + 1600 * u * u, warmth: 0.25 + 0.35 * u };
    }
    if (t < T_VICTORY) {
      const cut = t > T_VICTORY - 0.07 ? clamp((T_VICTORY - t) / 0.07, 0, 1) : 1.0;
      return { gain: spec.padGain * 1.22 * cut, cutoff: 2350, warmth: 0.45 };
    }
    return { gain: spec.padGain * 1.05 * Math.exp(-(t - T_VICTORY) / 1.75), cutoff: 1150, warmth: 0.08 };
  };
  const [padL, padR] = renderOrganicHazePad(N, timeChord, padState, { rng });
  mixAddStereo(musicL, musicR, 0, padL, padR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, padL, padR, 0.46);

  // 10. "WAXCAP" LIQUID FM CHIRP & SPRING DROPLET MICRO-ECOSYSTEM (100% harmonically tuned!)
  if (spec.liquidChirps) {
    const rich = spec.liquidChirps === 'waxcap_rich';
    for (let sIdx = 0; sIdx < slots.length - 1; sIdx++) {
      const sl = slots[sIdx], ch = slotChord(sIdx);
      const tones = chordTonesInRange(ch, 69, 91, true);
      if (tones.length < 3) continue;

      if (sl.role === 'void' || sl.role === 'intro_pre' || sl.role === 'bastion_float') {
        if (!rich && sl.role !== 'bastion_float') continue;
        // Playful biological water-droplets chirping softly across stereo space!
        const drops = sl.role === 'bastion_float' ? [3, 9, 13] : [3, 7, 11, 14];
        drops.forEach((st, k) => {
          const tHit = sl.t0 + st * sl.stepSec;
          if (tHit >= sl.t0 + sl.dur - 0.02) return;
          const m = tones[(k * 2 + sIdx) % tones.length];
          const [cL, cR] = synthLiquidChirp(m, rich ? 0.62 : 0.44, {
            bendSemis: (k % 2 === 0 ? 7 : -5), durSec: 0.095,
            pan: (k % 2 === 0 ? -0.68 : 0.68), mode: k % 3 === 0 ? 'bubble' : 'chirp', rng,
          });
          mixAddStereo(chirpL, chirpR, Math.round(tHit * SR), cL, cR, 0.68);
        });
        continue;
      }

      if (sl.role === 'bastion_inhale') continue;

      // Syncopated rhythmic liquid FM chatter bouncing cleanly inside Waxcap's open drum pockets!
      const chirpSteps = rich
        ? (is74 ? [5, 11, 19, 25] : [5, 7, 9, 13, 15])
        : (is74 ? [7, 15, 23] : [6, 11, 15]);
      const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
      chirpSteps.forEach((st, k) => {
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.12 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.02) return;
        const m = tones[(k * 2 + sIdx * 3) % tones.length];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'liquid_chirp' });
        const mode = (k + sIdx) % 3 === 0 ? 'spring' : ((k + sIdx) % 3 === 1 ? 'chirp' : 'bubble');
        const [cL, cR] = synthLiquidChirp(m, (rich ? 0.88 : 0.58) * (isClimax ? 1.08 : 0.90), {
          bendSemis: mode === 'spring' ? 10 : (k % 2 === 0 ? 7 : -5),
          durSec: isClimax ? 0.080 : 0.095,
          pan: Math.sin(st * 1.3 + sIdx) * 0.78,
          mode,
          rng,
        });
        mixAddStereo(chirpL, chirpR, Math.round(tHit * SR), cL, cR, rich ? 0.92 : 0.56);
      });
    }
    const [chWetL, chWetR] = applyPingPongDelay(chirpL, chirpR, Math.round(2 * stepSecBase * SR), 0.34, 0.36);
    mixAddStereo(musicL, musicR, 0, chWetL, chWetR, 1.0);
    mixAddStereo(revSendL, revSendR, 0, chWetL, chWetR, 0.38);
  }

  // 11. TACTILE DJRUM BROKEN-BEAT / UK-TECHNO / JAZZ-KIT PERCUSSION ENGINE!
  for (let sIdx = 1; sIdx < slots.length - 1; sIdx++) {
    const sl = slots[sIdx];
    const ch = slotChord(sIdx);
    const drums = tunedDrumMidis(ch); // Root + 5th tuned hand-drums!
    const exactT = st => sl.t0 + st * stepSecBase;
    const swungT = st => exactT(st) + ((st % 2 === 1) ? stepSecBase * (spec.style === 'waxcap' ? 0.14 : 0.08) : 0);

    if (sl.role === 'bastion_float') continue; // 100% BEATLESS DARK BASTION!

    if (sl.role === 'intro_pre') continue;

    if (sl.role === 'intro_build') {
      // Organic brushed micro-hats & woody hand-drum knocks bubbling up into Flash #1!
      const nSt = sl.steps;
      for (let st = Math.floor(nSt * 0.35); st < nSt - 1; st++) {
        const u = (st - nSt * 0.35) / (nSt * 0.65);
        const h = synthMicroHat(0.26 + 0.56 * u, { open: st % 4 === 2, rng });
        mixAdd(drumDryL, drumDryR, Math.round(swungT(st) * SR), h, null, 0.72, (st % 2 === 0 ? -0.24 : 0.24));
        if (st >= nSt - 6 && st % 2 === 0) {
          const hd = synthHandDrum(st >= nSt - 2 ? drums.hi : drums.mid, 0.52 + 0.38 * u, { slap: st >= nSt - 2, rng });
          mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), hd, null, 0.76, (st % 4 === 0 ? -0.28 : 0.28));
        }
      }
      // Crisp 2-hit rimshot pickup into Flash #1!
      for (const [stOff, v, p] of [[2, 0.72, 1], [1, 0.88, 3]]) {
        const r = synthRimSnap(v, { pitchSemis: p, rng });
        mixAdd(drumDryL, drumDryR, Math.round(exactT(nSt - stOff) * SR), r, null, 0.82, 0.12);
      }
      continue;
    }

    if (sl.role === 'bastion_inhale') {
      // Beats 1-3: ZERO drums (calm unhurried harmonic + piano/marimba inhale)!
      // Beat 4 (step 12 — locked to 16.983s Bastion Warden shatter!): Crisp shatter crack + organic 1-beat broken-beat pickup straight into Flash #4!
      const tW = exactT(12);
      kickTimes.push(tW); snareTimes.push(tW);
      mixAdd(drumDryL, drumDryR, Math.round(tW * SR), synthBrokenKick(0.96, { pitchSemis: -1, punch: 1.18 }), null, 0.96, 0);
      const [sL, sR] = synthJazzSnare(0.94, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tW * SR), sL, sR, 0.90);
      mixAddStereo(revSendL, revSendR, Math.round(tW * SR), sL, sR, 0.36);
      // Tactile 3-hit rim + hand-drum pickup on steps 13.75, 14.5, 15.25!
      const r1 = synthRimSnap(0.84, { pitchSemis: 1, rng });
      const hd = synthHandDrum(drums.hi, 0.86, { slap: true, rng });
      const [s2L, s2R] = synthJazzSnare(0.96, { tight: true, pitchSemis: 3.5, rng });
      mixAdd(drumDryL, drumDryR, Math.round(exactT(13.75) * SR), r1, null, 0.86, -0.22);
      mixAdd(drumDryL, drumDryR, Math.round(exactT(14.5) * SR), hd, null, 0.88, 0.24);
      mixAdd(drumDryL, drumDryR, Math.round(exactT(15.25) * SR), s2L, s2R, 0.90, 0);
      continue;
    }

    // ACTIVE COMBAT SLOTS (Act I & Act III!)
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isEndAct1 = sl.role === 'act1' && sIdx === (is74 ? 4 : 8);
    const isNodesBar = sl.role === 'act3_nodes';
    const muteFrom = isEndAct1 ? (is74 ? 24.5 : 12.5) : (isNodesBar ? (is74 ? 9.5 : 10.0) : sl.steps + 1);

    let kPat = [], rimPat = [], snPat = [], hdPat = [];

    if (is74) {
      // AUTHENTIC 7/4 (4+3 = 28 steps) DJRUM BROKEN-BEAT JAZZ-TECH GROOVE!
      // Pulse dances naturally as [4 beats: 0..15] + [3 beats: 16..27]!
      kPat = isNodesBar
        ? [[0, 1.04, 0], [3, 0.84, 0], [6, 0.92, 0]]
        : (sIdx % 2 === 0
            ? [[0, 1.04, 0], [3, 0.78, 0], [10, 0.96, 0], [16, 1.02, 0], [22, 0.92, -1]]
            : [[0, 1.04, 0], [6, 0.82, 0], [11, 0.94, 0], [16, 1.00, 0], [19, 0.80, 0], [25, 0.88, 1]]);
      snPat = isNodesBar
        ? [[4, 1.00, 0], [8, 0.96, 1.5]]
        : [[4, 0.94, 0.5], [12, 0.92, 1.0], [20, 0.98, 0.0]];
      rimPat = isNodesBar
        ? [[2, 0.76, 1], [7, 0.82, 2]]
        : [[7, 0.84, 1.5], [14, 0.88, -0.5], [18, 0.78, 2.5], [24, 0.90, 1.0], [26, 0.76, 3.0]];
      hdPat = [[2, 'lo', 0.66, -0.35], [9, 'mid', 0.72, 0.32], [15, 'hi', 0.76, -0.28], [23, 'mid', 0.74, 0.36]];
    } else {
      // ELASTIC 4/4 (16 steps) WAXCAP UK-TECHNO / BROKEN-BEAT BOUNCE!
      const v = (sl.actIdx ?? 0) % 4;
      kPat = isNodesBar
        ? [[0, 1.04, 0], [3, 0.88, 0], [6, 0.92, 0]]
        : (v === 0 ? [[0, 1.04, 0], [3, 0.80, 0], [6, 0.86, 0], [10, 0.98, 0]]
         : v === 1 ? [[0, 1.04, 0], [6, 0.88, 0], [9, 0.78, -1], [11, 0.96, 0]]
         : v === 2 ? [[0, 1.04, 0], [3, 0.82, 0], [10, 0.96, 0], [14, 0.84, 1]]
         :           [[0, 1.04, 0], [5, 0.78, 0], [8, 0.94, 0], [13, 0.86, 0]]);
      snPat = isNodesBar
        ? [[4, 1.02, 0], [8, 0.96, 1.5]]
        : (v % 2 === 0 ? [[4, 0.96, 0.5], [12, 0.94, 1.0]] : [[4, 0.96, 0.5], [11, 0.88, 2.0], [14, 0.92, 0.0]]);
      rimPat = isNodesBar
        ? [[2, 0.76, 1], [7, 0.84, 2]]
        : [[2, 0.74, 2.0], [7, 0.86, 1.0], [9, 0.78, 3.0], [15, 0.82, 2.5]];
      hdPat = [[5, 'mid', 0.68, -0.34], [10, 'lo', 0.66, 0.28], [13, 'hi', 0.76, 0.36]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthBrokenKick(v * (isClimax ? 1.06 : 0.96), { pitchSemis: p, punch: isClimax ? 1.22 : 1.10, deep: spec.style === 'waxcap' || is74 }), null, 0.98, 0);
    }
    for (const [st, v, p] of snPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      snareTimes.push(tS);
      const [sL, sR] = synthJazzSnare(v * (isClimax ? 1.04 : 0.94), { pitchSemis: p, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tS * SR), sL, sR, 0.90);
      mixAddStereo(revSendL, revSendR, Math.round(tS * SR), sL, sR, 0.16);
    }
    for (const [st, v, p] of rimPat) {
      if (st >= muteFrom) continue;
      const tR = swungT(st);
      if (tR >= sl.t0 + sl.dur) continue;
      const r = synthRimSnap(v * (isClimax ? 1.06 : 0.92), { pitchSemis: p, woody: spec.style === 'waxcap' ? 0.80 : 0.65, rng });
      mixAdd(drumDryL, drumDryR, Math.round(tR * SR), r, null, 0.80, (st % 2 === 0 ? -0.26 : 0.26));
    }
    for (const [st, which, v, pan] of hdPat) {
      if (st >= muteFrom) continue;
      const tH = swungT(st);
      if (tH >= sl.t0 + sl.dur) continue;
      const m = which === 'lo' ? drums.lo : (which === 'hi' ? drums.hi : drums.mid);
      const hd = synthHandDrum(m, v * (isClimax ? 1.05 : 0.90), { slap: which === 'hi', rng });
      mixAdd(drumDryL, drumDryR, Math.round(tH * SR), hd, null, 0.72, pan);
    }

    // Skittering Organic Micro-Hats & Brushed Jazz Ride!
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tHit = swungT(st);
      if (tHit >= sl.t0 + sl.dur) break;
      const isOff8 = st % 4 === 2, isOn8 = st % 4 === 0;
      const hv = isOff8 ? (isClimax ? 0.82 : 0.68) : (st % 2 === 1 ? 0.44 : 0.30);
      mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthMicroHat(hv, { open: isOff8 && (st % 8 === 6), metallic: spec.style === 'waxcap' ? 0.70 : 0.48, rng }), null, 0.68, isOff8 ? 0.22 : -0.20);
      if ((isClimax || sIdx >= (is74 ? 3 : 5)) && (isOff8 || isOn8)) {
        mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthJazzRide((isOff8 ? 0.72 : 0.42) * (isClimax ? 1.08 : 0.84), { bell: isClimax && st === 0, rng }), null, 0.56, -0.28);
      }
    }

    // Clean Breath Exhale into Bastion (End of Act I) OR Blistering Monophonic Tactile Finale Roll (Ritual Nodes Bar)!
    if (isEndAct1) {
      const tEndSn = exactT(is74 ? 24 : 12);
      snareTimes.push(tEndSn);
      const [sL, sR] = synthJazzSnare(0.90, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEndSn * SR), sL, sR, 0.88);
      mixAddStereo(revSendL, revSendR, Math.round(tEndSn * SR), sL, sR, 0.46);
    }
    if (isNodesBar) {
      // Crisp monophonic ascending rim+snare+hand-drum finale roll straight into 29.817s Victory Flash!
      const startSt = is74 ? 9.5 : 10.0;
      const endSt = is74 ? 13.8 : 15.75;
      const totalHits = 12;
      for (let k = 0; k < totalHits; k++) {
        const u = k / (totalHits - 1);
        const tHit = exactT(lerp(startSt, endSt, Math.pow(u, 0.88)));
        if (tHit >= T_VICTORY - 0.01) break;
        const vel = lerp(0.76, 1.08, u);
        const [sL, sR] = synthJazzSnare(vel, { tight: true, pitchSemis: u * 6.0, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.88, (k % 2 === 0 ? -1 : 1) * (0.14 + 0.22 * u));
        if (k % 2 === 0) {
          const r = synthRimSnap(vel * 0.85, { pitchSemis: u * 5.0, rng });
          mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), r, null, 0.65, (k % 4 === 0 ? 0.30 : -0.30));
        }
      }
    }
  }

  // Tight Physical Room + Punchy Analog Sampler Glue on Drums
  const [dRoomL, dRoomR] = renderConcertHallReverb(drumDryL, drumDryR, { decay: 0.28, dampHz: 2600, preDelayMs: 3 });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = drumDryL[i] * 0.90 + Math.tanh(drumDryL[i] * 1.95) * 0.24 + dRoomL[i] * 0.14;
    drumR[i] = drumDryR[i] * 0.90 + Math.tanh(drumDryR[i] * 1.95) * 0.24 + dRoomR[i] * 0.14;
  }

  // 12. Colossal Warm Rubber Sub-Bass Track!
  const subState = (t, ch) => {
    if (t < T_DROP1) {
      // Subtle warm low pedal hint rising right before Flash #1
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.36, gain: spec.subWeight, drive: 0.15 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.3 ? Math.exp(-dt * 2.2) * 0.58 : 0, gain: spec.subWeight, drive: 0.12 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.68, gain: spec.subWeight, drive: 0.20 + 0.22 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 6.5) * 0.72, gain: spec.subWeight, drive: 0.36 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 14.0) * 0.65, gain: spec.subWeight, drive: 0.10 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    // Waxcap-style elastic rubbery octave/fifth sub slides on turnaround pockets!
    let targetMidi = ch.bassMidi, glideSec = 0.028;
    if (spec.style === 'waxcap' && stepF >= 13.0 && stepF < 14.8 && (sIdx % 2 === 0)) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.042;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.048; // Elastic fifth glide on Beat 7 turnaround!
    }
    return { targetMidi, glideSec, gate: isClimax ? 1.06 : 0.92, gain: spec.subWeight, drive: isClimax ? 0.58 : 0.32 };
  };
  const [subL, subR] = renderRubberSubTrack(N, timeChord, subState);

  // 13. Concert Hall Reverb + Agile Kick Sidechain Ducking
  const [revL, revR] = renderConcertHallReverb(revSendL, revSendR, { decay: 0.86, dampHz: 4000, preDelayMs: 22 });

  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.110 * SR), relS = Math.round(0.085 * SR), atk = Math.round(0.003 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.040 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.34 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.64 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.030 * SR))));
    }
  }

  // 14. Master Mix Bus (Organic Chamber Opening -> Full Wide Tactile Mix -> Clean Sanctus Outro Fade!)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  const dcL = new SVF(24, 0.707), dcR = new SVF(24, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.28
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.14
      : (t >= T_VICTORY) ? 1.26
      : 1.02;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.96, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.84
      : t < T_DROP2 ? lerp(0.86, 1.04, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.12
      : 0.94;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + revL[i] * 0.54 + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + revR[i] * 0.54 + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    sL = (mid + side) * macroGain * outroGain;
    sR = (mid - side) * macroGain * outroGain;

    dcL.tick(sL); dcR.tick(sR);
    mixL[i] = dcL.hp; mixR[i] = dcR.hp;
  }

  // 15. Mastering Calibration (-9.4 dBFS pre-clip against Act III Climax so acoustic transients & sub punch breathe!)
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));
  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -9.4 / 20) / clRms, 0.35, 3.8) : 1.0;

  let peak = 1e-6;
  for (let i = 0; i < trimL.length; i++) {
    const aL = trimL[i] * drive, aR = trimR[i] * drive;
    trimL[i] = Math.abs(aL) > 0.72 ? Math.sign(aL) * (0.72 + 0.28 * Math.tanh((Math.abs(aL) - 0.72) / 0.28)) : aL;
    trimR[i] = Math.abs(aR) > 0.72 ? Math.sign(aR) * (0.72 + 0.28 * Math.tanh((Math.abs(aR) - 0.72) / 0.28)) : aR;
    peak = Math.max(peak, Math.abs(trimL[i]), Math.abs(trimR[i]));
  }
  const ceil = Math.pow(10, -0.8 / 20);
  if (peak > ceil) { const g = ceil / peak; for (let i = 0; i < trimL.length; i++) { trimL[i] *= g; trimR[i] *= g; } }
  const fIn = Math.round(0.015 * SR), fOut = Math.round(0.025 * SR);
  for (let i = 0; i < fIn && i < trimL.length; i++) { const g = i / fIn; trimL[i] *= g; trimR[i] *= g; }
  for (let i = 0; i < fOut && i < trimL.length; i++) { const g = i / fOut; trimL[trimL.length - 1 - i] *= g; trimR[trimR.length - 1 - i] *= g; }

  const rmsDb = (t0, t1) => {
    const i0 = Math.round(t0 * SR), i1 = Math.min(trimL.length, Math.round(t1 * SR));
    let s = 0; for (let i = i0; i < i1; i++) s += trimL[i] * trimL[i] + trimR[i] * trimR[i];
    return 20 * Math.log10(Math.sqrt(s / (2 * Math.max(1, i1 - i0))) + 1e-12);
  };

  // 16. Automated Music-Theory Audit Gate!
  const audit = auditComposition({ chart: spec.chart, chordBars: 1, bars: slots.length, pitchedEvents });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  writeWav16(outPath, trimL, trimR, SR);

  console.log(`\n[${spec.title}]`);
  console.log(`  Output: ${outPath} (${(trimL.length / SR).toFixed(2)}s @ ${spec.bpm} BPM [${spec.meter}])`);
  console.log(`  Dynamics (RMS dBFS): Intro=${rmsDb(0, T_DROP1).toFixed(1)} | ActI=${rmsDb(T_DROP1, T_BASTION).toFixed(1)} | Bastion=${rmsDb(T_BASTION, spec.tInhale).toFixed(1)} | ActIII=${rmsDb(T_DROP2, T_VICTORY).toFixed(1)} (Swing: ${(rmsDb(T_DROP2, T_VICTORY) - rmsDb(T_BASTION, spec.tInhale)).toFixed(1)} dB)`);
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
  const ids = vArg === 'all' ? ['d1', 'd2', 'd3', 'd4']
    : vArg === 'next' ? ['d5', 'd6', 'd7', 'd8']
    : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderDjrumVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
