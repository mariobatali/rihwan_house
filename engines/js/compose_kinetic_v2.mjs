#!/usr/bin/env node
// New Kinetic Trailer Frame-Locked Composer — Built Directly Off Candidate 3 Fallback's Magic.
// Synced to `promo/5.0/TRAILER_KINETIC_TIMINGS.md` (36.567 s, 8 Inverted-Color Nuke Flashes + Dark Bastion Breather).
//
// Exact Timeline Lock (`154.5 BPM`, 1 bar = 1.5534 s, 2 bars = 3.1068 s):
//   - Intro Void + Blackout Build: 0.000s - 4.467s (0.850s sigil chime -> 2.500s blackout underwater sweep -> 4.467s drop!)
//   - Act I (6 bars, 4.467s - 13.787s):
//       Bar 0 (4.467s, 0ms err):   FLASH #1 (+2 kill nuke)     -> Am9 (2b)
//       Bar 2 (7.574s, 93ms):      FLASH #2 (V-slash nuke)     -> Cmaj9 (2b)
//       Bar 4 (10.681s, 14ms!):    FLASH #3 (grid-blast nuke)  -> Fmaj9 (2b)
//   - Act II Dark Bastion Breather (13.667s - 17.367s = 3.700 s):
//       13.667s - 15.510s: Dark Bastion fade-in -> floating Dm9 angelic choir & crystalline freeze
//       15.510s - 17.063s: Seamless Em7(0.5b) -> Gadd9(0.5b) glass-staircase climb into 16.983s Bastion Warden Kill!
//       17.063s - 17.367s: Crisp 0.30s reverse-suck & luminous B5 melody pickup hanging naked into Flash #4!
//   - Act III Double-Drop (8 bars, 17.367s - 29.794s):
//       Bar 0 (17.367s, 0ms err):  FLASH #4 (+3 multi-kill)    -> Am9 (2b)
//       Bar 2 (20.474s, 107ms):    FLASH #5 (Eclipse petals)   -> Cmaj9 (2b)
//       Bar 4 (23.581s, 14ms!):    FLASH #6 (High-Heat dome)   -> Abmaj7 Chromatic Mediant Lift (2b)!
//       Bar 6 (26.687s, 80ms):     FLASH #7 (Final Ritual)     -> Dm9/Fm(maj7)(1b) -> E7sus4(1b) + 4 exact Ritual Nodes!
//   - Victory Flash & Sanctus Outro:
//       29.817s (FLASH #8, 23ms!): Engine Victory Flash -> Sub-Impact Boom + Pure Glowing Am9 Sanctus Halo!
//       30.367s - 36.567s:         Drums/bass cut dead; ethereal halo fades smoothly by ~33.6s for 6.2s Victory Chimes!
//
// Usage:
//   node tools/music/compose_kinetic_v2.mjs --variant all
//   node tools/music/compose_kinetic_v2.mjs --variant v1,v2

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  makeChord,
  buildHarmonicChart,
  realizeThemeOnChart,
  chordTonesInRange,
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

// Exact trailer cue landmarks from TRAILER_KINETIC_TIMINGS.md
const T_SIGIL   = 0.850;
const T_BLACK   = 2.500;
const T_DROP1   = 4.467;  // Flash #1
const T_BASTION = 13.667; // Dark Bastion breather begins (no flash)
const T_BRIDGE  = 15.510; // Legacy 1-bar bridge for v1..v4 / m1..m4
const T_KILL_BW = 16.983; // Bastion Warden shatter (literally 1 beat = 0.384s before Flash #4!)
const T_DROP2   = 17.367; // Flash #4 (Post-Bastion Double-Drop!)
const T_RITUAL_NODES = [28.367, 28.733, 29.050, 29.417]; // Exact 4 Ritual Nodes!
const T_VICTORY = 29.817; // Flash #8 (Native Engine Victory Flash!)
const T_OUTRO   = 30.367; // Title Outro cut

// Single constant Breakcore Heaven tempo locked to all 8 flashes!
const BPM = 154.5;
const BAR_SEC = 240.0 / BPM;     // 1.553398 s (2 bars = 3.1068 s!)
const STEP_SEC = BAR_SEC / 16;   // 0.097087 s
// Clean zero-warp Bastion inhale starts EXACTLY 1 full bar before Flash #4 so Beat 4 lands at 16.979s (4ms from 16.983s Warden kill!)
const T_BRIDGE_CLEAN = T_DROP2 - BAR_SEC; // 15.8136 s

// Discrete timeline slots (each slot has exact startSec, durationSec, barLen, chord index, section role)
// Slot 0:  Intro Void (0.000 - 1.360s, free void)
// Slot 1:  Underwater Blackout Build Bar A (1.360 - 2.913s)
// Slot 2:  Underwater Blackout Build Bar B (2.913 - 4.467s -> lands 0ms on Flash #1!)
// Slot 3..8:  Act I — 6 bars (4.467 - 13.787s; cut cleanly to Bastion at 13.667s)
// Slot 9:  Bastion Suspension Bar (13.667 - 15.510s = 1.843s spacious floating freeze!)
// Slot 10: Bastion Glass Bridge Bar (15.510 - 17.063s = 1 full bar Em7->Gadd9 climb!)
//          [17.063 - 17.367s = 0.304s crisp reverse-suck & luminous B5 pickup breath!]
// Slot 11..18: Act III Double-Drop — 8 bars (17.367 - 29.794s -> lands 23ms on Flash #8 Victory!)
// Slot 19: Victory Halo & Sanctus Outro (29.817 - 36.570s)
const SLOTS = [
  { id: 0,  t0: 0.000,               dur: T_DROP1 - 2 * BAR_SEC, role: 'void' },
  { id: 1,  t0: T_DROP1 - 2*BAR_SEC, dur: BAR_SEC,               role: 'intro_build_1' },
  { id: 2,  t0: T_DROP1 - BAR_SEC,   dur: BAR_SEC,               role: 'intro_build_2' },
  // Act I: 6 bars = 3 x 2-bar chords synced to Flashes #1, #2, #3!
  { id: 3,  t0: T_DROP1 + 0*BAR_SEC, dur: BAR_SEC,               role: 'act1', actBar: 0 },
  { id: 4,  t0: T_DROP1 + 1*BAR_SEC, dur: BAR_SEC,               role: 'act1', actBar: 1 },
  { id: 5,  t0: T_DROP1 + 2*BAR_SEC, dur: BAR_SEC,               role: 'act1', actBar: 2 }, // Flash #2 (7.667s)
  { id: 6,  t0: T_DROP1 + 3*BAR_SEC, dur: BAR_SEC,               role: 'act1', actBar: 3 },
  { id: 7,  t0: T_DROP1 + 4*BAR_SEC, dur: BAR_SEC,               role: 'act1', actBar: 4 }, // Flash #3 (10.667s)
  { id: 8,  t0: T_DROP1 + 5*BAR_SEC, dur: T_BASTION - (T_DROP1 + 5*BAR_SEC), role: 'act1', actBar: 5 },
  // Act II: Dark Bastion Suspension & Seamless Glass Bridge (13.667 - 17.367s)
  { id: 9,  t0: T_BASTION,           dur: T_BRIDGE - T_BASTION,  role: 'bastion_susp' },
  { id: 10, t0: T_BRIDGE,            dur: BAR_SEC,               role: 'bastion_bridge' },
  // Act III: 8 bars = 4 x 2-bar chords synced to Flashes #4, #5, #6, #7 -> Victory Flash #8!
  { id: 11, t0: T_DROP2 + 0*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 0 }, // Flash #4 (17.367s)
  { id: 12, t0: T_DROP2 + 1*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 1 },
  { id: 13, t0: T_DROP2 + 2*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 2 }, // Flash #5 Eclipse (20.367s)
  { id: 14, t0: T_DROP2 + 3*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 3 },
  { id: 15, t0: T_DROP2 + 4*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 4 }, // Flash #6 Dome (23.567s)
  { id: 16, t0: T_DROP2 + 5*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 5 },
  { id: 17, t0: T_DROP2 + 6*BAR_SEC, dur: BAR_SEC,               role: 'act3', actBar: 6 }, // Flash #7 Ritual (26.767s)
  { id: 18, t0: T_DROP2 + 7*BAR_SEC, dur: T_VICTORY - (T_DROP2 + 7*BAR_SEC), role: 'act3', actBar: 7 }, // 4 Nodes -> Flash #8!
  // Sanctus Victory Halo
  { id: 19, t0: T_VICTORY,           dur: TARGET_DURATION - T_VICTORY, role: 'outro' },
];

// Zero-warp clean Bastion layout (used by N1..N4):
//   - Slot 8 plays strictly at unwarped BAR_SEC and exhales cleanly at 13.667s
//   - Slot 9 (13.667s - 15.814s = 2.147s): 100% BEATLESS floating dark Bastion rubato
//   - Slot 10 (15.814s - 17.367s = exact 1.553s BAR_SEC): calm 3-beat harmonic inhale -> Beat 4 (16.979s, 4ms from Warden kill!) sharp pickup -> 0ms into Flash #4!
const SLOTS_CLEAN = SLOTS.map(sl => {
  if (sl.id === 9)  return { id: 9,  t0: T_BASTION,      dur: T_BRIDGE_CLEAN - T_BASTION, role: 'bastion_float' };
  if (sl.id === 10) return { id: 10, t0: T_BRIDGE_CLEAN, dur: BAR_SEC,                    role: 'bastion_inhale' };
  return { ...sl };
});

// Map any time t (sec) -> active slot index
function slotAtTimeIn(slots, t) {
  for (let i = slots.length - 1; i >= 0; i--) {
    if (t >= slots[i].t0) return i;
  }
  return 0;
}
function slotAtTime(t) { return slotAtTimeIn(SLOTS, t); }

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
const mtof = (m, detuneCents = 0) => 440 * Math.pow(2, (m - 69 + detuneCents / 100) / 12);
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
    const g = Math.tan(Math.PI * clamp(fc, 12, SR * 0.44) / SR);
    this.k = 1 / Math.max(0.12, q);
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

// ---------------------------------------------------------------- Candidate 3 Fallback Magic Instruments

function renderDreamPluck(midi, vel = 0.80, { pan = 0, brightness = 1.02, decaySec = 0.85, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((decaySec * 2.3) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const harmonics = [
    { k: 1, amp: 1.00, tau: decaySec * 1.00 },
    { k: 2, amp: 0.52, tau: decaySec * 0.64 },
    { k: 3, amp: 0.24, tau: decaySec * 0.40 },
    { k: 4, amp: 0.11, tau: decaySec * 0.26 },
    { k: 5, amp: 0.05, tau: decaySec * 0.16 },
  ];
  const ph1 = harmonics.map(() => rng() * TAU);
  const ph2 = harmonics.map(() => rng() * TAU);
  const det = Math.pow(2, 3.2 / 1200);
  const pluckF = new SVF(clamp(2600 * brightness, 1600, 5600), 1.3);
  const lp = new SVF(clamp(5400 * brightness, 2400, 8600), 0.7);
  const atkN = Math.round(0.0022 * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    let s1 = 0, s2 = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const hm = harmonics[h];
      if (f0 * hm.k > SR * 0.43) continue;
      const e = hm.amp * Math.exp(-t / hm.tau);
      s1 += Math.sin(ph1[h]) * e;
      s2 += Math.sin(ph2[h]) * e;
      const inc = (TAU * f0 * hm.k) / SR;
      ph1[h] += inc; ph2[h] += inc * det;
    }
    const click = t < 0.008 ? pluckF.tick(rng() * 2 - 1) * Math.exp(-t / 0.002) * 0.22 : 0;
    const y = lp.tick((s1 + s2) * 0.22 + click) * atk * vel;
    const spread = (s1 - s2) * 0.06 * atk * vel;
    outL[i] = y * pL + spread;
    outR[i] = y * pR - spread;
  }
  return [outL, outR];
}

function renderFeltPianoNote(midi, durSec, vel = 0.8, { brightness = 0.96, sustainSec = 1.45, grit = 0.10, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const B = 0.00018;
  const partials = [
    { k: 1, amp: 1.00, decayMul: 1.00 }, { k: 2, amp: 0.48, decayMul: 0.72 },
    { k: 3, amp: 0.26, decayMul: 0.52 }, { k: 4, amp: 0.14, decayMul: 0.36 },
    { k: 5, amp: 0.075, decayMul: 0.25 }, { k: 6, amp: 0.036, decayMul: 0.18 },
  ];
  const baseTau = clamp(2.55 * Math.pow(60 / Math.max(36, midi), 0.70), 0.8, 3.4);
  const velBright = (0.45 + 0.55 * vel) * brightness;
  const detuneRatio = Math.pow(2, 1.4 / 1200);
  const ph1 = partials.map(() => rng() * TAU), ph2 = partials.map(() => rng() * TAU);
  const wowPh = rng() * TAU;
  const hammerF = new SVF(clamp(160 + (midi - 48) * 8, 130, 500), 1.4);
  const body1 = new SVF(240, 1.8), body2 = new SVF(560, 1.6);
  const toneLP = new SVF(clamp((1200 + 2900 * velBright) * Math.pow(69 / Math.max(45, midi), 0.35), 900, 5800), 0.65);
  const [pL, pR] = panGains(clamp((midi - 62) / 26, -0.46, 0.46));
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.20, sustainSec * 0.44);
  const atkN = Math.round(0.0045 * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    const wow = 1 + 0.0012 * Math.sin(TAU * 0.40 * t + wowPh);
    let s1 = 0, s2 = 0;
    for (let j = 0; j < partials.length; j++) {
      const p = partials[j];
      const freqHz = f0 * p.k * Math.sqrt(1 + B * p.k * p.k) * wow;
      if (freqHz > SR * 0.42) continue;
      const inc = (TAU * freqHz) / SR;
      const pW = j === 0 ? 1.0 : Math.pow(velBright, 0.46 * j);
      const env = Math.exp(-t / (baseTau * p.decayMul));
      s1 += Math.sin(ph1[j]) * p.amp * pW * env;
      s2 += Math.sin(ph2[j]) * p.amp * pW * env;
      ph1[j] += inc; ph2[j] += inc * detuneRatio;
    }
    let hammer = 0;
    if (t < 0.028) {
      const hEnv = Math.exp(-t / 0.0055) * (1 - Math.exp(-t / 0.0008));
      hammer = hammerF.tick((rng() * 2 - 1) * 0.55 + Math.sin(TAU * 142 * t) * 0.45) * hEnv * (0.34 + 0.38 * vel);
    }
    const core = (s1 * 0.54 + s2 * 0.46) * 0.46 + hammer;
    body1.tick(core); body2.tick(core);
    let woody = core + body1.bp * 0.18 + body2.bp * 0.13;
    if (grit > 0) woody = Math.tanh(woody * (1 + grit * 1.3)) / (1 + grit * 0.35);
    const dry = toneLP.tick(woody) * atk * rel * vel;
    const spread = (s1 - s2) * 0.08 * atk * rel * vel;
    outL[i] = dry * pL + spread;
    outR[i] = dry * pR - spread;
  }
  return [outL, outR];
}

function renderRhodesDreamNote(midi, durSec, vel = 0.82, { brightness = 1.0, sustainSec = 1.35, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let p1 = rng() * TAU, p2 = rng() * TAU, p3 = rng() * TAU, pt = rng() * TAU;
  const tremPh = rng() * TAU;
  const lp = new SVF(clamp(3200 * brightness, 1800, 6200), 0.72);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.22, sustainSec * 0.45), atkN = Math.round(0.004 * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    p1 += (TAU * f0) / SR; p2 += (TAU * f0 * 2.0) / SR; p3 += (TAU * f0 * 3.0) / SR;
    pt += (TAU * Math.min(SR * 0.42, f0 * 7.0)) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 1.85) + 0.24 * Math.sin(p2) * Math.exp(-t / 0.55) * (0.6 + 0.5 * vel) + 0.08 * Math.sin(p3) * Math.exp(-t / 0.25) * vel;
    const tine = Math.sin(pt) * Math.exp(-t / 0.042) * 0.16 * brightness * vel;
    const warm = Math.tanh(lp.tick(body + tine) * (1.28 + 0.45 * vel)) * atk * rel * vel * 0.54;
    const [gL, gR] = panGains(0.36 * Math.sin(TAU * 5.0 * t + tremPh));
    outL[i] = warm * gL; outR[i] = warm * gR;
  }
  return [outL, outR];
}

function renderSupersawPluckNote(midi, durSec, vel = 0.85, { brightness = 1.0, sustainSec = 0.55, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const dets = [-20, -12, -5, 0, 5.5, 12.5, 20.5];
  const ph = dets.map(() => rng());
  const lpL = new SVF(4200, 1.32), lpR = new SVF(4200, 1.32), hp = new SVF(220, 0.707);
  const atkN = Math.round(0.003 * SR), relStart = Math.round(durSec * SR), relTau = Math.max(0.10, sustainSec * 0.36);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    const env = atk * (0.30 + 0.70 * Math.exp(-t / 0.34)) * rel;
    if ((i & 15) === 0) {
      const cut = clamp((950 + 4800 * Math.exp(-t / 0.095) * vel) * brightness, 650, 9200);
      lpL.set(cut, 1.32); lpR.set(cut * 1.04, 1.32);
    }
    let sL = 0, sR = 0;
    for (let v = 0; v < 7; v++) {
      const dt = (f0 * Math.pow(2, dets[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const w = v / 6;
      sL += saw * (1 - w) * 0.24; sR += saw * w * 0.24;
    }
    const yL = lpL.tick(sL), yR = lpR.tick(sR);
    hp.tick((yL + yR) * 0.5);
    const side = (yL - yR) * 0.62;
    const base = Math.tanh(hp.hp * 1.35) * env * vel * 0.54;
    outL[i] = base + side * env * vel * 0.34;
    outR[i] = base - side * env * vel * 0.34;
  }
  return [outL, outR];
}

function renderEtherealFluteNote(midi, durSec, vel = 0.82, { glideFrom = null, brightness = 1.0, releaseSec = 0.42, pan = -0.18, rng } = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fTarget = mtof(midi), fStart = glideFrom !== null ? mtof(glideFrom) : fTarget;
  const glideTau = glideFrom !== null ? 0.042 : 0.001;
  let ph = rng() * TAU;
  const vibPh = rng() * TAU;
  const chiffBP = new SVF(clamp(fTarget * 2.2, 1600, 4800), 1.6);
  const airBP = new SVF(clamp(fTarget * 1.5, 1100, 3800), 1.1);
  const lp = new SVF(clamp(4400 * brightness, 2400, 6800), 0.7), hp = new SVF(260, 0.707);
  const atkN = Math.round(0.038 * SR), relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));
  const [pL, pR] = panGains(pan);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    const vibOn = clamp((t - 0.09) / 0.18, 0, 1);
    const f = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau)) * Math.pow(2, (Math.sin(TAU * 5.3 * t + vibPh) * 12.5 * vibOn) / 1200);
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * 0.84 + Math.sin(2 * ph) * 0.24 * (0.7 + 0.3 * vel) + Math.sin(3 * ph) * 0.07;
    const chiff = (t < 0.068 ? Math.sin(clamp(t / 0.068, 0, 1) * Math.PI) : 0) * chiffBP.tick(rng() * 2 - 1) * 0.32;
    const air = airBP.tick(rng() * 2 - 1) * 0.07;
    hp.tick(lp.tick(body + chiff + air));
    const y = Math.tanh(hp.hp * 1.15) * env * vel * 0.58;
    const stAir = (chiff + air) * 0.14 * env * vel;
    outL[i] = y * pL + stAir; outR[i] = y * pR - stAir;
  }
  return [outL, outR];
}

