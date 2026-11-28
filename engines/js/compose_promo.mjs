#!/usr/bin/env node
// Breakcore Heaven Promo Cue Composer & Renderer (v3 — 176 BPM, zero dependencies).
// Uses tools/music/theory.mjs for open-voicing, SATB common-tone voice leading,
// chord-locked hypnotic moving motifs, harmonically-tuned percussion, and automated zero-clash auditing.
//
// Unrushed 2 + 8 + 4 + 8 + 4 Hypermeter at 176.0 BPM (22 bars = 30.000 s EXACT, trimmed to 36.57 s):
//   - Bars 0-1   (0.00 -  2.73 s): Abyssal void drone + underwater breakcore filter rise + reverse suck
//   - Bars 2-9   (2.73 - 13.64 s): Act I — Unhurried 8-bar Breakcore Heaven cruise (2 full bars per chord!)
//   - Bars 10-13 (13.64 - 19.09 s): Act II — 2-bar Heavenly Suspension -> 2-bar Drill-Snare Chop Build
//   - Bars 14-21 (19.09 - 30.00 s): Act III — Full 8-bar Breakcore Heaven Double-Drop Eclipse Catharsis
//   - Bars 22-26 (30.00 - 36.57 s): Sanctus Angelic Void Halo fading cleanly by ~33.8 s
//
// Usage:
//   node tools/music/compose_promo.mjs --candidate all
//   node tools/music/compose_promo.mjs --candidate 1 --out custom.wav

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
  noteName,
} from './theory.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PARENT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DEFAULT_OUT_DIR = fs.existsSync(path.join(PARENT_ROOT, 'other_resources'))
  ? path.join(PARENT_ROOT, 'renders')
  : path.join(SCRIPT_DIR, 'renders');

const SR = 44100;
const TAU = Math.PI * 2;
const BPM = 176.0;
const BAR_SEC = (60 / BPM) * 4;       // 1.3636364 s -> 22 bars = 30.0000 s EXACT!
const STEP_SEC = BAR_SEC / 16;        // 0.0852273 s
const TOTAL_BARS = 27;                // 36.818 s raw -> cleanly trimmed to 36.57 s
const TARGET_DURATION = 36.57;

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
    this.ic1 = 0; this.ic2 = 0;
    this.lp = 0; this.bp = 0; this.hp = 0;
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
    this.lp = v2;
    this.bp = v1;
    this.hp = x - this.k * v1 - v2;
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
  const len = srcL.length;
  const maxN = L.length;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= maxN) continue;
    L[idx] += srcL[i] * gain * gL;
    R[idx] += (srcR ? srcR[i] : srcL[i]) * gain * gR;
  }
}

function mixAddStereo(L, R, startIdx, srcL, srcR, gain = 1) {
  const len = srcL.length;
  const maxN = L.length;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= maxN) continue;
    L[idx] += srcL[i] * gain;
    R[idx] += srcR[i] * gain;
  }
}

// ---------------------------------------------------------------- Heavenly Atmospheric Instruments

/**
 * 1. Dreamcore Felt Piano (warm wooden upright + subtle tape wow + crystalline top shimmer).
 */
function renderFeltPianoNote(midi, durSec, vel = 0.8, { brightness = 0.95, sustainSec = 1.45, grit = 0.12, rng } = {}) {
  const f0 = mtof(midi);
  const totalSec = durSec + sustainSec;
  const N = Math.round(totalSec * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);

  const B = 0.00018;
  const partials = [
    { k: 1, amp: 1.00, decayMul: 1.00 },
    { k: 2, amp: 0.48, decayMul: 0.72 },
    { k: 3, amp: 0.26, decayMul: 0.52 },
    { k: 4, amp: 0.14, decayMul: 0.36 },
    { k: 5, amp: 0.075, decayMul: 0.25 },
    { k: 6, amp: 0.036, decayMul: 0.18 },
  ];
  const baseTau = clamp(2.55 * Math.pow(60 / Math.max(36, midi), 0.70), 0.8, 3.4);
  const velBright = (0.45 + 0.55 * vel) * brightness;

  const detuneRatio = Math.pow(2, 1.4 / 1200);
  const ph1 = partials.map(() => rng() * TAU);
  const ph2 = partials.map(() => rng() * TAU);
  const wowPh = rng() * TAU;

  const hammerF = new SVF(clamp(160 + (midi - 48) * 8, 130, 500), 1.4);
  const body1 = new SVF(240, 1.8);
  const body2 = new SVF(560, 1.6);
  const toneLP = new SVF(clamp((1200 + 2900 * velBright) * Math.pow(69 / Math.max(45, midi), 0.35), 900, 5800), 0.65);
  const keyPan = clamp((midi - 62) / 26, -0.46, 0.46);
  const [pL, pR] = panGains(keyPan);

  const relStart = Math.round(durSec * SR);
  const relTau = Math.max(0.20, sustainSec * 0.44);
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
      const pWeight = j === 0 ? 1.0 : Math.pow(velBright, 0.46 * j);
      const env = Math.exp(-t / (baseTau * p.decayMul));
      s1 += Math.sin(ph1[j]) * p.amp * pWeight * env;
      s2 += Math.sin(ph2[j]) * p.amp * pWeight * env;
      ph1[j] += inc;
      ph2[j] += inc * detuneRatio;
    }

    let hammer = 0;
    if (t < 0.028) {
      const hEnv = Math.exp(-t / 0.0055) * (1 - Math.exp(-t / 0.0008));
      const hNoise = (rng() * 2 - 1) * 0.55 + Math.sin(TAU * 142 * t) * 0.45;
      hammer = hammerF.tick(hNoise) * hEnv * (0.34 + 0.38 * vel);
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

/**
 * 2. Crystalline Dream Pluck / Angelic Bell-Harp (signature Breakcore Heaven hypnotic motif voice!).
 *    Pure shimmering integer harmonics + soft glassy air pluck + lush stereo glow.
 */
function renderDreamPluck(midi, vel = 0.80, { pan = 0, brightness = 1.05, decaySec = 0.92, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((decaySec * 2.3) * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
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
      ph1[h] += inc;
      ph2[h] += inc * det;
    }
    const click = t < 0.008 ? pluckF.tick(rng() * 2 - 1) * Math.exp(-t / 0.002) * 0.22 : 0;
    const y = lp.tick((s1 + s2) * 0.22 + click) * atk * vel;
    const spread = (s1 - s2) * 0.06 * atk * vel;
    outL[i] = y * pL + spread;
    outR[i] = y * pR - spread;
  }
  return [outL, outR];
}

/**
 * 2B. Vintage Dreamy Rhodes Electric Piano (for pure melody-swap Variant 3D).
 *     Warm fundamental sine + woody bark 2nd/3rd harmonics + soft glassy tine-bell attack + stereo autopan tremolo!
 */
function renderRhodesDreamNote(midi, durSec, vel = 0.82, { brightness = 1.0, sustainSec = 1.35, rng } = {}) {
  const f0 = mtof(midi);
  const totalSec = durSec + sustainSec;
  const N = Math.round(totalSec * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);

  const ph1 = rng() * TAU, ph2 = rng() * TAU, ph3 = rng() * TAU, phTine = rng() * TAU;
  const tremPh = rng() * TAU;
  const lp = new SVF(clamp(3200 * brightness, 1800, 6200), 0.72);
  const relStart = Math.round(durSec * SR);
  const relTau = Math.max(0.22, sustainSec * 0.45);
  const atkN = Math.round(0.004 * SR);

  let p1 = ph1, p2 = ph2, p3 = ph3, pt = phTine;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    p1 += (TAU * f0) / SR;
    p2 += (TAU * f0 * 2.0) / SR;
    p3 += (TAU * f0 * 3.0) / SR;
    // Soft Rhodes metallic tine bell (~7.0x harmonic decaying quickly in 45 ms!)
    pt += (TAU * Math.min(SR * 0.42, f0 * 7.0)) / SR;

    const body = Math.sin(p1) * Math.exp(-t / 1.85)
      + 0.24 * Math.sin(p2) * Math.exp(-t / 0.55) * (0.6 + 0.5 * vel)
      + 0.08 * Math.sin(p3) * Math.exp(-t / 0.25) * vel;
    const tine = Math.sin(pt) * Math.exp(-t / 0.042) * 0.16 * brightness * vel;
    const warm = Math.tanh(lp.tick(body + tine) * (1.28 + 0.45 * vel)) * atk * rel * vel * 0.54;
    // Silky stereo Fender Rhodes autopan tremolo (5.2 Hz)
    const pan = 0.36 * Math.sin(TAU * 5.2 * t + tremPh);
    const [gL, gR] = panGains(pan);
    outL[i] = warm * gL;
    outR[i] = warm * gR;
  }
  return [outL, outR];
}

/**
 * 2C. Wide 7-Voice Detuned Breakcore/Trance Supersaw Pluck (for pure melody-swap Variant 3E).
 *     Crisp resonant filter-envelope bite + lush stereo detune + silky air!
 */
function renderSupersawPluckNote(midi, durSec, vel = 0.85, { brightness = 1.0, sustainSec = 0.55, rng } = {}) {
  const f0 = mtof(midi);
  const totalSec = durSec + sustainSec;
  const N = Math.round(totalSec * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);

  const dets = [-20, -12, -5, 0, 5.5, 12.5, 20.5];
  const ph = dets.map(() => rng());
  const lpL = new SVF(4200, 1.35);
  const lpR = new SVF(4200, 1.35);
  const hp = new SVF(220, 0.707);

  const atkN = Math.round(0.003 * SR);
  const relStart = Math.round(durSec * SR);
  const relTau = Math.max(0.10, sustainSec * 0.36);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const decayEnv = Math.exp(-t / 0.34);
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    const env = atk * (0.32 + 0.68 * decayEnv) * rel;

    // Snappy supersaw pluck filter sweep (5.6 kHz -> 1.05 kHz!)
    if ((i & 15) === 0) {
      const fEnv = Math.exp(-t / 0.095);
      const cut = clamp((950 + 4800 * fEnv * vel) * brightness, 650, 9200);
      lpL.set(cut, 1.32);
      lpR.set(cut * 1.04, 1.32);
    }

    let sL = 0, sR = 0;
    for (let v = 0; v < 7; v++) {
      const fv = f0 * Math.pow(2, dets[v] / 1200);
      const dt = fv / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const w = v / 6;
      sL += saw * (1 - w) * 0.24;
      sR += saw * w * 0.24;
    }
    const yL = lpL.tick(sL);
    const yR = lpR.tick(sR);
    hp.tick((yL + yR) * 0.5);
    const side = (yL - yR) * 0.62;
    const base = Math.tanh(hp.hp * 1.35) * env * vel * 0.54;
    outL[i] = base + side * env * vel * 0.34;
    outR[i] = base - side * env * vel * 0.34;
  }
  return [outL, outR];
}

/**
 * 2D. Haunted Ethereal Breathy Flute / Mellotron Wind (for pure melody-swap Variant 3F).
 *     Woody pure fundamental + airy wind-chiff onset + delayed natural vibrato + smooth legato glide!
 */
function renderEtherealFluteNote(midi, durSec, vel = 0.82, { glideFrom = null, brightness = 1.0, releaseSec = 0.38, rng } = {}) {
  const totalSec = durSec + releaseSec;
  const N = Math.round(totalSec * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);

  const fTarget = mtof(midi);
  const fStart = glideFrom !== null ? mtof(glideFrom) : fTarget;
  const glideTau = glideFrom !== null ? 0.038 : 0.001;

  let ph = rng() * TAU;
  const vibPh = rng() * TAU;
  const chiffBP = new SVF(clamp(fTarget * 2.2, 1600, 4800), 1.6);
  const airBP = new SVF(clamp(fTarget * 1.5, 1100, 3800), 1.1);
  const lp = new SVF(clamp(4400 * brightness, 2400, 6800), 0.7);
  const hp = new SVF(260, 0.707);

  const atkN = Math.round(0.036 * SR);
  const relStart = Math.round(durSec * SR);
  const relN = Math.max(1, Math.round(releaseSec * SR));
  const keyPan = clamp((midi - 74) / 22, -0.35, 0.35);
  const [pL, pR] = panGains(keyPan);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }

    const vibOn = clamp((t - 0.08) / 0.16, 0, 1);
    const vibCents = Math.sin(TAU * 5.4 * t + vibPh) * 14.0 * vibOn;
    const f = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau)) * Math.pow(2, vibCents / 1200);
    ph += (TAU * f) / SR;

    // Pure flute harmonic body (hollow woody 1st + gentle 2nd + whisper 3rd)
    const body = Math.sin(ph) * 0.84 + Math.sin(2 * ph) * 0.24 * (0.7 + 0.3 * vel) + Math.sin(3 * ph) * 0.07;
    // Breathy wind-chiff onset + subtle sustained air
    const chiffEnv = t < 0.065 ? Math.sin(clamp(t / 0.065, 0, 1) * Math.PI) : 0;
    const chiff = chiffBP.tick(rng() * 2 - 1) * chiffEnv * 0.34;
    const air = airBP.tick(rng() * 2 - 1) * 0.075;

    hp.tick(lp.tick(body + chiff + air));
    const y = Math.tanh(hp.hp * 1.15) * env * vel * 0.58;
    const stereoAir = (chiff + air) * 0.14 * env * vel;
    outL[i] = y * pL + stereoAir;
    outR[i] = y * pR - stereoAir;
  }
  return [outL, outR];
}

/**
 * 3. Bowed Dark Chamber Strings (5-voice pressure-modulated ensemble).
 */
function renderBowedStringNote(midi, durSec, vel = 0.85, {
  glideFrom = null, pan = 0, brightness = 1.0, pressure = 0.55,
  attackSec = 0.11, releaseSec = 0.45, rng,
} = {}) {
  const isCello = midi < 62;
  const totalSec = durSec + releaseSec;
  const N = Math.round(totalSec * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);

  const fTarget = mtof(midi);
  const fStart = glideFrom !== null ? mtof(glideFrom) : fTarget;
  const glideTau = glideFrom !== null ? 0.060 : 0.001;

  const detunes = [-10.5, -4.0, 0.0, 4.2, 10.8];
  const ph = detunes.map(() => rng() * TAU);
  const vibPhase = rng() * TAU;
  const vibRate = isCello ? 4.8 : 5.3;
  const vibDepthCents = (isCello ? 9.0 : 11.0) * (0.75 + 0.5 * pressure);

  const f1 = new SVF(isCello ? 195 : 295, 1.85);
  const f2 = new SVF(isCello ? 450 : 650, 2.0);
  const f3 = new SVF(isCello ? 1050 : 2050, 1.8);
  const rosinBP = new SVF(isCello ? 1750 : 2850, 1.6);
  const topLP = new SVF((isCello ? 2100 + 1300 * pressure : 2900 + 1800 * pressure) * brightness, 0.65);
  const bodyHP = new SVF(isCello ? 70 : 175, 0.707);

  const [pL, pR] = panGains(pan);
  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR);
  const relN = Math.max(1, Math.round(releaseSec * SR));
  const panW = [0.84, 0.66, 0.50, 0.34, 0.16];

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    const swell = 0.84 + 0.22 * Math.sin(Math.min(1, t / Math.max(0.15, durSec)) * Math.PI);

    const vibOn = clamp((t - 0.14) / 0.25, 0, 1);
    const vibCents = Math.sin(TAU * vibRate * t + vibPhase) * vibDepthCents * vibOn * vibOn;
    const fBase = fTarget + (fStart - fTarget) * Math.exp(-t / glideTau);
    const fNow = fBase * Math.pow(2, vibCents / 1200);

    let sumL = 0, sumR = 0;
    const sawAmt = 0.52 + 0.30 * pressure;
    const sinAmt = 1.0 - sawAmt;
    for (let v = 0; v < 5; v++) {
      const fv = fNow * Math.pow(2, detunes[v] / 1200);
      const dt = fv / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const voice = (saw * sawAmt + Math.sin(TAU * ph[v]) * sinAmt) * 0.22;
      sumL += voice * panW[v];
      sumR += voice * (1 - panW[v]);
    }
    const mono = (sumL + sumR) * 0.5;
    const stereoDiff = (sumL - sumR) * 0.80;
    const onsetRosin = glideFrom === null && t < 0.13 ? Math.sin(clamp(t / 0.13, 0, 1) * Math.PI) * 0.12 : 0;
    const gritRosin = rosinBP.tick(rng() * 2 - 1) * (onsetRosin + 0.04 * pressure);

    f1.tick(mono); f2.tick(mono); f3.tick(mono);
    let body = mono * 0.50 + f1.bp * 0.46 + f2.bp * 0.36 + f3.bp * (0.18 + 0.16 * pressure) + gritRosin;
    if (pressure > 0.3) body = Math.tanh(body * (1 + pressure * 1.1));
    bodyHP.tick(body);
    const sig = topLP.tick(bodyHP.hp) * env * swell * vel * 0.56;
    outL[i] = sig * pL + stereoDiff * env * vel * 0.26;
    outR[i] = sig * pR - stereoDiff * env * vel * 0.26;
  }
  return [outL, outR];
}

/**
 * 4. Angelic Breathy Cathedral Choir (6 voices morphing "Oo" -> "Ah" + silky air).
 */
function renderAngelicChoirVoice(midi, durSec, vel = 0.8, {
  vowelMorph = 0.85, pan = 0, attackSec = 0.24, releaseSec = 0.65, rng,
} = {}) {
  const totalSec = durSec + releaseSec;
  const N = Math.round(totalSec * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);

  const f0 = mtof(midi);
  const detunes = [-13, -6.5, -1.8, 2.1, 7.0, 13.5];
  const ph = detunes.map(() => rng());
  const vibPh = detunes.map(() => rng() * TAU);

  const fm1 = new SVF(340, 3.5);
  const fm2 = new SVF(880, 4.0);
  const fm3 = new SVF(2550, 3.6);
  const airBP = new SVF(3200, 0.9);
  const topLP = new SVF(4400, 0.7);
  const hp = new SVF(190, 0.707);

  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR);
  const relN = Math.max(1, Math.round(releaseSec * SR));

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }

    if ((i & 31) === 0) {
      const m = clamp(Math.sin(clamp(t / Math.max(0.25, durSec), 0, 1) * Math.PI) * vowelMorph, 0, 1);
      fm1.set(lerp(330, 650, m), 3.4);
      fm2.set(lerp(860, 1220, m), 3.7);
      fm3.set(lerp(2500, 2800, m), 3.4);
    }

    let sL = 0, sR = 0;
    for (let v = 0; v < 6; v++) {
      const vib = Math.sin(TAU * (4.6 + v * 0.19) * t + vibPh[v]) * 10.5;
      const fv = f0 * Math.pow(2, (detunes[v] + vib) / 1200);
      const dt = fv / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const glot = ((2 * ph[v] - 1) - polyblep(ph[v], dt)) * 0.65 + Math.sin(TAU * ph[v]) * 0.35;
      const w = v / 5;
      sL += glot * (1 - w) * 0.34;
      sR += glot * w * 0.34;
    }

    const mono = (sL + sR) * 0.5;
    const src = mono + airBP.tick(rng() * 2 - 1) * 0.12;
    fm1.tick(src); fm2.tick(src); fm3.tick(src);
    const vowel = fm1.bp * 0.56 + fm2.bp * 0.38 + fm3.bp * 0.18 + mono * 0.10;
    hp.tick(topLP.tick(vowel));
    const sig = hp.hp * env * vel * 0.74;
    const side = (sL - sR) * 0.14 * env * vel;
    outL[i] = sig * pL + side;
    outR[i] = sig * pR - side;
  }
  return [outL, outR];
}

