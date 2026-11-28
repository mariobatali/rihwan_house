#!/usr/bin/env node
// HD Clarity Sweet-Spot Composer (Candidates F1..F4)
// Bridges the gap between D1-D8 (clear, but prominent continuous high-pitched lead)
// and E1-E5 (blended, but muffled/muddy in 200-500 Hz without upper-mid definition):
//   - Eliminates low-mid mud: zero cloudy combat pad, 240-320 Hz clean HPF on ensemble & reverb,
//     surgical -3.5 dB @ 310 Hz mud-carve bell EQ, and crisp +2.2 dB acoustic air shelf (>4.2 kHz)!
//   - Keeps the main melodic weight in the golden mid-high sweet spot (G3-E5) with NO continuous
//     high soprano lead, using 4 distinct clarity strategies:
//       F1: Open-Lid Concert Piano + Sparse Natural Harmonic Pinpricks (135.2 BPM 7/4)
//       F2: Spatial Call-and-Response Trio (Left Piano / Right Marimba-Harp / Center Tenor Cello, 7/4)
//       F3: Razor-Crisp Micro-Percussion + Ethereal Vocal-Breath Slices + Bright Dub Chords (154.5 BPM 4/4)
//       F4: Airy 5-vs-7 Harp-Marimba-Piano Prism (Exact Golden Midpoint between D4 & E5, 7/4)
//
// Usage:
//   node tools/music/compose_clarity_sweetspot.mjs --variant all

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

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PARENT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DEFAULT_OUT_DIR = fs.existsSync(path.join(PARENT_ROOT, 'other_resources'))
  ? path.join(PARENT_ROOT, 'renders')
  : path.join(SCRIPT_DIR, 'renders');

const SR = 44100;
const TAU = Math.PI * 2;
const TARGET_DURATION = 36.57;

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

// ---------------------------------------------------------------- DSP Utilities & Surgical Biquad EQ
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

// RBJ Biquad for Surgical Mud-Carve Peaking Cut & Air High-Shelf (crystal-clear mastering!)
class Biquad {
  constructor(type, fc, q = 0.9, gainDb = 0) {
    this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
    const w0 = TAU * clamp(fc, 20, SR * 0.45) / SR;
    const cosW = Math.cos(w0), sinW = Math.sin(w0);
    const A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'peaking') {
      const alpha = sinW / (2 * q);
      b0 = 1 + alpha * A; b1 = -2 * cosW; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cosW; a2 = 1 - alpha / A;
    } else if (type === 'highshelf') {
      const alpha = sinW / 2 * Math.sqrt((A + 1 / A) * (1 / q - 1) + 2);
      const t = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) + (A - 1) * cosW + t);
      b1 = -2 * A * ((A - 1) + (A + 1) * cosW);
      b2 = A * ((A + 1) + (A - 1) * cosW - t);
      a0 = (A + 1) - (A - 1) * cosW + t;
      a1 = 2 * ((A - 1) - (A + 1) * cosW);
      a2 = (A + 1) - (A - 1) * cosW - t;
    } else { // highpass
      const alpha = sinW / (2 * q);
      b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = (1 + cosW) / 2;
      a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  tick(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

function applyClarityEQ(L, R, { hpHz = 230, mudCutDb = -3.8, airBoostDb = 2.4 } = {}) {
  const hpL = new Biquad('highpass', hpHz, 0.707), hpR = new Biquad('highpass', hpHz, 0.707);
  const mudL = new Biquad('peaking', 310, 1.05, mudCutDb), mudR = new Biquad('peaking', 310, 1.05, mudCutDb);
  const airL = new Biquad('highshelf', 4200, 0.75, airBoostDb), airR = new Biquad('highshelf', 4200, 0.75, airBoostDb);
  for (let i = 0; i < L.length; i++) {
    L[i] = airL.tick(mudL.tick(hpL.tick(L[i])));
    R[i] = airR.tick(mudR.tick(hpR.tick(R[i])));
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

// ---------------------------------------------------------------- HD CRYSTAL-CLEAR ACOUSTIC INSTRUMENTS (NO MUD!)

// 1. Open-Lid Studio Grand Piano (crystal-clear hammer attack + sparkling natural harmonics, clean low-mid HP!)
function renderStudioGrandPiano(midi, durSec, vel = 0.84, { brightness = 1.15, sustainSec = 1.65, pan = null, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const B = 0.00023 * Math.pow(2, (midi - 60) / 24);
  const partials = [
    { k: 1, amp: 1.00, decayMul: 1.00 },
    { k: 2, amp: 0.64, decayMul: 0.72 },
    { k: 3, amp: 0.38, decayMul: 0.50 },
    { k: 4, amp: 0.24, decayMul: 0.36 },
    { k: 5, amp: 0.14, decayMul: 0.25 },
    { k: 6, amp: 0.08, decayMul: 0.18 },
    { k: 7, amp: 0.045, decayMul: 0.13 },
  ];
  const baseTau = clamp(2.35 * Math.pow(60 / Math.max(36, midi), 0.74), 0.65, 3.1);
  const velBright = clamp((0.46 + 0.62 * vel) * brightness, 0.40, 1.60);
  const det2 = Math.pow(2, 1.05 / 1200), det3 = Math.pow(2, -0.90 / 1200);
  const ph1 = partials.map(() => rng() * TAU);
  const ph2 = partials.map(() => rng() * TAU);
  const ph3 = partials.map(() => rng() * TAU);
  const hammerBP = new SVF(clamp(1400 + (midi - 52) * 52, 950, 4800), 1.5);
  const bodyHP = new SVF(165, 0.707);
  const toneLP = new SVF(clamp((2800 + 5200 * velBright), 2400, 11000), 0.68);
  const pPos = pan !== null ? pan : clamp((midi - 62) / 22, -0.56, 0.56);
  const [pL, pR] = panGains(pPos);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.18, sustainSec * 0.42);
  const atkN = Math.round(0.0018 * SR);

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
      const pw = j === 0 ? 1.0 : Math.pow(velBright, 0.40 * j);
      const env = Math.exp(-t / (baseTau * p.decayMul));
      s1 += Math.sin(ph1[j]) * p.amp * pw * env;
      s2 += Math.sin(ph2[j]) * p.amp * pw * env;
      s3 += Math.sin(ph3[j]) * p.amp * pw * env;
      ph1[j] += inc; ph2[j] += inc * det2; ph3[j] += inc * det3;
    }
    const click = t < 0.015 ? hammerBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0024) * 0.34 * (0.45 + 0.55 * vel) : 0;
    const core = (s1 * 0.42 + s2 * 0.30 + s3 * 0.28) * 0.46 + click;
    bodyHP.tick(Math.tanh(core * 1.10));
    const y = toneLP.tick(bodyHP.hp) * atk * rel * vel;
    const spread = (s2 - s3) * 0.12 * atk * rel * vel;
    outL[i] = y * pL + spread;
    outR[i] = y * pR - spread;
  }
  return [outL, outR];
}

// 2. Crisp Sparkling Acoustic Harp / Nylon String (sweet mid-high clarity, zero mud!)
function renderCrispHarpNote(midi, vel = 0.80, { pan = 0, brightness = 1.12, decaySec = 1.10, harmonicPinprick = false, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.4 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const harmonics = harmonicPinprick
    ? [{ k: 1, amp: 1.0, tau: decaySec * 0.95 }, { k: 2, amp: 0.22, tau: decaySec * 0.45 }]
    : [
        { k: 1, amp: 1.00, tau: decaySec * 1.00 },
        { k: 2, amp: 0.48, tau: decaySec * 0.62 },
        { k: 3, amp: 0.24, tau: decaySec * 0.38 },
        { k: 4, amp: 0.12, tau: decaySec * 0.24 },
      ];
  const ph1 = harmonics.map(() => rng() * TAU), ph2 = harmonics.map(() => rng() * TAU);
  const det = Math.pow(2, 2.0 / 1200);
  const fingerBP = new SVF(clamp(f0 * 3.4, 1800, 6800), 1.6);
  const hp = new SVF(220, 0.707);
  const lp = new SVF(clamp(7600 * brightness, 3600, 11500), 0.7);
  const atkN = Math.round(0.0014 * SR);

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
    const finger = t < 0.008 ? fingerBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0018) * (harmonicPinprick ? 0.14 : 0.28) : 0;
    hp.tick((s1 + s2) * 0.24 + finger);
    const y = lp.tick(hp.hp) * atk * vel;
    const sp = (s1 - s2) * 0.08 * atk * vel;
    outL[i] = y * pL + sp; outR[i] = y * pR - sp;
  }
  return [outL, outR];
}

function emitCrispHarpGliss(dstL, dstR, revL, revR, chord, startSec, durSec, {
  lo = 55, hi = 81, dir = 1, vel = 0.68, gain = 0.48, rng,
} = {}) {
  const tones = chordTonesInRange(chord, lo, hi, true);
  if (tones.length < 3) return;
  const seq = dir >= 0 ? tones : [...tones].reverse();
  const n = seq.length;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const tNote = startSec + Math.pow(u, 0.92) * durSec;
    const pan = (u * 2 - 1) * 0.66 * (dir >= 0 ? 1 : -1);
    const [hL, hR] = renderCrispHarpNote(seq[i], vel * (0.72 + 0.28 * Math.sin(u * Math.PI)), {
      pan, brightness: 1.12, decaySec: 1.25, rng,
    });
    const idx = Math.round(tNote * SR);
    mixAddStereo(dstL, dstR, idx, hL, hR, gain);
    mixAddStereo(revL, revR, idx, hL, hR, gain * 0.80);
  }
}

