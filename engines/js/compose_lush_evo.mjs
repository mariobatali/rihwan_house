#!/usr/bin/env node
// Lush, Wet & Deeply Evocative Trailer Composer (Candidates G1..G4)
// Built on our studio-grade `lush_dsp.mjs` toolkit to eliminate dry "default MIDI" stiffness
// and recapture the spine-tingling emotional magic of our strongest hits (3-FB, M2, M3, D4, D1, D3):
//   - 8-Channel Modulated Hadamard FDN Shimmer Hall (+12st octave halo, zero metallic ring, 235Hz HPF)
//   - Granular Micro-Cloud Mist (overlapping reversed & +12st shimmering stereo grains from acoustic stems!)
//   - Wet Analog Tape Ping-Pong Echo (wow/flutter pitch drift & warm tape saturation)
//   - 3-Voice Analog BBD Stereo Chorus (Juno/Dimension-D liquid ensemble swim)
//   - Physical-Modeling Dispersive Waveguide Harp / Glass Strings (Karplus-Strong + Thiran tuning)
//   - Sympathetic-Resonance Tape Grand Piano + Liquid 4-Pole Juno Pad + Morphing Vocal Choir + Weeping Cello
//
// Four Distinct Evocative Tracks (all zero-warp, beatless Dark Bastion lull, clean Sanctus chime outro):
//   G1: Cathedral Granular Harp & Tape Piano        (135.2 BPM 7/4 — Lush evolution of D4 + D1 + D3)
//   G2: Breakcore Heaven Reborn (Lush Shimmer)      (154.5 BPM 4/4 — Reimagines 3-FB & M2 with zero default MIDI)
//   G3: Velvet Tape Echoes & Haunted Choir          (135.2 BPM 7/4 — Dark dripping-wet nocturnal cinema)
//   G4: Liquid Polyrhythmic Mirage                  (154.5 BPM 4/4 — M3 3-vs-4 spiral x Waxcap wet shimmer)
//
// Usage:
//   node tools/music/compose_lush_evo.mjs --variant all
//   node tools/music/compose_lush_evo.mjs --variant g1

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
  mixAdd,
  mixAddStereo,
  applyLushClarityEQ,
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

// Grid A: 135.2 BPM in flowing 7/4 (4+3, 28 steps = 3.1065s, matches every Invert Flash!)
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

// ---------------------------------------------------------------- SUPPLEMENTARY SYNTHS (RHODES, DROPLET, SUB, DRUMS)

// Warm Vintage Tine Rhodes (rich bell-tine shimmer for lush chorused chords in G3/G4!)
function renderVintageRhodes(midi, durSec, vel = 0.78, { pan = 0, bellAmt = 0.42, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.95) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = rng() * TAU, p2 = rng() * TAU, pBell = rng() * TAU;
  const tremPh = rng() * TAU;
  const hp = new SVF(180, 0.707);
  const relStart = Math.round(durSec * SR);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.004);
    const rel = i > relStart ? Math.exp(-(i - relStart) / (0.34 * SR)) : 1.0;
    p1 += (TAU * f0) / SR;
    p2 += (TAU * Math.min(SR * 0.44, f0 * 2.0)) / SR;
    pBell += (TAU * Math.min(SR * 0.44, f0 * 7.02)) / SR;
    const body = Math.sin(p1) * Math.exp(-t / 1.55) + 0.24 * Math.sin(p2) * Math.exp(-t / 0.65);
    const tine = Math.sin(pBell) * Math.exp(-t / 0.065) * bellAmt * vel;
    const trem = 0.86 + 0.14 * Math.sin(TAU * 3.8 * t + tremPh);
    hp.tick(Math.tanh((body + tine) * 1.18));
    const y = hp.hp * atk * rel * vel * 0.50;
    outL[i] = y * pL * (0.9 + 0.1 * trem);
    outR[i] = y * pR * (1.1 - 0.1 * trem);
  }
  return [outL, outR];
}

// Sparkling Wet Liquid FM Water-Droplet (G4 Waxcap magic!)
function synthLiquidDroplet(midi, vel = 0.70, { bendSemis = 7, durSec = 0.088, pan = 0 } = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const fEnd = mtof(midi), fStart = mtof(midi - bendSemis);
  let phC = 0, phM = 0;
  const resBP = new SVF(clamp(fEnd * 1.85, 780, 6200), 3.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR, u = i / N;
    const env = Math.min(1, t / 0.0022) * Math.exp(-t / (durSec * 0.34)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    const f = clamp(fEnd + (fStart - fEnd) * Math.exp(-t / (durSec * 0.18)), 220, SR * 0.42);
    phM += (TAU * f * 2.0) / SR;
    phC += (TAU * f) / SR;
    const sig = Math.sin(phC + 1.9 * Math.exp(-t / 0.016) * Math.sin(phM));
    resBP.tick(sig);
    const y = Math.tanh((sig * 0.48 + resBP.bp * 0.68) * 1.2) * env * vel * 0.56;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// Focused Warm Rubber Sub-Bass (strictly <= 145 Hz so huge wet mids stay crystal-clear!)
function renderCleanSubTrack(N, timeChordFn, subStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(138, 0.74);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = subStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    const raw = Math.sin(TAU * ph) + (0.16 + 0.14 * st.drive) * Math.sin(TAU * 2 * ph);
    if ((i & 31) === 0) lp.set(122 + 95 * st.drive, 0.74);
    const y = lp.tick(Math.tanh(raw * (1.18 + 0.68 * st.drive))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// Crisp Tactile Drums (Broken-Beat / Jungle Breakcore / Nocturnal Kit)
function synthKick(vel = 1.0, { pitchSemis = 0, punch = 1.15, deep = false } = {}) {
  const N = Math.round((deep ? 0.26 : 0.21) * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = ((deep ? 43 : 48) + 150 * punch * Math.exp(-t / 0.009) + 24 * Math.exp(-t / 0.040)) * pMul;
    ph += (TAU * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t / (deep ? 0.092 : 0.072)) * (1 - Math.exp(-t / 0.0005));
    const click = Math.sin(TAU * 2300 * pMul * t) * Math.exp(-t / 0.0016) * 0.34 * punch;
    out[i] = Math.tanh((body + click) * 1.78) * vel * 0.96;
  }
  return out;
}

function synthRim(vel = 0.88, { pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, pitchSemis / 12);
  const N = Math.round(0.056 * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(clamp(1040 * pMul, 540, 2800), 3.1);
  const bp2 = new SVF(clamp(2780 * pMul, 1400, 6800), 2.1);
  const snapHP = new SVF(2200, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * 575 * pMul * (1 + 0.34 * Math.exp(-t / 0.0028))) / SR;
    p2 += (TAU * 1520 * pMul) / SR;
    const n = rng() * 2 - 1;
    bp1.tick(n); bp2.tick(n); snapHP.tick(n);
    const wood = (Math.sin(p1) * 0.56 + Math.sin(p2) * 0.34 + bp1.bp * 0.82) * Math.exp(-t / 0.010);
    const crack = (bp2.bp * 0.78 + snapHP.hp * 0.42) * Math.exp(-t / 0.014);
    out[i] = Math.tanh((wood + crack) * 1.88) * Math.min(1, t / 0.0004) * vel * 0.86;
  }
  return out;
}

function synthSnare(vel = 0.92, { tight = false, jungle = false, pitchSemis = 0, rng } = {}) {
  const pMul = Math.pow(2, (pitchSemis + (jungle ? 2.5 : 0)) / 12);
  const dur = tight ? 0.055 : (jungle ? 0.145 : 0.125);
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const wireBP = new SVF(clamp((jungle ? 5600 : 4900) * pMul, 2400, 11400), 0.95);
  const crackBP = new SVF(clamp(2500 * pMul, 1100, 6800), 1.8);
  const hp = new SVF(185, 0.707);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    p1 += (TAU * (242 + 102 * Math.exp(-t / 0.0045)) * pMul) / SR;
    p2 += (TAU * 485 * pMul) / SR;
    const shell = (Math.sin(p1) * 0.68 + Math.sin(p2) * 0.36) * Math.exp(-t / (tight ? 0.012 : 0.026));
    const n = rng() * 2 - 1;
    wireBP.tick(n); crackBP.tick(n);
    const wTau = tight ? 0.014 : (jungle ? 0.048 : 0.040);
    const wires = (wireBP.bp * 0.94 + crackBP.bp * 0.70) * Math.exp(-t / wTau);
    const fizz = (rng() * 2 - 1) * Math.exp(-t / (wTau * 0.5)) * 0.10;
    hp.tick(shell * 0.78 + wires * 0.94);
    const mono = Math.tanh(hp.hp * (jungle ? 1.72 : 1.54)) * Math.min(1, t / 0.0004);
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
    const n = t < 0.011 ? slapBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0026) * (slap ? 0.54 : 0.25) : 0;
    hp.tick(Math.tanh((skin + n) * 1.44));
    out[i] = hp.hp * Math.min(1, t / 0.0007) * vel * 0.82;
  }
  return out;
}

function synthHat(vel = 0.56, { open = false, rng } = {}) {
  const dur = open ? 0.125 : 0.034;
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
    out[i] = (hp.hp * 0.58 + bp.bp * 0.76) * Math.exp(-t / (open ? 0.042 : 0.011)) * Math.min(1, t / 0.0004) * gate * vel * 0.56;
  }
  return out;
}

function synthRide(vel = 0.56, { bell = false, rng } = {}) {
  const dur = bell ? 0.21 : 0.13;
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const hp = new SVF(5600, 0.75), ping = new SVF(bell ? 6700 : 8500, 2.7);
  const freqs = [4380, 6040, 7790, 10090], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) { ph[k] += (TAU * freqs[k]) / SR; m += Math.sin(ph[k]) * (bell ? 0.15 : 0.08); }
    hp.tick((rng() * 2 - 1) * 0.74 + m * Math.exp(-t / 0.025));
    ping.tick(hp.hp);
    const gate = t > dur - 0.016 ? clamp((dur - t) / 0.016, 0, 1) : 1.0;
    out[i] = (ping.bp * 0.88 + hp.hp * 0.42) * (Math.exp(-t / 0.010) * 0.84 + Math.exp(-t / (bell ? 0.070 : 0.038)) * 0.56) * Math.min(1, t / 0.0005) * gate * vel * 0.54;
  }
  return out;
}