/**
 * 5. Lush Breakcore Heaven Wide Supersaw / Angelic Cloud Pad (5-voice stereo detuned + octave air!).
 *    This is the signature Sewerslvt / Tokyopill / Dreamcore euphoric sky that makes breakcore feel like HEAVEN!
 */
function renderHeavenPadTrack(N, barChordFn, padStateFn, { addOctaveAir = true, rng } = {}) {
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  const maxVoices = 4;
  const dets = [-14, -5.5, 0, 5.8, 14.5];
  const ph = Array.from({ length: maxVoices }, () => dets.map(() => rng()));
  const airPh = Array.from({ length: maxVoices }, () => rng());
  const curFreq = new Float64Array(maxVoices);
  const initCh = barChordFn(0);
  for (let v = 0; v < maxVoices; v++) curFreq[v] = mtof(initCh.voicing[v % initCh.voicing.length]);

  const lpL = new SVF(1200, 0.75);
  const lpR = new SVF(1200, 0.75);
  const hpL = new SVF(220, 0.707);
  const hpR = new SVF(220, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const barF = t / BAR_SEC;
    const bar = clamp(Math.floor(barF), 0, TOTAL_BARS - 1);
    const ch = barChordFn(bar);
    const st = padStateFn(barF, bar);
    if (st.gain <= 0.0005) continue;

    if ((i & 31) === 0) {
      lpL.set(st.cutoff, 0.74 + 0.25 * st.grit);
      lpR.set(st.cutoff * 1.04, 0.74 + 0.25 * st.grit);
    }

    let sL = 0, sR = 0;
    for (let v = 0; v < maxVoices; v++) {
      const targetF = mtof(ch.voicing[v % ch.voicing.length]);
      curFreq[v] += (targetF - curFreq[v]) * 0.00055; // velvety 42 ms chord melt!
      const f = curFreq[v];
      let vL = 0, vR = 0;
      for (let d = 0; d < 5; d++) {
        const dt = (f * Math.pow(2, dets[d] / 1200)) / SR;
        ph[v][d] = (ph[v][d] + dt) % 1;
        const saw = (2 * ph[v][d] - 1) - polyblep(ph[v][d], dt);
        const tri = 1 - 4 * Math.abs(ph[v][d] - 0.5);
        const w = saw * (0.58 + 0.25 * st.grit) + tri * (0.42 - 0.25 * st.grit);
        const pw = d / 4;
        vL += w * (1 - pw) * 0.24;
        vR += w * pw * 0.24;
      }
      if (addOctaveAir && v >= 2) {
        airPh[v] = (airPh[v] + (f * 2.0) / SR) % 1;
        const shimmer = Math.sin(TAU * airPh[v]) * 0.16 * st.air;
        vL += shimmer; vR += shimmer;
      }
      sL += vL; sR += vR;
    }

    hpL.tick(lpL.tick(Math.tanh(sL * (0.52 + 0.45 * st.grit))));
    hpR.tick(lpR.tick(Math.tanh(sR * (0.52 + 0.45 * st.grit))));
    outL[i] = hpL.hp * st.gain;
    outR[i] = hpR.hp * st.gain;
  }
  return [outL, outR];
}

/**
 * 6. Time-Reversed Cathedral Reverb Suck (harmonically matched to target drop chord!).
 */
function renderReverseHarmonicSuck(chord, durSec = 1.4, gain = 0.75, rng) {
  const revN = Math.round((durSec + 0.35) * SR);
  const dryL = new Float32Array(revN);
  const dryR = new Float32Array(revN);

  chord.voicing.forEach((m, idx) => {
    const [pL, pR] = renderDreamPluck(m + 12, 0.72, { brightness: 1.2, decaySec: 0.9, rng });
    mixAddStereo(dryL, dryR, Math.round(idx * 0.008 * SR), pL, pR, 0.38);
  });
  const [cL, cR] = renderAngelicChoirVoice(chord.voicing[chord.voicing.length - 1], 0.45, 0.78, {
    vowelMorph: 1.0, attackSec: 0.05, releaseSec: 0.8, rng,
  });
  mixAddStereo(dryL, dryR, 0, cL, cR, 0.48);

  const [wetL, wetR] = renderCathedralReverb(dryL, dryR, { decay: 0.88, dampHz: 4800, preDelayMs: 12 });
  const outN = Math.round(durSec * SR);
  const outL = new Float32Array(outN);
  const outR = new Float32Array(outN);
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
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0, ph5 = 0;
  const hitLP = new SVF(1800, 0.8);
  const washBP = new SVF(760, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.9 * Math.exp(-t / 0.042));
    ph += (TAU * f) / SR;
    ph5 += (TAU * f * 1.5) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.56) * (1 - Math.exp(-t / 0.0025));
    const fifth = Math.sin(ph5) * Math.exp(-t / 0.32) * 0.22;
    const noise = hitLP.tick(rng() * 2 - 1) * Math.exp(-t / 0.06) * 0.42;
    const wash = washBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.40) * 0.16;
    const mono = Math.tanh((sub + fifth + noise) * 1.32) * vel * 0.84;
    outL[i] = mono + wash * vel;
    outR[i] = mono - wash * vel;
  }
  return [outL, outR];
}

function renderAbyssalDrone(N, rng) {
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  const notes = [33, 40, 45, 52, 57, 64];
  const amps =  [0.58, 0.30, 0.24, 0.16, 0.12, 0.08];
  const ph1 = notes.map(() => rng() * TAU);
  const ph2 = notes.map(() => rng() * TAU);
  const lpL = new SVF(320, 1.05), lpR = new SVF(340, 1.05);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const barF = t / BAR_SEC;
    let env = 0, cut = 260;
    if (barF < 2.08) {
      const fIn = clamp(t / 0.14, 0, 1);
      const gasp = barF > 1.93 ? clamp((2.00 - barF) / 0.07, 0, 1) : 1.0;
      env = fIn * gasp * (0.68 + 0.48 * Math.pow(clamp(barF / 1.9, 0, 1), 1.5));
      cut = barF < 1.0 ? (240 + 200 * barF) : (440 * Math.pow(8.0, clamp(barF - 1.0, 0, 1)));
    } else if (barF >= 22.0 && barF < 25.8) {
      // Bar 22 (30.00 s exact) -> Sanctus glowing cathedral void fading cleanly by ~33.8 s!
      const dt = t - 22.0 * BAR_SEC;
      env = Math.exp(-dt / 1.55) * clamp(dt / 0.03, 0, 1) * 0.64;
      cut = 1450 * Math.exp(-dt / 2.0) + 240;
    }
    if (env <= 0.0002) continue;
    if ((i & 31) === 0) {
      const wob = 1 + 0.16 * Math.sin(TAU * 0.48 * t);
      lpL.set(cut * wob, 1.0);
      lpR.set(cut * (2 - wob) * 1.05, 1.0);
    }
    let sL = 0, sR = 0;
    for (let k = 0; k < notes.length; k++) {
      const f = mtof(notes[k]);
      const drift = 1 + 0.0016 * Math.sin(TAU * (0.25 + k * 0.08) * t + k);
      ph1[k] += (TAU * f * drift) / SR;
      ph2[k] += (TAU * f * (2 - drift) * Math.pow(2, 4.8 / 1200)) / SR;
      sL += Math.sin(ph1[k]) * amps[k];
      sR += Math.sin(ph2[k]) * amps[k];
    }
    outL[i] = lpL.tick(Math.tanh(sL * 1.25)) * env * 0.46;
    outR[i] = lpR.tick(Math.tanh(sR * 1.25)) * env * 0.46;
  }
  return [outL, outR];
}

function renderGlidingBassTrack(N, barChordFn, bassStateFn, { rng } = {}) {
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  let phSub = 0, phR1 = rng(), phR2 = rng(), phR3 = rng();
  let curMidi = barChordFn(0).bassMidi;
  const subLP = new SVF(190, 0.72);
  const reeseHP = new SVF(112, 0.707);
  const reeseLP = new SVF(480, 0.90);
  const reeseNotch = new SVF(340, 1.3);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const barF = t / BAR_SEC;
    const bar = clamp(Math.floor(barF), 0, TOTAL_BARS - 1);
    const ch = barChordFn(bar);
    const st = bassStateFn(barF, bar, ch);

    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const fSub = mtof(curMidi);
    phSub = (phSub + fSub / SR) % 1;

    const rawSub = Math.sin(TAU * phSub) + (0.14 + 0.16 * st.drive) * Math.sin(TAU * 2 * phSub);
    const satSub = Math.tanh(rawSub * (1.15 + 1.25 * st.drive));
    if ((i & 31) === 0) subLP.set(145 + 150 * st.drive, 0.72);
    const sub = subLP.tick(satSub) * st.subGate * st.subGain;

    let rL = 0, rR = 0;
    if (st.reeseAmt > 0.002) {
      const fOct = fSub * 2.0;
      const sp = 11 + 8 * st.drive;
      const dt1 = (fOct * Math.pow(2, -sp / 1200)) / SR;
      const dt2 = fOct / SR;
      const dt3 = (fOct * Math.pow(2, sp / 1200)) / SR;
      phR1 = (phR1 + dt1) % 1; phR2 = (phR2 + dt2) % 1; phR3 = (phR3 + dt3) % 1;
      const s1 = (2 * phR1 - 1) - polyblep(phR1, dt1);
      const s2 = (2 * phR2 - 1) - polyblep(phR2, dt2);
      const s3 = (2 * phR3 - 1) - polyblep(phR3, dt3);
      const monoR = (s1 + s2 + s3) * 0.33;
      const sideR = (s1 - s3) * 0.36;
      if ((i & 31) === 0) reeseLP.set(340 + 760 * st.reeseBright, 0.92);
      reeseHP.tick(monoR);
      const lpR = reeseLP.tick(Math.tanh(reeseHP.hp * (1.5 + 1.4 * st.drive)));
      reeseNotch.tick(lpR);
      const carved = lpR - reeseNotch.bp * 0.36;
      rL = (carved + sideR * 0.44) * st.reeseAmt;
      rR = (carved - sideR * 0.44) * st.reeseAmt;
    }
    outL[i] = sub + rL;
    outR[i] = sub + rR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- Authentic Breakcore Heaven Percussion Kit (176 BPM!)

function synthAmenKick(vel = 1.0, { pitchSemis = 0, punch = 1.12 } = {}) {
  const N = Math.round(0.17 * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // Razor-tight 176-BPM Amen/Jungle kick (fast punchy decay so double-kicks 0,2 snap cleanly!)
    const f = (52 + (135 * punch) * Math.exp(-t / 0.011) + 24 * Math.exp(-t / 0.036)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / 0.056) * (1 - Math.exp(-t / 0.0006));
    const click = Math.sin(TAU * 2350 * pMul * t) * Math.exp(-t / 0.0020) * 0.36 * punch;
    out[i] = Math.tanh((body + click) * 1.82) * vel * 0.94;
  }
  return out;
}

function synthAmenSnare(vel = 1.0, { ghost = false, pitchSemis = 0, tight = false, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const dur = tight ? 0.058 : (ghost ? 0.072 : 0.145);
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  // Laser-tight high-tuned sliced Amen/Think snare (zero flab, crisp woody crack + tight wire snap!)
  const wireBP = new SVF(clamp((ghost ? 4100 : 4700) * pMul, 1900, 11500), 0.95);
  const wireHP = new SVF(1750, 0.707);
  const crackBP = new SVF(clamp(2600 * pMul, 1200, 8000), 1.85);
  const bodyHP = new SVF(145, 0.707);
  let ph1 = 0, ph2 = 0;

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f1 = (242 + 105 * Math.exp(-t / 0.006)) * pMul;
    const f2 = (465 + 60 * Math.exp(-t / 0.008)) * pMul;
    ph1 += (TAU * f1) / SR;
    ph2 += (TAU * f2) / SR;
    const shellTau = tight ? 0.014 : (ghost ? 0.017 : 0.030);
    const shell = (Math.sin(ph1) * 0.74 + Math.sin(ph2) * 0.36) * Math.exp(-t / shellTau);

    const n = rng() * 2 - 1;
    wireHP.tick(n);
    wireBP.tick(wireHP.hp);
    crackBP.tick(n);
    const wireTau = tight ? 0.016 : (ghost ? 0.021 : 0.048);
    const snap = Math.exp(-t / 0.0035) * 0.45;
    const wires = (wireBP.bp * 0.95 + crackBP.bp * (0.55 + snap)) * Math.exp(-t / wireTau);
    const stereoFizz = (rng() * 2 - 1) * Math.exp(-t / (wireTau * 0.6)) * (ghost ? 0.04 : 0.11);

    bodyHP.tick(shell * 0.86 + wires * 0.96);
    const mono = Math.tanh(bodyHP.hp * 1.56) * Math.min(1, t / 0.0005);
    const g = vel * (tight ? 0.84 : (ghost ? 0.56 : 0.94));
    outL[i] = (mono + stereoFizz) * g;
    outR[i] = (mono - stereoFizz) * g;
  }
  return [outL, outR];
}

// Tightened Think-Break Tambourine/Shaker Shuffle (locked like sliced vinyl, zero smear!)
function synthThinkShuffle(vel = 0.65, { accent = false, rng } = {}) {
  const N = Math.round((accent ? 0.056 : 0.036) * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(3600, 1.7);
  const bp2 = new SVF(7200, 1.4);
  const hp = new SVF(1800, 0.707);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    pink = 0.48 * pink + 0.52 * w;
    bp1.tick(pink);
    bp2.tick(0.40 * pink + 0.60 * w);
    hp.tick(bp1.bp * 0.62 + bp2.bp * 0.95);
    const env = Math.min(1, t / 0.0009) * Math.exp(-t / (accent ? 0.018 : 0.010));
    out[i] = Math.tanh(hp.hp * 1.38) * env * vel * 0.54;
  }
  return out;
}

// Laser-Tight Sliced Jungle Ride Cymbal (defined stick-tip ping + tight gated decay, zero wash!)
function synthJungleRide(vel = 0.58, { accent = false, rng } = {}) {
  const dur = accent ? 0.145 : 0.078;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(6800, 0.78);
  const pingBP = new SVF(8600, 2.4);
  const airBP = new SVF(10800, 1.4);
  // Crisp metallic bronze stick-ping harmonics (tight envelope so they ping without ringing/droning!)
  const freqs = [5920, 7640, 9380, 11420];
  const ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let metal = 0;
    for (let k = 0; k < freqs.length; k++) {
      ph[k] += (TAU * freqs[k]) / SR;
      metal += Math.sin(ph[k]) * 0.065;
    }
    const stick = metal * Math.exp(-t / 0.011);
    const n = (rng() * 2 - 1) * 0.85 + stick;
    hp.tick(n);
    pingBP.tick(hp.hp);
    airBP.tick(hp.hp);
    const attackPing = Math.exp(-t / 0.0075) * 0.95;
    const body = Math.exp(-t / (accent ? 0.048 : 0.022)) * 0.55;
    const gate = t > dur - 0.012 ? clamp((dur - t) / 0.012, 0, 1) : 1.0;
    out[i] = (pingBP.bp * 0.82 + airBP.bp * 0.58) * (attackPing + body) * Math.min(1, t / 0.0005) * gate * vel * 0.56;
  }
  return out;
}

// Micro-Chopped Breakcore Glitch-Slice Stutter (pitch-shifted crisp percussive spark!)
function synthGlitchChop(vel = 0.72, { pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const N = Math.round(0.042 * SR);
  const out = new Float32Array(N);
  const bp = new SVF(clamp(3200 * pMul, 1400, 9500), 2.0);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    ph += (TAU * 780 * pMul * (1 + 0.3 * Math.exp(-t / 0.005))) / SR;
    const src = (rng() * 2 - 1) * 0.75 + Math.sin(ph) * 0.45 * Math.exp(-t / 0.011);
    bp.tick(src);
    const env = Math.min(1, t / 0.0007) * Math.exp(-t / 0.015);
    out[i] = Math.tanh(bp.bp * 1.8) * env * vel * 0.62;
  }
  return out;
}

function synthTunedWoodDrum(midi, vel = 0.70, { slap = 1.0, rng } = {}) {
  const N = Math.round(0.16 * SR);
  const out = new Float32Array(N);
  const f0 = mtof(midi);
  let ph1 = 0, ph2 = 0;
  const slapF = new SVF(1950, 1.5);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = f0 * (1 + 0.18 * Math.exp(-t / 0.009));
    ph1 += (TAU * f) / SR;
    ph2 += (TAU * f * 1.58) / SR;
    const body = (Math.sin(ph1) * 0.84 + Math.sin(ph2) * 0.22 * Math.exp(-t / 0.02)) * Math.exp(-t / 0.048);
    const hit = t < 0.012 ? slapF.tick(rng() * 2 - 1) * Math.exp(-t / 0.0025) * 0.36 * slap : 0;
    out[i] = Math.tanh((body + hit) * 1.3) * vel * 0.62;
  }
  return out;
}

// ---------------------------------------------------------------- Spatial FX (Ping-Pong, Drum Room, Lush Cathedral Reverb)

