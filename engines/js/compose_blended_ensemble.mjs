#!/usr/bin/env node
// Blended Mid-Register Ensemble & Warm-Piano Kinetic Trailer Composer (Candidates E1..E5)
// Explores Djrum's warm, integrated, NO-HIGH-LEAD aesthetic:
//   - Melody lives INSIDE warm mid-register felt piano chords (C3-A4) or is quietly passed around
//     soft blended instruments (Klangfarbenmelodie: felt piano, dark rosewood marimba, baritone cello,
//     low-passed Rhodes, warm distant harp) — or dissolves completely into hypnotic sub + dub-chord groove!
//   - Leaves the upper treble completely clean & open for SUPERDEMON's game SFX and Sanctus Victory Chime.
//   - Frame-locked to TRAILER_KINETIC_TIMINGS.md (36.57s, zero-warp Beatless Bastion, 8 Invert Flashes, Am9 Outro).
//
// Usage:
//   node tools/music/compose_blended_ensemble.mjs --variant all
//   node tools/music/compose_blended_ensemble.mjs --variant e1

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

// ---------------------------------------------------------------- WARM MID-REGISTER BLENDED INSTRUMENTS (NO HARSH TREBLE!)

// 1. Intimate Close-Mic'd Warm Felt Upright Piano (woody felt hammer, lush 230Hz chest warmth, gentle LP <= 2.9kHz!)
function renderWarmFeltPiano(midi, durSec, vel = 0.80, { warmth = 1.0, sustainSec = 1.85, pan = null, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const B = 0.00020 * Math.pow(2, (midi - 58) / 24);
  const partials = [
    { k: 1, amp: 1.00, decayMul: 1.00 },
    { k: 2, amp: 0.44, decayMul: 0.68 },
    { k: 3, amp: 0.21, decayMul: 0.45 },
    { k: 4, amp: 0.095, decayMul: 0.28 },
    { k: 5, amp: 0.042, decayMul: 0.18 },
  ];
  const baseTau = clamp(2.65 * Math.pow(58 / Math.max(36, midi), 0.70), 0.85, 3.6);
  const velBright = clamp((0.36 + 0.56 * vel) / Math.max(0.65, warmth), 0.28, 1.15);
  const det2 = Math.pow(2, 1.35 / 1200), det3 = Math.pow(2, -1.15 / 1200);
  const ph1 = partials.map(() => rng() * TAU);
  const ph2 = partials.map(() => rng() * TAU);
  const ph3 = partials.map(() => rng() * TAU);
  const wowPh = rng() * TAU;
  // Soft wool-felt hammer thud (intimate mechanical wood feel like Nils Frahm / Djrum!)
  const feltThud = new SVF(clamp(190 + (midi - 48) * 9, 140, 480), 1.4);
  const woodBody1 = new SVF(225, 1.7), woodBody2 = new SVF(510, 1.5);
  const toneLP = new SVF(clamp((850 + 1850 * velBright) * Math.pow(62 / Math.max(42, midi), 0.35), 750, 2950), 0.62);
  const pPos = pan !== null ? pan : clamp((midi - 60) / 26, -0.45, 0.45);
  const [pL, pR] = panGains(pPos);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.24, sustainSec * 0.46);
  const atkN = Math.round(0.0065 * SR); // Soft felt attack!

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    const wow = 1 + 0.0014 * Math.sin(TAU * 0.38 * t + wowPh);
    let s1 = 0, s2 = 0, s3 = 0;
    for (let j = 0; j < partials.length; j++) {
      const p = partials[j];
      const fHz = f0 * p.k * Math.sqrt(1 + B * p.k * p.k) * wow;
      if (fHz > SR * 0.42) continue;
      const inc = (TAU * fHz) / SR;
      const pw = j === 0 ? 1.0 : Math.pow(velBright, 0.54 * j);
      const env = Math.exp(-t / (baseTau * p.decayMul));
      s1 += Math.sin(ph1[j]) * p.amp * pw * env;
      s2 += Math.sin(ph2[j]) * p.amp * pw * env;
      s3 += Math.sin(ph3[j]) * p.amp * pw * env;
      ph1[j] += inc; ph2[j] += inc * det2; ph3[j] += inc * det3;
    }
    let hammer = 0;
    if (t < 0.032) {
      const hEnv = Math.exp(-t / 0.0072) * (1 - Math.exp(-t / 0.0012));
      hammer = feltThud.tick((rng() * 2 - 1) * 0.58 + Math.sin(TAU * 135 * t) * 0.42) * hEnv * (0.42 + 0.38 * vel);
    }
    const core = (s1 * 0.44 + s2 * 0.28 + s3 * 0.28) * 0.48 + hammer;
    woodBody1.tick(core); woodBody2.tick(core);
    const body = Math.tanh((core + woodBody1.bp * 0.24 + woodBody2.bp * 0.16) * 1.15);
    const y = toneLP.tick(body) * atk * rel * vel;
    const spread = (s2 - s3) * 0.10 * atk * rel * vel;
    outL[i] = y * pL + spread;
    outR[i] = y * pR - spread;
  }
  return [outL, outR];
}

// 2. Deep Dark-Velvet Baritone Cello (strictly low/mid chest register A2-E4, zero shrill treble!)
function renderBaritoneCello(midi, durSec, vel = 0.84, {
  glideFrom = null, scoopSemis = 0, pan = -0.10, pressure = 0.52,
  attackSec = 0.18, releaseSec = 0.70, rng,
} = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fTarget = mtof(midi);
  const fStart = glideFrom !== null ? mtof(glideFrom) : mtof(midi + scoopSemis);
  const glideTau = glideFrom !== null ? 0.105 : (scoopSemis !== 0 ? 0.085 : 0.001);
  const detunes = [-7.5, -2.8, 0.0, 3.0, 7.8];
  const ph = detunes.map(() => rng());
  const vibPhase = rng() * TAU;
  // Deep woody baritone cello resonance (175 Hz / 410 Hz / 920 Hz), rolled off gently below 1500 Hz!
  const f1 = new SVF(175, 2.3), f2 = new SVF(410, 2.2), f3 = new SVF(920, 1.9);
  const rosinBP = new SVF(1350, 1.6);
  const topLP = new SVF(1150 + 620 * pressure, 0.65);
  const bodyHP = new SVF(65, 0.707);
  const [pL, pR] = panGains(pan);
  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));
  const panW = [0.76, 0.62, 0.50, 0.38, 0.24];

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    const phrase = 0.72 + 0.36 * Math.sin(Math.min(1, t / Math.max(0.24, durSec)) * Math.PI);
    const vibOn = clamp((t - 0.18) / 0.28, 0, 1);
    const fNow = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau))
      * Math.pow(2, (Math.sin(TAU * 4.6 * t + vibPhase) * 11.0 * vibOn * vibOn) / 1200);
    let sumL = 0, sumR = 0;
    const sawAmt = 0.42 + 0.20 * pressure;
    for (let v = 0; v < 5; v++) {
      const dt = (fNow * Math.pow(2, detunes[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const voice = (saw * sawAmt + Math.sin(TAU * ph[v]) * (1 - sawAmt)) * 0.22;
      sumL += voice * panW[v]; sumR += voice * (1 - panW[v]);
    }
    const mono = (sumL + sumR) * 0.5, diff = (sumL - sumR) * 0.62;
    const rosin = rosinBP.tick(rng() * 2 - 1) * (0.028 * pressure + (glideFrom === null && t < 0.12 ? Math.sin(clamp(t / 0.12, 0, 1) * Math.PI) * 0.09 : 0));
    f1.tick(mono); f2.tick(mono); f3.tick(mono);
    let body = Math.tanh((mono * 0.34 + f1.bp * 0.64 + f2.bp * 0.44 + f3.bp * 0.20 + rosin) * 1.15);
    bodyHP.tick(body);
    const sig = topLP.tick(bodyHP.hp) * env * phrase * vel * 0.66;
    outL[i] = sig * pL + diff * env * vel * 0.16;
    outR[i] = sig * pR - diff * env * vel * 0.16;
  }
  return [outL, outR];
}

// 3. Dark Rosewood Marimba (hollow warm wooden body, soft yarn-mallet transient, ZERO bright glass ping!)
function renderDarkRosewoodMarimba(midi, vel = 0.80, { pan = 0, decaySec = 0.44, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.5 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = 0, p2 = 0;
  const yarnBP = new SVF(clamp(f0 * 2.6, 550, 2100), 1.6);
  const lp = new SVF(clamp(2350, 1200, 2900), 0.68);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0038); // Soft yarn mallet!
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.42, f0 * 3.98)) / SR;
    const bar = Math.sin(p1) * Math.exp(-t / decaySec) + 0.16 * Math.sin(p2) * Math.exp(-t / (decaySec * 0.18));
    const yarn = t < 0.014 ? yarnBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0032) * 0.28 : 0;
    const y = lp.tick(Math.tanh((bar * 0.72 + yarn) * 1.15)) * atk * vel;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 4. Submerged Warm Rhodes / Dub Chord Swell (silky tremolo bell-less tine, low-passed warm into the mix!)
function renderWarmDubRhodes(midi, durSec, vel = 0.78, { cutoffHz = 1650, sustainSec = 1.65, pan = 0, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let p1 = rng() * TAU, p2 = rng() * TAU, p3 = rng() * TAU;
  const tremPh = rng() * TAU;
  const lp = new SVF(cutoffHz, 0.75);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.28, sustainSec * 0.48), atkN = Math.round(0.012 * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    p1 += (TAU * f0) / SR; p2 += (TAU * f0 * 2) / SR; p3 += (TAU * f0 * 3) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 2.2) + 0.18 * Math.sin(p2) * Math.exp(-t / 0.55) + 0.05 * Math.sin(p3) * Math.exp(-t / 0.20);
    const warm = Math.tanh(lp.tick(body) * 1.32) * atk * rel * vel * 0.58;
    const [gL, gR] = panGains(clamp(pan + 0.28 * Math.sin(TAU * 4.2 * t + tremPh), -0.9, 0.9));
    outL[i] = warm * gL; outR[i] = warm * gR;
  }
  return [outL, outR];
}

