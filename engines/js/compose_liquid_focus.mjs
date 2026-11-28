#!/usr/bin/env node
// Simplified, Focused & Truly WET / Liquid Trailer Composer (Candidates K1..K4)
// Radical clarity & pure liquid atmosphere — ONLY 3 focused elements per track:
//   1. ONE lush, soft-attack, truly WET liquid harmonic centerpiece (NO busy plucks, NO marimba spam!):
//      - 6-Stage Analog Stereo Allpass Liquid Phaser (`applyLiquidPhaser`)
//      - Soft-Attack Melted Tape-Warbled Chords & Resonant 4-Pole Liquid Pads
//      - Submerged Vowel-Morphing Angelic Vocal Wash swimming inside our 8-ch Modulated FDN Shimmer Hall
//   2. ONE clean, focused, gliding 808 sub-bass
//   3. ONE crisp, uncluttered rolling breakbeat (3-FB's fluid Amen/Think/7-4 momentum w/ modal drum timbres)
//
// Four Distinct Liquid-Wet Minimalist Trailer Cuts:
//   K1: Liquid Heaven (3-FB Reborn, Pure Pad + Break)  (154.5 BPM 4/4 — Zero plucks! Underwater rise -> phaser Juno/vocal heaven cloud)
//   K2: Submerged Velvet (Delayed-Tonic Melted Keys)   (154.5 BPM 4/4 — Melted rain-drenched Rhodes + liquid vocal wash, first Am9 on Victory)
//   K3: Neon Rain in 7/4 (Relaxed Liquid Strings)      (135.2 BPM 7/4 — D4/D1 pacing minus plucks: phaser strings + sparse melted chords)
//   K4: Dream-Tape Mirage (Warbled Analog Glow)        (154.5 BPM 4/4 — BoC x Burial tape-flutter syrupy synth chords + lament bass -> euphoria)
//
// Usage:
//   node tools/music/compose_liquid_focus.mjs --variant all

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
  renderLushShimmerHall,
  renderLushVocalNote,
  renderLushCelloNote,
} from './lush_dsp.mjs';
import {
  synthOrganicKick,
  synthModalSnare,
  synthMultiTapClap,
  synthOrganicShaker,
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

// ---------------------------------------------------------------- TRUE "WET / LIQUID" SYNTHESIS & FX PRIMITIVES

// 1. 6-STAGE ANALOG STEREO LIQUID PHASER (Small Stone / Roland PH-1 glossy liquid swirl!)
function applyLiquidPhaser(inL, inR, {
  rateHz = 0.28, minHz = 380, maxHz = 3600, feedback = 0.42, wet = 0.56,
} = {}) {
  const N = inL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const stL = new Float64Array(6), stR = new Float64Array(6);
  let fbL = 0, fbR = 0;

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // Slight stereo LFO offset (60 degrees) keeps mono correlation clean while adding liquid depth!
    const lfoL = 0.5 + 0.5 * Math.sin(TAU * rateHz * t);
    const lfoR = 0.5 + 0.5 * Math.sin(TAU * rateHz * t + 1.05);
    const fL = minHz * Math.pow(maxHz / minHz, lfoL);
    const fR = minHz * Math.pow(maxHz / minHz, lfoR);
    const kL = (Math.tan(Math.PI * fL / SR) - 1) / (Math.tan(Math.PI * fL / SR) + 1);
    const kR = (Math.tan(Math.PI * fR / SR) - 1) / (Math.tan(Math.PI * fR / SR) + 1);

    let xL = inL[i] + fbL * feedback;
    let xR = inR[i] + fbR * feedback;
    for (let s = 0; s < 6; s++) {
      const yL = kL * xL + stL[s]; stL[s] = xL - kL * yL; xL = yL;
      const yR = kR * xR + stR[s]; stR[s] = xR - kR * yR; xR = yR;
    }
    fbL = Math.tanh(xL);
    fbR = Math.tanh(xR);
    outL[i] = inL[i] * (1 - wet * 0.45) + xL * wet;
    outR[i] = inR[i] * (1 - wet * 0.45) + xR * wet;
  }
  return [outL, outR];
}