function applyPingPongDelay(L, R, delaySamples, feedback = 0.42, wet = 0.40) {
  const N = L.length;
  const dL = new Float32Array(delaySamples);
  const dR = new Float32Array(delaySamples);
  const lpL = new SVF(3800, 0.7), lpR = new SVF(3800, 0.7);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let idx = 0;
  for (let i = 0; i < N; i++) {
    const tapL = dL[idx], tapR = dR[idx];
    outL[i] = L[i] + tapL * wet;
    outR[i] = R[i] + tapR * wet;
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

  const combLensL = [1557, 1617, 1791, 2027];
  const combLensR = [1583, 1657, 1823, 2063];
  const combsL = combLensL.map(len => ({ buf: new Float32Array(len), idx: 0, lp: 0 }));
  const combsR = combLensR.map(len => ({ buf: new Float32Array(len), idx: 0, lp: 0 }));
  const apLens = [225, 341, 441, 556];
  const apsL = apLens.map(len => ({ buf: new Float32Array(len), idx: 0 }));
  const apsR = apLens.map(len => ({ buf: new Float32Array(len + 19), idx: 0 }));

  const dampAlpha = Math.exp(-TAU * dampHz / SR);
  const hpL = new SVF(190, 0.707), hpR = new SVF(190, 0.707);

  for (let i = 0; i < N; i++) {
    const pL = preBufL[preIdx], pR = preBufR[preIdx];
    preBufL[preIdx] = inL[i]; preBufR[preIdx] = inR[i];
    if (++preIdx >= preN) preIdx = 0;

    const feedL = pL * 0.76 + pR * 0.24;
    const feedR = pR * 0.76 + pL * 0.24;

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

// ---------------------------------------------------------------- Helper: Hypnotic Repetitive-Yet-Moving Motif Builder
/**
 * Generates a hypnotic, looping, forward-moving melodic ostinato across the entire 27-bar chart,
 * with a dedicated, hand-crafted, seamless 2-bar transition bridge (bridgeBar12, bridgeBar13) so the
 * 16.36 - 19.09 s Suspension-to-Double-Drop transition flows with total melodic elegance (zero cutoffs!).
 */
function buildHypnoticMotifBars(cellA, cellB, tailLift, {
  bridgeBar12 = null,
  bridgeBar13 = null,
  cadenceBar20 = null,
  cadenceBar21 = null,
  startBar = 2,
  climaxBar = 14,
  outroBar = 22,
} = {}) {
  const bars = Array.from({ length: TOTAL_BARS }, () => []);
  bars[1] = cellA.slice(0, 3).map(n => ({ ...n, vel: (n.vel ?? 0.78) * 0.58 }));

  for (let b = startBar; b < outroBar; b++) {
    const isClimax = b >= climaxBar;
    const isSusp = b === 10 || b === 11;
    const isBuild = b === 12 || b === 13;
    const isPairEnd = (b % 2 === 1);
    const isPhraseEnd = (b === 5 || b === 9 || b === 17 || b === 21);

    if (b === 12 && bridgeBar12) { bars[b] = bridgeBar12.map(n => ({ ...n })); continue; }
    if (b === 13 && bridgeBar13) { bars[b] = bridgeBar13.map(n => ({ ...n })); continue; }
    if (b === 20 && cadenceBar20) { bars[b] = cadenceBar20.map(n => ({ ...n })); continue; }
    if (b === 21 && cadenceBar21) { bars[b] = cadenceBar21.map(n => ({ ...n })); continue; }

    let srcCell = isPairEnd ? cellB : cellA;
    if (isPhraseEnd && tailLift) srcCell = tailLift;

    bars[b] = srcCell.map(n => ({
      ...n,
      // Keep climax octave lift luminous & glassy without piercing above C6 (MIDI 84)!
      targetMidi: clamp(n.targetMidi + (isClimax && n.targetMidi <= 74 ? 12 : (isClimax ? 5 : 0)), 60, 84),
      vel: clamp((n.vel ?? 0.80) * (isSusp ? 0.80 : isClimax ? 1.02 : isBuild ? 0.96 : 0.90), 0.35, 0.98),
    }));
  }
  bars[outroBar] = [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.76, accent: true }];
  return bars;
}

// ---------------------------------------------------------------- Three Unrushed Breakcore Heaven Candidates (176 BPM)

function buildCandidate1Spec() {
  // CANDIDATE 1: Seraphim Amen & Melancholic Dreamcore (Classic Tokyopill / Sewerslvt Breakcore Heaven!)
  // UNRUSHED 2 BARS PER CHORD: Fmaj9 -> Gadd9 -> Em7 -> Am9!
  const raw = [
    // Bars 0-1: Intro tonic void
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    // Bars 2-9 (8 bars = 10.9 s): Floating bittersweet VI -> VII -> v -> i (2 full bars each!)
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    // Bars 10-13 (4 bars = 5.45 s): Seamless ascending heaven staircase Dm9(2b) -> Em7(2b) -> Fmaj9(Bar 14)!
    // Pure stepwise bass D -> E -> F with zero rushed 1-bar jumps!
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    // Bars 14-21 (8 bars = 10.9 s): FULL-THROTTLE BREAKCORE HEAVEN DOUBLE-DROP (2 bars/chord + heartbreaking FmMaj7!)
    makeChord('F', 'maj9',    { label: 'Fmaj9' }),
    makeChord('F', 'maj9',    { label: 'Fmaj9' }),
    makeChord('G', 'add9',    { label: 'Gadd9' }),
    makeChord('G', 'add9',    { label: 'Gadd9' }),
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('F', 'minMaj7', { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    // Bars 22-26 (30.00-36.57 s): Pure Sanctus Tonic Halo
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
  ];
  const chart = buildHarmonicChart(raw, { lo: 50, hi: 74, voices: 4 });

  // Hypnotic, shimmering, forward-moving 3+3+2+3+3+2 repeating melodic cell (E4/C5/B4/G5 contour)
  // Repeats entrancingly while smoothly morphing emotional color across every 2-bar chord change!
  const cellA = [
    { step: 0,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.88, accent: true }, // E5
    { step: 3,  dur: 3, targetMidi: 72, role: 'chord', vel: 0.74 },               // C5
    { step: 6,  dur: 2, targetMidi: 71, role: 'chord', vel: 0.70 },               // B4
    { step: 8,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.84 },               // E5
    { step: 11, dur: 3, targetMidi: 79, role: 'chord', vel: 0.90, accent: true }, // G5 (moving peak!)
    { step: 14, dur: 2, targetMidi: 76, role: 'chord', vel: 0.74 },               // E5
  ];
  const cellB = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'passing', vel: 0.82 },             // D5
    { step: 3,  dur: 3, targetMidi: 72, role: 'chord',   vel: 0.76 },             // C5
    { step: 6,  dur: 4, targetMidi: 71, role: 'chord',   vel: 0.80, accent: true }, // B4 sigh
    { step: 10, dur: 3, targetMidi: 69, role: 'chord',   vel: 0.74 },             // A4
    { step: 13, dur: 3, targetMidi: 72, role: 'chord',   vel: 0.78 },             // C5 pickup!
  ];
  const tailLift = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.84 },
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.88 },
    { step: 6,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.94, accent: true },
    { step: 10, dur: 3, targetMidi: 76, role: 'chord', vel: 0.84 },
    { step: 13, dur: 3, targetMidi: 81, role: 'chord', vel: 0.92 }, // climbs right into next chord!
  ];
  // Dedicated, super-elegant 2-bar ascending bridge across Em7 (Bars 12-13) gliding straight into Fmaj9 (Bar 14)!
  const bridgeBar12 = [
    { step: 0,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.84, accent: true }, // B4
    { step: 3,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.80 },               // D5
    { step: 6,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.84 },               // E5
    { step: 8,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.90, accent: true }, // G5
    { step: 11, dur: 3, targetMidi: 76, role: 'chord', vel: 0.84 },               // E5
    { step: 14, dur: 2, targetMidi: 74, role: 'chord', vel: 0.82 },               // D5
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.88, accent: true }, // E5
    { step: 3,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.92 },               // G5
    { step: 6,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.94 },               // B5 crest
    { step: 8,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.92, accent: true }, // G5
    { step: 11, dur: 3, targetMidi: 76, role: 'chord', vel: 0.90 },               // E5
    { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.96, accent: true }, // G5 luminous pickup -> A5 on Bar 14!
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13 });

  // Soaring long angelic counter-melody (unbroken legato climb across Bars 10-13 right into Bar 14 A5!)
  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  const soarNotes = [
    [10, 77], [11, 76], [12, 74], [13, 79], // F5 -> E5 -> D5 -> G5 gliding silkily into A5!
    [14, 81], [15, 79], [16, 79], [17, 76],
    [18, 81], [19, 76], [20, 80], [21, 76],
    [22, 81],
  ];
  for (const [b, m] of soarNotes) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.90 : 0.80, legato: b > 10 }];
  }

  return {
    id: 1,
    filename: 'candidate_1.wav',
    title: 'Candidate 1 — Seraphim Amen (176 BPM Floating Breakcore Heaven / Melancholic Piano + Angelic Choir)',
    seed: 176101,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 88 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 84 }),
    motifStyle: 'piano_and_pluck',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.18,
  };
}

function buildCandidate2Spec() {
  // CANDIDATE 2: Cathedral Jungle & Ritual Drill-n-Bass (Dark Late-Game Breakcore Heaven — DjRUM meets Venetian Snares!)
  // UNRUSHED 2 BARS PER CHORD: AmAdd9 -> Fmaj7#11 -> Dm9 -> E7sus4 -> Phrygian Bbmaj7#11 Suspension -> Dark Cathedral Climax!
  const raw = [
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    // Bars 2-9 (8 bars): Dark regal hypnotic cycle (2 full bars per chord!)
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('F', 'maj7s11', { label: 'Fmaj7#11' }),
    makeChord('F', 'maj7s11', { label: 'Fmaj7#11' }),
    makeChord('D', 'min9',    { label: 'Dm9' }),
    makeChord('D', 'min9',    { label: 'Dm9' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    // Bars 10-13 (4 bars): Spine-tingling Phrygian Bbmaj7#11 (2b) -> Majestic E7sus4 (2b) resolving cleanly into Am9!
    makeChord('Bb','maj7s11', { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('Bb','maj7s11', { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    // Bars 14-21 (8 bars): Dark Cathedral Double-Drop Fury!
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('F', 'maj7s11', { label: 'Fmaj7#11' }),
    makeChord('F', 'maj7s11', { label: 'Fmaj7#11' }),
    makeChord('F', 'minMaj7', { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('F', 'minMaj7', { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('Bb','maj7s11', { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('E', 'dom7b9',  { mode: 'harmonic_minor', label: 'E7(b9)' }),
    // Bars 22-26: Sanctus Halo
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
    makeChord('A', 'minAdd9', { label: 'AmAdd9' }),
  ];
  const chart = buildHarmonicChart(raw, { lo: 50, hi: 74, voices: 4 });

  // Driving hypnotic dark piano/string ostinato (3-against-4 dotted-8th propulsion!)
  const cellA = [
    { step: 0,  dur: 3, targetMidi: 69, role: 'chord', vel: 0.88, accent: true }, // A4
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.86 },               // E5 leap!
    { step: 6,  dur: 3, targetMidi: 72, role: 'chord', vel: 0.78 },               // C5
    { step: 9,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.82 },               // B4
    { step: 12, dur: 4, targetMidi: 76, role: 'chord', vel: 0.88, accent: true }, // E5
  ];
  const cellB = [
    { step: 0,  dur: 3, targetMidi: 69, role: 'chord', vel: 0.84 },
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.86 },
    { step: 6,  dur: 3, targetMidi: 77, role: 'chord', vel: 0.90, accent: true }, // dark climbing crest!
    { step: 9,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.82 },
    { step: 12, dur: 4, targetMidi: 72, role: 'chord', vel: 0.78 },
  ];
  const tailLift = [
    { step: 0,  dur: 3, targetMidi: 72, role: 'chord', vel: 0.84 },
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.88 },
    { step: 6,  dur: 3, targetMidi: 77, role: 'chord', vel: 0.92, accent: true },
    { step: 9,  dur: 3, targetMidi: 80, role: 'chord', vel: 0.94 },
    { step: 12, dur: 4, targetMidi: 81, role: 'chord', vel: 0.96 },
  ];
  // Dedicated 2-bar dark cathedral build bridge on E7sus4 (Bars 12-13) climbing smoothly into Am9!
  const bridgeBar12 = [
    { step: 0,  dur: 3, targetMidi: 69, role: 'chord', vel: 0.86, accent: true }, // A4
    { step: 3,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.84 },               // B4
    { step: 6,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.88 },               // D5
    { step: 9,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.90, accent: true }, // E5
    { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.86 },               // D5
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.88, accent: true }, // B4
    { step: 3,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.90 },               // D5
    { step: 6,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.94 },               // E5
    { step: 9,  dur: 3, targetMidi: 81, role: 'chord', vel: 0.96, accent: true }, // A5!
    { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 leading straight to C6/A5!
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13 });

  // Sweeping dark bowed strings cantus firmus gliding smoothly through Bars 10-13 into Bar 14!
  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  const strArc = [
    [2, 64], [3, 64], [4, 65], [5, 64], [6, 62], [7, 65], [8, 64], [9, 62],
    [10, 69], [11, 74], [12, 76], [13, 83], // Smooth soaring ascent A4 -> D5 -> E5 -> B5 -> A5!
    [14, 81], [15, 76], [16, 81], [17, 79], [18, 80], [19, 76], [20, 81], [21, 80],
    [22, 81],
  ];
  for (const [b, m] of strArc) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.94 : (b >= 10 ? 0.84 : 0.66), legato: b > 2 }];
  }

  return {
    id: 2,
    filename: 'candidate_2.wav',
    title: 'Candidate 2 — Cathedral Drill-Break (176 BPM Dark Amen + 4:3 Wood + Bowed Strings + Reese)',
    seed: 176202,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 62, hi: 88 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 55, hi: 84 }),
    motifStyle: 'dark_piano_and_strings',
    breakStyle: 'amen_4_3_drill',
    padStyle: 'dark_cathedral',
    reeseMax: 0.28,
  };
}

function buildCandidate3Spec() {
  // CANDIDATE 3: Crystalline Sky & Angelic Glitch (Euphoric-Nostalgic Think/Amen Breakcore Heaven!)
  // UNRUSHED 2 BARS PER CHORD: Am9 -> Cmaj9 -> Fmaj9 -> Gadd9 -> Dm9 Suspension -> Abmaj7 Chromatic Mediant Lift!
  const raw = [
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    // Bars 2-9 (8 bars): Radiant skyward progression (2 full bars per chord!)
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('C', 'maj9', { label: 'Cmaj9' }),
    makeChord('C', 'maj9', { label: 'Cmaj9' }),
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    // Bars 10-13 (4 bars): Luminous ascending pentatonic staircase Dm9(2b) -> Em7(1b) -> Gadd9(1b) -> Am9(Bar 14)!
    // Smooth D -> E -> G -> A bass lift with zero awkward jumps!
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    // Bars 14-21 (8 bars): Celestial Double-Drop Overload with JAW-DROPPING Abmaj7 Chromatic Lift!
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('C', 'maj9',    { label: 'Cmaj9' }),
    makeChord('C', 'maj9',    { label: 'Cmaj9' }),
    makeChord('Ab','maj7',    { label: 'Abmaj7' }),
    makeChord('Ab','maj7',    { label: 'Abmaj7' }),
    makeChord('D', 'min9',    { label: 'Dm9' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    // Bars 22-26: Pure Sanctus Halo
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
  ];
  const chart = buildHarmonicChart(raw, { lo: 50, hi: 74, voices: 4 });

  // Cascading, sparkling 8th-note crystalline dream-pluck figure (continuous hypnotic forward flow!)
  const cellA = [
    { step: 0,  dur: 2, targetMidi: 69, role: 'chord', vel: 0.86, accent: true }, // A4
    { step: 2,  dur: 2, targetMidi: 72, role: 'chord', vel: 0.74 },               // C5
    { step: 4,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.88, accent: true }, // E5
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.82 },               // G5
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.78 },               // E5
    { step: 10, dur: 2, targetMidi: 74, role: 'passing', vel: 0.72 },             // D5
    { step: 12, dur: 2, targetMidi: 72, role: 'chord', vel: 0.84, accent: true }, // C5
    { step: 14, dur: 2, targetMidi: 71, role: 'chord', vel: 0.76 },               // B4
  ];
  const cellB = [
    { step: 0,  dur: 2, targetMidi: 72, role: 'chord', vel: 0.86, accent: true }, // C5
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.76 },               // E5
    { step: 4,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.92, accent: true }, // G5
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.84 },               // A5 gleam!
    { step: 8,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.80 },               // G5
    { step: 10, dur: 2, targetMidi: 76, role: 'chord', vel: 0.74 },               // E5
    { step: 12, dur: 2, targetMidi: 74, role: 'passing', vel: 0.82 },             // D5
    { step: 14, dur: 2, targetMidi: 72, role: 'chord', vel: 0.76 },               // C5
  ];
  const tailLift = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.84 },
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86 },
    { step: 4,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.90, accent: true },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.92 },
    { step: 8,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
    { step: 10, dur: 2, targetMidi: 81, role: 'chord', vel: 0.88 },
    { step: 12, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
    { step: 14, dur: 2, targetMidi: 76, role: 'chord', vel: 0.84 },
  ];
  // Dedicated, unbroken, luminous 2-bar crystalline ascent across Em7 (Bar 12) -> Gadd9 (Bar 13) -> Am9 (Bar 14)!
  // Zero cutoffs, zero skipped notes — every 8th note glides upward like glass stairs into the Double-Drop!
  const bridgeBar12 = [
    { step: 0,  dur: 2, targetMidi: 71, role: 'chord', vel: 0.82, accent: true }, // B4
    { step: 2,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.78 },               // D5
    { step: 4,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86, accent: true }, // E5
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },               // G5
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.82 },               // E5
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },               // G5
    { step: 12, dur: 2, targetMidi: 83, role: 'chord', vel: 0.90, accent: true }, // B5
    { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },               // G5
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.86, accent: true }, // D5
    { step: 2,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },               // G5
    { step: 4,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.92, accent: true }, // A5
    { step: 6,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.92 },               // B5
    { step: 8,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.90 },               // A5
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.90 },               // G5
    { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 -> resolves silkily to C6/A5 on Bar 14!
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13 });

  // Ethereal angelic choir/violin soaring unbroken across Bars 10-13 directly into Bar 14 A5!
  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  const skyArc = [
    [6, 76], [7, 79], [8, 74], [9, 71],
    [10, 77], [11, 76], [12, 79], [13, 83], // F5 -> E5 -> G5 -> B5 gliding seamlessly into Bar 14 A5!
    [14, 81], [15, 79], [16, 79], [17, 76],
    [18, 80], [19, 79], [20, 77], [21, 76],
    [22, 81],
  ];
  for (const [b, m] of skyArc) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.90 : 0.78, legato: b > 6 }];
  }

  return {
    id: 3,
    filename: 'candidate_3.wav',
    title: 'Candidate 3 — Crystalline Think-Glitch (176 BPM Sparkling Harp-Motif + Think/Amen Chops + Abmaj7 Lift)',
    seed: 176303,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 88 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 84 }),
    motifStyle: 'crystalline_pluck',
    breakStyle: 'think_glitch_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.16,
  };
}

