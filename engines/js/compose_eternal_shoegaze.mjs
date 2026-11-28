#!/usr/bin/env node
// Shoegaze / Dream-Pop x Liquid D&B Trailer Composer — Inspired by Vitesse X "Eternal" (Candidates L1..L4)
// Captures the exact warm, focused, truly WET emotional rush of "Eternal":
//   - Physical 6-String Strummed Shoegaze Dream-Guitar Wall (`renderShoegazeGuitarStrum` + tube-fuzz +
//     guitar speaker cab EQ + Jazzmaster pitch-glide vibrato + Roland JC-120 stereo chorus + 8-ch Shimmer Hall!)
//   - Breathy, Whispered, Reverb-Drenched Dream-Pop Vocal Haze (`renderDreamPopVocal`)
//   - Bubbling Soft Acid-Dream Synth Ripple in the Dark Bastion Lull (matching Eternal's 3:18 lull-to-drop!)
//   - Warm Driving Melodic Electric/Reese Bass (`Sub ~-3.3dB, Bass 80-180Hz ~-8.8dB` — massive on phone speakers!)
//   - Crisp, Driving, Effortless Liquid D&B / Shoegaze Breakbeat (zero quirky stumbling, pure forward euphoria!)
//
// Four Focused Shoegaze x Liquid D&B Variants:
//   L1: Eternal Horizon (Shoegaze Wall + Liquid D&B)  (154.5 BPM 4/4 — Intimate guitar/vocal intro -> massive shoegaze D&B drop)
//   L2: Sunlit Static (Bright 12-String Dream-Pop)    (154.5 BPM 4/4 — Airier luminous chorus guitars + delayed-tonic euphoria)
//   L3: Velvet Blur (MBV Glide-Fuzz x Breakcore)      (154.5 BPM 4/4 — Deeper pitch-glide fuzz wall, Dm9->Am9/C->Bbmaj7#11 -> Amen drop)
//   L4: Infinite Drift in 7/4 (Shoegaze x 7/4 Flow)   (135.2 BPM 7/4 — Eternal's warm guitar wall & vocal haze in relaxed 7/4 pacing)
//
// Usage:
//   node tools/music/compose_eternal_shoegaze.mjs --variant all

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

// Grid B: 154.5 BPM in driving Liquid D&B 4/4 (16 steps = 1.5534s, 2 bars = 3.1068s)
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

// ---------------------------------------------------------------- SHOEGAZE / DREAM-POP SYNTHESIS ENGINE ("ETERNAL" DNA!)

// 1. SINGLE JAZZMASTER NECK-PICKUP STRING (Warm felt-pick excitation, zero metallic ping, exact Thiran pitch tuning)
function renderElectricGuitarString(midi, durSec, vel = 0.80, {
  brightness = 0.68, pickPos = 0.22, rng,
} = {}) {
  const f0 = mtof(midi);
  const N = Math.round(durSec * SR);
  const out = new Float32Array(N);
  const dampAlpha = clamp(0.18 + 0.30 * (1 - clamp(brightness, 0, 1)), 0.12, 0.48);
  const totalDelay = SR / clamp(f0, 55, SR * 0.35) - dampAlpha;
  const dInt = Math.max(2, Math.floor(totalDelay - 0.5));
  const frac = clamp(totalDelay - dInt, 0.15, 1.85);
  const apCoeff = (1 - frac) / (1 + frac);
  const buf = new Float32Array(dInt);

  // Warm neck-pickup Jazzmaster excitation (smooth fundamental-rich body, zero metallic harp snap!)
  const excLP = new SVF(clamp(1050 + 2100 * brightness * vel, 900, 3600), 0.68);
  const combOff = Math.max(1, Math.round(dInt * pickPos));
  const tmp = new Float32Array(dInt);
  for (let k = 0; k < dInt; k++) tmp[k] = excLP.tick((rng() * 2 - 1) * 0.62 + Math.sin(TAU * k / dInt) * 0.58);
  for (let k = 0; k < dInt; k++) buf[k] = tmp[k] - tmp[(k + combOff) % dInt] * 0.52;

  const cycles = Math.max(1, durSec * 1.25 * f0);
  const gLoop = clamp(Math.pow(0.018, 1 / cycles), 0.945, 0.9994);
  let idx = 0, apState = 0, prevX = 0;
  const atkN = Math.round(0.016 * SR); // Soft 16ms felt strum bloom removes all synthetic KS click!

  for (let i = 0; i < N; i++) {
    const x = buf[idx];
    const lp = x * (1 - dampAlpha) + prevX * dampAlpha;
    prevX = x;
    const apOut = apCoeff * lp + apState;
    apState = lp - apCoeff * apOut;
    buf[idx] = apOut * gLoop;
    if (++idx >= dInt) idx = 0;
    const atk = i < atkN ? (i / atkN) : 1.0;
    const endFade = i > N - 1100 ? (N - i) / 1100 : 1.0;
    out[i] = apOut * vel * atk * endFade;
  }
  return out;
}

// 1b. SUSTAINED VELVET SHOEGAZE POWER-CHORD BED (Glues strummed guitars into a continuous liquid wall of sound!)
function emitVelvetShoegazeBed(dstL, dstR, chord, startSec, durSec, {
  vel = 0.78, gain = 0.52, attackSec = 0.14, releaseSec = 0.45, rng,
} = {}) {
  const voicing = chord.voicing.map(m => (m < 50 ? m + 12 : m));
  const N = Math.round((durSec + releaseSec) * SR);
  const stIdx = Math.round(startSec * SR);
  const maxN = dstL.length;
  const sc = (gain * vel) / Math.sqrt(voicing.length);

  for (let v = 0; v < voicing.length; v++) {
    const f0 = mtof(voicing[v]);
    // 3 warm detuned analog oscillators per chord voice (mono-centered warmth + gentle stereo bloom!)
    const dets = [-0.0045, 0.0, 0.0048];
    const pans = [-0.26, 0.0, 0.26];
    for (let o = 0; o < 3; o++) {
      let ph = rng();
      const dt = (f0 * (1 + dets[o])) / SR;
      const [pL, pR] = panGains(pans[o]);
      const lp = new SVF(clamp(f0 * 3.8 + 750, 950, 2900), 0.72);
      for (let i = 0; i < N; i++) {
        const k = stIdx + i;
        if (k < 0 || k >= maxN) continue;
        const t = i / SR;
        const atk = t < attackSec ? (t / attackSec) : 1.0;
        const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / releaseSec) : 1.0;
        const env = atk * rel * rel;
        ph = (ph + dt) % 1;
        const saw = (2 * ph - 1) - polyblep(ph, dt);
        const tri = 1 - 4 * Math.abs(ph - 0.5);
        const y = lp.tick(saw * 0.62 + tri * 0.38) * env * sc * 0.36;
        dstL[k] += y * pL;
        dstR[k] += y * pR;
      }
    }
  }
}