// 5. Soft Distant Warm Harp (mid-register nylon warmth, LP 2.4kHz — blends into room, NEVER pierces!)
function renderSubmergedHarp(midi, vel = 0.72, { pan = 0, decaySec = 1.35, cutoffHz = 2500, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.4 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const harmonics = [
    { k: 1, amp: 1.00, tau: decaySec * 1.00 },
    { k: 2, amp: 0.36, tau: decaySec * 0.58 },
    { k: 3, amp: 0.13, tau: decaySec * 0.32 },
  ];
  const ph1 = harmonics.map(() => rng() * TAU), ph2 = harmonics.map(() => rng() * TAU);
  const det = Math.pow(2, 2.0 / 1200);
  const lp = new SVF(cutoffHz, 0.68);
  const atkN = Math.round(0.004 * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    let s1 = 0, s2 = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const hm = harmonics[h];
      const e = hm.amp * Math.exp(-t / hm.tau);
      s1 += Math.sin(ph1[h]) * e; s2 += Math.sin(ph2[h]) * e;
      const inc = (TAU * f0 * hm.k) / SR;
      ph1[h] += inc; ph2[h] += inc * det;
    }
    const y = lp.tick((s1 + s2) * 0.25) * atk * vel;
    const sp = (s1 - s2) * 0.06 * atk * vel;
    outL[i] = y * pL + sp; outR[i] = y * pR - sp;
  }
  return [outL, outR];
}

function emitWarmHarpWash(dstL, dstR, revL, revR, chord, startSec, durSec, {
  lo = 48, hi = 72, dir = 1, vel = 0.66, gain = 0.48, cutoffHz = 2300, rng,
} = {}) {
  const tones = chordTonesInRange(chord, lo, hi, true);
  if (tones.length < 3) return;
  const seq = dir >= 0 ? tones : [...tones].reverse();
  const n = seq.length;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const tNote = startSec + Math.pow(u, 0.94) * durSec;
    const pan = (u * 2 - 1) * 0.64 * (dir >= 0 ? 1 : -1);
    const [hL, hR] = renderSubmergedHarp(seq[i], vel * (0.72 + 0.28 * Math.sin(u * Math.PI)), {
      pan, decaySec: 1.55, cutoffHz, rng,
    });
    const idx = Math.round(tNote * SR);
    mixAddStereo(dstL, dstR, idx, hL, hR, gain * 0.72);
    mixAddStereo(revL, revR, idx, hL, hR, gain * 1.10); // Bathed deeply in dark hall!
  }
}

// 6. Soft Warm Organic Water-Drop / Muted Liquid Blip (mid-register below 2.6kHz, subtle & tactile!)
function synthWarmDroplet(midi, vel = 0.62, { bendSemis = 5, durSec = 0.088, pan = 0, rng } = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const fEnd = mtof(midi), fStart = mtof(midi - bendSemis);
  let phC = 0, phM = 0;
  const lp = new SVF(clamp(fEnd * 2.2, 600, 2600), 2.2);
  for (let i = 0; i < N; i++) {
    const t = i / SR, u = i / N;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / (durSec * 0.34)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    const f = clamp(fEnd + (fStart - fEnd) * Math.exp(-t / (durSec * 0.20)), 140, 2400);
    phM += (TAU * f * 2.0) / SR;
    phC += (TAU * f) / SR;
    const sig = Math.sin(phC + 1.1 * Math.exp(-t / 0.015) * Math.sin(phM));
    const y = Math.tanh(lp.tick(sig) * 1.2) * env * vel * 0.54;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 7. Dark Warm Analog Organ / Tape Haze Pad (LP <= 1.2kHz)
function renderDarkTapePad(N, timeChordFn, padStateFn, { rng } = {}) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const dets = [-9, -3, 0, 3.2, 9.5];
  const ph = Array.from({ length: 4 }, () => dets.map(() => rng()));
  const curFreq = new Float64Array(4);
  const initCh = timeChordFn(0);
  for (let v = 0; v < 4; v++) curFreq[v] = mtof(initCh.voicing[v % initCh.voicing.length]);
  const lpL = new SVF(750, 0.70), lpR = new SVF(780, 0.70), hpL = new SVF(160, 0.707), hpR = new SVF(160, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const st = padStateFn(t);
    if (st.gain <= 0.0004) continue;
    const ch = timeChordFn(t);
    if ((i & 31) === 0) { lpL.set(st.cutoff, 0.72); lpR.set(st.cutoff * 1.04, 0.72); }
    let sL = 0, sR = 0;
    for (let v = 0; v < 4; v++) {
      const targetF = mtof(ch.voicing[v % ch.voicing.length]);
      curFreq[v] += (targetF - curFreq[v]) * 0.00042;
      const f = curFreq[v];
      let vL = 0, vR = 0;
      for (let d = 0; d < 5; d++) {
        const dt = (f * Math.pow(2, dets[d] / 1200)) / SR;
        ph[v][d] = (ph[v][d] + dt) % 1;
        const tri = 1 - 4 * Math.abs(ph[v][d] - 0.5);
        const sine = Math.sin(TAU * ph[v][d]);
        const w = sine * 0.55 + tri * 0.45;
        const pw = d / 4;
        vL += w * (1 - pw) * 0.24; vR += w * pw * 0.24;
      }
      sL += vL; sR += vR;
    }
    hpL.tick(lpL.tick(Math.tanh(sL * 0.90)));
    hpR.tick(lpR.tick(Math.tanh(sR * 0.90)));
    outL[i] = hpL.hp * st.gain; outR[i] = hpR.hp * st.gain;
  }
  return [outL, outR];
}

// 8. Colossal Warm Rubber Sub-Bass
function renderRubberSubTrack(N, timeChordFn, subStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(155, 0.72);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = subStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    const raw = Math.sin(TAU * ph) + (0.18 + 0.14 * st.drive) * Math.sin(TAU * 2 * ph) + 0.04 * st.drive * Math.sin(TAU * 3 * ph);
    if ((i & 31) === 0) lp.set(125 + 125 * st.drive, 0.72);
    const y = lp.tick(Math.tanh(raw * (1.20 + 0.85 * st.drive))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- TACTILE BROKEN-BEAT / JAZZ-TECH KIT
function synthBrokenKick(vel = 1.0, { pitchSemis = 0, punch = 1.12, deep = true } = {}) {
  const N = Math.round(0.24 * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = ((deep ? 46 : 53) + 140 * punch * Math.exp(-t / 0.010) + 25 * Math.exp(-t / 0.045)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / (deep ? 0.090 : 0.064)) * (1 - Math.exp(-t / 0.0006));
    const click = Math.sin(TAU * 1650 * pMul * t) * Math.exp(-t / 0.0018) * 0.26 * punch;
    out[i] = Math.tanh((body + click) * 1.78) * vel * 0.96;
  }
  return out;
}

function synthRimSnap(vel = 0.88, { pitchSemis = 0, woody = 0.75, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const N = Math.round(0.065 * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(clamp(880 * pMul, 420, 2200), 3.4);
  const bp2 = new SVF(clamp(2100 * pMul, 1000, 4800), 2.3);
  const snapHP = new SVF(1650, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * 520 * pMul * (1 + 0.32 * Math.exp(-t / 0.003))) / SR;
    p2 += (TAU * 1280 * pMul) / SR;
    const n = rng() * 2 - 1;
    bp1.tick(n); bp2.tick(n); snapHP.tick(n);
    const wood = (Math.sin(p1) * 0.65 + Math.sin(p2) * 0.30 + bp1.bp * 0.88) * Math.exp(-t / 0.011) * woody;
    const crack = (bp2.bp * 0.70 + snapHP.hp * 0.32) * Math.exp(-t / 0.015);
    out[i] = Math.tanh((wood + crack) * 1.92) * Math.min(1, t / 0.0004) * vel * 0.88;
  }
  return out;
}

function synthJazzSnare(vel = 0.90, { ghost = false, tight = false, pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const dur = tight ? 0.055 : (ghost ? 0.068 : 0.135);
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const wireBP = new SVF(clamp(3900 * pMul, 1800, 8800), 1.0);
  const crackBP = new SVF(clamp(1950 * pMul, 900, 5200), 1.9);
  const hp = new SVF(155, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * (220 + 90 * Math.exp(-t / 0.006)) * pMul) / SR;
    p2 += (TAU * 420 * pMul) / SR;
    const shell = (Math.sin(p1) * 0.74 + Math.sin(p2) * 0.32) * Math.exp(-t / (tight ? 0.013 : (ghost ? 0.016 : 0.028)));
    const n = rng() * 2 - 1;
    wireBP.tick(n); crackBP.tick(n);
    const wTau = tight ? 0.014 : (ghost ? 0.019 : 0.042);
    const wires = (wireBP.bp * 0.80 + crackBP.bp * 0.65) * Math.exp(-t / wTau);
    const fizz = (rng() * 2 - 1) * Math.exp(-t / (wTau * 0.55)) * (ghost ? 0.03 : 0.08);
    hp.tick(shell * 0.86 + wires * 0.84);
    const mono = Math.tanh(hp.hp * 1.55) * Math.min(1, t / 0.0005);
    const g = vel * (tight ? 0.82 : (ghost ? 0.54 : 0.90));
    outL[i] = (mono + fizz) * g; outR[i] = (mono - fizz) * g;
  }
  return [outL, outR];
}

function synthHandDrum(midi, vel = 0.78, { slap = false, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((slap ? 0.095 : 0.17) * SR);
  const out = new Float32Array(N);
  let p1 = 0, p2 = 0;
  const slapBP = new SVF(clamp(f0 * 4.6, 1000, 3800), 1.8);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = f0 * (1 + (slap ? 0.40 : 0.22) * Math.exp(-t / 0.014));
    p1 += (TAU * f) / SR; p2 += (TAU * f * 1.58) / SR;
    const skin = (Math.sin(p1) * 0.86 + Math.sin(p2) * 0.26 * Math.exp(-t / 0.024)) * Math.exp(-t / (slap ? 0.034 : 0.072));
    const n = t < 0.012 ? slapBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.003) * (slap ? 0.52 : 0.22) : 0;
    out[i] = Math.tanh((skin + n) * 1.48) * Math.min(1, t / 0.0008) * vel * 0.84;
  }
  return out;
}

function synthMicroHat(vel = 0.50, { open = false, rng } = {}) {
  const dur = open ? 0.11 : 0.032;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(6400, 0.8), bp = new SVF(9000, 1.8);
  const freqs = [5110, 6690, 8440, 10220], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * 0.065; }
    hp.tick((rng() * 2 - 1) * 0.72 + m * 0.45);
    bp.tick(hp.hp);
    const gate = t > dur - 0.009 ? clamp((dur - t) / 0.009, 0, 1) : 1.0;
    out[i] = (hp.hp * 0.50 + bp.bp * 0.68) * Math.exp(-t / (open ? 0.036 : 0.010)) * Math.min(1, t / 0.0004) * gate * vel * 0.54;
  }
  return out;
}

function synthJazzRide(vel = 0.52, { bell = false, rng } = {}) {
  const dur = bell ? 0.18 : 0.12;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(5000, 0.75), ping = new SVF(bell ? 6000 : 7600, 2.6);
  const freqs = [3920, 5480, 7120, 9150], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * (bell ? 0.12 : 0.06); }
    hp.tick((rng() * 2 - 1) * 0.72 + m * Math.exp(-t / 0.024));
    ping.tick(hp.hp);
    const gate = t > dur - 0.014 ? clamp((dur - t) / 0.014, 0, 1) : 1.0;
    out[i] = (ping.bp * 0.80 + hp.hp * 0.36) * (Math.exp(-t / 0.009) * 0.85 + Math.exp(-t / (bell ? 0.064 : 0.034)) * 0.52) * Math.min(1, t / 0.0005) * gate * vel * 0.50;
  }
  return out;
}