// 3. Articulated Crisp Acoustic Marimba (crisp wooden click + crystal clarity in C4-E5, zero mud!)
function renderCrispMarimbaNote(midi, vel = 0.82, { pan = 0, decaySec = 0.34, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.5 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = 0, p2 = 0, p3 = 0;
  const malletBP = new SVF(clamp(f0 * 5.0, 2200, 7400), 1.9);
  const hp = new SVF(210, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0010);
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.43, f0 * 3.98)) / SR;
    p3 += (TAU * Math.min(SR * 0.43, f0 * 2.00)) / SR;
    const bar = Math.sin(p1) * Math.exp(-t / decaySec)
      + 0.34 * Math.sin(p2) * Math.exp(-t / (decaySec * 0.20))
      + 0.16 * Math.sin(p3) * Math.exp(-t / (decaySec * 0.48));
    const mal = t < 0.007 ? malletBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0014) * 0.42 : 0;
    hp.tick(Math.tanh((bar * 0.66 + mal) * 1.15));
    const y = hp.hp * atk * vel;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 4. Crisp Bright Rhodes Chord Tine (glassy bell tine attack + clean high-passed body!)
function renderCrispRhodesNote(midi, durSec, vel = 0.80, { pan = 0, sustainSec = 1.45, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let p1 = rng() * TAU, p2 = rng() * TAU, p3 = rng() * TAU, pt = rng() * TAU;
  const tremPh = rng() * TAU;
  const hp = new SVF(220, 0.707), lp = new SVF(5200, 0.72);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.22, sustainSec * 0.44), atkN = Math.round(0.003 * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    p1 += (TAU * f0) / SR; p2 += (TAU * f0 * 2) / SR; p3 += (TAU * f0 * 3) / SR;
    pt += (TAU * Math.min(SR * 0.42, f0 * 7.0)) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 1.9) + 0.24 * Math.sin(p2) * Math.exp(-t / 0.50) + 0.08 * Math.sin(p3) * Math.exp(-t / 0.22);
    const tine = Math.sin(pt) * Math.exp(-t / 0.042) * 0.22 * vel;
    hp.tick(lp.tick(body + tine));
    const sig = Math.tanh(hp.hp * 1.24) * atk * rel * vel * 0.54;
    const [gL, gR] = panGains(clamp(pan + 0.26 * Math.sin(TAU * 4.8 * t + tremPh), -0.9, 0.9));
    outL[i] = sig * gL; outR[i] = sig * gR;
  }
  return [outL, outR];
}