// 2. STRUMMED 6-STRING SHOEGAZE CHORD (Mono-safe double-tracked stereo guitars!)
function emitShoegazeGuitarStrum(dstL, dstR, chord, startSec, durSec, {
  dir = 1, vel = 0.80, strumMs = 26, twelveString = false, brightness = 0.68, gain = 0.52, rng,
} = {}) {
  const baseVoicing = chord.voicing.map(m => (m < 52 ? m + 12 : m));
  const strings = [...baseVoicing];
  const topAdd = baseVoicing[1] + 12;
  if (topAdd <= 79 && !strings.includes(topAdd)) strings.push(topAdd);
  if (twelveString) {
    const sh12 = baseVoicing[0] + 12;
    if (sh12 <= 77 && !strings.includes(sh12)) strings.push(sh12);
  }
  strings.sort((a, b) => a - b);
  const seq = dir >= 0 ? strings : [...strings].reverse();

  // Tighter, phone-speaker-safe double-tracked guitars (±0.34 pan instead of wide phase-canceling ±0.58!)
  for (let side = 0; side < 2; side++) {
    const pan = side === 0 ? -0.34 : 0.34;
    const [gL, gR] = panGains(pan);
    const sideOffset = side === 1 ? (0.006 + rng() * 0.005) : 0;
    for (let s = 0; s < seq.length; s++) {
      const tStr = startSec + sideOffset + (s / Math.max(1, seq.length - 1)) * (strumMs / 1000);
      const detuneMidi = seq[s] + (side === 1 ? 0.045 : -0.038) + (rng() - 0.5) * 0.025;
      const strBuf = renderElectricGuitarString(detuneMidi, durSec, vel * (0.76 + 0.24 * (s / seq.length)), {
        brightness: brightness * (side === 1 ? 1.03 : 0.97),
        pickPos: 0.20 + 0.06 * (s / seq.length),
        rng,
      });
      const stIdx = Math.round(tStr * SR);
      const maxN = dstL.length;
      const sc = (gain / Math.sqrt(seq.length)) * 0.82;
      for (let i = 0; i < strBuf.length; i++) {
        const k = stIdx + i;
        if (k < 0 || k >= maxN) continue;
        dstL[k] += strBuf[i] * sc * gL;
        dstR[k] += strBuf[i] * sc * gR;
      }
    }
  }
}

// 3. AUTHENTIC SHOEGAZE REVERB-INTO-FUZZ + SILKY 2x12 GUITAR CABINET + JAZZMASTER GLIDE + JC-120 CHORUS!
// Pre-fuzz room smear melts strums & velvet pad into ONE creamy, warm, swirling Slowdive / Vitesse X wall!
function processShoegazeAmpChain(inL, inR, {
  fuzzDrive = 2.2, cabTopHz = 3800, glideDepth = 0.95, chorusWet = 0.42,
} = {}) {
  const N = inL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);

  // Pre-Fuzz Early-Reflection Shoegaze Smear (4 prime-length cross-coupled room taps BEFORE tube saturation!)
  const d1 = 1093, d2 = 1627, d3 = 2389, d4 = 3251;
  const r1 = new Float32Array(d1), r2 = new Float32Array(d2), r3 = new Float32Array(d3), r4 = new Float32Array(d4);
  let p1 = 0, p2 = 0, p3 = 0, p4 = 0;
  const smearLpL = new SVF(3600, 0.707), smearLpR = new SVF(3600, 0.707);

  // Subtle Jazzmaster tremolo-arm pitch-glide buffer
  const bufLen = 2048, mask = bufLen - 1;
  const gBufL = new Float32Array(bufLen), gBufR = new Float32Array(bufLen);
  let wr = 0;

  // Silky Warm 2x12 Guitar Cab EQ (warm wooden 600Hz body + smooth sunlit presence, zero digital harshness!)
  const preHPL = new Biquad('highpass', 220, 0.707), preHPR = new Biquad('highpass', 220, 0.707);
  const cabBodyL = new Biquad('peaking', 650, 0.85, 1.2), cabBodyR = new Biquad('peaking', 650, 0.85, 1.2);
  const cabNotchL = new Biquad('peaking', 2500, 0.90, 0.8), cabNotchR = new Biquad('peaking', 2500, 0.90, 0.8);
  const cabLp1L = new SVF(cabTopHz, 0.74), cabLp2L = new SVF(cabTopHz * 1.15, 0.707);
  const cabLp1R = new SVF(cabTopHz * 1.02, 0.74), cabLp2R = new SVF(cabTopHz * 1.17, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const rawL = preHPL.tick(inL[i]);
    const rawR = preHPR.tick(inR[i]);

    // Pre-fuzz diffused shoegaze room bloom
    const t1 = r1[p1], t2 = r2[p2], t3 = r3[p3], t4 = r4[p4];
    r1[p1] = rawL + t3 * 0.42;
    r2[p2] = rawR + t4 * 0.42;
    r3[p3] = rawR * 0.7 + t1 * 0.40;
    r4[p4] = rawL * 0.7 + t2 * 0.40;
    if (++p1 >= d1) p1 = 0; if (++p2 >= d2) p2 = 0;
    if (++p3 >= d3) p3 = 0; if (++p4 >= d4) p4 = 0;

    const smL = rawL * 0.74 + smearLpL.tick((t1 + t2 * 0.7 + t4 * 0.5) * 0.28);
    const smR = rawR * 0.74 + smearLpR.tick((t2 + t1 * 0.7 + t3 * 0.5) * 0.28);

    // Creamy asymmetric tube-amp / shoegaze fuzz (warm velvety bloom!)
    const drvL = Math.tanh(smL * fuzzDrive + 0.06 * smL * smL) - 0.06 * smL * smL * 0.18;
    const drvR = Math.tanh(smR * fuzzDrive + 0.06 * smR * smR) - 0.06 * smR * smR * 0.18;

    // Silky 2x12 Cabinet smoothing
    const cL = cabLp2L.tick(cabLp1L.tick(cabNotchL.tick(cabBodyL.tick(drvL))));
    const cR = cabLp2R.tick(cabLp1R.tick(cabNotchR.tick(cabBodyR.tick(drvR))));

    // Gentle Jazzmaster vibrato-arm sway (tightly phase-aligned L/R for strong mono sum!)
    gBufL[wr] = cL; gBufR[wr] = cR;
    const dL = 64 + 13 * glideDepth * Math.sin(TAU * 0.58 * t);
    const dR = 64 + 13 * glideDepth * Math.sin(TAU * 0.58 * t + 0.32);
    const readF = (buf, d) => {
      const rp = wr - d; const i0 = Math.floor(rp) & mask, i1 = (i0 + 1) & mask, f = rp - Math.floor(rp);
      return buf[i0] * (1 - f) + buf[i1] * f;
    };
    outL[i] = readF(gBufL, dL);
    outR[i] = readF(gBufR, dR);
    wr = (wr + 1) & mask;
  }

  // Mono-safe Roland JC-120 Stereo Shoegaze Chorus!
  return applyAnalogChorus(outL, outR, { rateHz: 0.42, depthMs: 2.8, baseDelayMs: 9.5, wet: chorusWet });
}

// 3b. WHISPERED AIR-KISSED DREAM-POP VOCAL HAZE (Soft, breathy, reverb-melted angel voice — zero GM synth choir!)
function renderDreamPopWhisperVocal(midi, durSec, vel = 0.76, {
  vowelStart = 'oo', vowelEnd = 'ah', pan = 0, attackSec = 0.34, releaseSec = 1.15, rng,
} = {}) {
  const [vL, vR] = renderLushVocalNote(midi, durSec, vel, {
    vowelStart, vowelEnd, pan: pan * 0.65, attackSec, releaseSec, rng,
  });
  const N = vL.length;
  const lpL = new SVF(2850, 0.68), lpR = new SVF(2850, 0.68);
  const hpL = new Biquad('highpass', 360, 0.707), hpR = new Biquad('highpass', 360, 0.707);
  const airBP = new SVF(3600, 1.4);
  const [pL, pR] = panGains(pan * 0.5);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = t < attackSec ? (t / attackSec) : 1.0;
    const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / releaseSec) : 1.0;
    const breathEnv = atk * rel * rel;
    const w = rng() * 2 - 1;
    pink = 0.65 * pink + 0.35 * w;
    airBP.tick(pink);
    const breath = airBP.bp * breathEnv * vel * 0.085;
    vL[i] = hpL.tick(lpL.tick(vL[i])) * 0.88 + breath * pL;
    vR[i] = hpR.tick(lpR.tick(vR[i])) * 0.88 + breath * pR;
  }
  return [vL, vR];
}