// 2. MELTED LIQUID ANALOG PAD (Prophet/Juno + Warm Tape Flutter + Resonant 4-Pole Filter + Liquid Phaser!)
// Smooth melted chord morphing — ZERO plucky transient, pure swimming liquid glow!
function renderLiquidOceanPad(N, timeChordFn, padStateFn, {
  tapeFlutter = 1.0, phaserWet = 0.52, chorusWet = 0.42, rng,
} = {}) {
  const dryL = new Float32Array(N), dryR = new Float32Array(N);
  const dets = [-14, -5.5, 0, 5.8, 14.5];
  const ph = Array.from({ length: 4 }, () => dets.map(() => rng()));
  const pwmPh = Array.from({ length: 4 }, () => rng() * TAU);
  const wowPh = rng() * TAU;
  const curFreq = new Float64Array(4);
  const initCh = timeChordFn(0);
  for (let v = 0; v < 4; v++) curFreq[v] = mtof(initCh.voicing[v % initCh.voicing.length]);

  const lp1L = new SVF(1200, 1.05), lp2L = new SVF(1350, 0.72);
  const lp1R = new SVF(1240, 1.05), lp2R = new SVF(1390, 0.72);
  const hpL = new Biquad('highpass', 240, 0.707), hpR = new Biquad('highpass', 240, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const st = padStateFn(t);
    if (st.gain <= 0.0003) continue;
    const ch = timeChordFn(t);
    if ((i & 31) === 0) {
      // Smooth liquid breathing cutoff modulation!
      const breath = 1 + 0.18 * Math.sin(TAU * 0.42 * t);
      const cutL = clamp(st.cutoff * breath, 280, 7600);
      const cutR = clamp(st.cutoff * (2 - breath * 0.96), 280, 7600);
      const res = 0.95 + 0.55 * (st.res ?? 0.35);
      lp1L.set(cutL, res); lp2L.set(cutL * 1.18, 0.72);
      lp1R.set(cutR, res); lp2R.set(cutR * 1.18, 0.72);
    }
    // Boards-of-Canada / analog tape pitch warble!
    const wow = 1 + 0.0024 * tapeFlutter * (Math.sin(TAU * 0.48 * t + wowPh) * 0.65 + Math.sin(TAU * 2.1 * t) * 0.35);

    let sL = 0, sR = 0;
    for (let v = 0; v < 4; v++) {
      const targetF = mtof(ch.voicing[v % ch.voicing.length]);
      curFreq[v] += (targetF - curFreq[v]) * 0.00055; // Silky gliding chord melt!
      const f = curFreq[v] * wow;
      const pw = 0.5 + 0.30 * Math.sin(TAU * (0.36 + v * 0.09) * t + pwmPh[v]);
      let vL = 0, vR = 0;
      for (let d = 0; d < 5; d++) {
        const dt = (f * Math.pow(2, dets[d] / 1200)) / SR;
        ph[v][d] = (ph[v][d] + dt) % 1;
        const saw = (2 * ph[v][d] - 1) - polyblep(ph[v][d], dt);
        const pulse = (ph[v][d] < pw ? 1 : -1) + polyblep(ph[v][d], dt) - polyblep((ph[v][d] - pw + 1) % 1, dt);
        const tri = 1 - 4 * Math.abs(Math.round(ph[v][d] - 0.25) - (ph[v][d] - 0.25));
        const w = saw * 0.46 + pulse * 0.34 + tri * 0.20;
        const panW = 0.22 + (d / 4) * 0.56; // Mono-safe width!
        vL += w * (1 - panW) * 0.24;
        vR += w * panW * 0.24;
      }
      sL += vL; sR += vR;
    }
    dryL[i] = hpL.tick(lp2L.tick(lp1L.tick(Math.tanh(sL * 0.85)))) * st.gain;
    dryR[i] = hpR.tick(lp2R.tick(lp1R.tick(Math.tanh(sR * 0.85)))) * st.gain;
  }

  let [wL, wR] = applyLiquidPhaser(dryL, dryR, { rateHz: 0.26, minHz: 420, maxHz: 3400, feedback: 0.44, wet: phaserWet });
  if (chorusWet > 0.02) {
    [wL, wR] = applyAnalogChorus(wL, wR, { rateHz: 0.44, depthMs: 3.4, baseDelayMs: 11.0, wet: chorusWet });
  }
  return [wL, wR];
}

// 3. SOFT-ATTACK MELTED RAIN-RHODES CHORD (NO sharp pluck — blooms softly like water droplets!)
function renderMeltedChordKeys(voicing, durSec, vel = 0.80, {
  attackSec = 0.075, releaseSec = 1.25, tapeWow = 1.2, bright = 1.0, rng,
} = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR);
  const relN = Math.max(1, Math.round(releaseSec * SR));
  const lpL = new SVF(clamp(2800 * bright, 1400, 5600), 0.82);
  const lpR = new SVF(clamp(2900 * bright, 1400, 5600), 0.82);
  const hpL = new Biquad('highpass', 240, 0.707), hpR = new Biquad('highpass', 240, 0.707);

  const voices = voicing.map((m, idx) => ({
    f0: mtof(m),
    p1: rng() * TAU, p2: rng() * TAU, p3: rng() * TAU,
    wowPh: rng() * TAU,
    pan: lerp(-0.34, 0.34, idx / Math.max(1, voicing.length - 1)),
  }));

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    let sL = 0, sR = 0;
    for (let k = 0; k < voices.length; k++) {
      const v = voices[k];
      const wow = 1 + 0.0020 * tapeWow * Math.sin(TAU * (0.52 + k * 0.09) * t + v.wowPh);
      v.p1 += (TAU * v.f0 * wow) / SR;
      v.p2 += (TAU * Math.min(SR * 0.44, v.f0 * 2.0 * wow)) / SR;
      v.p3 += (TAU * Math.min(SR * 0.44, v.f0 * 3.0 * wow)) / SR;
      // Soft melted Rhodes-meets-warm-organ tone (ZERO hard click!)
      const sig = (Math.sin(v.p1) * 0.76 + Math.sin(v.p2) * 0.28 * Math.exp(-t / 1.1) + Math.sin(v.p3) * 0.11 * Math.exp(-t / 0.55)) * 0.28;
      const [gL, gR] = panGains(v.pan);
      sL += sig * gL; sR += sig * gR;
    }
    const trem = 0.88 + 0.12 * Math.sin(TAU * 3.2 * t);
    outL[i] = hpL.tick(lpL.tick(Math.tanh(sL * 1.18))) * env * vel * (0.94 + 0.06 * trem);
    outR[i] = hpR.tick(lpR.tick(Math.tanh(sR * 1.18))) * env * vel * (1.06 - 0.06 * trem);
  }
  return [outL, outR];
}