function buildCandidate3ASpec() {
  // VARIANT 3A: Sculpted Crystalline Polish (direct ironed-out refinement of Candidate 3)
  // Sculpted harp micro-dynamics + delicate 16th-note grace-note sparkles on phrase turns +
  // warm felt-piano counter-rise on the 16.4-19.1 s bridge + heightened Abmaj7 choir apex!
  const base = buildCandidate3Spec();
  const chart = base.chart;

  const cellA = [
    { step: 0,  dur: 2, targetMidi: 69, role: 'chord',   vel: 0.88, accent: true }, // A4
    { step: 2,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.70 },               // C5
    { step: 4,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.90, accent: true }, // E5 (breathes slightly!)
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.80 },               // G5
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.74 },               // E5
    { step: 10, dur: 2, targetMidi: 74, role: 'passing', vel: 0.68 },               // D5
    { step: 12, dur: 2, targetMidi: 72, role: 'chord',   vel: 0.86, accent: true }, // C5
    { step: 14, dur: 2, targetMidi: 71, role: 'chord',   vel: 0.72 },               // B4
  ];
  const cellB = [
    { step: 0,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.86, accent: true }, // C5
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.72 },               // E5
    { step: 4,  dur: 3, targetMidi: 79, role: 'chord',   vel: 0.94, accent: true }, // G5
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord',   vel: 0.84 },               // A5 gleam
    { step: 8,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.78 },               // G5
    { step: 10, dur: 2, targetMidi: 76, role: 'chord',   vel: 0.70 },               // E5
    { step: 12, dur: 2, targetMidi: 74, role: 'passing', vel: 0.82 },               // D5
    { step: 14, dur: 1, targetMidi: 72, role: 'chord',   vel: 0.74 },               // C5
    { step: 15, dur: 1, targetMidi: 74, role: 'passing', vel: 0.66 },               // Delicate 16th grace pickup!
  ];
  const tailLift = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.84 },
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.84 },
    { step: 4,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.90 },
    { step: 8,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
    { step: 10, dur: 2, targetMidi: 81, role: 'chord', vel: 0.86 },
    { step: 12, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
    { step: 14, dur: 1, targetMidi: 76, role: 'chord', vel: 0.82 },
    { step: 15, dur: 1, targetMidi: 79, role: 'chord', vel: 0.88 },                 // Sparkling turnaround pickup!
  ];
  // Extra-silky 2-bar crystalline ascent across Em7 (Bar 12) -> Gadd9 (Bar 13) -> Am9 (Bar 14)
  const bridgeBar12 = [
    { step: 0,  dur: 2, targetMidi: 71, role: 'chord', vel: 0.82, accent: true }, // B4
    { step: 2,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.76 },               // D5
    { step: 4,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86, accent: true }, // E5
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },               // G5
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.80 },               // E5
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },               // G5
    { step: 12, dur: 2, targetMidi: 83, role: 'chord', vel: 0.92, accent: true }, // B5
    { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },               // G5
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.86, accent: true }, // D5
    { step: 2,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },               // G5
    { step: 4,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.92, accent: true }, // A5
    { step: 6,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.90 },               // B5
    { step: 8,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.88 },               // A5
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.88 },               // G5
    { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
    { step: 14, dur: 1, targetMidi: 83, role: 'chord', vel: 0.96, accent: true }, // B5
    { step: 15, dur: 1, targetMidi: 81, role: 'chord', vel: 0.92 },               // A5 shimmering breath into Bar 14!
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13 });

  // Heightened Choir Arc — soars to C6 on Abmaj7 (Bar 18) for extra goosebump payoff!
  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  const skyArc = [
    [6, 76], [7, 79], [8, 74], [9, 71],
    [10, 77], [11, 76], [12, 79], [13, 83],
    [14, 81], [15, 79], [16, 79], [17, 76],
    [18, 84], [19, 79], [20, 77], [21, 76], // Blinding C6 -> G5 over Abmaj7!
    [22, 81],
  ];
  for (const [b, m] of skyArc) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.78, legato: b > 6 }];
  }

  return {
    id: '3a',
    filename: 'candidate_3a.wav',
    title: 'Candidate 3A — Sculpted Crystalline Polish (Grace Sparkles + Piano-Supported Bridge + C6 Abmaj7 Apex)',
    seed: 176311,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 88 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'crystalline_pluck',
    breakStyle: 'think_glitch_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.16,
    bridgePianoBoost: true,
  };
}

function buildCandidate3BSpec() {
  // VARIANT 3B: Amen Heaven Overdrive (Candidate 3's Sky & Abmaj7 Lift + Candidate 1's Warm Syncopated Piano & Fiercer Sliced Amen!)
  const base = buildCandidate3Spec();
  const chart = base.chart;

  // Candidate 1-inspired syncopated 3+3+2 Felt Piano + Crystalline Pluck motif riding Candidate 3's skyward chords!
  const cellA = [
    { step: 0,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.90, accent: true }, // E5
    { step: 3,  dur: 3, targetMidi: 72, role: 'chord',   vel: 0.76 },               // C5
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.88, accent: true }, // G5 bright leap!
    { step: 8,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.82 },               // E5
    { step: 11, dur: 3, targetMidi: 74, role: 'passing', vel: 0.78 },               // D5
    { step: 14, dur: 2, targetMidi: 72, role: 'chord',   vel: 0.80 },               // C5
  ];
  const cellB = [
    { step: 0,  dur: 3, targetMidi: 72, role: 'chord',   vel: 0.86, accent: true }, // C5
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.80 },               // E5
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord',   vel: 0.94, accent: true }, // A5 luminous crest!
    { step: 10, dur: 3, targetMidi: 79, role: 'chord',   vel: 0.84 },               // G5
    { step: 13, dur: 3, targetMidi: 76, role: 'chord',   vel: 0.80 },               // E5
  ];
  const tailLift = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.86 },
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.88 },
    { step: 6,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.94, accent: true },
    { step: 10, dur: 3, targetMidi: 81, role: 'chord', vel: 0.92 },
    { step: 13, dur: 3, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
  ];
  const bridgeBar12 = [
    { step: 0,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.84, accent: true }, // B4
    { step: 3,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.80 },               // D5
    { step: 6,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86 },               // E5
    { step: 8,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.92, accent: true }, // G5
    { step: 11, dur: 3, targetMidi: 76, role: 'chord', vel: 0.86 },               // E5
    { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.88 },               // G5
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.88, accent: true }, // D5
    { step: 3,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.90 },               // G5
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.94 },               // A5
    { step: 8,  dur: 3, targetMidi: 83, role: 'chord', vel: 0.96, accent: true }, // B5
    { step: 11, dur: 3, targetMidi: 81, role: 'chord', vel: 0.92 },               // A5
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 -> C6/A5 on Bar 14!
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13 });

  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  const skyArc = [
    [6, 76], [7, 79], [8, 74], [9, 71],
    [10, 77], [11, 76], [12, 79], [13, 83],
    [14, 81], [15, 79], [16, 79], [17, 76],
    [18, 80], [19, 79], [20, 77], [21, 76],
    [22, 81],
  ];
  for (const [b, m] of skyArc) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.80, legato: b > 6 }];
  }

  return {
    id: '3b',
    filename: 'candidate_3b.wav',
    title: 'Candidate 3B — Amen Overdrive Fusion (Cand 3 Sky & Abmaj7 + Cand 1 Syncopated Piano & Sliced Amen)',
    seed: 176322,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 88 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 84 }),
    motifStyle: 'piano_and_pluck',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.22,
    extraGlitchChops: true,
    bridgePianoBoost: true,
  };
}

function buildCandidate3CSpec() {
  // VARIANT 3C: Celestial Strings & Heartbreak Finale
  // Candidate 3's sparkling harp + sweeping 5-voice bowed chamber strings + deeper Dm9 Suspension +
  // breathtaking Abmaj7(2b) -> Fm(maj7)(1b) -> E7sus4(1b) cinematic finale!
  const raw = [
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('C', 'maj9', { label: 'Cmaj9' }),
    makeChord('C', 'maj9', { label: 'Cmaj9' }),
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    // Bars 10-13: Deep crystalline Dm9 Suspension -> unbroken Em7 -> Gadd9 climb!
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    // Bars 14-21: Celestial Double-Drop -> Abmaj7(2b) -> heartbreaking Fm(maj7)(1b) -> E7sus4(1b)!
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('C', 'maj9',    { label: 'Cmaj9' }),
    makeChord('C', 'maj9',    { label: 'Cmaj9' }),
    makeChord('Ab','maj7',    { label: 'Abmaj7' }),
    makeChord('Ab','maj7',    { label: 'Abmaj7' }),
    makeChord('F', 'minMaj7', { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    // Bars 22-26: Sanctus Halo
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
  ];
  const chart = buildHarmonicChart(raw, { lo: 50, hi: 74, voices: 4 });

  // Reuse Candidate 3A's sculpted shimmering harp + unbroken ascending glass bridge!
  const aSpec = buildCandidate3ASpec();
  const cellA = [
    { step: 0,  dur: 2, targetMidi: 69, role: 'chord',   vel: 0.86, accent: true },
    { step: 2,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.70 },
    { step: 4,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.88, accent: true },
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.80 },
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.74 },
    { step: 10, dur: 2, targetMidi: 74, role: 'passing', vel: 0.68 },
    { step: 12, dur: 2, targetMidi: 72, role: 'chord',   vel: 0.84, accent: true },
    { step: 14, dur: 2, targetMidi: 71, role: 'chord',   vel: 0.72 },
  ];
  const cellB = [
    { step: 0,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.86, accent: true },
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord',   vel: 0.72 },
    { step: 4,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.92, accent: true },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord',   vel: 0.84 },
    { step: 8,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.78 },
    { step: 10, dur: 2, targetMidi: 76, role: 'chord',   vel: 0.72 },
    { step: 12, dur: 2, targetMidi: 74, role: 'passing', vel: 0.80 },
    { step: 14, dur: 2, targetMidi: 72, role: 'chord',   vel: 0.74 },
  ];
  const tailLift = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.84 },
    { step: 2,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86 },
    { step: 4,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.90, accent: true },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.92 },
    { step: 8,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
    { step: 10, dur: 2, targetMidi: 81, role: 'chord', vel: 0.88 },
    { step: 12, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
    { step: 14, dur: 2, targetMidi: 76, role: 'chord', vel: 0.84 },
  ];
  const bridgeBar12 = [
    { step: 0,  dur: 2, targetMidi: 71, role: 'chord', vel: 0.82, accent: true },
    { step: 2,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.78 },
    { step: 4,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86, accent: true },
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.84 },
    { step: 8,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.82 },
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
    { step: 12, dur: 2, targetMidi: 83, role: 'chord', vel: 0.90, accent: true },
    { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 2, targetMidi: 74, role: 'chord', vel: 0.86, accent: true },
    { step: 2,  dur: 2, targetMidi: 79, role: 'chord', vel: 0.86 },
    { step: 4,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.92, accent: true },
    { step: 6,  dur: 2, targetMidi: 83, role: 'chord', vel: 0.92 },
    { step: 8,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.90 },
    { step: 10, dur: 2, targetMidi: 79, role: 'chord', vel: 0.90 },
    { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.94, accent: true },
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13 });

  // Sweeping bowed strings + angelic choir soaring through Abmaj7 -> Fm(maj7) -> E7sus4!
  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  const skyArc = [
    [6, 76], [7, 79], [8, 74], [9, 71],
    [10, 77], [11, 76], [12, 79], [13, 83],
    [14, 81], [15, 79], [16, 79], [17, 76],
    [18, 84], [19, 80], [20, 76], [21, 74], // C6 -> Ab5 (Abmaj7) -> E5 (FmMaj7 heartbreaker!) -> D5 (E7sus4)!
    [22, 81],
  ];
  for (const [b, m] of skyArc) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.94 : 0.80, legato: b > 6 }];
  }

  return {
    id: '3c',
    filename: 'candidate_3c.wav',
    title: 'Candidate 3C — Celestial Strings & Heartbreak Finale (Cand 3 Harp + Bowed Strings + Abmaj7->FmMaj7)',
    seed: 176333,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 88 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'crystalline_pluck',
    breakStyle: 'think_glitch_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.20,
    useSoaringStrings: true,
    deepSuspension: true,
    bridgePianoBoost: true,
  };
}

// Pure Melody-Instrument Swap Variants of Candidate 3 (100% identical harmony, notes, bridge, & tightened Think/Amen groove!)
function buildCandidate3DSpec() {
  const base = buildCandidate3Spec();
  return {
    ...base,
    id: '3d',
    filename: 'candidate_3d.wav',
    title: 'Candidate 3D — Rhodes Dream Swap (Exact Cand 3 + Vintage Tine Rhodes Electric Piano Lead)',
    motifStyle: 'rhodes_dream',
    choirFromStart: true,
  };
}

function buildCandidate3ESpec() {
  const base = buildCandidate3Spec();
  return {
    ...base,
    id: '3e',
    filename: 'candidate_3e.wav',
    title: 'Candidate 3E — Supersaw Pluck Swap (Exact Cand 3 + Wide 7-Voice Detuned Trance Supersaw Pluck)',
    motifStyle: 'supersaw_pluck',
    choirFromStart: true,
  };
}

function buildCandidate3FSpec() {
  const base = buildCandidate3Spec();
  return {
    ...base,
    id: '3f',
    filename: 'candidate_3f.wav',
    title: 'Candidate 3F — Ethereal Flute Swap (Exact Cand 3 + Haunted Breathy Flute / Mellotron Wind)',
    motifStyle: 'ethereal_flute',
    choirFromStart: true,
  };
}

// ---------------------------------------------------------------- Five 3B Branch Variants (Clean Monophonic Finale + Fresh Melodies + Ineffable Arps + Combos!)

function buildCandidate3B1Spec() {
  // 3B-1: Bittersweet Horizon — Fresh wide-interval yearning Piano+Pluck melody on tightened 3B Amen + razor-clean ending!
  const base = buildCandidate3Spec();
  const chart = base.chart;

  // Brand-new soaring wide-interval syncopated theme (yearning 5th & 6th leaps + breathing sighs!)
  const cellA = [
    { step: 0,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.90, accent: true }, // E5
    { step: 3,  dur: 3, targetMidi: 71, role: 'chord',   vel: 0.76 },               // B4 (drop 4th)
    { step: 6,  dur: 2, targetMidi: 72, role: 'chord',   vel: 0.80 },               // C5
    { step: 8,  dur: 4, targetMidi: 79, role: 'chord',   vel: 0.94, accent: true }, // G5 (soaring 5th leap!)
    { step: 12, dur: 2, targetMidi: 76, role: 'chord',   vel: 0.82 },               // E5
    { step: 14, dur: 2, targetMidi: 74, role: 'passing', vel: 0.76 },               // D5
  ];
  const cellB = [
    { step: 0,  dur: 3, targetMidi: 72, role: 'chord',   vel: 0.86, accent: true }, // C5
    { step: 3,  dur: 3, targetMidi: 79, role: 'chord',   vel: 0.88 },               // G5
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord',   vel: 0.94, accent: true }, // A5 luminous peak!
    { step: 10, dur: 3, targetMidi: 76, role: 'chord',   vel: 0.84 },               // E5
    { step: 13, dur: 3, targetMidi: 71, role: 'chord',   vel: 0.78 },               // B4 yearning sigh!
  ];
  const tailLift = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.86 },
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.88 },
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, accent: true },
    { step: 10, dur: 3, targetMidi: 79, role: 'chord', vel: 0.90 },
    { step: 13, dur: 3, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
  ];
  const bridgeBar12 = [
    { step: 0,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.84, accent: true },
    { step: 3,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.82 },
    { step: 6,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.86 },
    { step: 8,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
    { step: 12, dur: 4, targetMidi: 76, role: 'chord', vel: 0.86 },
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.88, accent: true },
    { step: 3,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.90 },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.94 },
    { step: 8,  dur: 4, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
    { step: 12, dur: 2, targetMidi: 81, role: 'chord', vel: 0.92 },
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
  ];
  // Razor-clean dedicated Finale Cadence (Bars 20-21: Dm9 -> E7sus4 resolving cleanly onto Bar 22 A5!)
  const cadenceBar20 = [
    { step: 0,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }, // A5
    { step: 4,  dur: 4, targetMidi: 77, role: 'chord', vel: 0.88 },               // F5
    { step: 8,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.90, accent: true }, // E5
    { step: 12, dur: 4, targetMidi: 74, role: 'chord', vel: 0.88 },               // D5
  ];
  const cadenceBar21 = [
    { step: 0,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.92, accent: true }, // E5
    { step: 4,  dur: 4, targetMidi: 74, role: 'chord', vel: 0.90 },               // D5
    { step: 8,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true }, // A5
    { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5 -> resolves cleanly to A5/C6!
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13, cadenceBar20, cadenceBar21 });

  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  for (const [b, m] of [[6,76],[7,79],[8,74],[9,71],[10,77],[11,76],[12,79],[13,83],[14,81],[15,79],[16,79],[17,76],[18,84],[19,80],[20,77],[21,76],[22,81]]) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.80, legato: b > 6 }];
  }

  return {
    id: '3b_1',
    filename: 'candidate_3b_1.wav',
    title: 'Candidate 3B-1 — Bittersweet Horizon (New Wide-Leap Piano+Pluck Melody + Clean Monophonic Amen)',
    seed: 176401,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 86 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'piano_and_pluck',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.20,
    cleanFinale: true,
    bridgePianoBoost: true,
    choirFromStart: true,
  };
}