function renderImpactBoom(midi = 33, durSec = 1.75, vel = 0.88, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const hitLP = new SVF(1500, 0.8);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.90 * Math.exp(-t / 0.038));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.52) * (1 - Math.exp(-t / 0.002));
    const noise = hitLP.tick(rng() * 2 - 1) * Math.exp(-t / 0.048) * 0.36;
    const mono = Math.tanh((sub + noise) * 1.28) * vel * 0.84;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- MELODY REALIZER HELPER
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

// ---------------------------------------------------------------- FOUR LUSH EVOCATIVE COMPOSITIONS (G1..G4)

function buildSpec(vId) {
  if (vId === 'g1') {
    // G1 — CATHEDRAL GRANULAR HARP & TAPE PIANO (135.2 BPM 7/4)
    // Ultimate lush wet evolution of D4 + D1 + D3:
    //   - Physical-modeling Waveguide Harp waterfalls + Sympathetic Tape Grand Piano
    //   - Microcosm-style Granular Cloud (reversed & +12st stereo micro-grains floating in mid-air!)
    //   - 8-Channel Modulated FDN Shimmer Hall + Wet Tape Flutter Echo + Liquid Juno Chorus Pad
    //   - Weeping Portamento Cello + Morphing Angelic Choir blooming across Bastion & Act III!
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

    // Expressive weeping cello arc (enters softly in pre-13s tension, owns Bastion, soars in Act III!)
    const celloSpecs = [
      [],
      [{ step: 14, dur: 12, targetMidi: 64, role: 'chord', vel: 0.62, scoop: -2 }],
      [{ step: 0, dur: 12, targetMidi: 69, role: 'chord', vel: 0.72, legato: true }, { step: 16, dur: 10, targetMidi: 67, role: 'chord', vel: 0.68, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 67, role: 'chord', vel: 0.76, legato: true }, { step: 18, dur: 9, targetMidi: 66, role: 'chord', vel: 0.74, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 64, role: 'chord', vel: 0.78, legato: true }, { step: 14, dur: 11, targetMidi: 67, role: 'chord', vel: 0.80, legato: true }],
      // Dark Bastion Lull (Neapolitan Bbmaj7#11): heart-melting solo cello sigh!
      [{ step: 1, dur: 7, targetMidi: 69, role: 'chord', vel: 0.88, scoop: -2 }, { step: 8, dur: 8, targetMidi: 65, role: 'chord', vel: 0.84, legato: true }],
      // Bastion Inhale (E7sus4): soaring emotional lift peaking on Warden kill!
      [{ step: 0, dur: 8, targetMidi: 69, role: 'chord', vel: 0.86, legato: true }, { step: 8, dur: 7, targetMidi: 71, role: 'chord', vel: 0.94, legato: true }],
      // Act III Double-Drop: soaring heroic string melody!
      [{ step: 0, dur: 10, targetMidi: 72, role: 'chord', vel: 0.90, legato: true }, { step: 12, dur: 8, targetMidi: 71, role: 'chord', vel: 0.84, legato: true }, { step: 20, dur: 7, targetMidi: 69, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.92, legato: true }, { step: 14, dur: 12, targetMidi: 71, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }, { step: 14, dur: 12, targetMidi: 72, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 13, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.94, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.82, legato: true }],
    ];

    // Morphing angelic vocal choir blooms (Bastion inhale + Act III peaks + Victory!)
    const choirSpecs = [
      [],
      [{ step: 16, dur: 11, targetMidi: 72, role: 'chord', vel: 0.56, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.54, vowelStart: 'oo', vowelEnd: 'ah' }],
      [],
      [{ step: 0, dur: 18, targetMidi: 76, role: 'chord', vel: 0.60, vowelStart: 'oo', vowelEnd: 'eh' }],
      [{ step: 2, dur: 13, targetMidi: 74, role: 'chord', vel: 0.66, vowelStart: 'oo', vowelEnd: 'oo' }],
      [{ step: 0, dur: 15, targetMidi: 76, role: 'chord', vel: 0.88, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 22, targetMidi: 76, role: 'chord', vel: 0.82, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 22, targetMidi: 79, role: 'chord', vel: 0.86, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 0, dur: 24, targetMidi: 79, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 80, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 13, targetMidi: 79, role: 'chord', vel: 0.92, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.84, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'g1',
      filename: 'candidate_g1.wav',
      title: 'G1 — Cathedral Granular Harp & Tape Piano',
      grid: '7/4',
      bpm: BPM_74,
      meter: '7/4',
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      seed: 7101,
      mode: 'cathedral_harp',
      chart,
      celloNotes: realizeLine(chart, celloSpecs, 57, 79),
      choirNotes: realizeLine(chart, choirSpecs, 67, 84),
      subWeight: 0.84,
      drumGain: 0.78,
      padBaseGain: 0.44,
      padCutAct1: 1450,
      padCutAct3: 2950,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.50,
      tapeEchoWet: 0.46,
      hallDecay: 0.89,
      hallDamp: 5800,
      hallShimmer: 0.28,
      hallWet: 0.68,
      grainCount: 160,
      grainGain: 0.50,
      grainOctProb: 0.40,
      grainRevProb: 0.50,
    };
  }

  if (vId === 'g2') {
    // G2 — BREAKCORE HEAVEN REBORN (LUSH SHIMMER EDITION, 154.5 BPM 4/4)
    // Reimagines the spine-tingling magic of Candidate 3 Fallback & M2 with ZERO default MIDI:
    //   - Waveguide Glass-Harp flash cascades swimming in Wet Tape Echo + Granular Shimmer Mist
    //   - Huge 4-Pole Liquid Juno Chorus Pad + 6-Voice Morphing Angelic Choir
    //   - Delayed-tonic euphoria (ZERO Am9 until the 29.817s Victory Flash!)
    //   - Crisp energetic jungle breakbeats + zero-warp beatless Bastion lull!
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
      // Bastion (bars 9..10): beatless Neapolitan float -> angelic inhale!
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      // Act III (bars 11..18): full Breakcore Heaven double-drop!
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

    const celloSpecs = [
      [], [], [],
      [], [], [], [], [], [],
      // Bastion: tender solo cello sigh over Bbmaj7#11 -> rising on E7sus4
      [{ step: 2, dur: 12, targetMidi: 69, role: 'chord', vel: 0.84, scoop: -2 }],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.90, legato: true }],
      // Act III soaring octave cello foundation under choir & harp!
      [{ step: 0, dur: 16, targetMidi: 69, role: 'chord', vel: 0.78 }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 74, role: 'chord', vel: 0.84, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.82, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 75, role: 'apex', vel: 0.92, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.88, legato: true }],
      [{ step: 0, dur: 15, targetMidi: 76, role: 'apex', vel: 0.96, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.94, legato: true }],
      [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
    ];

    const choirSpecs = [
      [],
      [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.62, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 15, targetMidi: 74, role: 'chord', vel: 0.72, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.74, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.68, vowelStart: 'ah', vowelEnd: 'oo' }],
      [{ step: 0, dur: 16, targetMidi: 74, role: 'chord', vel: 0.74, vowelStart: 'oo', vowelEnd: 'eh' }],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.68, vowelStart: 'eh', vowelEnd: 'oo' }],
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.78, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 12, targetMidi: 72, role: 'chord', vel: 0.70, vowelStart: 'ah', vowelEnd: 'oo' }],
      [{ step: 2, dur: 13, targetMidi: 74, role: 'chord', vel: 0.74, vowelStart: 'oo', vowelEnd: 'oo' }],
      [{ step: 0, dur: 15, targetMidi: 76, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
      // Act III Angelic Euphoria!
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.88, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 79, role: 'chord', vel: 0.90, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 0, dur: 16, targetMidi: 79, role: 'chord', vel: 0.90, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.86, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 0, dur: 16, targetMidi: 79, role: 'apex', vel: 0.96, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 82, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 80, role: 'apex', vel: 0.98, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 0, dur: 14, targetMidi: 79, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 81, role: 'apex', vel: 0.94, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'g2',
      filename: 'candidate_g2.wav',
      title: 'G2 — Breakcore Heaven Reborn (Lush Shimmer)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 7202,
      mode: 'breakcore_heaven',
      chart,
      celloNotes: realizeLine(chart, celloSpecs, 58, 78),
      choirNotes: realizeLine(chart, choirSpecs, 69, 84),
      subWeight: 0.86,
      drumGain: 0.86,
      padBaseGain: 0.56,
      padCutAct1: 1850,
      padCutAct3: 3600,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.52,
      tapeEchoWet: 0.48,
      hallDecay: 0.90,
      hallDamp: 6200,
      hallShimmer: 0.30,
      hallWet: 0.72,
      grainCount: 175,
      grainGain: 0.52,
      grainOctProb: 0.45,
      grainRevProb: 0.48,
    };
  }

  if (vId === 'g3') {
    // G3 — VELVET TAPE ECHOES & HAUNTED CHOIR (135.2 BPM 7/4)
    // Deep, nocturnal, dripping-wet Djrum x Burial cinema:
    //   - Sympathetic Tape Piano + BBD-Chorused Vintage Rhodes drenched in fluttering Tape Echo
    //   - Reversed-piano Granular Mist + Haunted Alto Choir + Weeping Portamento Cello
    //   - Dark Phrygian-to-Gothic harmony (Am9 -> Bbmaj7#11/A -> Dm9 | Bbmaj7#11 -> E7b9 | Am9 -> Cmaj9 -> Abmaj7 -> Fm(maj7) -> E7b9 -> Am9)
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

    const celloSpecs = [
      [{ step: 2, dur: 9, targetMidi: 60, role: 'chord', vel: 0.66, scoop: -1 }],
      [{ step: 8, dur: 16, targetMidi: 62, role: 'chord', vel: 0.72, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 64, role: 'chord', vel: 0.78, legato: true }, { step: 16, dur: 10, targetMidi: 60, role: 'chord', vel: 0.74, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 65, role: 'chord', vel: 0.80, legato: true }, { step: 16, dur: 10, targetMidi: 64, role: 'chord', vel: 0.76, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 62, role: 'chord', vel: 0.82, legato: true }, { step: 14, dur: 11, targetMidi: 65, role: 'chord', vel: 0.82, legato: true }],
      // Dark Bastion: aching low-to-mid cello lament!
      [{ step: 0, dur: 8, targetMidi: 62, role: 'chord', vel: 0.88, scoop: -2 }, { step: 8, dur: 8, targetMidi: 65, role: 'chord', vel: 0.86, legato: true }],
      // Gothic E7b9 inhale!
      [{ step: 0, dur: 8, targetMidi: 68, role: 'chord', vel: 0.90, legato: true }, { step: 8, dur: 7, targetMidi: 71, role: 'chord', vel: 0.95, legato: true }],
      // Act III: brooding Am9 -> sunlit Cmaj9 -> colossal Abmaj7 -> gothic Fm(maj7) -> E7b9!
      [{ step: 0, dur: 14, targetMidi: 69, role: 'chord', vel: 0.90, legato: true }, { step: 16, dur: 10, targetMidi: 67, role: 'chord', vel: 0.86, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 71, role: 'chord', vel: 0.92, legato: true }, { step: 16, dur: 10, targetMidi: 74, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 14, targetMidi: 75, role: 'apex', vel: 0.96, legato: true }, { step: 16, dur: 10, targetMidi: 72, role: 'chord', vel: 0.90, legato: true }],
      [{ step: 0, dur: 13, targetMidi: 76, role: 'apex', vel: 0.98, legato: true }],
      [{ step: 0, dur: 12, targetMidi: 74, role: 'chord', vel: 0.96, legato: true }],
      [{ step: 0, dur: 15, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
    ];

    const choirSpecs = [
      [{ step: 0, dur: 11, targetMidi: 64, role: 'chord', vel: 0.56, vowelStart: 'oo', vowelEnd: 'oo' }],
      [{ step: 4, dur: 20, targetMidi: 65, role: 'chord', vel: 0.64, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 20, targetMidi: 67, role: 'chord', vel: 0.68, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 20, targetMidi: 69, role: 'chord', vel: 0.72, vowelStart: 'ah', vowelEnd: 'oo' }],
      [{ step: 0, dur: 18, targetMidi: 69, role: 'chord', vel: 0.72, vowelStart: 'oo', vowelEnd: 'eh' }],
      [{ step: 1, dur: 14, targetMidi: 69, role: 'chord', vel: 0.76, vowelStart: 'oo', vowelEnd: 'oo' }],
      [{ step: 0, dur: 15, targetMidi: 71, role: 'chord', vel: 0.92, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 24, targetMidi: 72, role: 'chord', vel: 0.88, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 24, targetMidi: 74, role: 'chord', vel: 0.90, vowelStart: 'ah', vowelEnd: 'eh' }],
      [{ step: 0, dur: 24, targetMidi: 75, role: 'apex', vel: 0.96, vowelStart: 'oo', vowelEnd: 'ah' }],
      [{ step: 0, dur: 14, targetMidi: 76, role: 'apex', vel: 0.98, vowelStart: 'ah', vowelEnd: 'ah' }],
      [{ step: 0, dur: 13, targetMidi: 74, role: 'chord', vel: 0.94, vowelStart: 'eh', vowelEnd: 'ah' }],
      [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'oo' }],
    ];

    return {
      id: 'g3',
      filename: 'candidate_g3.wav',
      title: 'G3 — Velvet Tape Echoes & Haunted Choir',
      grid: '7/4',
      bpm: BPM_74,
      meter: '7/4',
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      seed: 7303,
      mode: 'velvet_haunted',
      chart,
      celloNotes: realizeLine(chart, celloSpecs, 55, 78),
      choirNotes: realizeLine(chart, choirSpecs, 60, 78),
      subWeight: 0.90,
      drumGain: 0.76,
      padBaseGain: 0.50,
      padCutAct1: 1180,
      padCutAct3: 2450,
      tapeEchoSteps: 3,
      tapeEchoFb: 0.56,
      tapeEchoWet: 0.54,
      hallDecay: 0.90,
      hallDamp: 4900,
      hallShimmer: 0.22,
      hallWet: 0.74,
      grainCount: 165,
      grainGain: 0.52,
      grainOctProb: 0.28,
      grainRevProb: 0.62, // Rich ghostly reversed-piano mist!
    };
  }

  // G4 — LIQUID POLYRHYTHMIC MIRAGE (154.5 BPM Elastic 4/4)
  // Merges M3's hypnotic 3-against-4 spiral with Waxcap's wet tactile sub-bounce & liquid shimmer:
  //   - Luminous Dorian lift (Am9 -> Dadd9 [F#!] -> Fmaj9 | Em9 -> Gadd9 | Fmaj7#11 -> Gadd9 -> Abmaj7 -> Fm(maj7) -> E7sus4 -> Am9)
  //   - Physical-modeling Waveguide Plucked Strings spinning in 3-step polyrhythmic orbits
  //   - Dotted-8th (3-step) Wet Tape Echo + Sparkling Liquid Water-Droplets + Liquid Juno Chorus Pad + Granular Shimmer!
  const chart = buildHarmonicChart([
    makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
    makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
    makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
    // Act I (bars 3..8): sunlit iridescent Dorian lift!
    makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
    makeChord('A',  'min9',     { mode: 'dorian', label: 'Am9' }),
    makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
    makeChord('D',  'add9',     { mode: 'dorian', label: 'Dadd9' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    // Bastion (bars 9..10): serene floating Em9 -> luminous Gadd9 sunrise inhale!
    makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
    makeChord('G',  'add9',     { label: 'Gadd9' }),
    // Act III (bars 11..18): iridescent polyrhythmic double-drop!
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
    [], [], [],
    [], [], [], [], [], [],
    // Bastion serene warm solo cello over Em9 -> Gadd9
    [{ step: 1, dur: 14, targetMidi: 67, role: 'chord', vel: 0.84, scoop: -2 }],
    [{ step: 0, dur: 15, targetMidi: 71, role: 'chord', vel: 0.90, legato: true }],
    [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.82, legato: true }],
    [],
    [{ step: 0, dur: 16, targetMidi: 74, role: 'chord', vel: 0.86, legato: true }],
    [],
    [{ step: 0, dur: 16, targetMidi: 75, role: 'apex', vel: 0.94, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 72, role: 'chord', vel: 0.88, legato: true }],
    [{ step: 0, dur: 15, targetMidi: 76, role: 'apex', vel: 0.96, legato: true }],
    [{ step: 0, dur: 14, targetMidi: 74, role: 'chord', vel: 0.92, legato: true }],
    [{ step: 0, dur: 16, targetMidi: 72, role: 'chord', vel: 0.84, legato: true }],
  ];

  const choirSpecs = [
    [],
    [],
    [{ step: 0, dur: 15, targetMidi: 74, role: 'chord', vel: 0.64, vowelStart: 'oo', vowelEnd: 'ah' }],
    [], [],
    [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.68, vowelStart: 'oo', vowelEnd: 'eh' }],
    [],
    [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.72, vowelStart: 'oo', vowelEnd: 'ah' }],
    [],
    [{ step: 2, dur: 13, targetMidi: 74, role: 'chord', vel: 0.72, vowelStart: 'oo', vowelEnd: 'oo' }],
    [{ step: 0, dur: 15, targetMidi: 79, role: 'chord', vel: 0.90, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 0, dur: 16, targetMidi: 76, role: 'chord', vel: 0.84, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 0, dur: 16, targetMidi: 79, role: 'chord', vel: 0.86, vowelStart: 'ah', vowelEnd: 'eh' }],
    [{ step: 0, dur: 16, targetMidi: 79, role: 'chord', vel: 0.88, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 0, dur: 16, targetMidi: 81, role: 'chord', vel: 0.88, vowelStart: 'ah', vowelEnd: 'eh' }],
    [{ step: 0, dur: 16, targetMidi: 79, role: 'apex', vel: 0.94, vowelStart: 'oo', vowelEnd: 'ah' }],
    [{ step: 0, dur: 16, targetMidi: 82, role: 'apex', vel: 0.94, vowelStart: 'ah', vowelEnd: 'ah' }],
    [{ step: 0, dur: 16, targetMidi: 80, role: 'apex', vel: 0.96, vowelStart: 'ah', vowelEnd: 'eh' }],
    [{ step: 0, dur: 14, targetMidi: 79, role: 'chord', vel: 0.92, vowelStart: 'eh', vowelEnd: 'ah' }],
    [{ step: 0, dur: 16, targetMidi: 81, role: 'apex', vel: 0.90, vowelStart: 'ah', vowelEnd: 'oo' }],
  ];

  return {
    id: 'g4',
    filename: 'candidate_g4.wav',
    title: 'G4 — Liquid Polyrhythmic Mirage',
    grid: '4/4',
    bpm: BPM_44,
    meter: '4/4',
    slots: SLOTS_44,
    tInhale: T_INHALE_44,
    seed: 7404,
    mode: 'liquid_poly',
    chart,
    celloNotes: realizeLine(chart, celloSpecs, 58, 79),
    choirNotes: realizeLine(chart, choirSpecs, 69, 84),
    subWeight: 0.86,
    drumGain: 0.82,
    padBaseGain: 0.48,
    padCutAct1: 1650,
    padCutAct3: 3350,
    tapeEchoSteps: 3,
    tapeEchoFb: 0.54,
    tapeEchoWet: 0.52,
    hallDecay: 0.89,
    hallDamp: 6100,
    hallShimmer: 0.28,
    hallWet: 0.68,
    grainCount: 165,
    grainGain: 0.50,
    grainOctProb: 0.42,
    grainRevProb: 0.46,
  };
}