// 4. BUBBLING SOFT ACID-DREAM LULL RIPPLE (Matching Eternal's 3:18 lull-to-drop synth pulse!)
function renderBubblySynthNote(midi, durSec, vel = 0.70, { pan = 0, bright = 1.0, rng } = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + 0.18) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let ph1 = rng(), ph2 = rng();
  const lp = new SVF(1800, 2.2); // Soft resonant liquid bubble!
  const hp = new Biquad('highpass', 320, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.008) * Math.exp(-t / Math.max(0.06, durSec * 0.62));
    if ((i & 15) === 0) {
      lp.set(clamp((620 + 2800 * Math.exp(-t / 0.085)) * bright, 400, 6200), 2.1);
    }
    const dt1 = f0 / SR, dt2 = (f0 * 1.003) / SR;
    ph1 = (ph1 + dt1) % 1; ph2 = (ph2 + dt2) % 1;
    const s1 = (2 * ph1 - 1) - polyblep(ph1, dt1);
    const s2 = (2 * ph2 - 1) - polyblep(ph2, dt2);
    const y = hp.tick(lp.tick((s1 + s2) * 0.36)) * env * vel * 0.68;
    outL[i] = y * pL; outR[i] = y * pR;
  }
  return [outL, outR];
}

// 5. WARM DRIVING SHOEGAZE ELECTRIC-MEETS-REESE BASS (HUGE body in 50-240 Hz, audible on phone speakers!)
function renderShoegazeBass(N, timeChordFn, bassStateFn) {
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let ph = 0, ph2 = 0.3, curMidi = timeChordFn(0).bassMidi;
  const lp = new SVF(320, 0.85);
  const bodyPeak = new Biquad('peaking', 128, 1.0, 3.2); // Matches Eternal's -9.1dB 80-180Hz punch!
  const hp = new Biquad('highpass', 32, 0.707);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const ch = timeChordFn(t);
    const st = bassStateFn(t, ch);
    const alpha = 1 - Math.exp(-1 / (Math.max(0.008, st.glideSec) * SR));
    curMidi += (st.targetMidi - curMidi) * alpha;
    const f = mtof(curMidi);
    const dt = f / SR;
    ph = (ph + dt) % 1;
    ph2 = (ph2 + dt * 1.003) % 1;
    // Pure sub sine + rich 2nd-harmonic P-bass / warm saw body (massive on both phones & subs!)
    const sub = Math.sin(TAU * ph);
    const harm2 = Math.sin(TAU * 2 * ph) * 0.34;
    const saw = ((2 * ph - 1) - polyblep(ph, dt)) * 0.5 + ((2 * ph2 - 1) - polyblep(ph2, dt * 1.003)) * 0.5;
    const raw = sub * 0.70 + harm2 + saw * (0.34 + 0.28 * st.drive);
    if ((i & 31) === 0) lp.set(220 + 280 * st.drive, 0.84);
    const y = bodyPeak.tick(hp.tick(lp.tick(Math.tanh(raw * (1.36 + 0.70 * st.drive))))) * st.gate * st.gain;
    outL[i] = y; outR[i] = y;
  }
  return [outL, outR];
}

// 6. SOFT BREATHY SHOEGAZE REVERSE SWELL
function renderShoegazeReverseSwell(chord, durSec = 1.5, gain = 0.82, rng) {
  const revN = Math.round((durSec + 0.45) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  emitShoegazeGuitarStrum(dryL, dryR, chord, 0.0, 0.95, { dir: 1, vel: 0.85, strumMs: 22, gain: 0.80, rng });
  const [vL, vR] = renderLushVocalNote(chord.voicing[chord.voicing.length - 1] + 12, 0.65, 0.82, { vowelStart: 'oo', vowelEnd: 'ah', attackSec: 0.06, releaseSec: 0.90, rng });
  mixAddStereo(dryL, dryR, 0, vL, vR, 0.65);
  const [ampL, ampR] = processShoegazeAmpChain(dryL, dryR, { fuzzDrive: 2.2, cabTopHz: 4600, glideDepth: 0.8, chorusWet: 0.5 });
  const [wetL, wetR] = renderLushShimmerHall(ampL, ampR, { decay: 0.90, dampHz: 6800, hpHz: 320, preDelayMs: 10, shimmerMix: 0.30, modDepth: 11.0 });
  const outN = Math.round(durSec * SR);
  const outL = new Float32Array(outN), outR = new Float32Array(outN);
  for (let i = 0; i < outN; i++) {
    const u = i / outN;
    const srcIdx = Math.min(revN - 1, outN - 1 - i + Math.round(0.08 * SR));
    const env = Math.pow(u, 2.2) * (u > 0.96 ? clamp((1 - u) / 0.04, 0, 1) : 1.0);
    outL[i] = wetL[srcIdx] * env * gain;
    outR[i] = wetR[srcIdx] * env * gain;
  }
  return [outL, outR];
}

// 7. Tight Driving Liquid D&B Shaker/Break Shuffle
function synthDnbShuffle(vel = 0.65, { accent = false, rng } = {}) {
  const N = Math.round((accent ? 0.052 : 0.032) * SR);
  const out = new Float32Array(N);
  const bp1 = new SVF(4200, 1.6), bp2 = new SVF(8200, 1.4), hp = new SVF(2400, 0.707);
  let pink = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const w = rng() * 2 - 1;
    pink = 0.45 * pink + 0.55 * w;
    bp1.tick(pink); bp2.tick(0.38 * pink + 0.62 * w);
    hp.tick(bp1.bp * 0.58 + bp2.bp * 0.96);
    const env = Math.min(1, t / 0.0007) * Math.exp(-t / (accent ? 0.017 : 0.0095));
    out[i] = Math.tanh(hp.hp * 1.32) * env * vel * 0.54;
  }
  return out;
}

function renderCleanBoom(midi = 33, durSec = 0.85, vel = 0.52, rng) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fBase = mtof(midi);
  let ph = 0;
  const airBP = new SVF(2400, 1.1);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = fBase * (1 + 0.82 * Math.exp(-t / 0.030));
    ph += (TAU * f) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.24) * (1 - Math.exp(-t / 0.0018));
    const air = airBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.044) * 0.34;
    const mono = Math.tanh((sub + air) * 1.16) * vel * 0.64;
    outL[i] = mono; outR[i] = mono;
  }
  return [outL, outR];
}

// Silky Analog Tape Shoegaze Mastering EQ (targets Vitesse X "Eternal": LoM -7.6, Mid -8.3, Pres -13.1, Air -14.7!)
function applyShoegazeMasterEQ(L, R) {
  const hpL = new Biquad('highpass', 30, 0.707), hpR = new Biquad('highpass', 30, 0.707);
  const mudL = new Biquad('peaking', 270, 0.85, -2.6), mudR = new Biquad('peaking', 270, 0.85, -2.6);
  const presL = new Biquad('peaking', 2700, 0.75, 1.5), presR = new Biquad('peaking', 2700, 0.75, 1.5);
  const airL = new Biquad('highshelf', 7500, 0.70, -1.2), airR = new Biquad('highshelf', 7500, 0.70, -1.2);
  for (let i = 0; i < L.length; i++) {
    L[i] = airL.tick(presL.tick(mudL.tick(hpL.tick(L[i]))));
    R[i] = airR.tick(presR.tick(mudR.tick(hpR.tick(R[i]))));
  }
}

function highpassStereoInPlace(L, R, fcHz) {
  const hpL = new Biquad('highpass', fcHz, 0.707);
  const hpR = new Biquad('highpass', fcHz, 0.707);
  for (let i = 0; i < L.length; i++) { L[i] = hpL.tick(L[i]); R[i] = hpR.tick(R[i]); }
}