// 5. Golden-Register Tenor/Alto Cello (C4-C5 vocal sweet spot — clear & singing, NEVER muffled and NEVER shrill!)
function renderTenorCelloNote(midi, durSec, vel = 0.82, {
  glideFrom = null, scoopSemis = 0, pan = 0, pressure = 0.56,
  attackSec = 0.14, releaseSec = 0.55, rng,
} = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fTarget = mtof(midi);
  const fStart = glideFrom !== null ? mtof(glideFrom) : mtof(midi + scoopSemis);
  const glideTau = glideFrom !== null ? 0.092 : (scoopSemis !== 0 ? 0.075 : 0.001);
  const detunes = [-7.0, -2.5, 0.0, 2.7, 7.2];
  const ph = detunes.map(() => rng());
  const vibPhase = rng() * TAU;
  const f1 = new SVF(255, 2.2), f2 = new SVF(620, 2.3), f3 = new SVF(1650, 2.0);
  const rosinBP = new SVF(2400, 1.5);
  const topLP = new SVF(2650 + 800 * pressure, 0.68);
  const hp = new SVF(195, 0.707);
  const [pL, pR] = panGains(pan);
  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));
  const panW = [0.78, 0.63, 0.50, 0.37, 0.22];

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    const phrase = 0.74 + 0.34 * Math.sin(Math.min(1, t / Math.max(0.22, durSec)) * Math.PI);
    const vibOn = clamp((t - 0.14) / 0.24, 0, 1);
    const fNow = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau))
      * Math.pow(2, (Math.sin(TAU * 4.9 * t + vibPhase) * 11.5 * vibOn * vibOn) / 1200);
    let sumL = 0, sumR = 0;
    const sawAmt = 0.50 + 0.22 * pressure;
    for (let v = 0; v < 5; v++) {
      const dt = (fNow * Math.pow(2, detunes[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const voice = (saw * sawAmt + Math.sin(TAU * ph[v]) * (1 - sawAmt)) * 0.22;
      sumL += voice * panW[v]; sumR += voice * (1 - panW[v]);
    }
    const mono = (sumL + sumR) * 0.5, diff = (sumL - sumR) * 0.65;
    const rosin = rosinBP.tick(rng() * 2 - 1) * (0.036 * pressure + (glideFrom === null && t < 0.10 ? Math.sin(clamp(t / 0.10, 0, 1) * Math.PI) * 0.12 : 0));
    f1.tick(mono); f2.tick(mono); f3.tick(mono);
    const body = Math.tanh((mono * 0.34 + f1.bp * 0.50 + f2.bp * 0.46 + f3.bp * 0.28 + rosin) * 1.08);
    hp.tick(body);
    const sig = topLP.tick(hp.hp) * env * phrase * vel * 0.60;
    outL[i] = sig * pL + diff * env * vel * 0.20;
    outR[i] = sig * pR - diff * env * vel * 0.20;
  }
  return [outL, outR];
}

// 6. Ethereal Airy Vocal-Breath Slice ("Burial / Villager / Waxcap" brief haunting formant sigh — F3!)
function renderVocalBreathSlice(midi, durSec = 0.55, vel = 0.78, { vowel = 'ah', pan = 0, rng } = {}) {
  const releaseSec = 0.48;
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const f0 = mtof(midi);
  const detunes = [-11, -4, 0, 4.2, 11.5];
  const ph = detunes.map(() => rng());
  // Airy female alto/soprano vowel formants (pure bright air, zero low-mid mud!)
  const fSpec = vowel === 'ah' ? [720, 1280, 2750] : (vowel === 'oo' ? [380, 920, 2500] : [520, 1850, 2900]);
  const fm1 = new SVF(fSpec[0], 3.8), fm2 = new SVF(fSpec[1], 4.2), fm3 = new SVF(fSpec[2], 3.6);
  const airBP = new SVF(4200, 0.9), hp = new SVF(280, 0.707), lp = new SVF(7200, 0.7);
  const atkN = Math.round(0.055 * SR), relStart = Math.round(durSec * SR), relN = Math.round(releaseSec * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    // Subtle pitch drift down like a human vocal sample slice!
    const fNow = f0 * (1 + 0.008 * Math.exp(-t / 0.08));
    let sL = 0, sR = 0;
    for (let v = 0; v < 5; v++) {
      const dt = (fNow * Math.pow(2, detunes[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const glot = ((2 * ph[v] - 1) - polyblep(ph[v], dt)) * 0.62 + Math.sin(TAU * ph[v]) * 0.38;
      const w = v / 4;
      sL += glot * (1 - w) * 0.36; sR += glot * w * 0.36;
    }
    const mono = (sL + sR) * 0.5;
    const breath = airBP.tick(rng() * 2 - 1) * 0.24;
    const src = mono + breath;
    fm1.tick(src); fm2.tick(src); fm3.tick(src);
    hp.tick(lp.tick(fm1.bp * 0.52 + fm2.bp * 0.42 + fm3.bp * 0.26 + breath * 0.28));
    const sig = hp.hp * env * vel * 0.72;
    const side = (sL - sR) * 0.16 * env * vel;
    outL[i] = sig * pL + side; outR[i] = sig * pR - side;
  }
  return [outL, outR];
}

// 7. Crisp Tactile Liquid FM Water-Droplet (sparkling & clean!)
function synthCrispDroplet(midi, vel = 0.68, { bendSemis = 6, durSec = 0.075, pan = 0, rng } = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const fEnd = mtof(midi), fStart = mtof(midi - bendSemis);
  let phC = 0, phM = 0;
  const resBP = new SVF(clamp(fEnd * 1.9, 800, 6200), 3.0);
  for (let i = 0; i < N; i++) {
    const t = i / SR, u = i / N;
    const env = Math.min(1, t / 0.0022) * Math.exp(-t / (durSec * 0.30)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    const f = clamp(fEnd + (fStart - fEnd) * Math.exp(-t / (durSec * 0.17)), 220, SR * 0.42);
    phM += (TAU * f * 2.0) / SR;
    phC += (TAU * f) / SR;
    const sig = Math.sin(phC + 1.8 * Math.exp(-t / 0.014) * Math.sin(phM));
    resBP.tick(sig);
    const y = Math.tanh((sig * 0.48 + resBP.bp * 0.68) * 1.2) * env * vel * 0.54;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 8. Ultra-Clean Focused Rubber Sub-Bass (strictly <= 145 Hz so zero mud bleeds into low-mids!)
function renderCleanSubTrack(N, timeChordFn, subStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(135, 0.72);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = subStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    const raw = Math.sin(TAU * ph) + (0.14 + 0.12 * st.drive) * Math.sin(TAU * 2 * ph);
    if ((i & 31) === 0) lp.set(118 + 90 * st.drive, 0.72);
    const y = lp.tick(Math.tanh(raw * (1.16 + 0.65 * st.drive))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- HD CRISP BROKEN-BEAT / JAZZ-TECH KIT
function synthCrispKick(vel = 1.0, { pitchSemis = 0, punch = 1.15 } = {}) {
  const N = Math.round(0.21 * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = (47 + 148 * punch * Math.exp(-t / 0.009) + 22 * Math.exp(-t / 0.038)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / 0.072) * (1 - Math.exp(-t / 0.0005));
    const click = Math.sin(TAU * 2250 * pMul * t) * Math.exp(-t / 0.0016) * 0.34 * punch;
    out[i] = Math.tanh((body + click) * 1.76) * vel * 0.96;
  }
  return out;
}

function synthCrispRim(vel = 0.90, { pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const N = Math.round(0.058 * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(clamp(1050 * pMul, 550, 2800), 3.2);
  const bp2 = new SVF(clamp(2800 * pMul, 1400, 6800), 2.2);
  const snapHP = new SVF(2200, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * 580 * pMul * (1 + 0.35 * Math.exp(-t / 0.0028))) / SR;
    p2 += (TAU * 1540 * pMul) / SR;
    const n = rng() * 2 - 1;
    bp1.tick(n); bp2.tick(n); snapHP.tick(n);
    const wood = (Math.sin(p1) * 0.58 + Math.sin(p2) * 0.34 + bp1.bp * 0.82) * Math.exp(-t / 0.010);
    const crack = (bp2.bp * 0.80 + snapHP.hp * 0.44) * Math.exp(-t / 0.014);
    out[i] = Math.tanh((wood + crack) * 1.92) * Math.min(1, t / 0.0004) * vel * 0.88;
  }
  return out;
}

function synthCrispSnare(vel = 0.92, { tight = false, pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const dur = tight ? 0.052 : 0.125;
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const wireBP = new SVF(clamp(5000 * pMul, 2400, 11200), 1.0);
  const crackBP = new SVF(clamp(2450 * pMul, 1100, 6800), 1.9);
  const hp = new SVF(180, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * (238 + 95 * Math.exp(-t / 0.005)) * pMul) / SR;
    p2 += (TAU * 465 * pMul) / SR;
    const shell = (Math.sin(p1) * 0.70 + Math.sin(p2) * 0.34) * Math.exp(-t / (tight ? 0.012 : 0.025));
    const n = rng() * 2 - 1;
    wireBP.tick(n); crackBP.tick(n);
    const wTau = tight ? 0.013 : 0.040;
    const wires = (wireBP.bp * 0.92 + crackBP.bp * 0.68) * Math.exp(-t / wTau);
    const fizz = (rng() * 2 - 1) * Math.exp(-t / (wTau * 0.5)) * 0.09;
    hp.tick(shell * 0.80 + wires * 0.92);
    const mono = Math.tanh(hp.hp * 1.54) * Math.min(1, t / 0.0004);
    const g = vel * (tight ? 0.84 : 0.90);
    outL[i] = (mono + fizz) * g; outR[i] = (mono - fizz) * g;
  }
  return [outL, outR];
}

function synthHandDrum(midi, vel = 0.76, { slap = false, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((slap ? 0.085 : 0.14) * SR);
  const out = new Float32Array(N);
  let p1 = 0, p2 = 0;
  const slapBP = new SVF(clamp(f0 * 5.6, 1400, 4800), 1.8);
  const hp = new SVF(130, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = f0 * (1 + (slap ? 0.42 : 0.22) * Math.exp(-t / 0.012));
    p1 += (TAU * f) / SR; p2 += (TAU * f * 1.58) / SR;
    const skin = (Math.sin(p1) * 0.82 + Math.sin(p2) * 0.28 * Math.exp(-t / 0.022)) * Math.exp(-t / (slap ? 0.030 : 0.058));
    const n = t < 0.011 ? slapBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0026) * (slap ? 0.56 : 0.26) : 0;
    hp.tick(Math.tanh((skin + n) * 1.44));
    out[i] = hp.hp * Math.min(1, t / 0.0007) * vel * 0.82;
  }
  return out;
}

function synthSparkleHat(vel = 0.56, { open = false, rng } = {}) {
  const dur = open ? 0.115 : 0.032;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(7400, 0.8), bp = new SVF(10400, 1.8);
  const freqs = [5510, 7190, 9140, 11220], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * 0.075; }
    hp.tick((rng() * 2 - 1) * 0.70 + m * 0.55);
    bp.tick(hp.hp);
    const gate = t > dur - 0.009 ? clamp((dur - t) / 0.009, 0, 1) : 1.0;
    out[i] = (hp.hp * 0.58 + bp.bp * 0.76) * Math.exp(-t / (open ? 0.038 : 0.010)) * Math.min(1, t / 0.0004) * gate * vel * 0.58;
  }
  return out;
}

function synthCrispRide(vel = 0.56, { bell = false, rng } = {}) {
  const dur = bell ? 0.18 : 0.12;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(5800, 0.75), ping = new SVF(bell ? 6800 : 8600, 2.8);
  const freqs = [4420, 6080, 7820, 10150], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * (bell ? 0.14 : 0.07); }
    hp.tick((rng() * 2 - 1) * 0.74 + m * Math.exp(-t / 0.022));
    ping.tick(hp.hp);
    const gate = t > dur - 0.014 ? clamp((dur - t) / 0.014, 0, 1) : 1.0;
    out[i] = (ping.bp * 0.88 + hp.hp * 0.40) * (Math.exp(-t / 0.009) * 0.86 + Math.exp(-t / (bell ? 0.064 : 0.034)) * 0.54) * Math.min(1, t / 0.0005) * gate * vel * 0.54;
  }
  return out;
}

function renderImpactBoom(midi = 33, durSec = 1.5, vel = 0.86, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const hitLP = new SVF(1600, 0.8);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.85 * Math.exp(-t / 0.036));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.46) * (1 - Math.exp(-t / 0.002));
    const noise = hitLP.tick(rng() * 2 - 1) * Math.exp(-t / 0.045) * 0.34;
    const mono = Math.tanh((sub + noise) * 1.25) * vel * 0.82;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- Clean Bright Air Delay & High-Passed Hall Reverb
function applyAirPingPong(L, R, delaySamples, feedback = 0.38, wet = 0.38, dampHz = 4800) {
  const N = L.length;
  const dL = new Float32Array(delaySamples), dR = new Float32Array(delaySamples);
  const lpL = new SVF(dampHz, 0.7), lpR = new SVF(dampHz * 0.96, 0.7);
  const hpL = new SVF(320, 0.707), hpR = new SVF(320, 0.707);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let idx = 0;
  for (let i = 0; i < N; i++) {
    const tapL = dL[idx], tapR = dR[idx];
    outL[i] = L[i] + tapL * wet; outR[i] = R[i] + tapR * wet;
    hpL.tick(lpL.tick(L[i] + tapR * feedback));
    hpR.tick(lpR.tick(R[i] + tapL * feedback));
    dL[idx] = hpL.hp; dR[idx] = hpR.hp;
    if (++idx >= delaySamples) idx = 0;
  }
  return [outL, outR];
}

function renderAiryHallReverb(inL, inR, { decay = 0.86, dampHz = 5400, hpHz = 340, preDelayMs = 24 } = {}) {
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
  const hpL = new Biquad('highpass', hpHz, 0.707), hpR = new Biquad('highpass', hpHz, 0.707);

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
    outL[i] = hpL.tick(yL); outR[i] = hpR.tick(yR);
  }
  return [outL, outR];
}

function renderCrispReverseSuck(chord, durSec = 1.4, gain = 0.60, rng) {
  const revN = Math.round((durSec + 0.35) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  chord.voicing.forEach((m, idx) => {
    const [hL, hR] = renderCrispHarpNote(m + 12, 0.72, { brightness: 1.12, decaySec: 1.0, rng });
    mixAddStereo(dryL, dryR, Math.round(idx * 0.012 * SR), hL, hR, 0.44);
  });
  const [wetL, wetR] = renderAiryHallReverb(dryL, dryR, { decay: 0.88, dampHz: 5600, hpHz: 380, preDelayMs: 10 });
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

// ---------------------------------------------------------------- FOUR HD CLARITY SWEET-SPOT COMPOSITIONS (F1..F4)

function realizeStrings(chart, specs, lo = 55, hi = 74) {
  const out = realizeThemeOnChart(chart, specs, { lo, hi });
  let idx = 0;
  for (let b = 0; b < specs.length; b++) {
    for (const orig of specs[b]) { if (out[idx]) out[idx].scoop = orig.scoop ?? 0; idx++; }
  }
  return out;
}

function buildSpec(vId) {
  if (vId === 'f1') {
    // F1 — OPEN-AIR CONCERT PIANO & HARMONIC PINPRICKS (135.2 BPM 7/4):
    // Zero cloudy pad, crystal-clear open-lid Studio Grand Piano (G3-E5) + brief crystalline natural harp harmonics
    // kissing ONLY Flash downbeats & phrase turns + warm Tenor Cello in Bastion!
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
    ], { lo: 53, hi: 76, voices: 4 }); // Open, airy spacing above 200Hz mud!

    // Tenor Cello sings ONLY in Intro, Bastion Lull, and Final Resolution (never crowding combat!)
    const tenorCello = realizeStrings(chart, [
      [],
      [{ step: 6, dur: 20, targetMidi: 64, role: 'chord', vel: 0.72, scoop: -2 }], // E4 intro sigh
      [], [], [], // Completely clear in Act I so crisp Grand Piano + Pinpricks shine in 3D!
      [{ step: 0, dur: 6, targetMidi: 62, role: 'chord', vel: 0.84, scoop: -1 }, { step: 6, dur: 6, targetMidi: 69, role: 'chord', vel: 0.88, legato: true }, { step: 12, dur: 4, targetMidi: 64, role: 'chord', vel: 0.82, legato: true }], // Bastion Bbmaj7#11: D4->A4->E4
      [{ step: 0, dur: 8, targetMidi: 64, role: 'chord', vel: 0.84, legato: true }, { step: 8, dur: 8, targetMidi: 71, role: 'chord', vel: 0.90, legato: true }], // E4->B4 inhale!
      [], [], // Open airy Act III piano + pinpricks!
      [{ step: 0, dur: 28, targetMidi: 72, role: 'chord', vel: 0.80, legato: true }], // Subtle C5 bloom on Abmaj7 Dome!
      [{ step: 0, dur: 14, targetMidi: 68, role: 'chord', vel: 0.82, legato: true }], // Ab4 on Fm(maj7)
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.84, legato: true }], // B4 on E7sus4
      [{ step: 0, dur: 16, targetMidi: 69, role: 'chord', vel: 0.78, legato: true }], // Warm A4 Sanctus!
    ]);

    return {
      id: 'f1',
      filename: 'candidate_f1.wav',
      title: 'Candidate F1 — Open-Air Grand Piano & Harmonic Pinpricks (135.2 BPM 7/4, Zero Mud, Zero Continuous High Lead)',
      seed: 206101,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'open_piano_pinpricks',
      tenorCello,
      subWeight: 0.76,
    };
  }

  if (vId === 'f2') {
    // F2 — SPATIAL CALL-AND-RESPONSE TRIO (135.2 BPM 7/4):
    // Zero mud, wide stereo separation! Left: Crisp Grand Piano chords (Beats 1-2) ->
    // Right: Articulated Acoustic Marimba + Plucked Harp (Beats 3-4) -> Center: Golden Tenor Cello (Beats 5-7 & Bastion)!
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
    ], { lo: 53, hi: 76, voices: 4 });

    // Golden-register Tenor Cello stepping cleanly ONLY into Beats 5-7 (steps 16..26) & Bastion!
    const tenorCello = realizeStrings(chart, [
      [],
      [{ step: 14, dur: 14, targetMidi: 64, role: 'chord', vel: 0.74, scoop: -2 }],
      [{ step: 16, dur: 11, targetMidi: 69, role: 'chord', vel: 0.80, scoop: -1 }], // A4 reply on Beat 5!
      [{ step: 16, dur: 11, targetMidi: 66, role: 'chord', vel: 0.82, legato: true }], // F#4 reply!
      [{ step: 16, dur: 9,  targetMidi: 64, role: 'chord', vel: 0.80, legato: true }], // E4 exhale!
      // Bastion Lull: Crisp Piano (0) -> Singing Tenor Cello (5..15) -> Harp Wash!
      [{ step: 4, dur: 7, targetMidi: 69, role: 'chord', vel: 0.86, scoop: -1 }, { step: 11, dur: 5, targetMidi: 65, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 4, dur: 6, targetMidi: 64, role: 'chord', vel: 0.84, legato: true }, { step: 10, dur: 6, targetMidi: 71, role: 'chord', vel: 0.92, legato: true }],
      // Act III Beats 5-7 Replies!
      [{ step: 16, dur: 12, targetMidi: 71, role: 'chord', vel: 0.86, legato: true }], // B4 (#11!)
      [{ step: 16, dur: 12, targetMidi: 74, role: 'chord', vel: 0.88, legato: true }], // D5
      [{ step: 16, dur: 12, targetMidi: 75, role: 'chord', vel: 0.90, legato: true }], // Eb5 (Abmaj7!)
      [{ step: 0,  dur: 14, targetMidi: 72, role: 'chord', vel: 0.86, legato: true }], // C5
      [{ step: 0,  dur: 14, targetMidi: 71, role: 'chord', vel: 0.88, legato: true }], // B4
      [{ step: 0,  dur: 16, targetMidi: 69, role: 'chord', vel: 0.80, legato: true }], // A4 Sanctus!
    ], 55, 76);

    return {
      id: 'f2',
      filename: 'candidate_f2.wav',
      title: 'Candidate F2 — Spatial Call-and-Response Trio (135.2 BPM 7/4 Left Piano / Right Marimba-Harp / Center Cello)',
      seed: 206102,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'spatial_trio',
      tenorCello,
      subWeight: 0.76,
    };
  }

  if (vId === 'f3') {
    // F3 — CRISP PERCUSSION, GLASSY CHORDS & ETHEREAL VOCAL BREATHS (154.5 BPM 4/4):
    // NO instrumental lead line! Crystal-clear top end comes from razor-crisp micro-percussion,
    // sparkling Rhodes/Piano chord stabs (HP 250Hz, carved 310Hz mud!), & brief haunting Burial/Villager vocal breath slices!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 53, hi: 76, voices: 4 });

    return {
      id: 'f3',
      filename: 'candidate_f3.wav',
      title: 'Candidate F3 — Crisp Sub, Glassy Chords & Vocal Breaths (154.5 BPM 4/4, Zero Instrumental Lead)',
      seed: 206103,
      meter: '4/4',
      bpm: BPM_44,
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      chart,
      mode: 'crisp_vocal_breaths',
      subWeight: 0.80,
    };
  }

  if (vId === 'f4') {
    // F4 — AIRY 5-VS-7 HARP-MARIMBA-PIANO PRISM (135.2 BPM 7/4):
    // The exact golden midpoint between D4 (high cello/violin lead) and E5 (muffled low marimba)!
    // Un-muffled crystal-clear 5-vs-7 Harp + Articulated Acoustic Marimba in the golden C4-E5 pocket (NO continuous high lead!),
    // coiled D3 piano chord punches in Act I, D1 ultra-clean Bastion lull + sparse octave-harmonic flash glints in Act III!
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 53, hi: 76, voices: 4 });

    // Subtle warm Tenor Cello ONLY during Beatless Bastion & Sanctus Outro (zero continuous combat highline!)
    const tenorCello = realizeStrings(chart, [
      [], [], [], [], [],
      [{ step: 0, dur: 6, targetMidi: 62, role: 'chord', vel: 0.82, scoop: -1 }, { step: 6, dur: 6, targetMidi: 69, role: 'chord', vel: 0.86, legato: true }, { step: 12, dur: 4, targetMidi: 64, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 64, role: 'chord', vel: 0.84, legato: true }, { step: 8, dur: 8, targetMidi: 71, role: 'chord', vel: 0.90, legato: true }],
      [], [], [], [], [],
      [{ step: 0, dur: 16, targetMidi: 69, role: 'chord', vel: 0.76, legato: true }],
    ], 55, 74);

    return {
      id: 'f4',
      filename: 'candidate_f4.wav',
      title: 'Candidate F4 — Airy 5-vs-7 Harp-Marimba-Piano Prism (135.2 BPM 7/4 Golden Midpoint of D4 & E5)',
      seed: 206104,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'airy_d4_sweetspot',
      tenorCello,
      subWeight: 0.78,
    };
  }

  throw new Error(`Unknown variant: ${vId}`);
}