function renderBowedStringNote(midi, durSec, vel = 0.85, {
  glideFrom = null, pan = 0, brightness = 1.0, pressure = 0.55,
  attackSec = 0.11, releaseSec = 0.45, rng,
} = {}) {
  const isCello = midi < 62;
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fTarget = mtof(midi), fStart = glideFrom !== null ? mtof(glideFrom) : fTarget;
  const glideTau = glideFrom !== null ? 0.060 : 0.001;
  const detunes = [-10.5, -4.0, 0.0, 4.2, 10.8];
  const ph = detunes.map(() => rng() * TAU);
  const vibPhase = rng() * TAU, vibRate = isCello ? 4.8 : 5.3;
  const vibDepth = (isCello ? 9.0 : 11.0) * (0.75 + 0.5 * pressure);
  const f1 = new SVF(isCello ? 195 : 295, 1.85), f2 = new SVF(isCello ? 450 : 650, 2.0), f3 = new SVF(isCello ? 1050 : 2050, 1.8);
  const rosinBP = new SVF(isCello ? 1750 : 2850, 1.6);
  const topLP = new SVF((isCello ? 2100 + 1300 * pressure : 2900 + 1800 * pressure) * brightness, 0.65);
  const bodyHP = new SVF(isCello ? 70 : 175, 0.707);
  const [pL, pR] = panGains(pan);
  const atkN = Math.max(1, Math.round(attackSec * SR)), relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));
  const panW = [0.84, 0.66, 0.50, 0.34, 0.16];

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    const swell = 0.84 + 0.22 * Math.sin(Math.min(1, t / Math.max(0.15, durSec)) * Math.PI);
    const vibOn = clamp((t - 0.14) / 0.25, 0, 1);
    const fNow = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau)) * Math.pow(2, (Math.sin(TAU * vibRate * t + vibPhase) * vibDepth * vibOn * vibOn) / 1200);
    let sumL = 0, sumR = 0;
    const sawAmt = 0.52 + 0.30 * pressure;
    for (let v = 0; v < 5; v++) {
      const dt = (fNow * Math.pow(2, detunes[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const voice = (((2 * ph[v] - 1) - polyblep(ph[v], dt)) * sawAmt + Math.sin(TAU * ph[v]) * (1 - sawAmt)) * 0.22;
      sumL += voice * panW[v]; sumR += voice * (1 - panW[v]);
    }
    const mono = (sumL + sumR) * 0.5, stereoDiff = (sumL - sumR) * 0.80;
    const rosin = rosinBP.tick(rng() * 2 - 1) * ((glideFrom === null && t < 0.13 ? Math.sin(clamp(t / 0.13, 0, 1) * Math.PI) * 0.12 : 0) + 0.04 * pressure);
    f1.tick(mono); f2.tick(mono); f3.tick(mono);
    let body = mono * 0.50 + f1.bp * 0.46 + f2.bp * 0.36 + f3.bp * (0.18 + 0.16 * pressure) + rosin;
    if (pressure > 0.3) body = Math.tanh(body * (1 + pressure * 1.1));
    bodyHP.tick(body);
    const sig = topLP.tick(bodyHP.hp) * env * swell * vel * 0.56;
    outL[i] = sig * pL + stereoDiff * env * vel * 0.26;
    outR[i] = sig * pR - stereoDiff * env * vel * 0.26;
  }
  return [outL, outR];
}

function renderAngelicChoirVoice(midi, durSec, vel = 0.8, { vowelMorph = 0.85, pan = 0, attackSec = 0.24, releaseSec = 0.65, rng } = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const f0 = mtof(midi);
  const detunes = [-13, -6.5, -1.8, 2.1, 7.0, 13.5];
  const ph = detunes.map(() => rng()), vibPh = detunes.map(() => rng() * TAU);
  const fm1 = new SVF(340, 3.5), fm2 = new SVF(880, 4.0), fm3 = new SVF(2550, 3.6);
  const airBP = new SVF(3200, 0.9), topLP = new SVF(4400, 0.7), hp = new SVF(190, 0.707);
  const atkN = Math.max(1, Math.round(attackSec * SR)), relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    if ((i & 31) === 0) {
      const m = clamp(Math.sin(clamp(t / Math.max(0.25, durSec), 0, 1) * Math.PI) * vowelMorph, 0, 1);
      fm1.set(lerp(330, 650, m), 3.4); fm2.set(lerp(860, 1220, m), 3.7); fm3.set(lerp(2500, 2800, m), 3.4);
    }
    let sL = 0, sR = 0;
    for (let v = 0; v < 6; v++) {
      const vib = Math.sin(TAU * (4.6 + v * 0.19) * t + vibPh[v]) * 10.5;
      const dt = (f0 * Math.pow(2, (detunes[v] + vib) / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const glot = ((2 * ph[v] - 1) - polyblep(ph[v], dt)) * 0.65 + Math.sin(TAU * ph[v]) * 0.35;
      const w = v / 5;
      sL += glot * (1 - w) * 0.34; sR += glot * w * 0.34;
    }
    const mono = (sL + sR) * 0.5;
    const src = mono + airBP.tick(rng() * 2 - 1) * 0.12;
    fm1.tick(src); fm2.tick(src); fm3.tick(src);
    hp.tick(topLP.tick(fm1.bp * 0.56 + fm2.bp * 0.38 + fm3.bp * 0.18 + mono * 0.10));
    const sig = hp.hp * env * vel * 0.74;
    const side = (sL - sR) * 0.14 * env * vel;
    outL[i] = sig * pL + side; outR[i] = sig * pR - side;
  }
  return [outL, outR];
}

function renderHeavenPadTrack(N, timeChordFn, padStateFn, { rng } = {}) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const dets = [-14, -5.5, 0, 5.8, 14.5];
  const ph = Array.from({ length: 4 }, () => dets.map(() => rng()));
  const airPh = Array.from({ length: 4 }, () => rng());
  const curFreq = new Float64Array(4);
  const initCh = timeChordFn(0);
  for (let v = 0; v < 4; v++) curFreq[v] = mtof(initCh.voicing[v % initCh.voicing.length]);
  const lpL = new SVF(1200, 0.75), lpR = new SVF(1200, 0.75), hpL = new SVF(220, 0.707), hpR = new SVF(220, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = padStateFn(t);
    if (st.gain <= 0.0005) continue;
    if ((i & 31) === 0) { lpL.set(st.cutoff, 0.74 + 0.25 * st.grit); lpR.set(st.cutoff * 1.04, 0.74 + 0.25 * st.grit); }
    let sL = 0, sR = 0;
    for (let v = 0; v < 4; v++) {
      const targetF = mtof(ch.voicing[v % ch.voicing.length]);
      curFreq[v] += (targetF - curFreq[v]) * 0.00055;
      const f = curFreq[v];
      let vL = 0, vR = 0;
      for (let d = 0; d < 5; d++) {
        const dt = (f * Math.pow(2, dets[d] / 1200)) / SR;
        ph[v][d] = (ph[v][d] + dt) % 1;
        const saw = (2 * ph[v][d] - 1) - polyblep(ph[v][d], dt);
        const tri = 1 - 4 * Math.abs(ph[v][d] - 0.5);
        const w = saw * (0.58 + 0.25 * st.grit) + tri * (0.42 - 0.25 * st.grit);
        const pw = d / 4;
        vL += w * (1 - pw) * 0.24; vR += w * pw * 0.24;
      }
      if (v >= 2) {
        airPh[v] = (airPh[v] + (f * 2.0) / SR) % 1;
        const sh = Math.sin(TAU * airPh[v]) * 0.16 * st.air;
        vL += sh; vR += sh;
      }
      sL += vL; sR += vR;
    }
    hpL.tick(lpL.tick(Math.tanh(sL * (0.52 + 0.45 * st.grit))));
    hpR.tick(lpR.tick(Math.tanh(sR * (0.52 + 0.45 * st.grit))));
    outL[i] = hpL.hp * st.gain; outR[i] = hpR.hp * st.gain;
  }
  return [outL, outR];
}

function renderGlidingBassTrack(N, timeChordFn, bassStateFn, { rng } = {}) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let phSub = 0, phR1 = rng(), phR2 = rng(), phR3 = rng();
  let curMidi = timeChordFn(0).bassMidi;
  const subLP = new SVF(190, 0.72), reeseHP = new SVF(112, 0.707), reeseLP = new SVF(480, 0.90), reeseNotch = new SVF(340, 1.3);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = bassStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const fSub = mtof(curMidi);
    phSub = (phSub + fSub / SR) % 1;
    const satSub = Math.tanh((Math.sin(TAU * phSub) + (0.14 + 0.16 * st.drive) * Math.sin(TAU * 2 * phSub)) * (1.15 + 1.25 * st.drive));
    if ((i & 31) === 0) subLP.set(145 + 150 * st.drive, 0.72);
    const sub = subLP.tick(satSub) * st.subGate * st.subGain;

    let rL = 0, rR = 0;
    if (st.reeseAmt > 0.002) {
      const fOct = fSub * 2.0, sp = 11 + 8 * st.drive;
      const dt1 = (fOct * Math.pow(2, -sp / 1200)) / SR, dt2 = fOct / SR, dt3 = (fOct * Math.pow(2, sp / 1200)) / SR;
      phR1 = (phR1 + dt1) % 1; phR2 = (phR2 + dt2) % 1; phR3 = (phR3 + dt3) % 1;
      const s1 = (2 * phR1 - 1) - polyblep(phR1, dt1), s2 = (2 * phR2 - 1) - polyblep(phR2, dt2), s3 = (2 * phR3 - 1) - polyblep(phR3, dt3);
      const monoR = (s1 + s2 + s3) * 0.33, sideR = (s1 - s3) * 0.36;
      if ((i & 31) === 0) reeseLP.set(340 + 760 * st.reeseBright, 0.92);
      reeseHP.tick(monoR);
      const lpR = reeseLP.tick(Math.tanh(reeseHP.hp * (1.5 + 1.4 * st.drive)));
      reeseNotch.tick(lpR);
      const carved = lpR - reeseNotch.bp * 0.36;
      rL = (carved + sideR * 0.44) * st.reeseAmt;
      rR = (carved - sideR * 0.44) * st.reeseAmt;
    }
    outL[i] = sub + rL; outR[i] = sub + rR;
  }
  return [outL, outR];
}

function renderAbyssalDrone(N, rng) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const notes = [33, 40, 45, 52, 57, 64], amps = [0.58, 0.30, 0.24, 0.16, 0.12, 0.08];
  const ph1 = notes.map(() => rng() * TAU), ph2 = notes.map(() => rng() * TAU);
  const lpL = new SVF(300, 1.05), lpR = new SVF(320, 1.05);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 0, cut = 260;
    if (t < T_DROP1 + 0.08) {
      // Dark Villager void across 0..2.5s title/portal -> swells darkly across 2.5..4.467s blackout!
      const fIn = clamp(t / 0.20, 0, 1);
      const gasp = t > T_DROP1 - 0.08 ? clamp((T_DROP1 - t) / 0.08, 0, 1) : 1.0;
      const swell = t < T_BLACK ? (0.62 + 0.18 * (t / T_BLACK)) : (0.80 + 0.45 * Math.pow((t - T_BLACK) / (T_DROP1 - T_BLACK), 1.5));
      env = fIn * gasp * swell;
      cut = t < T_BLACK ? (220 + 180 * (t / T_BLACK)) : (400 * Math.pow(9.0, clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1)));
    } else if (t >= T_VICTORY && t < 35.2) {
      // Pure Sanctus void halo blooming at 29.817s Victory Flash -> clearing gracefully by ~33.6s for Victory Chimes!
      const dt = t - T_VICTORY;
      env = Math.exp(-dt / 1.55) * clamp(dt / 0.03, 0, 1) * 0.64;
      cut = 1480 * Math.exp(-dt / 2.0) + 240;
    }
    if (env <= 0.0002) continue;
    if ((i & 31) === 0) {
      const wob = 1 + 0.16 * Math.sin(TAU * 0.45 * t);
      lpL.set(cut * wob, 1.0); lpR.set(cut * (2 - wob) * 1.05, 1.0);
    }
    let sL = 0, sR = 0;
    for (let k = 0; k < notes.length; k++) {
      const f = mtof(notes[k]);
      const drift = 1 + 0.0016 * Math.sin(TAU * (0.25 + k * 0.08) * t + k);
      ph1[k] += (TAU * f * drift) / SR;
      ph2[k] += (TAU * f * (2 - drift) * Math.pow(2, 4.8 / 1200)) / SR;
      sL += Math.sin(ph1[k]) * amps[k]; sR += Math.sin(ph2[k]) * amps[k];
    }
    outL[i] = lpL.tick(Math.tanh(sL * 1.25)) * env * 0.46;
    outR[i] = lpR.tick(Math.tanh(sR * 1.25)) * env * 0.46;
  }
  return [outL, outR];
}

function renderReverseHarmonicSuck(chord, durSec = 1.45, gain = 0.78, rng) {
  const revN = Math.round((durSec + 0.35) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  chord.voicing.forEach((m, idx) => {
    const [pL, pR] = renderDreamPluck(m + 12, 0.72, { brightness: 1.15, decaySec: 0.9, rng });
    mixAddStereo(dryL, dryR, Math.round(idx * 0.008 * SR), pL, pR, 0.38);
  });
  const [cL, cR] = renderAngelicChoirVoice(chord.voicing[chord.voicing.length - 1], 0.45, 0.78, {
    vowelMorph: 1.0, attackSec: 0.05, releaseSec: 0.8, rng,
  });
  mixAddStereo(dryL, dryR, 0, cL, cR, 0.48);
  const [wetL, wetR] = renderCathedralReverb(dryL, dryR, { decay: 0.88, dampHz: 4800, preDelayMs: 12 });
  const outN = Math.round(durSec * SR);
  const outL = new Float32Array(outN), outR = new Float32Array(outN);
  for (let i = 0; i < outN; i++) {
    const u = i / outN;
    const srcIdx = Math.min(revN - 1, outN - 1 - i + Math.round(0.08 * SR));
    const env = Math.pow(u, 2.25) * (u > 0.96 ? clamp((1 - u) / 0.04, 0, 1) : 1.0);
    outL[i] = wetL[srcIdx] * env * gain;
    outR[i] = wetR[srcIdx] * env * gain;
  }
  return [outL, outR];
}

function renderImpactBoom(midi = 33, durSec = 1.9, vel = 0.92, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0, ph5 = 0;
  const hitLP = new SVF(1800, 0.8), washBP = new SVF(760, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.9 * Math.exp(-t / 0.042));
    ph += (TAU * f) / SR; ph5 += (TAU * f * 1.5) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.56) * (1 - Math.exp(-t / 0.0025));
    const fifth = Math.sin(ph5) * Math.exp(-t / 0.32) * 0.22;
    const noise = hitLP.tick(rng() * 2 - 1) * Math.exp(-t / 0.06) * 0.42;
    const wash = washBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.40) * 0.16;
    const mono = Math.tanh((sub + fifth + noise) * 1.32) * vel * 0.84;
    outL[i] = mono + wash * vel; outR[i] = mono - wash * vel;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- Tightened Candidate 3 Think/Amen Percussion Kit

function synthAmenKick(vel = 1.0, { pitchSemis = 0, punch = 1.12 } = {}) {
  const N = Math.round(0.18 * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = (50 + (135 * punch) * Math.exp(-t / 0.011) + 24 * Math.exp(-t / 0.038)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / 0.058) * (1 - Math.exp(-t / 0.0006));
    const click = Math.sin(TAU * 2350 * pMul * t) * Math.exp(-t / 0.0020) * 0.36 * punch;
    out[i] = Math.tanh((body + click) * 1.82) * vel * 0.94;
  }
  return out;
}

function synthAmenSnare(vel = 1.0, { ghost = false, pitchSemis = 0, tight = false, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const dur = tight ? 0.058 : (ghost ? 0.072 : 0.145);
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const wireBP = new SVF(clamp((ghost ? 4100 : 4700) * pMul, 1900, 11500), 0.95);
  const wireHP = new SVF(1750, 0.707);
  const crackBP = new SVF(clamp(2600 * pMul, 1200, 8000), 1.85);
  const bodyHP = new SVF(145, 0.707);
  let ph1 = 0, ph2 = 0;

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f1 = (242 + 105 * Math.exp(-t / 0.006)) * pMul;
    const f2 = (465 + 60 * Math.exp(-t / 0.008)) * pMul;
    ph1 += (TAU * f1) / SR; ph2 += (TAU * f2) / SR;
    const shell = (Math.sin(ph1) * 0.74 + Math.sin(ph2) * 0.36) * Math.exp(-t / (tight ? 0.014 : (ghost ? 0.017 : 0.030)));
    const n = rng() * 2 - 1;
    wireHP.tick(n); wireBP.tick(wireHP.hp); crackBP.tick(n);
    const wireTau = tight ? 0.016 : (ghost ? 0.021 : 0.048);
    const wires = (wireBP.bp * 0.95 + crackBP.bp * (0.55 + Math.exp(-t / 0.0035) * 0.45)) * Math.exp(-t / wireTau);
    const stereoFizz = (rng() * 2 - 1) * Math.exp(-t / (wireTau * 0.6)) * (ghost ? 0.04 : 0.11);
    bodyHP.tick(shell * 0.86 + wires * 0.96);
    const mono = Math.tanh(bodyHP.hp * 1.56) * Math.min(1, t / 0.0005);
    const g = vel * (tight ? 0.84 : (ghost ? 0.56 : 0.94));
    outL[i] = (mono + stereoFizz) * g; outR[i] = (mono - stereoFizz) * g;
  }
  return [outL, outR];
}

function synthThinkShuffle(vel = 0.65, { accent = false, rng } = {}) {
  const N = Math.round((accent ? 0.056 : 0.036) * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(3600, 1.7), bp2 = new SVF(7200, 1.4), hp = new SVF(1800, 0.707);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    pink = 0.48 * pink + 0.52 * w;
    bp1.tick(pink); bp2.tick(0.40 * pink + 0.60 * w);
    hp.tick(bp1.bp * 0.62 + bp2.bp * 0.95);
    out[i] = Math.tanh(hp.hp * 1.38) * Math.min(1, t / 0.0009) * Math.exp(-t / (accent ? 0.018 : 0.010)) * vel * 0.54;
  }
  return out;
}

function synthJungleRide(vel = 0.58, { accent = false, rng } = {}) {
  const dur = accent ? 0.145 : 0.078;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(6800, 0.78), pingBP = new SVF(8600, 2.4), airBP = new SVF(10800, 1.4);
  const freqs = [5920, 7640, 9380, 11420], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let metal = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; metal += Math.sin(ph[k]) * 0.065; }
    const n = (rng() * 2 - 1) * 0.85 + metal * Math.exp(-t / 0.011);
    hp.tick(n); pingBP.tick(hp.hp); airBP.tick(hp.hp);
    const gate = t > dur - 0.012 ? clamp((dur - t) / 0.012, 0, 1) : 1.0;
    out[i] = (pingBP.bp * 0.82 + airBP.bp * 0.58) * (Math.exp(-t / 0.0075) * 0.95 + Math.exp(-t / (accent ? 0.048 : 0.022)) * 0.55) * Math.min(1, t / 0.0005) * gate * vel * 0.56;
  }
  return out;
}

function synthGlitchChop(vel = 0.72, { pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const N = Math.round(0.042 * SR);
  const out = new Float32Array(N);
  const bp = new SVF(clamp(3200 * pMul, 1400, 9500), 2.0);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    ph += (TAU * 780 * pMul * (1 + 0.3 * Math.exp(-t / 0.005))) / SR;
    bp.tick((rng() * 2 - 1) * 0.75 + Math.sin(ph) * 0.45 * Math.exp(-t / 0.011));
    out[i] = Math.tanh(bp.bp * 1.8) * Math.min(1, t / 0.0007) * Math.exp(-t / 0.015) * vel * 0.62;
  }
  return out;
}

// ---------------------------------------------------------------- Spatial FX