function buildCandidate3B2Spec() {
  // 3B-2: Ineffable Arpeggios — Pure interlocking 5-against-16 phase-shifting celestial glass/celesta arpeggio clouds
  // over 3B's skyward chords, soaring angelic choir, and clean monophonic sliced Amen!
  const base = buildCandidate3Spec();
  const chart = base.chart;

  // Sparse glowing high crystalline bell anchors (lets the interlocking 16th ineffable arpeggios BE the hypnotic centerpiece!)
  const melodyBars = Array.from({ length: TOTAL_BARS }, () => []);
  const anchorArc = [
    [1,  [{ step: 8, dur: 8, targetMidi: 76, role: 'chord', vel: 0.55 }]],
    [2,  [{ step: 0, dur: 10, targetMidi: 76, role: 'chord', vel: 0.78, accent: true }]],
    [3,  [{ step: 6, dur: 10, targetMidi: 79, role: 'chord', vel: 0.74 }]],
    [4,  [{ step: 0, dur: 10, targetMidi: 76, role: 'chord', vel: 0.80, accent: true }]],
    [5,  [{ step: 6, dur: 10, targetMidi: 74, role: 'chord', vel: 0.76 }]],
    [6,  [{ step: 0, dur: 10, targetMidi: 81, role: 'chord', vel: 0.84, accent: true }]],
    [7,  [{ step: 6, dur: 10, targetMidi: 76, role: 'chord', vel: 0.78 }]],
    [8,  [{ step: 0, dur: 10, targetMidi: 79, role: 'chord', vel: 0.82, accent: true }]],
    [9,  [{ step: 6, dur: 10, targetMidi: 74, role: 'chord', vel: 0.78 }]],
    [10, [{ step: 0, dur: 12, targetMidi: 77, role: 'chord', vel: 0.82, accent: true }]],
    [11, [{ step: 0, dur: 12, targetMidi: 76, role: 'chord', vel: 0.80 }]],
    [12, [{ step: 0, dur: 8, targetMidi: 76, role: 'chord', vel: 0.84, accent: true }, { step: 8, dur: 8, targetMidi: 79, role: 'chord', vel: 0.88 }]],
    [13, [{ step: 0, dur: 8, targetMidi: 81, role: 'chord', vel: 0.90, accent: true }, { step: 8, dur: 8, targetMidi: 83, role: 'chord', vel: 0.96 }]],
    [14, [{ step: 0, dur: 12, targetMidi: 81, role: 'chord', vel: 0.94, accent: true }]],
    [15, [{ step: 4, dur: 12, targetMidi: 79, role: 'chord', vel: 0.88 }]],
    [16, [{ step: 0, dur: 12, targetMidi: 79, role: 'chord', vel: 0.92, accent: true }]],
    [17, [{ step: 4, dur: 12, targetMidi: 76, role: 'chord', vel: 0.88 }]],
    [18, [{ step: 0, dur: 12, targetMidi: 84, role: 'chord', vel: 0.98, accent: true }]], // C6 gleaming over Abmaj7!
    [19, [{ step: 4, dur: 12, targetMidi: 80, role: 'chord', vel: 0.92 }]],               // Ab5!
    [20, [{ step: 0, dur: 10, targetMidi: 77, role: 'chord', vel: 0.92, accent: true }]],
    [21, [{ step: 0, dur: 8, targetMidi: 81, role: 'chord', vel: 0.94 }, { step: 8, dur: 8, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }]],
    [22, [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.78, accent: true }]],
  ];
  for (const [b, notes] of anchorArc) melodyBars[b] = notes;

  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  for (const [b, m] of [[4,72],[5,71],[6,76],[7,79],[8,74],[9,71],[10,77],[11,76],[12,79],[13,83],[14,81],[15,79],[16,79],[17,76],[18,84],[19,79],[20,77],[21,76],[22,81]]) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.76, legato: b > 4 }];
  }

  return {
    id: '3b_2',
    filename: 'candidate_3b_2.wav',
    title: 'Candidate 3B-2 — Ineffable Arpeggios (Polyrhythmic 5-vs-16 Celestial Glass Cascades + Clean Amen)',
    seed: 176402,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 86 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'piano_and_pluck',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.18,
    ineffableArp: { gain: 0.74, timbre: 'glass_celesta', mode: 'poly5_16' },
    cleanFinale: true,
    bridgePianoBoost: true,
    choirFromStart: true,
  };
}

function buildCandidate3B3Spec() {
  // 3B-3: Combo #1 — Spacious Singing Felt Piano + Rhodes Melody OVER Shimmering Ineffable Arpeggios
  // + Heartbreaking Abmaj7(2b) -> Fm(maj7)(1b) -> E7sus4(1b) Finale!
  const cSpec = buildCandidate3CSpec();
  const chart = cSpec.chart;

  // Spacious, singing, deeply emotional piano+Rhodes melody with generous breathing pockets so arpeggios sparkle around it!
  const cellA = [
    { step: 0,  dur: 6, targetMidi: 76, role: 'chord',   vel: 0.92, accent: true }, // Long singing E5
    { step: 6,  dur: 4, targetMidi: 79, role: 'chord',   vel: 0.88 },               // G5
    { step: 10, dur: 6, targetMidi: 72, role: 'chord',   vel: 0.84 },               // C5 sigh
  ];
  const cellB = [
    { step: 0,  dur: 6, targetMidi: 74, role: 'passing', vel: 0.86, accent: true }, // D5
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord',   vel: 0.90 },               // E5
    { step: 10, dur: 6, targetMidi: 71, role: 'chord',   vel: 0.82 },               // B4 longing
  ];
  const tailLift = [
    { step: 0,  dur: 4, targetMidi: 74, role: 'chord', vel: 0.88 },
    { step: 4,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
    { step: 8,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.94 },
    { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
  ];
  const bridgeBar12 = [
    { step: 0,  dur: 6, targetMidi: 74, role: 'chord', vel: 0.86, accent: true },
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.88 },
    { step: 10, dur: 6, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 6, targetMidi: 81, role: 'chord', vel: 0.94, accent: true },
    { step: 6,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.90 },
    { step: 10, dur: 3, targetMidi: 81, role: 'chord', vel: 0.94 },
    { step: 13, dur: 3, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
  ];
  const cadenceBar20 = [
    // Fm(maj7) heartbreaking high E5 -> C5 -> Ab4/Ab5!
    { step: 0,  dur: 6, targetMidi: 80, role: 'chord', vel: 0.96, accent: true }, // Ab5
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.92 },               // E5 (maj7!)
    { step: 10, dur: 6, targetMidi: 72, role: 'chord', vel: 0.90 },               // C5
  ];
  const cadenceBar21 = [
    // E7sus4 soaring climb -> Bar 22 A5!
    { step: 0,  dur: 6, targetMidi: 74, role: 'chord', vel: 0.92, accent: true }, // D5
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96 },               // A5
    { step: 10, dur: 6, targetMidi: 83, role: 'chord', vel: 0.98, accent: true }, // B5
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13, cadenceBar20, cadenceBar21 });

  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  for (const [b, m] of [[6,76],[7,79],[8,74],[9,71],[10,77],[11,76],[12,79],[13,83],[14,81],[15,79],[16,79],[17,76],[18,84],[19,80],[20,76],[21,74],[22,81]]) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.78, legato: b > 6 }];
  }

  return {
    id: '3b_3',
    filename: 'candidate_3b_3.wav',
    title: 'Candidate 3B-3 — Singing Piano+Rhodes × Ineffable Arps (Abmaj7->FmMaj7 Finale + Clean Amen)',
    seed: 176403,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 86 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'piano_and_rhodes',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.20,
    ineffableArp: { gain: 0.50, timbre: 'glass_celesta', mode: 'poly5_16' },
    cleanFinale: true,
    bridgePianoBoost: true,
    choirFromStart: true,
  };
}

function buildCandidate3B4Spec() {
  // 3B-4: Combo #2 — Wide Supersaw-Pluck + Felt-Piano Euphoric Lead × Cascading Ineffable Arps + Roaring Reese + Clean Amen!
  const base = buildCandidate3Spec();
  const chart = base.chart;

  // Fresh, driving, anthemic 3+3+2 supersaw+piano lead!
  const cellA = [
    { step: 0,  dur: 3, targetMidi: 69, role: 'chord',   vel: 0.88, accent: true }, // A4
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.90 },               // E5
    { step: 6,  dur: 2, targetMidi: 79, role: 'chord',   vel: 0.92, accent: true }, // G5
    { step: 8,  dur: 3, targetMidi: 81, role: 'chord',   vel: 0.94 },               // A5
    { step: 11, dur: 3, targetMidi: 79, role: 'chord',   vel: 0.86 },               // G5
    { step: 14, dur: 2, targetMidi: 76, role: 'chord',   vel: 0.84 },               // E5
  ];
  const cellB = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'passing', vel: 0.86, accent: true }, // D5
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord',   vel: 0.88 },               // E5
    { step: 6,  dur: 4, targetMidi: 72, role: 'chord',   vel: 0.86 },               // C5
    { step: 10, dur: 3, targetMidi: 71, role: 'chord',   vel: 0.84 },               // B4
    { step: 13, dur: 3, targetMidi: 74, role: 'passing', vel: 0.88 },               // D5 pickup!
  ];
  const tailLift = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.88 },
    { step: 3,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.92 },
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, accent: true },
    { step: 10, dur: 3, targetMidi: 79, role: 'chord', vel: 0.92 },
    { step: 13, dur: 3, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
  ];
  const bridgeBar12 = [
    { step: 0,  dur: 3, targetMidi: 71, role: 'chord', vel: 0.86, accent: true },
    { step: 3,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.86 },
    { step: 6,  dur: 2, targetMidi: 76, role: 'chord', vel: 0.88 },
    { step: 8,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.92, accent: true },
    { step: 11, dur: 3, targetMidi: 83, role: 'chord', vel: 0.94 },
    { step: 14, dur: 2, targetMidi: 79, role: 'chord', vel: 0.88 },
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.88, accent: true },
    { step: 3,  dur: 3, targetMidi: 79, role: 'chord', vel: 0.92 },
    { step: 6,  dur: 2, targetMidi: 81, role: 'chord', vel: 0.94 },
    { step: 8,  dur: 3, targetMidi: 83, role: 'chord', vel: 0.96, accent: true },
    { step: 11, dur: 3, targetMidi: 81, role: 'chord', vel: 0.94 },
    { step: 14, dur: 2, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
  ];
  const cadenceBar20 = [
    { step: 0,  dur: 3, targetMidi: 81, role: 'chord', vel: 0.94, accent: true },
    { step: 3,  dur: 3, targetMidi: 77, role: 'chord', vel: 0.90 },
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.92 },
    { step: 10, dur: 6, targetMidi: 74, role: 'chord', vel: 0.90 },
  ];
  const cadenceBar21 = [
    { step: 0,  dur: 3, targetMidi: 74, role: 'chord', vel: 0.92, accent: true },
    { step: 3,  dur: 3, targetMidi: 76, role: 'chord', vel: 0.94 },
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.96, accent: true },
    { step: 10, dur: 6, targetMidi: 83, role: 'chord', vel: 0.98, accent: true },
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13, cadenceBar20, cadenceBar21 });

  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  for (const [b, m] of [[6,76],[7,79],[8,74],[9,71],[10,77],[11,76],[12,79],[13,83],[14,81],[15,79],[16,79],[17,76],[18,84],[19,80],[20,77],[21,76],[22,81]]) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.80, legato: b > 6 }];
  }

  return {
    id: '3b_4',
    filename: 'candidate_3b_4.wav',
    title: 'Candidate 3B-4 — Supersaw Pluck × Ineffable Arps (Euphoric Hybrid + Roaring Reese + Clean Amen)',
    seed: 176404,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 86 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'supersaw_and_piano',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.24,
    ineffableArp: { gain: 0.48, timbre: 'glass_celesta', mode: 'up_down_sparkle' },
    cleanFinale: true,
    bridgePianoBoost: true,
    choirFromStart: true,
  };
}