// ---------------------------------------------------------------- RENDER ENGINE

function renderClarityVariant(spec, outPath) {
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
  if (spec.tenorCello) for (const n of spec.tenorCello) pitchedEvents.push({ ...n, layer: 'tenor_cello' });

  const ensL = new Float32Array(N), ensR = new Float32Array(N);     // Crisp musical ensemble (gets surgical mud-carve + air EQ!)
  const delayBusL = new Float32Array(N), delayBusR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);
  const revSendL = new Float32Array(N), revSendR = new Float32Array(N);
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);

  const kickTimes = [];
  const snareTimes = [];

  const drop1Slot = is74 ? 2 : 3;
  const drop2Slot = is74 ? 7 : 11;
  const domeSlot  = is74 ? 9 : 15;
  const outroSlot = slots.length - 1;
  const inhaleSlot = is74 ? 6 : 10;
  const tWardenBeat = slots[inhaleSlot].t0 + 12 * stepSecBase;

  // 1. Airy High-Passed Reverse Harp Sucks on Flash #1 & Flash #4
  for (const rc of [
    { landSec: T_DROP1 - 0.01, slotIdx: drop1Slot, dur: 1.50, gain: 0.56 },
    { landSec: T_DROP2 - 0.01, slotIdx: drop2Slot, dur: slots[inhaleSlot].dur - 0.02, gain: 0.72 },
  ]) {
    const [rL, rR] = renderCrispReverseSuck(slotChord(rc.slotIdx), rc.dur, rc.gain, rng);
    mixAddStereo(fxL, fxR, Math.round((rc.landSec - rc.dur) * SR), rL, rR, 1.0);
  }

  // 2. Tight Clean Sub-Impact Booms
  for (const [tHit, sIdx, vel, dur] of [
    [T_DROP1,     drop1Slot,  0.76, 1.1],
    [tWardenBeat, inhaleSlot, 0.54, 0.45],
    [T_DROP2,     drop2Slot,  0.94, 1.5],
    [23.567,      domeSlot,   0.66, 1.0],
    [T_VICTORY,   outroSlot,  0.92, 2.3],
  ]) {
    const [bL, bR] = renderImpactBoom(slotChord(sIdx).bassMidi, dur, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 1.0);
  }

  // 3. Crisp Airy Harp Glissandos on Key Narrative Moments (Intro Sigil, Beatless Bastion, Victory Flash)
  emitCrispHarpGliss(ensL, ensR, revSendL, revSendR, slotChord(0), T_SIGIL, 1.05, { lo: 57, hi: 81, dir: 1, vel: 0.58, gain: 0.44, rng });
  emitCrispHarpGliss(ensL, ensR, revSendL, revSendR, slotChord(is74 ? 5 : 9), T_BASTION + 0.04, 1.35, { lo: 57, hi: 81, dir: -1, vel: 0.64, gain: 0.48, rng });
  emitCrispHarpGliss(ensL, ensR, revSendL, revSendR, slotChord(outroSlot), T_VICTORY, 1.45, { lo: 55, hi: 81, dir: 1, vel: 0.74, gain: 0.52, rng });

  // 4. MODE-SPECIFIC CRYSTAL-CLEAR SWEET-SPOT ARRANGEMENTS
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = slotChord(sIdx);
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBuild = sl.role === 'intro_pre' || sl.role === 'intro_build';
    const isSusp = sl.role === 'bastion_float';
    const isInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';

    for (const m of ch.voicing) pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'chord_voicing' });

    if (isOutro) {
      // Crystal-clear Studio Grand Piano Sanctus roll (open G3-E5 spacing!)
      ch.voicing.forEach((m, k) => {
        const [pL, pR] = renderStudioGrandPiano(m, 1.8, 0.74 - k * 0.04, { brightness: 1.06, sustainSec: 3.5, rng });
        const idx = Math.round((sl.t0 + k * 0.042) * SR);
        mixAddStereo(ensL, ensR, idx, pL, pR, 0.48);
        mixAddStereo(revSendL, revSendR, idx, pL, pR, 0.68);
      });
      continue;
    }

    const sweetTones = chordTonesInRange(ch, 57, 77, true); // Golden A3..F5 sweet spot!
    const pinTones   = chordTonesInRange(ch, 76, 88, true); // Crisp natural harmonic pinpricks (used SPARSELY!)
    if (sweetTones.length < 4) continue;

    // --- F1: OPEN-AIR GRAND PIANO & SPARSE HARMONIC PINPRICKS ---
    if (spec.mode === 'open_piano_pinpricks') {
      if (sl.role === 'void') {
        ch.voicing.forEach((m, k) => {
          const [pL, pR] = renderStudioGrandPiano(m, 0.95, 0.60, { brightness: 1.06, sustainSec: 2.0, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round((sl.t0 + 0.14 + k * 0.16) * SR), pL, pR, 0.50);
        });
        continue;
      }
      if (isSusp) {
        // 3 crystalline lone open-lid piano chords + 2 delicate high harmonic pinpricks hanging in clean air!
        [0, 6, 11].forEach((st, ci) => {
          const tC = sl.t0 + st * sl.stepSec;
          const vSub = ci === 1 ? [ch.voicing[1], ch.voicing[3]] : ch.voicing;
          vSub.forEach((m, vi) => {
            pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'grand_piano' });
            const [pL, pR] = renderStudioGrandPiano(m, 1.25, 0.68 - vi * 0.04, { brightness: 1.04, sustainSec: 2.4, rng });
            mixAddStereo(ensL, ensR, Math.round((tC + vi * 0.028) * SR), pL, pR, 0.46);
            mixAddStereo(revSendL, revSendR, Math.round((tC + vi * 0.028) * SR), pL, pR, 0.66);
          });
        });
        if (pinTones.length) {
          const [hL, hR] = renderCrispHarpNote(pinTones[pinTones.length - 1], 0.56, { pan: 0.42, decaySec: 1.6, harmonicPinprick: true, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + 9 * sl.stepSec) * SR), hL, hR, 0.48);
          mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + 9 * sl.stepSec) * SR), hL, hR, 0.72);
        }
        continue;
      }
      if (isInhale) {
        // Crisp upward Impressionist piano arc sweeping smoothly across A3..F5 into Beat-4 Warden shatter!
        [0, 3, 6, 8, 10, 12, 14].forEach((st, k) => {
          const m = sweetTones[Math.min(sweetTones.length - 1, Math.floor((k / 7) * sweetTones.length))];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'grand_piano' });
          const [pL, pR] = renderStudioGrandPiano(m, 0.48, 0.66 + 0.30 * (k / 6), { brightness: 1.14, sustainSec: 1.6, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round((sl.t0 + st * stepSecBase) * SR), pL, pR, 0.56);
        });
        continue;
      }
      // Crisp open-voiced 7/4 Grand Piano rhythmic conversation + ONLY 2 fleeting harmonic pinpricks per 7/4 bar!
      const p74 = [
        [0,  true,  -1, 0.94, 5],
        [3,  false, -3, 0.64, 3],
        [6,  false,  0, 0.86, 4],
        [10, true,  -2, 0.82, 5],
        [14, false, -4, 0.62, 2],
        [16, true,  -1, 0.90, 5],
        [19, false,  0, 0.88, 3],
        [22, false, -2, 0.78, 4],
        [25, false, -3, 0.68, 3],
      ];
      for (const [st, doRoll, off, vMul, durSt] of p74) {
        if (st >= sl.steps) continue;
        if (sl.role === 'act1' && sIdx === 4 && st >= 24) continue;
        const tHit = sl.t0 + st * stepSecBase;
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        const v = vMul * (isBuild ? (0.45 + 0.55 * (st / sl.steps)) : (isClimax ? 0.98 : 0.88));
        if (doRoll) {
          ch.voicing.forEach((vm, vi) => {
            pitchedEvents.push({ bar: sIdx, step: st, m: vm, layer: 'grand_piano' });
            const [pL, pR] = renderStudioGrandPiano(vm, durSt * stepSecBase, v * (0.86 - vi * 0.04), { brightness: isClimax ? 1.18 : 1.12, sustainSec: 1.6, rng });
            mixAddStereo(delayBusL, delayBusR, Math.round((tHit + vi * 0.014) * SR), pL, pR, 0.40);
          });
        } else {
          const m = sweetTones[clamp(sweetTones.length - 1 + off, 0, sweetTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'grand_piano' });
          const [pL, pR] = renderStudioGrandPiano(m, durSt * stepSecBase, v, { brightness: 1.16, sustainSec: 1.4, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), pL, pR, 0.56);
        }
      }
      // Fleeting crystalline harmonic pinpricks (ONLY Beat 1 Flash + Beat 6 glint — gives instant HD top focus without a continuous lead!)
      if (!isBuild && pinTones.length >= 2) {
        for (const [st, pIdx, pan] of [[0, pinTones.length - 2, -0.45], [20, pinTones.length - 1, 0.48]]) {
          if (st >= sl.steps || (sl.role === 'act1' && sIdx === 4 && st >= 20)) continue;
          const m = pinTones[pIdx];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'pinprick' });
          const [hL, hR] = renderCrispHarpNote(m, isClimax ? 0.72 : 0.58, { pan, decaySec: 0.95, harmonicPinprick: true, rng });
          const idx = Math.round((sl.t0 + st * stepSecBase) * SR);
          mixAddStereo(ensL, ensR, idx, hL, hR, 0.52);
          mixAddStereo(revSendL, revSendR, idx, hL, hR, 0.68);
        }
      }
    }

    // --- F2: SPATIAL CALL-AND-RESPONSE TRIO (Left Grand Piano / Right Crisp Marimba+Harp / Center Tenor Cello!) ---
    if (spec.mode === 'spatial_trio') {
      if (sl.role === 'void') {
        ch.voicing.slice(1).forEach((vm, vi) => {
          const [pL, pR] = renderStudioGrandPiano(vm, 0.95, 0.62, { brightness: 1.08, pan: -0.42, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round((0.18 + vi * 0.16) * SR), pL, pR, 0.48);
        });
        continue;
      }
      if (isSusp) {
        // Bastion Trio: Crisp Piano chord Left (0) -> Singing Tenor Cello Center (4..15) -> Crisp Harp chime Right (11)!
        ch.voicing.forEach((vm, vi) => {
          const [pL, pR] = renderStudioGrandPiano(vm, 1.35, 0.66, { brightness: 1.06, sustainSec: 2.3, pan: -0.40, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + vi * 0.024) * SR), pL, pR, 0.42);
          mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + vi * 0.024) * SR), pL, pR, 0.62);
        });
        const [hL, hR] = renderCrispHarpNote(sweetTones[sweetTones.length - 1], 0.66, { pan: 0.46, decaySec: 1.5, rng });
        mixAddStereo(ensL, ensR, Math.round((sl.t0 + 11 * sl.stepSec) * SR), hL, hR, 0.52);
        mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + 11 * sl.stepSec) * SR), hL, hR, 0.68);
        continue;
      }
      if (isInhale) {
        // Trio Inhale: Piano Left (0,3) -> Marimba Right (6,8,10) -> Piano+Harp Unison (12,14) into Warden shatter!
        [[0, 'p', -3], [3, 'p', -2], [6, 'm', -2], [8, 'm', -1], [10, 'm', 0], [12, 'both', 0], [14, 'p', 0]].forEach(([st, who, off]) => {
          const m = sweetTones[clamp(sweetTones.length - 1 + off, 0, sweetTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'trio_inhale' });
          const idx = Math.round((sl.t0 + st * stepSecBase) * SR);
          if (who === 'p' || who === 'both') {
            const [pL, pR] = renderStudioGrandPiano(m, 0.48, 0.80, { brightness: 1.14, pan: -0.36, rng });
            mixAddStereo(delayBusL, delayBusR, idx, pL, pR, 0.52);
          }
          if (who === 'm' || who === 'both') {
            const [mL, mR] = renderCrispMarimbaNote(m, 0.84, { pan: 0.40, decaySec: 0.36, rng });
            mixAddStereo(delayBusL, delayBusR, idx, mL, mR, 0.58);
          }
        });
        continue;
      }
      // Active 7/4 Spatial Conversation (ZERO clutter — every instrument owns its own beat & stereo lane!):
      //   Beats 1-2 (steps 0, 3, 6): Crisp Studio Grand Piano LEFT (-0.42)
      //   Beats 3-4 (steps 8, 10, 12, 14): Articulated Acoustic Marimba + Plucked Harp RIGHT (+0.44)
      //   Beats 5-7 (steps 16..27): Center Tenor Cello (handled below) + light left/right shimmer!
      const pianoLeft = [[0, true, -1, 0.92, 4], [3, false, 0, 0.84, 3], [6, false, -2, 0.78, 2]];
      const rightReply = [[8, -2, 0.84], [10, 0, 0.90], [12, -1, 0.86], [14, -3, 0.76], [22, -1, 0.74], [25, 0, 0.78]];
      for (const [st, doChord, off, vMul, durSt] of pianoLeft) {
        if (st >= sl.steps) continue;
        const tHit = sl.t0 + st * stepSecBase;
        const v = vMul * (isBuild ? 0.65 : (isClimax ? 0.98 : 0.88));
        if (doChord) {
          ch.voicing.forEach((vm, vi) => {
            pitchedEvents.push({ bar: sIdx, step: st, m: vm, layer: 'trio_piano' });
            const [pL, pR] = renderStudioGrandPiano(vm, durSt * stepSecBase, v * 0.84, { brightness: 1.14, pan: -0.44 + vi * 0.06, rng });
            mixAddStereo(delayBusL, delayBusR, Math.round((tHit + vi * 0.012) * SR), pL, pR, 0.38);
          });
        } else {
          const m = sweetTones[clamp(sweetTones.length - 1 + off, 0, sweetTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'trio_piano' });
          const [pL, pR] = renderStudioGrandPiano(m, durSt * stepSecBase, v, { brightness: 1.16, pan: -0.40, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), pL, pR, 0.56);
        }
      }
      for (const [st, off, vMul] of rightReply) {
        if (st >= sl.steps || (sl.role === 'act1' && sIdx === 4 && st >= 24)) continue;
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.09 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        const m = sweetTones[clamp(sweetTones.length - 1 + off, 0, sweetTones.length - 1)];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'trio_marimba' });
        const v = vMul * (isBuild ? (0.45 + 0.55 * (st / sl.steps)) : (isClimax ? 0.98 : 0.86));
        const [mL, mR] = renderCrispMarimbaNote(m, v, { pan: 0.46, decaySec: 0.32, rng });
        mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), mL, mR, 0.56);
        if (st === 10 || st === 25) {
          const [hL, hR] = renderCrispHarpNote(m, v * 0.78, { pan: 0.52, decaySec: 1.05, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), hL, hR, 0.44);
        }
      }
    }

    // --- F3: CRISP SUB, GLASSY CHORDS & ETHEREAL VOCAL BREATHS (154.5 BPM 4/4, ZERO INSTRUMENTAL LEAD!) ---
    if (spec.mode === 'crisp_vocal_breaths') {
      if (sl.role === 'void') continue;
      if (isSusp) {
        // Cavernous bright-air vocal breath + glassy open Rhodes chord across Beatless Bastion!
        ch.voicing.forEach((vm, vi) => {
          const [rL, rR] = renderCrispRhodesNote(vm, 1.5, 0.66, { pan: (vi / 3 - 0.5) * 0.76, sustainSec: 2.3, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + vi * 0.022) * SR), rL, rR, 0.40);
          mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + vi * 0.022) * SR), rL, rR, 0.70);
        });
        const [vL, vR] = renderVocalBreathSlice(sweetTones[sweetTones.length - 2], 1.15, 0.76, { vowel: 'ah', pan: 0.0, rng });
        mixAddStereo(ensL, ensR, Math.round((sl.t0 + 0.32) * SR), vL, vR, 0.66);
        mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + 0.32) * SR), vL, vR, 0.88);
        continue;
      }
      if (isInhale) {
        // Gothic E7b9 airy vocal inhale + crisp ascending Rhodes/Marimba pulse into Beat-4 Warden shatter!
        const [vL, vR] = renderVocalBreathSlice(sweetTones[sweetTones.length - 1], 1.05, 0.84, { vowel: 'oo', pan: -0.15, rng });
        mixAddStereo(ensL, ensR, Math.round((sl.t0 + 0.15) * SR), vL, vR, 0.70);
        mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + 0.15) * SR), vL, vR, 0.84);
        for (let k = 0; k < 8; k++) {
          const u = k / 7;
          const tHit = sl.t0 + Math.pow(u, 0.84) * (12.5 * stepSecBase);
          const m = sweetTones[Math.min(sweetTones.length - 1, Math.floor(u * sweetTones.length))];
          pitchedEvents.push({ bar: sIdx, step: Math.min(15, Math.floor(u * 13)), m, layer: 'crisp_inhale' });
          const [mL, mR] = renderCrispMarimbaNote(m, 0.56 + 0.40 * u, { pan: Math.sin(k) * 0.48, decaySec: 0.28, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), mL, mR, 0.56);
        }
        continue;
      }
      // Active 4/4: Crisp Glassy Rhodes+Piano Chord Stabs + Sparse Ethereal Vocal Breaths + Sparkling Liquid Droplets!
      const stabSteps = (sIdx % 2 === 1) ? [0, 10] : [6];
      for (const st of stabSteps) {
        if (sl.role === 'act1' && sIdx === 8 && st >= 12) continue;
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.12 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.02) continue;
        const vel = (st === 0 ? 0.86 : 0.70) * (isBuild ? 0.65 : (isClimax ? 1.0 : 0.90));
        ch.voicing.forEach((vm, vi) => {
          pitchedEvents.push({ bar: sIdx, step: st, m: vm, layer: 'glassy_chord' });
          const [rL, rR] = renderCrispRhodesNote(vm, st === 0 ? 0.46 : 0.22, vel, { pan: (vi / 3 - 0.5) * 0.68, sustainSec: 1.25, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round((tHit + vi * 0.010) * SR), rL, rR, 0.36);
          if (st === 0) {
            const [pL, pR] = renderStudioGrandPiano(vm, 0.55, vel * 0.72, { brightness: 1.15, sustainSec: 1.2, rng });
            mixAddStereo(delayBusL, delayBusR, Math.round((tHit + vi * 0.014) * SR), pL, pR, 0.30);
          }
        });
      }
      // Brief haunting Vocal-Breath Slices kissing Flash bars & offbeat air pockets (Burial / Villager magic!)
      if (!isBuild && (sIdx === 3 || sIdx === 5 || sIdx === 7 || sIdx === 11 || sIdx === 13 || sIdx === 15 || sIdx === 17)) {
        const mVoc = sweetTones[sweetTones.length - 1];
        pitchedEvents.push({ bar: sIdx, step: 0, m: mVoc, layer: 'vocal_breath' });
        const [vL, vR] = renderVocalBreathSlice(mVoc, 0.62, isClimax ? 0.84 : 0.72, {
          vowel: sIdx % 4 === 3 ? 'ah' : 'eh', pan: sIdx % 2 === 0 ? 0.28 : -0.28, rng,
        });
        const vIdx = Math.round((sl.t0 + 2 * stepSecBase) * SR);
        mixAddStereo(ensL, ensR, vIdx, vL, vR, 0.62);
        mixAddStereo(revSendL, revSendR, vIdx, vL, vR, 0.84);
      }
      // Sparkling crisp liquid FM droplets popping in open pockets!
      for (const st of [5, 9, 13, 15]) {
        if (sl.role === 'act1' && sIdx === 8 && st >= 12) continue;
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.12 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.02) continue;
        const m = sweetTones[(st + sIdx * 2) % sweetTones.length];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'crisp_drop' });
        const [dL, dR] = synthCrispDroplet(m + 12, isClimax ? 0.78 : 0.62, { bendSemis: st % 3 === 0 ? -5 : 7, pan: Math.sin(st * 1.4 + sIdx) * 0.72, rng });
        mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), dL, dR, 0.68);
      }
    }

    // --- F4: AIRY 5-VS-7 HARP-MARIMBA-PIANO PRISM (Exact Golden Midpoint between D4 & E5!) ---
    if (spec.mode === 'airy_d4_sweetspot') {
      if (sl.role === 'void') continue;
      if (isSusp) {
        // Pure crystal-clear D1-style lone Studio Grand Piano chords + Tenor Cello sigh!
        [0, 5, 10, 13].forEach((st, k) => {
          const m = sweetTones[clamp(sweetTones.length - 1 - (k % 3), 0, sweetTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'prism_piano' });
          const [pL, pR] = renderStudioGrandPiano(m, 1.15, 0.68, { brightness: 1.06, sustainSec: 2.3, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + st * sl.stepSec) * SR), pL, pR, 0.54);
          mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + st * sl.stepSec) * SR), pL, pR, 0.68);
        });
        continue;
      }
      if (isInhale) {
        // Calm accelerating open Studio Grand Piano sweep into Beat-4 Warden shatter!
        [0, 3, 6, 8, 10, 12, 14].forEach((st, k) => {
          const m = sweetTones[Math.min(sweetTones.length - 1, Math.floor((k / 7) * sweetTones.length))];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'prism_piano' });
          const [pL, pR] = renderStudioGrandPiano(m, 0.48, 0.66 + 0.30 * (k / 6), { brightness: 1.14, sustainSec: 1.6, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round((sl.t0 + st * stepSecBase) * SR), pL, pR, 0.56);
        });
        continue;
      }
      // Golden C4..E5 5-against-7 Crisp Harp + Articulated Acoustic Marimba Web (crystal clear, NO high continuous violin!)
      const webTones = chordTonesInRange(ch, 60, 76, true); // C4..E5 — the exact sparkling sweet spot!
      const cycle5 = [0, 3, 1, 4, 2];
      let gSt = sIdx * 7;
      for (let st = 0; st < sl.steps; st++) {
        if (sl.role === 'act1' && sIdx === 4 && st >= 25) break;
        if (st === 13 || st === 26) { gSt++; continue; }
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.11 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        const m = webTones[(cycle5[gSt % 5] + (Math.floor(gSt / 5) % 2)) % webTones.length];
        gSt++;
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'prism_web' });
        const acc = (st === 0) || (gSt % 5 === 1);
        const swell = 0.76 + 0.24 * Math.sin((st / sl.steps) * Math.PI);
        const v = (acc ? (isClimax ? 0.90 : 0.80) : (isClimax ? 0.60 : 0.50)) * swell * (isBuild ? (0.42 + 0.58 * (st / sl.steps)) : 1.0);
        const pan = Math.sin(gSt * 0.82) * 0.60;
        const [mL, mR] = renderCrispMarimbaNote(m, v, { pan, decaySec: acc ? 0.36 : 0.22, rng });
        mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), mL, mR, 0.50);
        const [hL, hR] = renderCrispHarpNote(m, v * (acc ? 0.86 : 0.48), { pan: -pan * 0.84, brightness: 1.12, decaySec: acc ? 1.15 : 0.65, rng });
        mixAddStereo(delayBusL, delayBusR, Math.round(tHit * SR), hL, hR, 0.46);
      }
      // Crisp Studio Grand Piano rhythmic chord punches on Beat 1 & Beat 5 (D3 pre-13s tension!)
      [0, 16].forEach(st => {
        if (st >= sl.steps || (sl.role === 'act1' && sIdx === 4 && st >= 24)) return;
        const tHit = sl.t0 + st * stepSecBase;
        ch.voicing.forEach((vm, vi) => {
          const [pL, pR] = renderStudioGrandPiano(vm, 0.80, isClimax ? 0.80 : 0.72, { brightness: 1.14, sustainSec: 1.5, rng });
          mixAddStereo(delayBusL, delayBusR, Math.round((tHit + vi * 0.014) * SR), pL, pR, 0.36);
        });
      });
      // Brief crystalline octave-harmonic glint ONLY on Act III Flash downbeats!
      if (isClimax && pinTones.length) {
        const mPin = pinTones[pinTones.length - 1];
        pitchedEvents.push({ bar: sIdx, step: 0, m: mPin, layer: 'flash_glint' });
        const [hL, hR] = renderCrispHarpNote(mPin, 0.66, { pan: sIdx % 2 === 0 ? -0.45 : 0.45, decaySec: 1.1, harmonicPinprick: true, rng });
        mixAddStereo(ensL, ensR, Math.round(sl.t0 * SR), hL, hR, 0.50);
        mixAddStereo(revSendL, revSendR, Math.round(sl.t0 * SR), hL, hR, 0.68);
      }
    }
  }

  // Airy High-Passed Dotted-16th Ping-Pong Delay -> Ensemble Bus
  const [delWetL, delWetR] = applyAirPingPong(delayBusL, delayBusR, Math.round(3 * stepSecBase * SR), 0.36, 0.36, 5000);
  mixAddStereo(ensL, ensR, 0, delWetL, delWetR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, delWetL, delWetR, 0.44);

  // 5. Golden-Register Tenor Cello (ONLY in its exclusive pockets!)
  if (spec.tenorCello) {
    for (const note of spec.tenorCello) {
      const sl = slots[note.bar];
      const gridStep = sl.role === 'bastion_float' ? sl.stepSec : stepSecBase;
      const startSec = sl.t0 + note.step * gridStep;
      if (sl.role !== 'outro' && startSec >= sl.t0 + sl.dur - 0.015) continue;
      const durSec = Math.max(0.32, note.dur * gridStep);
      const isSusp = sl.role === 'bastion_float';
      const isOutro = sl.role === 'outro';
      const [cL, cR] = renderTenorCelloNote(note.m, durSec, note.vel, {
        glideFrom: note.glideFrom, scoopSemis: note.scoop ?? 0,
        pan: 0.0, pressure: isSusp ? 0.52 : 0.60,
        attackSec: isSusp ? 0.16 : 0.11, releaseSec: isOutro ? 2.8 : 0.52, rng,
      });
      const idx = Math.round(startSec * SR);
      mixAddStereo(ensL, ensR, idx, cL, cR, isSusp ? 0.84 : 0.72);
      mixAddStereo(revSendL, revSendR, idx, cL, cR, isSusp ? 0.76 : 0.56);
    }
  }

  // 6. Crisp Sweet-Spot Ritual-Node Accents (`28.367..29.417` -> E4, A4, B4, D5 crisp Grand Piano + Acoustic Marimba!)
  {
    const nodeSlotIdx = slots.length - 2;
    const nodePitches = [64, 69, 71, 74]; // Golden E4, A4, B4, D5 — sparkling harmonics, zero shrill whistle!
    T_RITUAL_NODES.forEach((tNode, idx) => {
      const m = nodePitches[idx];
      pitchedEvents.push({ bar: nodeSlotIdx, step: idx * 3, m, layer: 'ritual_crisp' });
      const [mL, mR] = renderCrispMarimbaNote(m, 0.90, { pan: (idx % 2 === 0 ? -0.38 : 0.38), decaySec: 0.38, rng });
      const [pL, pR] = renderStudioGrandPiano(m, 0.52, 0.86, { brightness: 1.18, sustainSec: 1.1, rng });
      const nIdx = Math.round(tNode * SR);
      mixAddStereo(ensL, ensR, nIdx, mL, mR, 0.56);
      mixAddStereo(ensL, ensR, nIdx, pL, pR, 0.52);
      mixAddStereo(revSendL, revSendR, nIdx, pL, pR, 0.52);
    });
  }

  // SURGICAL HD CLARITY EQ ON ENSEMBLE STEM (-3.8 dB @ 310 Hz mud carve + clean 220 Hz HPF + +2.4 dB air shelf!)
  applyClarityEQ(ensL, ensR, { hpHz: 210, mudCutDb: -3.8, airBoostDb: 2.4 });

  // 7. RAZOR-CRISP HD BROKEN-BEAT / JAZZ-TECH PERCUSSION
  for (let sIdx = 1; sIdx < slots.length - 1; sIdx++) {
    const sl = slots[sIdx], ch = slotChord(sIdx);
    const drums = tunedDrumMidis(ch);
    const exactT = st => sl.t0 + st * stepSecBase;
    const swungT = st => exactT(st) + ((st % 2 === 1) ? stepSecBase * (spec.mode === 'crisp_vocal_breaths' ? 0.14 : 0.08) : 0);

    if (sl.role === 'bastion_float' || sl.role === 'intro_pre') continue;

    if (sl.role === 'intro_build') {
      const nSt = sl.steps;
      for (let st = Math.floor(nSt * 0.35); st < nSt - 1; st++) {
        const u = (st - nSt * 0.35) / (nSt * 0.65);
        mixAdd(drumDryL, drumDryR, Math.round(swungT(st) * SR), synthSparkleHat(0.28 + 0.56 * u, { open: st % 4 === 2, rng }), null, 0.72, (st % 2 === 0 ? -0.24 : 0.24));
        if (st >= nSt - 6 && st % 2 === 0) {
          mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthHandDrum(st >= nSt - 2 ? drums.hi : drums.mid, 0.52 + 0.36 * u, { slap: st >= nSt - 2, rng }), null, 0.74, (st % 4 === 0 ? -0.28 : 0.28));
        }
      }
      for (const [stOff, v, p] of [[2, 0.72, 1], [1, 0.88, 3]]) {
        mixAdd(drumDryL, drumDryR, Math.round(exactT(nSt - stOff) * SR), synthCrispRim(v, { pitchSemis: p, rng }), null, 0.82, 0.12);
      }
      continue;
    }

    if (sl.role === 'bastion_inhale') {
      const tW = exactT(12);
      kickTimes.push(tW); snareTimes.push(tW);
      mixAdd(drumDryL, drumDryR, Math.round(tW * SR), synthCrispKick(0.96, { pitchSemis: -1, punch: 1.18 }), null, 0.96, 0);
      const [sL, sR] = synthCrispSnare(0.94, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tW * SR), sL, sR, 0.90);
      mixAddStereo(revSendL, revSendR, Math.round(tW * SR), sL, sR, 0.34);
      mixAdd(drumDryL, drumDryR, Math.round(exactT(13.75) * SR), synthCrispRim(0.84, { pitchSemis: 1.5, rng }), null, 0.86, -0.22);
      mixAdd(drumDryL, drumDryR, Math.round(exactT(14.5) * SR), synthHandDrum(drums.hi, 0.86, { slap: true, rng }), null, 0.86, 0.24);
      const [s2L, s2R] = synthCrispSnare(0.96, { tight: true, pitchSemis: 3.5, rng });
      mixAdd(drumDryL, drumDryR, Math.round(exactT(15.25) * SR), s2L, s2R, 0.90, 0);
      continue;
    }

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isEndAct1 = sl.role === 'act1' && sIdx === (is74 ? 4 : 8);
    const isNodesBar = sl.role === 'act3_nodes';
    const muteFrom = isEndAct1 ? (is74 ? 24.5 : 12.5) : (isNodesBar ? (is74 ? 9.5 : 10.0) : sl.steps + 1);

    let kPat = [], rimPat = [], snPat = [], hdPat = [];
    if (is74) {
      kPat = isNodesBar
        ? [[0, 1.04, 0], [3, 0.84, 0], [6, 0.92, 0]]
        : (sIdx % 2 === 0
            ? [[0, 1.04, 0], [3, 0.78, 0], [10, 0.96, 0], [16, 1.02, 0], [22, 0.92, -1]]
            : [[0, 1.04, 0], [6, 0.82, 0], [11, 0.94, 0], [16, 1.00, 0], [19, 0.80, 0], [25, 0.88, 1]]);
      snPat = isNodesBar ? [[4, 1.00, 0], [8, 0.96, 1.5]] : [[4, 0.94, 0.5], [12, 0.92, 1.0], [20, 0.98, 0.0]];
      rimPat = isNodesBar ? [[2, 0.76, 1], [7, 0.82, 2]] : [[7, 0.84, 1.5], [14, 0.88, -0.5], [18, 0.78, 2.5], [24, 0.90, 1.0], [26, 0.76, 3.0]];
      hdPat = [[2, 'lo', 0.66, -0.35], [9, 'mid', 0.72, 0.32], [15, 'hi', 0.76, -0.28], [23, 'mid', 0.74, 0.36]];
    } else {
      const v = (sl.actIdx ?? 0) % 4;
      kPat = isNodesBar
        ? [[0, 1.04, 0], [3, 0.88, 0], [6, 0.92, 0]]
        : (v === 0 ? [[0, 1.04, 0], [3, 0.82, 0], [6, 0.86, 0], [10, 0.98, 0]]
         : v === 1 ? [[0, 1.04, 0], [6, 0.88, 0], [9, 0.78, -1], [11, 0.96, 0]]
         : v === 2 ? [[0, 1.04, 0], [3, 0.82, 0], [10, 0.96, 0], [14, 0.84, 1]]
         :           [[0, 1.04, 0], [5, 0.78, 0], [8, 0.94, 0], [13, 0.86, 0]]);
      snPat = isNodesBar ? [[4, 1.02, 0], [8, 0.96, 1.5]] : (v % 2 === 0 ? [[4, 0.96, 0.5], [12, 0.94, 1.0]] : [[4, 0.96, 0.5], [11, 0.88, 2.0], [14, 0.92, 0.0]]);
      rimPat = isNodesBar ? [[2, 0.78, 1], [7, 0.84, 2]] : [[2, 0.78, 2.0], [7, 0.88, 1.0], [9, 0.80, 3.0], [15, 0.84, 2.5]];
      hdPat = [[5, 'mid', 0.70, -0.36], [10, 'lo', 0.68, 0.30], [13, 'hi', 0.78, 0.38]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthCrispKick(v * (isClimax ? 1.06 : 0.96), { pitchSemis: p, punch: isClimax ? 1.22 : 1.12 }), null, 0.98, 0);
    }
    for (const [st, v, p] of snPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      snareTimes.push(tS);
      const [sL, sR] = synthCrispSnare(v * (isClimax ? 1.04 : 0.94), { pitchSemis: p, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tS * SR), sL, sR, 0.90);
      mixAddStereo(revSendL, revSendR, Math.round(tS * SR), sL, sR, 0.14);
    }
    for (const [st, v, p] of rimPat) {
      if (st >= muteFrom) continue;
      const tR = swungT(st);
      if (tR >= sl.t0 + sl.dur) continue;
      mixAdd(drumDryL, drumDryR, Math.round(tR * SR), synthCrispRim(v * (isClimax ? 1.06 : 0.92), { pitchSemis: p, rng }), null, 0.82, (st % 2 === 0 ? -0.26 : 0.26));
    }
    for (const [st, which, v, pan] of hdPat) {
      if (st >= muteFrom) continue;
      const tH = swungT(st);
      if (tH >= sl.t0 + sl.dur) continue;
      const m = which === 'lo' ? drums.lo : (which === 'hi' ? drums.hi : drums.mid);
      mixAdd(drumDryL, drumDryR, Math.round(tH * SR), synthHandDrum(m, v * (isClimax ? 1.05 : 0.92), { slap: which === 'hi', rng }), null, 0.72, pan);
    }
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tHit = swungT(st);
      if (tHit >= sl.t0 + sl.dur) break;
      const isOff8 = st % 4 === 2, isOn8 = st % 4 === 0;
      const hv = isOff8 ? (isClimax ? 0.84 : 0.70) : (st % 2 === 1 ? 0.44 : 0.30);
      mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthSparkleHat(hv, { open: isOff8 && (st % 8 === 6), rng }), null, 0.70, isOff8 ? 0.22 : -0.20);
      if ((isClimax || sIdx >= (is74 ? 3 : 5)) && (isOff8 || isOn8)) {
        mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthCrispRide((isOff8 ? 0.74 : 0.44) * (isClimax ? 1.08 : 0.86), { bell: isClimax && st === 0, rng }), null, 0.58, -0.28);
      }
    }

    if (isEndAct1) {
      const tEndSn = exactT(is74 ? 24 : 12);
      snareTimes.push(tEndSn);
      const [sL, sR] = synthCrispSnare(0.90, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEndSn * SR), sL, sR, 0.88);
      mixAddStereo(revSendL, revSendR, Math.round(tEndSn * SR), sL, sR, 0.40);
    }
    if (isNodesBar) {
      const startSt = is74 ? 9.5 : 10.0, endSt = is74 ? 13.8 : 15.75;
      for (let k = 0; k < 12; k++) {
        const u = k / 11;
        const tHit = exactT(lerp(startSt, endSt, Math.pow(u, 0.88)));
        if (tHit >= T_VICTORY - 0.01) break;
        const vel = lerp(0.76, 1.08, u);
        const [sL, sR] = synthCrispSnare(vel, { tight: true, pitchSemis: u * 6.0, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.88, (k % 2 === 0 ? -1 : 1) * (0.14 + 0.22 * u));
        if (k % 2 === 0) mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthCrispRim(vel * 0.86, { pitchSemis: u * 5.0, rng }), null, 0.66, (k % 4 === 0 ? 0.28 : -0.28));
      }
    }
  }

  const [dRoomL, dRoomR] = renderAiryHallReverb(drumDryL, drumDryR, { decay: 0.26, dampHz: 4200, hpHz: 420, preDelayMs: 3 });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = drumDryL[i] * 0.92 + Math.tanh(drumDryL[i] * 1.88) * 0.22 + dRoomL[i] * 0.13;
    drumR[i] = drumDryR[i] * 0.92 + Math.tanh(drumDryR[i] * 1.88) * 0.22 + dRoomR[i] * 0.13;
  }

  // 8. Ultra-Clean Focused Rubber Sub-Bass (<= 135 Hz, zero mud bleed!)
  const subState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.36, gain: spec.subWeight, drive: 0.15 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.25 ? Math.exp(-dt * 2.4) * 0.56 : 0, gain: spec.subWeight, drive: 0.10 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.68, gain: spec.subWeight, drive: 0.18 + 0.22 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 6.5) * 0.72, gain: spec.subWeight, drive: 0.34 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 14.0) * 0.62, gain: spec.subWeight, drive: 0.10 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    let targetMidi = ch.bassMidi, glideSec = 0.028;
    if (spec.mode === 'crisp_vocal_breaths' && stepF >= 13.0 && stepF < 14.8 && (sIdx % 2 === 0)) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.042;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.046;
    }
    return { targetMidi, glideSec, gate: isClimax ? 1.06 : 0.94, gain: spec.subWeight, drive: isClimax ? 0.52 : 0.28 };
  };
  const [subL, subR] = renderCleanSubTrack(N, timeChord, subState);

  // 9. Airy High-Passed Concert Hall Reverb (340 Hz HPF + 5.4 kHz bright damping = ZERO mud!)
  const [revL, revR] = renderAiryHallReverb(revSendL, revSendR, { decay: 0.86, dampHz: 5400, hpHz: 340, preDelayMs: 24 });

  // 10. Agile Kick Sidechain Ducking
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.105 * SR), relS = Math.round(0.082 * SR), atk = Math.round(0.003 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.038 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.34 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.64 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.028 * SR))));
    }
  }

  // 11. Master Mix Bus (HD 3D Separation + Clean Sanctus Outro Fade)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  const dcL = new SVF(24, 0.707), dcR = new SVF(24, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.28
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.15
      : (t >= T_VICTORY) ? 1.26
      : 1.04;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.96, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.84
      : t < T_DROP2 ? lerp(0.86, 1.04, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.12
      : 0.94;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (ensL[i] + revL[i] * 0.48 + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (ensR[i] + revR[i] * 0.48 + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    sL = (mid + side) * macroGain * outroGain;
    sR = (mid - side) * macroGain * outroGain;

    dcL.tick(sL); dcR.tick(sR);
    mixL[i] = dcL.hp; mixR[i] = dcR.hp;
  }

  // 12. Mastering Calibration (-9.4 dBFS pre-clip against Act III Climax)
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

  // 13. Automated Music-Theory Audit Gate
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
  const ids = vArg === 'all' ? ['f1', 'f2', 'f3', 'f4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderClarityVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