function applyPingPongDelay(L, R, delaySamples, feedback = 0.44, wet = 0.46) {
  const N = L.length;
  const dL = new Float32Array(delaySamples), dR = new Float32Array(delaySamples);
  const lpL = new SVF(3800, 0.7), lpR = new SVF(3800, 0.7);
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

function renderCathedralReverb(inL, inR, { decay = 0.87, dampHz = 4200, preDelayMs = 24 } = {}) {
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
  const hpL = new SVF(190, 0.707), hpR = new SVF(190, 0.707);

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

function renderDrumRoom(inL, inR) {
  return renderCathedralReverb(inL, inR, { decay: 0.30, dampHz: 2800, preDelayMs: 3 });
}

// ---------------------------------------------------------------- Four Frame-Locked Candidate 3 Variations

function buildBaseChart(useFmMaj7Ritual = false) {
  // 20 slots mapped 1-to-1 to SLOTS!
  const raw = [
    makeChord('A', 'min9', { label: 'Am9' }), // 0: Void
    makeChord('A', 'min9', { label: 'Am9' }), // 1: Intro build 1
    makeChord('A', 'min9', { label: 'Am9' }), // 2: Intro build 2 (blackout sweep!)
    // Act I (6 bars -> 3 x 2-bar radiant chords locked to Flashes #1, #2, #3!)
    makeChord('A', 'min9', { label: 'Am9' }),   // 3 (4.467s FLASH #1!)
    makeChord('A', 'min9', { label: 'Am9' }),   // 4
    makeChord('C', 'maj9', { label: 'Cmaj9' }), // 5 (7.574s FLASH #2!)
    makeChord('C', 'maj9', { label: 'Cmaj9' }), // 6
    makeChord('F', 'maj9', { label: 'Fmaj9' }), // 7 (10.681s FLASH #3!)
    makeChord('F', 'maj9', { label: 'Fmaj9' }), // 8
    // Act II: Dark Bastion Breather (13.667s - 17.367s)
    makeChord('D', 'min9', { label: 'Dm9' }),   // 9  (13.667s Bastion dark freeze!)
    makeChord('G', 'add9', { label: 'Gadd9' }), // 10 (15.510s Seamless glass ascent into Bastion kill -> Flash #4!)
    // Act III Double-Drop (8 bars -> 4 x 2-bar chords locked to Flashes #4, #5, #6, #7 -> Victory Flash #8!)
    makeChord('A', 'min9', { label: 'Am9' }),   // 11 (17.367s FLASH #4!)
    makeChord('A', 'min9', { label: 'Am9' }),   // 12
    makeChord('C', 'maj9', { label: 'Cmaj9' }), // 13 (20.474s FLASH #5 Eclipse!)
    makeChord('C', 'maj9', { label: 'Cmaj9' }), // 14
    makeChord('Ab','maj7', { label: 'Abmaj7' }),// 15 (23.581s FLASH #6 High-Heat Dome Chromatic Lift!)
    makeChord('Ab','maj7', { label: 'Abmaj7' }),// 16
    useFmMaj7Ritual
      ? makeChord('F', 'minMaj7', { mode: 'harmonic_minor', label: 'Fm(maj7)' }) // 17 (26.687s FLASH #7 Ritual!)
      : makeChord('D', 'min9',    { label: 'Dm9' }),
    makeChord('E', 'dom7sus4', { label: 'E7sus4' }), // 18 (28.241s 4 Ritual Nodes -> 29.817s Victory!)
    // Sanctus Outro
    makeChord('A', 'min9', { label: 'Am9' }),   // 19 (29.817s FLASH #8 Victory Halo!)
  ];
  return buildHarmonicChart(raw, { lo: 50, hi: 74, voices: 4 });
}

// Candidate 3 Fallback's exact iconic cascading 8th-note crystalline harp motif adapted cleanly to our 20-slot timeline!
function buildCand3FallbackMotif(chart, { useFmMaj7 = false, sparklePickups = false } = {}) {
  const cellA = [
    { step: 0,  dur: 2, targetMidi: 69, role: 'chord',   vel: 0.86, accent: true }, // A4
    { step: 2,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.74 },               // C5
    { step: 4,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.88, accent: true }, // E5
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.82 },               // G5
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.78 },               // E5
    { step: 10, dur: 2, targetMidi: 74, role: 'passing', vel: 0.72 },               // D5
    { step: 12, dur: 2, targetMidi: 72, role: 'chord',   vel: 0.84, accent: true }, // C5
    { step: 14, dur: 2, targetMidi: 71, role: 'chord',   vel: 0.76 },               // B4
  ];
  const cellB = [
    { step: 0,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.86, accent: true }, // C5
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.76 },               // E5
    { step: 4,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.92, accent: true }, // G5
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord',   vel: 0.84 },               // A5
    { step: 8,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.80 },               // G5
    { step: 10, dur: 2, targetMidi: 76, role: 'chord',   vel: 0.74 },               // E5
    { step: 12, dur: 2, targetMidi: 74, role: 'passing', vel: 0.82 },               // D5
    ...(sparklePickups
      ? [{ step: 14, dur: 1, targetMidi: 72, role: 'chord', vel: 0.76 }, { step: 15, dur: 1, targetMidi: 74, role: 'passing', vel: 0.70 }]
      : [{ step: 14, dur: 2, targetMidi: 72, role: 'chord', vel: 0.76 }]),
  ];
  const slotSpecs = Array.from({ length: SLOTS.length }, () => []);

  // Slot 0 (0.850s Sigil ignition chime!)
  slotSpecs[0] = [{ step: 9, dur: 6, targetMidi: 76, role: 'chord', vel: 0.44 }];
  // Slot 2 (2.913 - 4.467s Blackout underwater preview of the iconic motif!)
  slotSpecs[2] = cellA.slice(0, 8).map((n, idx) => ({ ...n, vel: n.vel * (0.42 + 0.50 * (idx / 7)) }));

  // Act I (Slots 3..8)
  for (let s = 3; s <= 8; s++) {
    const src = (s % 2 === 1) ? cellA : cellB;
    slotSpecs[s] = src.map(n => ({ ...n, vel: n.vel * 0.92 }));
  }

  // Slot 9 (13.667s Dark Bastion Dm9 floating suspension — spacious glowing 4-note glass echo!)
  slotSpecs[9] = [
    { step: 0,  dur: 4, targetMidi: 77, role: 'chord', vel: 0.78, accent: true }, // F5
    { step: 4,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.72 },               // E5
    { step: 8,  dur: 4, targetMidi: 72, role: 'chord', vel: 0.76 },               // C5
    { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.74 },               // D5
  ];
  // Slot 10 (15.510s Gadd9 seamless glass staircase climbing right into 17.367s Flash #4!)
  slotSpecs[10] = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.84, accent: true }, // D5
    { step: 2,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },               // G5
    { step: 4,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.90, accent: true }, // A5
    { step: 6,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.90 },               // B5
    { step: 8,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.88 },               // A5
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.88 },               // G5
    { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 -> luminous lift into 17.367s!
  ];

  // Act III Double-Drop (Slots 11..16 — lifted luminous octave register clamped cleanly at C6!)
  for (let s = 11; s <= 16; s++) {
    const src = (s % 2 === 1) ? cellA : cellB;
    slotSpecs[s] = src.map(n => ({
      ...n,
      targetMidi: clamp(n.targetMidi + (n.targetMidi <= 74 ? 12 : 5), 64, 84),
      vel: clamp(n.vel * 1.02, 0.4, 0.98),
    }));
  }

  // Slot 17 (26.687s Flash #7 Final Ritual!)
  slotSpecs[17] = useFmMaj7
    ? [
        { step: 0,  dur: 2, targetMidi: 80, role: 'chord', vel: 0.94, accent: true }, // Ab5
        { step: 2,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.88 },               // E5 (maj7!)
        { step: 4,  dur: 2, targetMidi: 72, role: 'chord', vel: 0.88, accent: true }, // C5
        { step: 6,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.88 },               // E5
        { step: 8,  dur: 2, targetMidi: 80, role: 'chord', vel: 0.94, accent: true }, // Ab5
        { step: 10, dur: 2, targetMidi: 76, role: 'chord', vel: 0.88 },               // E5
        { step: 12, dur: 2, targetMidi: 77, role: 'chord', vel: 0.90, accent: true }, // F5
        { step: 14, dur: 2, targetMidi: 76, role: 'chord', vel: 0.88 },               // E5
      ]
    : [
        { step: 0,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
        { step: 2,  dur: 2, targetMidi: 77, role: 'chord', vel: 0.86 },               // F5
        { step: 4,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.90, accent: true }, // E5
        { step: 6,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.86 },               // D5
        { step: 8,  dur: 2, targetMidi: 77, role: 'chord', vel: 0.92, accent: true }, // F5
        { step: 10, dur: 2, targetMidi: 76, role: 'chord', vel: 0.88 },               // E5
        { step: 12, dur: 2, targetMidi: 74, role: 'chord', vel: 0.90, accent: true }, // D5
        { step: 14, dur: 2, targetMidi: 72, role: 'chord', vel: 0.86 },               // C5
      ];

  // Slot 18 (28.241s E7sus4 — 4 ascending Ritual Node peaks climbing straight into 29.817s Victory Flash!)
  slotSpecs[18] = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.90 },               // D5
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.94, accent: true }, // E5 (Node 1)
    { step: 4,  dur: 2, targetMidi: 79, role: 'passing', vel: 0.90 },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.96, accent: true }, // A5 (Node 2)
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.92 },
    { step: 10, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 (Node 3)
    { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.96 },
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 1.00, accent: true }, // B5 (Node 4 -> Victory A5!)
  ];

  // Slot 19 (29.817s Victory Flash — Pure Glowing Sanctus A5 Chime!)
  slotSpecs[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.78, accent: true }];

  return realizeThemeOnChart(chart, slotSpecs, { lo: 64, hi: 86 });
}

function buildSkyChoirCounter(chart, { useFmMaj7 = false } = {}) {
  const cBars = Array.from({ length: SLOTS.length }, () => []);
  const arc = [
    [5, 76], [6, 79], [7, 81], [8, 76],   // Act I soaring bloom from Flash #2 onward!
    [9, 77], [10, 83],                    // Bastion freeze F5 -> Bridge climb B5!
    [11, 81], [12, 79], [13, 79], [14, 76], // Act III Double-Drop & Eclipse!
    [15, 84], [16, 80],                   // Blinding C6 -> Ab5 over Abmaj7 High-Heat Dome!
    [17, useFmMaj7 ? 76 : 77], [18, 74],  // Final Ritual!
    [19, 81],                             // Pure Sanctus A5!
  ];
  for (const [s, m] of arc) {
    cBars[s] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: s >= 11 ? 0.92 : 0.78, legato: s > 5 }];
  }
  return realizeThemeOnChart(chart, cBars, { lo: 60, hi: 86 });
}

function buildCustomCounter(chart, arc) {
  const cBars = Array.from({ length: SLOTS.length }, () => []);
  for (const [s, m, velOverride] of arc) {
    cBars[s] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: velOverride ?? (s >= 11 ? 0.90 : 0.76), legato: s > 5 }];
  }
  return realizeThemeOnChart(chart, cBars, { lo: 60, hi: 88 });
}