// ---------------------------------------------------------------- FOUR VITESSE X "ETERNAL" INSPIRED VARIANTS (L1..L4)

function buildSpec(vId) {
  if (vId === 'l1') {
    // L1 — ETERNAL HORIZON (PURE VITESSE X SHOEGAZE WALL + LIQUID D&B, 154.5 BPM 4/4)
    // Intimate strummed dream-guitar & breathy vocal opening -> explosive Flash #1 shoegaze D&B wall-of-sound!
    // Bittersweet skyward chords: Fmaj9 -> Gadd9 -> Am9 | Beatless Bastion Bbmaj7#11 -> E7sus4 w/ bubbling synth ripple | Fmaj9 -> Gadd9 -> Abmaj7 -> Fm(maj7) -> E7sus4 -> Am9!
    const chart = buildHarmonicChart([
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      // Act I: Pure radiant shoegaze euphoria!
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
      // Dark Bastion Lull (matching Eternal's 3:18 floating lull + bubbling synth ripple -> drum build!)
      makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      // Act III Double-Drop: Wall-of-Sound Shoegaze x Liquid D&B Ecstasy!
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 74, voices: 4 });

    return {
      id: 'l1',
      filename: 'candidate_l1.wav',
      title: 'L1 — Eternal Horizon (Shoegaze Wall + Liquid D&B)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 12101,
      chart,
      fuzzDrive: 2.25,
      cabTopHz: 4300,
      glideDepth: 0.90,
      twelveString: false,
      guitarGain: 1.10,
      vocalGain: 0.82,
      lullRippleGain: 0.68,
      subWeight: 0.36, // Matches Eternal's -3.3dB sub / -9.1dB bass balance!
      drumGain: 0.96,
      breakStyle: 'liquid_dnb_44',
      hallDecay: 0.90,
      hallDamp: 5400,
      hallHp: 320,
      hallShimmer: 0.14,
      hallWet: 0.68,
    };
  }

  if (vId === 'l2') {
    // L2 — SUNLIT STATIC (BRIGHT 12-STRING DREAM-POP + DELAYED-TONIC EUPHORIA, 154.5 BPM 4/4)
    // Shimmering 12-string Slowdive x Vitesse X chorus guitars + airy high vocal haze + first Am9 on Victory!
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
    ], { lo: 50, hi: 74, voices: 4 });

    return {
      id: 'l2',
      filename: 'candidate_l2.wav',
      title: 'L2 — Sunlit Static (12-String Dream-Pop D&B)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 12202,
      chart,
      fuzzDrive: 1.80, // Cleaner shimmering chorus-glaze 12-string guitars!
      cabTopHz: 4750,
      glideDepth: 0.72,
      twelveString: true,
      guitarGain: 1.10,
      vocalGain: 0.86,
      lullRippleGain: 0.72,
      subWeight: 0.36,
      drumGain: 0.94,
      breakStyle: 'liquid_dnb_44',
      hallDecay: 0.91,
      hallDamp: 5800,
      hallHp: 320,
      hallShimmer: 0.18,
      hallWet: 0.70,
    };
  }

  if (vId === 'l3') {
    // L3 — VELVET BLUR (HEAVIER MBV GLIDE-FUZZ x AMEN BREAKCORE HEAVEN, 154.5 BPM 4/4)
    // Mysterious descending lament Act I (Dm9 -> Am9/C -> Bbmaj7#11) drenched in heavy Jazzmaster pitch-glide fuzz,
    // collapsing into glowing Fmaj7#11 -> E7b9 lull, then detonating into Amen-driven shoegaze heaven!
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
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('F',  'maj9',     { label: 'Fmaj9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('G',  'add9',     { label: 'Gadd9' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
      makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
      makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
      makeChord('A',  'min9',     { label: 'Am9' }),
    ], { lo: 50, hi: 74, voices: 4 });

    return {
      id: 'l3',
      filename: 'candidate_l3.wav',
      title: 'L3 — Velvet Blur (MBV Glide-Fuzz x Amen Heaven)',
      grid: '4/4',
      bpm: BPM_44,
      meter: '4/4',
      slots: SLOTS_44,
      tInhale: T_INHALE_44,
      seed: 12303,
      chart,
      fuzzDrive: 2.90, // Lush dreamy My Bloody Valentine creamy fuzz wall!
      cabTopHz: 3950,
      glideDepth: 1.38, // Sweeping Jazzmaster tremolo-arm pitch sway!
      twelveString: false,
      guitarGain: 1.12,
      vocalGain: 0.84,
      lullRippleGain: 0.66,
      subWeight: 0.38,
      drumGain: 0.98,
      breakStyle: 'amen_dnb_44',
      hallDecay: 0.91,
      hallDamp: 5000,
      hallHp: 320,
      hallShimmer: 0.14,
      hallWet: 0.70,
    };
  }

  // L4 — INFINITE DRIFT IN 7/4 (SHOEGAZE DREAM-POP WALL x RELAXED 7/4 FLOW, 135.2 BPM 7/4)
  // Eternal's warm strummed guitar wall & breathy vocal haze riding our relaxed 7/4 groove + weeping Bastion cello!
  const chart = buildHarmonicChart([
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('E',  'min9',     { mode: 'dorian', label: 'Em9' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
    makeChord('Bb', 'maj7s11',  { mode: 'phrygian', label: 'Bbmaj7#11' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('F',  'maj9',     { label: 'Fmaj9' }),
    makeChord('G',  'add9',     { label: 'Gadd9' }),
    makeChord('Ab', 'maj7',     { label: 'Abmaj7' }),
    makeChord('F',  'minMaj7',  { mode: 'harmonic_minor', label: 'Fm(maj7)' }),
    makeChord('E',  'dom7sus4', { label: 'E7sus4' }),
    makeChord('A',  'min9',     { label: 'Am9' }),
  ], { lo: 50, hi: 74, voices: 4 });

  return {
    id: 'l4',
    filename: 'candidate_l4.wav',
    title: 'L4 — Infinite Drift in 7/4 (Shoegaze Dream-Pop)',
    grid: '7/4',
    bpm: BPM_74,
    meter: '7/4',
    slots: SLOTS_74,
    tInhale: T_INHALE_74,
    seed: 12404,
    chart,
    fuzzDrive: 2.15,
    cabTopHz: 4250,
    glideDepth: 1.00,
    twelveString: true,
    guitarGain: 1.10,
    vocalGain: 0.82,
    lullRippleGain: 0.68,
    bastionCello: true,
    subWeight: 0.36,
    drumGain: 0.94,
    breakStyle: 'driving_74',
    hallDecay: 0.90,
    hallDamp: 5400,
    hallHp: 320,
    hallShimmer: 0.15,
    hallWet: 0.68,
  };
}

// ---------------------------------------------------------------- SHOEGAZE x LIQUID D&B RENDER ENGINE

function renderEternalVariant(spec, outPath) {
  const rng = mulberry(spec.seed);
  const slots = spec.slots;
  const is74 = spec.grid === '7/4';
  const stepSecBase = is74 ? STEP_74 : STEP_44;
  const beatSec = is74 ? BEAT_74 : (BAR_44 / 4);
  const tWardenBeat = T_DROP2 - beatSec;

  const targetN = Math.round(TARGET_DURATION * SR);
  const N = targetN + Math.round(2.4 * SR);

  const gtrRawL = new Float32Array(N), gtrRawR = new Float32Array(N);
  const voxDryL = new Float32Array(N), voxDryR = new Float32Array(N);
  const ripDryL = new Float32Array(N), ripDryR = new Float32Array(N);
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

  // 1. STRUMMED SHOEGAZE DREAM-GUITAR WALL + BREATHY DREAM-POP VOCAL HAZE + LULL BUBBLE RIPPLE!
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const ch = spec.chart[sIdx];
    const tonesHigh = chordTonesInRange(ch, 69, 84, true);
    const isAct1 = sl.role === 'act1';
    const isAct3 = sl.role === 'act3' || sl.role === 'act3_nodes';
    const isBastionFloat = sl.role === 'bastion_float';
    const isBastionInhale = sl.role === 'bastion_inhale';
    const isOutro = sl.role === 'outro';
    const isIntro = sl.role === 'void' || sl.role === 'intro_pre' || sl.role === 'intro_build';

    // A) SEAMLESS VELVET SHOEGAZE GUITAR WALL (Strummed Jazzmaster + Sustained Velvet Bed routed TOGETHER into Pre-Fuzz Reverb + Tube Amp!)
    if (sl.role === 'void') {
      // Eternal-style intimate warm guitar bloom right at 0.25s!
      emitVelvetShoegazeBed(gtrRawL, gtrRawR, ch, 0.15, sl.dur + 0.35, { vel: 0.56, gain: 0.48, attackSec: 0.38, releaseSec: 0.55, rng });
      emitShoegazeGuitarStrum(gtrRawL, gtrRawR, ch, 0.25, 2.2, {
        dir: 1, vel: 0.62, strumMs: 36, twelveString: spec.twelveString, brightness: 0.62, gain: 0.46, rng,
      });
    } else if (sl.role === 'intro_pre' || sl.role === 'intro_build') {
      emitVelvetShoegazeBed(gtrRawL, gtrRawR, ch, sl.t0, sl.dur + 0.15, {
        vel: sl.role === 'intro_build' ? 0.78 : 0.64, gain: 0.56, attackSec: 0.18, releaseSec: 0.40, rng,
      });
      emitShoegazeGuitarStrum(gtrRawL, gtrRawR, ch, sl.t0, 1.9, {
        dir: 1, vel: sl.role === 'intro_build' ? 0.76 : 0.66, strumMs: 32, twelveString: spec.twelveString, brightness: 0.68, gain: 0.48, rng,
      });
    } else if (isAct1 || isAct3) {
      // Seamless sustained shoegaze wall + gentle slow breathing guitar strums (ZERO choppy synth-pluckiness!)
      emitVelvetShoegazeBed(gtrRawL, gtrRawR, ch, sl.t0, sl.dur + 0.08, {
        vel: isAct3 ? 0.96 : 0.84, gain: isAct3 ? 0.68 : 0.60, attackSec: 0.08, releaseSec: 0.32, rng,
      });
      const strumSteps = is74 ? [0, 16] : [0, 8];
      strumSteps.forEach((st, idx) => {
        const tS = sl.t0 + st * stepSecBase;
        if (tS >= sl.t0 + sl.dur - 0.05) return;
        const isMain = (st === 0);
        emitShoegazeGuitarStrum(gtrRawL, gtrRawR, ch, tS, isMain ? 1.65 : 1.05, {
          dir: idx % 2 === 0 ? 1 : -1,
          vel: (isMain ? 0.82 : 0.60) * (isAct3 ? 1.04 : 0.92),
          strumMs: isMain ? 28 : 22,
          twelveString: spec.twelveString,
          brightness: isAct3 ? 0.74 : 0.66,
          gain: isAct3 ? 0.50 : 0.44,
          rng,
        });
      });
      ch.voicing.forEach(m => pitchedEvents.push({ bar: sIdx, step: 0, m, layer: 'shoegaze_gtr' }));
    } else if (isBastionFloat) {
      // Eternal 3:18-style hushed dreamy guitar float into wide open space!
      emitVelvetShoegazeBed(gtrRawL, gtrRawR, ch, sl.t0, sl.dur * 0.85, { vel: 0.46, gain: 0.40, attackSec: 0.24, releaseSec: 0.75, rng });
      emitShoegazeGuitarStrum(gtrRawL, gtrRawR, ch, sl.t0 + 0.02, 2.3, {
        dir: 1, vel: 0.58, strumMs: 40, twelveString: true, brightness: 0.62, gain: 0.44, rng,
      });
    } else if (isBastionInhale) {
      // Rising creamy shoegaze wall swelling straight into the Warden shatter!
      emitVelvetShoegazeBed(gtrRawL, gtrRawR, ch, sl.t0, sl.dur + 0.12, { vel: 0.78, gain: 0.58, attackSec: 0.22, releaseSec: 0.35, rng });
      emitShoegazeGuitarStrum(gtrRawL, gtrRawR, ch, sl.t0, 1.5, {
        dir: 1, vel: 0.72, strumMs: 28, twelveString: spec.twelveString, brightness: 0.70, gain: 0.48, rng,
      });
    } else if (isOutro) {
      // Radiant final shoegaze Am9 ring-out!
      emitVelvetShoegazeBed(gtrRawL, gtrRawR, ch, sl.t0, 2.5, { vel: 0.72, gain: 0.54, attackSec: 0.14, releaseSec: 1.20, rng });
      emitShoegazeGuitarStrum(gtrRawL, gtrRawR, ch, sl.t0, 2.8, {
        dir: 1, vel: 0.74, strumMs: 38, twelveString: true, brightness: 0.68, gain: 0.52, rng,
      });
    }

    // B) BUBBLING SOFT ACID-DREAM SYNTH RIPPLE (Signature Eternal lull texture at 13.67s..17.37s!)
    if (isBastionFloat || isBastionInhale || (sl.role === 'intro_build')) {
      const nSteps = isBastionFloat ? 12 : (isBastionInhale ? 16 : 12);
      const stepDur = sl.dur / nSteps;
      const pool = chordTonesInRange(ch, 64, 81, true);
      for (let k = 0; k < nSteps; k++) {
        const tR = sl.t0 + k * stepDur;
        const m = pool[(k * 2 + (k % 3 === 0 ? 1 : 0)) % pool.length];
        const u = k / Math.max(1, nSteps - 1);
        const v = isBastionInhale ? lerp(0.50, 0.86, u) : (isBastionFloat ? 0.54 : lerp(0.36, 0.72, u));
        const [rL, rR] = renderBubblySynthNote(m, stepDur * 1.15, v, {
          pan: Math.sin(k * 0.95) * 0.34,
          bright: isBastionInhale ? (0.76 + 0.44 * u) : 0.74,
          rng,
        });
        const idx = Math.round(tR * SR);
        const gMul = isBastionFloat ? 0.76 : 0.92;
        mixAddStereo(ripDryL, ripDryR, idx, rL, rR, spec.lullRippleGain * gMul * 0.72);
        mixAddStereo(hallSendL, hallSendR, idx, rL, rR, spec.lullRippleGain * gMul * 1.05);
        pitchedEvents.push({ bar: sIdx, step: Math.min(sl.steps - 1, k), m, layer: 'lull_ripple' });
      }
    }

    // C) WHISPERED AIR-KISSED DREAM-POP VOCAL HAZE (Floating *inside* the glowing shoegaze reverb cloud!)
    const isVocalBar = (sl.role === 'intro_pre' || sl.role === 'intro_build') || isBastionFloat || isBastionInhale || isOutro
      || (isAct1 && (is74 || sl.actIdx % 2 === 0))
      || (isAct3 && (is74 || sl.actIdx % 2 === 0));

    if (isVocalBar && tonesHigh.length) {
      const hiIdx = Math.min(tonesHigh.length - 1, Math.floor(tonesHigh.length * (isAct3 ? 0.68 : 0.48)));
      const loIdx = Math.max(0, hiIdx - 2);
      const vDur = isOutro ? 2.4 : (is74 ? sl.dur * 0.88 : (isBastionFloat || isBastionInhale || isIntro ? sl.dur * 0.90 : sl.dur * 1.80));
      const vVel = isAct3 || isBastionInhale ? 0.84 : (isBastionFloat ? 0.62 : 0.68);
      const [v1L, v1R] = renderDreamPopWhisperVocal(tonesHigh[hiIdx], vDur, vVel, {
        vowelStart: 'oo', vowelEnd: isAct3 || isBastionInhale ? 'ah' : 'oo',
        pan: 0.14, attackSec: 0.36, releaseSec: 1.15, rng,
      });
      const [v2L, v2R] = renderDreamPopWhisperVocal(tonesHigh[loIdx], vDur, vVel * 0.70, {
        vowelStart: 'oo', vowelEnd: 'oo',
        pan: -0.14, attackSec: 0.42, releaseSec: 1.15, rng,
      });
      const idx = Math.round(sl.t0 * SR);
      // Mostly WET vocal haze (sits ethereally inside the pink shoegaze cloud — zero dry GM choir!)
      mixAddStereo(voxDryL, voxDryR, idx, v1L, v1R, spec.vocalGain * 0.34);
      mixAddStereo(voxDryL, voxDryR, idx, v2L, v2R, spec.vocalGain * 0.24);
      mixAddStereo(hallSendL, hallSendR, idx, v1L, v1R, spec.vocalGain * 1.25);
      mixAddStereo(hallSendL, hallSendR, idx, v2L, v2R, spec.vocalGain * 0.92);
      pitchedEvents.push({ bar: sIdx, step: 0, m: tonesHigh[hiIdx], layer: 'dream_vox' });
    }

    // D) L4 tender Bastion cello bloom
    if (spec.bastionCello && (isBastionFloat || isBastionInhale)) {
      const cm = ch.voicing[ch.voicing.length - 1];
      const [cL, cR] = renderLushCelloNote(cm, sl.dur * 0.90, 0.82, {
        scoopSemis: isBastionFloat ? -2 : 0, pan: -0.10, pressure: 0.54, attackSec: 0.22, releaseSec: 0.85, rng,
      });
      mixAddStereo(voxDryL, voxDryR, Math.round(sl.t0 * SR), cL, cR, 0.68);
      mixAddStereo(hallSendL, hallSendR, Math.round(sl.t0 * SR), cL, cR, 0.90);
    }
  }

  // 4 Ritual Node bubbly dream-synth sparks (exact trailer frames 28.367..29.417s!)
  const nodeChord = spec.chart[slots.length - 2];
  const nodeTones = chordTonesInRange(nodeChord, 72, 86, true);
  T_RITUAL_NODES.forEach((tNode, idx) => {
    const m = nodeTones[Math.min(nodeTones.length - 1, Math.floor((idx / 3) * (nodeTones.length - 1)))];
    const [rL, rR] = renderBubblySynthNote(m, 0.35, 0.86, { pan: lerp(-0.42, 0.42, idx / 3), bright: 1.35, rng });
    mixAddStereo(ripDryL, ripDryR, Math.round(tNode * SR), rL, rR, 0.72);
    mixAddStereo(hallSendL, hallSendR, Math.round(tNode * SR), rL, rR, 0.95);
    pitchedEvents.push({ bar: slots.length - 2, step: idx * 3, m, layer: 'ritual_spark' });
  });

  // Process the entire raw guitar+velvet-bed stem through Pre-Fuzz Reverb + Tube-Fuzz + 2x12 Cab + JC-120 Chorus!
  const [gtrAmpL, gtrAmpR] = processShoegazeAmpChain(gtrRawL, gtrRawR, {
    fuzzDrive: spec.fuzzDrive, cabTopHz: spec.cabTopHz, glideDepth: spec.glideDepth, chorusWet: 0.42,
  });
  for (let i = 0; i < N; i++) {
    hallSendL[i] += gtrAmpL[i] * spec.guitarGain * 0.64;
    hallSendR[i] += gtrAmpR[i] * spec.guitarGain * 0.64;
  }

  // Lush Reverse Shoegaze Swells & Clean Impacts at major cuts
  const addSwell = (tPeak, durSec, chord, gain) => {
    const [sL, sR] = renderShoegazeReverseSwell(chord, durSec, gain, rng);
    mixAddStereo(fxL, fxR, Math.round((tPeak - durSec) * SR), sL, sR, 1.0);
  };
  addSwell(T_DROP1, 1.60, spec.chart[is74 ? 2 : 3], 0.84);
  addSwell(tWardenBeat, 1.45, spec.chart[is74 ? 6 : 10], 0.90);
  addSwell(T_VICTORY, 1.00, spec.chart[spec.chart.length - 1], 0.72);

  const addImpact = (tHit, midi, vel) => {
    const [bL, bR] = renderCleanBoom(midi, 0.85, vel, rng);
    mixAddStereo(fxL, fxR, Math.round(tHit * SR), bL, bR, 0.64);
  };
  addImpact(T_DROP1, spec.chart[is74 ? 2 : 3].bassMidi, 0.60);
  addImpact(T_BASTION, spec.chart[is74 ? 5 : 9].bassMidi, 0.48);
  addImpact(tWardenBeat, spec.chart[is74 ? 6 : 10].bassMidi, 0.60);
  addImpact(T_DROP2, spec.chart[is74 ? 7 : 11].bassMidi, 0.70);
  addImpact(T_VICTORY, 33, 0.62);

  // Huge, Silky, Wet 8-Channel Modulated Shoegaze Shimmer Hall!
  highpassStereoInPlace(voxDryL, voxDryR, 260);
  const [hallL, hallR] = renderLushShimmerHall(hallSendL, hallSendR, {
    decay: spec.hallDecay, dampHz: spec.hallDamp, hpHz: spec.hallHp,
    preDelayMs: 28, shimmerMix: spec.hallShimmer, modDepth: 11.5,
  });

  const musicL = new Float32Array(N), musicR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    musicL[i] = gtrAmpL[i] * spec.guitarGain * 0.88 + voxDryL[i] * 0.86 + ripDryL[i] * 0.92 + hallL[i] * spec.hallWet;
    musicR[i] = gtrAmpR[i] * spec.guitarGain * 0.88 + voxDryR[i] * 0.86 + ripDryR[i] * 0.92 + hallR[i] * spec.hallWet;
  }

  // 2. DRIVING, EUPHORIC LIQUID D&B / SHOEGAZE BREAKBEAT ("ETERNAL" FORWARD RUSH!)
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    const sl = slots[sIdx];
    const exactT = st => sl.t0 + st * stepSecBase;
    const ghostT = st => exactT(st) + (st % 2 === 1 ? stepSecBase * (is74 ? 0.10 : 0.05) : 0);

    const emitFill = (startSt, count, stepInc, pStart, pInc, vStart, vEnd) => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 1;
        const tHit = exactT(startSt + k * stepInc);
        if (tHit >= sl.t0 + sl.dur - 0.008) break;
        const [sL, sR] = synthModalSnare(lerp(vStart, vEnd, u), {
          style: 'jungle_chop', pitchSemis: pStart + k * pInc,
          pan: (k % 2 === 0 ? -1 : 1) * (0.08 + 0.20 * u), rng,
        });
        mixAddStereo(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.92);
        mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tHit * SR), sL, sR, 0.26);
      }
    };

    // Eternal-style crisp rising snare build right before Flash #1 AND inside Bastion Inhale!
    if (sl.role === 'intro_build') {
      const startSt = is74 ? 22.0 : 11.0;
      const count = is74 ? 6 : 8;
      emitFill(startSt, count, is74 ? 0.85 : 0.60, -1.0, 0.65, 0.42, 0.98);
      continue;
    }
    if (sl.role === 'bastion_inhale') {
      // Eternal 3:40-style thrilling accelerating 16th-note rave/breakbeat snare lift into Flash #4!
      for (let k = 0; k < 12; k++) {
        const u = k / 11;
        const tHit = sl.t0 + lerp(0.45, 0.94, Math.pow(u, 0.88)) * sl.dur;
        const [sL, sR] = synthModalSnare(lerp(0.36, 0.96, u * u), {
          style: 'jungle_chop', pitchSemis: lerp(-1.5, 4.5, u), pan: (k % 2 === 0 ? -0.14 : 0.14), rng,
        });
        mixAddStereo(drumDryL, drumDryR, Math.round(tHit * SR), sL, sR, 0.86);
        mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tHit * SR), sL, sR, 0.34);
      }
      continue;
    }

    if (sl.role !== 'act1' && sl.role !== 'act3' && sl.role !== 'act3_nodes') continue;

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
    if (spec.breakStyle === 'liquid_dnb_44') {
      // Pure Vitesse X "Eternal" Liquid D&B two-step drive (effortless euphoric forward rush!)
      kPat = chopVar === 0 ? [[0, 1.04, 0], [10, 0.98, 0]]
           : chopVar === 1 ? [[0, 1.04, 0], [10, 0.96, 0], [14, 0.78, 0.5]]
           : chopVar === 2 ? [[0, 1.04, 0], [2.5, 0.72, 0], [10, 0.98, 0]]
           :                 [[0, 1.04, 0], [7, 0.70, 0], [10, 0.98, 0]];
      sPat = chopVar === 1 ? [[4, 1.02, 0.5], [12, 1.00, 0.5], [15, 0.78, 2.0]]
           :                 [[4, 1.02, 0.5], [12, 1.02, 0.5]];
      gPat = [[6, 0.34, 1.2], [7, 0.44, 1.8], [9, 0.38, 1.0], [13.5, 0.36, 2.2], [15, 0.44, 2.4]];
    } else if (spec.breakStyle === 'amen_dnb_44') {
      // L3 heavier sliced Amen Breakcore Heaven x MBV!
      kPat = chopVar === 0 ? [[0, 1.04, 0], [2, 0.80, 0], [10, 0.98, 0]]
           : chopVar === 1 ? [[0, 1.04, 0], [2, 0.76, 0], [9, 0.72, -0.5], [11, 0.96, 0]]
           : chopVar === 2 ? [[0, 1.00, 0], [3, 0.78, 0], [10, 0.98, 0], [14, 0.78, 1]]
           :                 [[0, 1.04, 0], [2, 0.82, 0], [7, 0.72, 0], [10, 0.98, 0]];
      sPat = chopVar === 1 ? [[4, 1.02, 0], [10, 0.90, 1.5], [14, 0.96, -0.5]]
           : chopVar === 2 ? [[4, 1.00, 0], [11, 0.94, 2.2], [14, 0.88, 0]]
           :                 [[4, 1.02, 0], [12, 1.00, 0]];
      gPat = [[6, 0.36, 1], [7, 0.46, 1.5], [9, 0.38, 0.5], [15, 0.44, 2]];
    } else {
      // L4 Driving 7/4 Liquid D&B / Shoegaze flow!
      kPat = [[0, 1.04, 0], [10, 0.94, 0], [16, 1.00, 0], [22, 0.84, 0.4]];
      sPat = [[4, 1.00, 0.5], [12, 0.98, 0.5], [20, 1.02, 0.5], [26, 0.80, 1.8]];
      gPat = [[7, 0.40, 1.5], [9, 0.36, 1.0], [15, 0.42, 2.0], [23, 0.40, 2.0], [25, 0.44, 2.5]];
    }

    for (const [st, v, p] of kPat) {
      if (st >= muteFrom) continue;
      const tK = exactT(st);
      if (tK >= sl.t0 + sl.dur) continue;
      kickTimes.push(tK);
      mixAdd(drumDryL, drumDryR, Math.round(tK * SR), synthOrganicKick(v * (isClimax ? 1.06 : 0.96), { pitchSemis: p, tight: true, rng }), null, 0.98, 0);
    }
    for (const [st, v, p] of sPat) {
      if (st >= muteFrom) continue;
      const tS = exactT(st);
      if (tS >= sl.t0 + sl.dur) continue;
      mainSnareTimes.push(tS);
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.06 : 0.96), { style: 'jungle_chop', pitchSemis: p, rng });
      const idx = Math.round(tS * SR);
      mixAddStereo(drumDryL, drumDryR, idx, sL, sR, 0.94);
      mixAddStereo(drumAmbSendL, drumAmbSendR, idx, sL, sR, 0.28);
      if (isClimax && (st === 4 || st === 12 || st === 20)) {
        const [cL, cR] = synthMultiTapClap(v * 0.48, { tight: true, snapMix: 0.48, rng });
        mixAddStereo(drumDryL, drumDryR, idx, cL, cR, 0.42);
      }
    }
    for (const [st, v, p] of gPat) {
      if (st >= muteFrom) continue;
      const tG = ghostT(st);
      if (tG >= sl.t0 + sl.dur) continue;
      const [sL, sR] = synthModalSnare(v * (isClimax ? 1.08 : 0.94), { style: 'ghost', pitchSemis: p, pan: (st % 2 === 0 ? -0.16 : 0.16), rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tG * SR), sL, sR, 0.80);
    }

    // Driving silky 16th shaker/shuffle + snare-choked ride propulsion!
    for (let st = 0; st < sl.steps; st++) {
      if (st >= muteFrom) continue;
      const tH = ghostT(st);
      if (tH >= sl.t0 + sl.dur) break;
      const isOff8 = (st % 4 === 2), isOn8 = (st % 4 === 0);
      if (isOff8) {
        const [shL, shR] = synthOrganicShaker(isClimax ? 0.84 : 0.70, { accent: true, pan: 0.18, bright: 1.08, rng });
        mixAddStereo(drumDryL, drumDryR, Math.round(tH * SR), shL, shR, 0.68);
      } else {
        const th = synthDnbShuffle(st % 2 === 1 ? 0.44 : 0.30, { accent: false, rng });
        mixAdd(drumDryL, drumDryR, Math.round(tH * SR), th, null, 0.56, -0.16);
      }
      if ((isClimax || pIdx >= 1) && (isOff8 || isOn8)) {
        const [rdL, rdR] = synthSilkyRide((isOff8 ? 0.78 : 0.42) * (isClimax ? 1.08 : 0.84), { bell: isClimax && st === 0, pan: -0.22, rng });
        mixAddStereo(rideDryL, rideDryR, Math.round(exactT(st) * SR), rdL, rdR, 0.70);
      }
    }

    if (isTurnaround && isClimax) {
      const down = (pIdx === 5);
      emitFill(12.5, 6, 0.5, down ? 4.0 : 0.5, down ? -0.8 : 0.8, 0.74, 0.98);
    }
    if (isEndAct1) {
      const tEnd = exactT(is74 ? 24.0 : 12.2);
      const [aL, aR] = synthReverseAirSuck(0.62, { durSec: 0.16, fc: 6200, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round((tEnd - 0.164) * SR), aL, aR, 0.78);
      const [sL, sR] = synthModalSnare(0.94, { style: 'jungle_chop', pitchSemis: 0.5, rng });
      mixAddStereo(drumDryL, drumDryR, Math.round(tEnd * SR), sL, sR, 0.92);
      mixAddStereo(drumAmbSendL, drumAmbSendR, Math.round(tEnd * SR), sL, sR, 0.56);
    }
    if (isNodesBar) {
      const s0 = is74 ? 9.5 : 9.8;
      emitFill(s0, 4, 0.5, 0.5, 0.8, 0.76, 0.90);
      emitFill(s0 + 2.0, 6, 0.375, 2.5, 0.65, 0.86, 1.02);
      if (!is74) emitFill(14.25, 5, 0.28, 4.8, 0.55, 0.92, 1.08);
    }
  }

  // Snare-choked silky rides!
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
    decay: 0.54, dampHz: 7600, hpHz: 520, preDelayMs: 8, shimmerMix: 0.0, modDepth: 4.5,
  });
  const drumL = new Float32Array(N), drumR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    drumL[i] = (drumDryL[i] * 0.92 + Math.tanh(drumDryL[i] * 1.48) * 0.16 + drumAmbL[i] * 0.32) * spec.drumGain;
    drumR[i] = (drumDryR[i] * 0.92 + Math.tanh(drumDryR[i] * 1.48) * 0.16 + drumAmbR[i] * 0.32) * spec.drumGain;
  }

  // 3. WARM DRIVING SHOEGAZE BASSLINE (Matches Eternal's -3.3dB sub / -9.1dB bass body!)
  const bassState = (t, ch) => {
    if (t < T_DROP1) {
      if (t > T_BLACK) {
        const u = clamp((t - T_BLACK) / (T_DROP1 - T_BLACK), 0, 1);
        return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.42, gain: spec.subWeight, drive: 0.28 };
      }
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: 0, gain: 0, drive: 0 };
    }
    if (t >= T_BASTION && t < spec.tInhale) {
      const dt = t - T_BASTION;
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: dt < 1.15 ? Math.exp(-dt * 2.5) * 0.52 : 0, gain: spec.subWeight, drive: 0.16 };
    }
    if (t >= spec.tInhale && t < T_DROP2) {
      const u = clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1);
      return { targetMidi: ch.bassMidi, glideSec: 0.04, gate: u * u * 0.72, gain: spec.subWeight, drive: 0.25 + 0.35 * u };
    }
    if (t >= T_VICTORY) {
      return { targetMidi: ch.bassMidi, glideSec: 0.03, gate: Math.exp(-(t - T_VICTORY) * 12.0) * 0.52, gain: spec.subWeight, drive: 0.14 };
    }
    const sIdx = slotAt(t), sl = slots[sIdx];
    const isClimax = sl.role === 'act3' || sl.role === 'act3_nodes';
    const stepF = (t - sl.t0) / stepSecBase;
    // Driving 8th-note electric-bass pulse!
    const pulse8 = 0.68 + 0.36 * Math.exp(-(stepF % 2) * 0.55);
    let targetMidi = ch.bassMidi, glideSec = 0.025;
    if (!is74 && (sl.actIdx % 2 === 1) && stepF >= 13.5 && stepF < 15.2 && sIdx !== 8 && sIdx !== 18) {
      targetMidi = ch.bassMidi + 12; glideSec = 0.040;
    } else if (is74 && stepF >= 24.5 && stepF < 26.8 && sIdx !== 4) {
      targetMidi = ch.bassMidi + 7; glideSec = 0.042;
    }
    return { targetMidi, glideSec, gate: pulse8 * (isClimax ? 1.08 : 0.96), gain: spec.subWeight, drive: isClimax ? 0.68 : 0.44 };
  };
  const [subL, subR] = renderShoegazeBass(N, timeChord, bassState);

  // Crisp Kick + Snare Sidechain Pumping (lets drums slice clean through the huge shoegaze guitar wall!)
  const duckMusic = new Float32Array(N).fill(1.0);
  const duckSub = new Float32Array(N).fill(1.0);
  for (const tk of kickTimes) {
    const kIdx = Math.round(tk * SR), relM = Math.round(0.135 * SR), relS = Math.round(0.080 * SR), atk = Math.round(0.0025 * SR);
    for (let i = 0; i < relM; i++) {
      const idx = kIdx + i; if (idx >= N) break;
      const envM = i < atk ? i / atk : Math.exp(-(i - atk) / (0.048 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.40 * envM);
      if (i < relS) duckSub[idx] = Math.min(duckSub[idx], 1.0 - 0.64 * (i < atk ? i / atk : Math.exp(-(i - atk) / (0.026 * SR))));
    }
  }
  for (const ts of mainSnareTimes) {
    const sIdx = Math.round(ts * SR), rel = Math.round(0.065 * SR), atk = Math.round(0.002 * SR);
    for (let i = 0; i < rel; i++) {
      const idx = sIdx + i; if (idx >= N) break;
      const env = i < atk ? i / atk : Math.exp(-(i - atk) / (0.022 * SR));
      duckMusic[idx] = Math.min(duckMusic[idx], 1.0 - 0.24 * env);
    }
  }

  // Master Mix Bus + Clean Sanctus Victory Chime Fade (31.2s -> 33.9s)
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let outroGain = 1.0;
    if (t > 31.2) { outroGain = clamp(1.0 - (t - 31.2) / 2.7, 0, 1); outroGain *= outroGain; }

    // Mono-safe stereo width (keeps MonoCorr right around Eternal's +0.72..+0.78 on phone speakers AND lush on headphones!)
    const width = (t >= T_BASTION && t < spec.tInhale) ? 0.94
      : (t >= T_DROP2 && t < T_VICTORY) ? 0.88
      : (t >= T_VICTORY) ? 0.98
      : 0.86;

    const macroGain = t < T_DROP1 ? lerp(0.80, 0.96, clamp(t / T_DROP1, 0, 1))
      : t < T_BASTION ? 0.98
      : t < spec.tInhale ? 0.64
      : t < T_DROP2 ? lerp(0.66, 1.08, clamp((t - spec.tInhale) / (T_DROP2 - spec.tInhale), 0, 1))
      : t < T_VICTORY ? 1.18
      : 0.96;

    const dm = duckMusic[i], ds = duckSub[i];
    let sL = (musicL[i] + fxL[i]) * dm + subL[i] * ds + drumL[i];
    let sR = (musicR[i] + fxR[i]) * dm + subR[i] * ds + drumR[i];

    const mid = (sL + sR) * 0.5, side = (sL - sR) * 0.5 * width;
    mixL[i] = (mid + side) * macroGain * outroGain;
    mixR[i] = (mid - side) * macroGain * outroGain;
  }

  // Warm Shoegaze Master EQ + Transparent O(N) Lookahead Limiter
  const trimL = mixL.subarray(0, Math.min(N, targetN));
  const trimR = mixR.subarray(0, Math.min(N, targetN));

  applyShoegazeMasterEQ(trimL, trimR);

  const clStart = Math.round(T_DROP2 * SR), clEnd = Math.min(trimL.length, Math.round(T_VICTORY * SR));
  let clSq = 0;
  for (let i = clStart; i < clEnd; i++) clSq += trimL[i] * trimL[i] + trimR[i] * trimR[i];
  const clRms = Math.sqrt(clSq / (2 * Math.max(1, clEnd - clStart)));
  const drive = clRms > 1e-6 ? clamp(Math.pow(10, -10.2 / 20) / clRms, 0.30, 4.5) : 1.0;
  for (let i = 0; i < trimL.length; i++) { trimL[i] *= drive; trimR[i] *= drive; }

  applyCleanLookaheadLimiter(trimL, trimR, { ceilingDb: -0.8, lookaheadMs: 6.0, releaseMs: 60.0 });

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
  const ids = vArg === 'all' ? ['l1', 'l2', 'l3', 'l4'] : vArg.split(',').map(s => s.trim());
  for (const id of ids) {
    const spec = buildSpec(id);
    renderEternalVariant(spec, path.join(outDir, spec.filename));
  }
}

main();