function buildCandidate3B5Spec() {
  // 3B-5: Combo #3 — Haunted Ethereal Flute + Bowed Strings OVER Liquid Ineffable Arpeggios
  // Fresh luminous arc: Fmaj9(2b) -> Gadd9(2b) -> Am9(2b) -> Cmaj9(2b) -> Dm9 -> Em7 -> Gadd9 -> Am9 -> Fmaj7#11 -> Abmaj7 -> FmMaj7 -> E7sus4!
  const raw = [
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    // Bars 2-9: Fresh luminous ascending bittersweet arc!
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('F', 'maj9', { label: 'Fmaj9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('C', 'maj9', { label: 'Cmaj9' }),
    makeChord('C', 'maj9', { label: 'Cmaj9' }),
    // Bars 10-13: Seamless Dm9(2b) -> Em7(1b) -> Gadd9(1b) bridge!
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('D', 'min9', { label: 'Dm9' }),
    makeChord('E', 'min7', { label: 'Em7' }),
    makeChord('G', 'add9', { label: 'Gadd9' }),
    // Bars 14-21: Grand Ethereal Double-Drop -> Abmaj7 -> Fm(maj7) -> E7sus4!
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('A', 'min9',    { label: 'Am9' }),
    makeChord('F', 'maj7s11', { label: 'Fmaj7#11' }),
    makeChord('F', 'maj7s11', { label: 'Fmaj7#11' }),
    makeChord('Ab','maj7',    { label: 'Abmaj7' }),
    makeChord('Ab','maj7',    { label: 'Abmaj7' }),
    makeChord('F', 'minMaj7', { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E', 'dom7sus4',{ label: 'E7sus4' }),
    // Bars 22-26: Sanctus Halo
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
    makeChord('A', 'min9', { label: 'Am9' }),
  ];
  const chart = buildHarmonicChart(raw, { lo: 50, hi: 74, voices: 4 });

  // Lyrical, haunting, long-breathed Ethereal Flute theme floating effortlessly over liquid arpeggios!
  const cellA = [
    { step: 0,  dur: 6, targetMidi: 76, role: 'chord',   vel: 0.88, accent: true }, // E5
    { step: 6,  dur: 4, targetMidi: 79, role: 'chord',   vel: 0.86, legato: true }, // G5
    { step: 10, dur: 6, targetMidi: 81, role: 'chord',   vel: 0.90, legato: true }, // A5
  ];
  const cellB = [
    { step: 0,  dur: 6, targetMidi: 79, role: 'chord',   vel: 0.86, legato: true }, // G5
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord',   vel: 0.82, legato: true }, // E5
    { step: 10, dur: 6, targetMidi: 72, role: 'chord',   vel: 0.80, legato: true }, // C5 sigh
  ];
  const tailLift = [
    { step: 0,  dur: 4, targetMidi: 74, role: 'chord', vel: 0.86 },
    { step: 4,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.88, legato: true },
    { step: 8,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.92, legato: true },
    { step: 12, dur: 4, targetMidi: 83, role: 'chord', vel: 0.94, legato: true },
  ];
  const bridgeBar12 = [
    { step: 0,  dur: 6, targetMidi: 74, role: 'chord', vel: 0.84, accent: true },
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.88, legato: true },
    { step: 10, dur: 6, targetMidi: 79, role: 'chord', vel: 0.92, legato: true },
  ];
  const bridgeBar13 = [
    { step: 0,  dur: 6, targetMidi: 81, role: 'chord', vel: 0.94, accent: true, legato: true },
    { step: 6,  dur: 4, targetMidi: 79, role: 'chord', vel: 0.90, legato: true },
    { step: 10, dur: 6, targetMidi: 83, role: 'chord', vel: 0.96, accent: true, legato: true },
  ];
  const cadenceBar20 = [
    { step: 0,  dur: 6, targetMidi: 80, role: 'chord', vel: 0.94, accent: true, legato: true }, // Ab5
    { step: 6,  dur: 4, targetMidi: 76, role: 'chord', vel: 0.90, legato: true },               // E5
    { step: 10, dur: 6, targetMidi: 72, role: 'chord', vel: 0.88, legato: true },               // C5
  ];
  const cadenceBar21 = [
    { step: 0,  dur: 6, targetMidi: 74, role: 'chord', vel: 0.90, accent: true, legato: true }, // D5
    { step: 6,  dur: 4, targetMidi: 81, role: 'chord', vel: 0.94, legato: true },               // A5
    { step: 10, dur: 6, targetMidi: 83, role: 'chord', vel: 0.98, accent: true, legato: true }, // B5
  ];
  const melodyBars = buildHypnoticMotifBars(cellA, cellB, tailLift, { bridgeBar12, bridgeBar13, cadenceBar20, cadenceBar21 });

  const counterBars = Array.from({ length: TOTAL_BARS }, () => []);
  for (const [b, m] of [[6,72],[7,74],[8,76],[9,74],[10,77],[11,76],[12,79],[13,83],[14,81],[15,79],[16,81],[17,76],[18,84],[19,80],[20,76],[21,74],[22,81]]) {
    counterBars[b] = [{ step: 0, dur: 16, targetMidi: m, role: 'chord', vel: b >= 14 ? 0.92 : 0.78, legato: b > 6 }];
  }

  return {
    id: '3b_5',
    filename: 'candidate_3b_5.wav',
    title: 'Candidate 3B-5 — Haunted Flute & Strings × Liquid Arps (Fmaj9->Abmaj7->FmMaj7 + Clean Amen)',
    seed: 176405,
    chart,
    melody: realizeThemeOnChart(chart, melodyBars, { lo: 64, hi: 86 }),
    counter: realizeThemeOnChart(chart, counterBars, { lo: 60, hi: 86 }),
    motifStyle: 'ethereal_flute',
    breakStyle: 'amen_heaven',
    padStyle: 'angelic_cloud',
    reeseMax: 0.19,
    ineffableArp: { gain: 0.56, timbre: 'glass_celesta', mode: 'poly5_16' },
    useSoaringStrings: true,
    deepSuspension: true,
    cleanFinale: true,
    bridgePianoBoost: true,
    choirFromStart: true,
  };
}

// ---------------------------------------------------------------- Full Breakcore Heaven Renderer

function renderCandidate(spec, outPath) {
  const rng = mulberry(spec.seed);
  const N = Math.round(TOTAL_BARS * BAR_SEC * SR);
  const targetN = Math.round(TARGET_DURATION * SR);
  const barChord = b => spec.chart[clamp(b, 0, spec.chart.length - 1)];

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

  // 1. Time-Reversed Cathedral Reverb Sucks into Major Drops (2.73 s Drop 1, 13.64 s Suspension, 19.09 s Double-Drop!)
  const revCues = [
    { landSec: 2 * BAR_SEC - 0.02,  chordBar: 2,  dur: 1.35, gain: 0.56 },
    { landSec: 10 * BAR_SEC - 0.02, chordBar: 10, dur: 1.15, gain: 0.42 },
    { landSec: 14 * BAR_SEC - 0.01, chordBar: 14, dur: 1.85, gain: 0.84 }, // Sucks smoothly right onto Bar 14.0 downbeat!
  ];
  for (const rc of revCues) {
    const [rL, rR] = renderReverseHarmonicSuck(barChord(rc.chordBar), rc.dur, rc.gain, rng);
    mixAddStereo(fxL, fxR, Math.round((rc.landSec - rc.dur) * SR), rL, rR, 1.0);
  }

  // 2. Deep Sub-Impact Booms on 2.73 s (Drop 1), 19.09 s (Bar 14 Double-Drop!), and 30.00 s (Sanctus Void!)
  for (const [b, vel, dur] of [[2, 0.72, 1.2], [14, 1.00, 1.9], [22, 0.90, 2.6]]) {
    const [bL, bR] = renderImpactBoom(barChord(b).bassMidi, dur, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(b * BAR_SEC * SR), bL, bR, 1.0);
  }

  // 3. Render Hypnotic Moving Motif (routed into tempo-synced dotted-16th stereo delay for floating movement!)
  for (const note of spec.melody) {
    const startSec = (note.bar * 16 + note.step) * STEP_SEC;
    const startIdx = Math.round(startSec * SR);
    const durSec = Math.max(0.12, note.dur * STEP_SEC);
    const isSusp = note.bar === 10 || note.bar === 11;
    const isClimax = note.bar >= 14 && note.bar <= 21;
    const isOutro = note.bar >= 22;

    if (spec.motifStyle === 'piano_and_pluck') {
      const [pL, pR] = renderFeltPianoNote(note.m, durSec, note.vel, {
        brightness: isClimax ? 1.04 : (isSusp ? 0.90 : 0.96),
        sustainSec: isOutro ? 3.5 : (isSusp ? 1.9 : 1.1),
        grit: isClimax ? 0.20 : 0.08,
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, pL, pR, isOutro ? 0.80 : 0.70);
      // Shimmering crystalline pluck layered on accents & climax for pure Breakcore Heaven sparkle!
      if (note.accent || isClimax || isSusp || isOutro) {
        const [dL, dR] = renderDreamPluck(note.m, note.vel * (isClimax ? 0.72 : 0.58), {
          pan: Math.sin(note.step * 0.9) * 0.42,
          brightness: isClimax ? 1.02 : 0.98,
          decaySec: isOutro ? 2.2 : 0.88,
          rng,
        });
        mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.44);
      }
    } else if (spec.motifStyle === 'dark_piano_and_strings') {
      const [pL, pR] = renderFeltPianoNote(note.m, durSec, note.vel, {
        brightness: isClimax ? 1.04 : 0.92,
        sustainSec: isOutro ? 3.4 : 1.0,
        grit: isClimax ? 0.28 : 0.16,
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.76);
      if (isClimax || isSusp || isOutro) {
        const [dL, dR] = renderDreamPluck(note.m, note.vel * 0.52, {
          pan: (note.step % 2 === 0 ? -0.35 : 0.35),
          brightness: 0.98,
          decaySec: isOutro ? 2.2 : 0.75,
          rng,
        });
        mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.34);
      }
    } else if (spec.motifStyle === 'crystalline_pluck') {
      const [dL, dR] = renderDreamPluck(note.m, note.vel, {
        pan: Math.sin(note.step * 0.85 + note.bar) * 0.48,
        brightness: isClimax ? 1.02 : (isSusp ? 0.94 : 1.00),
        decaySec: isOutro ? 2.4 : (isSusp ? 1.35 : 0.78),
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, dL, dR, 0.62);
      if (note.accent || isClimax || isOutro) {
        const [pL, pR] = renderFeltPianoNote(note.m - (isClimax ? 12 : 0), durSec, note.vel * 0.68, {
          brightness: 0.98, sustainSec: isOutro ? 3.4 : 1.2, rng,
        });
        mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.48);
      }
    } else if (spec.motifStyle === 'rhodes_dream') {
      const [rL, rR] = renderRhodesDreamNote(note.m, durSec, note.vel, {
        brightness: isClimax ? 1.12 : (isSusp ? 0.90 : 1.00),
        sustainSec: isOutro ? 3.4 : (isSusp ? 1.85 : 1.15),
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, rL, rR, 0.92);
    } else if (spec.motifStyle === 'supersaw_pluck') {
      const [sL, sR] = renderSupersawPluckNote(note.m, durSec, note.vel, {
        brightness: isClimax ? 1.15 : (isSusp ? 0.84 : 1.02),
        sustainSec: isOutro ? 2.4 : (isSusp ? 1.10 : 0.48),
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, sL, sR, 0.86);
    } else if (spec.motifStyle === 'ethereal_flute') {
      const [fL, fR] = renderEtherealFluteNote(note.m, durSec, note.vel, {
        glideFrom: note.glideFrom,
        brightness: isClimax ? 1.08 : (isSusp ? 0.92 : 1.00),
        releaseSec: isOutro ? 2.4 : (isSusp ? 0.65 : 0.34),
        rng,
      });
      mixAddStereo(motifL, motifR, startIdx, fL, fR, 0.90);
    } else if (spec.motifStyle === 'piano_and_rhodes') {
      const [pL, pR] = renderFeltPianoNote(note.m, durSec, note.vel, {
        brightness: isClimax ? 1.06 : 0.96, sustainSec: isOutro ? 3.5 : 1.4, grit: isClimax ? 0.16 : 0.06, rng,
      });
      const [rL, rR] = renderRhodesDreamNote(note.m, durSec, note.vel * 0.78, {
        brightness: isClimax ? 1.08 : 0.94, sustainSec: isOutro ? 3.4 : 1.3, rng,
      });
      mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.62);
      mixAddStereo(motifL, motifR, startIdx, rL, rR, 0.56);
    } else if (spec.motifStyle === 'supersaw_and_piano') {
      const [sL, sR] = renderSupersawPluckNote(note.m, durSec, note.vel, {
        brightness: isClimax ? 1.12 : (isSusp ? 0.84 : 1.00), sustainSec: isOutro ? 2.4 : 0.52, rng,
      });
      const [pL, pR] = renderFeltPianoNote(note.m - (isClimax ? 12 : 0), durSec, note.vel * 0.70, {
        brightness: 0.98, sustainSec: isOutro ? 3.4 : 1.2, rng,
      });
      mixAddStereo(motifL, motifR, startIdx, sL, sR, 0.68);
      mixAddStereo(motifL, motifR, startIdx, pL, pR, 0.46);
    }
  }

  // 3B. Optional INEFFABLE ARPEGGIO ENGINE (Polyrhythmic 5-against-16 phase-shifting celestial glass/celesta clouds!)
  //     Strictly pulls chord tones from `chordTonesInRange` so every single cascading note is 100% consonant!
  if (spec.ineffableArp) {
    const arpL = new Float32Array(N), arpR = new Float32Array(N);
    const { gain: arpGain = 0.55, mode: arpMode = 'poly5_16' } = spec.ineffableArp;
    let globalStep = 0;
    for (let b = 1; b <= 22; b++) {
      const ch = barChord(b);
      const tones = chordTonesInRange(ch, 60, 84, true); // luminous extended chord tones (9ths/#11s included, zero avoids!)
      if (tones.length < 3) continue;

      if (b === 22) {
        // Ascending shimmering celestial waterfall fading cleanly into the 30.00 s Sanctus halo!
        for (let i = 0; i < Math.min(6, tones.length); i++) {
          const startIdx = Math.round((b * BAR_SEC + i * 0.062) * SR);
          const [dL, dR] = renderDreamPluck(tones[i], 0.66 - i * 0.05, {
            pan: (i / 5 - 0.5) * 0.82, brightness: 1.08, decaySec: 2.2, rng,
          });
          mixAddStereo(arpL, arpR, startIdx, dL, dR, arpGain * 0.85);
        }
        continue;
      }

      const isSusp = b === 10 || b === 11;
      const isBuild = b === 12 || b === 13;
      const isClimax = b >= 14 && b <= 21;
      // 5-note rotating phase cycle (against 16 steps -> shifts gracefully across beats like northern lights!)
      const cycle5 = [0, 2, 4, 3, 1];
      const upDown8 = [0, 1, 2, 4, 3, 5, 4, 2];

      for (let st = 0; st < 16; st++) {
        if (b === 1 && st < 4) continue;
        // Leave delicate breathing space on suspension odd-16ths so clouds float weightlessly!
        if (isSusp && st % 2 === 1 && st % 4 !== 3) { globalStep++; continue; }

        const seq = arpMode === 'poly5_16' ? cycle5 : upDown8;
        const idxInTones = (seq[globalStep % seq.length] + Math.floor(globalStep / seq.length)) % tones.length;
        const m = tones[idxInTones];
        pitchedEvents.push({ bar: b, step: st, m, layer: 'ineffable_arp' });

        // Undulating wave dynamics (breathing luminous swells rather than flat robotic 16ths!)
        const wave = 0.62 + 0.38 * Math.sin(globalStep * 0.42);
        const barScale = b === 1 ? (0.32 + 0.60 * (st / 15)) : isSusp ? 0.86 : isClimax ? 0.96 : (isBuild ? 0.90 : 0.78);
        const vel = clamp(barScale * wave, 0.28, 0.96);
        const pan = Math.sin(globalStep * 0.68) * 0.68; // wide hypnotic stereo drift!
        const startIdx = Math.round((b * 16 + st) * STEP_SEC * SR);

        const [dL, dR] = renderDreamPluck(m, vel, {
          pan,
          brightness: isClimax ? 1.08 : (isSusp ? 1.02 : 0.98),
          decaySec: isSusp ? 1.45 : 0.78,
          rng,
        });
        mixAddStereo(arpL, arpR, startIdx, dL, dR, arpGain * 0.56);

        // Interlocking octave-higher celestial bell-whisper on every 5th accent during Suspension & Climax!
        if ((isSusp || isClimax || isBuild) && (globalStep % 5 === 0)) {
          const hiM = m + 12 <= 88 ? m + 12 : m;
          const [hL, hR] = renderDreamPluck(hiM, vel * 0.52, {
            pan: -pan * 0.85, brightness: 1.06, decaySec: 1.25, rng,
          });
          mixAddStereo(arpL, arpR, startIdx, hL, hR, arpGain * 0.36);
        }
        globalStep++;
      }
    }
    const [arpWetL, arpWetR] = applyPingPongDelay(arpL, arpR, Math.round(3 * STEP_SEC * SR), 0.48, 0.52);
    mixAddStereo(musicL, musicR, 0, arpWetL, arpWetR, 1.0);
    mixAddStereo(revSendL, revSendR, 0, arpWetL, arpWetR, 0.62);
  }

  // Tempo-locked dotted-16th ping-pong delay on the Hypnotic Motif stem (creates cascading Breakcore Heaven motion!)
  const [motifWetL, motifWetR] = applyPingPongDelay(motifL, motifR, Math.round(3 * STEP_SEC * SR), 0.44, 0.46);
  mixAddStereo(musicL, musicR, 0, motifWetL, motifWetR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, motifWetL, motifWetR, 0.50);

  // 4. Render Soaring Angelic Choir & Bowed Strings Counter-Arc
  for (const note of spec.counter) {
    const startSec = (note.bar * 16 + note.step) * STEP_SEC;
    const startIdx = Math.round(startSec * SR);
    const durSec = Math.max(0.25, note.dur * STEP_SEC);
    const isClimax = note.bar >= 14 && note.bar <= 21;
    const isOutro = note.bar >= 22;

    if (spec.motifStyle === 'dark_piano_and_strings' || spec.useSoaringStrings) {
      const [sL, sR] = renderBowedStringNote(note.m, durSec, note.vel, {
        glideFrom: note.glideFrom, pan: 0.14, brightness: isClimax ? 1.12 : 0.96,
        pressure: isClimax ? (spec.useSoaringStrings ? 0.78 : 0.92) : (note.bar >= 10 ? 0.58 : 0.38),
        attackSec: note.glideFrom !== null ? 0.055 : 0.11,
        releaseSec: isOutro ? 2.4 : 0.44, rng,
      });
      mixAddStereo(musicL, musicR, startIdx, sL, sR, spec.useSoaringStrings ? 0.62 : 0.72);
      mixAddStereo(revSendL, revSendR, startIdx, sL, sR, 0.56);

      // Warm octave-below viola body for Candidate 3C cinematic orchestral bloom in Bridge & Climax!
      if (spec.useSoaringStrings && note.bar >= 10) {
        const [vL, vR] = renderBowedStringNote(note.m - 12, durSec, note.vel * 0.68, {
          glideFrom: note.glideFrom !== null ? note.glideFrom - 12 : null,
          pan: -0.18, brightness: 0.90, pressure: isClimax ? 0.70 : 0.48,
          attackSec: 0.09, releaseSec: isOutro ? 2.4 : 0.45, rng,
        });
        mixAddStereo(musicL, musicR, startIdx, vL, vR, 0.46);
        mixAddStereo(revSendL, revSendR, startIdx, vL, vR, 0.38);
      }
    }

    // Angelic breathy choir glides effortlessly over Suspension & Climax on ALL candidates!
    if (note.bar >= 10 || spec.motifStyle === 'crystalline_pluck' || spec.choirFromStart) {
      const [cL, cR] = renderAngelicChoirVoice(note.m, durSec, note.vel * (isClimax ? 0.92 : 0.76), {
        vowelMorph: isClimax ? 1.0 : 0.70,
        pan: -0.12,
        attackSec: note.bar === 10 ? 0.24 : 0.12,
        releaseSec: isOutro ? 2.4 : 0.58,
        rng,
      });
      mixAddStereo(musicL, musicR, startIdx, cL, cR, 0.58);
      mixAddStereo(revSendL, revSendR, startIdx, cL, cR, 0.74);
    }
  }

  // 5. Render Lush 2-Bar Chord Anchors (Choir Swells + Piano Chord Blooms on chord-change bars!)
  for (let b = 2; b <= 22; b++) {
    const ch = barChord(b);
    const voicing = ch.voicing;
    for (const m of voicing) pitchedEvents.push({ bar: b, step: 0, m, layer: 'chord_voicing' });

    if (b === 22) {
      // Bar 22 (30.000 s EXACT): Angelic Sanctus tonic chord roll fading cleanly by ~33.8 s!
      const roll = [ch.bassMidi + 12, ...voicing, 81];
      roll.forEach((m, idx) => {
        const startIdx = Math.round((b * BAR_SEC + idx * 0.035) * SR);
        const [pL, pR] = renderFeltPianoNote(m, 1.5, 0.72 - idx * 0.04, {
          brightness: 0.85, sustainSec: 3.4, rng,
        });
        mixAddStereo(musicL, musicR, startIdx, pL, pR, 0.44);
        mixAddStereo(revSendL, revSendR, startIdx, pL, pR, 0.65);
      });
      for (const cm of [voicing[1], voicing[3]]) {
        const [cL, cR] = renderAngelicChoirVoice(cm, 1.5, 0.60, { vowelMorph: 0.45, attackSec: 0.12, releaseSec: 2.4, rng });
        mixAddStereo(musicL, musicR, Math.round(b * BAR_SEC * SR), cL, cR, 0.44);
        mixAddStereo(revSendL, revSendR, Math.round(b * BAR_SEC * SR), cL, cR, 0.64);
      }
      continue;
    }

    // Strike warm sustained chord ONLY when chord changes (every 2 bars!) so it breathes spaciously!
    const chordChanged = (b === 2) || (spec.chart[b].symbol !== spec.chart[b - 1].symbol);
    if (chordChanged) {
      const spanBars = (b + 1 < 22 && spec.chart[b + 1].symbol === ch.symbol) ? 2 : 1;
      const isSusp = b === 10 || b === 11;
      const isClimax = b >= 14;
      const dur = spanBars * BAR_SEC * 0.98;

      voicing.forEach((m, vi) => {
        const startIdx = Math.round((b * BAR_SEC + vi * 0.018) * SR);
        const isBridgeBoost = spec.bridgePianoBoost && (b === 12 || b === 13);
        const [pL, pR] = renderFeltPianoNote(m, Math.min(1.6, dur), isBridgeBoost ? 0.76 : (isClimax ? 0.68 : 0.56), {
          brightness: isBridgeBoost ? 1.04 : (isClimax ? 1.02 : 0.86), sustainSec: 1.85, rng,
        });
        mixAddStereo(musicL, musicR, startIdx, pL, pR, isBridgeBoost ? 0.42 : 0.28);
        mixAddStereo(revSendL, revSendR, startIdx, pL, pR, isSusp ? 0.58 : (isBridgeBoost ? 0.44 : 0.30));

        // Angelic choir chord wash during Suspension (10-13) & Eclipse Climax (14-21) — zero abrupt cutoff!
        if (b >= 10) {
          const [cL, cR] = renderAngelicChoirVoice(m, dur, 0.68, {
            vowelMorph: isClimax ? 1.0 : 0.78,
            pan: (vi / 3 - 0.5) * 0.90,
            attackSec: isSusp ? 0.32 : 0.18,
            releaseSec: 0.48,
            rng,
          });
          mixAddStereo(musicL, musicR, Math.round(b * BAR_SEC * SR), cL, cR, isSusp ? 0.32 : 0.36);
          mixAddStereo(revSendL, revSendR, Math.round(b * BAR_SEC * SR), cL, cR, 0.36);
        }
      });
    }
  }

  // 6. Lush Wide Breakcore Heaven Cloud Pad (glides continuously across Bars 10-14 with ZERO hard mute cliff!)
  const padState = (barF) => {
    if (barF < 0.7) return { gain: 0, cutoff: 350, grit: 0, air: 0 };
    if (barF < 2.0) {
      const u = clamp((barF - 0.7) / 1.3, 0, 1);
      return { gain: 0.24 * u, cutoff: 500 + 1800 * u * u, grit: 0.1, air: 0.5 * u };
    }
    if (barF < 10.0) {
      const u = clamp((barF - 2.0) / 8.0, 0, 1);
      return { gain: 0.22 + 0.08 * u, cutoff: 1400 + 1000 * u, grit: 0.18 + 0.20 * u, air: 0.65 + 0.25 * u };
    }
    if (barF < 12.0) {
      // Bars 10-11: Floating wide heavenly suspension!
      return { gain: 0.30, cutoff: 1650, grit: 0.12, air: 1.0 };
    }
    if (barF < 14.0) {
      // Bars 12-13: Seamless luminous swell all the way up to Bar 14.0!
      const u = clamp((barF - 12.0) / 2.0, 0, 1);
      return { gain: 0.30 + 0.10 * u, cutoff: 1650 + 2150 * u * u, grit: 0.16 + 0.38 * u, air: 1.0 };
    }
    if (barF < 22.0) {
      const cutOut = barF > 21.92 ? clamp((22.0 - barF) / 0.08, 0, 1) : 1.0;
      return { gain: 0.38 * cutOut, cutoff: 3400, grit: spec.padStyle === 'dark_cathedral' ? 0.65 : 0.45, air: 1.0 };
    }
    return { gain: 0.28 * Math.exp(-(barF - 22.0) / 1.35), cutoff: 1400, grit: 0.05, air: 0.85 };
  };
  const [padL, padR] = renderHeavenPadTrack(N, barChord, padState, {
    addOctaveAir: spec.padStyle === 'angelic_cloud',
    rng,
  });
  mixAddStereo(musicL, musicR, 0, padL, padR, 1.0);
  mixAddStereo(revSendL, revSendR, 0, padL, padR, 0.42);

  // 7. AUTHENTIC 176 BPM BREAKCORE HEAVEN PERCUSSION ENGINE!
  //    Sliced Amen/Think breaks, double-kicks, pitched rolling ghost snares, shimmering jungle ride,
  //    32nd & 64th pitch-ramping drill-n-bass snare rushes, and stereo micro-chopped glitch stutters!
  for (let b = 1; b <= 21; b++) {
    const ch = barChord(b);
    const drumTuning = tunedDrumMidis(ch);
    const isIntro = b === 1;
    const isAct1 = b >= 2 && b <= 9;
    const isSusp = b === 10 || b === 11;
    const isBuild = b === 12 || b === 13;
    const isClimax = b >= 14 && b <= 21;

    // Surgically tight MPC/tracker breakcore timing: 0 ms random jitter; 0 ms on kicks/snares/rides;
    // subtle deterministic 1.8 ms pocket only on odd-16th ghost shuffles!
    const exactTime = (st) => (b * 16 + st) * STEP_SEC;
    const ghostTime = (st) => (b * 16 + st) * STEP_SEC + ((st % 2 === 1) ? 0.0018 : 0);

    // Helper to emit a razor-tight Breakcore Drill-n-Bass Snare Flurry (32nd or 64th notes, pitch-ramping!)
    const emitDrillFlurry = (startSt, count, spacingSt, pitchStart, pitchStep, velStart, velEnd) => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 1;
        const stF = startSt + k * spacingSt;
        const vel = lerp(velStart, velEnd, u);
        const pm = pitchStart + k * pitchStep;
        const [sL, sR] = synthAmenSnare(vel, { ghost: vel < 0.55, tight: spacingSt <= 0.5, pitchSemis: pm, rng });
        const pan = (k % 2 === 0 ? -1 : 1) * (0.14 + 0.18 * u);
        mixAdd(drumDryL, drumDryR, Math.round((b * 16 + stF) * STEP_SEC * SR), sL, sR, 0.88, pan);
      }
    };

    // Helper to emit crisp stereo-darting micro-chopped glitch sparks
    const emitGlitchChops = (startSt, count, spacingSt, basePitch = 0, vel = 0.72) => {
      for (let k = 0; k < count; k++) {
        const g = synthGlitchChop(vel * (0.72 + 0.28 * (k / Math.max(1, count - 1))), {
          pitchSemis: basePitch + (k % 3) * 2, rng,
        });
        mixAdd(drumDryL, drumDryR, Math.round((b * 16 + startSt + k * spacingSt) * STEP_SEC * SR), g, null, 0.72, (k % 2 === 0 ? -0.42 : 0.42));
      }
    };

    if (isIntro) {
      // Bar 1: Underwater bubbling Amen/Think break rising straight into Bar 2 Drop!
      for (let st = 0; st < 15; st++) {
        const th = synthThinkShuffle(0.35 + 0.55 * (st / 14), { accent: st % 4 === 2, rng });
        mixAdd(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), th, null, 0.80, (st % 2 === 0 ? -0.18 : 0.18));
      }
      emitDrillFlurry(10, 6, 0.75, -1, 0.8, 0.45, 0.92);
      continue;
    }

    if (isSusp) {
      // BARS 10-11 (2.73 s): HEAVENLY FLOATING SUSPENSION (extra spacious when deepSuspension is set!)
      const suspScale = spec.deepSuspension ? 0.62 : 1.0;
      if (b === 10) {
        const tK = exactTime(0);
        kickTimes.push(tK);
        const k = synthAmenKick(0.82 * (spec.deepSuspension ? 0.82 : 1.0), { pitchSemis: -1, punch: 0.78 });
        mixAdd(drumDryL, drumDryR, Math.round(tK * SR), k, null, 0.82, 0);
      }
      for (let st = 0; st < 16; st += 2) {
        const ramp = b === 11 ? (0.85 + 0.30 * (st / 16)) : 0.85;
        const th = synthThinkShuffle((st % 4 === 2 ? 0.52 : 0.28) * ramp * suspScale, { accent: st % 4 === 2, rng });
        mixAdd(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), th, null, 0.54, st % 4 === 2 ? 0.20 : -0.20);
        if (st % 4 === 2) {
          const rd = synthJungleRide(0.46 * ramp * suspScale, { accent: true, rng });
          mixAdd(rideDryL, rideDryR, Math.round(exactTime(st) * SR), rd, null, 0.56, -0.24);
        }
      }
      for (const [st, v, p] of [[4, 0.46, 2], [11, 0.36, 3], [14, 0.44, 1]]) {
        const [sL, sR] = synthAmenSnare(v * suspScale, { ghost: true, tight: true, pitchSemis: p, rng });
        const idx = Math.round(exactTime(st) * SR);
        mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.58);
        mixAddStereo(revSendL, revSendR, idx, sL, sR, spec.deepSuspension ? 0.56 : 0.42);
      }
      continue;
    }

    if (isBuild) {
      // BARS 12-13 (2.73 s): ELEGANT, FLUID, IN-GROOVE BREAKCORE SWELL (NO abrupt volume slam, NO robotic march!)
      if (b === 12) {
        // Progressive ramp-in across Bar 12 (vel rises smoothly 0.55 -> 0.94, plus LP sweep applied below!)
        const ramp = st => 0.56 + 0.40 * (st / 16);
        for (const [st, v, p] of [[0, 0.82, 0], [2, 0.68, 0], [10, 0.88, 0]]) {
          const tK = exactTime(st); kickTimes.push(tK);
          mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthAmenKick(v * ramp(st), { pitchSemis: p }), null, 0.88, 0);
        }
        for (const [st, v, p] of [[4, 0.84, 0], [12, 0.92, 0.5]]) {
          const tS = exactTime(st); mainSnareTimes.push(tS);
          const [sL, sR] = synthAmenSnare(v * ramp(st), { pitchSemis: p, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(tS * SR), sL, sR, 0.86);
        }
        for (const [st, v, p] of [[7, 0.38, 1.5], [9, 0.34, 1], [15, 0.46, 2]]) {
          const [sL, sR] = synthAmenSnare(v * ramp(st), { ghost: true, tight: true, pitchSemis: p, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), sL, sR, 0.74);
        }
        for (let st = 0; st < 16; st++) {
          const isOff8 = (st % 4 === 2), isOn8 = (st % 4 === 0);
          const th = synthThinkShuffle((isOff8 ? 0.72 : 0.40) * ramp(st), { accent: isOff8, rng });
          mixAdd(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), th, null, 0.66, isOff8 ? 0.16 : -0.14);
          if (isOff8 || isOn8) {
            const rd = synthJungleRide((isOff8 ? 0.68 : 0.38) * ramp(st), { accent: isOff8, rng });
            mixAdd(rideDryL, rideDryR, Math.round(exactTime(st) * SR), rd, null, 0.58, -0.22);
          }
        }
      } else {
        // Bar 13: Fluid syncopated Amen bar accelerating smoothly into a crisp 32nd-note breakcore snare rush (steps 10..14.25),
        // leaving ONLY a natural 1-eighth-note drum inhale (14.5..16) while the melody's final pickup note gleams into Bar 14!
        for (const [st, v, p] of [[0, 0.96, 0], [2, 0.78, 0], [6, 0.80, 0.5], [10, 0.94, 1]]) {
          const tK = exactTime(st); kickTimes.push(tK);
          mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthAmenKick(v, { pitchSemis: p }), null, 0.92, 0);
        }
        const tS4 = exactTime(4); mainSnareTimes.push(tS4);
        const [s4L, s4R] = synthAmenSnare(0.96, { pitchSemis: 0.5, rng });
        mixAddStereo(drumDryL, drumDryR, Math.round(tS4 * SR), s4L, s4R, 0.90);
        for (const [st, v, p] of [[7, 0.44, 1.5], [8.5, 0.50, 2]]) {
          const [sL, sR] = synthAmenSnare(v, { ghost: true, tight: true, pitchSemis: p, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(exactTime(st) * SR), sL, sR, 0.80);
        }
        // Smooth accelerating breakcore snare rush across steps 10..14.25 (pitch rises gracefully +1 -> +5.5!)
        emitDrillFlurry(10, 4, 0.5, 1.0, 0.7, 0.72, 0.90);      // steps 10.0, 10.5, 11.0, 11.5
        emitDrillFlurry(12, 6, 0.375, 3.0, 0.55, 0.86, 1.04);   // steps 12.0 .. 13.875 -> crisp clean breath 14.25..16!
        emitGlitchChops(10, 8, 0.5, 2, 0.74);
        for (let st = 0; st < 14; st++) {
          const isOff8 = (st % 4 === 2), isOn8 = (st % 4 === 0);
          const th = synthThinkShuffle(isOff8 ? 0.82 : 0.46, { accent: isOff8, rng });
          mixAdd(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), th, null, 0.68, isOff8 ? 0.16 : -0.14);
          if (isOff8 || isOn8) {
            const rd = synthJungleRide(isOff8 ? 0.74 : 0.42, { accent: isOff8, rng });
            mixAdd(rideDryL, rideDryR, Math.round(exactTime(st) * SR), rd, null, 0.60, -0.22);
          }
        }
      }
      continue;
    }

    // ACTIVE BREAKCORE HEAVEN BARS: Act I (Bars 2-9) & Double-Drop Eclipse Climax (Bars 14-21)!
    // 4-bar rotating chopped Amen / Think vocabulary so the drums DANCE wildly without ever repeating mechanically!
    const chopVar = (b + (isClimax ? 2 : 0)) % 4;
    const isPhraseEnd = (b === 5 || b === 9 || b === 15 || b === 17 || b === 19 || b === 21);

    let kPat = [];
    let sPat = [];
    let gPat = [];

    if (spec.breakStyle === 'amen_heaven' || spec.breakStyle === 'amen_4_3_drill') {
      // Authentic classic sliced Amen Break variations (notice double-kick [0, 2], syncopated snares [4, 11, 14]!)
      kPat = chopVar === 0 ? [[0, 1.0, 0], [2, 0.82, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.0, 0], [2, 0.78, 0], [9, 0.74, -1], [11, 0.94, 0]]
           : chopVar === 2 ? [[0, 0.98, 0], [3, 0.80, 0], [10, 0.96, 0], [14, 0.80, 1]]
           :                 [[0, 1.0, 0], [2, 0.84, 0], [7, 0.72, 0], [10, 0.96, 0]];

      sPat = chopVar === 0 ? [[4, 1.0, 0], [12, 0.98, 0]]
           : chopVar === 1 ? [[4, 1.0, 0], [10, 0.90, 1.5], [14, 0.96, -1]]
           : chopVar === 2 ? [[4, 0.98, 0], [11, 0.94, 2.5], [14, 0.86, 0]]
           :                 [[4, 1.0, 0], [12, 0.94, 0], [15, 0.88, 3.0]];

      gPat = chopVar === 0 ? [[1, 0.28, 0], [6, 0.34, 1], [7, 0.42, 1.5], [9, 0.36, 0], [15, 0.40, 2]]
           : chopVar === 1 ? [[6, 0.34, 0], [7, 0.44, 1.5], [8, 0.32, 0], [13, 0.38, 2.5], [15, 0.42, 1]]
           : chopVar === 2 ? [[1, 0.26, 0], [6, 0.36, 1], [7.5, 0.34, 2.5], [8, 0.38, 0], [9, 0.34, 1]]
           :                 [[3, 0.32, 1], [6, 0.34, 0], [9, 0.42, 2], [13.5, 0.36, 3], [14, 0.40, 1.5]];
    } else {
      // Candidate 3: Crisp, nimble, euphoric Think-Break + sliced Amen hybrid!
      kPat = chopVar === 0 ? [[0, 1.0, 0], [2, 0.72, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.0, 0], [7, 0.74, 0], [10, 0.94, 0], [14, 0.78, 1]]
           : chopVar === 2 ? [[0, 0.98, 0], [2, 0.76, 0], [9, 0.72, -1], [11, 0.94, 0]]
           :                 [[0, 1.0, 0], [6, 0.76, 0], [10, 0.96, 0]];

      sPat = chopVar === 0 ? [[4, 0.98, 1], [12, 0.96, 1]]
           : chopVar === 1 ? [[4, 0.98, 1], [11, 0.90, 2.5], [14, 0.94, 0.5]]
           : chopVar === 2 ? [[4, 1.0, 1], [10, 0.88, 2], [14, 0.94, 0]]
           :                 [[4, 0.98, 1], [12, 0.94, 1], [15, 0.86, 3.5]];

      gPat = [[5.5, 0.30, 2], [7, 0.40, 2], [9, 0.34, 1], [13.5, 0.36, 2.5], [15, 0.42, 3]];
    }

    // Final bar 21 & Clean Monophonic Breakcore Slicing (`cleanFinale: true`)!
    // When a drill flurry occupies the tail of a bar (e.g. Bar 19 steps 12..16 or Bar 21 steps 10..16),
    // MUTE underlying kicks/snares/ghosts/rides in that exact slice window so ZERO hits collide or get sloppy!
    let sliceMuteFrom = 16;
    if (spec.cleanFinale) {
      if (b === 17) sliceMuteFrom = 12.5;
      if (b === 19) sliceMuteFrom = 12.0;
      if (b === 21) sliceMuteFrom = 10.0;
    }

    if (b === 21) {
      kPat = [[0, 1.04, 0], [2, 0.86, 0], [6, 0.84, 0]];
      sPat = [[4, 1.02, 0], [8, 0.94, 1]];
      gPat = [[7, 0.36, 1.5]];
    }

    // Render Kicks (0 ms grid-locked, respecting monophonic sliceMuteFrom!)
    for (const [st, v, p] of kPat) {
      if (st >= sliceMuteFrom) continue;
      const tK = exactTime(st);
      kickTimes.push(tK);
      const k = synthAmenKick(v * (isClimax ? 1.06 : 0.96), { pitchSemis: p, punch: isClimax ? 1.20 : 1.08 });
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), k, null, 0.96, 0);
    }

    // Render Main Sliced Snares (0 ms grid-locked, respecting monophonic sliceMuteFrom!)
    for (const [st, v, p] of sPat) {
      if (st >= sliceMuteFrom) continue;
      const tS = exactTime(st);
      mainSnareTimes.push(tS);
      const [sL, sR] = synthAmenSnare(v * (isClimax ? 1.04 : 0.96), { ghost: false, pitchSemis: p, rng });
      const idx = Math.round(tS * SR);
      mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.94);
      mixAddStereo(revSendL, revSendR, idx, sL, sR, 0.13);
    }

    // Render Rolling Ghost Snares (respecting monophonic sliceMuteFrom!)
    for (const [st, v, p] of gPat) {
      if (st >= sliceMuteFrom) continue;
      const [sL, sR] = synthAmenSnare(v * (isClimax ? 1.10 : 0.95), { ghost: true, tight: true, pitchSemis: p, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), sL, sR, 0.78);
    }

    // Tightened Think-Break Shuffle + Snare-Choked Jungle Ride Cymbal (cleanly muted during finale drills!)
    for (let st = 0; st < 16; st++) {
      if (st >= sliceMuteFrom) continue;
      const isOff8 = (st % 4 === 2);
      const isOn8 = (st % 4 === 0);
      const thVel = isOff8 ? (isClimax ? 0.90 : 0.76) : (st % 2 === 1 ? 0.46 : 0.34);
      const th = synthThinkShuffle(thVel, { accent: isOff8, rng });
      mixAdd(drumDryL, drumDryR, Math.round(ghostTime(st) * SR), th, null, 0.66, isOff8 ? 0.16 : -0.14);

      if ((b >= 4 || isClimax) && (isOff8 || isOn8)) {
        const rdVel = (isOff8 ? 0.80 : 0.42) * (isClimax ? 1.10 : 0.84);
        const rd = synthJungleRide(rdVel, { accent: isOff8, rng });
        mixAdd(rideDryL, rideDryR, Math.round(exactTime(st) * SR), rd, null, 0.66, -0.22);
      }
    }

    // BREAKCORE DRILL-N-BASS SNARE FLURRIES & MICRO-CHOPPED GLITCH BURSTS!
    if (b === 21) {
      if (spec.cleanFinale) {
        // RAZOR-CLEAN MONOPHONIC FINALE DRILL (zero overlapping layers — crisp 32nd -> 64th climb straight to 30.00 s!)
        emitDrillFlurry(10.0, 4, 0.5, 0.0, 0.8, 0.80, 0.94);   // steps 10.0, 10.5, 11.0, 11.5
        emitDrillFlurry(12.0, 6, 0.375, 2.5, 0.6, 0.88, 1.04); // steps 12.0 .. 13.875
        emitDrillFlurry(14.25, 6, 0.25, 4.5, 0.5, 0.94, 1.10); // crisp blistering finish 14.25 .. 15.5!
      } else {
        emitDrillFlurry(10, 6, 0.5, 0, 0.7, 0.82, 0.98);
        emitDrillFlurry(13, 11, 0.25, 3, 0.55, 0.92, 1.12);
        emitGlitchChops(12, 8, 0.5, 3, 0.86);
      }
    } else if (isPhraseEnd) {
      if (isClimax) {
        if (spec.cleanFinale) {
          // Clean monophonic turnarounds: Bar 15 light stutter, Bar 17 crisp upward chop, Bar 19 surgical downward pitch-drop!
          if (b === 15) emitDrillFlurry(13.5, 5, 0.5, 0.5, 0.8, 0.66, 0.92);
          else if (b === 17) emitDrillFlurry(12.5, 7, 0.5, 0.0, 0.75, 0.72, 0.98);
          else if (b === 19) emitDrillFlurry(12.0, 7, 0.5, 4.5, -0.95, 0.78, 1.00);
        } else {
          const downPitch = (b === 17);
          emitDrillFlurry(12.5, 7, 0.5, downPitch ? 5 : 0, downPitch ? -0.9 : 0.85, 0.72, 1.02);
          emitGlitchChops(11.5, 6, 0.5, downPitch ? 4 : 1, 0.78);
          if (b === 19) emitDrillFlurry(6.0, 5, 0.5, 4.0, -1.2, 0.72, 0.94);
        }
      } else {
        emitDrillFlurry(13.5, 5, 0.5, 0.5, 0.8, 0.58, 0.90);
        if (spec.breakStyle === 'think_glitch_heaven' || spec.extraGlitchChops) emitGlitchChops(12, 6, 0.5, 2, 0.72);
      }
    } else if (isClimax && b % 2 === 0 && b > 14 && !spec.cleanFinale) {
      // Mid-bar stutter kept only on legacy presets; cleanFinale lets Bar 18 Abmaj7 & Bar 20 breathe cleanly!
      emitDrillFlurry(7.0, 4, 0.5, 1.0, 0.9, 0.64, 0.88);
      emitGlitchChops(14, 4, 0.5, 2, 0.74);
    }

    // Candidate 2 Signature: Harmonically-Tuned 4:3 Wooden Hand-Drums locked to active chord!
    if (spec.breakStyle === 'amen_4_3_drill') {
      const polySteps = [0, 3, 6, 9, 12, 15];
      const pitches = [drumTuning.lo, drumTuning.mid, drumTuning.hi, drumTuning.mid, drumTuning.lo, drumTuning.hi];
      const pans = [-0.42, 0.34, -0.22, 0.42, -0.34, 0.22];
      const vol = isClimax ? 0.68 : 0.56;
      polySteps.forEach((st, idx) => {
        const m = pitches[idx];
        pitchedEvents.push({ bar: b, step: st, m, layer: 'tuned_drum' });
        const td = synthTunedWoodDrum(m, (st === 0 || st === 12) ? 0.52 : 0.82, { slap: isClimax ? 1.2 : 1.0, rng });
        mixAdd(drumDryL, drumDryR, Math.round(exactTime(st) * SR), td, null, vol, pans[idx]);
      });
    }
  }

  // Vinyl-Style Snare Micro-Choke on Jungle Rides (-7 dB, 32 ms release -> laser-tight Amen bounce!)
  const rideChoke = new Float32Array(N).fill(1.0);
  for (const tS of mainSnareTimes) {
    const sIdx = Math.round(tS * SR);
    const chokeN = Math.round(0.055 * SR);
    for (let i = 0; i < chokeN; i++) {
      const idx = sIdx + i;
      if (idx >= N) break;
      const env = Math.exp(-i / (0.022 * SR));
      rideChoke[idx] = Math.min(rideChoke[idx], 1.0 - 0.58 * env);
    }
  }
  for (let i = 0; i < N; i++) {
    drumDryL[i] += rideDryL[i] * rideChoke[i];
    drumDryR[i] += rideDryR[i] * rideChoke[i];
  }

  // Smooth Progressive Filter Re-entry on Bar 12 Drums (16.36 - 17.73 s) so Build emerges organically from Suspension!
  {
    const b12Start = Math.round(12 * BAR_SEC * SR);
    const b12End = Math.min(N, Math.round(13.05 * BAR_SEC * SR));
    const lpL = new SVF(1300, 0.78), lpR = new SVF(1300, 0.78);
    for (let i = b12Start; i < b12End; i++) {
      const u = clamp((i - b12Start) / (BAR_SEC * SR), 0, 1);
      if ((i & 15) === 0) {
        const cut = 1300 * Math.pow(13.5, u * u);
        lpL.set(cut, 0.78); lpR.set(cut, 0.78);
      }
      const fL = lpL.tick(drumDryL[i]);
      const fR = lpR.tick(drumDryR[i]);
      const blend = u > 0.92 ? clamp((u - 0.92) / 0.08, 0, 1) : 0;
      drumDryL[i] = fL * (1 - blend) + drumDryL[i] * blend;
      drumDryR[i] = fR * (1 - blend) + drumDryR[i] * blend;
    }
  }

  // Tight Physical Drum Room + Crisp Parallel Sampler Glue (zero muddy wash!)
  const [dRoomL, dRoomR] = renderDrumRoom(drumDryL, drumDryR);
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const dryL = drumDryL[i], dryR = drumDryR[i];
    const glueL = Math.tanh(dryL * 2.10) * 0.26;
    const glueR = Math.tanh(dryR * 2.10) * 0.26;
    drumL[i] = dryL * 0.88 + glueL + dRoomL[i] * 0.14;
    drumR[i] = dryR * 0.88 + glueR + dRoomR[i] * 0.14;
  }

  // 8. Blinding White-Hot Sidechained Heaven Wash in Act III Double-Drop (Bars 14..21, cuts DEAD at 30.000 s!)
  {
    const startIdx = Math.round(14 * BAR_SEC * SR);
    const endIdx = Math.round(22 * BAR_SEC * SR);
    const hpL = new SVF(5000, 0.72), hpR = new SVF(5400, 0.72);
    const lpL = new SVF(14400, 0.707), lpR = new SVF(14400, 0.707);
    for (let i = startIdx; i < endIdx && i < N; i++) {
      const barF = (i / SR) / BAR_SEC;
      const crash = barF < 15.2 ? Math.exp(-(barF - 14.0) * 1.9) * 0.20 : 0;
      const shimmer = 0.045 + 0.085 * clamp((barF - 14.0) / 7.5, 0, 1);
      const cutOut = barF > 21.94 ? clamp((22.0 - barF) / 0.06, 0, 1) : 1.0;
      const env = (crash + shimmer) * cutOut;
      hpL.tick(rng() * 2 - 1); hpR.tick(rng() * 2 - 1);
      const wL = lpL.tick(hpL.hp) * env;
      const wR = lpR.tick(hpR.hp) * env;
      fxL[i] += wL; fxR[i] += wR;
      revSendL[i] += wL * 0.42; revSendR[i] += wR * 0.42;
    }
  }

  // 9. Rolling Gliding 808 Sub + Warm Eclipse Reese (follows the unhurried 2-bar chord roots cleanly!)
  const bassState = (barF, bar, ch) => {
    const inBar = barF - Math.floor(barF);
    const stepF = inBar * 16;
    if (barF < 2.0) return { targetMidi: ch.bassMidi, glideSec: 0.02, subGate: 0, subGain: 0, drive: 0, reeseAmt: 0, reeseBright: 0 };
    if (bar === 10 || bar === 11) {
      // Gentle deep warm floating sub bloom on Bar 10 downbeat during Suspension, leaving airy sky space!
      const boom = (bar === 10 && inBar < 0.75) ? Math.exp(-inBar * 3.2) * 0.72 : 0;
      return { targetMidi: ch.bassMidi, glideSec: 0.03, subGate: boom, subGain: 0.54, drive: 0.12, reeseAmt: 0, reeseBright: 0 };
    }
    if (bar === 13 && stepF > 14.5) {
      // Gentle clean sub breath on the final 1.5 sixteenths while melody pickup note shines into Bar 14!
      const cut = clamp((15.2 - stepF) / 0.7, 0, 1);
      return { targetMidi: ch.bassMidi, glideSec: 0.03, subGate: cut, subGain: 0.56, drive: 0.58, reeseAmt: spec.reeseMax * 0.5 * cut, reeseBright: 0.8 };
    }
    if (barF >= 22.0) {
      const cut = Math.exp(-(barF - 22.0) * 18.0);
      return { targetMidi: ch.bassMidi, glideSec: 0.02, subGate: cut, subGain: 0.56, drive: 0.1, reeseAmt: 0, reeseBright: 0 };
    }

    let targetMidi = ch.bassMidi;
    let glideSec = 0.024;
    const nextCh = barChord(Math.min(TOTAL_BARS - 1, bar + 1));
    // Smooth musical 808 octave slide near the end of 2-bar chord holds!
    if ((bar === 3 || bar === 5 || bar === 7 || bar === 15 || bar === 17 || bar === 19) && stepF >= 13.5 && stepF < 15.2) {
      targetMidi = ch.bassMidi + 12;
      glideSec = 0.045;
    } else if (nextCh.bassMidi !== ch.bassMidi && stepF >= 14.8 && bar !== 13) {
      targetMidi = nextCh.bassMidi;
      glideSec = 0.048;
    }

    const isBuild = bar === 12 || bar === 13;
    const isClimax = bar >= 14 && bar <= 21;
    const drive = isClimax ? 0.68 : (isBuild ? 0.44 : 0.28);
    const buildRamp = isBuild ? clamp((barF - 12.0) / 1.8, 0.38, 1.0) : 1.0;
    const reeseAmt = isClimax ? spec.reeseMax : (isBuild ? spec.reeseMax * clamp((barF - 12.0) / 1.9, 0, 0.65) : 0);
    const reeseBright = isClimax ? (0.70 + 0.30 * clamp((barF - 14.0) / 7.5, 0, 1)) : (0.35 + 0.45 * clamp((barF - 12.0) / 1.9, 0, 1));
    return {
      targetMidi,
      glideSec,
      subGate: (inBar < 0.01 ? inBar / 0.01 : 1.0) * buildRamp * (isClimax ? 1.06 : 0.94),
      subGain: 0.56,
      drive,
      reeseAmt,
      reeseBright,
    };
  };
  const [bassL, bassR] = renderGlidingBassTrack(N, barChord, bassState, { rng });

  // 10. Abyssal Drone & Cathedral Reverb
  const [voidL, voidR] = renderAbyssalDrone(N, rng);
  const [revL, revR] = renderCathedralReverb(revSendL, revSendR, { decay: 0.87, dampHz: 4200, preDelayMs: 24 });

  // 11. Agile 176-BPM Sidechain Ducking (tight 75 ms release so fast double-kicks breathe cleanly!)
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR);
    const relM = Math.round(0.095 * SR);
    const relS = Math.round(0.072 * SR);
    const atk = Math.round(0.003 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i;
      if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.034 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.40 * envM);
      if (i < relS) {
        const envS = i < atk ? i / atk : Math.exp(-(i - atk) / (0.025 * SR));
        duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.62 * envS);
      }
    }
  }

  // 12. Master Narrative Mix Bus
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  const introLP1L = new SVF(420, 0.8), introLP2L = new SVF(420, 0.72);
  const introLP1R = new SVF(420, 0.8), introLP2R = new SVF(420, 0.72);
  const dcL = new SVF(25, 0.707), dcR = new SVF(25, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const barF = t / BAR_SEC;

    let outroGain = 1.0;
    if (t > 31.3) {
      outroGain = clamp(1.0 - (t - 31.3) / 2.7, 0, 1);
      outroGain *= outroGain;
    }

    const width = (barF >= 10.0 && barF < 12.0) ? 1.24
      : (barF >= 14.0 && barF < 22.0) ? 1.18
      : (barF >= 22.0) ? 1.28
      : 0.98;

    const macroGain = barF < 2.0 ? 0.88
      : barF < 10.0 ? 0.98
      : barF < 12.0 ? 0.85 // Floating Heavenly Suspension breath!
      : barF < 14.0 ? lerp(0.86, 1.06, clamp((barF - 12.0) / 2.0, 0, 1))
      : barF < 22.0 ? 1.14 // Full Breakcore Heaven Double-Drop!
      : 0.92;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + revL[i] * 0.56 + fxL[i]) * dm + bassL[i] * ds + drumL[i] + voidL[i];
    let sR = (musicR[i] + revR[i] * 0.56 + fxR[i]) * dm + bassR[i] * ds + drumR[i] + voidR[i];

    const mid = (sL + sR) * 0.5;
    const side = (sL - sR) * 0.5 * width;
    sL = (mid + side) * macroGain;
    sR = (mid - side) * macroGain;

    // Villager-style underwater low-pass sweep across Bars 0..1.98!
    if (barF < 2.02) {
      if ((i & 15) === 0) {
        const cut = barF < 1.0
          ? 400 + 220 * barF
          : 620 * Math.pow(26.0, clamp((barF - 1.0) / 0.96, 0, 1));
        introLP1L.set(cut, 0.82); introLP2L.set(cut, 0.72);
        introLP1R.set(cut, 0.82); introLP2R.set(cut, 0.72);
      }
      const fL = introLP2L.tick(introLP1L.tick(sL));
      const fR = introLP2R.tick(introLP1R.tick(sR));
      const blend = barF > 1.94 ? clamp((barF - 1.94) / 0.08, 0, 1) : 0;
      sL = fL * (1 - blend) + sL * blend;
      sR = fR * (1 - blend) + sR * blend;
    }

    // Notice: NO master-bus volume notch at Bar 13.9! The melody pickup & choir glide silkily over the 1-eighth drum inhale!

    dcL.tick(sL * outroGain);
    dcR.tick(sR * outroGain);
    mixL[i] = dcL.hp;
    mixR[i] = dcR.hp;
  }

  // 13. Mastering Calibration (preserving dynamic breathing room between Act I, Suspension, and Climax!)
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));
  const clStart = Math.round(14 * BAR_SEC * SR);
  const clEnd = Math.min(trimL.length, Math.round(22 * BAR_SEC * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const targetClimaxRms = Math.pow(10, -9.2 / 20);
  const drive = clRms > 1e-6 ? clamp(targetClimaxRms / clRms, 0.35, 3.8) : 1.0;

  let peak = 1e-6;
  for (let i = 0; i < trimL.length; i++) {
    const aL = trimL[i] * drive, aR = trimR[i] * drive;
    trimL[i] = Math.abs(aL) > 0.70 ? Math.sign(aL) * (0.70 + 0.30 * Math.tanh((Math.abs(aL) - 0.70) / 0.30)) : aL;
    trimR[i] = Math.abs(aR) > 0.70 ? Math.sign(aR) * (0.70 + 0.30 * Math.tanh((Math.abs(aR) - 0.70) / 0.30)) : aR;
    peak = Math.max(peak, Math.abs(trimL[i]), Math.abs(trimR[i]));
  }
  const ceil = Math.pow(10, -0.8 / 20);
  if (peak > ceil) {
    const g = ceil / peak;
    for (let i = 0; i < trimL.length; i++) { trimL[i] *= g; trimR[i] *= g; }
  }
  const fIn = Math.round(0.015 * SR), fOut = Math.round(0.025 * SR);
  for (let i = 0; i < fIn && i < trimL.length; i++) { const g = i / fIn; trimL[i] *= g; trimR[i] *= g; }
  for (let i = 0; i < fOut && i < trimL.length; i++) { const g = i / fOut; trimL[trimL.length - 1 - i] *= g; trimR[trimR.length - 1 - i] *= g; }

  const bandRmsDb = (b0, b1) => {
    const i0 = Math.round(b0 * BAR_SEC * SR), i1 = Math.min(trimL.length, Math.round(b1 * BAR_SEC * SR));
    let s = 0;
    for (let i = i0; i < i1; i++) s += trimL[i] * trimL[i] + trimR[i] * trimR[i];
    return 20 * Math.log10(Math.sqrt(s / (2 * Math.max(1, i1 - i0))) + 1e-12);
  };
  const rmsIntro = bandRmsDb(0, 2);
  const rmsAct1 = bandRmsDb(2, 10);
  const rmsSusp = bandRmsDb(10, 12);
  const rmsClimax = bandRmsDb(14, 22);

  // 14. Automated Music-Theory Audit Gate
  const audit = auditComposition({
    chart: spec.chart,
    chordBars: 1,
    bars: TOTAL_BARS,
    pitchedEvents,
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  writeWav16(outPath, trimL, trimR, SR);

  // Compact chord display showing 2-bar chord pacing
  const uniqueRuns = [];
  for (let b = 2; b < 22; b++) {
    const sym = spec.chart[b].symbol;
    if (uniqueRuns.length && uniqueRuns[uniqueRuns.length - 1].sym === sym) uniqueRuns[uniqueRuns.length - 1].n++;
    else uniqueRuns.push({ sym, n: 1 });
  }

  console.log(`\n[${spec.title}]`);
  console.log(`  Output: ${outPath} (${(trimL.length / SR).toFixed(2)}s @ ${BPM} BPM)`);
  console.log(`  Dynamics (RMS dBFS): Intro=${rmsIntro.toFixed(1)} | ActI=${rmsAct1.toFixed(1)} | Susp=${rmsSusp.toFixed(1)} | DoubleDrop=${rmsClimax.toFixed(1)} (Swing: ${(rmsClimax - rmsSusp).toFixed(1)} dB)`);
  console.log(`  Harmony Audit: passed=${audit.passed} | checked=${audit.totalChecked} | avoidHits=${audit.avoidHits} | lowM2=${audit.lowM2Clashes} | avgVoiceStep=${audit.avgVoiceStepSemis}st`);
  console.log(`  Progression: ${uniqueRuns.map(r => `${r.sym}(${r.n}b)`).join(' -> ')}`);
  if (!audit.passed) {
    console.log(`  CLASHES: ${audit.clashDetails.join('; ')}`);
    throw new Error(`Harmony audit FAILED for ${spec.title}!`);
  }
}

function writeWav16(filePath, L, R, sr) {
  const numFrames = L.length;
  const dataBytes = numFrames * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = clamp(L[i], -1, 1);
    const r = clamp(R[i], -1, 1);
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(filePath, buf);
}

// ---------------------------------------------------------------- CLI Entrypoint
const BUILDERS = {
  '1': buildCandidate1Spec,
  '2': buildCandidate2Spec,
  '3': buildCandidate3Spec,
  '3a': buildCandidate3ASpec,
  '3b': buildCandidate3BSpec,
  '3c': buildCandidate3CSpec,
  '3d': buildCandidate3DSpec,
  '3e': buildCandidate3ESpec,
  '3f': buildCandidate3FSpec,
  '3b_1': buildCandidate3B1Spec,
  '3b_2': buildCandidate3B2Spec,
  '3b_3': buildCandidate3B3Spec,
  '3b_4': buildCandidate3B4Spec,
  '3b_5': buildCandidate3B5Spec,
};

function main() {
  const args = process.argv.slice(2);
  let candidateArg = 'all';
  let outOverride = null;
  let outDir = DEFAULT_OUT_DIR;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--candidate' && args[i + 1]) candidateArg = args[++i].toLowerCase();
    else if (args[i] === '--out' && args[i + 1]) outOverride = args[++i];
    else if (args[i] === '--outdir' && args[i + 1]) outDir = args[++i];
  }

  const ids = candidateArg === 'all' ? ['1', '2', '3']
    : candidateArg === '3_variants' ? ['3a', '3b', '3c', '3d', '3e', '3f']
    : candidateArg === '3_swaps' ? ['3d', '3e', '3f']
    : candidateArg === '3b_pack' ? ['3b_1', '3b_2', '3b_3', '3b_4', '3b_5']
    : candidateArg.split(',').map(s => s.trim());
  for (const id of ids) {
    if (!BUILDERS[id]) throw new Error(`Unknown candidate id: ${id} (expected 1, 2, 3, 3a, 3b, 3c, 3_variants, or all)`);
    const spec = BUILDERS[id]();
    const outPath = (outOverride && ids.length === 1)
      ? path.resolve(outOverride)
      : path.join(outDir, spec.filename);
    renderCandidate(spec, outPath);
  }
}

main();