function buildVariantSpec(vId) {
  if (vId === 'n1') {
    // N1 — LYDIAN GLASS PRISM (Brand-new delayed-tonic harmony: Fmaj7#11 -> Em9 -> Dm9 | beatless Bbmaj7#11 -> E7sus4 | Fmaj7#11 -> Gadd9 -> Abmaj7 -> FmMaj7 -> E7sus4 -> FIRST Am9 ON VICTORY!)
    const chart = buildHarmonicChart([
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 0 Void
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 1 Intro 1
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 2 Intro 2
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 3 Flash #1 (Lydian euphoria!)
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 4
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }), // 5 Flash #2
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }), // 6
      makeChord('D',  'min9',     { label: 'Dm9' }),      // 7 Flash #3
      makeChord('D',  'min9',     { label: 'Dm9' }),      // 8
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 9 Beatless Dark Bastion!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),   // 10 Calm 3-beat inhale -> Beat 4 Warden shatter!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 11 Flash #4 Double-Drop!
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 12
      makeChord('G',  'add9',     { label: 'Gadd9' }),    // 13 Flash #5 Eclipse solar lift!
      makeChord('G',  'add9',     { label: 'Gadd9' }),    // 14
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),   // 15 Flash #6 High-Heat Dome (F->G->Ab climb!)
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),   // 16
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }), // 17 Flash #7 Final Ritual!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),   // 18 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),      // 19 FIRST TRUE TONIC ARRIVAL ON VICTORY FLASH!
    ], { lo: 50, hi: 74, voices: 4 });

    const s = Array.from({ length: SLOTS.length }, () => []);
    // Brand-new motif: 3-note upward-cresting crystal glint on every flash -> singing syncopated hook -> cascading bar-2 waterfall!
    const glintHook = (g1, g2, g3, h1, h2, h3, v = 0.94) => [
      { step: 0,  dur: 1, targetMidi: g1, role: 'chord',   vel: v,        accent: true },
      { step: 1,  dur: 1, targetMidi: g2, role: 'chord',   vel: v * 0.90 },
      { step: 2,  dur: 2, targetMidi: g3, role: 'chord',   vel: v * 0.96, accent: true },
      { step: 4,  dur: 4, targetMidi: h1, role: 'chord',   vel: v * 0.88 },
      { step: 8,  dur: 3, targetMidi: h2, role: 'chord',   vel: v * 0.94, accent: true },
      { step: 11, dur: 3, targetMidi: h3, role: 'chord',   vel: v * 0.84 },
      { step: 14, dur: 2, targetMidi: g3, role: 'chord',   vel: v * 0.86 },
    ];
    const fallBar = (f1, f2, f3, f4, land, tail, v = 0.90) => [
      { step: 0,  dur: 4, targetMidi: f1,   role: 'chord', vel: v * 0.92, accent: true },
      { step: 4,  dur: 1, targetMidi: f1,   role: 'chord', vel: v * 0.88 },
      { step: 5,  dur: 1, targetMidi: f2,   role: 'chord', vel: v * 0.84 },
      { step: 6,  dur: 1, targetMidi: f3,   role: 'chord', vel: v * 0.82 },
      { step: 7,  dur: 1, targetMidi: f4,   role: 'chord', vel: v * 0.78 },
      { step: 8,  dur: 5, targetMidi: land, role: 'chord', vel: v * 0.94, accent: true },
      { step: 13, dur: 3, targetMidi: tail, role: 'chord', vel: v * 0.82 },
    ];
    // Intro: haunting Lydian #11 bell hint (B5 -> A5 -> E5)
    s[0] = [{ step: 9, dur: 6, targetMidi: 83, role: 'chord', vel: 0.42 }];
    s[2] = [
      { step: 4,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.50 },
      { step: 8,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.64 },
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.80 },
    ];
    // Act I: Fmaj7#11 -> Em9 -> Dm9 (Radiant floating descent!)
    s[3] = glintHook(76, 81, 83, 79, 84, 81, 0.94); // E5-A5-B5(#11!) -> G5 -> C6 -> A5!
    s[4] = fallBar(83, 81, 79, 76, 72, 76, 0.90);   // B5 cascade down to C5 -> E5
    s[5] = glintHook(74, 78, 79, 76, 83, 79, 0.95); // D5-F#5-G5 -> E5 -> B5 -> G5!
    s[6] = fallBar(83, 79, 78, 74, 71, 74, 0.91);   // B5-G5-F#5-D5 -> B4 -> D5
    s[7] = glintHook(72, 76, 77, 74, 81, 77, 0.96); // C5-E5-F5 -> D5 -> A5 -> F5!
    s[8] = [ // Unwarped clean exhale into Bastion (stops naturally before 13.667s!)
      { step: 0, dur: 4, targetMidi: 81, role: 'chord', vel: 0.92, accent: true },
      { step: 4, dur: 1, targetMidi: 81, role: 'chord', vel: 0.88 },
      { step: 5, dur: 1, targetMidi: 77, role: 'chord', vel: 0.84 },
      { step: 6, dur: 1, targetMidi: 76, role: 'chord', vel: 0.80 },
      { step: 7, dur: 1, targetMidi: 72, role: 'chord', vel: 0.76 },
      { step: 8, dur: 6, targetMidi: 74, role: 'chord', vel: 0.84 },
    ];
    // Act II: Beatless Bastion Bbmaj7#11 (3 ultra-spacious chimes hanging in space) -> Calm E7sus4 4-beat ascent!
    s[9] = [
      { step: 0,  dur: 6, targetMidi: 81, role: 'chord', vel: 0.78, accent: true }, // A5 (maj7 of Bb!)
      { step: 6,  dur: 5, targetMidi: 76, role: 'chord', vel: 0.72 },               // E5 (#11 shimmer!)
      { step: 11, dur: 5, targetMidi: 74, role: 'chord', vel: 0.74 },               // D5
    ];
    s[10] = [
      { step: 0,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.78 },               // Beat 1: E5
      { step: 4,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.84 },               // Beat 2: A5
      { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.90, accent: true }, // Beat 3: B5
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 0.98, accent: true }, // Beat 4 (16.979s Warden Kill!): D6!
    ];
    // Act III: Euphoric Staircase Fmaj7#11 -> Gadd9 -> Abmaj7 -> Fm(maj7) -> E7sus4 -> FIRST Am9!
    s[11] = glintHook(79, 83, 84, 81, 86, 83, 0.98); // G5-B5-C6 -> A5 -> D6? snaps to E6/C6
    s[12] = fallBar(84, 83, 81, 76, 79, 81, 0.95);
    s[13] = glintHook(79, 81, 83, 79, 86, 83, 0.99); // Gadd9 solar surge -> D6!
    s[14] = fallBar(86, 83, 81, 79, 74, 79, 0.96);
    s[15] = glintHook(79, 80, 84, 79, 87, 84, 1.00); // Abmaj7 blinding lift -> Eb6!!
    s[16] = fallBar(87, 84, 80, 79, 75, 80, 0.96);
    s[17] = glintHook(76, 77, 80, 76, 84, 80, 0.99); // Fm(maj7) glass heartbreak!
    s[18] = [
      { step: 0,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true },
      { step: 4,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
      { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, accent: true }]; // Pure A5 Sanctus Home!

    return {
      id: 'n1',
      filename: 'candidate_n1.wav',
      title: 'Candidate N1 — Lydian Glass Prism (Delayed-Tonic Fmaj7#11->Em9->Dm9 + Beatless Bbmaj7#11 Bastion)',
      seed: 154701,
      cleanBastionLayout: true,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 88 }),
      counter: buildCustomCounter(chart, [
        [5, 79], [6, 78], [7, 77], [8, 76],
        [9, 81, 0.72], [10, 83, 0.82],
        [11, 83], [12, 81], [13, 83], [14, 86],
        [15, 84], [16, 80], [17, 76], [18, 83], [19, 81],
      ]),
      melodyVoice: 'glass_and_rhodes',
      ritualNodeChimes: true,
      reeseMax: 0.20,
    };
  }

  if (vId === 'n2') {
    // N2 — DORIAN KINETIC PENDULUM (Brand-new Dorian neon drive: Am9 -> Dadd9(F#!) -> Fmaj9 | Beatless Em9 -> Gadd9 | Fmaj7#11 -> Gadd9 -> Cmaj9 -> Dm9 -> E7sus4 -> Am9)
    const chart = buildHarmonicChart([
      makeChord('A', 'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A', 'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A', 'min9',     { mode: 'dorian', label: 'Am9' }),
      makeChord('A', 'min9',     { mode: 'dorian', label: 'Am9' }),     // 3 Flash #1
      makeChord('A', 'min9',     { mode: 'dorian', label: 'Am9' }),     // 4
      makeChord('D', 'add9',     { mode: 'dorian', label: 'Dadd9' }),   // 5 Flash #2 (Electric Dorian F#!)
      makeChord('D', 'add9',     { mode: 'dorian', label: 'Dadd9' }),   // 6
      makeChord('F', 'maj9',     { label: 'Fmaj9' }),                   // 7 Flash #3 (Modal shift F# -> F natural!)
      makeChord('F', 'maj9',     { label: 'Fmaj9' }),                   // 8
      makeChord('E', 'min9',     { mode: 'dorian', label: 'Em9' }),     // 9 Beatless Bastion shadow!
      makeChord('G', 'add9',     { label: 'Gadd9' }),                   // 10 Calm 3-beat inhale -> Beat 4 Warden kill!
      makeChord('F', 'maj7s11',  { label: 'Fmaj7#11' }),                // 11 Flash #4 Deceptive Double-Drop!
      makeChord('F', 'maj7s11',  { label: 'Fmaj7#11' }),                // 12
      makeChord('G', 'add9',     { label: 'Gadd9' }),                   // 13 Flash #5 Eclipse!
      makeChord('G', 'add9',     { label: 'Gadd9' }),                   // 14
      makeChord('C', 'maj9',     { label: 'Cmaj9' }),                   // 15 Flash #6 Blinding Sunlit Dome!
      makeChord('C', 'maj9',     { label: 'Cmaj9' }),                   // 16
      makeChord('D', 'min9',     { label: 'Dm9' }),                     // 17 Flash #7 Final Ritual
      makeChord('E', 'dom7sus4', { label: 'E7sus4' }),                  // 18 4 Ritual Nodes
      makeChord('A', 'min9',     { label: 'Am9' }),                     // 19 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const s = Array.from({ length: SLOTS.length }, () => []);
    // Brand-new 3-3-2-3-3-2 Kinetic Pendulum bounce with wide stereophonic leaps + open breathing Bar B!
    const pendA = (lo, hi1, mid, hi2, tail, v = 0.94) => [
      { step: 0,  dur: 3, targetMidi: lo,   role: 'chord', vel: v,        accent: true },
      { step: 3,  dur: 3, targetMidi: hi1,  role: 'chord', vel: v * 1.02, accent: true }, // Wide upward snap!
      { step: 6,  dur: 2, targetMidi: mid,  role: 'chord', vel: v * 0.86 },
      { step: 8,  dur: 3, targetMidi: lo,   role: 'chord', vel: v * 0.90 },
      { step: 11, dur: 3, targetMidi: hi2,  role: 'chord', vel: v * 1.04, accent: true }, // Higher crest!
      { step: 14, dur: 2, targetMidi: tail, role: 'chord', vel: v * 0.88 },
    ];
    const openB = (a, b, c, d, v = 0.90) => [
      { step: 0,  dur: 6, targetMidi: a, role: 'chord', vel: v * 0.96, accent: true },
      { step: 6,  dur: 4, targetMidi: b, role: 'chord', vel: v * 0.88 },
      { step: 10, dur: 3, targetMidi: c, role: 'chord', vel: v * 0.92, accent: true },
      { step: 13, dur: 3, targetMidi: d, role: 'chord', vel: v * 0.86 },
    ];
    s[0] = [{ step: 9, dur: 6, targetMidi: 76, role: 'chord', vel: 0.42 }];
    s[2] = pendA(72, 79, 76, 81, 79, 0.68);
    // Act I: Am9 -> Dadd9 (F# sparkle!) -> Fmaj9 (warm release!)
    s[3] = pendA(72, 81, 76, 83, 79, 0.93); // C5->A5->E5->C5->B5->G5
    s[4] = openB(76, 79, 81, 76, 0.90);
    s[5] = pendA(74, 81, 78, 86, 81, 0.95); // D5->A5->F#5!->D5->D6!->A5 (Dorian magic!)
    s[6] = openB(78, 81, 83, 78, 0.92);
    s[7] = pendA(72, 81, 76, 84, 79, 0.96); // C5->A5->E5->C5->C6->G5 (Aeolian glow!)
    s[8] = [ // Clean breath into Bastion
      { step: 0, dur: 6, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
      { step: 6, dur: 4, targetMidi: 76, role: 'chord', vel: 0.86 },
      { step: 10, dur: 4, targetMidi: 72, role: 'chord', vel: 0.82 },
    ];
    // Act II: Beatless Em9 -> Calm Gadd9 4-beat lift into 16.979s Warden kill!
    s[9] = [
      { step: 0,  dur: 6, targetMidi: 79, role: 'chord', vel: 0.78, accent: true }, // G5
      { step: 6,  dur: 5, targetMidi: 78, role: 'chord', vel: 0.74 },               // F#5
      { step: 11, dur: 5, targetMidi: 74, role: 'chord', vel: 0.76 },               // D5
    ];
    s[10] = [
      { step: 0,  dur: 4, targetMidi: 74, role: 'chord', vel: 0.80 },
      { step: 4,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.86 },
      { step: 8,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.92, accent: true },
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 on 16.979s Warden shatter!
    ];
    // Act III: Soaring high pendulum Fmaj7#11 -> Gadd9 -> Cmaj9 -> Dm9 -> E7sus4!
    s[11] = pendA(76, 83, 81, 84, 81, 0.98); // E5->B5(#11!)->A5->E5->C6->A5
    s[12] = openB(83, 81, 84, 81, 0.96);
    s[13] = pendA(79, 86, 83, 86, 81, 0.99); // G5->D6->B5->G5->D6->A5 (Eclipse!)
    s[14] = openB(83, 81, 83, 86, 0.97);
    s[15] = pendA(76, 84, 79, 86, 83, 1.00); // Cmaj9 wide-open sunlit pendulum!
    s[16] = openB(84, 83, 79, 83, 0.97);
    s[17] = pendA(74, 81, 77, 84, 81, 0.98); // Dm9 Final Ritual!
    s[18] = [
      { step: 0,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true },
      { step: 4,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
      { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, accent: true }];

    return {
      id: 'n2',
      filename: 'candidate_n2.wav',
      title: 'Candidate N2 — Dorian Kinetic Pendulum (Am9->Dadd9->Fmaj9 + Beatless Em9 Bastion + Sunlit Climax)',
      seed: 154702,
      cleanBastionLayout: true,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 88 }),
      counter: buildCustomCounter(chart, [
        [5, 78], [6, 81], [7, 79], [8, 76],
        [9, 79, 0.72], [10, 83, 0.82],
        [11, 83], [12, 81], [13, 83], [14, 86],
        [15, 84], [16, 83], [17, 81], [18, 83], [19, 81],
      ]),
      melodyVoice: 'cand3_glass_piano',
      supersawFlashHits: true,
      ritualNodeChimes: true,
      reeseMax: 0.22,
    };
  }

  if (vId === 'n3') {
    // N3 — CATHEDRAL CASCADE & PHRYGIAN SURGE (M2+M3 Fusion! Lament bass Am9->Am7/G->Fmaj9 | Beatless Dm9 -> Gothic E7b9 Bastion! | Am9->Bbmaj7#11->Cmaj9->Abmaj7->E7sus4->Am9)
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 3 Flash #1 (Bass A)
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 4
      makeChord('A',  'min7',     { bassName: 'G', label: 'Am7/G' }),     // 5 Flash #2 (Lament bass drops to G!)
      makeChord('A',  'min7',     { bassName: 'G', label: 'Am7/G' }),     // 6
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),                    // 7 Flash #3 (Bass drops to F!)
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),                    // 8
      makeChord('D',  'min9',     { label: 'Dm9' }),                      // 9 Beatless Hollow Bastion (Bass D!)
      makeChord('E',  'dom7b9',   { mode: 'harmonic_minor', label: 'E7b9' }), // 10 Gothic Superdemon E7b9 Swell -> Warden Shatter!
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 11 Flash #4 Cathartic Detonation!
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 12
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 13 Flash #5 Eclipse Phrygian Shockwave!
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }), // 14
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                    // 15 Flash #6 High-Heat Ascension!
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),                    // 16
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),                   // 17 Flash #7 Chromatic Summit!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),                   // 18 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),                      // 19 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const s = Array.from({ length: SLOTS.length }, () => []);
    // True M2 + M3 Fusion: rapid 16th-note tumbling jewel cascade on Beats 1-2 -> driving 3-step polyrhythmic ricochet!
    const fusionA = (c1, c2, c3, c4, hold, p1, p2, v = 0.95) => [
      { step: 0,  dur: 1, targetMidi: c1,   role: 'chord', vel: v,        accent: true },
      { step: 1,  dur: 1, targetMidi: c2,   role: 'chord', vel: v * 0.88 },
      { step: 2,  dur: 1, targetMidi: c3,   role: 'chord', vel: v * 0.84 },
      { step: 3,  dur: 1, targetMidi: c4,   role: 'chord', vel: v * 0.80 },
      { step: 4,  dur: 5, targetMidi: hold, role: 'chord', vel: v * 0.96, accent: true }, // Ringing Beat-2 bloom!
      { step: 9,  dur: 3, targetMidi: p1,   role: 'chord', vel: v * 0.92, accent: true }, // 3-step polyrhythmic tail!
      { step: 12, dur: 2, targetMidi: p2,   role: 'chord', vel: v * 0.94 },
      { step: 14, dur: 2, targetMidi: hold, role: 'chord', vel: v * 0.86 },
    ];
    const polyB = (a, b, c, d, v = 0.92) => [
      { step: 0,  dur: 3, targetMidi: a, role: 'chord', vel: v,        accent: true },
      { step: 3,  dur: 3, targetMidi: b, role: 'chord', vel: v * 0.88 },
      { step: 6,  dur: 3, targetMidi: c, role: 'chord', vel: v * 0.98, accent: true },
      { step: 9,  dur: 3, targetMidi: b, role: 'chord', vel: v * 0.86 },
      { step: 12, dur: 4, targetMidi: d, role: 'chord', vel: v * 0.94, accent: true },
    ];
    s[0] = [{ step: 9, dur: 6, targetMidi: 81, role: 'chord', vel: 0.42 }];
    s[2] = [
      { step: 6,  dur: 2, targetMidi: 72, role: 'chord', vel: 0.50 },
      { step: 8,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.62 },
      { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.72 },
      { step: 12, dur: 4, targetMidi: 84, role: 'chord', vel: 0.86 },
    ];
    // Act I: Lament Bass Descent (Am9 -> Am7/G -> Fmaj9)
    s[3] = fusionA(84, 83, 79, 76, 81, 79, 76, 0.94); // C6-B5-G5-E5 -> A5! -> G5-E5-A5
    s[4] = polyB(76, 79, 83, 81, 0.91);
    s[5] = fusionA(84, 79, 76, 72, 79, 81, 76, 0.95); // Am7/G
    s[6] = polyB(74, 76, 81, 79, 0.92);
    s[7] = fusionA(84, 81, 79, 76, 81, 79, 76, 0.96); // Fmaj9
    s[8] = [
      { step: 0, dur: 4, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
      { step: 4, dur: 4, targetMidi: 76, role: 'chord', vel: 0.86 },
      { step: 8, dur: 6, targetMidi: 72, role: 'chord', vel: 0.82 },
    ];
    // Act II: Beatless Bastion — Haunted Solo Flute + Distant Felt Piano on Dm9 -> Gothic E7b9 (F->G#->B->D!)
    s[9] = [
      { step: 0,  dur: 6, targetMidi: 77, role: 'chord', vel: 0.84, accent: true }, // F5
      { step: 6,  dur: 5, targetMidi: 76, role: 'chord', vel: 0.78, legato: true }, // E5
      { step: 11, dur: 5, targetMidi: 74, role: 'chord', vel: 0.80, legato: true }, // D5
    ];
    s[10] = [
      { step: 0,  dur: 4, targetMidi: 77, role: 'chord', vel: 0.84 },               // F5 (b9!)
      { step: 4,  dur: 4, targetMidi: 80, role: 'chord', vel: 0.90, legato: true }, // G#5 (gothic aug-2nd!)
      { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.94, accent: true, legato: true }, // B5
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true, legato: true }, // D6 on 16.979s Warden kill!
    ];
    // Act III: Explosive Ascension Am9 -> Bbmaj7#11 -> Cmaj9 -> Abmaj7 -> E7sus4 -> Am9!
    s[11] = fusionA(84, 83, 81, 76, 84, 83, 81, 0.99);
    s[12] = polyB(79, 81, 84, 83, 0.96);
    s[13] = fusionA(86, 81, 77, 74, 81, 86, 81, 1.00); // Bbmaj7#11 (D6-A5-F5-D5 -> A5 -> D6!!)
    s[14] = polyB(76, 81, 86, 81, 0.97);
    s[15] = fusionA(86, 84, 83, 79, 84, 86, 83, 1.00); // Cmaj9 soaring!
    s[16] = polyB(79, 83, 86, 84, 0.98);
    s[17] = fusionA(87, 84, 80, 79, 84, 80, 79, 1.00); // Abmaj7 blinding summit!
    s[18] = [
      { step: 0,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true },
      { step: 4,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
      { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, accent: true }];

    return {
      id: 'n3',
      filename: 'candidate_n3.wav',
      title: 'Candidate N3 — Cathedral Cascade & Phrygian Surge (M2+M3 Fusion + Gothic E7b9 Bastion Flute)',
      seed: 154703,
      cleanBastionLayout: true,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 88 }),
      counter: buildCustomCounter(chart, [
        [5, 79], [6, 76], [7, 81], [8, 76],
        [9, 77, 0.72], [10, 80, 0.86],
        [11, 81], [12, 79], [13, 81], [14, 86],
        [15, 84], [16, 83], [17, 84], [18, 83], [19, 81],
      ]),
      melodyVoice: 'n3_cascade_flute',
      supersawFlashHits: true,
      ritualNodeChimes: true,
      reeseMax: 0.22,
    };
  }

  if (vId === 'n4') {
    // N4 — SILKY OSTINATO & SOPRANO CRY (Dual-layer unhurried spaciousness: continuous silky 16th glass floor + slow soaring soprano melody over Dm9->Fmaj9->Cmaj9 | Beatless Gadd9->Em9 | Dm9->Em9->Fmaj7#11->Abmaj7->E7sus4->Am9)
    const chart = buildHarmonicChart([
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),
      makeChord('D',  'min9',     { label: 'Dm9' }),      // 3 Flash #1 (Aching subdominant start!)
      makeChord('D',  'min9',     { label: 'Dm9' }),      // 4
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),    // 5 Flash #2 (Warm bloom!)
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),    // 6
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),    // 7 Flash #3 (Wide sky!)
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),    // 8
      makeChord('G',  'add9',     { label: 'Gadd9' }),    // 9 Beatless Cool Bastion Suspension!
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }), // 10 Velvet rising inhale -> Warden kill!
      makeChord('D',  'min9',     { label: 'Dm9' }),      // 11 Flash #4 Staircase Step 1
      makeChord('D',  'min9',     { label: 'Dm9' }),      // 12
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }), // 13 Flash #5 Staircase Step 2 (Eclipse!)
      makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }), // 14
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 15 Flash #6 Staircase Step 3 (Lydian Dome Peak!)
      makeChord('F',  'maj7s11',  { label: 'Fmaj7#11' }), // 16
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),   // 17 Flash #7 Chromatic Summit!
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),   // 18 4 Ritual Nodes!
      makeChord('A',  'min9',     { label: 'Am9' }),      // 19 Victory!
    ], { lo: 50, hi: 74, voices: 4 });

    const s = Array.from({ length: SLOTS.length }, () => []);
    // Broad, sweeping, unhurried soprano phrases floating effortlessly above the silky 16th-note shimmer floor!
    s[0] = [{ step: 9, dur: 6, targetMidi: 81, role: 'chord', vel: 0.44 }];
    s[2] = [
      { step: 4,  dur: 6, targetMidi: 76, role: 'chord', vel: 0.56 },
      { step: 10, dur: 6, targetMidi: 81, role: 'chord', vel: 0.78, legato: true },
    ];
    // Act I: Sweeping half-note & dotted-quarter soprano cry!
    s[3] = [
      { step: 0,  dur: 6, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
      { step: 6,  dur: 6, targetMidi: 77, role: 'chord', vel: 0.88, legato: true }, // F5
      { step: 12, dur: 4, targetMidi: 76, role: 'chord', vel: 0.86, legato: true }, // E5
    ];
    s[4] = [
      { step: 0,  dur: 8, targetMidi: 74, role: 'chord', vel: 0.88, accent: true, legato: true }, // D5 sigh
      { step: 8,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.84 },
      { step: 12, dur: 4, targetMidi: 77, role: 'chord', vel: 0.88, legato: true },
    ];
    s[5] = [
      { step: 0,  dur: 6, targetMidi: 84, role: 'chord', vel: 0.96, accent: true }, // C6!
      { step: 6,  dur: 6, targetMidi: 81, role: 'chord', vel: 0.90, legato: true }, // A5
      { step: 12, dur: 4, targetMidi: 79, role: 'chord', vel: 0.88, legato: true }, // G5
    ];
    s[6] = [
      { step: 0,  dur: 8, targetMidi: 76, role: 'chord', vel: 0.90, accent: true, legato: true },
      { step: 8,  dur: 8, targetMidi: 79, role: 'chord', vel: 0.92, legato: true },
    ];
    s[7] = [
      { step: 0,  dur: 6, targetMidi: 83, role: 'chord', vel: 0.96, accent: true }, // B5
      { step: 6,  dur: 6, targetMidi: 84, role: 'chord', vel: 0.98, legato: true }, // C6
      { step: 12, dur: 4, targetMidi: 79, role: 'chord', vel: 0.90, legato: true }, // G5
    ];
    s[8] = [
      { step: 0,  dur: 8, targetMidi: 76, role: 'chord', vel: 0.90, accent: true, legato: true },
      { step: 8,  dur: 6, targetMidi: 74, role: 'chord', vel: 0.84, legato: true },
    ];
    // Act II: Beatless Bastion (Gadd9 -> Em9) — Pure expansive floating soprano!
    s[9] = [
      { step: 0, dur: 9, targetMidi: 81, role: 'chord', vel: 0.84, accent: true }, // A5 (9th of G!)
      { step: 9, dur: 7, targetMidi: 79, role: 'chord', vel: 0.78, legato: true }, // G5
    ];
    s[10] = [
      { step: 0,  dur: 6, targetMidi: 78, role: 'chord', vel: 0.84, legato: true }, // F#5 (9th of Em!)
      { step: 6,  dur: 6, targetMidi: 79, role: 'chord', vel: 0.90, legato: true }, // G5
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true, legato: true }, // B5 on 16.979s Warden kill!
    ];
    // Act III: Unstoppable Staircase Dm9 -> Em9 -> Fmaj7#11 -> Abmaj7 -> E7sus4!
    s[11] = [
      { step: 0,  dur: 6, targetMidi: 81, role: 'chord', vel: 0.98, accent: true },
      { step: 6,  dur: 6, targetMidi: 84, role: 'chord', vel: 1.00, legato: true }, // C6!
      { step: 12, dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, legato: true },
    ];
    s[12] = [
      { step: 0,  dur: 8, targetMidi: 77, role: 'chord', vel: 0.94, accent: true, legato: true },
      { step: 8,  dur: 8, targetMidi: 81, role: 'chord', vel: 0.96, legato: true },
    ];
    s[13] = [
      { step: 0,  dur: 6, targetMidi: 83, role: 'chord', vel: 0.99, accent: true }, // B5
      { step: 6,  dur: 6, targetMidi: 86, role: 'chord', vel: 1.00, legato: true }, // D6!!
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.96, legato: true },
    ];
    s[14] = [
      { step: 0,  dur: 8, targetMidi: 79, role: 'chord', vel: 0.95, accent: true, legato: true },
      { step: 8,  dur: 8, targetMidi: 83, role: 'chord', vel: 0.98, legato: true },
    ];
    s[15] = [
      { step: 0,  dur: 6, targetMidi: 84, role: 'chord', vel: 1.00, accent: true }, // C6
      { step: 6,  dur: 6, targetMidi: 83, role: 'chord', vel: 0.98, legato: true }, // B5 (#11!)
      { step: 12, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, legato: true }, // A5
    ];
    s[16] = [
      { step: 0,  dur: 8, targetMidi: 83, role: 'chord', vel: 0.98, accent: true, legato: true },
      { step: 8,  dur: 8, targetMidi: 84, role: 'chord', vel: 1.00, legato: true },
    ];
    s[17] = [
      { step: 0,  dur: 8, targetMidi: 87, role: 'chord', vel: 1.00, accent: true }, // Eb6 summit on Abmaj7!
      { step: 8,  dur: 8, targetMidi: 84, role: 'chord', vel: 0.98, legato: true }, // C6
    ];
    s[18] = [
      { step: 0,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true },
      { step: 4,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true, legato: true },
      { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true, legato: true },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true, legato: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.82, accent: true }];

    return {
      id: 'n4',
      filename: 'candidate_n4.wav',
      title: 'Candidate N4 — Silky Ostinato & Soprano Cry (Dual-Layer Unhurried Anthem + Beatless Gadd9 Bastion)',
      seed: 154704,
      cleanBastionLayout: true,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 88 }),
      counter: buildCustomCounter(chart, [
        [5, 76], [6, 79], [7, 79], [8, 76],
        [9, 79, 0.72], [10, 78, 0.82],
        [11, 77], [12, 81], [13, 79], [14, 83],
        [15, 81], [16, 83], [17, 80], [18, 83], [19, 81],
      ]),
      melodyVoice: 'soprano_glow',
      silkyOstinato: true,
      ritualNodeChimes: true,
      reeseMax: 0.19,
    };
  }

  if (vId === 'm1') {
    // M1 — THE YEARNING LEAP: Iconic wide-interval syncopated anthem climbing higher with every Invert Flash!
    const chart = buildBaseChart(true); // Uses Abmaj7 -> Fm(maj7) -> E7sus4 climax!
    const s = Array.from({ length: SLOTS.length }, () => []);
    // Intro: whispered 3-note seed (E5 -> B4 -> C5) teased at sigil + blackout!
    s[0] = [{ step: 9, dur: 6, targetMidi: 76, role: 'chord', vel: 0.44 }];
    s[2] = [
      { step: 2, dur: 4, targetMidi: 76, role: 'chord', vel: 0.48 },
      { step: 6, dur: 4, targetMidi: 71, role: 'chord', vel: 0.56 },
      { step: 10, dur: 6, targetMidi: 72, role: 'chord', vel: 0.72 },
    ];
    // Act I — Flash #1 (Am9): Iconic Yearning 6th Leap (E5 -> B4 -> C5 -> A5! -> G5 -> E5) + tender answer!
    s[3] = [
      { step: 0, dur: 3, targetMidi: 76, role: 'chord', vel: 0.90, accent: true }, // E5
      { step: 3, dur: 3, targetMidi: 71, role: 'chord', vel: 0.76 },               // B4
      { step: 6, dur: 2, targetMidi: 72, role: 'chord', vel: 0.82 },               // C5
      { step: 8, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true }, // A5 LEAP!
      { step: 12, dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },              // G5
      { step: 14, dur: 2, targetMidi: 76, role: 'chord', vel: 0.80 },              // E5
    ];
    s[4] = [
      { step: 0, dur: 4, targetMidi: 74, role: 'passing', vel: 0.84, accent: true }, // D5
      { step: 4, dur: 4, targetMidi: 76, role: 'chord',   vel: 0.86 },               // E5
      { step: 8, dur: 6, targetMidi: 72, role: 'chord',   vel: 0.80 },               // C5 sigh + breath!
      { step: 14, dur: 2, targetMidi: 74, role: 'passing', vel: 0.76 },              // D5 pickup
    ];
    // Flash #2 (Cmaj9): Sequence lifts higher (G5 -> D5 -> E5 -> B5! -> A5 -> G5)!
    s[5] = [
      { step: 0, dur: 3, targetMidi: 79, role: 'chord', vel: 0.92, accent: true }, // G5
      { step: 3, dur: 3, targetMidi: 74, role: 'chord', vel: 0.78 },               // D5
      { step: 6, dur: 2, targetMidi: 76, role: 'chord', vel: 0.84 },               // E5
      { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.96, accent: true }, // B5 SOAR!
      { step: 12, dur: 2, targetMidi: 81, role: 'passing', vel: 0.86 },            // A5
      { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.82 },              // G5
    ];
    s[6] = [
      { step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.86, accent: true },
      { step: 4, dur: 4, targetMidi: 79, role: 'chord', vel: 0.88 },
      { step: 8, dur: 6, targetMidi: 74, role: 'chord', vel: 0.82 },
      { step: 14, dur: 2, targetMidi: 76, role: 'chord', vel: 0.80 },
    ];
    // Flash #3 (Fmaj9): Golden pre-Bastion crest (A5 -> E5 -> G5 -> C6!! -> B5 -> A5 -> G5)!
    s[7] = [
      { step: 0, dur: 3, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
      { step: 3, dur: 3, targetMidi: 76, role: 'chord', vel: 0.82 },               // E5
      { step: 6, dur: 2, targetMidi: 79, role: 'chord', vel: 0.88 },               // G5
      { step: 8, dur: 4, targetMidi: 84, role: 'chord', vel: 0.98, accent: true }, // C6 CREST!
      { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.88 },              // A5
      { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },              // G5
    ];
    s[8] = [
      { step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.88, accent: true },
      { step: 4, dur: 4, targetMidi: 79, role: 'chord', vel: 0.90 },
      { step: 8, dur: 8, targetMidi: 76, role: 'chord', vel: 0.84 },
    ];
    // Act II — Bastion (Dm9): Haunting naked half-time echo of the leap -> Gadd9 glass climb into Flash #4!
    s[9] = [
      { step: 0, dur: 6, targetMidi: 81, role: 'chord', vel: 0.82, accent: true }, // A5
      { step: 6, dur: 4, targetMidi: 77, role: 'chord', vel: 0.76 },               // F5
      { step: 10, dur: 6, targetMidi: 76, role: 'chord', vel: 0.78 },              // E5
    ];
    s[10] = [
      { step: 0, dur: 3, targetMidi: 74, role: 'chord', vel: 0.84, accent: true }, // D5
      { step: 3, dur: 3, targetMidi: 79, role: 'chord', vel: 0.88 },               // G5
      { step: 6, dur: 3, targetMidi: 81, role: 'chord', vel: 0.92 },               // A5
      { step: 9, dur: 3, targetMidi: 83, role: 'chord', vel: 0.96, accent: true }, // B5
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
    ];
    // Act III — Double-Drop (Slots 11..18): Triumphant anthem unleashed + breathtaking Abmaj7 -> Fm(maj7) -> 4 Nodes!
    s[11] = [
      { step: 0, dur: 3, targetMidi: 81, role: 'chord', vel: 0.98, accent: true }, // A5
      { step: 3, dur: 3, targetMidi: 76, role: 'chord', vel: 0.86 },               // E5
      { step: 6, dur: 2, targetMidi: 79, role: 'chord', vel: 0.90 },               // G5
      { step: 8, dur: 4, targetMidi: 84, role: 'chord', vel: 1.00, accent: true }, // C6!
      { step: 12, dur: 2, targetMidi: 83, role: 'chord', vel: 0.90 },              // B5
      { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.88 },              // G5
    ];
    s[12] = [
      { step: 0, dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, accent: true },
      { step: 4, dur: 4, targetMidi: 79, role: 'chord', vel: 0.90 },
      { step: 8, dur: 4, targetMidi: 76, role: 'chord', vel: 0.88 },
      { step: 12, dur: 4, targetMidi: 79, role: 'chord', vel: 0.90 },
    ];
    s[13] = [ // Flash #5 Eclipse (Cmaj9) — Solar bloom!
      { step: 0, dur: 3, targetMidi: 79, role: 'chord', vel: 0.96, accent: true },
      { step: 3, dur: 3, targetMidi: 76, role: 'chord', vel: 0.86 },
      { step: 6, dur: 2, targetMidi: 79, role: 'chord', vel: 0.92 },
      { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5
      { step: 12, dur: 2, targetMidi: 84, role: 'chord', vel: 0.96 },              // C6
      { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.90 },              // G5
    ];
    s[14] = [
      { step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.90, accent: true },
      { step: 4, dur: 4, targetMidi: 79, role: 'chord', vel: 0.94 },
      { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.96 },
      { step: 12, dur: 4, targetMidi: 84, role: 'chord', vel: 0.98 },
    ];
    s[15] = [ // Flash #6 High-Heat Dome (Abmaj7) — CHROMATIC MEDIANT CRY!
      { step: 0, dur: 4, targetMidi: 84, role: 'chord', vel: 1.00, accent: true }, // C6!
      { step: 4, dur: 3, targetMidi: 79, role: 'chord', vel: 0.92 },               // G5
      { step: 7, dur: 3, targetMidi: 80, role: 'chord', vel: 0.96, accent: true }, // Ab5!
      { step: 10, dur: 6, targetMidi: 75, role: 'chord', vel: 0.92 },              // Eb5 soaring ache!
    ];
    s[16] = [
      { step: 0, dur: 4, targetMidi: 79, role: 'chord', vel: 0.94, accent: true },
      { step: 4, dur: 4, targetMidi: 80, role: 'chord', vel: 0.96 },
      { step: 8, dur: 4, targetMidi: 84, role: 'chord', vel: 0.98, accent: true },
      { step: 12, dur: 4, targetMidi: 79, role: 'chord', vel: 0.92 },
    ];
    s[17] = [ // Flash #7 Final Ritual (Fm(maj7)) — Heartbreaking dark gleam!
      { step: 0, dur: 4, targetMidi: 80, role: 'chord', vel: 0.98, accent: true }, // Ab5
      { step: 4, dur: 4, targetMidi: 76, role: 'chord', vel: 0.94 },               // E5 (maj7!)
      { step: 8, dur: 4, targetMidi: 77, role: 'chord', vel: 0.94, accent: true }, // F5
      { step: 12, dur: 4, targetMidi: 76, role: 'chord', vel: 0.92 },              // E5
    ];
    s[18] = [ // 4 Ritual Nodes (E7sus4) -> 29.817s Victory!
      { step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true },
      { step: 4, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
      { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.80, accent: true }];

    return {
      id: 'm1',
      filename: 'candidate_m1.wav',
      title: 'Candidate M1 — The Yearning Leap (Wide-Interval Anthem Climbing Every Flash + Abmaj7->FmMaj7)',
      seed: 154601,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 86 }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: true }),
      melodyVoice: 'cand3_glass_piano',
      ritualNodeChimes: true,
      reeseMax: 0.20,
    };
  }

  if (vId === 'm2') {
    // M2 — STAINED-GLASS WATERFALL: Rapid 16th-note crystalline cascades splashing right onto EVERY Invert Flash,
    // landing on long glowing resonant holds, answered by tender rising 3-note sighs!
    const chart = buildBaseChart(false);
    const s = Array.from({ length: SLOTS.length }, () => []);
    s[0] = [{ step: 9, dur: 6, targetMidi: 81, role: 'chord', vel: 0.42 }];
    // Blackout ascending pre-splash!
    s[2] = [
      { step: 6, dur: 2, targetMidi: 72, role: 'chord', vel: 0.48 },
      { step: 8, dur: 2, targetMidi: 76, role: 'chord', vel: 0.58 },
      { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.68 },
      { step: 12, dur: 4, targetMidi: 81, role: 'chord', vel: 0.82 },
    ];
    const splashBar = (top4, holdM, tailM, velBoost = 1.0) => [
      { step: 0, dur: 1, targetMidi: top4[0], role: 'chord', vel: clamp(0.94 * velBoost, 0.5, 1.0), accent: true },
      { step: 1, dur: 1, targetMidi: top4[1], role: 'chord', vel: clamp(0.86 * velBoost, 0.5, 1.0) },
      { step: 2, dur: 1, targetMidi: top4[2], role: 'chord', vel: clamp(0.82 * velBoost, 0.5, 1.0) },
      { step: 3, dur: 1, targetMidi: top4[3], role: 'chord', vel: clamp(0.78 * velBoost, 0.5, 1.0) },
      { step: 4, dur: 8, targetMidi: holdM,   role: 'chord', vel: clamp(0.92 * velBoost, 0.5, 1.0), accent: true }, // LONG GLOWING HOLD!
      { step: 12, dur: 4, targetMidi: tailM,  role: 'chord', vel: clamp(0.80 * velBoost, 0.5, 1.0) },
    ];
    const riseBar = (n1, n2, n3, n4, velBoost = 1.0) => [
      { step: 0, dur: 4, targetMidi: n1, role: 'chord', vel: clamp(0.80 * velBoost, 0.5, 1.0) },
      { step: 4, dur: 4, targetMidi: n2, role: 'chord', vel: clamp(0.84 * velBoost, 0.5, 1.0), accent: true },
      { step: 8, dur: 4, targetMidi: n3, role: 'chord', vel: clamp(0.88 * velBoost, 0.5, 1.0) },
      { step: 12, dur: 4, targetMidi: n4, role: 'chord', vel: clamp(0.92 * velBoost, 0.5, 1.0), accent: true },
    ];
    // Act I: Flashes #1 (Am9), #2 (Cmaj9), #3 (Fmaj9)
    s[3] = splashBar([81, 79, 76, 72], 71, 76, 0.94); // A5-G5-E5-C5 -> B4 hold -> E5!
    s[4] = riseBar(72, 74, 76, 79, 0.92);             // C5 -> D5 -> E5 -> G5
    s[5] = splashBar([83, 79, 76, 74], 72, 79, 0.96); // B5-G5-E5-D5 -> C5 hold -> G5!
    s[6] = riseBar(74, 76, 79, 81, 0.94);             // D5 -> E5 -> G5 -> A5
    s[7] = splashBar([84, 81, 79, 76], 76, 81, 0.98); // C6-A5-G5-E5 -> E5 hold -> A5!
    s[8] = riseBar(76, 79, 81, 76, 0.94);
    // Act II: Bastion Dm9 slow crystalline droplets -> Gadd9 upward waterfall into Flash #4!
    s[9] = [
      { step: 0, dur: 6, targetMidi: 81, role: 'chord', vel: 0.80, accent: true },
      { step: 6, dur: 5, targetMidi: 77, role: 'chord', vel: 0.74 },
      { step: 11, dur: 5, targetMidi: 76, role: 'chord', vel: 0.76 },
    ];
    s[10] = [
      { step: 0, dur: 2, targetMidi: 74, role: 'chord', vel: 0.84, accent: true },
      { step: 2, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
      { step: 4, dur: 2, targetMidi: 81, role: 'chord', vel: 0.90, accent: true },
      { step: 6, dur: 2, targetMidi: 83, role: 'chord', vel: 0.92 },
      { step: 8, dur: 1, targetMidi: 83, role: 'chord', vel: 0.94 },
      { step: 9, dur: 1, targetMidi: 81, role: 'chord', vel: 0.90 },
      { step: 10, dur: 1, targetMidi: 79, role: 'chord', vel: 0.88 },
      { step: 11, dur: 1, targetMidi: 81, role: 'chord', vel: 0.92 },
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 gleam!
    ];
    // Act III: Blinding stained-glass splashes on Flash #4 (Am9), #5 (Cmaj9), #6 (Abmaj7!), #7 (Dm9 -> E7sus4)!
    s[11] = splashBar([84, 83, 81, 79], 76, 81, 1.02); // C6-B5-A5-G5 -> E5 -> A5!
    s[12] = riseBar(76, 79, 81, 83, 0.98);
    s[13] = splashBar([86, 83, 79, 76], 79, 83, 1.02); // D6-B5-G5-E5 -> G5 -> B5!
    s[14] = riseBar(76, 79, 83, 84, 1.00);
    s[15] = splashBar([84, 80, 79, 75], 80, 84, 1.04); // C6-Ab5-G5-Eb5 -> Ab5 -> C6 (Abmaj7 SHATTER!!)!
    s[16] = riseBar(75, 79, 80, 84, 1.00);
    s[17] = splashBar([84, 81, 77, 74], 76, 81, 1.02); // Dm9 Ritual splash!
    s[18] = [
      { step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true },
      { step: 4, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
      { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.80, accent: true }];

    return {
      id: 'm2',
      filename: 'candidate_m2.wav',
      title: 'Candidate M2 — Stained-Glass Waterfall (16th-Note Flash Cascades + Glowing Rhodes/Glass Holds)',
      seed: 154602,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 88 }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: false }),
      melodyVoice: 'glass_and_rhodes',
      ritualNodeChimes: true,
      reeseMax: 0.18,
    };
  }

  if (vId === 'm3') {
    // M3 — POLYRHYTHMIC 3-AGAINST-4 SPIRAL: Obsessive forward-moving cross-rhythm whose crest rises on every Flash!
    const chart = buildBaseChart(true);
    const s = Array.from({ length: SLOTS.length }, () => []);
    const spiral = (a, b, c, d, v = 0.92) => [
      { step: 0,  dur: 3, targetMidi: a, role: 'chord', vel: v,        accent: true },
      { step: 3,  dur: 3, targetMidi: b, role: 'chord', vel: v * 0.86 },
      { step: 6,  dur: 3, targetMidi: c, role: 'chord', vel: v * 1.04, accent: true }, // Cross-rhythm peak!
      { step: 9,  dur: 3, targetMidi: b, role: 'chord', vel: v * 0.84 },
      { step: 12, dur: 2, targetMidi: d, role: 'chord', vel: v * 0.94, accent: true },
      { step: 14, dur: 2, targetMidi: c, role: 'chord', vel: v * 0.88 },
    ];
    s[0] = [{ step: 9, dur: 6, targetMidi: 76, role: 'chord', vel: 0.42 }];
    s[2] = spiral(69, 72, 76, 71, 0.64); // Underwater rising spiral!
    // Act I: Crest climbs E5 -> G5 -> A5!
    s[3] = spiral(69, 72, 76, 71, 0.90); // Am9  (peak E5)
    s[4] = spiral(71, 72, 76, 74, 0.92);
    s[5] = spiral(72, 76, 79, 74, 0.94); // Cmaj9 (peak G5)
    s[6] = spiral(74, 76, 79, 76, 0.94);
    s[7] = spiral(72, 76, 81, 79, 0.96); // Fmaj9 (peak A5)
    s[8] = spiral(76, 79, 81, 76, 0.94);
    // Act II: Bastion unwinds into sparse chimes -> re-coils upward through Gadd9!
    s[9] = [
      { step: 0, dur: 6, targetMidi: 77, role: 'chord', vel: 0.80, accent: true },
      { step: 6, dur: 5, targetMidi: 76, role: 'chord', vel: 0.74 },
      { step: 11, dur: 5, targetMidi: 74, role: 'chord', vel: 0.76 },
    ];
    s[10] = spiral(74, 79, 83, 81, 0.94); // Gadd9 coiled climb -> B5!
    // Act III: Full double-octave soaring spiral (C6 -> D6 -> Abmaj7 C6/G5 -> FmMaj7 Ab5/E5 -> 4 Nodes!)
    s[11] = spiral(76, 81, 84, 83, 0.98); // Am9  (E5-A5-C6-B5!)
    s[12] = spiral(79, 81, 84, 81, 0.96);
    s[13] = spiral(76, 79, 83, 84, 0.98); // Cmaj9 (Eclipse!)
    s[14] = spiral(79, 83, 86, 83, 0.98); // D6 solar crest!
    s[15] = spiral(75, 80, 84, 79, 1.00); // Abmaj7 (Eb5-Ab5-C6-G5 CHILLS!!)
    s[16] = spiral(79, 80, 84, 80, 0.98);
    s[17] = spiral(72, 76, 80, 77, 0.98); // Fm(maj7) (C5-E5-Ab5-F5!)
    s[18] = [
      { step: 0, dur: 3, targetMidi: 74, role: 'chord', vel: 0.92, accent: true },
      { step: 3, dur: 3, targetMidi: 76, role: 'chord', vel: 0.94 },
      { step: 6, dur: 3, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
      { step: 9, dur: 3, targetMidi: 83, role: 'chord', vel: 0.98 },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.80, accent: true }];

    return {
      id: 'm3',
      filename: 'candidate_m3.wav',
      title: 'Candidate M3 — 3-Against-4 Polyrhythmic Spiral (Rising Crest Every Flash + Supersaw Pluck Sheen)',
      seed: 154603,
      chart,
      melody: realizeThemeOnChart(chart, s, { lo: 64, hi: 88 }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: true }),
      melodyVoice: 'cand3_glass_piano',
      supersawFlashHits: true,
      ritualNodeChimes: true,
      reeseMax: 0.22,
    };
  }

  if (vId === 'm4') {
    // M4 — HAUNTED CALL-AND-RESPONSE DUET: Breathy Ethereal Flute calls on Beats 1-2 (L),
    // Warm Felt Piano + Crystal Harp answers on Beats 3-4 (R), uniting on the Bastion Climb & Climax!
    const chart = buildBaseChart(true);
    const s = Array.from({ length: SLOTS.length }, () => []);
    // Helper: roleTag 'call' -> Flute+Glass (Left), 'reply' -> Felt Piano+Rhodes (Right), 'unison' -> Both!
    const duetBar = (c1, c2, r1, r2, r3, v = 0.90) => [
      { step: 0,  dur: 4, targetMidi: c1, role: 'chord',   vel: v,        accent: true, duet: 'call' },
      { step: 4,  dur: 4, targetMidi: c2, role: 'chord',   vel: v * 0.94, legato: true, duet: 'call' },
      { step: 8,  dur: 3, targetMidi: r1, role: 'chord',   vel: v * 0.88, accent: true, duet: 'reply' },
      { step: 11, dur: 3, targetMidi: r2, role: 'passing', vel: v * 0.82, duet: 'reply' },
      { step: 14, dur: 2, targetMidi: r3, role: 'chord',   vel: v * 0.84, duet: 'reply' },
    ];
    s[0] = [{ step: 9, dur: 6, targetMidi: 76, role: 'chord', vel: 0.44, duet: 'call' }];
    s[2] = [
      { step: 4, dur: 6, targetMidi: 76, role: 'chord', vel: 0.56, duet: 'call' },
      { step: 10, dur: 6, targetMidi: 79, role: 'chord', vel: 0.72, legato: true, duet: 'call' },
    ];
    // Act I: Conversational lyrical duet!
    s[3] = duetBar(76, 81, 79, 76, 72, 0.90); // Flute: E5->A5 | Piano: G5-E5-C5
    s[4] = duetBar(71, 76, 74, 72, 71, 0.88); // Flute: B4->E5 | Piano: D5-C5-B4
    s[5] = duetBar(79, 83, 79, 76, 74, 0.92); // Flute: G5->B5 | Piano: G5-E5-D5
    s[6] = duetBar(76, 79, 76, 74, 72, 0.90);
    s[7] = duetBar(81, 84, 81, 79, 76, 0.94); // Flute: A5->C6 | Piano: A5-G5-E5
    s[8] = duetBar(79, 76, 79, 76, 74, 0.90);
    // Act II: Bastion — Solo Haunted Flute alone in the dark void -> Unison Climb on Gadd9 into Flash #4!
    s[9] = [
      { step: 0, dur: 8, targetMidi: 77, role: 'chord', vel: 0.84, accent: true, duet: 'call' },
      { step: 8, dur: 8, targetMidi: 76, role: 'chord', vel: 0.80, legato: true, duet: 'call' },
    ];
    s[10] = [
      { step: 0, dur: 4, targetMidi: 74, role: 'chord', vel: 0.86, accent: true, duet: 'unison' },
      { step: 4, dur: 4, targetMidi: 79, role: 'chord', vel: 0.90, legato: true, duet: 'unison' },
      { step: 8, dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, legato: true, duet: 'unison' },
      { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true, legato: true, duet: 'unison' },
    ];
    // Act III: Ecstatic soaring duet across Flash #4 -> Eclipse -> Abmaj7 -> Fm(maj7) -> Victory!
    s[11] = duetBar(81, 84, 83, 81, 79, 0.96);
    s[12] = duetBar(79, 81, 79, 76, 79, 0.94);
    s[13] = duetBar(83, 86, 83, 79, 76, 0.98); // Eclipse solar high duet!
    s[14] = duetBar(79, 83, 84, 83, 79, 0.96);
    s[15] = duetBar(84, 80, 79, 75, 80, 1.00); // Abmaj7: Flute C6->Ab5 | Piano G5-Eb5-Ab5!
    s[16] = duetBar(79, 84, 80, 79, 75, 0.96);
    s[17] = duetBar(80, 76, 77, 76, 72, 0.98); // Fm(maj7): Flute Ab5->E5 | Piano F5-E5-C5!
    s[18] = [
      { step: 0, dur: 4, targetMidi: 76, role: 'chord', vel: 0.94, accent: true, duet: 'unison' },
      { step: 4, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true, legato: true, duet: 'unison' },
      { step: 8, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true, legato: true, duet: 'unison' },
      { step: 12, dur: 4, targetMidi: 86, role: 'chord', vel: 1.00, accent: true, legato: true, duet: 'unison' },
    ];
    s[19] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.80, accent: true, duet: 'unison' }];

    // Preserve duet tags through realizeThemeOnChart
    const realized = realizeThemeOnChart(chart, s, { lo: 64, hi: 88 });
    let rIdx = 0;
    for (let b = 0; b < s.length; b++) {
      for (const orig of s[b]) {
        if (realized[rIdx]) realized[rIdx].duet = orig.duet ?? 'unison';
        rIdx++;
      }
    }

    return {
      id: 'm4',
      filename: 'candidate_m4.wav',
      title: 'Candidate M4 — Haunted Call-and-Response Duet (Ethereal Flute Call / Piano+Glass Reply)',
      seed: 154604,
      chart,
      melody: realized,
      counter: buildSkyChoirCounter(chart, { useFmMaj7: true }),
      melodyVoice: 'duet_flute_piano',
      extraCelestaArp: true,
      ritualNodeChimes: true,
      reeseMax: 0.19,
    };
  }

  if (vId === 'v1') {
    const chart = buildBaseChart(false);
    return {
      id: 'v1',
      filename: 'candidate_3_v1.wav',
      title: 'Candidate 3-V1 — Faithful Crystalline Magic (Frame-Locked to All 8 New-Trailer Flashes + Clean Finale)',
      seed: 154501,
      chart,
      melody: buildCand3FallbackMotif(chart, { sparklePickups: true }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: false }),
      halftimeAct1Start: false,
      extraCelestaArp: false,
      rhodesCallResponse: false,
      supersawFlashHits: false,
      useSoaringStrings: false,
      ritualNodeChimes: true,
      reeseMax: 0.18,
    };
  }
  if (vId === 'v2') {
    const chart = buildBaseChart(false);
    return {
      id: 'v2',
      filename: 'candidate_3_v2.wav',
      title: 'Candidate 3-V2 — Halftime-to-Doubletime Switch + Celestial 5-vs-16 Sparkle Cascades',
      seed: 154502,
      chart,
      melody: buildCand3FallbackMotif(chart, { sparklePickups: true }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: false }),
      halftimeAct1Start: true,   // Sleek heavy halftime drop on Flash #1 -> explodes doubletime Think/Amen on Flash #2!
      extraCelestaArp: true,     // Ethereal 5-vs-16 octave-higher glass sparkles blooming in Bastion & Double-Drop!
      rhodesCallResponse: false,
      supersawFlashHits: false,
      useSoaringStrings: false,
      ritualNodeChimes: true,
      reeseMax: 0.22,
    };
  }
  if (vId === 'v3') {
    const chart = buildBaseChart(true); // Abmaj7 -> Fm(maj7) -> E7sus4 heartbreak ritual!
    return {
      id: 'v3',
      filename: 'candidate_3_v3.wav',
      title: 'Candidate 3-V3 — Neon-Nostalgic Rhodes Counterpoint + Abmaj7->Fm(maj7) Ritual Finale',
      seed: 154503,
      chart,
      melody: buildCand3FallbackMotif(chart, { useFmMaj7: true, sparklePickups: true }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: true }),
      halftimeAct1Start: false,
      extraCelestaArp: false,
      rhodesCallResponse: true,  // Warm glassy Rhodes lyrical counter-melody weaving with Candidate 3's harp!
      supersawFlashHits: false,
      useSoaringStrings: false,
      ritualNodeChimes: true,
      reeseMax: 0.19,
    };
  }
  if (vId === 'v4') {
    const chart = buildBaseChart(true);
    return {
      id: 'v4',
      filename: 'candidate_3_v4.wav',
      title: 'Candidate 3-V4 — Hyper-Glitch Flash Accents + Supersaw Stabs + Soaring Strings Overload',
      seed: 154504,
      chart,
      melody: buildCand3FallbackMotif(chart, { useFmMaj7: true, sparklePickups: false }),
      counter: buildSkyChoirCounter(chart, { useFmMaj7: true }),
      halftimeAct1Start: false,
      extraCelestaArp: true,
      rhodesCallResponse: false,
      supersawFlashHits: true,   // Crisp wide supersaw-pluck harmonic hits locked onto every Invert Flash downbeat!
      useSoaringStrings: true,   // 5-voice bowed chamber strings soaring through Eclipse & High-Heat Dome!
      ritualNodeChimes: true,
      reeseMax: 0.24,
    };
  }
  throw new Error(`Unknown variant: ${vId}`);
}