function renderImpactBoom(midi = 33, durSec = 1.6, vel = 0.88, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0, ph5 = 0;
  const hitLP = new SVF(1200, 0.8), washBP = new SVF(560, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.82 * Math.exp(-t / 0.040));
    ph += (TAU * f) / SR; ph5 += (TAU * f * 1.5) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.54) * (1 - Math.exp(-t / 0.0025));
    const fifth = Math.sin(ph5) * Math.exp(-t / 0.30) * 0.20;
    const noise = hitLP.tick(rng() * 2 - 1) * Math.exp(-t / 0.05) * 0.32;
    const wash = washBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.35) * 0.12;
    const mono = Math.tanh((sub + fifth + noise) * 1.28) * vel * 0.84;
    outL[i] = mono + wash * vel; outR[i] = mono - wash * vel;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- Dark Tape Delay & Lush Dark Hall Reverb
function applyTapePingPong(L, R, delaySamples, feedback = 0.44, wet = 0.44, dampHz = 2200) {
  const N = L.length;
  const dL = new Float32Array(delaySamples), dR = new Float32Array(delaySamples);
  const lpL = new SVF(dampHz, 0.7), lpR = new SVF(dampHz * 0.94, 0.7);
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

function renderDarkHallReverb(inL, inR, { decay = 0.88, dampHz = 2600, preDelayMs = 26 } = {}) {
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
  const hpL = new SVF(165, 0.707), hpR = new SVF(165, 0.707);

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

function renderWarmReverseSuck(chord, durSec = 1.4, gain = 0.62, rng) {
  const revN = Math.round((durSec + 0.35) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  chord.voicing.forEach((m, idx) => {
    const [pL, pR] = renderWarmFeltPiano(m, 0.7, 0.68, { warmth: 1.15, sustainSec: 1.3, rng });
    mixAddStereo(dryL, dryR, Math.round(idx * 0.015 * SR), pL, pR, 0.44);
  });
  const [wetL, wetR] = renderDarkHallReverb(dryL, dryR, { decay: 0.89, dampHz: 2400, preDelayMs: 10 });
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

// ---------------------------------------------------------------- FIVE NO-HIGH-LEAD EXPERIMENTS (E1..E5)

function realizeBaritone(chart, specs, lo = 43, hi = 64) {
  const out = realizeThemeOnChart(chart, specs, { lo, hi });
  let idx = 0;
  for (let b = 0; b < specs.length; b++) {
    for (const orig of specs[b]) { if (out[idx]) out[idx].scoop = orig.scoop ?? 0; idx++; }
  }
  return out;
}

function buildSpec(vId) {
  if (vId === 'e1') {
    // E1 — WARM FELT PIANO INSIDE THE ROOM (135.2 BPM 7/4):
    // ZERO high lead! Melody lives strictly inside warm mid-register Felt Piano chords (C3-A4) + deep Baritone Cello (A2-E4)!
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 5 Beatless Warm Felt Piano Bastion!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 48, hi: 72, voices: 4 }); // Open warm mid-chest voicing (zero low-m2 mud!)

    const baritoneCello = realizeBaritone(chart, [
      [],
      [{ step: 4, dur: 22, targetMidi: 57, role: 'chord', vel: 0.70, scoop: -2 }], // A3 warm hum!
      [{ step: 0, dur: 28, targetMidi: 59, role: 'chord', vel: 0.76, legato: true }], // B3
      [{ step: 0, dur: 28, targetMidi: 55, role: 'chord', vel: 0.78, legato: true }], // G3
      [{ step: 0, dur: 24, targetMidi: 57, role: 'chord', vel: 0.78, legato: true }], // A3
      // Beatless Bbmaj7#11: Deep soulful low cello D3 -> A3 -> F3!
      [{ step: 0, dur: 6, targetMidi: 50, role: 'chord', vel: 0.84, scoop: -1 }, { step: 6, dur: 6, targetMidi: 57, role: 'chord', vel: 0.86, legato: true }, { step: 12, dur: 4, targetMidi: 53, role: 'chord', vel: 0.78, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 52, role: 'chord', vel: 0.82, legato: true }, { step: 8, dur: 8, targetMidi: 59, role: 'chord', vel: 0.88, legato: true }], // E3 -> B3
      // Act III: Warm deep chest cello supporting inside the mix!
      [{ step: 0, dur: 28, targetMidi: 60, role: 'chord', vel: 0.82, legato: true }], // C4
      [{ step: 0, dur: 28, targetMidi: 62, role: 'chord', vel: 0.84, legato: true }], // D4
      [{ step: 0, dur: 28, targetMidi: 63, role: 'chord', vel: 0.86, legato: true }], // Eb4
      [{ step: 0, dur: 14, targetMidi: 60, role: 'chord', vel: 0.84, legato: true }], // C4
      [{ step: 0, dur: 14, targetMidi: 59, role: 'chord', vel: 0.84, legato: true }], // B3
      [{ step: 0, dur: 16, targetMidi: 57, role: 'chord', vel: 0.76, legato: true }], // Warm A3 Sanctus anchor!
    ]);

    return {
      id: 'e1',
      filename: 'candidate_e1.wav',
      title: 'Candidate E1 — Warm Felt Piano Inside the Room (135.2 BPM 7/4, Zero High Lead)',
      seed: 205101,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'warm_piano_room',
      baritoneCello,
      subWeight: 0.76,
      padGain: 0.24,
      droplets: 'subtle',
    };
  }

  if (vId === 'e2') {
    // E2 — PASSED-AROUND ENSEMBLE (KLANGFARBENMELODIE) (135.2 BPM 7/4):
    // No single lead instrument! Gentle mid-register phrases (C4-A4) pass smoothly like a baton between
    // Warm Felt Piano -> Dark Rosewood Marimba -> Warm Rhodes -> Baritone Cello -> Submerged Harp!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min7',     { bassName: 'G', label: 'Am7/G' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 48, hi: 72, voices: 4 });

    const baritoneCello = realizeBaritone(chart, [
      [], [],
      [{ step: 16, dur: 12, targetMidi: 57, role: 'chord', vel: 0.76, scoop: -1 }], // Enters only on Beat 5 baton pass!
      [{ step: 16, dur: 12, targetMidi: 55, role: 'chord', vel: 0.78, legato: true }],
      [{ step: 16, dur: 10, targetMidi: 53, role: 'chord', vel: 0.78, legato: true }],
      // Beatless Bastion baton pass: Cello answers Piano's chord!
      [{ step: 5, dur: 7, targetMidi: 57, role: 'chord', vel: 0.84, scoop: -1 }],
      [{ step: 6, dur: 10, targetMidi: 59, role: 'chord', vel: 0.86, legato: true }],
      // Act III soft breathing swells on Beats 5-7!
      [{ step: 16, dur: 12, targetMidi: 60, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 16, dur: 12, targetMidi: 62, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 16, dur: 12, targetMidi: 63, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0,  dur: 14, targetMidi: 60, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0,  dur: 14, targetMidi: 59, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0,  dur: 16, targetMidi: 57, role: 'chord', vel: 0.74, legato: true }],
    ]);

    return {
      id: 'e2',
      filename: 'candidate_e2.wav',
      title: 'Candidate E2 — Passed-Around Ensemble (135.2 BPM 7/4 Klangfarbenmelodie Across 5 Soft Instruments)',
      seed: 205102,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'passed_around',
      baritoneCello,
      subWeight: 0.76,
      padGain: 0.24,
      droplets: 'gentle',
    };
  }

  if (vId === 'e3') {
    // E3 — PURE WAXCAP SUB-GROOVE & DUB CHORDS (154.5 BPM 4/4):
    // ZERO melody lead at all! Pure hypnotic rubbery sub-bass, dry tactile micro-percussion,
    // submerged tape-echo Rhodes/Felt dub chords (LP 950-1750Hz), and soft mid-register wooden drops!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }), // Waxcap dark Phrygian pedal!
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),                          // Beatless cavernous dub echo Bastion!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 48, hi: 72, voices: 4 });

    return {
      id: 'e3',
      filename: 'candidate_e3.wav',
      title: 'Candidate E3 — Pure Sub-Groove & Dub Chords (154.5 BPM 4/4, Zero Melody Lead, Waxcap Hypnosis)',
      seed: 205103,
      meter: '4/4',
      bpm: BPM_44,
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      chart,
      mode: 'dub_sub_groove',
      subWeight: 0.84, // Massive chest-rattling Waxcap sub!
      padGain: 0.26,
      droplets: 'dub_rich',
    };
  }

  if (vId === 'e4') {
    // E4 — DARK VELVET CELLO & MUTED PIANO SWELLS (135.2 BPM 7/4):
    // Deep brooding gothic low-mid cinema: 2-voice dark Baritone Cello choir (E2-E4) + sparse heavy Felt Piano chords (C3-F4) + gothic E7b9 Bastion!
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('Bb', 'maj7s11',  { bassName: 'A', mode: 'phrygian', label: 'Bbmaj7#11/A' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 48, hi: 72, voices: 4 });

    const baritoneCello = realizeBaritone(chart, [
      [],
      [{ step: 2, dur: 26, targetMidi: 52, role: 'chord', vel: 0.76, scoop: -2 }], // E3 dark drone!
      [{ step: 0, dur: 14, targetMidi: 57, role: 'chord', vel: 0.82, legato: true }, { step: 14, dur: 14, targetMidi: 55, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 58, role: 'chord', vel: 0.84, legato: true }, { step: 14, dur: 14, targetMidi: 57, role: 'chord', vel: 0.82, legato: true }], // Bb3 -> A3 Phrygian groan!
      [{ step: 0, dur: 14, targetMidi: 53, role: 'chord', vel: 0.84, legato: true }, { step: 14, dur: 11, targetMidi: 50, role: 'chord', vel: 0.78, legato: true }],
      // Beatless Bastion Bbmaj7#11 -> Gothic E7b9 low cello sigh (F3 -> G#3 -> B3)!
      [{ step: 0, dur: 8, targetMidi: 57, role: 'chord', vel: 0.86, scoop: -1 }, { step: 8, dur: 8, targetMidi: 53, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 0, dur: 6, targetMidi: 53, role: 'chord', vel: 0.84, legato: true }, { step: 6, dur: 6, targetMidi: 56, role: 'chord', vel: 0.88, legato: true }, { step: 12, dur: 4, targetMidi: 59, role: 'chord', vel: 0.94, legato: true }],
      // Act III deep velvety cello!
      [{ step: 0, dur: 28, targetMidi: 60, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 62, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 63, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 60, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 59, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 57, role: 'chord', vel: 0.80, legato: true }],
    ]);
    const lowCelloOct = realizeBaritone(chart, [
      [], [],
      [{ step: 0, dur: 28, targetMidi: 48, role: 'chord', vel: 0.70 }],
      [{ step: 0, dur: 28, targetMidi: 46, role: 'chord', vel: 0.72, legato: true }],
      [{ step: 0, dur: 25, targetMidi: 45, role: 'chord', vel: 0.72, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 46, role: 'chord', vel: 0.76, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 47, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 48, role: 'chord', vel: 0.78, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 52, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 51, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 48, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 47, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 48, role: 'chord', vel: 0.72, legato: true }],
    ], 40, 56);

    return {
      id: 'e4',
      filename: 'candidate_e4.wav',
      title: 'Candidate E4 — Dark Velvet Cello & Muted Piano Swells (135.2 BPM 7/4 Low-Mid Gothic Cinema)',
      seed: 205104,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'dark_velvet_chamber',
      baritoneCello,
      lowCelloOct,
      subWeight: 0.78,
      padGain: 0.28,
      droplets: 'none',
    };
  }

  if (vId === 'e5') {
    // E5 — SUBMERGED HARP, DARK ROSEWOOD & PIANO MIST (135.2 BPM 7/4):
    // Reimagines D4's beloved 5-vs-7 polyrhythm ONE FULL OCTAVE LOWER (C3-G4), softly filtered & blended
    // into a dark cathedral room with warm Felt Piano & whisper Baritone Cello — ZERO high-pitched lead!
    const chart = buildHarmonicChart([
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // D1-style warm lull!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 48, hi: 72, voices: 4 });

    const baritoneCello = realizeBaritone(chart, [
      [],
      [{ step: 6, dur: 20, targetMidi: 53, role: 'chord', vel: 0.68, scoop: -2 }],
      [], [], [], // Completely silent in Act I so the submerged harp/marimba/piano blend shines!
      // Whisper-soft low cello enters ONLY for Beatless Bastion & dark Act III warmth!
      [{ step: 0, dur: 8, targetMidi: 57, role: 'chord', vel: 0.80, scoop: -1 }, { step: 8, dur: 8, targetMidi: 53, role: 'chord', vel: 0.76, legato: true }],
      [{ step: 0, dur: 8, targetMidi: 52, role: 'chord', vel: 0.78, legato: true }, { step: 8, dur: 8, targetMidi: 59, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 60, role: 'chord', vel: 0.76, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 62, role: 'chord', vel: 0.78, legato: true }],
      [{ step: 0, dur: 28, targetMidi: 63, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 60, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 59, role: 'chord', vel: 0.80, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 57, role: 'chord', vel: 0.74, legato: true }],
    ]);

    return {
      id: 'e5',
      filename: 'candidate_e5.wav',
      title: 'Candidate E5 — Submerged Harp, Rosewood & Piano Mist (135.2 BPM 7/4 Warm Low-Octave D4, No High Lead)',
      seed: 205105,
      meter: '7/4',
      bpm: BPM_74,
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      chart,
      mode: 'submerged_d4',
      baritoneCello,
      subWeight: 0.78,
      padGain: 0.25,
      droplets: 'gentle',
    };
  }

  throw new Error(`Unknown variant: ${vId}`);
}

// ---------------------------------------------------------------- RENDER ENGINE

function renderBlendedVariant(spec, outPath) {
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
  if (spec.baritoneCello) for (const n of spec.baritoneCello) pitchedEvents.push({ ...n, layer: 'baritone_cello' });
  if (spec.lowCelloOct) for (const n of spec.lowCelloOct) pitchedEvents.push({ ...n, layer: 'low_cello' });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  const ensL = new Float32Array(N), ensR = new Float32Array(N); // Blended mid-register ensemble bus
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

  // 1. Soft Warm Reverse Felt-Piano Sucks on Flash #1 & Flash #4
  for (const rc of [
    { landSec: T_DROP1 - 0.01, slotIdx: drop1Slot, dur: 1.55, gain: 0.56 },
    { landSec: T_DROP2 - 0.01, slotIdx: drop2Slot, dur: slots[inhaleSlot].dur - 0.02, gain: 0.72 },
  ]) {
    const [rL, rR] = renderWarmReverseSuck(slotChord(rc.slotIdx), rc.dur, rc.gain, rng);
    mixAddStereo(fxL, fxR, Math.round((rc.landSec - rc.dur) * SR), rL, rR, 1.0);
  }

  // 2. Warm Deep Sub-Impact Booms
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

  // 3. Soft Mid-Register Harp Washes (intro, beatless Bastion, Sanctus outro — strictly C3-C5, dark reverb!)
  emitWarmHarpWash(musicL, musicR, revSendL, revSendR, slotChord(0), T_SIGIL, 1.05, { lo: 48, hi: 69, dir: 1, vel: 0.56, gain: 0.44, cutoffHz: 2100, rng });
  emitWarmHarpWash(musicL, musicR, revSendL, revSendR, slotChord(is74 ? 5 : 9), T_BASTION + 0.04, 1.40, { lo: 48, hi: 71, dir: -1, vel: 0.62, gain: 0.48, cutoffHz: 2150, rng });
  emitWarmHarpWash(musicL, musicR, revSendL, revSendR, slotChord(outroSlot), T_VICTORY, 1.55, { lo: 45, hi: 69, dir: 1, vel: 0.72, gain: 0.54, cutoffHz: 2300, rng });

  // 4. MODE-SPECIFIC BLENDED MID-REGISTER ENSEMBLE (STRICTLY <= G4/A4, ZERO HIGH-PITCHED LEAD!)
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
      // Warm glowing mid-register Felt Piano + Rhodes Sanctus resolution roll (C3-A4 — leaves high Sanctus Victory Chime 100% clear!)
      const roll = [ch.bassMidi + 12, ...ch.voicing];
      roll.forEach((m, k) => {
        const [pL, pR] = renderWarmFeltPiano(m, 1.9, 0.74 - k * 0.04, { warmth: 1.08, sustainSec: 3.6, rng });
        const idx = Math.round((sl.t0 + k * 0.045) * SR);
        mixAddStereo(musicL, musicR, idx, pL, pR, 0.48);
        mixAddStereo(revSendL, revSendR, idx, pL, pR, 0.74);
      });
      continue;
    }

    const midTones = chordTonesInRange(ch, 48, 69, true); // Strictly C3..A4!
    if (midTones.length < 4) continue;

    // --- MODE E1: WARM FELT PIANO INSIDE THE ROOM (rolling two-hand warm chords & inner voices!)
    if (spec.mode === 'warm_piano_room') {
      if (sl.role === 'void') {
        ch.voicing.forEach((m, k) => {
          const [pL, pR] = renderWarmFeltPiano(m, 1.1, 0.56, { warmth: 1.18, sustainSec: 2.2, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + 0.15 + k * 0.18) * SR), pL, pR, 0.52);
        });
        continue;
      }
      if (isSusp) {
        // 3 lush, softly rolled mid-register Felt Piano chords floating in cathedral reverb!
        [0, 6, 11].forEach((st, ci) => {
          const tChord = sl.t0 + st * sl.stepSec;
          const vSubset = ci === 1 ? [ch.voicing[1], ch.voicing[2], ch.voicing[3]] : ch.voicing;
          vSubset.forEach((m, vi) => {
            pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'felt_piano' });
            const [pL, pR] = renderWarmFeltPiano(m, 1.25, 0.66 - vi * 0.04, { warmth: 1.16, sustainSec: 2.6, rng });
            mixAddStereo(ensL, ensR, Math.round((tChord + vi * 0.032) * SR), pL, pR, 0.48);
            mixAddStereo(revSendL, revSendR, Math.round((tChord + vi * 0.032) * SR), pL, pR, 0.72);
          });
        });
        continue;
      }
      if (isInhale) {
        // Gentle warm rising felt piano chord-wave across C3..A4 into Beat 4 Warden shatter!
        [0, 3, 6, 8, 10, 12, 14].forEach((st, k) => {
          const m = midTones[Math.min(midTones.length - 1, Math.floor((k / 7) * midTones.length))];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'felt_piano' });
          const [pL, pR] = renderWarmFeltPiano(m, 0.55, 0.62 + 0.30 * (k / 6), { warmth: 1.05, sustainSec: 1.8, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + st * stepSecBase) * SR), pL, pR, 0.58);
        });
        continue;
      }
      // Rolling 7/4 two-hand Impressionist Felt Piano where the "melody" IS the warm shifting top finger of the chords!
      const roll74 = [
        // [step, chordRoll?, toneIdxOffsetFromTop, vel, durSt]
        [0,  true,  -1, 0.90, 6],   // Warm rolled chord anchor!
        [3,  false, -3, 0.62, 3],   // Soft inner finger
        [6,  false,  0, 0.80, 4],   // Gentle warm top voice rise
        [10, true,  -2, 0.78, 5],   // Mid-bar warm chord sigh
        [14, false, -4, 0.58, 2],
        [16, true,  -1, 0.86, 5],   // Beat 5 (7/4 turn!) warm rolled chord
        [19, false,  0, 0.82, 4],
        [22, false, -2, 0.74, 4],
        [25, false, -3, 0.64, 3],
      ];
      for (const [st, doRoll, off, vMul, durSt] of roll74) {
        if (st >= sl.steps) continue;
        if (sl.role === 'act1' && sIdx === 4 && st >= 24) continue;
        const tHit = sl.t0 + st * stepSecBase;
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        const vBase = vMul * (isBuild ? (0.45 + 0.55 * (st / sl.steps)) : (isClimax ? 0.96 : 0.86));
        if (doRoll) {
          ch.voicing.forEach((vm, vi) => {
            pitchedEvents.push({ bar: sIdx, step: st, m: vm, layer: 'felt_piano' });
            const [pL, pR] = renderWarmFeltPiano(vm, durSt * stepSecBase, vBase * (0.88 - vi * 0.04), { warmth: isClimax ? 0.98 : 1.10, sustainSec: 1.85, rng });
            mixAddStereo(ensL, ensR, Math.round((tHit + vi * 0.016) * SR), pL, pR, 0.40);
          });
        } else {
          const m = midTones[clamp(midTones.length - 1 + off, 0, midTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'felt_piano' });
          const [pL, pR] = renderWarmFeltPiano(m, durSt * stepSecBase, vBase, { warmth: 1.06, sustainSec: 1.5, rng });
          mixAddStereo(ensL, ensR, Math.round(tHit * SR), pL, pR, 0.54);
        }
      }
    }

    // --- MODE E2: PASSED-AROUND ENSEMBLE (KLANGFARBENMELODIE — baton handed softly across Piano, Rosewood Marimba, Rhodes, Submerged Harp, Low Cello!)
    if (spec.mode === 'passed_around') {
      if (sl.role === 'void') {
        const [rL, rR] = renderWarmDubRhodes(ch.voicing[2], 1.1, 0.58, { cutoffHz: 1450, pan: -0.25, rng });
        mixAddStereo(ensL, ensR, Math.round(0.25 * SR), rL, rR, 0.56);
        continue;
      }
      if (isSusp) {
        // Bastion Baton Pass: Felt Piano chord (0) -> Baritone Cello (5, handled below) -> Rosewood Marimba (10) -> Warm Rhodes sigh (13)!
        ch.voicing.forEach((vm, vi) => {
          const [pL, pR] = renderWarmFeltPiano(vm, 1.1, 0.64, { warmth: 1.15, sustainSec: 2.3, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + vi * 0.025) * SR), pL, pR, 0.42);
        });
        const [mL, mR] = renderDarkRosewoodMarimba(midTones[midTones.length - 2], 0.66, { pan: 0.34, decaySec: 0.55, rng });
        mixAddStereo(ensL, ensR, Math.round((sl.t0 + 10 * sl.stepSec) * SR), mL, mR, 0.56);
        const [rL, rR] = renderWarmDubRhodes(ch.voicing[3], 0.9, 0.64, { cutoffHz: 1400, pan: -0.32, rng });
        mixAddStereo(ensL, ensR, Math.round((sl.t0 + 13 * sl.stepSec) * SR), rL, rR, 0.52);
        continue;
      }
      if (isInhale) {
        // Soft baton inhale: Felt Piano -> Rosewood Marimba -> Warm Rhodes blooming into Warden shatter!
        [[0, 'piano', -3], [4, 'marimba', -2], [8, 'rhodes', -1], [12, 'piano', 0]].forEach(([st, inst, off]) => {
          const m = midTones[clamp(midTones.length - 1 + off, 0, midTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'baton_' + inst });
          const idx = Math.round((sl.t0 + st * stepSecBase) * SR);
          if (inst === 'piano') {
            const [aL, aR] = renderWarmFeltPiano(m, 0.55, 0.78, { warmth: 1.05, sustainSec: 1.6, rng });
            mixAddStereo(ensL, ensR, idx, aL, aR, 0.56);
          } else if (inst === 'marimba') {
            const [aL, aR] = renderDarkRosewoodMarimba(m, 0.80, { pan: 0.30, decaySec: 0.48, rng });
            mixAddStereo(ensL, ensR, idx, aL, aR, 0.58);
          } else {
            const [aL, aR] = renderWarmDubRhodes(m, 0.65, 0.78, { cutoffHz: 1650, pan: -0.28, rng });
            mixAddStereo(ensL, ensR, idx, aL, aR, 0.58);
          }
        });
        continue;
      }
      // Active 7/4 Baton Choreography:
      //   Beat 1 (0): Warm Felt Piano chord
      //   Beat 2-3 (4, 7, 10): Dark Rosewood Marimba woody triplet reply (right!)
      //   Beat 4 (12): Warm Low-Passed Rhodes chord swell (left!)
      //   Beat 5-7 (16..26): Baritone Cello (handled below) + Soft Submerged Harp ripples!
      const batonPlan = [
        [0,  'piano_chord', -1, 0.86, 5],
        [4,  'marimba',     -2, 0.76, 3],
        [7,  'marimba',      0, 0.82, 3],
        [10, 'marimba',     -3, 0.72, 2],
        [12, 'rhodes_chord', 0, 0.80, 6],
        [18, 'harp',        -1, 0.68, 4],
        [21, 'harp',        -3, 0.62, 3],
        [24, 'piano_single',-2, 0.74, 4],
      ];
      for (const [st, inst, off, vMul, durSt] of batonPlan) {
        if (st >= sl.steps) continue;
        if (sl.role === 'act1' && sIdx === 4 && st >= 24) continue;
        const tHit = sl.t0 + st * stepSecBase;
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        const v = vMul * (isBuild ? (0.45 + 0.55 * (st / sl.steps)) : (isClimax ? 0.98 : 0.86));
        const m = midTones[clamp(midTones.length - 1 + off, 0, midTones.length - 1)];
        const idx = Math.round(tHit * SR);
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: inst });
        if (inst === 'piano_chord') {
          ch.voicing.forEach((vm, vi) => {
            const [pL, pR] = renderWarmFeltPiano(vm, durSt * stepSecBase, v * 0.82, { warmth: 1.08, sustainSec: 1.75, pan: -0.22 + vi * 0.08, rng });
            mixAddStereo(ensL, ensR, idx + Math.round(vi * 0.014 * SR), pL, pR, 0.36);
          });
        } else if (inst === 'piano_single') {
          const [pL, pR] = renderWarmFeltPiano(m, durSt * stepSecBase, v, { warmth: 1.05, sustainSec: 1.5, pan: -0.18, rng });
          mixAddStereo(ensL, ensR, idx, pL, pR, 0.54);
        } else if (inst === 'marimba') {
          const [mL, mR] = renderDarkRosewoodMarimba(m, v, { pan: 0.36, decaySec: 0.42, rng });
          mixAddStereo(ensL, ensR, idx, mL, mR, 0.62);
        } else if (inst === 'rhodes_chord') {
          [ch.voicing[1], ch.voicing[2], ch.voicing[3]].forEach((vm, vi) => {
            const [rL, rR] = renderWarmDubRhodes(vm, durSt * stepSecBase, v * 0.72, { cutoffHz: isClimax ? 1850 : 1450, pan: -0.34, rng });
            mixAddStereo(ensL, ensR, idx + Math.round(vi * 0.012 * SR), rL, rR, 0.36);
          });
        } else if (inst === 'harp') {
          const [hL, hR] = renderSubmergedHarp(m, v, { pan: 0.24, decaySec: 1.3, cutoffHz: 2300, rng });
          mixAddStereo(ensL, ensR, idx, hL, hR, 0.52);
          mixAddStereo(revSendL, revSendR, idx, hL, hR, 0.68);
        }
      }
    }

    // --- MODE E3: PURE WAXCAP SUB-GROOVE & DUB CHORDS (ZERO melody lead — pure submerged dub Rhodes/Felt stabs + dark wood rhythms!)
    if (spec.mode === 'dub_sub_groove') {
      if (sl.role === 'void' || sl.role === 'intro_pre') {
        if (sl.role === 'intro_pre') {
          ch.voicing.forEach((vm, vi) => {
            const [rL, rR] = renderWarmDubRhodes(vm, 1.1, 0.58, { cutoffHz: 1100, pan: -0.2 + vi * 0.14, rng });
            mixAddStereo(ensL, ensR, Math.round((sl.t0 + vi * 0.020) * SR), rL, rR, 0.36);
          });
        }
        continue;
      }
      if (isSusp) {
        // Single cavernous low-passed dub Rhodes chord floating across beatless Bastion!
        ch.voicing.forEach((vm, vi) => {
          const [rL, rR] = renderWarmDubRhodes(vm, 1.8, 0.68, { cutoffHz: 1180, sustainSec: 2.5, pan: (vi / 3 - 0.5) * 0.7, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + vi * 0.026) * SR), rL, rR, 0.42);
          mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + vi * 0.026) * SR), rL, rR, 0.75);
        });
        continue;
      }
      if (isInhale) {
        // Soft low-register accelerating rosewood marimba murmur (C3-E4, NEVER bright!) climbing into Warden kill!
        const lowSeq = chordTonesInRange(ch, 48, 64, true);
        for (let k = 0; k < 10; k++) {
          const u = k / 9;
          const tHit = sl.t0 + Math.pow(u, 0.84) * (13.0 * stepSecBase);
          const m = lowSeq[k % lowSeq.length];
          pitchedEvents.push({ bar: sIdx, step: Math.min(15, Math.floor(u * 14)), m, layer: 'dub_marimba' });
          const [mL, mR] = renderDarkRosewoodMarimba(m, 0.52 + 0.38 * u, { pan: Math.sin(k) * 0.48, decaySec: 0.34, rng });
          mixAddStereo(ensL, ensR, Math.round(tHit * SR), mL, mR, 0.58);
        }
        continue;
      }
      // Active Dub-Chord Syncopated Stabs (ZERO single-note lead — purely lush filtered 4-note chord washes bouncing off the sub!)
      const stabSteps = (sIdx % 2 === 1) ? [0, 10] : [6];
      for (const st of stabSteps) {
        if (sl.role === 'act1' && sIdx === 8 && st >= 12) continue;
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.12 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.02) continue;
        const cut = (isClimax ? 1650 : 1200) + 320 * Math.sin(sIdx * 0.9);
        const vel = (st === 0 ? 0.82 : 0.68) * (isBuild ? 0.65 : 1.0);
        ch.voicing.forEach((vm, vi) => {
          pitchedEvents.push({ bar: sIdx, step: st, m: vm, layer: 'dub_chord' });
          const [rL, rR] = renderWarmDubRhodes(vm, st === 0 ? 0.55 : 0.24, vel, { cutoffHz: cut, sustainSec: 1.3, pan: (vi / 3 - 0.5) * 0.62, rng });
          mixAddStereo(ensL, ensR, Math.round((tHit + vi * 0.012) * SR), rL, rR, 0.36);
          if (st === 0) {
            const [pL, pR] = renderWarmFeltPiano(vm, 0.65, vel * 0.70, { warmth: 1.18, sustainSec: 1.4, rng });
            mixAddStereo(ensL, ensR, Math.round((tHit + vi * 0.015) * SR), pL, pR, 0.28);
          }
        });
      }
      // Subtle low-register woody marimba syncopation (C3-E4) interlocked with percussion!
      for (const st of [3, 9, 14]) {
        if (sl.role === 'act1' && sIdx === 8 && st >= 12) continue;
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.14 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.02) continue;
        const m = midTones[(st + sIdx) % Math.min(4, midTones.length)];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'dub_wood' });
        const [mL, mR] = renderDarkRosewoodMarimba(m, isClimax ? 0.72 : 0.58, { pan: st === 9 ? -0.42 : 0.42, decaySec: 0.26, rng });
        mixAddStereo(ensL, ensR, Math.round(tHit * SR), mL, mR, 0.46);
      }
    }

    // --- MODE E4: DARK VELVET CELLO & MUTED PIANO SWELLS (heavy resonant low-mid Felt Piano chords supporting 2-voice dark Cello choir!)
    if (spec.mode === 'dark_velvet_chamber') {
      if (sl.role === 'void') continue;
      const chordBeats = isSusp ? [0, 9] : (isInhale ? [0, 6, 12] : [0, 16]);
      for (const st of chordBeats) {
        const gridStep = isSusp ? sl.stepSec : stepSecBase;
        const tHit = sl.t0 + st * gridStep;
        if (tHit >= sl.t0 + sl.dur - 0.02) continue;
        const vel = isSusp ? 0.68 : (isInhale ? (0.66 + 0.02 * st) : (isClimax ? 0.86 : 0.74));
        ch.voicing.forEach((vm, vi) => {
          pitchedEvents.push({ bar: sIdx, step: st, m: vm, layer: 'velvet_piano' });
          const [pL, pR] = renderWarmFeltPiano(vm, 1.35, vel * (0.90 - vi * 0.04), { warmth: 1.22, sustainSec: 2.3, rng });
          mixAddStereo(ensL, ensR, Math.round((tHit + vi * 0.028) * SR), pL, pR, 0.40);
          mixAddStereo(revSendL, revSendR, Math.round((tHit + vi * 0.028) * SR), pL, pR, 0.56);
        });
      }
      // Subtle low-mid Rhodes breathing swells on Act III off-beats
      if (isClimax && sl.role !== 'act3_nodes') {
        [10, 22].forEach(st => {
          const tHit = sl.t0 + st * stepSecBase;
          if (tHit >= sl.t0 + sl.dur - 0.02) return;
          [ch.voicing[1], ch.voicing[3]].forEach((vm, vi) => {
            const [rL, rR] = renderWarmDubRhodes(vm, 0.70, 0.66, { cutoffHz: 1450, pan: vi === 0 ? -0.35 : 0.35, rng });
            mixAddStereo(ensL, ensR, Math.round(tHit * SR), rL, rR, 0.34);
          });
        });
      }
    }

    // --- MODE E5: SUBMERGED WARM D4 (5-vs-7 Dark Rosewood Marimba + Submerged Harp ONE OCTAVE LOWER C3-G4 + Warm Felt Piano!)
    if (spec.mode === 'submerged_d4') {
      if (sl.role === 'void') continue;
      if (isSusp) {
        // Pure warm Felt Piano raindrops in Bastion (C3-G4)!
        [0, 5, 10, 13].forEach((st, k) => {
          const m = midTones[clamp(midTones.length - 1 - (k % 3), 0, midTones.length - 1)];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'mist_piano' });
          const [pL, pR] = renderWarmFeltPiano(m, 1.15, 0.66, { warmth: 1.16, sustainSec: 2.4, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + st * sl.stepSec) * SR), pL, pR, 0.56);
          mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + st * sl.stepSec) * SR), pL, pR, 0.72);
        });
        continue;
      }
      if (isInhale) {
        // Calm warm rising Felt Piano sweep into Beat-4 Warden shatter!
        [0, 3, 6, 8, 10, 12, 14].forEach((st, k) => {
          const m = midTones[Math.min(midTones.length - 1, Math.floor((k / 7) * midTones.length))];
          pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'mist_piano' });
          const [pL, pR] = renderWarmFeltPiano(m, 0.52, 0.64 + 0.30 * (k / 6), { warmth: 1.06, sustainSec: 1.7, rng });
          mixAddStereo(ensL, ensR, Math.round((sl.t0 + st * stepSecBase) * SR), pL, pR, 0.56);
        });
        continue;
      }
      // 5-against-7 Warm Mid-Register Rosewood Marimba + Submerged Harp Web (strictly C3-G4, blended deeply!)
      const lowWebTones = chordTonesInRange(ch, 50, 68, true); // D3..Ab4 — ONE FULL OCTAVE LOWER than D4!!
      const cycle5 = [0, 3, 1, 4, 2];
      let gSt = sIdx * 7;
      for (let st = 0; st < sl.steps; st++) {
        if (sl.role === 'act1' && sIdx === 4 && st >= 25) break;
        if (st === 13 || st === 26) { gSt++; continue; }
        const tHit = sl.t0 + st * stepSecBase + ((st % 2 === 1) ? stepSecBase * 0.12 : 0);
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        const m = lowWebTones[(cycle5[gSt % 5] + (Math.floor(gSt / 5) % 2)) % lowWebTones.length];
        gSt++;
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'submerged_web' });
        const acc = (st === 0) || (gSt % 5 === 1);
        const v = (acc ? (isClimax ? 0.86 : 0.76) : (isClimax ? 0.58 : 0.48)) * (isBuild ? (0.40 + 0.60 * (st / sl.steps)) : 1.0);
        const pan = Math.sin(gSt * 0.82) * 0.58;
        const [mL, mR] = renderDarkRosewoodMarimba(m, v, { pan, decaySec: acc ? 0.44 : 0.26, rng });
        mixAddStereo(ensL, ensR, Math.round(tHit * SR), mL, mR, 0.50);
        const [hL, hR] = renderSubmergedHarp(m, v * (acc ? 0.82 : 0.46), { pan: -pan * 0.82, decaySec: 1.25, cutoffHz: isClimax ? 2500 : 2100, rng });
        mixAddStereo(ensL, ensR, Math.round(tHit * SR), hL, hR, 0.44);
      }
      // Warm Felt Piano chord anchors on Beat 1 & Beat 5!
      [0, 16].forEach(st => {
        if (st >= sl.steps) return;
        const tHit = sl.t0 + st * stepSecBase;
        if (tHit >= sl.t0 + sl.dur - 0.02) return;
        ch.voicing.forEach((vm, vi) => {
          const [pL, pR] = renderWarmFeltPiano(vm, 0.95, isClimax ? 0.76 : 0.66, { warmth: 1.12, sustainSec: 1.7, rng });
          mixAddStereo(ensL, ensR, Math.round((tHit + vi * 0.016) * SR), pL, pR, 0.34);
        });
      });
    }
  }

  // Warm Tape Ping-Pong Delay on Blended Ensemble Bus (damped at 2.1kHz so echoes melt into warmth!)
  const [ensWetL, ensWetR] = applyTapePingPong(ensL, ensR, Math.round(3 * stepSecBase * SR), 0.42, 0.42, 2100);
  mixAddStereo(musicL, musicR, 0, ensWetL, ensWetR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, ensWetL, ensWetR, 0.56);

  // 5. Warm Deep Baritone Cello (strictly chest-register A2-E4 — blended inside the room, NEVER bright!)
  const renderLowStrings = (notes, { panBase = -0.10, gainMul = 1.0 } = {}) => {
    for (const note of notes) {
      const sl = slots[note.bar];
      const gridStep = sl.role === 'bastion_float' ? sl.stepSec : stepSecBase;
      const startSec = sl.t0 + note.step * gridStep;
      if (sl.role !== 'outro' && startSec >= sl.t0 + sl.dur - 0.015) continue;
      const durSec = Math.max(0.36, note.dur * gridStep);
      const isSusp = sl.role === 'bastion_float';
      const isOutro = sl.role === 'outro';
      const [cL, cR] = renderBaritoneCello(note.m, durSec, note.vel, {
        glideFrom: note.glideFrom, scoopSemis: note.scoop ?? 0,
        pan: isSusp ? (panBase * 0.5) : panBase,
        pressure: isSusp ? 0.46 : 0.56, attackSec: isSusp ? 0.22 : 0.16,
        releaseSec: isOutro ? 2.9 : 0.65, rng,
      });
      const idx = Math.round(startSec * SR);
      mixAddStereo(musicL, musicR, idx, cL, cR, (isSusp ? 0.80 : 0.66) * gainMul);
      mixAddStereo(revSendL, revSendR, idx, cL, cR, (isSusp ? 0.78 : 0.58) * gainMul);
    }
  };
  if (spec.baritoneCello) renderLowStrings(spec.baritoneCello, { panBase: spec.lowCelloOct ? -0.18 : -0.08, gainMul: 1.0 });
  if (spec.lowCelloOct) renderLowStrings(spec.lowCelloOct, { panBase: 0.20, gainMul: 0.78 });

  // 6. Warm Mid-Register Ritual-Node Accents (`28.367..29.417` -> E4, A4, B4, D5? Dropped an octave to E3-A3-B3-D4 / E4 warm Felt+Rosewood!)
  {
    const nodeSlotIdx = slots.length - 2;
    const nodePitches = [64, 69, 71, 74]; // Warm mid E4, A4, B4, D5 — felt-damped, never harsh!
    T_RITUAL_NODES.forEach((tNode, idx) => {
      const m = nodePitches[idx];
      pitchedEvents.push({ bar: nodeSlotIdx, step: idx * 3, m, layer: 'ritual_warm' });
      const [mL, mR] = renderDarkRosewoodMarimba(m, 0.86, { pan: (idx % 2 === 0 ? -0.34 : 0.34), decaySec: 0.46, rng });
      const [pL, pR] = renderWarmFeltPiano(m - 12, 0.55, 0.82, { warmth: 1.06, sustainSec: 1.3, rng });
      const nIdx = Math.round(tNode * SR);
      mixAddStereo(musicL, musicR, nIdx, mL, mR, 0.54);
      mixAddStereo(musicL, musicR, nIdx, pL, pR, 0.52);
      mixAddStereo(revSendL, revSendR, nIdx, pL, pR, 0.52);
    });
  }

  // 7. Dark Warm Tape Haze Pad
  const padState = t => {
    if (t < 0.8) return { gain: 0.08 * (t / 0.8), cutoff: 420 };
    if (t < T_DROP1) {
      const u = clamp((t - 0.8) / (T_DROP1 - 0.8), 0, 1);
      return { gain: spec.padGain * (0.35 + 0.65 * u), cutoff: 440 + 660 * u * u };
    }
    if (t < T_BASTION) return { gain: spec.padGain * 0.86, cutoff: 880 };
    if (t < spec.tInhale) return { gain: spec.padGain * 1.14, cutoff: 980 };
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: spec.padGain * (1.0 + 0.30 * u), cutoff: 980 + 540 * u * u };
    }
    if (t < T_VICTORY) {
      const cut = t > T_VICTORY - 0.07 ? clamp((T_VICTORY - t) / 0.07, 0, 1) : 1.0;
      return { gain: spec.padGain * 1.18 * cut, cutoff: 1220 };
    }
    return { gain: spec.padGain * 1.02 * Math.exp(-(t - T_VICTORY) / 1.8), cutoff: 820 };
  };
  const [padL, padR] = renderDarkTapePad(N, timeChord, padState, { rng });
  mixAddStereo(musicL, musicR, 0, padL, padR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, padL, padR, 0.48);

  // 8. Soft Warm Mid-Register Organic Droplets (strictly <= 2.4kHz, tucked gently into open drum pockets!)
  if (spec.droplets && spec.droplets !== 'none') {
    const rich = spec.droplets === 'dub_rich';
    for (let sIdx = 0; sIdx < slots.length - 1; sIdx++) {
      const sl = slots[sIdx], ch = slotChord(sIdx);
      const tones = chordTonesInRange(ch, 57, 74, true); // Warm A3..D5 only!
      if (tones.length < 3) continue;
      if (sl.role === 'bastion_inhale') continue;
      if (sl.role === 'void' || sl.role === 'intro_pre') {
        if (!rich) continue;
        [4, 10].forEach((st, k) => {
          const tHit = sl.t0 + st * sl.stepSec;
          if (tHit >= sl.t0 + sl.dur - 0.02) return;
          const [dL, dR] = synthWarmDroplet(tones[k % tones.length], 0.56, { bendSemis: 5, pan: k === 0 ? -0.58 : 0.58, rng });
          mixAddStereo(musicL, musicR, Math.round(tHit * SR), dL, dR, 0.58);
          mixAddStereo(revSendL, revSendR, Math.round(tHit * SR), dL, dR, 0.52);
        });
        continue;
      }
      const steps = sl.role === 'bastion_float'
        ? [4, 11]
        : (rich ? [5, 7, 11, 15] : (is74 ? [9, 21] : [7, 15]));
      steps.forEach((st, k) => {
        const gStep = sl.role === 'bastion_float' ? sl.stepSec : stepSecBase;
        const tHit = sl.t0 + st * gStep;
        if (tHit >= sl.t0 + sl.dur - 0.02) return;
        const m = tones[(k * 2 + sIdx) % tones.length];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'warm_droplet' });
        const [dL, dR] = synthWarmDroplet(m, rich ? 0.72 : 0.48, { bendSemis: k % 2 === 0 ? 6 : -4, pan: Math.sin(st + sIdx) * 0.65, rng });
        mixAddStereo(musicL, musicR, Math.round(tHit * SR), dL, dR, rich ? 0.66 : 0.44);
        mixAddStereo(revSendL, revSendR, Math.round(tHit * SR), dL, dR, 0.36);
      });
    }
  }

  // 9. TACTILE BROKEN-BEAT / JAZZ-TECH PERCUSSION ENGINE!
  for (let sIdx = 1; sIdx < slots.length - 1; sIdx++) {
    const sl = slots[sIdx], ch = slotChord(sIdx);
    const drums = tunedDrumMidis(ch);
    const exactT = st => sl.t0 + st * stepSecBase;
    const swungT = st => exactT(st) + ((st % 2 === 1) ? stepSecBase * (spec.mode === 'dub_sub_groove' ? 0.14 : 0.08) : 0);

    if (sl.role === 'bastion_float' || sl.role === 'intro_pre') continue;

    if (sl.role === 'intro_build') {
      const nSt = sl.steps;
      for (let st = Math.floor(nSt * 0.35); st < nSt - 1; st++) {
        const u = (st - nSt * 0.35) / (nSt * 0.65);
        mixAdd(drumDryL, drumDryR, Math.round(swungT(st) * SR), synthMicroHat(0.24 + 0.52 * u, { open: st % 4 === 2, rng }), null, 0.70, (st % 2 === 0 ? -0.24 : 0.24));
        if (st >= nSt - 6 && st % 2 === 0) {
          mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthHandDrum(st >= nSt - 2 ? drums.hi : drums.mid, 0.50 + 0.36 * u, { slap: st >= nSt - 2, rng }), null, 0.74, (st % 4 === 0 ? -0.28 : 0.28));
        }
      }
      for (const [stOff, v, p] of [[2, 0.70, 1], [1, 0.86, 2.5]]) {
        mixAdd(drumDryL, drumDryR, Math.round(exactT(nSt - stOff) * SR), synthRimSnap(v, { pitchSemis: p, rng }), null, 0.80, 0.12);
      }
      continue;
    }

    if (sl.role === 'bastion_inhale') {
      // Beatless across Beats 1-3 -> Clean Beat-4 Warden shatter crack + crisp tactile 3-hit pickup into Flash #4!
      const tW = exactT(12);
      kickTimes.push(tW); snareTimes.push(tW);
      mixAdd(drumDryL, drumDryR, Math.round(tW * SR), synthBrokenKick(0.96, { pitchSemis: -1, punch: 1.16 }), null, 0.96, 0);
      const [sL, sR] = synthJazzSnare(0.92, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tW * SR), sL, sR, 0.88);
      mixAddStereo(revSendL, revSendR, Math.round(tW * SR), sL, sR, 0.34);
      mixAdd(drumDryL, drumDryR, Math.round(exactT(13.75) * SR), synthRimSnap(0.82, { pitchSemis: 1, rng }), null, 0.84, -0.22);
      mixAdd(drumDryL, drumDryR, Math.round(exactT(14.5) * SR), synthHandDrum(drums.hi, 0.84, { slap: true, rng }), null, 0.86, 0.24);
      const [s2L, s2R] = synthJazzSnare(0.94, { tight: true, pitchSemis: 3.0, rng });
      mixAdd(drumDryL, drumDryR, Math.round(exactT(15.25) * SR), s2L, s2R, 0.88, 0);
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
      snPat = isNodesBar ? [[4, 1.00, 0], [8, 0.96, 1.5]] : [[4, 0.92, 0.5], [12, 0.90, 1.0], [20, 0.96, 0.0]];
      rimPat = isNodesBar ? [[2, 0.76, 1], [7, 0.82, 2]] : [[7, 0.82, 1.5], [14, 0.86, -0.5], [18, 0.76, 2.5], [24, 0.88, 1.0], [26, 0.74, 2.5]];
      hdPat = [[2, 'lo', 0.68, -0.35], [9, 'mid', 0.74, 0.32], [15, 'hi', 0.76, -0.28], [23, 'mid', 0.76, 0.36]];
    } else {
      const v = (sl.actIdx ?? 0) % 4;
      kPat = isNodesBar
        ? [[0, 1.04, 0], [3, 0.88, 0], [6, 0.92, 0]]
        : (v === 0 ? [[0, 1.06, 0], [3, 0.82, 0], [6, 0.86, 0], [10, 1.00, 0]]
         : v === 1 ? [[0, 1.06, 0], [6, 0.88, 0], [9, 0.80, -1], [11, 0.98, 0]]
         : v === 2 ? [[0, 1.06, 0], [3, 0.82, 0], [10, 0.98, 0], [14, 0.86, 1]]
         :           [[0, 1.06, 0], [5, 0.80, 0], [8, 0.96, 0], [13, 0.86, 0]]);
      snPat = isNodesBar ? [[4, 1.02, 0], [8, 0.96, 1.5]] : (v % 2 === 0 ? [[4, 0.96, 0.5], [12, 0.94, 1.0]] : [[4, 0.96, 0.5], [11, 0.88, 2.0], [14, 0.92, 0.0]]);
      rimPat = isNodesBar ? [[2, 0.78, 1], [7, 0.84, 2]] : [[2, 0.78, 2.0], [7, 0.88, 1.0], [9, 0.80, 3.0], [15, 0.84, 2.5]];
      hdPat = [[5, 'mid', 0.72, -0.36], [10, 'lo', 0.70, 0.30], [13, 'hi', 0.80, 0.38]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthBrokenKick(v * (isClimax ? 1.06 : 0.96), { pitchSemis: p, punch: isClimax ? 1.20 : 1.08 }), null, 0.98, 0);
    }
    for (const [st, v, p] of snPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      snareTimes.push(tS);
      const [sL, sR] = synthJazzSnare(v * (isClimax ? 1.04 : 0.94), { pitchSemis: p, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tS * SR), sL, sR, 0.88);
      mixAddStereo(revSendL, revSendR, Math.round(tS * SR), sL, sR, 0.16);
    }
    for (const [st, v, p] of rimPat) {
      if (st >= muteFrom) continue;
      const tR = swungT(st);
      if (tR >= sl.t0 + sl.dur) continue;
      mixAdd(drumDryL, drumDryR, Math.round(tR * SR), synthRimSnap(v * (isClimax ? 1.06 : 0.92), { pitchSemis: p, rng }), null, 0.80, (st % 2 === 0 ? -0.26 : 0.26));
    }
    for (const [st, which, v, pan] of hdPat) {
      if (st >= muteFrom) continue;
      const tH = swungT(st);
      if (tH >= sl.t0 + sl.dur) continue;
      const m = which === 'lo' ? drums.lo : (which === 'hi' ? drums.hi : drums.mid);
      mixAdd(drumDryL, drumDryR, Math.round(tH * SR), synthHandDrum(m, v * (isClimax ? 1.05 : 0.92), { slap: which === 'hi', rng }), null, 0.74, pan);
    }
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tHit = swungT(st);
      if (tHit >= sl.t0 + sl.dur) break;
      const isOff8 = st % 4 === 2, isOn8 = st % 4 === 0;
      const hv = isOff8 ? (isClimax ? 0.78 : 0.64) : (st % 2 === 1 ? 0.40 : 0.28);
      mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthMicroHat(hv, { open: isOff8 && (st % 8 === 6), rng }), null, 0.64, isOff8 ? 0.22 : -0.20);
      if ((isClimax || sIdx >= (is74 ? 3 : 5)) && (isOff8 || isOn8)) {
        mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthJazzRide((isOff8 ? 0.68 : 0.38) * (isClimax ? 1.06 : 0.82), { bell: isClimax && st === 0, rng }), null, 0.54, -0.28);
      }
    }

    if (isEndAct1) {
      const tEndSn = exactT(is74 ? 24 : 12);
      snareTimes.push(tEndSn);
      const [sL, sR] = synthJazzSnare(0.88, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEndSn * SR), sL, sR, 0.86);
      mixAddStereo(revSendL, revSendR, Math.round(tEndSn * SR), sL, sR, 0.44);
    }
    if (isNodesBar) {
      const startSt = is74 ? 9.5 : 10.0, endSt = is74 ? 13.8 : 15.75;
      for (let k = 0; k < 12; k++) {
        const u = k / 11;
        const tHit = exactT(lerp(startSt, endSt, Math.pow(u, 0.88)));
        if (tHit >= T_VICTORY - 0.01) break;
        const vel = lerp(0.76, 1.06, u);
        const [sL, sR] = synthJazzSnare(vel, { tight: true, pitchSemis: u * 5.0, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.86, (k % 2 === 0 ? -1 : 1) * (0.14 + 0.22 * u));
        if (k % 2 === 0) mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthRimSnap(vel * 0.82, { pitchSemis: u * 4.5, rng }), null, 0.64, (k % 4 === 0 ? 0.28 : -0.28));
      }
    }
  }

  const [dRoomL, dRoomR] = renderDarkHallReverb(drumDryL, drumDryR, { decay: 0.28, dampHz: 2400, preDelayMs: 3 });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = drumDryL[i] * 0.90 + Math.tanh(drumDryL[i] * 1.95) * 0.24 + dRoomL[i] * 0.14;
    drumR[i] = drumDryR[i] * 0.90 + Math.tanh(drumDryR[i] * 1.95) * 0.24 + dRoomR[i] * 0.14;
  }

  // 10. Colossal Warm Rubber Sub-Bass Track
  const subState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.38, gain: spec.subWeight, drive: 0.16 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.35 ? Math.exp(-dt * 2.1) * 0.60 : 0, gain: spec.subWeight, drive: 0.12 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.72, gain: spec.subWeight, drive: 0.20 + 0.22 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 6.5) * 0.74, gain: spec.subWeight, drive: 0.36 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 14.0) * 0.66, gain: spec.subWeight, drive: 0.10 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    let targetMidi = ch.bassMidi, glideSec = 0.030;
    if (spec.mode === 'dub_sub_groove' && stepF >= 13.0 && stepF < 14.8 && (sIdx % 2 === 0)) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.045;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.050;
    }
    return { targetMidi, glideSec, gate: isClimax ? 1.08 : 0.94, gain: spec.subWeight, drive: isClimax ? 0.56 : 0.32 };
  };
  const [subL, subR] = renderRubberSubTrack(N, timeChord, subState);

  // 11. Dark Cathedral Hall Reverb + Kick Sidechain Ducking
  const [revL, revR] = renderDarkHallReverb(revSendL, revSendR, { decay: 0.88, dampHz: 2550, preDelayMs: 26 });

  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.110 * SR), relS = Math.round(0.085 * SR), atk = Math.round(0.003 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.040 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.36 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.64 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.030 * SR))));
    }
  }

  // 12. Master Mix Bus (Warm Analog Tone, Clean Sanctus Outro Fade!)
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
    let sL = (musicL[i] + revL[i] * 0.58 + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + revR[i] * 0.58 + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    sL = (mid + side) * macroGain * outroGain;
    sR = (mid - side) * macroGain * outroGain;

    dcL.tick(sL); dcR.tick(sR);
    mixL[i] = dcL.hp; mixR[i] = dcR.hp;
  }

  // 13. Mastering Calibration (-9.4 dBFS pre-clip against Act III Climax)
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

  // 14. Automated Music-Theory Audit Gate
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
  const ids = vArg === 'all' ? ['e1', 'e2', 'e3', 'e4', 'e5'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderBlendedVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