// ---------------------------------------------------------------- MASTER LUSH WET RENDER ENGINE

function renderLushVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const slots = spec.slots;
  const is74 = spec.grid === '7/4';
  const stepSecBase = is74 ? STEP_74 : STEP_44;
  const beatSec = is74 ? BEAT_74 : (BAR_44 / 4);
  const tWardenBeat = T_DROP2 - beatSec;

  const targetN = Math.round(TARGET_DURATION * SR);
  const N = targetN + Math.round(2.4 * SR);

  // Dedicated high-resolution stereo busses
  const melDryL = new Float32Array(N), melDryR = new Float32Array(N);     // Piano + Waveguide Harp + Rhodes + Droplets (feeds Tape Echo & Granular Cloud!)
  const orchDryL = new Float32Array(N), orchDryR = new Float32Array(N);   // Choir + Weeping Cello (feeds BBD Chorus + Shimmer Hall!)
  const hallSendL = new Float32Array(N), hallSendR = new Float32Array(N); // Lush 8-ch FDN Shimmer Hall send
  const drumDryL = new Float32Array(N), drumDryR = new Float32Array(N);
  const fxL = new Float32Array(N), fxR = new Float32Array(N);

  const pitchedEvents = [];
  const kickTimes = [];

  const slotAt = t => slotAtTimeIn(slots, t);
  const timeChord = t => spec.chart[slotAt(t)];

  // 1. Liquid 4-Pole Ladder Juno Pad + BBD Stereo Chorus (breathes across every act!)
  const padState = (t) => {
    if (t < T_SIGIL) return { gain: 0.08 * spec.padBaseGain, cutoff: 420, res: 0.25 };
    if (t < T_BLACK) {
      const u = clamp((t - T_SIGIL) / (T_BLACK - T_SIGIL), 0, 1);
      return { gain: lerp(0.14, 0.48, u) * spec.padBaseGain, cutoff: lerp(520, 1150, u), res: 0.30 };
    }
    if (t < T_DROP1) {
      const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
      return { gain: lerp(0.46, 0.88, u * u) * spec.padBaseGain, cutoff: lerp(920, 2600, u * u), res: 0.45 };
    }
    if (t < T_BASTION) {
      const u = clamp((t - T_DROP1) / (T_BASTION - T_DROP1), 0, 1);
      return { gain: lerp(0.76, 0.94, u) * spec.padBaseGain, cutoff: lerp(spec.padCutAct1, spec.padCutAct1 * 1.38, u), res: 0.36 };
    }
    if (t < spec.tInhale) {
      // Bastion luminous floating cushion (open, warm, shimmering, never loud or muddy!)
      return { gain: 0.58 * spec.padBaseGain, cutoff: 1080, res: 0.26 };
    }
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: lerp(0.58, 1.18, u * u) * spec.padBaseGain, cutoff: lerp(1100, 3900, u * u), res: 0.56 };
    }
    if (t < T_VICTORY) {
      const u = clamp((t - T_DROP2) / (T_VICTORY - T_DROP2), 0, 1);
      return { gain: lerp(1.06, 1.24, u) * spec.padBaseGain, cutoff: lerp(spec.padCutAct3, spec.padCutAct3 * 1.26, u), res: 0.42 };
    }
    // Victory Am9 radiant bloom fading gracefully
    const dt = t - T_VICTORY;
    return { gain: 0.92 * spec.padBaseGain * Math.exp(-dt * 0.65), cutoff: 2600 * Math.exp(-dt * 0.45) + 520, res: 0.25 };
  };
  const [padL, padR] = renderLiquidJunoPad(N, timeChord, padState, { rng });
  // Feed a soft kiss of the Liquid Juno Pad into the Shimmer Hall!
  for (let i = 0; i < N; i++) {
    hallSendL[i] += padL[i] * 0.44;
    hallSendR[i] += padR[i] * 0.44;
  }

  // 2. Signature Lush Reverse Shimmer Swells & Sub-Impacts at Cinematic Cuts
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderLushReverseSwell(chord, durSec, gain, rng);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
    mixAddStereo(hallSendL, hallSendR, Math.round((tPeak - durSec) * SR), sL, sR, 0.55);
  };
  addSwell(T_DROP1, 1.55, spec.chart[is74 ? 2 : 3], 0.72);
  addSwell(tWardenBeat, 1.45, spec.chart[is74 ? 6 : 10], 0.80);
  addSwell(T_VICTORY, 1.05, spec.chart[spec.chart.length - 1], 0.64);

  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderImpactBoom(midi, 1.75, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.88);
  };
  addImpact(T_SIGIL, 33, 0.48);
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.82);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.66);
  addImpact(tWardenBeat, spec.chart[is74 ? 6 : 10].bassMidi, 0.78);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.94);
  addImpact(T_VICTORY, 33, 0.80);

  // 3. Core Melodic / Harmonic Acoustic-Waveguide Architecture (Distinct per G1..G4!)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesLow  = chordTonesInRange(ch, 52, 72, true);
    const tonesMid  = chordTonesInRange(ch, 60, 79, true);
    const tonesHigh = chordTonesInRange(ch, 67, 86, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';
    const isIntro = sl.role === 'void' || sl.role === 'intro_pre' || sl.role === 'intro_build';

    const playPiano = (tSec, midi, durSec, vel, { pan = null, brightness = 1.08, gain = 0.66, hallSend = 0.85, layer = 'piano' } = {}) => {
      const [pL, pR] = renderTapeGrandPiano(midi, durSec, vel, {
        sympatheticMidis: ch.voicing, brightness, sustainSec: 1.95, pan, tapeWow: 1.05, rng,
      });
      const idx = Math.round(tSec * SR);
      mixAddStereo(melDryL, melDryR, idx, pL, pR, gain);
      mixAddStereo(hallSendL, hallSendR, idx, pL, pR, gain * hallSend);
      pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer });
    };

    const playPluck = (tSec, midi, vel, { pan = 0, brightness = 0.92, decaySec = 1.45, gain = 0.56, hallSend = 0.92, layer = 'harp' } = {}) => {
      const [hL, hR] = renderWaveguidePluck(midi, vel, { pan, brightness, decaySec, pluckPos: 0.23, bodyMix: 0.28, rng });
      const idx = Math.round(tSec * SR);
      mixAddStereo(melDryL, melDryR, idx, hL, hR, gain);
      mixAddStereo(hallSendL, hallSendR, idx, hL, hR, gain * hallSend);
      pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer });
    };

    const playRhodes = (tSec, midi, durSec, vel, { pan = 0, gain = 0.54, hallSend = 0.85 } = {}) => {
      const [rL, rR] = renderVintageRhodes(midi, durSec, vel, { pan, bellAmt: 0.48, rng });
      const idx = Math.round(tSec * SR);
      mixAddStereo(melDryL, melDryR, idx, rL, rR, gain);
      mixAddStereo(hallSendL, hallSendR, idx, rL, rR, gain * hallSend);
      pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer: 'rhodes' });
    };

    // ---- MODE A: G1 — CATHEDRAL GRANULAR HARP & TAPE PIANO (7/4) ----
    if (spec.mode === 'cathedral_harp') {
      if (sl.role === 'void') {
        playPiano(T_SIGIL, ch.voicing[2], 1.8, 0.72, { pan: -0.22, gain: 0.72 });
        playPluck(T_SIGIL + 0.14, ch.voicing[3] + 12, 0.74, { pan: 0.34, decaySec: 2.1, gain: 0.60 });
      } else if (sl.role === 'intro_build') {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.35, { lo: 57, hi: 84, dir: 1, vel: 0.70, gain: 0.50, rng });
        // Expressive rising piano cascade across blackout into Flash #1
        [4, 10, 16, 20, 24].forEach((st, k) => {
          const m = tonesMid[(k * 2 + 1) % tonesMid.length];
          playPiano(sl.t0 + st * STEP_74, m, 1.0, 0.62 + 0.06 * k, { pan: lerp(-0.35, 0.35, k / 4), gain: 0.64 });
        });
      } else if (isAct1 || isAct3) {
        // Sweeping lush Waveguide Harp waterfall on Invert Flash downbeats!
        if (isAct3 || sIdx === 2) {
          emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, isAct3 ? 0.58 : 0.72, {
            lo: 57, hi: isAct3 ? 86 : 82, dir: (sIdx % 2 === 0 ? 1 : -1), vel: isAct3 ? 0.78 : 0.68, gain: isAct3 ? 0.56 : 0.46, rng,
          });
        }
        // Sympathetic Tape Grand Piano arpeggiated emotional motif in 7/4 (4+3 grouping!)
        const pat = sl.steps >= 28
          ? [0, 3, 6, 10, 14, 16, 19, 22, 25]
          : [0, 3, 6, 9, 12];
        const contour = [0, 2, 4, 3, 5, 1, 3, 6, 4];
        pat.forEach((st, idx) => {
          const tNote = sl.t0 + st * STEP_74;
          if (tNote >= sl.t0 + sl.dur - 0.03) return;
          const m = tonesMid[contour[idx % contour.length] % tonesMid.length];
          const isAccent = (st === 0 || st === 16);
          playPiano(tNote, m, isAccent ? 0.95 : 0.46, isAccent ? 0.86 : 0.70, {
            pan: (idx % 2 === 0 ? -0.32 : 0.32), brightness: isAct3 ? 1.15 : 1.04, gain: isAct3 ? 0.66 : 0.60,
          });
          // Delicate upper waveguide harp sparkle kissing the 4+3 phrase crests!
          if ((st === 6 || st === 19 || (isAct3 && st === 25)) && tonesHigh.length) {
            const hm = tonesHigh[(idx + sIdx) % tonesHigh.length];
            playPluck(tNote + 0.012, hm, 0.72, { pan: (st === 6 ? 0.48 : -0.48), decaySec: 1.45, gain: 0.46 });
          }
        });
        // Warm left-hand piano chord anchor on beat 1 & beat 5 (the 4+3 split)
        ch.voicing.slice(0, 3).forEach((m, k) => {
          playPiano(sl.t0 + k * 0.018, m, 1.35, 0.66, { pan: -0.24 + 0.14 * k, brightness: 0.92, gain: 0.42 });
        });
      } else if (isBastionFloat) {
        // Ultra-elegant beatless Dark Bastion Lull (D1 magic reborn in lush waveguide shimmer!):
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.05, 1.25, {
          lo: 58, hi: 84, dir: -1, vel: 0.74, gain: 0.56, brightness: 0.88, rng,
        });
        playPiano(sl.t0 + 0.45, ch.voicing[2], 1.6, 0.68, { pan: -0.26, brightness: 0.94, gain: 0.64 });
        playPiano(sl.t0 + 1.18, ch.voicing[3], 1.4, 0.64, { pan: 0.24, brightness: 0.96, gain: 0.60 });
      } else if (isBastionInhale) {
        // Calm 4-beat inhale blooming up into the Bastion Warden kill!
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.04, m, 1.65, 0.68, { pan: lerp(-0.35, 0.35, k / 3), brightness: 1.0, gain: 0.50 });
        });
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.48, 0.95, {
          lo: 60, hi: 84, dir: 1, vel: 0.72, gain: 0.52, brightness: 0.96, rng,
        });
      } else if (isOutro) {
        // Transcendent Am9 Victory bloom!
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, 1.05, {
          lo: 57, hi: 88, dir: 1, vel: 0.82, gain: 0.62, brightness: 0.96, rng,
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + 0.015 * k, m, 2.4, 0.76, { pan: lerp(-0.4, 0.4, k / 3), brightness: 1.08, gain: 0.56 });
        });
        playPiano(sl.t0 + 0.68, 81, 2.0, 0.66, { pan: 0.28, brightness: 1.12, gain: 0.52 });
      }
    }

    // ---- MODE B: G2 — BREAKCORE HEAVEN REBORN (4/4 LUSH SHIMMER) ----
    if (spec.mode === 'breakcore_heaven') {
      if (sl.role === 'void') {
        playPluck(T_SIGIL, ch.voicing[3] + 12, 0.76, { pan: 0.28, decaySec: 2.0, gain: 0.60 });
        playPiano(T_SIGIL + 0.12, ch.voicing[2], 1.6, 0.68, { pan: -0.24, gain: 0.62 });
      } else if (sl.role === 'intro_pre' || sl.role === 'intro_build') {
        // Crystalline ascending waveguide glass-harp arpeggio building euphoria!
        [0, 3, 6, 8, 11, 14].forEach((st, idx) => {
          const m = tonesHigh[(idx + (sl.role === 'intro_build' ? 2 : 0)) % tonesHigh.length];
          playPluck(sl.t0 + st * STEP_44, m, 0.66 + 0.04 * idx, {
            pan: lerp(-0.55, 0.55, idx / 5), brightness: 0.96, decaySec: 1.35, gain: 0.54,
          });
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.025, m, 1.4, 0.62, { pan: lerp(-0.35, 0.35, k / 3), gain: 0.42 });
        });
      } else if (isAct1 || isAct3) {
        const isFlashBar = (sl.actIdx % 2 === 0);
        // Sweeping Waveguide Glass-Harp waterfall right on every Flash Cut!
        if (isFlashBar) {
          emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, isAct3 ? 0.44 : 0.52, {
            lo: 60, hi: isAct3 ? 88 : 84, dir: (sIdx % 4 === 0 ? 1 : -1), vel: isAct3 ? 0.82 : 0.72, gain: isAct3 ? 0.58 : 0.48, brightness: 0.98, rng,
          });
        }
        // Euphoric Breakcore Heaven shimmering piano + waveguide cascade motif!
        const steps = isAct3 ? [0, 3, 6, 8, 10, 12, 14] : [0, 3, 6, 10, 12];
        const shape = isAct3 ? [4, 6, 5, 7, 6, 8, 5] : [2, 4, 3, 5, 4];
        steps.forEach((st, idx) => {
          const tNote = sl.t0 + st * STEP_44;
          if (tNote >= sl.t0 + sl.dur - 0.03) return;
          const mH = tonesHigh[shape[idx % shape.length] % tonesHigh.length];
          playPluck(tNote, mH, (st === 0 || st === 8) ? 0.84 : 0.70, {
            pan: (idx % 2 === 0 ? -0.46 : 0.46), brightness: 0.98, decaySec: 1.25, gain: isAct3 ? 0.54 : 0.46,
          });
          if (st === 0 || st === 6 || st === 12) {
            const mP = tonesMid[(shape[idx % shape.length]) % tonesMid.length];
            playPiano(tNote, mP, 0.65, 0.78, { pan: (st === 6 ? 0.25 : -0.25), brightness: 1.14, gain: 0.54 });
          }
        });
        if (isFlashBar) {
          ch.voicing.forEach((m, k) => {
            playPiano(sl.t0 + k * 0.015, m, 1.35, 0.72, { pan: lerp(-0.32, 0.32, k / 3), gain: 0.40 });
          });
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.04, 1.20, {
          lo: 60, hi: 86, dir: -1, vel: 0.76, gain: 0.58, brightness: 0.92, rng,
        });
        playPiano(sl.t0 + 0.60, ch.voicing[3], 1.5, 0.68, { pan: -0.22, gain: 0.58 });
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.35, 0.90, {
          lo: 60, hi: 86, dir: 1, vel: 0.78, gain: 0.56, brightness: 0.98, rng,
        });
      } else if (isOutro) {
        // FIRST EVER Am9 RESOLUTION — euphoric shimmering cathedral bloom!
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 0.95, {
          lo: 57, hi: 89, dir: 1, vel: 0.88, gain: 0.68, brightness: 1.00, rng,
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.016, m, 2.5, 0.82, { pan: lerp(-0.42, 0.42, k / 3), brightness: 1.12, gain: 0.58 });
        });
        playPluck(sl.t0 + 0.55, 81, 0.76, { pan: 0.30, brightness: 0.96, decaySec: 2.1, gain: 0.54 });
      }
    }

    // ---- MODE C: G3 — VELVET TAPE ECHOES & HAUNTED CHOIR (7/4 DARK CINEMA) ----
    if (spec.mode === 'velvet_haunted') {
      if (sl.role === 'void') {
        playPiano(T_SIGIL, ch.voicing[1], 1.8, 0.74, { pan: -0.28, brightness: 0.88, gain: 0.74 });
        playPiano(T_SIGIL + 0.32, ch.voicing[3], 1.5, 0.64, { pan: 0.32, brightness: 0.92, gain: 0.62 });
      } else if (sl.role === 'intro_build') {
        // Haunted tape-echoed piano pulses + lush Rhodes swelling through blackout!
        ch.voicing.forEach((m, k) => {
          playRhodes(sl.t0 + k * 0.04, m, 2.2, 0.68, { pan: lerp(-0.45, 0.45, k / 3), gain: 0.46 });
        });
        [6, 12, 18, 22].forEach((st, idx) => {
          const m = tonesLow[(idx * 2 + 2) % tonesLow.length];
          playPiano(sl.t0 + st * STEP_74, m, 0.95, 0.68, { pan: idx % 2 === 0 ? -0.35 : 0.35, brightness: 0.92, gain: 0.66 });
        });
      } else if (isAct1 || isAct3) {
        // Lush warm Rhodes bed on downbeat & beat 5
        ch.voicing.forEach((m, k) => {
          playRhodes(sl.t0 + k * 0.022, m, 1.55, isAct3 ? 0.74 : 0.64, { pan: lerp(-0.48, 0.48, k / 3), gain: isAct3 ? 0.46 : 0.40 });
        });
        // Dripping-wet Tape Piano rhythmic motif (feeds heavy fluttering 3-step tape echo!)
        const pat = sl.steps >= 28 ? [0, 6, 12, 16, 22] : [0, 5, 10];
        pat.forEach((st, idx) => {
          const tNote = sl.t0 + st * STEP_74;
          if (tNote >= sl.t0 + sl.dur - 0.04) return;
          const pool = isAct3 ? tonesMid : tonesLow;
          const m = pool[(idx * 2 + sIdx) % pool.length];
          playPiano(tNote, m, 0.85, isAct3 ? 0.84 : 0.74, {
            pan: (idx % 2 === 0 ? -0.38 : 0.38), brightness: isAct3 ? 1.06 : 0.94, gain: 0.66,
          });
        });
        // Dark low-mid waveguide harp shimmer sweep on Act III emotional shifts (Cmaj9, Abmaj7, Fm(maj7))
        if (isAct3 && (sIdx === 8 || sIdx === 9 || sIdx === 10)) {
          emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.03, 0.68, {
            lo: 55, hi: 80, dir: (sIdx === 9 ? 1 : -1), vel: 0.72, gain: 0.50, brightness: 0.84, rng,
          });
        }
      } else if (isBastionFloat) {
        // Cavernous dripping piano notes echoing into the dark cathedral!
        playPiano(sl.t0 + 0.05, ch.voicing[1], 1.8, 0.72, { pan: -0.34, brightness: 0.88, gain: 0.70 });
        playPiano(sl.t0 + 0.58, ch.voicing[3], 1.7, 0.68, { pan: 0.38, brightness: 0.92, gain: 0.66 });
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.92, 0.95, {
          lo: 55, hi: 79, dir: -1, vel: 0.62, gain: 0.44, brightness: 0.82, rng,
        });
      } else if (isBastionInhale) {
        // Gothic E7b9 Rhodes + Tape Piano bloom!
        ch.voicing.forEach((m, k) => {
          playRhodes(sl.t0 + k * 0.035, m, 1.7, 0.74, { pan: lerp(-0.45, 0.45, k / 3), gain: 0.50 });
        });
        playPiano(sl.t0 + 0.62, ch.voicing[3] + 12, 1.2, 0.70, { pan: 0.25, brightness: 0.96, gain: 0.56 });
      } else if (isOutro) {
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.025, m, 2.5, 0.78, { pan: lerp(-0.42, 0.42, k / 3), brightness: 1.02, gain: 0.60 });
          playRhodes(sl.t0 + 0.04 + k * 0.025, m, 2.4, 0.68, { pan: lerp(0.42, -0.42, k / 3), gain: 0.44 });
        });
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.14, 1.10, {
          lo: 57, hi: 84, dir: 1, vel: 0.72, gain: 0.52, brightness: 0.90, rng,
        });
      }
    }

    // ---- MODE D: G4 — LIQUID POLYRHYTHMIC MIRAGE (4/4 3-VS-4 SPIRAL x WAXCAP) ----
    if (spec.mode === 'liquid_poly') {
      const addDroplet = (tSec, midi, vel, pan) => {
        const [dL, dR] = synthLiquidDroplet(midi, vel, { bendSemis: 7, durSec: 0.092, pan });
        const idx = Math.round(tSec * SR);
        mixAddStereo(melDryL, melDryR, idx, dL, dR, 0.54);
        mixAddStereo(hallSendL, hallSendR, idx, dL, dR, 0.78);
        pitchedEvents.push({ bar: sIdx, step: Math.round((tSec - sl.t0) / sl.stepSec), m: midi, layer: 'droplet' });
      };

      if (sl.role === 'void') {
        playPluck(T_SIGIL, ch.voicing[2] + 12, 0.74, { pan: -0.34, decaySec: 1.8, gain: 0.56 });
        addDroplet(T_SIGIL + 0.30, ch.voicing[3] + 12, 0.72, 0.42);
      } else if (isIntro || isAct1 || isAct3) {
        // Hypnotic 3-against-4 polyrhythmic spiral in Waveguide Plucked Strings!
        // Continuous 3-step phase across barlines creates that mesmerizing M3 orbiting sensation!
        const barPhase = (sIdx * 16) % 3;
        for (let st = (3 - barPhase) % 3; st < sl.steps; st += 3) {
          const tNote = sl.t0 + st * STEP_44;
          if (tNote >= sl.t0 + sl.dur - 0.025) break;
          const seqIdx = Math.floor((sIdx * 16 + st) / 3);
          const pool = isAct3 ? tonesHigh : tonesMid;
          const m = pool[(seqIdx * 2 + (seqIdx % 3 === 0 ? 1 : 0)) % pool.length];
          const pan = Math.sin(seqIdx * 1.15) * 0.64;
          const vel = (st === 0 ? 0.84 : (seqIdx % 3 === 0 ? 0.78 : 0.66));
          playPluck(tNote, m, vel, {
            pan, brightness: isAct3 ? 0.98 : 0.90, decaySec: isAct3 ? 1.30 : 1.15, gain: isAct3 ? 0.54 : 0.48,
          });
          // Waxcap-style sparkling liquid FM water-droplet echoing every 3rd spiral crest!
          if (seqIdx % 3 === 2 && !isIntro) {
            const dm = tonesHigh[(seqIdx + 2) % tonesHigh.length];
            addDroplet(tNote + STEP_44 * 1.5, dm, isAct3 ? 0.76 : 0.64, -pan * 0.85);
          }
        }
        // Warm Tape Piano chords anchoring every 2-bar Flash shift!
        if ((isAct1 || isAct3) && sl.actIdx % 2 === 0) {
          ch.voicing.forEach((m, k) => {
            playPiano(sl.t0 + k * 0.018, m, 1.45, isAct3 ? 0.78 : 0.68, { pan: lerp(-0.34, 0.34, k / 3), brightness: 1.06, gain: 0.48 });
          });
          if (isAct3) {
            emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.02, 0.46, {
              lo: 60, hi: 86, dir: 1, vel: 0.74, gain: 0.48, brightness: 0.96, rng,
            });
          }
        }
      } else if (isBastionFloat) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.05, 1.15, {
          lo: 58, hi: 84, dir: -1, vel: 0.74, gain: 0.56, brightness: 0.92, rng,
        });
        addDroplet(sl.t0 + 0.82, tonesHigh[tonesHigh.length - 1], 0.72, 0.48);
        playPiano(sl.t0 + 0.52, ch.voicing[2], 1.5, 0.66, { pan: -0.25, gain: 0.56 });
      } else if (isBastionInhale) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.32, 0.95, {
          lo: 60, hi: 86, dir: 1, vel: 0.76, gain: 0.56, brightness: 0.96, rng,
        });
        addDroplet(tWardenBeat - 0.06, tonesHigh[tonesHigh.length - 2], 0.78, -0.35);
      } else if (isOutro) {
        emitWaveguideHarpWaterfall(melDryL, melDryR, hallSendL, hallSendR, ch, sl.t0 + 0.01, 0.98, {
          lo: 57, hi: 88, dir: 1, vel: 0.84, gain: 0.64, brightness: 0.98, rng,
        });
        ch.voicing.forEach((m, k) => {
          playPiano(sl.t0 + k * 0.016, m, 2.4, 0.76, { pan: lerp(-0.38, 0.38, k / 3), brightness: 1.08, gain: 0.54 });
        });
        addDroplet(sl.t0 + 0.56, 81, 0.72, 0.38);
      }
    }
  }

  // 4. 4 Ritual Node Shimmer Plucks (frame-exact at 28.367, 28.733, 29.050, 29.417s!)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 67, 86, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [hL, hR] = renderWaveguidePluck(m, 0.86, { pan: lerp(-0.48, 0.48, idx / 3), brightness: 0.98, decaySec: 1.15, rng });
    mixAddStereo(melDryL, melDryR, Math.round(tNode * SR), hL, hR, 0.60);
    mixAddStereo(hallSendL, hallSendR, Math.round(tNode * SR), hL, hR, 0.85);
    pitchedEvents.push({ bar: slots.length - 2, step: idx * 3, m, layer: 'ritual_node' });
  });

  // 5. Render Weeping Portamento Cello + Morphing Ethereal Vocal Choir -> BBD Stereo Chorus + Shimmer Hall!
  for (const n of spec.celloNotes) {
    const sl = slots[n.bar];
    const t0 = sl.t0 + n.step * sl.stepSec;
    const dur = Math.max(0.28, n.dur * sl.stepSec);
    const [cL, cR] = renderLushCelloNote(n.m, dur, n.vel, {
      glideFrom: n.glideFrom, scoopSemis: n.scoop ?? 0, pan: -0.14, pressure: 0.56,
      attackSec: n.glideFrom ? 0.08 : 0.16, releaseSec: 0.72, rng,
    });
    const idx = Math.round(t0 * SR);
    const g = sl.role === 'bastion_float' ? 0.86 : 0.76;
    mixAddStereo(orchDryL, orchDryR, idx, cL, cR, g);
    mixAddStereo(hallSendL, hallSendR, idx, cL, cR, g * 0.96);
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'melody' });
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
    const g = (sl.role === 'act3' || sl.role === 'act3_nodes' || sl.role === 'bastion_inhale') ? 0.72 : 0.58;
    mixAddStereo(orchDryL, orchDryR, idx, vL, vR, g);
    mixAddStereo(hallSendL, hallSendR, idx, vL, vR, g * 1.15);
    pitchedEvents.push({ bar: n.bar, step: n.step, m: n.m, layer: 'choir' });
  }

  // 6. WET SPATIAL FX PROCESSING (THE SECRET SAUCE — ZERO DEFAULT MIDI!)
  //   a) Wet Analog Tape Ping-Pong Echo on Piano/Waveguide Harp/Rhodes/Droplets
  const echoDelaySamp = Math.round(spec.tapeEchoSteps * stepSecBase * SR);
  const [melEchoL, melEchoR] = applyWetTapeEcho(melDryL, melDryR, echoDelaySamp, {
    feedback: spec.tapeEchoFb, wet: spec.tapeEchoWet, dampHz: 3800, hpHz: 240, flutterDepthSamp: 5.5, flutterHz: 1.35,
  });

  //   b) Granular Micro-Cloud Mist (reversed & +12st shimmering micro-grains spawned from acoustic transients!)
  const [grainL, grainR] = renderGranularCloud(melDryL, melDryR, {
    grainCount: spec.grainCount, minMs: 95, maxMs: 240,
    octaveProb: spec.grainOctProb, reverseProb: spec.grainRevProb,
    spreadSec: 0.42, wetGain: spec.grainGain, rng,
  });

  //   c) Analog 3-Voice BBD Stereo Chorus on Choir + Weeping Cello
  const [orchWetL, orchWetR] = applyAnalogChorus(orchDryL, orchDryR, {
    rateHz: 0.48, depthMs: 3.6, baseDelayMs: 10.5, wet: 0.44,
  });

  //   Feed tape echo tails + granular mist into the 8-Channel FDN Shimmer Hall for boundless depth!
  for (let i = 0; i < N; i++) {
    hallSendL[i] += (melEchoL[i] - melDryL[i]) * 0.58 + grainL[i] * 0.65;
    hallSendR[i] += (melEchoR[i] - melDryR[i]) * 0.58 + grainR[i] * 0.65;
  }

  //   d) 8-Channel Modulated Hadamard FDN Shimmer Hall!
  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: 235,
    preDelayMs: 26, shimmerMix: spec.hallShimmer, modDepth: 11.0,
  });

  // Combine lush music stem & apply gentle mud-carve + silky air shelf (zero mud, huge lushness!)
  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    musicL[i] = melEchoL[i] * 0.96 + grainL[i] * 0.72 + orchWetL[i] * 0.92 + padL[i] * 0.96 + hallL[i] * spec.hallWet;
    musicR[i] = melEchoR[i] * 0.96 + grainR[i] * 0.72 + orchWetR[i] * 0.92 + padR[i] * 0.96 + hallR[i] * spec.hallWet;
  }
  applyLushClarityEQ(musicL, musicR, { hpHz: 195, mudCutDb: -2.6, airBoostDb: 2.0 });

  // 7. Crisp Rhythmic Engine (Tactile 7/4 Broken-Beat for G1/G3 | Euphoric 4/4 Breakbeats for G2/G4)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const drums = tunedDrumMidis(ch);
    const exactT = st => sl.t0 + st * stepSecBase;
    const swungT = st => exactT(st) + (st % 2 === 1 ? stepSecBase * (is74 ? 0.14 : 0.08) : 0);

    // ZERO drums in Intro, Dark Bastion Float, Bastion Inhale, or Victory Outro!
    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') {
      // Tiny soft tactile wooden pulse in intro_build right before Flash #1 to coil tension (G1/G3)
      if (sl.role === 'intro_build' && is74) {
        [16, 20, 22, 24, 26].forEach((st, k) => {
          const vel = 0.36 + 0.10 * k;
          mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthRim(vel, { pitchSemis: k * 0.7, rng }), null, 0.56, (k % 2 === 0 ? -0.25 : 0.25));
        });
      }
      continue;
    }

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isNodesBar = sl.role === 'act3_nodes';
    const isEndAct1 = is74 ? (sIdx === 4) : (sIdx === 8);
    const muteFrom = isNodesBar ? (is74 ? 10 : 10) : (isEndAct1 ? (is74 ? 25 : 13) : sl.steps);

    let kPat = [], snPat = [], rimPat = [], hdPat = [];
    if (is74) {
      // Flowing 7/4 (4+3 = 16+12 steps) tactile jazz-tech broken beat!
      kPat = isClimax
        ? [[0, 1.04, 0], [6, 0.80, -0.5], [10, 0.88, 0], [16, 0.98, 0], [22, 0.82, 0.5]]
        : [[0, 0.96, 0], [10, 0.78, -0.5], [16, 0.90, 0], [22, 0.74, 0]];
      snPat = isClimax
        ? [[4, 0.98, 0], [12, 0.96, 0.3], [20, 1.02, 0], [26, 0.76, 1.2]]
        : [[4, 0.86, 0], [12, 0.84, 0.2], [20, 0.90, 0]];
      rimPat = [[2, 0.56, 0], [7, 0.62, 1.2], [14, 0.66, 0.5], [18, 0.58, -0.5], [24, 0.68, 1.5]];
      hdPat = [[3, 'lo', 0.64, -0.35], [9, 'mid', 0.68, 0.32], [15, 'hi', 0.62, -0.40], [23, 'mid', 0.66, 0.38]];
    } else if (spec.mode === 'breakcore_heaven') {
      // Euphoric crisp Jungle / Breakcore Amen-Think rhythm!
      kPat = isClimax
        ? [[0, 1.06, 0], [2, 0.76, 0], [10, 0.96, 0], [11, 0.74, 0.5]]
        : [[0, 0.96, 0], [10, 0.86, 0]];
      snPat = isClimax
        ? [[4, 1.04, 0], [7, 0.62, 1.4], [9, 0.60, 1.2], [12, 1.06, 0], [15, 0.72, 1.8]]
        : [[4, 0.92, 0], [7, 0.50, 1.2], [12, 0.94, 0], [15, 0.56, 1.4]];
      rimPat = [[6, 0.54, 0.5], [14, 0.62, 1.0]];
      hdPat = [[3, 'lo', 0.56, -0.30], [13, 'hi', 0.58, 0.36]];
    } else {
      // G4 Liquid Polyrhythmic Mirage: bouncy 2-step / Waxcap syncopated break!
      kPat = isClimax
        ? [[0, 1.04, 0], [6, 0.84, -0.4], [10, 0.92, 0], [14, 0.72, 0.5]]
        : [[0, 0.94, 0], [6, 0.78, -0.4], [10, 0.86, 0]];
      snPat = isClimax
        ? [[4, 0.98, 0], [9, 0.58, 1.4], [12, 1.00, 0], [15, 0.68, 1.6]]
        : [[4, 0.86, 0], [12, 0.88, 0]];
      rimPat = [[2, 0.60, 0.4], [7, 0.64, 1.2], [14, 0.66, 0.8]];
      hdPat = [[3, 'lo', 0.66, -0.36], [8, 'mid', 0.66, 0.34], [13, 'hi', 0.62, -0.38]];
    }

    const isJungle = spec.mode === 'breakcore_heaven';
    const isDeep = spec.mode === 'velvet_haunted';

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthKick(v, { pitchSemis: p, punch: isClimax ? 1.22 : 1.12, deep: isDeep }), null, 0.98, 0);
    }
    for (const [st, v, p] of snPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      const [sL, sR] = synthSnare(v, { jungle: isJungle, pitchSemis: p, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tS * SR), sL, sR, 0.88);
    }
    for (const [st, v, p] of rimPat) {
      if (st >= muteFrom) continue;
      const tR = swungT(st);
      if (tR >= sl.t0 + sl.dur) continue;
      mixAdd(drumDryL, drumDryR, Math.round(tR * SR), synthRim(v, { pitchSemis: p, rng }), null, 0.78, (st % 2 === 0 ? -0.26 : 0.26));
    }
    for (const [st, which, v, pan] of hdPat) {
      if (st >= muteFrom) continue;
      const tH = swungT(st);
      if (tH >= sl.t0 + sl.dur) continue;
      const m = which === 'lo' ? drums.lo : (which === 'hi' ? drums.hi : drums.mid);
      mixAdd(drumDryL, drumDryR, Math.round(tH * SR), synthHandDrum(m, v, { slap: which === 'hi', rng }), null, 0.70, pan);
    }
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tHit = swungT(st);
      if (tHit >= sl.t0 + sl.dur) break;
      const isOff8 = st % 4 === 2, isOn8 = st % 4 === 0;
      const hv = isOff8 ? (isClimax ? 0.82 : 0.68) : (st % 2 === 1 ? 0.42 : 0.28);
      mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), synthHat(hv, { open: isOff8 && (st % 8 === 6), rng }), null, 0.66, isOff8 ? 0.24 : -0.22);
      if ((isClimax || sIdx >= (is74 ? 3 : 5)) && (isOff8 || isOn8)) {
        mixAdd(drumDryL, drumDryR, Math.round(exactT(st) * SR), synthRide((isOff8 ? 0.74 : 0.44) * (isClimax ? 1.08 : 0.86), { bell: isClimax && st === 0, rng }), null, 0.56, -0.30);
      }
    }

    // Smooth final snare breath before Dark Bastion Lull
    if (isEndAct1) {
      const tEndSn = exactT(is74 ? 24 : 12);
      const [sL, sR] = synthSnare(0.88, { jungle: isJungle, pitchSemis: 0.4, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEndSn * SR), sL, sR, 0.86);
    }

    // Rising pitch-climbing snare roll across the 4 Ritual Nodes into Victory Flash #8!
    if (isNodesBar) {
      const startSt = is74 ? 9.5 : 10.0, endSt = is74 ? 13.8 : 15.75;
      for (let k = 0; k < 12; k++) {
        const u = k / 11;
        const tHit = exactT(lerp(startSt, endSt, Math.pow(u, 0.88)));
        if (tHit >= T_VICTORY - 0.01) break;
        const vel = lerp(0.74, 1.06, u);
        const [sL, sR] = synthSnare(vel, { tight: true, jungle: isJungle, pitchSemis: u * 6.0, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.86, (k % 2 === 0 ? -1 : 1) * (0.14 + 0.24 * u));
      }
    }
  }

  // Tight glue compression + subtle room air on drums
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = (drumDryL[i] * 0.90 + Math.tanh(drumDryL[i] * 1.85) * 0.24) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.90 + Math.tanh(drumDryR[i] * 1.85) * 0.24) * spec.drumGain;
  }

  // 8. Focused Warm Rubber Sub-Bass (<= 145 Hz, glides organically!)
  const subState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.42, gain: spec.subWeight, drive: 0.18 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.35 ? Math.exp(-dt * 2.2) * 0.56 : 0, gain: spec.subWeight, drive: 0.12 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      if (t < tWardenBeat) {
        const u = clamp((t - spec.tInhale) / (tWardenBeat - spec.tInhale), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.72, gain: spec.subWeight, drive: 0.20 + 0.24 * u };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - tWardenBeat) * 6.5) * 0.74, gain: spec.subWeight, drive: 0.36 };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 12.0) * 0.64, gain: spec.subWeight, drive: 0.12 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    let targetMidi = ch.bassMidi, glideSec = 0.030;
    if (spec.mode === 'liquid_poly' && stepF >= 12.8 && stepF < 14.8 && (sIdx % 2 === 1)) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.044; // Waxcap playful sub-octave bounce!
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.048;
    }
    return { targetMidi, glideSec, gate: isClimax ? 1.06 : 0.94, gain: spec.subWeight, drive: isClimax ? 0.54 : 0.30 };
  };
  const [subL, subR] = renderCleanSubTrack(N, timeChord, subState);

  // 9. Smooth Musical Kick Sidechain Ducking (keeps the huge wet ocean breathing cleanly!)
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.125 * SR), relS = Math.round(0.085 * SR), atk = Math.round(0.003 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.046 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.36 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.62 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.028 * SR))));
    }
  }

  // 10. Master Lush Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  const dcL = new SVF(24, 0.707), dcR = new SVF(24, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.32
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.18
      : (t >= T_VICTORY) ? 1.30
      : 1.08;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.98, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.80
      : t < T_DROP2 ? lerp(0.82, 1.06, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.14
      : 0.96;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    sL = (mid + side) * macroGain * outroGain;
    sR = (mid - side) * macroGain * outroGain;

    dcL.tick(sL); dcR.tick(sR);
    mixL[i] = dcL.hp; mixR[i] = dcR.hp;
  }

  // 11. Mastering Calibration (-9.4 dBFS pre-clip against Act III Climax)
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));
  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -9.4 / 20) / clRms, 0.30, 3.8) : 1.0;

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
  const ids = vArg === 'all' ? ['g1', 'g2', 'g3', 'g4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderLushVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