// ---------------------------------------------------------------- Frame-Locked Renderer

function renderVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const N = Math.round((TARGET_DURATION + 0.25) * SR);
  const targetN = Math.round(TARGET_DURATION * SR);
  const cleanLayout = !!spec.cleanBastionLayout;
  const slots = cleanLayout ? SLOTS_CLEAN : SLOTS;
  const tBridge = cleanLayout ? T_BRIDGE_CLEAN : T_BRIDGE;
  const slotAt = t => slotAtTimeIn(slots, t);
  const slotChord = s => spec.chart[clamp(s, 0, spec.chart.length - 1)];
  const timeChord = t => slotChord(slotAt(t));

  const pitchedEvents = [];
  for (const n of spec.melody) pitchedEvents.push({ ...n, layer: 'melody' });
  for (const n of spec.counter) pitchedEvents.push({ ...n, layer: 'counter' });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  const motifL = new Float32Array(N), motifR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);
  const revSendL = new Float32Array(N), revSendR = new Float32Array(N);
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);
  const rideDryL = new Float32Array(N), rideDryR = new Float32Array(N);

  const kickTimes = [];
  const mainSnareTimes = [];

  // 1. Time-Reversed Cathedral Reverb Sucks landing DEAD-ON Flash #1 (4.467s), Bastion (13.667s), and Flash #4 (17.367s)!
  const revCues = cleanLayout
    ? [
        { landSec: T_DROP1 - 0.01,   slotIdx: 3,  dur: 1.75, gain: 0.68 },
        { landSec: T_DROP2 - 0.01,   slotIdx: 11, dur: BAR_SEC - 0.02, gain: 0.84 }, // Exact 1-bar calm cathedral inhale!
      ]
    : [
        { landSec: T_DROP1 - 0.01,   slotIdx: 3,  dur: 1.75, gain: 0.68 },
        { landSec: T_BASTION - 0.01, slotIdx: 9,  dur: 1.05, gain: 0.42 },
        { landSec: T_DROP2 - 0.01,   slotIdx: 11, dur: 1.65, gain: 0.86 },
      ];
  for (const rc of revCues) {
    const [rL, rR] = renderReverseHarmonicSuck(slotChord(rc.slotIdx), rc.dur, rc.gain, rng);
    mixAddStereo(fxL, fxR, Math.round((rc.landSec - rc.dur) * SR), rL, rR, 1.0);
  }

  // 2. Theatrical Sub-Impact Booms locked DEAD-ON Flash #1, Bastion Warden Kill (cleanLayout), Flash #4, Flash #6 Dome, and Flash #8 Victory!
  const boomCues = [
    [T_DROP1,   3,  0.80, 1.3],
    ...(cleanLayout ? [[T_BRIDGE_CLEAN + 12 * STEP_SEC, 10, 0.56, 0.50]] : []), // Crisp Beat-4 Warden shatter at 16.979s (4ms from 16.983s!)
    [T_DROP2,   11, 1.02, 1.8],
    [23.567,    15, 0.72, 1.2],
    [T_VICTORY, 19, 0.96, 2.8],
  ];
  for (const [tHit, slotIdx, vel, dur] of boomCues) {
    const [bL, bR] = renderImpactBoom(slotChord(slotIdx).bassMidi, dur, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 1.0);
  }

  // 3. Render Lead Melody Stem (Zero-warp BAR_SEC timing in cleanLayout metric slots!)
  for (const note of spec.melody) {
    const sl = slots[note.bar];
    const gridSpan = (cleanLayout && sl.role !== 'bastion_float' && sl.role !== 'void' && sl.role !== 'outro')
      ? BAR_SEC
      : sl.dur;
    const startSec = sl.t0 + (note.step / 16) * gridSpan;
    if (cleanLayout && sl.role !== 'outro' && startSec >= sl.t0 + sl.dur - 0.015) continue;
    const startIdx = Math.round(startSec * SR);
    const durSec = Math.max(0.11, (note.dur / 16) * gridSpan);
    const isSusp = sl.role === 'bastion_susp' || sl.role === 'bastion_float';
    const isBridge = sl.role === 'bastion_bridge' || sl.role === 'bastion_inhale';
    const isClimax = sl.role === 'act3';
    const isOutro = sl.role === 'outro';

    const voice = spec.melodyVoice ?? 'cand3_glass_piano';

    if (voice === 'glass_and_rhodes') {
      const [dL, dR] = renderDreamPluck(note.m, note.vel, {
        pan: Math.sin(note.step * 0.85 + note.bar) * 0.48,
        brightness: isClimax ? 1.06 : (isSusp ? 0.96 : 1.02),
        decaySec: isOutro ? 2.6 : (isSusp ? 1.85 : (note.dur >= 4 ? 1.45 : 0.72)),
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.66);
      if (note.dur >= 3 || note.accent || isOutro || isSusp || isBridge) {
        const [rL, rR] = renderRhodesDreamNote(note.m - (isClimax && note.dur >= 4 ? 12 : 0), durSec, note.vel * 0.76, {
          brightness: isClimax ? 1.08 : 0.96, sustainSec: isOutro ? 3.5 : (isSusp ? 1.8 : 1.35), rng,
        });
        mixAddStereo(motifL, motifR, startIdx, rL, rR, 0.56);
      }
    } else if (voice === 'n3_cascade_flute') {
      if (isSusp || isBridge) {
        // Haunted gothic solo flute + distant echoing felt piano in beatless Bastion!
        const [fL, fR] = renderEtherealFluteNote(note.m, durSec, note.vel * 0.94, {
          glideFrom: note.glideFrom, brightness: isBridge ? 1.08 : 0.96,
          releaseSec: isSusp ? 0.95 : 0.45, pan: -0.14, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, fL, fR, 0.88);
        const [pL, pR] = renderFeltPianoNote(note.m - 12, durSec, note.vel * 0.64, {
          brightness: 0.94, sustainSec: 1.9, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.46);
      } else {
        const [dL, dR] = renderDreamPluck(note.m, note.vel, {
          pan: Math.sin(note.step * 0.85 + note.bar) * 0.50,
          brightness: isClimax ? 1.07 : 1.02,
          decaySec: isOutro ? 2.6 : (note.dur >= 4 ? 1.35 : 0.72),
          rng,
        });
        mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.68);
        if (note.accent || note.dur >= 3 || isOutro) {
          const [pL, pR] = renderFeltPianoNote(note.m - (isClimax ? 12 : 0), durSec, note.vel * 0.70, {
            brightness: 1.02, sustainSec: isOutro ? 3.5 : 1.3, rng,
          });
          mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.50);
        }
        if (spec.supersawFlashHits && isClimax && note.accent) {
          const [swL, swR] = renderSupersawPluckNote(note.m, durSec, note.vel * 0.68, {
            brightness: 1.08, sustainSec: 0.45, rng,
          });
          mixAddStereo(motifL, motifR, startIdx, swL, swR, 0.38);
        }
      }
    } else if (voice === 'soprano_glow') {
      // Sweeping lyrical soprano: Ethereal Flute + Singing Rhodes + Bowed Violin Halo!
      const [fL, fR] = renderEtherealFluteNote(note.m, durSec, note.vel * 0.88, {
        glideFrom: note.glideFrom, brightness: isClimax ? 1.08 : 1.00,
        releaseSec: isOutro ? 2.6 : (isSusp ? 0.95 : 0.48), pan: -0.16, rng,
      });
      const [rL, rR] = renderRhodesDreamNote(note.m, durSec, note.vel * 0.82, {
        brightness: isClimax ? 1.08 : 0.98, sustainSec: isOutro ? 3.5 : 1.45, rng,
      });
      mixAddStereo(motifL, motifR, startIdx, fL, fR, 0.76);
      mixAddStereo(motifL, motifR, startIdx, rL, rR, 0.62);
      if (isClimax || isBridge) {
        const [bL, bR] = renderBowedStringNote(note.m, durSec, note.vel * 0.70, {
          glideFrom: note.glideFrom, pan: 0.18, brightness: 1.08, pressure: isClimax ? 0.70 : 0.48,
          attackSec: 0.09, releaseSec: 0.45, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, bL, bR, 0.48);
      }
      if (note.accent || isOutro) {
        const [dL, dR] = renderDreamPluck(note.m, note.vel * 0.62, {
          pan: 0.12, brightness: 1.08, decaySec: isOutro ? 2.6 : 1.2, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.42);
      }
    } else if (voice === 'duet_flute_piano') {
      const dRole = note.duet ?? 'unison';
      if (dRole === 'call' || dRole === 'unison') {
        const [fL, fR] = renderEtherealFluteNote(note.m, durSec, note.vel, {
          glideFrom: note.glideFrom, brightness: isClimax ? 1.08 : 0.98,
          releaseSec: isOutro ? 2.6 : (isSusp ? 0.75 : 0.40), pan: dRole === 'unison' ? 0 : -0.26, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, fL, fR, 0.84);
        const [dL, dR] = renderDreamPluck(note.m, note.vel * 0.52, {
          pan: -0.32, brightness: 1.04, decaySec: isOutro ? 2.4 : 0.90, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.36);
      }
      if (dRole === 'reply' || dRole === 'unison') {
        const [pL, pR] = renderFeltPianoNote(note.m, durSec, note.vel, {
          brightness: isClimax ? 1.06 : 0.98, sustainSec: isOutro ? 3.5 : 1.3, rng,
        });
        const [rL, rR] = renderRhodesDreamNote(note.m, durSec, note.vel * 0.70, {
          brightness: 1.02, sustainSec: 1.1, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.62);
        mixAddStereo(motifL, motifR, startIdx, rL, rR, 0.48);
      }
    } else {
      // Default Candidate 3 Glass Harp + Felt Piano accents!
      const [dL, dR] = renderDreamPluck(note.m, note.vel, {
        pan: Math.sin(note.step * 0.85 + note.bar) * 0.48,
        brightness: isClimax ? 1.04 : (isSusp ? 0.95 : 1.00),
        decaySec: isOutro ? 2.6 : (isSusp ? 1.85 : 0.80),
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.64);

      if (note.accent || isClimax || isOutro || isBridge) {
        const [pL, pR] = renderFeltPianoNote(note.m - (isClimax ? 12 : 0), durSec, note.vel * (isBridge ? 0.76 : 0.66), {
          brightness: isBridge ? 1.04 : 0.98, sustainSec: isOutro ? 3.5 : 1.25, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, pL, pR, isBridge ? 0.54 : 0.46);
      }

      if (spec.supersawFlashHits && (isClimax || isBridge) && note.accent) {
        const [swL, swR] = renderSupersawPluckNote(note.m, durSec, note.vel * 0.72, {
          brightness: 1.08, sustainSec: 0.45, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, swL, swR, 0.44);
      }
    }
  }

  // Legacy extra glowing B5 pickup bell (only for legacy v1..v4 / m1..m4 layout; cleanLayout uses bespoke Beat-4 Warden kill pickup!)
  if (!cleanLayout) {
    const tPick = T_DROP2 - 0.16;
    const [dL, dR] = renderDreamPluck(83, 0.94, { pan: 0, brightness: 1.12, decaySec: 0.9, rng });
    mixAddStereo(motifL, motifR, Math.round(tPick * SR), dL, dR, 0.65);
  }

  // Tempo-locked dotted-16th ping-pong delay on Motif stem (signature Candidate 3 cascading flow!)
  const [motifWetL, motifWetR] = applyPingPongDelay(motifL, motifR, Math.round(3 * STEP_SEC * SR), 0.44, 0.46);
  mixAddStereo(musicL, musicR, 0, motifWetL, motifWetR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, motifWetL, motifWetR, 0.50);

  // 3A. Candidate N4: Silky Shimmering 16th-Note Glass Floor (mid-upper register E4-E5, silent during beatless Bastion!)
  if (spec.silkyOstinato) {
    const ostL = new Float32Array(N), ostR = new Float32Array(N);
    const pat = [0, 2, 1, 3, 2, 4, 3, 1];
    for (let sIdx = 2; sIdx <= 18; sIdx++) {
      const sl = slots[sIdx], ch = slotChord(sIdx);
      if (sl.role === 'bastion_float') continue; // Completely serene & open during beatless Bastion!
      const tones = chordTonesInRange(ch, 60, 77, true);
      if (tones.length < 3) continue;
      for (let st = 0; st < 16; st++) {
        const tHit = sl.t0 + (st / 16) * BAR_SEC;
        if (tHit >= sl.t0 + sl.dur - 0.015) break;
        if (sl.role === 'intro_build_2' && st < 4) continue;
        if (sl.role === 'bastion_inhale' && st % 2 === 1) continue; // Gentle 8th-note bloom on inhale!
        const m = tones[pat[st % pat.length] % tones.length];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'silky_ostinato' });
        const vel = (st % 4 === 0 ? 0.66 : 0.44) * (sl.role === 'intro_build_2' ? (0.35 + 0.65 * (st / 15)) : (sl.role === 'act3' ? 0.92 : 0.78));
        const [dL, dR] = renderDreamPluck(m, vel, {
          pan: Math.sin(st * 0.9 + sIdx) * 0.58,
          brightness: sl.role === 'act3' ? 1.02 : 0.92,
          decaySec: 0.44,
          rng,
        });
        mixAddStereo(ostL, ostR, Math.round(tHit * SR), dL, dR, 0.34);
      }
    }
    const [oWetL, oWetR] = applyPingPongDelay(ostL, ostR, Math.round(3 * STEP_SEC * SR), 0.38, 0.42);
    mixAddStereo(musicL, musicR, 0, oWetL, oWetR, 1.0);
    mixAddStereo(revSendL, revSendR, 0, oWetL, oWetR, 0.40);
  }

  // 3B. Variant V3: Warm Vintage Rhodes Call-and-Response Counter-Melody!
  if (spec.rhodesCallResponse) {
    const rhL = new Float32Array(N), rhR = new Float32Array(N);
    const rhSpec = [
      [3, [[0, 6, 76], [8, 8, 72]]],
      [4, [[4, 6, 71], [10, 6, 72]]],
      [5, [[0, 6, 79], [8, 8, 76]]],
      [6, [[4, 6, 74], [10, 6, 76]]],
      [7, [[0, 6, 81], [8, 8, 76]]],
      [8, [[4, 6, 79], [10, 6, 76]]],
      [9, [[0, 8, 77], [8, 8, 74]]],
      [10,[[0, 6, 79], [6, 5, 81], [11, 5, 83]]],
      [11,[[0, 8, 81], [8, 8, 76]]],
      [12,[[4, 6, 79], [10, 6, 76]]],
      [13,[[0, 8, 79], [8, 8, 76]]],
      [14,[[4, 6, 74], [10, 6, 76]]],
      [15,[[0, 8, 84], [8, 8, 80]]], // C6 -> Ab5 on Abmaj7!
      [16,[[4, 6, 79], [10, 6, 75]]],
      [17,[[0, 8, 80], [8, 8, 76]]], // Ab5 -> E5 on Fm(maj7)!
      [18,[[0, 6, 74], [6, 5, 81], [11, 5, 83]]],
    ];
    for (const [sIdx, notes] of rhSpec) {
      const sl = SLOTS[sIdx], ch = slotChord(sIdx);
      for (const [st, d, targetM] of notes) {
        const allowed = [...ch.chordPcs, ...ch.extPcs];
        let bestM = targetM, bestD = 99;
        for (let m = 64; m <= 86; m++) {
          if (allowed.includes(((m % 12) + 12) % 12) && !ch.avoidPcs.has(((m % 12) + 12) % 12)) {
            const dist = Math.abs(m - targetM);
            if (dist < bestD) { bestD = dist; bestM = m; }
          }
        }
        pitchedEvents.push({ bar: sIdx, step: st, m: bestM, layer: 'rhodes_counter' });
        const startIdx = Math.round((sl.t0 + (st / 16) * sl.dur) * SR);
        const [rL, rR] = renderRhodesDreamNote(bestM, (d / 16) * sl.dur, sIdx >= 11 ? 0.84 : 0.74, {
          brightness: sIdx >= 11 ? 1.08 : 0.96, sustainSec: 1.25, rng,
        });
        mixAddStereo(rhL, rhR, startIdx, rL, rR, 0.54);
      }
    }
    mixAddStereo(musicL, musicR, 0, rhL, rhR, 1.0);
    mixAddStereo(revSendL, revSendR, 0, rhL, rhR, 0.45);
  }

  // 3C. Variants V2 & V4: Interlocking 5-vs-16 Celestial Glass Sparkle Cascades (blooming in Bastion & Double-Drop!)
  if (spec.extraCelestaArp) {
    const arpL = new Float32Array(N), arpR = new Float32Array(N);
    const cycle5 = [0, 2, 4, 3, 1];
    let gStep = 0;
    for (let sIdx = 9; sIdx <= 19; sIdx++) {
      const sl = SLOTS[sIdx], ch = slotChord(sIdx);
      const tones = chordTonesInRange(ch, 72, 88, true);
      if (tones.length < 3) continue;
      if (sIdx === 19) {
        // Ascending waterfall into Sanctus Victory Halo at 29.817s!
        for (let i = 0; i < Math.min(6, tones.length); i++) {
          const [dL, dR] = renderDreamPluck(tones[i], 0.62 - i * 0.05, { pan: (i / 5 - 0.5) * 0.8, brightness: 1.08, decaySec: 2.2, rng });
          mixAddStereo(arpL, arpR, Math.round((sl.t0 + i * 0.065) * SR), dL, dR, 0.48);
        }
        continue;
      }
      for (let st = 0; st < 16; st++) {
        if (sIdx === 9 && st % 2 === 1) { gStep++; continue; }
        const m = tones[(cycle5[gStep % 5] + Math.floor(gStep / 5)) % tones.length];
        pitchedEvents.push({ bar: sIdx, step: st, m, layer: 'celesta_arp' });
        const vel = (0.55 + 0.35 * Math.sin(gStep * 0.48)) * (sIdx >= 11 ? 0.90 : 0.72);
        const pan = Math.sin(gStep * 0.72) * 0.66;
        const [dL, dR] = renderDreamPluck(m, vel, { pan, brightness: 1.06, decaySec: sIdx === 9 ? 1.4 : 0.65, rng });
        mixAddStereo(arpL, arpR, Math.round((sl.t0 + (st / 16) * sl.dur) * SR), dL, dR, 0.28);
        gStep++;
      }
    }
    const [aWetL, aWetR] = applyPingPongDelay(arpL, arpR, Math.round(3 * STEP_SEC * SR), 0.46, 0.50);
    mixAddStereo(musicL, musicR, 0, aWetL, aWetR, 1.0);
    mixAddStereo(revSendL, revSendR, 0, aWetL, aWetR, 0.58);
  }

  // 3D. Exact 4 Ritual-Node Crystalline Chime Accents (`28.367, 28.733, 29.050, 29.417` -> climbing E5 -> A5 -> B5 -> D6 into 29.817s Victory!)
  if (spec.ritualNodeChimes) {
    const nodePitches = [76, 81, 83, 86]; // E5, A5, B5, D6 — 100% pure E7sus4 tones!
    T_RITUAL_NODES.forEach((tNode, idx) => {
      const m = nodePitches[idx];
      pitchedEvents.push({ bar: 18, step: idx * 4, m, layer: 'ritual_chime' });
      const [dL, dR] = renderDreamPluck(m, 0.92, { pan: (idx % 2 === 0 ? -0.35 : 0.35), brightness: 1.15, decaySec: 0.9, rng });
      const [pL, pR] = renderFeltPianoNote(m - 12, 0.45, 0.85, { brightness: 1.08, sustainSec: 0.9, rng });
      const nIdx = Math.round(tNode * SR);
      mixAddStereo(musicL, musicR, nIdx, dL, dR, 0.58);
      mixAddStereo(musicL, musicR, nIdx, pL, pR, 0.44);
      mixAddStereo(revSendL, revSendR, nIdx, dL, dR, 0.52);
    });
  }

  // 4. Render Soaring Angelic Choir (+ Optional 5-Voice Bowed Strings in V4!)
  for (const note of spec.counter) {
    const sl = slots[note.bar];
    const startIdx = Math.round(sl.t0 * SR);
    const durSec = Math.max(0.4, sl.dur);
    const isClimax = sl.role === 'act3';
    const isOutro = sl.role === 'outro';

    if (spec.useSoaringStrings && note.bar >= 9) {
      const [sL, sR] = renderBowedStringNote(note.m, durSec, note.vel, {
        glideFrom: note.glideFrom, pan: 0.16, brightness: isClimax ? 1.12 : 0.96,
        pressure: isClimax ? 0.78 : 0.52, attackSec: 0.08, releaseSec: isOutro ? 2.5 : 0.45, rng,
      });
      mixAddStereo(musicL, musicR, startIdx, sL, sR, 0.62);
      mixAddStereo(revSendL, revSendR, startIdx, sL, sR, 0.54);
    }

    const [cL, cR] = renderAngelicChoirVoice(note.m, durSec, note.vel * (isClimax ? 0.92 : 0.78), {
      vowelMorph: isClimax ? 1.0 : 0.74, pan: -0.12,
      attackSec: note.bar === 9 ? 0.32 : 0.12, releaseSec: isOutro ? 2.6 : 0.55, rng,
    });
    mixAddStereo(musicL, musicR, startIdx, cL, cR, 0.60);
    mixAddStereo(revSendL, revSendR, startIdx, cL, cR, 0.74);
  }

  // 5. Lush 2-Bar Chord Blooms (Piano + Angelic Choir on chord changes + Supersaw Flash Stabs!)
  for (let s = 3; s <= 19; s++) {
    const sl = slots[s], ch = slotChord(s);
    for (const m of ch.voicing) pitchedEvents.push({ bar: s, step: 0, m, layer: 'chord_voicing' });

    if (s === 19) {
      // 29.817s Victory Flash: Pure Glowing Sanctus Tonic Chord Roll!
      const roll = [ch.bassMidi + 12, ...ch.voicing, 81];
      roll.forEach((m, idx) => {
        const [pL, pR] = renderFeltPianoNote(m, 1.6, 0.74 - idx * 0.04, { brightness: 0.86, sustainSec: 3.6, rng });
        mixAddStereo(musicL, musicR, Math.round((sl.t0 + idx * 0.036) * SR), pL, pR, 0.46);
        mixAddStereo(revSendL, revSendR, Math.round((sl.t0 + idx * 0.036) * SR), pL, pR, 0.68);
      });
      for (const cm of [ch.voicing[1], ch.voicing[3]]) {
        const [cL, cR] = renderAngelicChoirVoice(cm, 1.6, 0.64, { vowelMorph: 0.48, attackSec: 0.12, releaseSec: 2.6, rng });
        mixAddStereo(musicL, musicR, Math.round(sl.t0 * SR), cL, cR, 0.46);
        mixAddStereo(revSendL, revSendR, Math.round(sl.t0 * SR), cL, cR, 0.66);
      }
      continue;
    }

    const chordChanged = (s === 3) || (spec.chart[s].symbol !== spec.chart[s - 1].symbol);
    if (chordChanged) {
      const spanDur = (s + 1 < 19 && spec.chart[s + 1].symbol === ch.symbol) ? (sl.dur + slots[s + 1].dur) : sl.dur;
      const isSusp = sl.role === 'bastion_susp' || sl.role === 'bastion_float';
      const isBridge = sl.role === 'bastion_bridge' || sl.role === 'bastion_inhale';
      const isClimax = sl.role === 'act3';
      ch.voicing.forEach((m, vi) => {
        const idx = Math.round((sl.t0 + vi * (isSusp ? 0.028 : 0.016)) * SR);
        const [pL, pR] = renderFeltPianoNote(m, Math.min(1.8, spanDur), isBridge ? 0.74 : (isClimax ? 0.70 : 0.58), {
          brightness: isBridge ? 1.02 : 0.92, sustainSec: isSusp ? 2.4 : 1.85, rng,
        });
        mixAddStereo(musicL, musicR, idx, pL, pR, isBridge ? 0.38 : 0.30);
        mixAddStereo(revSendL, revSendR, idx, pL, pR, isSusp ? 0.66 : 0.34);

        if (s >= 9) {
          const [cL, cR] = renderAngelicChoirVoice(m, spanDur, isSusp ? 0.72 : 0.68, {
            vowelMorph: isClimax ? 1.0 : 0.76, pan: (vi / 3 - 0.5) * 0.90,
            attackSec: isSusp ? 0.36 : 0.16, releaseSec: 0.48, rng,
          });
          mixAddStereo(musicL, musicR, Math.round(sl.t0 * SR), cL, cR, isSusp ? 0.38 : 0.36);
          mixAddStereo(revSendL, revSendR, Math.round(sl.t0 * SR), cL, cR, 0.42);
        }
        // Crisp euphoric supersaw chord flash stab on every major Invert Flash!
        if (spec.supersawFlashHits && (s === 3 || s === 5 || s === 7 || s === 11 || s === 13 || s === 15 || s === 17)) {
          const [swL, swR] = renderSupersawPluckNote(m + 12, 0.45, 0.74, { brightness: 1.12, sustainSec: 0.55, rng });
          mixAddStereo(musicL, musicR, Math.round(sl.t0 * SR), swL, swR, 0.24);
          mixAddStereo(revSendL, revSendR, Math.round(sl.t0 * SR), swL, swR, 0.22);
        }
      });
    }
  }

  // 6. Lush Breakcore Heaven Wide Cloud Pad
  const padState = t => {
    if (t < 1.6) return { gain: 0, cutoff: 350, grit: 0, air: 0 };
    if (t < T_DROP1) {
      const u = clamp((t - 1.6) / (T_DROP1 - 1.6), 0, 1);
      return { gain: 0.26 * u, cutoff: 480 + 1900 * u * u, grit: 0.12, air: 0.6 * u };
    }
    if (t < T_BASTION) {
      const u = clamp((t - T_DROP1) / (T_BASTION - T_DROP1), 0, 1);
      return { gain: 0.24 + 0.08 * u, cutoff: 1450 + 1000 * u, grit: 0.18 + 0.20 * u, air: 0.70 + 0.25 * u };
    }
    if (t < tBridge) {
      return { gain: 0.32, cutoff: 1480, grit: 0.08, air: 1.0 }; // Weightless dark Bastion suspension!
    }
    if (t < T_DROP2) {
      const u = clamp((t - tBridge) / (T_DROP2 - tBridge), 0, 1);
      return { gain: 0.30 + 0.12 * u, cutoff: 1480 + 2450 * u * u, grit: 0.12 + 0.42 * u, air: 1.0 };
    }
    if (t < T_VICTORY) {
      const cutOut = t > T_VICTORY - 0.08 ? clamp((T_VICTORY - t) / 0.08, 0, 1) : 1.0;
      return { gain: 0.38 * cutOut, cutoff: 3450, grit: 0.48, air: 1.0 };
    }
    return { gain: 0.28 * Math.exp(-(t - T_VICTORY) / 1.65), cutoff: 1400, grit: 0.05, air: 0.88 };
  };
  const [padL, padR] = renderHeavenPadTrack(N, timeChord, padState, { rng });
  mixAddStereo(musicL, musicR, 0, padL, padR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, padL, padR, 0.42);

  // 7. SURGICALLY TIGHTENED THINK/AMEN BREAKCORE ENGINE WITH MONOPHONIC FINALE SLICING!
  for (let sIdx = 2; sIdx <= 18; sIdx++) {
    const sl = slots[sIdx];
    const exactT = st => sl.t0 + (st / 16) * BAR_SEC;
    const ghostT = st => exactT(st) + ((st % 2 === 1) ? 0.0018 : 0);

    const emitDrill = (startSt, count, spacingSt, pStart, pStep, vStart, vEnd) => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 1;
        const tHit = exactT(startSt + k * spacingSt);
        if (tHit >= sl.t0 + sl.dur + 0.01) break;
        const vel = lerp(vStart, vEnd, u);
        const [sL, sR] = synthAmenSnare(vel, { ghost: vel < 0.55, tight: spacingSt <= 0.5, pitchSemis: pStart + k * pStep, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.88, (k % 2 === 0 ? -1 : 1) * (0.14 + 0.18 * u));
      }
    };

    const emitGlitch = (startSt, count, spacingSt, basePitch = 1, vel = 0.72) => {
      for (let k = 0; k < count; k++) {
        const tHit = exactT(startSt + k * spacingSt);
        if (tHit >= sl.t0 + sl.dur) break;
        const g = synthGlitchChop(vel * (0.72 + 0.28 * (k / Math.max(1, count - 1))), { pitchSemis: basePitch + (k % 3) * 2, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), g, null, 0.72, (k % 2 === 0 ? -0.42 : 0.42));
      }
    };

    if (sl.role === 'intro_build_2') {
      // 2.913s - 4.467s (PURE BLACKOUT!): Bubbling underwater Think break accelerating directly onto 4.467s Flash #1!
      for (let st = 0; st < 15; st++) {
        const th = synthThinkShuffle(0.32 + 0.58 * (st / 14), { accent: st % 4 === 2, rng });
        mixAdd(drumDryL, drumDryR, Math.round(ghostT(st) * SR), th, null, 0.80, (st % 2 === 0 ? -0.18 : 0.18));
      }
      emitDrill(10.5, 6, 0.75, -1, 0.8, 0.48, 0.94);
      continue;
    }

    if (sl.role === 'bastion_float') {
      // 13.667s - 15.814s (2.147s): 100% BEATLESS DARK BASTION SUSPENSION — ZERO DRUMS, ZERO TICKING CLOCK!
      continue;
    }

    if (sl.role === 'bastion_inhale') {
      // 15.814s - 17.367s (EXACT 1.553s BAR_SEC): Calm drumless 3-beat harmonic inhale ->
      // Beat 4 (16.979s, 4ms from 16.983s Bastion Warden kill!): razor-clean shatter crack + 1-beat pickup straight into Flash #4 (0ms gap)!
      const tWarden = exactT(12); // 16.979s!
      kickTimes.push(tWarden);
      mainSnareTimes.push(tWarden);
      mixAdd(drumDryL, drumDryR, Math.round(tWarden * SR), synthAmenKick(0.96, { pitchSemis: -1, punch: 1.15 }), null, 0.96, 0);
      const [wsL, wsR] = synthAmenSnare(0.96, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tWarden * SR), wsL, wsR, 0.90);
      mixAddStereo(revSendL, revSendR, Math.round(tWarden * SR), wsL, wsR, 0.34);
      // Sleek 3-hit upward pickup on steps 14.0, 14.75, 15.25 launching seamlessly into 17.367s!
      for (const [st, v, p, pan] of [[14.0, 0.84, 1.5, -0.18], [14.75, 0.90, 3.0, 0.18], [15.35, 0.98, 4.5, 0.0]]) {
        const [pL, pR] = synthAmenSnare(v, { tight: true, pitchSemis: p, rng });
        mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), pL, pR, 0.88, pan);
      }
      continue;
    }

    if (sl.role === 'bastion_susp') {
      // 13.667s - 15.510s: DARK BASTION FLOATING SUSPENSION (delicate ghost shuffle + echoing rim/snare!)
      const tK = sl.t0; kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthAmenKick(0.80, { pitchSemis: -1, punch: 0.78 }), null, 0.80, 0);
      for (let st = 0; st < 18; st += 2) {
        const tHit = sl.t0 + st * STEP_SEC;
        if (tHit >= T_BRIDGE - 0.02) break;
        const th = synthThinkShuffle(st % 4 === 2 ? 0.46 : 0.24, { accent: st % 4 === 2, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), th, null, 0.50, st % 4 === 2 ? 0.20 : -0.20);
        if (st % 4 === 2) {
          mixAdd(rideDryL, rideDryR, Math.round(tHit * SR), synthJungleRide(0.42, { accent: true, rng }), null, 0.52, -0.24);
        }
      }
      for (const [st, v, p] of [[4, 0.42, 2], [11, 0.36, 3], [15, 0.44, 1]]) {
        const tHit = sl.t0 + st * STEP_SEC;
        if (tHit < T_BRIDGE - 0.02) {
          const [sL, sR] = synthAmenSnare(v, { ghost: true, tight: true, pitchSemis: p, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.56);
          mixAddStereo(revSendL, revSendR, Math.round(tHit * SR), sL, sR, 0.46);
        }
      }
      continue;
    }

    if (sl.role === 'bastion_bridge') {
      // 15.510s - 17.063s: Seamless filtered Amen/Think re-entry climbing directly into 16.983s Bastion Kill -> 0.30s breath!
      const ramp = st => 0.58 + 0.42 * (st / 16);
      for (const [st, v, p] of [[0, 0.88, 0], [2, 0.72, 0], [6, 0.78, 0.5], [10, 0.92, 1]]) {
        const tK = exactT(st); kickTimes.push(tK);
        mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthAmenKick(v * ramp(st), { pitchSemis: p }), null, 0.90, 0);
      }
      const tS4 = exactT(4); mainSnareTimes.push(tS4);
      const [s4L, s4R] = synthAmenSnare(0.92, { pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tS4 * SR), s4L, s4R, 0.88);
      for (let st = 0; st < 11; st++) {
        const isOff8 = st % 4 === 2, isOn8 = st % 4 === 0;
        mixAdd(drumDryL, drumDryR, Math.round(ghostT(st) * SR), synthThinkShuffle((isOff8 ? 0.78 : 0.42) * ramp(st), { accent: isOff8, rng }), null, 0.66, isOff8 ? 0.16 : -0.14);
        if (isOff8 || isOn8) mixAdd(rideDryL, rideDryR, Math.round(exactT(st) * SR), synthJungleRide((isOff8 ? 0.72 : 0.38) * ramp(st), { accent: isOff8, rng }), null, 0.58, -0.22);
      }
      // Crisp accelerating monophonic drill steps 11..15.2 landing right on 16.983s Bastion Warden shatter!
      emitDrill(11.0, 4, 0.5, 1.0, 0.75, 0.76, 0.94);
      emitDrill(13.0, 6, 0.375, 3.0, 0.55, 0.88, 1.04);
      emitGlitch(11.0, 6, 0.5, 2, 0.72);
      continue;
    }

    // ACTIVE COMBAT SLOTS: Act I (3..8) & Act III Double-Drop (11..18)!
    const isClimax = sl.role === 'act3';
    const actBar = sl.actBar ?? 0;
    const chopVar = (actBar + (isClimax ? 2 : 0)) % 4;

    // Monophonic Slice-Mute Window: ZERO colliding snares/ghosts/rides during phrase-end drills!
    let sliceMuteFrom = 16;
    if (sIdx === 8)  sliceMuteFrom = 12.5; // Act I finale into Bastion breather
    if (sIdx === 14) sliceMuteFrom = 12.5; // Eclipse -> Abmaj7 High-Heat Dome turnaround!
    if (sIdx === 16) sliceMuteFrom = 12.0; // Abmaj7 -> Final Ritual downward pitch-drop!
    if (sIdx === 18) sliceMuteFrom = 10.0; // Final 4-Node Ritual Drill -> 29.817s Victory Flash!

    let kPat = [], sPat = [], gPat = [];
    if (spec.halftimeAct1Start && (sIdx === 3 || sIdx === 4)) {
      // Variant V2: Sleek heavy halftime club-jungle drop on Flash #1 -> explodes double-time on Flash #2!
      kPat = [[0, 1.04, 0], [10, 0.94, 0]];
      sPat = [[8, 1.02, -1]];
      gPat = [[6, 0.36, 1], [14, 0.42, 2], [15, 0.48, 2.5]];
    } else {
      // Authentic Candidate 3 Fallback nimble Think-Break + sliced Amen vocabulary!
      kPat = chopVar === 0 ? [[0, 1.0, 0], [2, 0.76, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.0, 0], [7, 0.76, 0], [10, 0.94, 0], [14, 0.80, 1]]
           : chopVar === 2 ? [[0, 0.98, 0], [2, 0.78, 0], [9, 0.74, -1], [11, 0.94, 0]]
           :                 [[0, 1.0, 0], [6, 0.78, 0], [10, 0.96, 0]];

      sPat = chopVar === 0 ? [[4, 0.98, 1], [12, 0.96, 1]]
           : chopVar === 1 ? [[4, 0.98, 1], [11, 0.90, 2.5], [14, 0.94, 0.5]]
           : chopVar === 2 ? [[4, 1.0, 1], [10, 0.88, 2], [14, 0.94, 0]]
           :                 [[4, 0.98, 1], [12, 0.94, 1], [15, 0.86, 3.5]];

      gPat = [[5.5, 0.32, 2], [7, 0.42, 2], [9, 0.36, 1], [13.5, 0.38, 2.5], [15, 0.42, 3]];
    }

    if (sIdx === 18) {
      // Bar 18 (Final Ritual 4-Node Bar): tight foundation up to step 10 -> blistering monophonic drill straight to 29.817s!
      kPat = [[0, 1.04, 0], [2, 0.88, 0], [6, 0.86, 0]];
      sPat = [[4, 1.02, 0], [8, 0.96, 1]];
      gPat = [[7, 0.38, 1.5]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= sliceMuteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthAmenKick(v * (isClimax ? 1.06 : 0.96), { pitchSemis: p, punch: isClimax ? 1.20 : 1.08 }), null, 0.96, 0);
    }

    for (const [st, v, p] of sPat) {
      if (st >= sliceMuteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      mainSnareTimes.push(tS);
      const [sL, sR] = synthAmenSnare(v * (isClimax ? 1.04 : 0.96), { ghost: false, pitchSemis: p, rng });
      const idx = Math.round(tS * SR);
      mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.94);
      mixAddStereo(revSendL, revSendR, idx, sL, sR, 0.13);
    }

    for (const [st, v, p] of gPat) {
      if (st >= sliceMuteFrom) continue;
      const tG = ghostT(st);
      if (tG >= sl.t0 + sl.dur) continue;
      const [sL, sR] = synthAmenSnare(v * (isClimax ? 1.10 : 0.95), { ghost: true, tight: true, pitchSemis: p, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tG * SR), sL, sR, 0.78);
    }

    // Crisp Think-Break Shuffle + Snare-Choked Jungle Ride Cymbal!
    for (let st = 0; st < 16; st++) {
      if (st >= sliceMuteFrom) continue;
      const tHit = ghostT(st);
      if (tHit >= sl.t0 + sl.dur) break;
      const isOff8 = st % 4 === 2, isOn8 = st % 4 === 0;
      const thVel = isOff8 ? (isClimax ? 0.90 : 0.78) : (st % 2 === 1 ? 0.46 : 0.34);
      mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthThinkShuffle(thVel, { accent: isOff8, rng }), null, 0.66, isOff8 ? 0.16 : -0.14);

      if ((sIdx >= 5 || isClimax) && (isOff8 || isOn8)) {
        const rdVel = (isOff8 ? 0.80 : 0.42) * (isClimax ? 1.10 : 0.86);
        mixAdd(rideDryL, rideDryR, Math.round(exactT(st) * SR), synthJungleRide(rdVel, { accent: isOff8, rng }), null, 0.66, -0.22);
      }
    }

    // RAZOR-CLEAN MONOPHONIC BREAKCORE DRILL TURNS & PLAYFUL GLITCH SPARKS!
    if (sIdx === 4 || sIdx === 6) {
      // Subtle Candidate 3 playful glitch turnaround sparks right into Flash #2 (7.67s) & Flash #3 (10.67s)!
      emitGlitch(13.0, 5, 0.5, 2, 0.72);
    } else if (sIdx === 8) {
      if (cleanLayout) {
        // Gentle open exhale into Beatless Dark Bastion (13.667s) — single clean resonant snare on Beat 4, ZERO frantic drill!
        const tS12 = exactT(12);
        mainSnareTimes.push(tS12);
        const [sL, sR] = synthAmenSnare(0.92, { pitchSemis: 0.5, rng });
        mixAddStereo(drumDryL, drumDryR, Math.round(tS12 * SR), sL, sR, 0.88);
        mixAddStereo(revSendL, revSendR, Math.round(tS12 * SR), sL, sR, 0.44);
      } else {
        emitDrill(12.5, 5, 0.5, 1.0, 0.7, 0.62, 0.90);
      }
    } else if (sIdx === 12) {
      // Subtle glitch spark into Flash #5 Eclipse (20.367s)!
      emitGlitch(13.0, 6, 0.5, 2, 0.78);
    } else if (sIdx === 14) {
      // Crisp monophonic upward chop launching Flash #6 High-Heat Dome (23.567s)!
      emitDrill(12.5, 7, 0.5, 0.5, 0.75, 0.74, 0.98);
      if (spec.supersawFlashHits) emitGlitch(12.0, 6, 0.5, 3, 0.80);
    } else if (sIdx === 16) {
      // Surgical monophonic downward pitch-drop launching Flash #7 Final Ritual (26.767s)!
      emitDrill(12.0, 7, 0.5, 4.5, -0.95, 0.78, 1.00);
    } else if (sIdx === 18) {
      // Blistering, razor-clean monophonic finale drill (steps 10..15.75) straight to 29.817s Victory Flash!
      emitDrill(10.0, 4, 0.5, 0.0, 0.8, 0.82, 0.96);
      emitDrill(12.0, 6, 0.375, 2.5, 0.6, 0.90, 1.04);
      emitDrill(14.25, 7, 0.25, 4.5, 0.5, 0.96, 1.12);
    }
  }

  // Vinyl-Style Snare Micro-Choke on Jungle Rides (-7 dB, 32 ms release)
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

  // Smooth Progressive Filter Sweep on Legacy Bastion Bridge Drums (legacy layout only; cleanLayout has zero premature bridge drums!)
  if (!cleanLayout) {
    const i0 = Math.round(T_BRIDGE * SR), i1 = Math.min(N, Math.round((T_BRIDGE + BAR_SEC) * SR));
    const lpL = new SVF(1300, 0.78), lpR = new SVF(1300, 0.78);
    for (let i = i0; i < i1; i++) {
      const u = clamp((i - i0) / (BAR_SEC * SR), 0, 1);
      if ((i & 15) === 0) { const c = 1300 * Math.pow(13.5, u * u); lpL.set(c, 0.78); lpR.set(c, 0.78); }
      const fL = lpL.tick(drumDryL[i]), fR = lpR.tick(drumDryR[i]);
      const bl = u > 0.90 ? clamp((u - 0.90) / 0.10, 0, 1) : 0;
      drumDryL[i] = fL * (1 - bl) + drumDryL[i] * bl;
      drumDryR[i] = fR * (1 - bl) + drumDryR[i] * bl;
    }
  }

  // Tight Physical Drum Room + Parallel Sampler Glue
  const [dRoomL, dRoomR] = renderDrumRoom(drumDryL, drumDryR);
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const dryL = drumDryL[i], dryR = drumDryR[i];
    drumL[i] = dryL * 0.88 + Math.tanh(dryL * 2.10) * 0.26 + dRoomL[i] * 0.14;
    drumR[i] = dryR * 0.88 + Math.tanh(dryR * 2.10) * 0.26 + dRoomR[i] * 0.14;
  }

  // 8. Smooth Sidechained Heaven Shimmer Wash in Act III Double-Drop (17.367s - 29.817s, slices DEAD on Victory Flash!)
  {
    const i0 = Math.round(T_DROP2 * SR), i1 = Math.min(N, Math.round(T_VICTORY * SR));
    const hpL = new SVF(5000, 0.72), hpR = new SVF(5400, 0.72), lpL = new SVF(14200, 0.707), lpR = new SVF(14200, 0.707);
    for (let i = i0; i < i1; i++) {
      const t = i / SR;
      const crash = t < T_DROP2 + 1.5 ? Math.exp(-(t - T_DROP2) * 1.9) * 0.20 : 0;
      const shimmer = 0.045 + 0.085 * clamp((t - T_DROP2) / (T_VICTORY - T_DROP2), 0, 1);
      const cut = t > T_VICTORY - 0.06 ? clamp((T_VICTORY - t) / 0.06, 0, 1) : 1.0;
      const env = (crash + shimmer) * cut;
      hpL.tick(rng() * 2 - 1); hpR.tick(rng() * 2 - 1);
      const wL = lpL.tick(hpL.hp) * env, wR = lpR.tick(hpR.hp) * env;
      fxL[i] += wL; fxR[i] += wR;
      revSendL[i] += wL * 0.40; revSendR[i] += wR * 0.40;
    }
  }

  // 9. Rolling Gliding 808 Sub + Dynamic Climax Reese (follows every 2-bar chord change cleanly!)
  const bassState = (t, ch) => {
    if (t < T_DROP1) return { targetMidi: ch.bassMidi, glideSec: 0.02, subGate: 0, subGain: 0, drive: 0, reeseAmt: 0, reeseBright: 0 };
    if (t >= T_BASTION && t < tBridge) {
      const dt = t - T_BASTION;
      const boom = dt < 1.35 ? Math.exp(-dt * (cleanLayout ? 2.2 : 2.8)) * (cleanLayout ? 0.62 : 0.74) : 0;
      return { targetMidi: ch.bassMidi, glideSec: 0.03, subGate: boom, subGain: 0.54, drive: 0.10, reeseAmt: 0, reeseBright: 0 };
    }
    if (cleanLayout && t >= tBridge && t < T_DROP2) {
      // Calm velvet low-sub swell across Beats 1-3 (15.814s..16.979s) -> crisp Beat-4 release so Flash #4 slams hard!
      const tWarden = tBridge + 12 * STEP_SEC;
      if (t < tWarden) {
        const u = clamp((t - tBridge) / (tWarden - tBridge), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, subGate: u * u * 0.72, subGain: 0.54, drive: 0.16 + 0.24 * u, reeseAmt: spec.reeseMax * 0.35 * u * u, reeseBright: 0.48 + 0.25 * u };
      }
      const rel = Math.exp(-(t - tWarden) * 6.5);
      return { targetMidi: ch.bassMidi, glideSec: 0.03, subGate: rel * 0.76, subGain: 0.54, drive: 0.42, reeseAmt: spec.reeseMax * 0.32 * rel, reeseBright: 0.72 };
    }
    if (!cleanLayout && t >= T_BRIDGE + BAR_SEC - 0.08 && t < T_DROP2) {
      // Clean sub breath across 17.0..17.367s so Flash #4 slams like a freight train!
      const cut = clamp((T_BRIDGE + BAR_SEC - t) / 0.08, 0, 1);
      return { targetMidi: ch.bassMidi, glideSec: 0.03, subGate: cut * 0.75, subGain: 0.56, drive: 0.50, reeseAmt: spec.reeseMax * 0.4 * cut, reeseBright: 0.7 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.02, subGate: Math.exp(-(t - T_VICTORY) * 18.0), subGain: 0.56, drive: 0.1, reeseAmt: 0, reeseBright: 0 };
    }

    const sIdx = slotAt(t);
    const sl = slots[sIdx];
    const stepF = ((t - sl.t0) / BAR_SEC) * 16;
    let targetMidi = ch.bassMidi, glideSec = 0.024;
    // Expressive 808 octave slide at the end of 2-bar chord holds!
    if ((sIdx === 4 || sIdx === 6 || sIdx === 12 || sIdx === 14 || sIdx === 16) && stepF >= 13.5 && stepF < 15.2) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.045;
    }
    const isBridge = sl.role === 'bastion_bridge';
    const isClimax = sl.role === 'act3';
    const drive = isClimax ? 0.66 : (isBridge ? 0.44 : 0.28);
    const buildRamp = isBridge ? clamp((t - tBridge) / BAR_SEC, 0.42, 1.0) : 1.0;
    const reeseAmt = isClimax ? spec.reeseMax : (isBridge ? spec.reeseMax * clamp((t - tBridge) / BAR_SEC, 0, 0.6) : 0);
    const reeseBright = isClimax ? (0.70 + 0.30 * clamp((t - T_DROP2) / (T_VICTORY - T_DROP2), 0, 1)) : 0.55;
    return { targetMidi, glideSec, subGate: buildRamp * (isClimax ? 1.06 : 0.94), subGain: 0.56, drive, reeseAmt, reeseBright };
  };
  const [bassL, bassR] = renderGlidingBassTrack(N, timeChord, bassState, { rng });

  // 10. Abyssal Void Drone + Cathedral Reverb
  const [voidL, voidR] = renderAbyssalDrone(N, rng);
  const [revL, revR] = renderCathedralReverb(revSendL, revSendR, { decay: 0.87, dampHz: 4200, preDelayMs: 24 });

  // 11. Agile Sidechain Ducking from Kick Hits
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.105 * SR), relS = Math.round(0.080 * SR), atk = Math.round(0.003 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.038 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.40 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.62 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.028 * SR))));
    }
  }

  // 12. Master Mix Bus (Villager Blackout Underwater Sweep 0..4.467s + Stereo Width Arc + Clean Sanctus Outro Fade!)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  const introLP1L = new SVF(420, 0.82), introLP2L = new SVF(420, 0.72);
  const introLP1R = new SVF(420, 0.82), introLP2R = new SVF(420, 0.72);
  const dcL = new SVF(25, 0.707), dcR = new SVF(25, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // Fade smoothly across 31.2s..33.8s so 33.8..36.57s leaves pure crystal space for Victory Chimes!
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < tBridge) ? 1.28
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.18
      : (t >= T_VICTORY) ? 1.28
      : 0.98;

    const macroGain = t < T_DROP1 ? 0.88
      : t < T_BASTION ? 0.98
      : t < tBridge ? 0.82
      : t < T_DROP2 ? lerp(0.84, 1.04, clamp((t - tBridge) / (T_DROP2 - tBridge), 0, 1))
      : t < T_VICTORY ? 1.14
      : 0.94;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + revL[i] * 0.56 + fxL[i]) * dm + bassL[i] * ds + drumL[i] + voidL[i];
    let sR = (musicR[i] + revR[i] * 0.56 + fxR[i]) * dm + bassR[i] * ds + drumR[i] + voidR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    sL = (mid + side) * macroGain; sR = (mid - side) * macroGain;

    // Villager-style underwater low-pass sweep across 0.000..4.467s (peaking right out of blackout onto Flash #1!)
    if (t < T_DROP1 + 0.04) {
      if ((i & 15) === 0) {
        const cut = t < T_BLACK
          ? 380 + 200 * (t / T_BLACK)
          : 580 * Math.pow(28.0, clamp((t - T_BLACK) / (T_DROP1 - T_BLACK - 0.05), 0, 1));
        introLP1L.set(cut, 0.84); introLP2L.set(cut, 0.72);
        introLP1R.set(cut, 0.84); introLP2R.set(cut, 0.72);
      }
      const fL = introLP2L.tick(introLP1L.tick(sL)), fR = introLP2R.tick(introLP1R.tick(sR));
      const bl = t > T_DROP1 - 0.08 ? clamp((t - (T_DROP1 - 0.08)) / 0.08, 0, 1) : 0;
      sL = fL * (1 - bl) + sL * bl; sR = fR * (1 - bl) + sR * bl;
    }

    dcL.tick(sL * outroGain); dcR.tick(sR * outroGain);
    mixL[i] = dcL.hp; mixR[i] = dcR.hp;
  }

  // 13. Mastering Calibration (-9.2 dBFS pre-clip against Act III Double-Drop so dynamic swings shine!)
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));
  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -9.2 / 20) / clRms, 0.35, 3.8) : 1.0;

  let peak = 1e-6;
  for (let i = 0; i < trimL.length; i++) {
    const aL = trimL[i] * drive, aR = trimR[i] * drive;
    trimL[i] = Math.abs(aL) > 0.70 ? Math.sign(aL) * (0.70 + 0.30 * Math.tanh((Math.abs(aL) - 0.70) / 0.30)) : aL;
    trimR[i] = Math.abs(aR) > 0.70 ? Math.sign(aR) * (0.70 + 0.30 * Math.tanh((Math.abs(aR) - 0.70) / 0.30)) : aR;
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
  const audit = auditComposition({ chart: spec.chart, chordBars: 1, bars: SLOTS.length, pitchedEvents });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  writeWav16(outPath, trimL, trimR, SR);

  console.log(`\n[${spec.title}]`);
  console.log(`  Output: ${outPath} (${(trimL.length / SR).toFixed(2)}s @ ${BPM} BPM, frame-locked to TRAILER_KINETIC_TIMINGS.md)`);
  console.log(`  Dynamics (RMS dBFS): Intro=${rmsDb(0, T_DROP1).toFixed(1)} | ActI=${rmsDb(T_DROP1, T_BASTION).toFixed(1)} | Bastion=${rmsDb(T_BASTION, tBridge).toFixed(1)} | ActIII=${rmsDb(T_DROP2, T_VICTORY).toFixed(1)} (Swing: ${(rmsDb(T_DROP2, T_VICTORY) - rmsDb(T_BASTION, tBridge)).toFixed(1)} dB)`);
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
  const ids = vArg === 'all' ? ['v1', 'v2', 'v3', 'v4']
    : vArg === 'melodies' ? ['m1', 'm2', 'm3', 'm4']
    : vArg === 'fresh' ? ['n1', 'n2', 'n3', 'n4']
    : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildVariantSpec(id);
    renderVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