// 4. SOFT MELTED REVERSE LIQUID SWELL (No plucks — pure reversed vocal + warm chord halo!)
function renderLiquidReverseSwell(chord, durSec = 1.55, gain = 0.76, rng) {
  const revN = Math.round((durSec + 0.45) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  const [kL, kR] = renderMeltedChordKeys(chord.voicing.map(m => (m < 64 ? m + 12 : m)), 0.65, 0.80, { attackSec: 0.05, releaseSec: 0.90, rng });
  mixAddStereo(dryL, dryR, 0, kL, kR, 0.70);
  const [vL, vR] = renderLushVocalNote(chord.voicing[chord.voicing.length - 1] + 12, 0.55, 0.78, { vowelStart: 'oo', vowelEnd: 'ah', attackSec: 0.06, releaseSec: 0.90, rng });
  mixAddStereo(dryL, dryR, 0, vL, vR, 0.60);
  const [wetL, wetR] = renderLushShimmerHall(dryL, dryR, { decay: 0.90, dampHz: 6800, hpHz: 340, preDelayMs: 12, shimmerMix: 0.34, modDepth: 11.5 });
  const outN = Math.round(durSec * SR);
  const outL = new Float32Array(outN), outR = new Float32Array(outN);
  for (let i = 0; i < outN; i++) {
    const u = i / outN;
    const srcIdx = Math.min(revN - 1, outN - 1 - i + Math.round(0.08 * SR));
    const env = Math.pow(u, 2.3) * (u > 0.96 ? clamp((1 - u) / 0.04, 0, 1) : 1.0);
    outL[i] = wetL[srcIdx] * env * gain;
    outR[i] = wetR[srcIdx] * env * gain;
  }
  return [outL, outR];
}

// 5. Soft Ritual Bell Bloom (ONLY 4 soft liquid chimes on the 4 glowing Ritual Nodes at 28.37..29.42s!)
function renderSoftLiquidChime(midi, vel = 0.72, pan = 0, rng) {
  const f0 = mtof(midi);
  const N = Math.round(1.25 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = rng() * TAU, p2 = rng() * TAU;
  const hp = new Biquad('highpass', 380, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.018); // Soft bell bloom, NOT sharp pluck!
    p1 += (TAU * f0) / SR; p2 += (TAU * Math.min(SR * 0.44, f0 * 2.002)) / SR;
    const y = hp.tick((Math.sin(p1) * Math.exp(-t / 0.65) + 0.32 * Math.sin(p2) * Math.exp(-t / 0.30)) * 0.46) * atk * vel;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 6. Tight Sliced Think-Break Shuffle
function synthThinkShuffle(vel = 0.62, { accent = false, rng } = {}) {
  const N = Math.round((accent ? 0.052 : 0.032) * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(3900, 1.7), bp2 = new SVF(7800, 1.4), hp = new SVF(2200, 0.707);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    pink = 0.48 * pink + 0.52 * w;
    bp1.tick(pink); bp2.tick(0.40 * pink + 0.60 * w);
    hp.tick(bp1.bp * 0.60 + bp2.bp * 0.96);
    const env = Math.min(1, t / 0.0008) * Math.exp(-t / (accent ? 0.016 : 0.009));
    out[i] = Math.tanh(hp.hp * 1.30) * env * vel * 0.52;
  }
  return out;
}

// 7. Focused Warm Gliding Sub-Bass
function renderFocusedSub(N, timeChordFn, bassStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(124, 0.72);
  const hp = new Biquad('highpass', 30, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = bassStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    ph = (ph + f / SR) % 1;
    const raw = Math.sin(TAU * ph) + (0.20 + 0.16 * st.drive) * Math.sin(TAU * 2 * ph) + 0.05 * st.drive * Math.sin(TAU * 3 * ph);
    if ((i & 31) === 0) lp.set(116 + 76 * st.drive, 0.72);
    const y = hp.tick(lp.tick(Math.tanh(raw * (1.14 + 0.48 * st.drive)))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

function renderSubImpact(midi = 33, durSec = 0.85, vel = 0.56, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const airBP = new SVF(2200, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.82 * Math.exp(-t / 0.032));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.25) * (1 - Math.exp(-t / 0.002));
    const air = airBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.045) * 0.30;
    const mono = Math.tanh((sub + air) * 1.16) * vel * 0.64;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

function highpassStereoInPlace(L, R, fcHz) {
  const hpL = new Biquad('highpass', fcHz, 0.707);
  const hpR = new Biquad('highpass', fcHz, 0.707);
  for (let i = 0; i < L.length; i++) { L[i] = hpL.tick(L[i]); R[i] = hpR.tick(R[i]); }
}

// ---------------------------------------------------------------- FOUR FOCUSED LIQUID-WET COMPOSITIONS (K1..K4)

function buildSpec(vId) {
  if (vId === 'k1') {
    // K1 — LIQUID HEAVEN (3-FB PURE PAD + BREAK, ZERO PLUCKS, 154.5 BPM 4/4)
    // ONLY 3 ELEMENTS:
    //   1. Huge phaser-swept Liquid Juno/Prophet Chords + Submerged Angelic Vocal Wash (3-FB skyward chords!)
    //   2. Clean gliding 808 sub
    //   3. Crisp underwater-rise -> rolling Amen/Think break + snare-choked ride + white-hot Act III Heaven Wash
    const chart = buildHarmonicChart([
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('C',  'maj9',     { label: 'Cmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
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
      id: 'k1',
      filename: 'candidate_k1.wav',
      title: 'K1 — Liquid Heaven (Pure Phaser Pad + Rolling Break)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 11101,
      style: 'liquid_heaven',
      breakStyle: 'amen_think_44',
      underwaterIntro: true,
      heavenWash: true,
      chart,
      padBaseGain: 0.72,
      padCutAct1: 2350,
      padCutAct3: 4600,
      tapeFlutter: 1.0,
      phaserWet: 0.58,
      chorusWet: 0.40,
      choirGain: 0.74,
      meltedKeysGain: 0.0, // Pure liquid pad + choir + break (3 elements only!)
      subWeight: 0.44,
      drumGain: 0.94,
      hallDecay: 0.90,
      hallDamp: 7200,
      hallHp: 380,
      hallShimmer: 0.34,
      hallWet: 0.72,
    };
  }

  if (vId === 'k2') {
    // K2 — SUBMERGED VELVET (DELAYED-TONIC MELTED KEYS + VOCAL WASH, 154.5 BPM 4/4)
    // ONLY 3 ELEMENTS:
    //   1. Soft-attack melted rain-drenched Rhodes chords + phaser-kissed submerged vocal cloud (delayed tonic: first Am9 on Victory!)
    //   2. Clean gliding 808 sub
    //   3. Crisp nimble Think/Amen rolling breakbeat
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
      id: 'k2',
      filename: 'candidate_k2.wav',
      title: 'K2 — Submerged Velvet (Melted Keys & Vocal Wash)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 11202,
      style: 'submerged_velvet',
      breakStyle: 'think_44',
      underwaterIntro: true,
      heavenWash: true,
      chart,
      padBaseGain: 0.44,
      padCutAct1: 1800,
      padCutAct3: 3600,
      tapeFlutter: 1.35,
      phaserWet: 0.62,
      chorusWet: 0.44,
      choirGain: 0.80,
      meltedKeysGain: 0.78, // Rain-drenched melted soft-attack chord blooms!
      subWeight: 0.44,
      drumGain: 0.92,
      hallDecay: 0.90,
      hallDamp: 6800,
      hallHp: 380,
      hallShimmer: 0.32,
      hallWet: 0.76,
    };
  }

  if (vId === 'k3') {
    // K3 — NEON RAIN IN 7/4 (RELAXED LIQUID STRINGS & MELTED CHORDS, 135.2 BPM 7/4)
    // ONLY 3 ELEMENTS (D4/D1 relaxed 7/4 pacing with ZERO plucks or marimba!):
    //   1. Liquid phaser-swept warm pad + melted floating chords + tender cello bloom in Dark Bastion
    //   2. Warm round gliding sub
    //   3. Clean uncluttered rolling 7/4 jazz-tech break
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

    return {
      id: 'k3',
      filename: 'candidate_k3.wav',
      title: 'K3 — Neon Rain in 7/4 (Liquid Strings & Melted Chords)',
      grid: '7/4',
      bpm: BPM_74,
      meter: '7/4',
      slots: SLOTS_74,
      tInhale: T_INHALE_74,
      seed: 11303,
      style: 'neon_rain_74',
      breakStyle: 'clean_rolling_74',
      underwaterIntro: false,
      heavenWash: false,
      chart,
      padBaseGain: 0.62,
      padCutAct1: 1950,
      padCutAct3: 3900,
      tapeFlutter: 1.25,
      phaserWet: 0.60,
      chorusWet: 0.42,
      choirGain: 0.68,
      meltedKeysGain: 0.72,
      bastionCello: true,
      subWeight: 0.44,
      drumGain: 0.90,
      hallDecay: 0.90,
      hallDamp: 7000,
      hallHp: 380,
      hallShimmer: 0.30,
      hallWet: 0.76,
    };
  }

  // K4 — DREAM-TAPE MIRAGE (WARBLED ANALOG TAPE GLOW x VILLAGER/BURIAL, 154.5 BPM 4/4)
  // ONLY 3 ELEMENTS:
  //   1. Syrupy, nostalgic, heavy tape-flutter phaser-drenched chords + haunted vocal cloud
  //      (Dm9 -> Am9/C -> Bbmaj7#11 descending mystery -> glowing Fmaj7#11 -> E7b9 Bastion -> radiant Act III!)
  //   2. Deep smooth gliding sub
  //   3. Crisp, hypnotic slicing breakbeat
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
    id: 'k4',
    filename: 'candidate_k4.wav',
    title: 'K4 — Dream-Tape Mirage (Warbled Analog Glow)',
    grid: '4/4',
    bpm: BPM_44,
    meter: '4/4',
    slots: SLOTS_44,
    tInhale: T_INHALE_44,
    seed: 11404,
    style: 'dream_tape',
    breakStyle: 'amen_think_44',
    underwaterIntro: true,
    heavenWash: true,
    chart,
    padBaseGain: 0.76,
    padCutAct1: 1750,
    padCutAct3: 3900,
    tapeFlutter: 1.95, // Syrupy Boards-of-Canada / VHS tape warble!
    phaserWet: 0.68,
    chorusWet: 0.46,
    choirGain: 0.76,
    meltedKeysGain: 0.56,
    subWeight: 0.46,
    drumGain: 0.92,
    hallDecay: 0.91,
    hallDamp: 6400,
    hallHp: 380,
    hallShimmer: 0.32,
    hallWet: 0.78,
  };
}

// ---------------------------------------------------------------- FOCUSED 3-ELEMENT LIQUID RENDER ENGINE

function renderLiquidVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const slots = spec.slots;
  const is74 = spec.grid === '7/4';
  const stepSecBase = is74 ? STEP_74 : STEP_44;
  const beatSec = is74 ? BEAT_74 : (BAR_44 / 4);
  const tWardenBeat = T_DROP2 - beatSec;

  const targetN = Math.round(TARGET_DURATION * SR);
  const N = targetN + Math.round(2.4 * SR);

  const wetDryL = new Float32Array(N), wetDryR = new Float32Array(N); // Soft-attack melted chords + submerged choir (ZERO plucks!)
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

  // ELEMENT 1A: LIQUID PHASER-SWEPT ANALOG OCEAN PAD (THE MAIN EMOTIONAL BODY — ZERO PLUCKS!)
  const padChordAt = (t) => {
    const ch = timeChord(t);
    return { ...ch, voicing: ch.voicing.map(m => (m < 62 ? m + 12 : m)) };
  };
  const padState = (t) => {
    if (t < T_SIGIL) return { gain: 0.16 * spec.padBaseGain, cutoff: 750, res: 0.30 };
    if (t < T_DROP1) {
      const u = clamp((t - T_SIGIL) / (T_DROP1 - T_SIGIL), 0, 1);
      return { gain: lerp(0.24, 0.94, u * u) * spec.padBaseGain, cutoff: lerp(850, 3600, u * u), res: 0.46 };
    }
    if (t < T_BASTION) {
      const u = clamp((t - T_DROP1) / (T_BASTION - T_DROP1), 0, 1);
      return { gain: lerp(0.84, 1.00, u) * spec.padBaseGain, cutoff: lerp(spec.padCutAct1, spec.padCutAct1 * 1.35, u), res: 0.38 };
    }
    if (t < spec.tInhale) return { gain: 0.68 * spec.padBaseGain, cutoff: 1450, res: 0.28 };
    if (t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { gain: lerp(0.68, 1.24, u * u) * spec.padBaseGain, cutoff: lerp(1550, 5200, u * u), res: 0.56 };
    }
    if (t < T_VICTORY) {
      const u = clamp((t - T_DROP2) / (T_VICTORY - T_DROP2), 0, 1);
      return { gain: lerp(1.08, 1.28, u) * spec.padBaseGain, cutoff: lerp(spec.padCutAct3, spec.padCutAct3 * 1.22, u), res: 0.44 };
    }
    const dt = t - T_VICTORY;
    return { gain: 1.04 * spec.padBaseGain * Math.exp(-dt * 0.62), cutoff: 3200 * Math.exp(-dt * 0.45) + 750, res: 0.26 };
  };
  const [padL, padR] = renderLiquidOceanPad(N, padChordAt, padState, {
    tapeFlutter: spec.tapeFlutter, phaserWet: spec.phaserWet, chorusWet: spec.chorusWet, rng,
  });
  for (let i = 0; i < N; i++) {
    hallSendL[i] += padL[i] * 0.62;
    hallSendR[i] += padR[i] * 0.62;
  }

  // ELEMENT 1B: SOFT-ATTACK MELTED RAIN-KEYS & SUBMERGED ANGELIC VOCAL WASH (NO SHARP PLUCKS!)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesHigh = chordTonesInRange(ch, 67, 84, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';
    const isChordChange = (sIdx === 0) || (ch.symbol !== spec.chart[sIdx - 1].symbol) || isBastionFloat || isBastionInhale || isOutro;

    // Soft-attack melted chords on chord changes (rain-drenched liquid blooms, ZERO plucks!)
    if (spec.meltedKeysGain > 0 && isChordChange) {
      const voicing = ch.voicing.map(m => (m < 60 ? m + 12 : m));
      const holdDur = isOutro ? 2.4 : (is74 ? sl.dur * 0.85 : sl.dur * (isBastionFloat || isBastionInhale ? 0.92 : 1.75));
      const [kL, kR] = renderMeltedChordKeys(voicing, holdDur, isAct3 ? 0.84 : 0.74, {
        attackSec: isBastionFloat ? 0.14 : 0.085,
        releaseSec: 1.35,
        tapeWow: spec.tapeFlutter,
        bright: isAct3 ? 1.15 : 0.96,
        rng,
      });
      const idx = Math.round(sl.t0 * SR);
      mixAddStereo(wetDryL, wetDryR, idx, kL, kR, spec.meltedKeysGain);
      mixAddStereo(hallSendL, hallSendR, idx, kL, kR, spec.meltedKeysGain * 1.05);
      voicing.forEach(m => pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'melted_chord' }));
    }

    // Submerged liquid angelic vocal wash blooming softly inside the chords!
    const shouldChoir = isBastionInhale || isOutro || isBastionFloat || sl.role === 'intro_build'
      || (isAct3 && (is74 || sl.actIdx % 2 === 0))
      || (isAct1 && (spec.style === 'liquid_heaven' || spec.style === 'submerged_velvet') && sl.actIdx % 2 === 0);

    if (shouldChoir && tonesHigh.length) {
      const m = tonesHigh[Math.min(tonesHigh.length - 1, Math.floor(tonesHigh.length * (isAct3 ? 0.65 : 0.45)))];
      const vDur = isOutro ? 2.4 : (is74 ? sl.dur * 0.85 : sl.dur * (isBastionFloat || isBastionInhale ? 0.90 : 1.75));
      const [vL, vR] = renderLushVocalNote(m, vDur, isAct3 || isBastionInhale ? 0.84 : 0.68, {
        vowelStart: isBastionFloat ? 'oo' : 'oo',
        vowelEnd: isAct3 || isBastionInhale ? 'ah' : 'oo',
        pan: (sIdx % 2 === 0 ? 0.14 : -0.14),
        attackSec: 0.34,
        releaseSec: 1.05,
        rng,
      });
      const idx = Math.round(sl.t0 * SR);
      mixAddStereo(wetDryL, wetDryR, idx, vL, vR, spec.choirGain);
      mixAddStereo(hallSendL, hallSendR, idx, vL, vR, spec.choirGain * 1.25);
      pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'vocal_wash' });
    }

    // K3 tender weeping cello bloom in Dark Bastion & Act III crests
    if (spec.bastionCello && (isBastionFloat || isBastionInhale || (isAct3 && (sIdx === 7 || sIdx === 9)))) {
      const cm = ch.voicing[ch.voicing.length - 1];
      const [cL, cR] = renderLushCelloNote(cm, sl.dur * 0.90, isBastionInhale || isAct3 ? 0.84 : 0.78, {
        scoopSemis: isBastionFloat ? -2 : 0, pan: -0.10, pressure: 0.54, attackSec: 0.24, releaseSec: 0.85, rng,
      });
      const idx = Math.round(sl.t0 * SR);
      mixAddStereo(wetDryL, wetDryR, idx, cL, cR, 0.72);
      mixAddStereo(hallSendL, hallSendR, idx, cL, cR, 0.95);
      pitchedEvents.push({ bar: sIdx, step: 0, m: cm, layer: 'cello_wash' });
    }
  }

  // Soft liquid reverse swells at the 3 major trailer transitions (Flash #1, Warden Kill, Victory!)
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderLiquidReverseSwell(chord, durSec, gain, rng);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
    mixAddStereo(hallSendL, hallSendR, Math.round((tPeak - durSec) * SR), sL, sR, 0.55);
  };
  addSwell(T_DROP1, 1.65, spec.chart[is74 ? 2 : 3], 0.84);
  addSwell(tWardenBeat, 1.55, spec.chart[is74 ? 6 : 10], 0.90);
  addSwell(T_VICTORY, 1.05, spec.chart[spec.chart.length - 1], 0.72);

  // Subtle soft bell-blooms ONLY on the 4 glowing Ritual Nodes (28.367..29.417s)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 72, 86, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [cL, cR] = renderSoftLiquidChime(m, 0.74, lerp(-0.36, 0.36, idx / 3), rng);
    mixAddStereo(wetDryL, wetDryR, Math.round(tNode * SR), cL, cR, 0.62);
    mixAddStereo(hallSendL, hallSendR, Math.round(tNode * SR), cL, cR, 0.96);
    pitchedEvents.push({ bar: slots.length - 2, step: idx * 3, m, layer: 'ritual_bloom' });
  });

  // Soft impacts at major cuts
  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderSubImpact(midi, 0.85, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.66);
  };
  addImpact(T_SIGIL, 33, 0.40);
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.62);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.50);
  addImpact(tWardenBeat, spec.chart[is74 ? 6 : 10].bassMidi, 0.62);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.72);
  addImpact(T_VICTORY, 33, 0.64);

  // Apply gentle liquid phaser to wetDry keys/vocals & feed into 8-Channel Modulated Shimmer Cathedral!
  highpassStereoInPlace(wetDryL, wetDryR, 240);
  const [wetPhasedL, wetPhasedR] = applyLiquidPhaser(wetDryL, wetDryR, {
    rateHz: 0.22, minHz: 460, maxHz: 3200, feedback: 0.32, wet: 0.36,
  });
  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: spec.hallHp,
    preDelayMs: 32, shimmerMix: spec.hallShimmer, modDepth: 12.0,
  });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    musicL[i] = padL[i] * 0.94 + wetPhasedL[i] * 0.92 + hallL[i] * spec.hallWet;
    musicR[i] = padR[i] * 0.94 + wetPhasedR[i] * 0.92 + hallR[i] * spec.hallWet;
  }

  // ELEMENT 3: CLEAN, UNCLUTTERED, ROLLING BREAKBEAT (EXACT 3-FB MOMENTUM + MODAL SHELLS, ZERO EXTRA JUNK!)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const exactT = st => sl.t0 + st * stepSecBase;
    const ghostT = st => exactT(st) + (st % 2 === 1 ? stepSecBase * (is74 ? 0.12 : 0.06) : 0);

    const emitDrill = (startSt, count, stepInc, pStart, pInc, vStart, vEnd) => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 1;
        const tHit = exactT(startSt + k * stepInc);
        if (tHit >= sl.t0 + sl.dur - 0.008) break;
        const [sL, sR] = synthModalSnare(lerp(vStart, vEnd, u), {
          style: 'jungle_chop', pitchSemis: pStart + k * pInc,
          pan: (k % 2 === 0 ? -1 : 1) * (0.10 + 0.22 * u), rng,
        });
        mixAddStereo(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.90);
        mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tHit * SR), sL, sR, 0.24);
      }
    };

    // Underwater LP-filtered break rise through blackout!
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
        const th = synthThinkShuffle(st % 4 === 2 ? 0.70 : 0.38, { accent: st % 4 === 2, rng });
        mixAdd(subL, subR, Math.round(st * stepSecBase * SR), th, null, 0.60, st % 4 === 2 ? 0.16 : -0.16);
      }
      const lpL = new SVF(420, 1.35), lpR = new SVF(420, 1.35);
      for (let i = 0; i < subL.length; i++) {
        const u = clamp(i / (sl.dur * SR), 0, 1);
        if ((i & 15) === 0) { const c = 420 * Math.pow(13, u * u); lpL.set(c, 1.35); lpR.set(c, 1.35); }
        const env = (0.26 + 0.74 * u) * (u > 0.94 ? clamp((1 - u) / 0.06, 0, 1) : 1);
        subL[i] = lpL.tick(subL[i]) * env;
        subR[i] = lpR.tick(subR[i]) * env;
      }
      mixAddStereo(drumDryL, drumDryR, Math.round(sl.t0 * SR), subL, subR, 0.88);
      continue;
    }

    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') {
      if (sl.role === 'intro_build' && !spec.underwaterIntro) {
        const [aL, aR] = synthReverseAirSuck(0.60, { durSec: 0.22, fc: 6200, rng });
        mixAddStereo(drumDryL, drumDryR, Math.round((sl.t0 + sl.dur - 0.225) * SR), aL, aR, 0.78);
      }
      continue;
    }

    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isNodesBar = sl.role === 'act3_nodes';
    const isEndAct1 = is74 ? (sIdx === 4) : (sIdx === 8);
    const pIdx = sl.actIdx ?? 0;
    const chopVar = (pIdx + (isClimax ? 2 : 0)) % 4;
    const isTurnaround = !is74 && (pIdx % 2 === 1) && !isEndAct1 && !isNodesBar;

    let muteFrom = sl.steps;
    if (isNodesBar) muteFrom = is74 ? 9.5 : 9.8;
    else if (isEndAct1) muteFrom = is74 ? 24.0 : 12.2;
    else if (isTurnaround && isClimax) muteFrom = 12.5;

    let kPat = [], sPat = [], gPat = [];
    if (spec.breakStyle === 'amen_think_44') {
      kPat = chopVar === 0 ? [[0, 1.00, 0], [2, 0.80, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.00, 0], [2, 0.76, 0], [9, 0.72, -0.8], [11, 0.94, 0]]
           : chopVar === 2 ? [[0, 0.98, 0], [3, 0.78, 0], [10, 0.96, 0], [14, 0.76, 1]]
           :                 [[0, 1.00, 0], [2, 0.82, 0], [7, 0.70, 0], [10, 0.96, 0]];
      sPat = chopVar === 0 ? [[4, 1.00, 0], [12, 0.98, 0]]
           : chopVar === 1 ? [[4, 1.00, 0], [10, 0.90, 1.5], [14, 0.96, -0.8]]
           : chopVar === 2 ? [[4, 0.98, 0], [11, 0.94, 2.2], [14, 0.86, 0]]
           :                 [[4, 1.00, 0], [12, 0.94, 0], [15, 0.88, 2.8]];
      gPat = chopVar === 0 ? [[6, 0.36, 1], [7, 0.44, 1.5], [9, 0.36, 0], [15, 0.42, 2]]
           : chopVar === 1 ? [[6, 0.36, 0], [7, 0.44, 1.5], [13, 0.38, 2.5], [15, 0.42, 1]]
           : chopVar === 2 ? [[6, 0.36, 1], [7.5, 0.36, 2.5], [9, 0.36, 1]]
           :                 [[3, 0.32, 1], [6, 0.34, 0], [9, 0.42, 2], [14, 0.40, 1.5]];
    } else if (spec.breakStyle === 'think_44') {
      kPat = chopVar === 0 ? [[0, 1.00, 0], [2, 0.72, 0], [10, 0.96, 0]]
           : chopVar === 1 ? [[0, 1.00, 0], [7, 0.72, 0], [10, 0.94, 0], [14, 0.76, 1]]
           : chopVar === 2 ? [[0, 0.98, 0], [2, 0.76, 0], [9, 0.72, -0.8], [11, 0.94, 0]]
           :                 [[0, 1.00, 0], [6, 0.76, 0], [10, 0.96, 0]];
      sPat = chopVar === 0 ? [[4, 0.98, 1.0], [12, 0.96, 1.0]]
           : chopVar === 1 ? [[4, 0.98, 1.0], [11, 0.90, 2.4], [14, 0.94, 0.5]]
           : chopVar === 2 ? [[4, 1.00, 1.0], [10, 0.88, 2.0], [14, 0.94, 0.0]]
           :                 [[4, 0.98, 1.0], [12, 0.94, 1.0], [15, 0.86, 3.0]];
      gPat = [[5.5, 0.32, 2], [7, 0.42, 2], [9, 0.34, 1], [13.5, 0.36, 2.5], [15, 0.42, 3]];
    } else {
      // Clean uncluttered rolling 7/4 break (zero woodblock/tabla noise!)
      kPat = (pIdx % 2 === 0)
        ? [[0, 1.00, 0], [6, 0.76, -0.4], [10, 0.88, 0], [16, 0.96, 0], [22, 0.80, 0.4]]
        : [[0, 1.00, 0], [3, 0.70, 0.5], [10, 0.88, 0], [16, 0.96, 0], [23, 0.80, 0]];
      sPat = (pIdx % 2 === 0)
        ? [[4, 0.96, 0.5], [12, 0.94, 0.8], [20, 0.98, 0.5], [26, 0.78, 1.8]]
        : [[4, 0.96, 0.5], [11, 0.88, 2.0], [14, 0.86, 0], [20, 0.98, 0.8]];
      gPat = [[7, 0.38, 1.5], [9, 0.34, 1], [15, 0.40, 2], [23, 0.38, 2.2], [25, 0.42, 2.8]];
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
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.04 : 0.94), {
        style: is74 ? 'rimshot' : 'jungle_chop', pitchSemis: p, rng,
      });
      const idx = Math.round(tS * SR);
      mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.92);
      mixAddStereo(drumAmbSendL, drumAmbSendR, idx, sL, sR, 0.24);
      if (isClimax && (st === 4 || st === 12 || st === 20)) {
        const [cL, cR] = synthMultiTapClap(v * 0.48, { tight: true, snapMix: 0.45, rng });
        mixAddStereo(drumDryL, drumDryR, idx, cL, cR, 0.42);
      }
    }
    for (const [st, v, p] of gPat) {
      if (st >= muteFrom) continue;
      const tG = ghostT(st);
      if (tG >= sl.t0 + sl.dur) continue;
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.06 : 0.94), { style: 'ghost', pitchSemis: p, pan: (st % 2 === 0 ? -0.16 : 0.16), rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tG * SR), sL, sR, 0.78);
    }

    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tH = ghostT(st);
      if (tH >= sl.t0 + sl.dur) break;
      const isOff8 = (st % 4 === 2), isOn8 = (st % 4 === 0);
      if (isOff8 || st % 2 === 1) {
        const thVel = isOff8 ? (isClimax ? 0.82 : 0.68) : 0.38;
        if (isOff8) {
          const [shL, shR] = synthOrganicShaker(thVel, { accent: true, pan: 0.20, bright: 1.04, rng });
          mixAddStereo(drumDryL, drumDryR, Math.round(tH * SR), shL, shR, 0.62);
        } else {
          const th = synthThinkShuffle(thVel, { accent: false, rng });
          mixAdd(drumDryL, drumDryR, Math.round(tH * SR), th, null, 0.52, -0.16);
        }
      }
      if ((isClimax || pIdx >= 1) && (isOff8 || isOn8)) {
        const [rdL, rdR] = synthSilkyRide((isOff8 ? 0.76 : 0.40) * (isClimax ? 1.06 : 0.82), { bell: isClimax && st === 0, pan: -0.22, rng });
        mixAddStereo(rideDryL, rideDryR, Math.round(exactT(st) * SR), rdL, rdR, 0.68);
      }
    }

    if (isTurnaround && isClimax) {
      const down = (pIdx === 5);
      emitDrill(12.5, 6, 0.5, down ? 4.5 : 0.5, down ? -0.9 : 0.85, 0.74, 0.98);
    } else if (isTurnaround && !isClimax) {
      emitDrill(14.0, 4, 0.5, 1.0, 0.8, 0.62, 0.86);
    }

    if (isEndAct1) {
      const tEnd = exactT(is74 ? 24.0 : 12.2);
      const [aL, aR] = synthReverseAirSuck(0.60, { durSec: 0.16, fc: 6200, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round((tEnd - 0.164) * SR), aL, aR, 0.76);
      const [sL, sR] = synthModalSnare(0.92, { style: 'jungle_chop', pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEnd * SR), sL, sR, 0.90);
      mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tEnd * SR), sL, sR, 0.52);
    }

    if (isNodesBar) {
      const s0 = is74 ? 9.5 : 9.8;
      emitDrill(s0, 4, 0.5, 0.5, 0.8, 0.76, 0.90);
      emitDrill(s0 + 2.0, 6, 0.375, 2.5, 0.65, 0.86, 1.02);
      if (!is74) emitDrill(14.25, 5, 0.28, 4.8, 0.55, 0.92, 1.08);
    }
  }

  // Snare-choked silky rides (3-FB laser-tight vinyl bounce!)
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
    decay: 0.52, dampHz: 7800, hpHz: 560, preDelayMs: 8, shimmerMix: 0.0, modDepth: 4.5,
  });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = (drumDryL[i] * 0.92 + Math.tanh(drumDryL[i] * 1.46) * 0.16 + drumAmbL[i] * 0.30) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.92 + Math.tanh(drumDryR[i] * 1.46) * 0.16 + drumAmbR[i] * 0.30) * spec.drumGain;
  }

  // White-hot sidechained Heaven Wash in Act III Double-Drop!
  if (spec.heavenWash) {
    const startIdx = Math.round(T_DROP2 * SR), endIdx = Math.round(T_VICTORY * SR);
    const hpL = new SVF(5400, 0.72), hpR = new SVF(5800, 0.72);
    const lpL = new SVF(13800, 0.707), lpR = new SVF(13800, 0.707);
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

  // ELEMENT 2: CLEAN FOCUSED GLIDING 808 SUB-BASS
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
    let targetMidi = ch.bassMidi, glideSec = 0.030;
    if (!is74 && (sl.actIdx % 2 === 1) && stepF >= 13.5 && stepF < 15.2 && sIdx !== 8 && sIdx !== 18) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.045;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.046;
    }
    const phrasePulse = is74
      ? (stepF < 15.5 ? Math.exp(-stepF * 0.055) : Math.exp(-(stepF - 15.5) * 0.075))
      : Math.exp(-(stepF % 8) * 0.075);
    return { targetMidi, glideSec, gate: (0.64 + 0.40 * phrasePulse) * (isClimax ? 1.06 : 0.94), gain: spec.subWeight, drive: isClimax ? 0.54 : 0.32 };
  };
  const [subL, subR] = renderFocusedSub(N, timeChord, bassState);

  // Smooth Breathing Sidechain Pump (makes the liquid wet ocean breathe effortlessly with the break!)
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.145 * SR), relS = Math.round(0.082 * SR), atk = Math.round(0.0025 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.052 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.44 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.68 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.026 * SR))));
    }
  }
  for (const ts of mainSnareTimes) {
    const sIdx = Math.round(ts * SR), rel = Math.round(0.070 * SR), atk = Math.round(0.002 * SR);
    for (let i = 0; i < rel; i++) {
      const idx = sIdx + i; if (idx >= N) break;
      const env = i < atk ? i / atk : Math.exp(-(i - atk) / (0.024 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.26 * env);
    }
  }

  // Master Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    const width = (t >= T_BASTION && t < spec.tInhale) ? 1.16
      : (t >= T_DROP2 && t < T_VICTORY) ? 1.12
      : (t >= T_VICTORY) ? 1.18
      : 1.06;

    const macroGain = t < T_DROP1 ? lerp(0.84, 0.98, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.66
      : t < T_DROP2 ? lerp(0.68, 1.08, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.16
      : 0.98;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    mixL[i] = (mid + side) * macroGain * outroGain;
    mixR[i] = (mid - side) * macroGain * outroGain;
  }

  // Silky Balanced Master EQ + Transparent O(N) Lookahead Limiter
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));

  applyCrystalMasterEQ(trimL, trimR, {
    hpHz: 28,
    mudCutDb: -3.2,
    presenceBoostDb: 1.4,
    airBoostDb: 2.2,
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
  const ids = vArg === 'all' ? ['k1', 'k2', 'k3', 'k4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderLiquidVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
