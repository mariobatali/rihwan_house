#!/usr/bin/env node
// Ethereal DnB / Jungle / UK Garage / Ambient background loop generator (offline DSP).
// Synthesizes original music in the Key of A (by default) to pair with Superdemon 4's
// soundfont while supporting macro forms, break kits, bass/pad/lead engines, and
// external reference sound-profile JSONs via --profile.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PRESETS, loadProfileFile, resolveConfig, snapBarsFor60s } from './profiles.mjs';

export { PRESETS };

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PARENT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const IS_EMBEDDED = path.basename(SCRIPT_DIR) === 'music'
  && path.basename(path.dirname(SCRIPT_DIR)) === 'tools'
  && fs.existsSync(path.join(PARENT_ROOT, 'other_resources'));
const ROOT = IS_EMBEDDED ? PARENT_ROOT : SCRIPT_DIR;
const DEFAULT_OUT_DIR = IS_EMBEDDED
  ? path.join(PARENT_ROOT, 'renders')
  : path.join(SCRIPT_DIR, 'renders');
const TAU = Math.PI * 2;
const SR = 44100;

// ---------------------------------------------------------------- utilities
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
const cents = c => Math.pow(2, c / 1200);
const panG = p => {
  const c = Math.max(-1, Math.min(1, p));
  return [Math.cos((c + 1) * Math.PI / 4), Math.sin((c + 1) * Math.PI / 4)];
};
const fadeOut = (n, len, ms = 8) => {
  const f = Math.min(len, Math.max(1, Math.round(ms * SR / 1000)));
  return n > len - f ? Math.max(0, (len - n) / f) : 1;
};

class SVF {
  constructor(fc = 1000, q = 0.707) {
    this.ic1 = 0; this.ic2 = 0; this.lp = 0; this.bp = 0; this.hp = 0;
    this.set(fc, q);
  }
  set(fc, q = 0.707) {
    const g = Math.tan(Math.PI * Math.min(Math.max(fc, 10), SR * 0.45) / SR);
    this.k = 1 / Math.max(0.1, q);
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

function tapeWarmth(x, amount) {
  if (amount <= 0) return x;
  return Math.tanh(x * (1 + 0.65 * amount));
}

// ---------------------------------------------------------------- harmony & structure
const CHORDS = {
  // Airy / Liquid / Jazz / Nostalgic palette
  Am7:       { root: 33, fifth: 40, pad: [57, 60, 64, 67, 72] },
  Am9:       { root: 33, fifth: 40, pad: [57, 60, 64, 67, 71] },
  Am11:      { root: 33, fifth: 40, pad: [57, 62, 64, 67, 72] },
  Gm9:       { root: 31, fifth: 38, pad: [55, 58, 62, 65, 69] },
  Fm9:       { root: 29, fifth: 36, pad: [53, 56, 60, 63, 67] },
  Cm9:       { root: 36, fifth: 31, pad: [51, 55, 58, 62, 67] },
  Abmaj7:    { root: 32, fifth: 39, pad: [55, 56, 60, 63, 67] },
  Ebmaj7:    { root: 39, fifth: 34, pad: [55, 58, 62, 63, 67] },
  Bbmaj7:    { root: 34, fifth: 41, pad: [53, 57, 58, 60, 65] },
  Fmaj7:     { root: 29, fifth: 36, pad: [53, 57, 60, 64, 69] },
  Fmaj9:     { root: 29, fifth: 36, pad: [53, 57, 60, 64, 67] },
  Fmaj7s11:  { root: 29, fifth: 36, pad: [53, 57, 60, 64, 71] },
  Cmaj9:     { root: 36, fifth: 31, pad: [52, 55, 59, 62, 67] },
  Cmaj9_G:   { root: 31, fifth: 36, pad: [55, 59, 62, 64, 67] },
  G6:        { root: 31, fifth: 38, pad: [55, 57, 59, 62, 64] },
  Gadd9:     { root: 31, fifth: 38, pad: [55, 59, 62, 69, 71] },
  G13sus4:   { root: 31, fifth: 38, pad: [55, 60, 62, 65, 69] },
  Dm9:       { root: 38, fifth: 33, pad: [53, 57, 60, 62, 64] },
  Dm11:      { root: 38, fifth: 33, pad: [53, 55, 60, 62, 65] },
  D9sus4:    { root: 38, fifth: 33, pad: [57, 60, 64, 67, 72] },
  Em7:       { root: 28, fifth: 35, pad: [52, 55, 57, 59, 62] },
  Em7_B:     { root: 35, fifth: 28, pad: [55, 59, 62, 64, 71] },
  E7sus4:    { root: 28, fifth: 35, pad: [57, 59, 62, 64, 69] },
  Bm7:       { root: 35, fifth: 42, pad: [54, 57, 62, 66, 71] },
  Bm7b5:     { root: 35, fifth: 41, pad: [53, 57, 59, 62, 64] },
  E7alt:     { root: 28, fifth: 35, pad: [52, 56, 60, 62, 67] },
  // Superdemon Vespers / Dark Phrygian clusters
  AmAdd9:    { root: 33, fifth: 40, pad: [55, 57, 59, 60, 64, 69] },
  FmMaj9:    { root: 29, fifth: 36, pad: [52, 53, 57, 60, 64, 67] },
  DmAdd9:    { root: 38, fifth: 33, pad: [53, 55, 57, 60, 62, 64] },
  Bbmaj7b5:  { root: 34, fifth: 41, pad: [53, 57, 58, 62, 64, 69] },
  EmAdd9:    { root: 28, fifth: 35, pad: [52, 55, 57, 59, 62, 66] },
  // Aggro Phrygian / Tech / Tritonus tension
  AmPhryg:   { root: 33, fifth: 39, pad: [57, 58, 60, 64, 67, 71] },
  BbMinMaj:  { root: 34, fifth: 41, pad: [53, 56, 58, 60, 65] },
  EbDim7:    { root: 39, fifth: 33, pad: [51, 54, 57, 60, 63] },
  // Velvet Future-UKG / Villager-inspired bittersweet soulful voicings (Key of A)
  Am9_velvet:   { root: 33, fifth: 40, pad: [57, 60, 64, 67, 71] },
  Cmaj9_velvet: { root: 36, fifth: 31, pad: [55, 60, 62, 64, 71] },
  Fmaj9_velvet: { root: 29, fifth: 36, pad: [53, 57, 60, 64, 67] },
  Dm9_velvet:   { root: 38, fifth: 33, pad: [53, 57, 60, 64, 69] },
  Em7_velvet:   { root: 40, fifth: 35, pad: [55, 59, 62, 64, 71] },
  // DjRUM occult Phrygian / semitone-friction cathedral voicings (Key of A: A-Bb-C-E-F rub!)
  AmPhrygWall:  { root: 33, fifth: 40, pad: [45, 57, 58, 60, 64, 65] },
  BbMaj7s11:    { root: 34, fifth: 41, pad: [46, 57, 58, 62, 64, 69] },
  Fmaj7b5Wall:  { root: 29, fifth: 36, pad: [41, 53, 57, 60, 64, 65] },
  EmPhrygWall:  { root: 40, fifth: 35, pad: [40, 52, 53, 57, 59, 64] },
};

const PROG_MAP = {
  liquid_uplift:        ['Am9', 'Fmaj9', 'Cmaj9', 'G6', 'Am9', 'Fmaj9', 'Dm9', 'Em7'],
  bukem_jazz:           ['Am11', 'Fmaj7s11', 'Dm11', 'G13sus4', 'Cmaj9', 'Fmaj9', 'Bm7b5', 'E7alt'],
  bukem_floating:       ['Am9', 'Fmaj7', 'Abmaj7', 'Ebmaj7', 'Dm9', 'Cm9', 'Bbmaj7', 'E7sus4'],
  s950_chromatic:       ['Am9', 'Gm9', 'Fmaj9', 'Ebmaj7', 'Dm9', 'Cm9', 'Bbmaj7', 'Em7_B'],
  dream_breakcore:      ['Fmaj9', 'Gadd9', 'Em7_B', 'Am9', 'Fmaj7', 'D9sus4', 'G6', 'E7sus4'],
  celestial_nostalgia:  ['Am9', 'Cmaj9', 'Fmaj7', 'Dm9', 'Fmaj9', 'Gadd9', 'Em7_B', 'Am11'],
  tokyopill_melancholy: ['Am9', 'Em7_B', 'Fmaj9', 'Cmaj9_G', 'Dm9', 'Bm7', 'Fmaj7', 'E7sus4'],
  halcyon_drift:        ['Am11', 'Fmaj7s11', 'Cmaj9_G', 'Gadd9', 'Dm11', 'Fmaj7', 'G13sus4', 'Am9'],
  vespers_cluster:      ['AmAdd9', 'FmMaj9', 'DmAdd9', 'Bbmaj7b5', 'AmAdd9', 'FmMaj9', 'DmAdd9', 'EmAdd9'],
  dark_phrygian:        ['AmAdd9', 'Bbmaj7b5', 'AmAdd9', 'FmMaj9', 'DmAdd9', 'Bbmaj7b5', 'EmAdd9', 'AmPhryg'],
  ukg_soul:             ['Am11', 'Dm9', 'G13sus4', 'Cmaj9', 'Fmaj9', 'Dm11', 'Bm7b5', 'Em7'],
  villager_soul:        ['Am9_velvet', 'Cmaj9_velvet', 'Fmaj9_velvet', 'Dm9_velvet', 'Am9_velvet', 'Cmaj9_velvet', 'Fmaj9_velvet', 'Em7_velvet'],
  djrum_phrygian:       ['AmPhrygWall', 'Am9_velvet', 'Fmaj7b5Wall', 'BbMaj7s11', 'AmPhrygWall', 'BbMaj7s11', 'Fmaj7b5Wall', 'EmPhrygWall'],
  tech_pedal:           ['AmPhryg', 'AmPhryg', 'Bbmaj7b5', 'AmPhryg', 'AmAdd9', 'AmPhryg', 'FmMaj9', 'EmAdd9'],
  tritone_aggro:        ['AmPhryg', 'BbMinMaj', 'AmPhryg', 'EbDim7', 'AmPhryg', 'Bbmaj7b5', 'EbDim7', 'EmAdd9'],
};

function sampleEnergyCurve(curve, bar, totalBars) {
  const nBins = curve.length;
  const pos = (bar / Math.max(1, totalBars - 1)) * (nBins - 1);
  const i0 = Math.floor(pos), i1 = Math.min(nBins - 1, i0 + 1);
  return curve[i0] + (curve[i1] - curve[i0]) * (pos - i0);
}

function buildStructure(cfg, BARS) {
  const { form, energyCurve } = cfg;
  const sections = new Array(BARS).fill('fullA');
  const barEnergy = new Array(BARS).fill(0.8);

  if (form === 'custom' && energyCurve && energyCurve.length >= 2) {
    // Quantize reference energy curve onto 4-bar musical phrase blocks so sections never flip erratically mid-phrase.
    const rawBarE = new Array(BARS).fill(0).map((_, b) => sampleEnergyCurve(energyCurve, b, BARS));
    const blocks = [];
    for (let s = 0; s < BARS; s += 4) {
      let e = Math.min(BARS, s + 4);
      if (BARS - e === 1) e = BARS; // fold stray single bar cleanly into trailing phrase
      let sum = 0;
      for (let b = s; b < e; b++) sum += rawBarE[b];
      blocks.push({ start: s, end: e, meanE: sum / (e - s), sec: 'fullA' });
      if (e === BARS) break;
    }
    for (let k = 0; k < blocks.length; k++) {
      const blk = blocks[k];
      const e = blk.meanE;
      const frac = blk.start / Math.max(1, BARS);
      if (k === 0) {
        blk.sec = e < 0.58 ? 'drift' : 'verse';
      } else if (k === blocks.length - 1 && BARS >= 24 && e < 0.62) {
        blk.sec = 'outro';
      } else if (e < 0.34) {
        blk.sec = 'break';
      } else if (e < 0.50) {
        blk.sec = frac < 0.35 ? 'verse' : 'halftime';
      } else if (e < 0.64 && frac < 0.4) {
        blk.sec = 'verse';
      } else if (e > 0.78 && frac > 0.45) {
        blk.sec = 'climax';
      } else {
        blk.sec = frac < 0.48 ? 'fullA' : 'fullB';
      }
    }
    // Smooth isolated 1-block "break" sandwiched right at block 1 before full groove establishes
    if (blocks.length >= 4 && blocks[1].sec === 'break') blocks[1].sec = 'verse';
    for (const blk of blocks) {
      for (let b = blk.start; b < blk.end; b++) {
        sections[b] = blk.sec;
        barEnergy[b] = rawBarE[b];
      }
    }
  } else if (form === 'narrative') {
    // Story arc: airy drift -> pocket verse -> drop (fullA) -> spotlight break -> elevated chorus (fullB) -> climax -> tail outro
    const outLen = BARS >= 36 ? 4 : BARS >= 20 ? 2 : 0;
    const outStart = BARS - outLen;
    const dEnd = Math.min(4, Math.floor(outStart * 0.25));
    const span = Math.max(8, outStart - dEnd);
    const vEnd = Math.min(outStart - 4, dEnd + (span >= 28 ? 8 : 4));
    const brkStart = Math.min(outStart - 4, dEnd + Math.max(8, Math.round(span * 0.45 / 4) * 4));
    const brkEnd = Math.min(outStart - 2, brkStart + 4);
    const f2End = Math.min(outStart, brkEnd + Math.max(4, Math.round((outStart - brkEnd) * 0.5 / 4) * 4));
    for (let b = 0; b < BARS; b++) {
      if (b < dEnd) { sections[b] = 'drift'; barEnergy[b] = 0.42; }
      else if (b < vEnd) { sections[b] = 'verse'; barEnergy[b] = 0.68; }
      else if (b < brkStart) { sections[b] = 'fullA'; barEnergy[b] = 0.86; }
      else if (b < brkEnd) { sections[b] = 'break'; barEnergy[b] = 0.30; }
      else if (b < f2End) { sections[b] = 'fullB'; barEnergy[b] = 0.94; }
      else if (b < outStart) { sections[b] = 'climax'; barEnergy[b] = 1.0; }
      else { sections[b] = 'outro'; barEnergy[b] = 0.45; }
    }
  } else if (form === 'roller') {
    const dEnd = Math.max(2, Math.round(BARS * 0.10));
    const dipStart = Math.round(BARS * 0.48);
    const dipEnd = dipStart + Math.max(2, Math.round(BARS * 0.05));
    for (let b = 0; b < BARS; b++) {
      sections[b] = b < dEnd ? 'drift' : b < dipStart ? 'fullA' : b < dipEnd ? 'break' : 'fullB';
      barEnergy[b] = sections[b] === 'drift' ? 0.45 : sections[b] === 'break' ? 0.35 : sections[b] === 'fullA' ? 0.85 : 0.95;
    }
  } else if (form === 'double_drop') {
    const dEnd = Math.max(3, Math.round(BARS * 0.10));
    const brk1Start = Math.round(BARS * 0.38);
    const brk1End = brk1Start + Math.max(3, Math.round(BARS * 0.08));
    const brk2Start = Math.round(BARS * 0.72);
    const brk2End = brk2Start + Math.max(2, Math.round(BARS * 0.06));
    for (let b = 0; b < BARS; b++) {
      if (b < dEnd) { sections[b] = 'drift'; barEnergy[b] = 0.45; }
      else if (b < brk1Start) { sections[b] = 'fullA'; barEnergy[b] = 0.88; }
      else if (b < brk1End) { sections[b] = 'break'; barEnergy[b] = 0.3; }
      else if (b < brk2Start) { sections[b] = 'fullB'; barEnergy[b] = 0.92; }
      else if (b < brk2End) { sections[b] = 'break'; barEnergy[b] = 0.28; }
      else { sections[b] = 'climax'; barEnergy[b] = 1.0; }
    }
  } else if (form === 'step_switch') {
    const dEnd = Math.max(3, Math.round(BARS * 0.12));
    const brkStart = Math.round(BARS * 0.38);
    const brkEnd = brkStart + Math.max(3, Math.round(BARS * 0.08));
    const htStart = Math.round(BARS * 0.66);
    const htEnd = htStart + Math.max(3, Math.round(BARS * 0.10));
    for (let b = 0; b < BARS; b++) {
      if (b < dEnd) { sections[b] = 'drift'; barEnergy[b] = 0.45; }
      else if (b < brkStart) { sections[b] = 'fullA'; barEnergy[b] = 0.85; }
      else if (b < brkEnd) { sections[b] = 'break'; barEnergy[b] = 0.32; }
      else if (b < htStart) { sections[b] = 'fullB'; barEnergy[b] = 0.94; }
      else if (b < htEnd) { sections[b] = 'halftime'; barEnergy[b] = 0.65; }
      else { sections[b] = 'climax'; barEnergy[b] = 0.98; }
    }
  } else if (form === 'promo_lategame_djrum') {
    // Villager abyssal intro (Bars 0-1) -> Relentless, consistent DjRUM 4:3 groove + late-game Superdemon instrumentation
    // (Hollow Vespers choir, Neuro/Reese grind, cold dark FM bells, Phrygian wall & cymbal wash; NEVER drops momentum 3.33-30.00s!)
    const mapBar = b => {
      const u = BARS === 22 ? b : Math.floor((b / BARS) * 22);
      if (u === 0) return ['void_intro', 0.16];
      if (u === 1) return ['filter_rise', 0.46];
      if (u <= 4) return ['lg_rollA', 0.86];
      if (u <= 7) return ['lg_rollB', 0.92];
      if (u <= 9) return ['lg_pocket', 0.78]; // Consistent groove stays locked under dark filter tunnel!
      if (u <= 11) return ['lg_drive', 0.94];
      if (u <= 13) return ['lg_climaxA', 0.98];
      if (u <= 15) return ['lg_climaxB', 1.00];
      if (u === 16) return ['lg_ritual', 0.90];
      if (u === 17) return ['lg_ritual', 1.00];
      return ['halo_outro', u === 18 ? 0.24 : u === 19 ? 0.10 : 0.0];
    };
    for (let b = 0; b < BARS; b++) {
      const [sec, e] = mapBar(b);
      sections[b] = sec;
      barEnergy[b] = e;
    }
  } else if (form === 'promo_kinetic' || form === 'promo_hybrid' || form === 'promo_djrum') {
    // Timeline-locked 22-bar kinetic trailer arc (144 BPM = 36.67s, trimmed to 36.57s):
    // Bar 0 (0.00s): Abyssal Void Title Drone | Bar 1 (1.67s): Underwater Filter-Rise -> First Slash
    // Bars 2-3 (3.33s): Drop 1A (First Slash + Ouroboros) | Bar 4 (6.67s): Lift + Rainbow Cut Impact
    // Bars 5-7 (8.33s): Hook A (Rainbow Lattice) | Bars 8-9 (13.33s): Stasis Vacuum Freeze / Dark Focus (Bastion)
    // Bars 10-11 (16.67s): Drop 2A (Laser Arena) | Bars 12-13 (20.00s): Climax A (The Eclipse Reveal!)
    // Bars 14-15 (23.33s): Climax B Maximum Overload (Herald Peak) | Bars 16-17 (26.67s): Final Ritual Containment & 5-Star Build
    // Bars 18-21 (30.00-36.57s): Shatter -> Abyssal Wide-Stereo Halo Outro (clears space for 6.2s Victory Chimes)
    const mapBar = b => {
      const u = BARS === 22 ? b : Math.floor((b / BARS) * 22);
      if (u === 0) return ['void_intro', form === 'promo_djrum' ? 0.22 : 0.16];
      if (u === 1) return ['filter_rise', 0.48];
      if (u <= 3) return ['drop1_raw', 0.86];
      if (u === 4) return ['drop1_lift', 0.92];
      if (u <= 7) return ['hookA', 0.95];
      if (u <= 9) return [form === 'promo_djrum' ? 'djrum_tension' : 'stasis_vacuum', form === 'promo_djrum' ? 0.62 : 0.22];
      if (u <= 11) return ['drop2_club', 0.92];
      if (u <= 13) return ['climaxA', 0.98];
      if (u <= 15) return ['climaxB', 1.00];
      if (u === 16) return ['ritual_build', 0.58];
      if (u === 17) return ['ritual_build', 0.92];
      return ['halo_outro', u === 18 ? 0.24 : u === 19 ? 0.10 : 0.0];
    };
    for (let b = 0; b < BARS; b++) {
      const [sec, e] = mapBar(b);
      sections[b] = sec;
      barEnergy[b] = e;
    }
  } else if (form === 'ambient_drift') {
    const dEnd = Math.max(4, Math.round(BARS * 0.25));
    const brkStart = Math.round(BARS * 0.55);
    const brkEnd = brkStart + Math.max(4, Math.round(BARS * 0.14));
    for (let b = 0; b < BARS; b++) {
      if (b < dEnd) { sections[b] = 'drift'; barEnergy[b] = 0.35; }
      else if (b < brkStart) { sections[b] = 'halftime'; barEnergy[b] = 0.6; }
      else if (b < brkEnd) { sections[b] = 'break'; barEnergy[b] = 0.28; }
      else { sections[b] = 'fullB'; barEnergy[b] = 0.68; }
    }
  } else {
    // 'classic'
    const dEnd = Math.max(4, Math.round(8 * BARS / 44));
    const brkStart = Math.round(24 * BARS / 44);
    const brkEnd = brkStart + Math.max(3, Math.round(4 * BARS / 44));
    for (let b = 0; b < BARS; b++) {
      if (b < dEnd) { sections[b] = 'drift'; barEnergy[b] = 0.45; }
      else if (b < brkStart) { sections[b] = 'fullA'; barEnergy[b] = 0.85; }
      else if (b < brkEnd) { sections[b] = 'break'; barEnergy[b] = 0.3; }
      else { sections[b] = 'fullB'; barEnergy[b] = 0.95; }
    }
  }

  // Gently blend measured energy curve dynamics onto non-custom preset forms without overriding their sections
  if (energyCurve && energyCurve.length >= 2 && form !== 'custom') {
    for (let b = 0; b < BARS; b++) {
      const e = sampleEnergyCurve(energyCurve, b, BARS);
      barEnergy[b] = 0.55 * barEnergy[b] + 0.45 * e;
    }
  }

  const transitionIntoFull = [];
  const transitionIntoBreak = [];
  const isFullSec = s => ['fullA', 'fullB', 'climax', 'drop1_raw', 'hookA', 'drop2_club', 'climaxA', 'lg_rollA', 'lg_drive', 'lg_climaxA'].includes(s);
  const isCalmSec = s => ['drift', 'verse', 'break', 'halftime', 'outro', 'void_intro', 'filter_rise', 'stasis_vacuum', 'djrum_tension', 'ritual_build'].includes(s);
  for (let b = 1; b < BARS; b++) {
    const prev = sections[b - 1], cur = sections[b];
    if (prev !== cur) {
      if (isFullSec(cur) && isCalmSec(prev)) {
        transitionIntoFull.push(b);
      } else if (cur === 'break' || cur === 'stasis_vacuum' || cur === 'halo_outro') {
        transitionIntoBreak.push(b);
      } else if (cur === 'climaxA' && prev === 'drop2_club') {
        transitionIntoFull.push(b);
      }
    }
  }
  return { sections, barEnergy, transitionIntoFull, transitionIntoBreak };
}

export function renderLoop(rawCfg) {
  const t0Clock = Date.now();
  const cfg = resolveConfig(rawCfg);
  const {
    style: STYLE, bpm: BPM, bars: BARS, seed: SEED, oneshot: ONESHOT, durationSec: DURATION_SEC,
    form: FORM, progression: PROG_NAME, chordBars: CHORD_BARS, keyOffset: KEY_OFF,
    breakKit: BREAK_KIT, kickFlavor: KICK_FLAVOR, snareTone: SNARE_TONE,
    bassStyle: BASS_STYLE, padStyle: PAD_STYLE, leadStyle: LEAD_STYLE,
    jungle: JUNGLE, dark: DARK, chop: CHOP, reese: REESE, grit: GRIT,
    air: AIR, chimes: CHIMES, aggro: AGGRO, ukg: UKG, swing: SWING,
    organ: ORGAN, hollow: HOLLOW, detuneCents: DETUNE, perc: PERC,
    melodyDensity: MELODY_DENS, eqTilt: EQ_TILT, stereoWidth: STEREO_WIDTH,
    dlySubdiv: DLY_SUBDIV, revSize: REV_SIZE, revDamp: REV_DAMP,
    revWet: REV_WET, duckDepth: DUCK_DEPTH, out: OUT,
  } = cfg;

  const BEAT = 60 / BPM, STEP = BEAT / 4, BAR = BEAT * 4, LOOP = BAR * BARS;
  const N = Math.round(LOOP * SR);
  const OUT_N = (ONESHOT && DURATION_SEC) ? Math.round(DURATION_SEC * SR) : N;
  const PASSES = ONESHOT ? 1 : 2;
  const TOTAL = ONESHOT ? Math.max(N, OUT_N) : N * PASSES;
  const OUT_OFFSET = ONESHOT ? 0 : N;

  function hash(str, n = 0) {
    let h = (2166136261 ^ SEED) >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= Math.imul(n + 1, 0x9E3779B1);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    return (h ^ (h >>> 15)) >>> 0;
  }
  const rngFor = (name, n = 0) => mulberry(hash(name, n));
  const newBus = () => ({ L: new Float32Array(TOTAL), R: new Float32Array(TOTAL) });
  const lfo = (n, cycles, phase = 0) => Math.sin(TAU * (cycles * (n % N) / N + phase));

  function span(t0, dur, fn) {
    const i0 = Math.round(t0 * SR), len = Math.round(dur * SR);
    if (len <= 0) return;
    for (let n = 0; n < len; n++) {
      const i = i0 + n;
      if (i < 0) continue;
      if (i >= TOTAL) break;
      fn(i, n / SR, n, len);
    }
  }

  const T = (bar, step = 0, applySwing = true) => {
    const base = bar * BAR + step * STEP;
    if (!applySwing || SWING <= 0) return base;
    const sInt = Math.floor(step), frac = step - sInt;
    if (sInt % 2 === 1 && frac === 0) return base + SWING * STEP;
    return base;
  };

  // Harmonic & structural timeline
  const prog = PROG_MAP[PROG_NAME] ?? PROG_MAP.liquid_uplift;
  const chordFor = bar => {
    const c = CHORDS[prog[Math.floor(bar / CHORD_BARS) % prog.length]];
    return KEY_OFF === 0 ? c : { root: c.root + KEY_OFF, fifth: c.fifth + KEY_OFF, pad: c.pad.map(m => m + KEY_OFF) };
  };
  const { sections, barEnergy, transitionIntoFull, transitionIntoBreak } = buildStructure(cfg, BARS);

  // Smooth Common-Tone Chord Voice Leading (keeps inner pad voices moving by 1-2 semitones instead of blocky jumps)
  function voiceLeadChord(prevNotes, rawNotes, lo = 52, hi = 76) {
    if (!prevNotes || prevNotes.length === 0) return rawNotes;
    const picked = [];
    for (const m of rawNotes) {
      const pc = ((m % 12) + 12) % 12;
      const cands = [];
      for (let oct = lo; oct <= hi; oct++) if (oct % 12 === pc) cands.push(oct);
      if (cands.length === 0) cands.push(m);
      let best = cands[0], bestDist = 999;
      for (const c of cands) {
        if (picked.includes(c)) continue;
        const d = prevNotes.reduce((md, p) => Math.min(md, Math.abs(c - p)), 999);
        if (d < bestDist) { bestDist = d; best = c; }
      }
      if (!picked.includes(best)) picked.push(best);
    }
    return picked.sort((a, b) => a - b);
  }

  // Harmonic Sequence & Motif Cell Composer (less clutter, iconic memorable interval cells + breathing space)
  const rMotif = rngFor('motif', 0);
  const diatonicBasePCs = [9, 11, 0, 2, 4, 5, 7].map(pc => ((pc + KEY_OFF) % 12 + 12) % 12);
  const chordPalette = (ch, lowMidi, highMidi) => {
    const chordPCs = [...new Set(ch.pad.map(m => ((m % 12) + 12) % 12))];
    const scalePCSet = new Set(chordPCs);
    for (const pc of diatonicBasePCs) {
      if (!chordPCs.some(c => { const d = (c - pc + 12) % 12; return d === 1 || d === 11; })) scalePCSet.add(pc);
    }
    const chordNotes = [], scaleNotes = [];
    for (let m = lowMidi; m <= highMidi; m++) {
      const pc = ((m % 12) + 12) % 12;
      if (chordPCs.includes(pc)) chordNotes.push(m);
      if (scalePCSet.has(pc)) scaleNotes.push(m);
    }
    return { chordNotes, scaleNotes };
  };

  // Signature 4-bar call -> sequenced transpose -> gentle answer -> space/breath cells: [step, durSteps, scaleOffsetFromBarAnchor, accent]
  const CELL_ARCHETYPES = [
    { // 0: Liquid floating fifth sigh (5 -> 4 -> 3, sequences on chord 2)
      call:   [[0, 4.5, 4, 1], [6, 3.5, 3, 0], [10, 6.0, 2, 1]],
      answer: [[0, 4.0, 5, 1], [6, 4.0, 4, 0], [10, 5.5, 2, 1]],
      tail:   [[2, 4.0, 1, 0]],
    },
    { // 1: PS2 nostalgic seventh leap (Root -> 5 -> b7 -> 5)
      call:   [[0, 3.0, 0, 1], [3, 3.0, 4, 0], [6, 4.0, 5, 1], [10, 5.5, 4, 0]],
      answer: [[0, 3.0, 2, 1], [3, 3.0, 4, 0], [6, 7.0, 2, 1]],
      tail:   [],
    },
    { // 2: Emotional breakcore arpeggio sigh (9 -> 5 -> 3 -> 1)
      call:   [[0, 2.5, 5, 1], [3, 2.5, 4, 0], [6, 4.0, 2, 1], [10, 5.5, 0, 1]],
      answer: [[0, 3.0, 4, 1], [4, 2.5, 2, 0], [8, 6.5, 1, 1]],
      tail:   [[12, 3.5, 4, 0]],
    },
    { // 3: Bukem / Rhodes lyrical question-answer
      call:   [[2, 4.0, 2, 0], [6, 4.0, 4, 1], [10, 6.0, 3, 0]],
      answer: [[0, 3.5, 4, 1], [6, 6.5, 2, 1]],
      tail:   [[0, 5.0, 0, 0]],
    },
    { // 4: Dusk chime cascade (sparse bell-like descending motif)
      call:   [[0, 3.5, 4, 1], [4, 3.0, 2, 0], [8, 6.5, 0, 1]],
      answer: [[0, 3.5, 5, 1], [3, 3.5, 4, 0], [6, 7.0, 2, 1]],
      tail:   [],
    },
  ];

  const makePhrase = (idx, isChorus) => {
    const rp = rngFor('phrase', idx);
    const archIdx = (Math.floor(rMotif() * CELL_ARCHETYPES.length) + idx * 2) % CELL_ARCHETYPES.length;
    const arch = CELL_ARCHETYPES[archIdx];
    const barSeqShift = rp() < 0.5 ? 1 : -1;
    // Bar 0: primary cell | Bar 1: transposed harmonic sequence | Bar 2: answer | Bar 3: breath / soft pickup
    const barsSpec = [
      arch.call.map(([step, dur, off, acc]) => ({ step, durSteps: dur, off, accent: !!acc, seqShift: 0 })),
      arch.call.map(([step, dur, off, acc]) => ({ step, durSteps: dur, off, accent: !!acc, seqShift: barSeqShift })),
      arch.answer.map(([step, dur, off, acc]) => ({ step, durSteps: dur, off, accent: !!acc, seqShift: isChorus ? 1 : 0 })),
      (isChorus || MELODY_DENS >= 0.72) ? arch.tail.map(([step, dur, off, acc]) => ({ step, durSteps: dur, off, accent: !!acc, seqShift: 0 })) : [],
    ];
    return barsSpec.map((pat, b4) => pat.map((n, i) => ({
      ...n,
      durSteps: Math.max(2.0, n.durSteps * (MELODY_DENS < 0.4 ? 1.2 : 1.0)),
      liftOct: isChorus && b4 === 2 && i === 0 && rp() < 0.55,
      humanTimingSec: (rp() - 0.5) * 0.008,
    })));
  };
  const phraseVerse = makePhrase(0, false);
  const phraseChorus = makePhrase(1, true);
  const melState = { lastMidi: null };

  function realizePhraseBar(phrase, b4, ch, state, { lowMidi, highMidi, targetStartOffset = 7 }) {
    const { chordNotes, scaleNotes } = chordPalette(ch, lowMidi, highMidi);
    if (scaleNotes.length === 0 || chordNotes.length === 0) return [];
    const barSpec = phrase[b4 % 4] ?? [];
    if (barSpec.length === 0) return [];
    // Find chord's clean harmonic anchor closest to target register + bar sequence offset
    const aim = lowMidi + targetStartOffset + (barSpec[0].seqShift || 0) * 2;
    const anchorMidi = chordNotes.reduce((best, m) => Math.abs(m - aim) < Math.abs(best - aim) ? m : best, chordNotes[0]);
    const anchorIdx = scaleNotes.indexOf(anchorMidi) >= 0 ? scaleNotes.indexOf(anchorMidi) : 0;

    const notes = [];
    for (let i = 0; i < barSpec.length; i++) {
      const spec = barSpec[i];
      const idx = Math.max(0, Math.min(scaleNotes.length - 1, anchorIdx + spec.off - 2));
      let chosen = scaleNotes[idx];
      if (spec.accent) {
        chosen = chordNotes.reduce((best, m) => Math.abs(m - chosen) < Math.abs(best - chosen) ? m : best, chordNotes[0]);
      }
      state.lastMidi = chosen;
      const vel = (spec.accent ? 0.88 : 0.64) * (i === barSpec.length - 1 ? 0.94 : 1.0);
      notes.push({
        step: spec.step, durSteps: spec.durSteps, m: chosen, vel,
        accent: spec.accent, liftOct: spec.liftOct, humanSec: spec.humanTimingSec,
      });
    }
    return notes;
  }

  // ---------------------------------------------------------------- events
  const ev = {
    kick: [], snare: [], snareSoft: [], rim: [], hat: [], clubHat: [], ride: [], think: [], perc: [], glitchTick: [],
    tunedTom: [], ricochetClick: [], slingshotWhip: [], cymbalWash: [],
    crash: [], revCym: [], impact: [], riser: [],
    sub: [], glidingSub: [], rubberBass: [], reese: [], pluckBass: [], neuroBass: [], organ: [],
    pad: [], phrygianWall: [], voidDrone: [], choir: [], bell: [], chime: [], blip: [], rhodes: [], flute: [], dubStab: [],
    dreamPluck: [], dreamLead: [], vocalChop: [],
  };
  const add = (list, e) => { e.id = list.length; list.push(e); };

  function emitGlitchBurst(bar, startStep, count = 6, stepDur = 0.5, pitchBase = 0, vel = 0.78) {
    for (let k = 0; k < count; k++) {
      const u = k / Math.max(1, count - 1);
      add(ev.glitchTick, {
        t: T(bar, startStep + k * stepDur, false),
        dur: Math.max(0.025, stepDur * STEP * 0.92),
        v: vel * (0.62 + 0.45 * u),
        pitch: pitchBase + (k % 3 === 2 ? 5 : k * 0.9),
        pan: (k % 2 === 0 ? -1 : 1) * (0.28 + 0.35 * u),
        kind: k % 2 === 0 ? 'rim' : 'grain',
      });
    }
  }

  function emitSnareFill(bar, styleMode) {
    if (styleMode === 'amen' || styleMode === 'climax') {
      const subdiv = AGGRO >= 0.7 || styleMode === 'climax' ? 0.25 : 0.5;
      const count = Math.round(4 / subdiv);
      for (let k = 0; k < count; k++) {
        add(ev.snare, { t: T(bar, 8 + k * subdiv, false), v: 0.28 + 0.55 * (k / count), pitch: -2 + 6 * (k / count), tight: true });
      }
      for (const [s, v, p] of [[12, 0.92, 1], [13, 0.82, 2], [14, 0.9, 3], [14.5, 0.72, 4], [15, 0.96, 5], [15.5, 0.82, 6]]) {
        add(ev.snare, { t: T(bar, s, false), v, pitch: p, tight: true });
      }
    } else if (styleMode === 'ukg') {
      [[13, 0.58, 1], [14, 0.76, 2], [15, 0.92, 3]].forEach(([s, v, p]) => add(ev.snare, { t: T(bar, s), v, pitch: p, tight: true }));
    } else {
      [[12, 0.85, 0], [13, 0.48, 1], [14, 0.68, 2], [15, 0.88, 3]].forEach(([s, v, p]) => add(ev.snare, { t: T(bar, s), v, pitch: p }));
    }
  }

  let lastGlideMidi = null;
  function scheduleBass(bar, ch, pat, cutLastBeat, energyScale = 1) {
    for (const [s, len, semiOff, boom] of pat) {
      if (cutLastBeat && s >= 12) continue;
      const l = cutLastBeat ? Math.min(len, 12 - s) : len;
      const m = ch.root + semiOff;
      if (BASS_STYLE === 'rubber_sub') {
        add(ev.rubberBass, {
          t: T(bar, s), dur: l * STEP, m, bendSemis: semiOff !== 0 ? (semiOff > 0 ? 5 : -4) : (boom ? 3 : -2),
          v: Math.min(1.05, 0.96 * energyScale), boom: !!boom,
        });
        lastGlideMidi = m;
        continue;
      }
      if (BASS_STYLE === 'gliding_sub') {
        add(ev.glidingSub, {
          t: T(bar, s), dur: l * STEP, m, glideFrom: lastGlideMidi,
          v: Math.min(1.05, 0.96 * energyScale), boom: !!boom,
        });
        lastGlideMidi = m;
        if (REESE > 0.25 && energyScale >= 0.85) {
          add(ev.reese, { t: T(bar, s), dur: l * STEP, m: m + 12, v: REESE * 0.36 * energyScale, glideFrom: semiOff !== 0 ? ch.root + 12 : null });
        }
        continue;
      }
      add(ev.sub, { t: T(bar, s), dur: l * STEP, m, v: Math.min(1, 0.95 * energyScale), att: 0.005, boom: !!boom && (JUNGLE > 0 || AGGRO > 0 || KICK_FLAVOR === 'sub808') });
      if (BASS_STYLE === 'warm_pluck') {
        add(ev.pluckBass, { t: T(bar, s), dur: l * STEP, m: m + 12, v: 0.88 * energyScale });
      } else if (BASS_STYLE === 'neuro_fm') {
        add(ev.neuroBass, { t: T(bar, s), dur: l * STEP, m: m + 12, v: (0.8 + 0.3 * AGGRO) * energyScale, glideFrom: semiOff !== 0 ? ch.root + 12 : null });
      } else if (BASS_STYLE === 'ukg_organ') {
        if (ORGAN > 0.05) {
          add(ev.organ, { t: T(bar, s), dur: Math.min(2.6, l) * STEP, chord: ch.pad.slice(0, 3), mBass: m + 12, v: ORGAN * (s === 0 ? 0.75 : 0.92) * energyScale });
        }
        if (REESE > 0.35) add(ev.reese, { t: T(bar, s), dur: l * STEP, m: m + 12, v: REESE * 0.55 * energyScale });
      } else {
        if (REESE > 0) add(ev.reese, { t: T(bar, s), dur: l * STEP, m: m + 12, v: energyScale, glideFrom: semiOff !== 0 ? ch.root + 12 : null });
      }
      if (ORGAN > 0.15 && BASS_STYLE !== 'ukg_organ' && s === 10) {
        add(ev.organ, { t: T(bar, s), dur: 3 * STEP, chord: ch.pad.slice(0, 3), mBass: m + 12, v: ORGAN * 0.65 * energyScale });
      }
    }
  }

  function scheduleDrums(bar, sec, ch, rBar, cutLastBeat, fill, energyScale) {
    const inSlot = bar % CHORD_BARS;
    const odd = bar % 2 === 1;
    const kit = sec === 'halftime' ? 'halftime'
              : (CHOP >= 0.65 && BREAK_KIT === 'twostep' && rBar() < CHOP) ? 'amen'
              : BREAK_KIT;

    if (kit === 'halftime') {
      const kicks = odd ? [[0, 0.95], [6, 0.68], [11, 0.82]] : [[0, 1.0], [10, 0.78]];
      for (const [s, v] of kicks) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v: v * energyScale, pitch: -1 });
      if (STYLE === 'ambient') add(ev.snareSoft, { t: T(bar, 8), v: 0.45 * energyScale, pitch: 0, ghost: true });
      else add(ev.snare, { t: T(bar, 8), v: 0.92 * energyScale, pitch: -1 });
      if (!cutLastBeat) {
        for (const [s, v] of [[3, 0.25], [13, 0.28], [15, 0.34]]) add(ev.rim, { t: T(bar, s), v: v * energyScale });
      }
      const hatInc = STYLE === 'ambient' ? 2 : 1;
      for (let s = 0; s < 16; s += hatInc) {
        if (cutLastBeat && s >= 12) break;
        add(ev.hat, { t: T(bar, s), v: (s % 4 === 2 ? 0.5 : 0.24) * energyScale, kind: s % 8 === 6 ? 'shaker' : 'closed' });
      }
      if (fill && STYLE !== 'ambient') emitSnareFill(bar, 'twostep');
      const bassH = odd ? [[0, 8, 0, true], [8, 4, 7, false], [12, 4, -2, false]] : [[0, 10, 0, true], [10, 6, 3, false]];
      scheduleBass(bar, ch, bassH, cutLastBeat, energyScale);
      return;
    }

    if (kit === 'djrum_lategame') {
      // Consistent, hypnotic, non-stop DjRUM 4:3 rolling hand-drum/tom + tight late-game jungle breakbeat + Neuro/Reese sub
      // Zero cartoon whips, zero scattered blips, zero abrupt groove kills!
      const isFilterRise = sec === 'filter_rise';
      const isPocket = sec === 'lg_pocket';
      const isPeak = sec === 'lg_climaxA' || sec === 'lg_climaxB' || sec === 'lg_ritual';
      const isDrive = sec === 'lg_drive' || sec === 'lg_rollB' || isPeak;

      // 1. Consistent warm, deep, woody 4:3 tuned tom/hand-drum ostinato (wraps cleanly across barlines)
      const tomNotes = [45, 45, 48, 50, 45, 52, 48, 46].map(m => m + KEY_OFF); // Dark A minor / Phrygian low toms
      const gStart = bar * 16;
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        const gStep = gStart + s;
        const isPoly3 = (gStep % 3 === 0);
        const isGhost3 = (isDrive || isPocket) && (gStep % 6 === 5);
        if (isPoly3 || isGhost3) {
          const idx = Math.floor(gStep / 3) % tomNotes.length;
          const tv = (isPoly3 ? 0.78 : 0.44) * (isFilterRise ? 0.76 : isPocket ? 0.84 : energyScale);
          add(ev.tunedTom, {
            t: T(bar, s, false), m: tomNotes[idx], v: tv,
            pan: (((gStep % 4) - 1.5) * 0.22), tight: isGhost3, warm: true,
          });
        }
      }

      // 2. Rock-solid consistent club-jungle kick + crisp dry backbeat snare + rolling jungle ghosts
      const kPat = odd
        ? [[0, 1.0], [6, 0.72], [10, 0.96], [14, 0.70]]
        : [[0, 1.0], [7, 0.68], [10, 0.98]];
      for (const [s, v] of kPat) {
        if (cutLastBeat && s >= 12) continue;
        add(ev.kick, { t: T(bar, s, false), v: v * (isFilterRise ? 0.72 : energyScale), pitch: isPeak ? -1 : 0 });
      }
      add(ev.snare, { t: T(bar, 4, false), v: (isFilterRise ? 0.68 : 0.98) * energyScale, pitch: 0 });
      if (!cutLastBeat) {
        add(ev.snare, { t: T(bar, 12, false), v: (isFilterRise ? 0.75 : 0.96) * energyScale, pitch: 0 });
      }
      // Smooth rolling jungle ghost snares & Think-break upper shuffle (never erratic!)
      const ghosts = odd ? [[2, 0.26], [7, 0.34], [9, 0.30], [15, 0.34]] : [[3, 0.24], [7, 0.32], [9, 0.28], [13.5, 0.28]];
      for (const [s, v] of ghosts) {
        if (cutLastBeat && s >= 12) continue;
        add(ev.snare, { t: T(bar, s, false), v: v * energyScale, pitch: 1, ghost: true, tight: true });
      }
      if (!isFilterRise && !isPocket) {
        for (let s = 0; s < 16; s++) {
          if (cutLastBeat && s >= 12) break;
          add(ev.think, { t: T(bar, s, false), v: (s % 4 === 2 ? 0.72 : s % 2 ? 0.42 : 0.28) * energyScale });
        }
      }

      // 3. Crisp consistent offbeat-8th airy club hats + late-game driving 8th rides from Bar 10 onward
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        const isOff8 = (s === 2 || s === 6 || s === 10 || s === 14);
        add(ev.clubHat, {
          t: T(bar, s, false), v: (isOff8 ? 0.84 : s % 2 ? 0.42 : 0.22) * (isFilterRise ? 0.72 : energyScale),
          open: isOff8 && !isFilterRise && !isPocket, chokeSec: isOff8 ? 1.65 * STEP : 0.8 * STEP,
        });
      }
      if (sec === 'lg_drive' || isPeak) {
        for (let s = 0; s < 16; s += 2) {
          if (cutLastBeat && s >= 12) break;
          add(ev.ride, { t: T(bar, s, false), v: (s % 4 === 2 ? 0.56 : 0.38) * energyScale });
        }
      }

      // Subtle cohesive snare pickup on bar 1 (Villager filter rise) and every 4-bar phrase end
      if (isFilterRise) {
        for (const [s, v, p] of [[12, 0.62, 0], [13, 0.70, 1], [14, 0.82, 2], [15, 0.94, 3]]) {
          add(ev.snare, { t: T(bar, s, false), v, pitch: p, tight: true });
        }
      } else if (fill && !cutLastBeat && sec !== 'lg_ritual') {
        for (const [s, v, p] of [[13, 0.54, 1], [14, 0.72, 2], [14.5, 0.56, 2], [15, 0.86, 3], [15.5, 0.74, 4]]) {
          add(ev.snare, { t: T(bar, s, false), v, pitch: p, tight: true });
        }
      }

      // 4. Late-game Superdemon Bass: Clean mono gliding 808 sub + grinding dark Reese / Neuro-FM layer!
      const b4 = bar % 4;
      const bassPat = isFilterRise
        ? [[0, 8, 0, false], [8, 8, 0, false]]
        : isPocket
          ? [[0, 10, 0, true], [10, 6, 0, false]]
          : (b4 === 3
              ? [[0, 6, 0, true], [6, 4, 1, false], [10, 3, 7, true], [13, 3, 3, false]]
              : (odd ? [[0, 6, 0, true], [6, 4, 1, false], [10, 6, 0, true]]
                     : [[0, 10, 0, true], [10, 6, 0, false]]));
      for (const [s, len, semiOff, boom] of bassPat) {
        if (cutLastBeat && s >= 12) continue;
        const l = cutLastBeat ? Math.min(len, 12 - s) : len;
        const m = ch.root + semiOff;
        add(ev.glidingSub, { t: T(bar, s, false), dur: l * STEP, m, glideFrom: lastGlideMidi, v: (isFilterRise ? 0.58 : 0.95) * energyScale, boom: !!boom });
        lastGlideMidi = m;
        // Layer menacing Reese in rollA/rollB, escalating to grinding Neuro-FM in drive/climax/ritual!
        if (!isFilterRise && !isPocket) {
          add(ev.reese, { t: T(bar, s, false), dur: l * STEP, m: m + 12, v: (isDrive ? 0.88 : 0.58) * energyScale, glideFrom: semiOff !== 0 ? ch.root + 12 : null });
          if (sec === 'lg_drive' || isPeak) {
            add(ev.neuroBass, { t: T(bar, s, false), dur: l * STEP, m: m + 12, v: (isPeak ? 0.82 : 0.62) * energyScale, glideFrom: semiOff !== 0 ? ch.root + 12 : null });
          }
        }
      }
      return;
    }

    if (kit === 'djrum_poly') {
      // DjRUM "I Wander (III)" tactile 4:3 tuned-tom polyrhythms + chopped ricochet jungle breaks + ceremonial stomp
      const isPeak = sec === 'climaxA' || sec === 'climaxB' || sec === 'climax';
      const isFilterRise = sec === 'filter_rise';
      const isPureDjrum = FORM === 'promo_djrum';
      const isDrop2 = sec === 'drop2_club';
      const isTension = sec === 'djrum_tension';

      // 1. Tactile 4:3 polymetric tuned hand-drum / tom gallop (3-step cycle wrapping across barlines!)
      const tomScale = [45, 48, 50, 52, 55, 57, 46, 53].map(m => m + KEY_OFF); // A2, C3, D3, E3, G3, A3, Bb2, F3
      const globalStart = bar * 16;
      const tomDensity = isTension ? 1 : (isPeak || isDrop2 || sec === 'hookA' ? 2 : 1);
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        const gStep = globalStart + s;
        const isPoly3 = (gStep % 3 === 0);
        const isSubHit = tomDensity >= 2 && (gStep % 6 === 2 || gStep % 6 === 5);
        if (isPoly3 || isSubHit) {
          const idx = (Math.floor(gStep / 3) + (isSubHit ? 3 : 0)) % tomScale.length;
          const tv = (isPoly3 ? 0.92 : 0.56) * (isFilterRise ? 0.78 : isTension ? 0.85 : energyScale);
          add(ev.tunedTom, {
            t: T(bar, s, false), m: tomScale[idx], v: tv,
            pan: (((gStep % 5) - 2) * 0.24), tight: isSubHit,
          });
        }
      }
      // Accelerating quintuplet/triplet tom burst at bar ends
      if (!cutLastBeat && (odd || isDrop2 || isFilterRise)) {
        const burstN = isFilterRise ? 6 : 4;
        for (let k = 0; k < burstN; k++) {
          const st = 16 - burstN * 0.65 + k * 0.65;
          add(ev.tunedTom, {
            t: T(bar, st, false), m: tomScale[(k + bar) % 6] + (k >= 3 ? 2 : 0),
            v: (0.65 + 0.1 * k) * energyScale, pan: (k % 2 ? 0.38 : -0.38), tight: true,
          });
        }
      }

      // 2. Kick + Chopped Ricochet Snare / Breakbeat backbone
      if (!isTension) {
        const kPat = isPeak
          ? [[0, 1.0], [2.5, 0.72], [6, 0.80], [10, 0.98], [13.5, 0.74]]
          : isDrop2
            ? [[0, 1.0], [3, 0.78], [7, 0.74], [10, 0.98], [14, 0.80]]
            : (odd ? [[0, 1.0], [3, 0.70], [10, 0.96], [14, 0.76]] : [[0, 1.0], [6, 0.76], [10, 0.96]]);
        for (const [s, v] of kPat) {
          if (cutLastBeat && s >= 12) continue;
          add(ev.kick, { t: T(bar, s, false), v: v * (isFilterRise ? 0.70 : energyScale), pitch: isPeak ? -1 : 0 });
        }
        const sPat = (isDrop2 || isPeak || sec === 'hookA')
          ? (odd ? [[4, 1.0, 0], [10, 0.76, 2], [12, 0.96, 0], [15, 0.78, 3]] : [[4, 1.0, 0], [11, 0.84, 1], [14, 0.90, -1]])
          : [[4, 0.96, 0], [12, 0.94, 0]];
        for (const [s, v, p] of sPat) {
          if (cutLastBeat && s >= 12) continue;
          add(ev.snare, { t: T(bar, s, false), v: v * (isFilterRise ? 0.65 : energyScale), pitch: p, tight: s !== 4 && s !== 12 });
        }
        // Crisp jungle ghost break & airy club hats
        for (const [s, v] of [[2, 0.30], [7, 0.38], [9, 0.34], [13.5, 0.32]]) {
          if (cutLastBeat && s >= 12) continue;
          add(ev.snare, { t: T(bar, s, false), v: v * energyScale, pitch: 2, ghost: true, tight: true });
        }
        for (let s = 0; s < 16; s++) {
          if (cutLastBeat && s >= 12) break;
          const isOff8 = (s === 2 || s === 6 || s === 10 || s === 14);
          add(ev.clubHat, {
            t: T(bar, s, false), v: (isOff8 ? 0.86 : s % 2 ? 0.46 : 0.24) * (isFilterRise ? 0.70 : energyScale),
            open: isOff8 && !isFilterRise, chokeSec: isOff8 ? 1.7 * STEP : 0.8 * STEP,
          });
        }
      } else {
        // djrum_tension (Bars 8-9 in Pure DjRUM): sparse occult tribal percussion + stereo ricochets
        add(ev.kick, { t: T(bar, 0, false), v: 0.75, pitch: -2 });
        add(ev.rim, { t: T(bar, 6, false), v: 0.65 });
        add(ev.rim, { t: T(bar, 11, false), v: 0.72 });
      }

      // 3. Stereo-darting wooden/metallic ricochet clicks (laser deflections!)
      const ricSteps = (isDrop2 || isPeak || isTension)
        ? [[1.5, 76, -0.78], [5, 81, 0.74], [8.5, 79, -0.68], [11.5, 84, 0.82], [14.5, 77, -0.72]]
        : [[2.5, 76, -0.65], [9.5, 81, 0.68], [14.5, 74, -0.62]];
      for (const [s, m, pan] of ricSteps) {
        if (cutLastBeat && s >= 12) continue;
        add(ev.ricochetClick, { t: T(bar, s, false), m: m + KEY_OFF, v: (isPureDjrum ? 0.86 : 0.68) * energyScale, pan });
      }

      // 4. Slingshot laser-whip risers & glitch bursts on key trailer transitions!
      if (isFilterRise) {
        add(ev.slingshotWhip, { t: T(bar, 4, false), dur: 12 * STEP, v: 0.90, fStart: 140, fEnd: 2200 });
        emitGlitchBurst(bar, 12.5, 7, 0.5, 1, 0.82);
      } else if (sec === 'drop1_lift') {
        add(ev.slingshotWhip, { t: T(bar, 0, false), dur: 8 * STEP, v: 0.92, fStart: 180, fEnd: 2600 });
        add(ev.impact, { t: T(bar, 8, false), v: 0.90 });
        emitGlitchBurst(bar, 8.5, 6, 0.5, 2, 0.82);
      } else if ((isDrop2 && odd) || (isTension && odd)) {
        add(ev.slingshotWhip, { t: T(bar, 6, false), dur: 10 * STEP, v: 0.95, fStart: 150, fEnd: 2800 });
      } else if (fill && !cutLastBeat) {
        emitGlitchBurst(bar, 13.0, 6, 0.5, 1, 0.88);
      }

      // 5. Bassline (rubbery bubbling bass in Pure DjRUM, gliding mono 808 sub in Hybrid)
      if (!isFilterRise && !isTension) {
        const b4 = bar % 4;
        const bassPat = isDrop2 || isPeak
          ? (odd ? [[0, 2.5, 0, true], [3, 2.5, 1, false], [6, 3.0, 7, false], [10, 3.5, 0, true], [13.5, 2.5, 12, false]]
                 : [[0, 3.0, 0, true], [3, 3.0, 3, false], [7, 2.5, 1, false], [10, 4.0, 0, true], [14, 2.0, 7, false]])
          : (b4 === 3
              ? [[0, 3.5, 0, true], [4, 3.0, 1, false], [8, 4.0, 7, false], [12, 4.0, 3, false]]
              : [[0, 4.0, 0, true], [4, 3.0, 0, false], [7, 3.0, 3, false], [10, 6.0, 0, true]]);
        scheduleBass(bar, ch, bassPat, cutLastBeat, energyScale);
      } else if (isFilterRise) {
        scheduleBass(bar, ch, [[0, 6, 0, false], [8, 4, 1, false]], false, 0.55);
      }
      return;
    }

    if (kit === 'future_ukg') {
      // Villager-inspired straight-pocket 138-144 BPM UK club / future-garage percussion:
      // punchy syncopated 2-step kick, crisp dry clap-snare on 2 & 4, offbeat-8th airy club hats,
      // woody rim ghosts, and 32nd-note micro-chopped glitch fills.
      const isDrop2 = sec === 'drop2_club';
      const isPeak = sec === 'climaxA' || sec === 'climaxB' || sec === 'climax';
      const isFilterRise = sec === 'filter_rise';
      const kPat = isDrop2
        ? (odd ? [[0, 1.0], [6, 0.80], [10, 0.96], [13.5, 0.64]] : [[0, 1.0], [3, 0.72], [10, 0.96], [14, 0.72]])
        : (odd ? [[0, 1.0], [3, 0.68], [10, 0.95], [14, 0.78]] : [[0, 1.0], [7, 0.74], [10, 0.96]]);
      for (const [s, v] of kPat) {
        if (cutLastBeat && s >= 12) continue;
        add(ev.kick, { t: T(bar, s), v: v * (isFilterRise ? 0.72 : energyScale), pitch: 0 });
      }
      add(ev.snare, { t: T(bar, 4), v: (isFilterRise ? 0.65 : 0.98) * energyScale, pitch: 0 });
      if (!cutLastBeat && !isFilterRise) {
        add(ev.snare, { t: T(bar, 12), v: 1.0 * energyScale, pitch: 0 });
      } else if (isFilterRise) {
        add(ev.snare, { t: T(bar, 12), v: 0.72, pitch: 1, tight: true });
      }
      // Crisp syncopated woody rims & perc ghost clacks
      const rims = isDrop2
        ? [[2, 0.56], [5, 0.42], [7, 0.68], [9, 0.52], [11, 0.46], [15, 0.72]]
        : (odd ? [[2, 0.46], [6, 0.52], [9, 0.58], [13, 0.44], [15, 0.66]]
               : [[3, 0.50], [7, 0.58], [9, 0.46], [11, 0.42], [15, 0.56]]);
      for (const [s, v] of rims) {
        if (cutLastBeat && s >= 12) continue;
        add(ev.rim, { t: T(bar, s), v: v * energyScale });
      }
      // Signature crisp offbeat-8th club hi-hats (steps 2, 6, 10, 14) + pickup ghosts (1, 9)
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        const isOff8 = (s === 2 || s === 6 || s === 10 || s === 14);
        const isPickup = (s === 1 || s === 9 || (isPeak && (s === 5 || s === 13)));
        const hv = isOff8 ? (s === 10 ? 0.96 : 0.86)
                 : isPickup ? (s === 9 ? 0.62 : 0.48)
                 : (s % 4 === 0 ? 0.24 : 0.34);
        add(ev.clubHat, {
          t: T(bar, s),
          v: hv * (isFilterRise ? 0.75 : energyScale),
          open: isOff8 && (!isFilterRise || s >= 10),
          chokeSec: isOff8 ? (1.85 * STEP) : (0.85 * STEP),
        });
      }
      if (isPeak && !cutLastBeat) {
        for (let s = 1; s < 16; s += 2) add(ev.perc, { t: T(bar, s), kind: 'tamb', v: 0.30 * energyScale });
      }
      // Micro-chopped glitch turnaround bursts instead of soft drum rolls
      if (isFilterRise) {
        emitGlitchBurst(bar, 12.5, 7, 0.5, 1, 0.78);
      } else if (fill && !cutLastBeat) {
        emitGlitchBurst(bar, 13.0, 6, 0.5, 0, 0.86);
      } else if (sec === 'drop1_lift') {
        // Precise hit & glitch stutter at bar 4 step 8 (7.50s -> Rainbow Lattice hard cut at 7.67s!)
        emitGlitchBurst(bar, 6.0, 4, 0.5, 0, 0.74);
        add(ev.impact, { t: T(bar, 8, false), v: 0.82 });
      }
      // Rolling gliding mono sub-bass locked to the chord progression
      if (!isFilterRise) {
        const b4 = bar % 4;
        const pcRoot = ((ch.root % 12) + 12) % 12;
        const chordSemis = ch.pad.map(m => ((m % 12) - pcRoot + 12) % 12).filter(s => s > 0);
        const semi3 = chordSemis.find(s => s === 3 || s === 4) ?? 3;
        const semi5 = chordSemis.find(s => s === 6 || s === 7) ?? 7;
        const subPat = isDrop2
          ? (odd ? [[0, 2.5, 0, true], [3, 2.5, 12, false], [6, 3.5, semi5, false], [10, 3.5, 0, true], [13.5, 2.5, semi3, false]]
                 : [[0, 3.0, 0, true], [3, 3.0, 0, false], [7, 2.5, semi5, false], [10, 4.0, 0, true], [14, 2.0, -2, false]])
          : (b4 === 3
              ? [[0, 3.5, 0, true], [3.5, 2.5, 0, false], [6, 4.0, semi5, false], [10, 3.0, 12, true], [13, 3.0, semi3, false]]
              : (odd ? [[0, 3.0, 0, true], [3, 3.5, 0, false], [6.5, 3.5, semi5, false], [10, 4.0, 0, true], [14, 2.0, semi3, false]]
                     : [[0, 4.0, 0, true], [4, 3.0, 0, false], [7, 3.0, semi3, false], [10, 6.0, 0, true]]));
        scheduleBass(bar, ch, subPat, cutLastBeat, energyScale);
      } else {
        // Rising sub pulse under filter_rise
        scheduleBass(bar, ch, [[0, 6, 0, false], [8, 4, 0, false]], false, 0.52);
      }
      return;
    }

    if (kit === 'ukg') {
      const kPat = odd ? [[0, 1], [3, 0.78], [10, 0.92], [14, 0.65]] : [[0, 1], [7, 0.72], [10, 0.95]];
      for (const [s, v] of kPat) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v, pitch: 0 });
      add(ev.snare, { t: T(bar, 4), v: 0.92, pitch: 1, tight: true });
      if (!cutLastBeat) add(ev.snare, { t: T(bar, 12), v: 0.95, pitch: 1, tight: true });
      const rims = odd ? [[2, 0.45], [5, 0.58], [9, 0.62], [11, 0.48], [15, 0.68]] : [[1, 0.38], [6, 0.52], [7, 0.65], [9, 0.55], [15, 0.58]];
      for (const [s, v] of rims) if (!(cutLastBeat && s >= 12)) add(ev.rim, { t: T(bar, s), v });
      if (fill && !cutLastBeat) emitSnareFill(bar, 'ukg');
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        const isOpen = (s === 2 || s === 6 || s === 10 || s === 14);
        add(ev.hat, { t: T(bar, s), v: isOpen ? 0.62 : (s % 2 === 1 ? 0.48 : 0.35), kind: isOpen ? 'open' : 'closed' });
      }
      const bassPat = odd ? [[0, 3, 0, true], [3, 3, 3, false], [6, 4, 7, false], [10, 4, 0, true], [14, 2, -2, false]]
                          : [[0, 3, 0, true], [3, 4, 0, false], [7, 3, 5, false], [10, 6, 0, true]];
      scheduleBass(bar, ch, bassPat, cutLastBeat, energyScale);
      return;
    }

    if (kit === 'amen' || (kit === 'apache' && fill)) {
      const chopVar = (bar + (AGGRO > 0.6 ? inSlot : 0)) % 4;
      if (fill) {
        for (const [s, v, p] of [[0, 1, 0], [2, 0.8, 0], [6, 0.85, -1]]) add(ev.kick, { t: T(bar, s), v, pitch: p });
        add(ev.snare, { t: T(bar, 4), v: 1, pitch: 0 });
        emitSnareFill(bar, sec === 'climax' ? 'climax' : 'amen');
      } else {
        const kPat = chopVar === 0 ? [[0, 1, 0], [2, 0.78, 0], [10, 0.95, 0]]
                   : chopVar === 1 ? [[0, 1, 0], [2, 0.74, 0], [9, 0.7, -1], [11, 0.92, 0]]
                   : chopVar === 2 ? [[0, 0.96, 0], [3, 0.78, 0], [10, 0.95, 0], [14, 0.75, 1]]
                   :                 [[0, 1, 0], [2, 0.82, 0], [7, 0.68, 0], [10, 0.94, 0]];
        for (const [s, v, p] of kPat) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v, pitch: p });

        const sPat = chopVar === 0 ? [[4, 1, 0], [12, 0.96, 0]]
                   : chopVar === 1 ? [[4, 1, 0], [10, 0.88, 1], [14, 0.94, -1]]
                   : chopVar === 2 ? [[4, 0.98, 0], [11, 0.92, 2], [14, 0.8, 0]]
                   :                 [[4, 1, 0], [12, 0.92, 0], [15, 0.84, 3]];
        for (const [s, v, p] of sPat) if (!(cutLastBeat && s >= 12)) add(ev.snare, { t: T(bar, s), v, pitch: p });

        const ghosts = chopVar === 0 ? [[1, 0.22, 0], [7, 0.34, 1], [9, 0.28, 0], [15, 0.32, 2]]
                     : chopVar === 1 ? [[6, 0.28, 0], [7, 0.36, 1], [8, 0.25, 0], [13, 0.3, 2], [15, 0.35, 1]]
                     : chopVar === 2 ? [[1, 0.2, 0], [6, 0.3, 1], [7.5, 0.24, 2], [8, 0.32, 0], [9, 0.26, 1]]
                     :                 [[3, 0.25, 1], [6, 0.28, 0], [9, 0.34, 2], [13.5, 0.26, 3], [14, 0.32, 1]];
        for (const [s, v, p] of ghosts) if (!(cutLastBeat && s >= 12)) add(ev.snare, { t: T(bar, s), v, pitch: p, ghost: true });
        if (!cutLastBeat && rBar() < 0.55 + 0.3 * AGGRO) {
          add(ev.snare, { t: T(bar, (odd ? 12 : 4) - 0.5, false), v: 0.28, pitch: 2, ghost: true, tight: true });
        }
        if ((AGGRO >= 0.65 || sec === 'climax') && !cutLastBeat && inSlot % 2 === 1) {
          for (let k = 0; k < 4; k++) add(ev.snare, { t: T(bar, 14 + k * 0.5, false), v: 0.45 + 0.12 * k, pitch: 1 + k, tight: true });
        }
      }
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        add(ev.think, { t: T(bar, s), v: (s % 4 === 2) ? 0.85 : (s % 2 === 1) ? 0.55 : 0.4 });
      }
    } else if (kit === 'apache') {
      // Bongo-rolled classic Apache syncopation + lively ghosts
      const kicks = odd ? [[0, 1], [6, 0.72], [10, 0.94], [14, 0.62]] : [[0, 1], [3, 0.68], [10, 0.96]];
      for (const [s, v] of kicks) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v, pitch: 0 });
      add(ev.snare, { t: T(bar, 4), v: 0.96, pitch: 0 });
      if (!cutLastBeat) add(ev.snare, { t: T(bar, 12), v: 0.94, pitch: 0 });
      for (const [s, v, p] of [[2, 0.24, 1], [7, 0.3, 1], [9, 0.28, 0], [15, 0.32, 2]]) {
        if (!(cutLastBeat && s >= 12)) add(ev.snare, { t: T(bar, s), v, pitch: p, ghost: true });
      }
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        add(ev.think, { t: T(bar, s), v: s % 4 === 2 ? 0.68 : 0.36 });
      }
    } else if (kit === 'think') {
      // Crisp soulful shuffled Think break with vocal-percussive chop emphasis
      const kicks = odd ? [[0, 1], [2, 0.65], [7, 0.68], [10, 0.92]] : [[0, 1], [10, 0.94], [13.5, 0.55]];
      for (const [s, v] of kicks) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v, pitch: 0 });
      add(ev.snare, { t: T(bar, 4), v: 0.96, pitch: 1, tight: true });
      if (fill) emitSnareFill(bar, 'twostep');
      else {
        add(ev.snare, { t: T(bar, 12), v: 0.94, pitch: 1, tight: true });
        for (const [s, v] of [[5.5, 0.24], [7, 0.32], [9, 0.26], [13.5, 0.28], [15, 0.32]]) {
          if (!(cutLastBeat && s >= 12)) add(ev.snare, { t: T(bar, s), v, pitch: 2, ghost: true, tight: true });
        }
      }
      for (let s = 0; s < 16; s++) {
        if (cutLastBeat && s >= 12) break;
        add(ev.think, { t: T(bar, s), v: s % 4 === 2 ? 0.92 : s % 2 === 1 ? 0.62 : 0.42 });
      }
    } else if (kit === 'techstep') {
      // Sparse mechanical Neuro/Techstep two-step
      const kicks = odd ? [[0, 1], [6, 0.72], [10, 0.98]] : [[0, 1], [10, 0.98]];
      for (const [s, v] of kicks) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v, pitch: 1 });
      add(ev.snare, { t: T(bar, 4), v: 1.0, pitch: -1 });
      if (fill) emitSnareFill(bar, 'twostep');
      else {
        add(ev.snare, { t: T(bar, 12), v: 0.98, pitch: -1 });
        if (!cutLastBeat && rBar() < 0.6) add(ev.snare, { t: T(bar, 15), v: 0.28, pitch: 1, ghost: true, tight: true });
      }
    } else {
      // twostep
      const kicks = odd ? [[0, 1], [7, 0.7], [10, 0.95]] : [[0, 1], [10, 0.95]];
      for (const [s, v] of kicks) if (!(cutLastBeat && s >= 12)) add(ev.kick, { t: T(bar, s), v, pitch: 0 });
      add(ev.snare, { t: T(bar, 4), v: 1, pitch: 0 });
      if (fill) emitSnareFill(bar, 'twostep');
      else {
        add(ev.snare, { t: T(bar, 12), v: 0.95, pitch: 0 });
        const ghosts = odd ? [[2, 0.14], [9, 0.18]] : [[7, 0.18], [9, 0.15], [15, 0.22]];
        if (!cutLastBeat) ghosts.forEach(([s, v]) => add(ev.snare, { t: T(bar, s), v, pitch: 1, ghost: true }));
      }
    }

    // Crisp hats + open hats + rides
    for (let s = 0; s < 16; s++) {
      if (cutLastBeat && s >= 12) break;
      if (s % 2 === 0) add(ev.hat, { t: T(bar, s), v: (s % 4 === 2 ? 0.78 : 0.42) * energyScale, kind: 'closed' });
      else add(ev.hat, { t: T(bar, s), v: (kit === 'techstep' ? 0.45 : 0.34) * energyScale, kind: 'shaker' });
    }
    if ((odd || CHOP > 0.5) && !fill && !cutLastBeat) {
      add(ev.hat, { t: T(bar, 14), v: 0.45, kind: 'open' });
      if (CHOP > 0.5 && inSlot % 2 === 1) add(ev.hat, { t: T(bar, 6), v: 0.4, kind: 'open' });
    }
    if (sec !== 'verse' && (sec === 'fullB' || sec === 'climax' || (JUNGLE >= 0.7 && energyScale > 0.75))) {
      const rideStep = JUNGLE >= 0.5 || kit === 'think' ? 2 : 4;
      for (let s = 0; s < 16; s += rideStep) {
        if (cutLastBeat && s >= 12) break;
        add(ev.ride, { t: T(bar, s), v: (s === 0 ? 0.62 : (s % 4 === 2 ? 0.52 : 0.36)) * (sec === 'climax' ? 1.1 : 1) });
      }
    }

    // Chord-aware 4-bar phrase bassline groove with harmonic turnaround on bar 4
    const b4 = bar % 4;
    const pcRoot = ((ch.root % 12) + 12) % 12;
    const chordSemis = ch.pad.map(m => ((m % 12) - pcRoot + 12) % 12).filter(s => s > 0);
    const semi3 = chordSemis.find(s => s === 3 || s === 4) ?? 3;
    const semi5 = chordSemis.find(s => s === 6 || s === 7) ?? 7;
    const nextRootDiff = ((chordFor(bar + 1).root - ch.root) % 12 + 12) % 12;
    const turnNote = nextRootDiff === 0 ? semi5 : (nextRootDiff > 6 ? nextRootDiff - 11 : nextRootDiff - 1);

    let bassPat;
    if (sec === 'verse') {
      bassPat = b4 === 3
        ? [[0, 8, 0, true], [8, 4, semi5, false], [12, 4, turnNote, false]]
        : (odd ? [[0, 7, 0, true], [7, 3, semi5, false], [10, 6, 0, false]]
               : [[0, 10, 0, true], [10, 6, 0, false]]);
    } else if (AGGRO >= 0.6) {
      bassPat = b4 === 3
        ? [[0, 4, 0, true], [4, 3, 1, false], [7, 3, 12, false], [10, 3, semi5, true], [13, 3, turnNote, false]]
        : (odd ? [[0, 4, 0, true], [4, 3, 1, false], [7, 3, 12, false], [10, 4, 0, true], [14, 2, 6, false]]
               : [[0, 6, 0, true], [6, 4, 1, false], [10, 6, 0, true]]);
    } else if (JUNGLE >= 0.5 || kit === 'apache') {
      bassPat = b4 === 0 ? [[0, 8, 0, true], [8, 2, semi5, false], [10, 6, 0, true]]
              : b4 === 1 ? [[0, 6, 0, true], [6, 4, 12, false], [10, 6, (inSlot === CHORD_BARS - 1 ? semi5 : 0), true]]
              : b4 === 2 ? [[0, 7, 0, true], [7, 3, semi3, false], [10, 6, 0, true]]
              :            [[0, 6, 0, true], [6, 4, semi5, false], [10, 3, 12, false], [13, 3, turnNote, false]];
    } else {
      bassPat = b4 === 0 ? [[0, 8, 0, false], [10, 6, 0, false]]
              : b4 === 1 ? [[0, 7, 0, false], [7, 3, semi5, false], [10, 6, 0, false]]
              : b4 === 2 ? [[0, 6, 0, false], [6, 4, semi3, false], [10, 6, 0, false]]
              :            [[0, 6, 0, false], [6, 4, semi5, false], [10, 3, 12, false], [13, 3, turnNote, false]];
    }
    scheduleBass(bar, ch, bassPat, cutLastBeat, energyScale);
  }

  // Schedule full loop bar-by-bar
  const intoBreakSet = new Set(transitionIntoBreak.map(b => b - 1));
  const intoFullPrevSet = new Set(transitionIntoFull.map(b => b - 1));
  let prevPadNotes = null;
  for (let bar = 0; bar < BARS; bar++) {
    const sec = sections[bar];
    const nextSec = bar + 1 < BARS ? sections[bar + 1] : sections[0];
    const ch = chordFor(bar);
    const inSlot = bar % CHORD_BARS;
    const odd = bar % 2 === 1;
    const energy = barEnergy[bar];
    const full = [
      'verse', 'fullA', 'fullB', 'climax', 'halftime',
      'filter_rise', 'drop1_raw', 'drop1_lift', 'hookA', 'drop2_club', 'climaxA', 'climaxB', 'djrum_tension',
      'lg_rollA', 'lg_rollB', 'lg_pocket', 'lg_drive', 'lg_climaxA', 'lg_climaxB', 'lg_ritual',
    ].includes(sec);
    const rBar = rngFor('bar', bar);

    const isPromo = FORM === 'promo_kinetic' || FORM === 'promo_hybrid' || FORM === 'promo_djrum' || FORM === 'promo_lategame_djrum';
    const isPhraseFill = (bar % 8 === 7) || intoBreakSet.has(bar) || (bar === BARS - 1 && !isPromo)
      || (isPromo && (bar === 7 || bar === 11 || bar === 15));
    const cutLastBeat = (intoBreakSet.has(bar) && sec !== 'hookA' && sec !== 'climaxB' && sec !== 'ritual_build' && sec !== 'djrum_tension' && sec !== 'lg_ritual') || nextSec === 'outro';

    if (sec === 'void_intro') {
      // Bar 0 (0.00-1.67s): Abyssal low-passed cathedral sub-drone (matches Title & Portal collapse)
      add(ev.voidDrone, { t: T(bar, 0, false), dur: 2.0 * BAR, root: ch.root, notes: ch.pad, v: 0.92 });
      add(ev.revCym, { tEnd: T(bar + 2, 0, false), dur: 1.55, v: 0.72 });
    } else if (sec === 'stasis_vacuum') {
      // Bars 8-9 (13.33-16.67s): THE STASIS FREEZE (Dark Bastion/Warden Focus!)
      const isVacStart = bar === 0 || sections[bar - 1] !== 'stasis_vacuum';
      if (isVacStart) {
        add(ev.impact, { t: T(bar, 0, false), v: 0.92 });
        add(ev.voidDrone, { t: T(bar, 0, false), dur: 2.0 * BAR, root: ch.root, notes: ch.pad, v: 0.62 });
      } else {
        // Bar 9 beats 3-4: crisp filtered stutter & reverse breath (+ slingshot whip in hybrid!) into Drop 2!
        if (FORM === 'promo_hybrid') add(ev.slingshotWhip, { t: T(bar, 6, false), dur: 10 * STEP, v: 0.90, fStart: 150, fEnd: 2400 });
        emitGlitchBurst(bar, 11.0, 5, 0.5, 2, 0.68);
        add(ev.snare, { t: T(bar, 14, false), v: 0.74, pitch: 2, tight: true });
        add(ev.snare, { t: T(bar, 15, false), v: 0.92, pitch: 3, tight: true });
        add(ev.revCym, { tEnd: T(bar + 1, 0, false), dur: 1.1, v: 0.85 });
      }
    } else if (sec === 'ritual_build') {
      // Bars 16-17 (26.67-30.00s): THE FINAL RITUAL (Containment Lock -> 5-Point Star Shatter at 30.00s!)
      const isFirstRit = bar === 0 || sections[bar - 1] !== 'ritual_build';
      const isDjrumStyle = FORM === 'promo_hybrid' || FORM === 'promo_djrum';
      if (isFirstRit) {
        // Bar 16 (26.67-28.33s): Tense half-time ritual containment lock (ceremonial stomp in DjRUM modes!)
        add(ev.impact, { t: T(bar, 0, false), v: 0.82 });
        add(ev.kick, { t: T(bar, 0), v: 0.88, pitch: -1 });
        add(ev.kick, { t: T(bar, 10), v: 0.74, pitch: -1 });
        add(ev.rim, { t: T(bar, 8), v: 0.66 });
        if (isDjrumStyle) {
          for (const [st, m] of [[0, 45], [3, 46], [6, 52], [9, 53], [12, 57], [15, 58]]) {
            add(ev.tunedTom, { t: T(bar, st, false), m: m + KEY_OFF, v: 0.82, pan: (st % 2 ? 0.28 : -0.28), tight: false });
          }
          add(ev.phrygianWall, { t: T(bar, 0, false), dur: 2.0 * BAR, notes: [45, 57, 58, 60, 64, 65].map(m => m + KEY_OFF), v: 0.95, att: 0.4, rel: 1.1 });
        }
        add(ev.glidingSub, { t: T(bar, 0), dur: 16 * STEP, m: 33 + KEY_OFF, glideFrom: lastGlideMidi, v: 0.74, boom: true });
        lastGlideMidi = 33 + KEY_OFF;
        for (let s = 0; s < 16; s += 2) add(ev.clubHat, { t: T(bar, s), v: s % 4 === 2 ? 0.42 : 0.18, open: false, chokeSec: 1.0 * STEP });
      } else {
        // Bar 17 (28.33-30.00s): 5-point pentagram star climb + accelerating glitch/snare riser straight into 30.00s!
        add(ev.glidingSub, { t: T(bar, 0), dur: 15.2 * STEP, m: 33 + KEY_OFF, glideFrom: 33 + KEY_OFF, v: 1.0, boom: false });
        add(ev.riser, { t: T(bar, 0, false), dur: BAR, v: 0.98 });
        add(ev.revCym, { tEnd: T(bar + 1, 0, false), dur: 1.4, v: 0.96 });
        if (isDjrumStyle) {
          add(ev.slingshotWhip, { t: T(bar, 2, false), dur: 14 * STEP, v: 1.0, fStart: 130, fEnd: 3200 });
          add(ev.cymbalWash, { t: T(bar, 0, false), dur: BAR, v: 0.95 });
          // Accelerating 5-star tuned-tom climb
          const tClimb = [45, 48, 50, 52, 57, 60, 62, 64];
          for (let k = 0; k < 12; k++) {
            add(ev.tunedTom, { t: T(bar, k * 1.25, false), m: tClimb[Math.min(tClimb.length - 1, Math.floor(k * 0.7))] + KEY_OFF, v: 0.72 + 0.025 * k, pan: (k % 2 ? 0.35 : -0.35), tight: true });
          }
        }
        if (FORM !== 'promo_djrum') {
          // 5 ascending star slashes on A minor pentatonic (A4, C5, D5, E5, A5)
          const starSteps = [[0, 69, 'oh', 'ah'], [3, 72, 'oh', 'ah'], [6, 74, 'ah', 'oh'], [9, 76, 'oh', 'ah'], [12, 81, 'ah', 'oo']];
          for (const [st, m, v1, v2] of starSteps) {
            add(ev.vocalChop, {
              t: T(bar, st, false), dur: 2.8 * STEP, m: m + KEY_OFF,
              v: 0.82 + 0.04 * (st / 3), vStart: v1, vEnd: v2, scoop: 0.6,
              gateCut: false, pan: ((st % 2) ? 0.22 : -0.22), shimmer: st >= 9, wetBoost: st >= 12,
            });
          }
        }
        // Accelerating snare + glitch ratchet into 30.00s
        for (const [s, v, p] of [[0, 0.55, 0], [4, 0.68, 1], [8, 0.78, 2], [10, 0.84, 2], [12, 0.90, 3], [13, 0.94, 4], [14, 0.98, 5], [14.5, 1.0, 6], [15, 1.0, 7]]) {
          add(ev.snare, { t: T(bar, s, false), v, pitch: p, tight: true });
        }
        emitGlitchBurst(bar, 12.0, 8, 0.5, 3, 0.86);
      }
    } else if (sec === 'halo_outro') {
      // Bars 18-21 (30.00-36.57s): SHATTER IMPACT -> WIDE-STEREO CATHEDRAL HALO (clears by 33.8s for Victory Chimes!)
      const isHaloStart = bar === 0 || sections[bar - 1] !== 'halo_outro';
      if (isHaloStart) {
        add(ev.impact, { t: T(bar, 0, false), v: 1.0 });
        add(ev.crash, { t: T(bar, 0, false), v: 0.76 });
        add(ev.voidDrone, { t: T(bar, 0, false), dur: 2.1 * BAR, root: 33 + KEY_OFF, notes: [57 + KEY_OFF, 60 + KEY_OFF, 64 + KEY_OFF, 71 + KEY_OFF], v: 0.58 });
        if (FORM === 'promo_lategame_djrum') {
          // Single resonant late-game Vespers choir chord + high A5 dark bell decaying into Sanctus Victory Chimes!
          add(ev.bell, { t: T(bar, 0, false), m: 81 + KEY_OFF, v: 0.62, pan: 0 });
          add(ev.blip, { t: T(bar, 0.5, false), dur: 1.2, m: 76 + KEY_OFF, v: 0.54, pan: 0 });
        } else if (FORM !== 'promo_djrum') {
          add(ev.vocalChop, {
            t: T(bar, 0.5, false), dur: 1.15, m: 76 + KEY_OFF,
            v: 0.72, vStart: 'ah', vEnd: 'oo', scoop: 0.7, gateCut: false, pan: 0, shimmer: true, wetBoost: true,
          });
        }
      }
    } else if (full) {
      // Extra late-game Superdemon ritual / climax layers when running promo_lategame_djrum
      if (FORM === 'promo_lategame_djrum') {
        if (sec === 'lg_climaxA' || sec === 'lg_climaxB') {
          if (bar === 12 || bar === 14) {
            add(ev.phrygianWall, {
              t: T(bar, 0, false), dur: 2.0 * BAR,
              notes: [45, 57, 58, 60, 64, 65].map(m => m + KEY_OFF),
              v: sec === 'lg_climaxB' ? 1.0 : 0.85, att: 0.5, rel: 1.2,
            });
          }
          if (sec === 'lg_climaxB') add(ev.cymbalWash, { t: T(bar, 0, false), dur: BAR, v: 0.90 });
        } else if (sec === 'lg_ritual') {
          const isRitBar2 = bar > 0 && sections[bar - 1] === 'lg_ritual';
          if (!isRitBar2) {
            add(ev.phrygianWall, {
              t: T(bar, 0, false), dur: 2.0 * BAR,
              notes: [45, 57, 58, 60, 64, 65].map(m => m + KEY_OFF), v: 0.96, att: 0.35, rel: 1.0,
            });
          } else {
            // Bar 17 (28.33-30.00s): 5-point pentagram star climb in late-game Sung Vesper blips + FM bells + snare/cymbal surge!
            add(ev.riser, { t: T(bar, 0, false), dur: BAR, v: 0.95 });
            add(ev.revCym, { tEnd: T(bar + 1, 0, false), dur: 1.35, v: 0.95 });
            add(ev.cymbalWash, { t: T(bar, 0, false), dur: BAR, v: 0.96 });
            const starDeg = [[0, 69], [3, 72], [6, 74], [9, 76], [12, 81]];
            for (const [st, m] of starDeg) {
              add(ev.blip, { t: T(bar, st, false), dur: 0.55, m: m + KEY_OFF, v: 0.72, pan: (st % 2 ? 0.24 : -0.24) });
              add(ev.bell, { t: T(bar, st, false), m: m + KEY_OFF, v: 0.62, pan: (st % 2 ? -0.26 : 0.26) });
            }
            for (const [s, v, p] of [[8, 0.72, 1], [10, 0.80, 2], [12, 0.88, 3], [13, 0.92, 4], [14, 0.96, 5], [14.5, 0.98, 6], [15, 1.0, 7]]) {
              add(ev.snare, { t: T(bar, s, false), v, pitch: p, tight: true });
            }
          }
        }
      }
      const drumScale = sec === 'verse' ? 0.68 + 0.14 * energy : 0.78 + 0.25 * energy;
      scheduleDrums(bar, sec, ch, rBar, cutLastBeat, isPhraseFill, drumScale);
      // Hand percussion layer (bongos / congas / tambourine), held back in pocket verse
      if (PERC > 0.08 && STYLE !== 'ambient' && (sec !== 'verse' || odd)) {
        const bongoSteps = BREAK_KIT === 'apache'
          ? [[2, 'hi', 0.85], [3, 'lo', 0.7], [5, 'hi', 0.75], [8, 'lo', 0.8], [11, 'hi', 0.9], [14, 'lo', 0.72]]
          : [[3, 'hi', 0.65], [6, 'lo', 0.55], [11, 'hi', 0.7], [14, 'lo', 0.52]];
        const percGain = sec === 'verse' ? PERC * 0.55 : PERC;
        for (const [s, kind, v] of bongoSteps) {
          if (cutLastBeat && s >= 12) continue;
          if (rBar() < 0.35 + 0.65 * percGain) add(ev.perc, { t: T(bar, s), kind, v: v * percGain });
        }
        if (sec === 'fullB' || sec === 'climax' || (BREAK_KIT === 'think' && sec !== 'verse')) {
          for (let s = 1; s < 16; s += 2) {
            if (cutLastBeat && s >= 12) break;
            add(ev.perc, { t: T(bar, s), kind: 'tamb', v: 0.42 * percGain * (s % 4 === 3 ? 1.2 : 0.75) });
          }
        }
      }
    } else if (sec === 'drift') {
      if (bar >= 2 && JUNGLE >= 0.5) {
        for (const [s, v] of [[0, 0.32], [4, 0.42], [7, 0.22], [10, 0.32], [14, 0.26]]) {
          add(ev.snareSoft, { t: T(bar, s), v, pitch: 2, ghost: true });
        }
      } else if (STYLE !== 'ambient') {
        if (bar >= 2) add(ev.kick, { t: T(bar, 0), v: 0.50, pitch: 0 });
        if (bar >= 3 && nextSec !== 'break') add(ev.kick, { t: T(bar, 10), v: 0.42, pitch: 0 });
        if (bar >= 1 && !intoFullPrevSet.has(bar)) add(ev.snareSoft, { t: T(bar, 8), v: 0.44, pitch: 0 });
      }
      if (intoFullPrevSet.has(bar) && STYLE !== 'ambient') {
        for (let s = 4; s < 16; s++) add(ev.snareSoft, { t: T(bar, s), v: 0.22 + 0.58 * (s - 4) / 11, pitch: (s - 4) * 0.4 });
      }
      if (bar >= 1) for (let s = 0; s < 16; s++) add(ev.hat, { t: T(bar, s), v: s % 4 === 2 ? 0.26 : 0.12, kind: 'closed' });
      if (inSlot === 0) {
        add(ev.sub, { t: T(bar), dur: CHORD_BARS * BAR, m: ch.root, v: 0.60, att: 0.75, rel: 0.6, boom: false });
        if (REESE > 0.5) add(ev.reese, { t: T(bar), dur: CHORD_BARS * BAR, m: ch.root + 12, v: 0.56 });
      }
    } else if (sec === 'break') {
      const isBreakStart = bar === 0 || sections[bar - 1] !== 'break';
      if (isBreakStart) {
        let lenBars = 1;
        while (bar + lenBars < BARS && sections[bar + lenBars] === 'break') lenBars++;
        add(ev.sub, { t: T(bar), dur: lenBars * BAR, m: ch.root, v: 0.56, att: 0.9, rel: 0.5, boom: true });
        if (REESE > 0.4) add(ev.reese, { t: T(bar), dur: lenBars * BAR, m: ch.root + 12, v: 0.74 });
      }
      if (intoFullPrevSet.has(bar) && STYLE !== 'ambient') {
        const roll = [0, 4, 6, 8, 10, 12, 13, 14, 14.5, 15, 15.5];
        roll.forEach((s, k) => add(ev.snareSoft, { t: T(bar, s, false), v: 0.2 + 0.68 * k / (roll.length - 1), pitch: k * 0.5 }));
      }
      if (HOLLOW >= 0.5 || LEAD_STYLE === 'choir_blips') {
        if (inSlot === 0) {
          const blipNotes = ch.pad.slice(0, 4).map(m => m + 12);
          blipNotes.forEach((m, k) => add(ev.blip, { t: T(bar, k * 2), dur: 0.55, m, v: 0.54, pan: (k - 1.5) * 0.22 }));
        }
      }
    } else if (sec === 'outro') {
      const isOutroStart = bar === 0 || sections[bar - 1] !== 'outro';
      if (isOutroStart) {
        let lenBars = 1;
        while (bar + lenBars < BARS && sections[bar + lenBars] === 'outro') lenBars++;
        add(ev.sub, { t: T(bar), dur: lenBars * BAR * 0.95, m: ch.root, v: 0.48, att: 0.6, rel: 1.4, boom: false });
      }
      if (bar <= BARS - 2) {
        for (let s = 0; s < 16; s += 2) add(ev.hat, { t: T(bar, s), v: s % 4 === 2 ? 0.22 : 0.11, kind: 'closed' });
      }
    }

    // Pads, Rhodes & Choir (smooth common-tone voice leading, clean Rhodes space without saw clash)
    const secStart = bar === 0 || sections[bar - 1] !== sec;
    const suppressPad = sec === 'void_intro' || sec === 'filter_rise' || sec === 'halo_outro'
      || (sec === 'drop1_raw' && bar % 2 === 0)
      || (sec === 'lg_rollA' && bar < 4);
    if (!suppressPad && (inSlot === 0 || secStart)) {
      let durBars = 1;
      while (bar + durBars < BARS && ((bar + durBars) % CHORD_BARS !== 0) && sections[bar + durBars] === sec) durBars++;
      const att = (sec === 'break' || sec === 'outro' || sec === 'stasis_vacuum') ? 0.85 : (CHORD_BARS === 1 ? 0.14 : CHORD_BARS === 2 ? 0.55 : 0.95);
      const rawPadNotes = (sec === 'drift' || sec === 'break' || sec === 'halftime' || sec === 'outro' || sec === 'stasis_vacuum' || sec === 'climaxA' || sec === 'climaxB')
        ? ch.pad
        : ch.pad.slice(0, 4);
      const padNotes = voiceLeadChord(prevPadNotes, rawPadNotes, 52, 75);
      prevPadNotes = padNotes;

      const padVolScale = sec === 'verse' ? 0.78
                        : sec === 'drop1_raw' ? 0.32
                        : sec === 'drop2_club' ? 0.56
                        : sec === 'stasis_vacuum' ? 0.92
                        : sec === 'outro' ? 0.85 : 1.0;
      const strumSec = (sec === 'drift' || sec === 'break' || sec === 'verse' || sec === 'outro' || sec === 'stasis_vacuum') ? 0.024 : 0.010;
      // DjRUM occult Phrygian horn/cathedral wall swells across Eclipse (climaxA) & Overload (climaxB)!
      if (PAD_STYLE === 'phrygian_wall' && (sec === 'climaxA' || sec === 'climaxB' || sec === 'djrum_tension')) {
        if (secStart || bar % 2 === 0) {
          add(ev.phrygianWall, {
            t: T(bar, 0, false), dur: Math.min(2, BARS - bar) * BAR,
            notes: ch.pad, v: sec === 'djrum_tension' ? 0.62 : sec === 'climaxB' ? 1.05 : 0.92,
            att: sec === 'djrum_tension' ? 0.9 : 0.55, rel: 1.4,
          });
        }
        if (sec === 'climaxB') {
          // DjRUM +10.5 dB white-hot cymbal wash rupture on Overload!
          add(ev.cymbalWash, { t: T(bar, 0, false), dur: BAR, v: 0.92 });
        }
      }
      padNotes.forEach((m, k) => {
        if (PAD_STYLE === 'rhodes_pad') {
          add(ev.rhodes, {
            t: T(bar, 0, false) + k * strumSec, dur: durBars * BAR * 0.96, m,
            v: 0.62 * padVolScale, padMode: true, pan: ((k / Math.max(1, padNotes.length - 1)) - 0.5) * 0.55,
          });
        }
        // When Rhodes leads the harmony, tuck pad softly behind in atmospheric peaks rather than masking tines with raw saws
        if ((PAD_STYLE !== 'rhodes_pad' && PAD_STYLE !== 'phrygian_wall') || sec === 'break' || sec === 'drift' || sec === 'climax' || sec === 'stasis_vacuum' || (PAD_STYLE === 'phrygian_wall' && FORM === 'promo_hybrid' && sec === 'hookA')) {
          add(ev.pad, {
            t: T(bar, 0, false), dur: durBars * BAR, m, att,
            rel: Math.min(2.2, durBars * BAR * 0.45),
            v: PAD_STYLE === 'rhodes_pad' ? 0.52 * padVolScale : padVolScale,
          });
        }
      });
      const choirMult = (LEAD_STYLE === 'vocal_chops' && sec !== 'stasis_vacuum' && sec !== 'halo_outro') ? 0.0
                      : (sec === 'verse' || sec === 'drop1_raw' || sec === 'drop2_club' || sec === 'ritual_build') ? 0.0
                      : (sec === 'fullA' || sec === 'hookA') ? 0.34
                      : (sec === 'break' || sec === 'drift' || sec === 'outro' || sec === 'stasis_vacuum') ? 0.48
                      : 0.54 + 0.28 * energy;
      const choirEnv = choirMult * (0.68 + 0.32 * AIR) * (PAD_STYLE === 'velvet_poly' ? 0.50 : 1.0);
      if (choirEnv > 0.08) {
        for (const m of padNotes.slice(-2)) {
          add(ev.choir, { t: T(bar, 0, false), dur: durBars * BAR, m: m + 12, v: choirEnv, att: Math.min(1.2, durBars * 0.35), rel: 1.8 });
        }
      }
    }

    // Lead / Melodic Layer (restrained pocket: verse plays call bars only; chorus/break open up with harmonic sequences)
    const b4 = bar % 4;
    const isChorus = sec === 'fullB' || sec === 'climax' || sec === 'break';
    const activePhrase = isChorus ? phraseChorus : phraseVerse;
    const melRange = LEAD_STYLE === 'dream_lead'
      ? { lowMidi: 64 + KEY_OFF, highMidi: 82 + KEY_OFF, targetStartOffset: 9 }
      : (LEAD_STYLE === 'fm_bell' && DARK >= 0.7)
        ? { lowMidi: 57 + KEY_OFF, highMidi: 75 + KEY_OFF, targetStartOffset: 8 }
        : { lowMidi: 67 + KEY_OFF, highMidi: 84 + KEY_OFF, targetStartOffset: 8 };
    const motif = realizePhraseBar(activePhrase, b4, ch, melState, melRange);
    const playPhraseBar = sec === 'outro'
      ? (secStart && motif.length > 0 ? [motif[0]] : [])
      : sec === 'drift'
        ? (b4 === 0 ? motif.filter((_, i) => i < 2) : [])
        : sec === 'verse'
          ? (b4 === 0 || b4 === 2 ? motif : [])
          : motif;
    const melBrightness = (sec === 'break' || sec === 'climax') ? 1.25 : sec === 'verse' ? 0.72 : 1.0;

    if (LEAD_STYLE === 'dream_pluck') {
      for (const { step, durSteps, m, vel, liftOct, humanSec } of playPhraseBar) {
        if (cutLastBeat && step >= 12) continue;
        add(ev.dreamPluck, {
          t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP * (sec === 'break' ? 1.35 : 1.05), m,
          v: vel * (sec === 'drift' || sec === 'outro' ? 0.65 : 0.92),
          bright: melBrightness, pan: ((m % 5) - 2) * 0.14,
        });
        if ((sec === 'fullB' || sec === 'climax') && liftOct) {
          add(ev.dreamPluck, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP, m: m + 12, v: vel * 0.38, bright: 1.15, pan: ((m % 3) - 1) * 0.25 });
        }
      }
      if (sec === 'break' && b4 === 2 && playPhraseBar.length > 0) {
        add(ev.bell, { t: T(bar, playPhraseBar[0].step), m: playPhraseBar[0].m + 12, v: 0.32, pan: -0.35 });
      }
    } else if (LEAD_STYLE === 'dream_lead') {
      let prevM = null;
      for (const { step, durSteps, m, vel, liftOct, humanSec } of playPhraseBar) {
        if (cutLastBeat && step >= 12) continue;
        add(ev.dreamLead, {
          t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP * 1.22, m, glideFrom: prevM,
          v: vel * (sec === 'drift' || sec === 'outro' ? 0.68 : 0.92),
          bright: melBrightness, pan: ((m % 3) - 1) * 0.18,
        });
        if (sec === 'climax' && liftOct) {
          add(ev.dreamPluck, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP, m: m + 12, v: vel * 0.35, bright: 1.2, pan: 0.28 });
        }
        prevM = m;
      }
    } else if (LEAD_STYLE === 'rhodes_stab') {
      if ((full && inSlot % 2 === 0) || (sec === 'break' && inSlot === 0)) {
        const steps = odd ? [[3, 2.2, 0.75], [10, 2.5, 0.82]] : [[0, 3.0, 0.9], [6, 2.0, 0.68], [11, 2.5, 0.78]];
        for (const [s, len, v] of steps) {
          if (cutLastBeat && s >= 12) continue;
          ch.pad.slice(0, 4).forEach((m, k) => {
            add(ev.rhodes, { t: T(bar, s + k * 0.04), dur: len * STEP, m: m + 12, v: v * 0.45, pan: (k - 1.5) * 0.22 });
          });
        }
      }
      if ((sec === 'break' || sec === 'fullB') && playPhraseBar.length > 0) {
        for (const { step, durSteps, m, vel, humanSec } of playPhraseBar.slice(0, 3)) {
          if (cutLastBeat && step >= 12) continue;
          add(ev.dreamPluck, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP, m, v: vel * 0.55, bright: 0.85, pan: 0.18 });
        }
      }
    } else if (LEAD_STYLE === 'ethereal_flute') {
      let prevM = null;
      for (const { step, durSteps, m, vel, humanSec } of playPhraseBar) {
        if (cutLastBeat && step >= 12) continue;
        add(ev.flute, {
          t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP * 1.35, m, glideFrom: prevM,
          v: vel * (sec === 'break' ? 0.84 : 0.74), pan: ((m % 3) - 1) * 0.2,
        });
        prevM = m;
      }
    } else if (LEAD_STYLE === 'sparse_dub') {
      if ((bar % 2 === 0 || rBar() < 0.45 * MELODY_DENS) && !cutLastBeat && sec !== 'outro') {
        const hitSteps = sec === 'break' ? [0, 8] : [3, 10];
        for (const s of hitSteps) {
          add(ev.dubStab, { t: T(bar, s), dur: 1.8 * STEP, chord: ch.pad.slice(0, 4), v: 0.65 + 0.2 * energy, pan: s === 3 ? -0.35 : 0.35 });
        }
      }
      if (sec === 'break' && playPhraseBar.length > 0) {
        for (const { step, durSteps, m, vel, humanSec } of playPhraseBar.slice(0, 2)) {
          add(ev.dreamLead, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP, m, v: vel * 0.55, bright: 0.75, pan: 0 });
        }
      }
    } else if (LEAD_STYLE === 'choir_blips') {
      for (const { step, durSteps, m, vel, humanSec } of playPhraseBar) {
        if (cutLastBeat && step >= 12) continue;
        add(ev.blip, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: Math.min(0.45, durSteps * STEP * 0.9), m, v: vel * 0.62, pan: ((m % 3) - 1) * 0.28 });
      }
    } else if (LEAD_STYLE === 'ricochet_occult') {
      // Pure DjRUM vocal-less lead layer: leaves mid hollow for game SFX, fires sparse haunted choir blips & extra ricochet pings
      if (sec === 'djrum_tension' || sec === 'hookA' || sec === 'climaxA' || sec === 'climaxB') {
        if (bar % 2 === 0 && !cutLastBeat) {
          add(ev.blip, { t: T(bar, 10, false), dur: 0.34, m: ch.pad[2] + 12, v: 0.42, pan: -0.45 });
        }
      }
    } else if (LEAD_STYLE === 'vocal_chops') {
      // Original soulful chopped vocal-formant hook (spacious, emotive, rhythmic R&B slices + warm velvet chord punches)
      const kOff = KEY_OFF;
      if (sec === 'void_intro' || sec === 'filter_rise' || sec === 'halo_outro' || sec === 'ritual_build') {
        // Handled explicitly in section blocks above
      } else if (sec === 'drop1_raw') {
        if (bar % 2 === 1) {
          add(ev.vocalChop, { t: T(bar, 10), dur: 2.4 * STEP, m: 72 + kOff, v: 0.60, vStart: 'oh', vEnd: 'ah', scoop: 0.5, gateCut: true, pan: 0.18, shimmer: false, wetBoost: false });
        }
      } else if (sec === 'drop1_lift') {
        const liftChops = [
          [0, 1.8, 69, 'oh', 'ah', 0.0, true, -0.16, false],
          [3, 1.8, 72, 'ah', 'oh', 0.4, true, 0.18, false],
          [8, 4.4, 76, 'oh', 'ah', 0.8, false, 0.0, true],
        ];
        for (const [st, d, m, v1, v2, sc, gc, pan, sh] of liftChops) {
          add(ev.vocalChop, { t: T(bar, st), dur: d * STEP, m: m + kOff, v: 0.88, vStart: v1, vEnd: v2, scoop: sc, gateCut: gc, pan, shimmer: sh, wetBoost: false });
        }
      } else if (sec === 'stasis_vacuum') {
        // Solitary suspended echoing vocal sigh ("time moves slow" weightless stasis freeze -> drenched in wide halo!)
        if (bar % 2 === 0) {
          add(ev.vocalChop, { t: T(bar, 1.0, false), dur: 5.0 * STEP, m: 76 + kOff, v: 0.86, vStart: 'oh', vEnd: 'ah', scoop: 0.7, gateCut: false, pan: -0.24, shimmer: true, wetBoost: true });
          add(ev.vocalChop, { t: T(bar, 9.0, false), dur: 4.5 * STEP, m: 72 + kOff, v: 0.72, vStart: 'ah', vEnd: 'oo', scoop: -0.5, gateCut: false, pan: 0.28, shimmer: true, wetBoost: true });
        } else {
          add(ev.vocalChop, { t: T(bar, 2.0, false), dur: 4.2 * STEP, m: 71 + kOff, v: 0.66, vStart: 'oh', vEnd: 'oo', scoop: 0.4, gateCut: false, pan: 0.0, shimmer: false, wetBoost: true });
        }
      } else if (sec === 'drop2_club') {
        // Darker, stripped hypnotic club percussive vocal-formant slices (sparse, tight, rhythmic pocket!)
        const clubPat = odd
          ? [[0, 1.5, 69, 'oh', 'ah', -0.18], [6, 1.6, 72, 'ah', 'oo', 0.20], [10, 2.5, 76, 'oh', 'ah', -0.12]]
          : [[0, 1.6, 69, 'ah', 'oh', -0.16], [7, 1.5, 74, 'oh', 'ah', 0.18], [10, 2.2, 72, 'ah', 'oo', 0.16]];
        for (const [st, d, m, v1, v2, pan] of clubPat) {
          if (cutLastBeat && st >= 12) continue;
          add(ev.vocalChop, { t: T(bar, st), dur: d * STEP, m: m + kOff, v: 0.84, vStart: v1, vEnd: v2, scoop: 0.3, gateCut: true, pan, shimmer: st === 10, wetBoost: false });
        }
      } else {
        // Full Euphoric / Bittersweet 4-Bar Vocal-Chop Hook: iconic, spacious, deeply catchy (3-4 phrases per bar, breathing space!)
        const isHigh = sec === 'climaxA' || sec === 'climaxB' || sec === 'climax' || sec === 'fullB';
        const lift = sec === 'climaxB' ? 1 : 0;
        // Soft warm electric-piano top chord pulse on step 0 & step 10 gives soulful club surge underneath the vocal chops
        if (!cutLastBeat) {
          for (const [cs, cl, cv] of [[0, 3.2, 0.38], [10, 2.6, 0.32]]) {
            ch.pad.slice(0, 4).forEach((m, k) => {
              add(ev.rhodes, { t: T(bar, cs + k * 0.03), dur: cl * STEP, m: m + 12, v: cv * (isHigh ? 1.15 : 0.92), pan: (k - 1.5) * 0.24 });
            });
          }
        }
        const hookBars = [
          // Bar 0 (Am9): Syncopated 2-chop pickup -> soaring yearning E5 hold -> space!
          [[0, 1.8, 69, 'oh', 'ah', 0.0, true, -0.14], [3, 1.8, 72, 'ah', 'oh', 0.3, true, 0.16], [6, 4.8, 76, 'oh', 'ah', 0.8, false, 0.0], [13.5, 1.8, 74, 'ah', 'oo', 0.0, true, -0.18]],
          // Bar 1 (Cmaj9): Luminous relative-major climb to high G5!
          [[0, 3.6, 76, 'ah', 'oh', 0.4, false, 0.12], [6, 1.8, 74, 'oh', 'ah', 0.0, true, -0.18], [8, 4.6, 79, 'oh', 'ah', 0.8, false, 0.04]],
          // Bar 2 (Fmaj9): Bittersweet yearning descent (G5/A5 -> E5 -> C5)
          [[0, 2.4, 79 + (lift ? 2 : 0), 'ah', 'oh', 0.4, true, -0.16], [3.5, 2.0, 76, 'oh', 'ah', 0.0, true, 0.18], [7, 4.6, 72, 'oh', 'oo', 0.5, false, 0.0]],
          // Bar 3 (Dm9 / Em7): Soulful call-and-answer turnaround -> breathes straight back into Am9!
          [[0, 2.2, 74, 'oh', 'ah', 0.0, true, 0.14], [4, 3.8, 71, 'ah', 'oo', 0.5, false, -0.06], [10.5, 1.8, 72, 'oh', 'ah', 0.0, true, -0.18], [13, 2.2, 74, 'oh', 'ah', 0.4, true, 0.18]],
        ];
        const pat = hookBars[b4];
        const vScale = sec === 'break' ? 0.78 : isHigh ? 0.96 : 0.88;
        for (const [st, d, m, v1, v2, sc, gc, pan] of pat) {
          if (cutLastBeat && st >= 12) continue;
          add(ev.vocalChop, {
            t: T(bar, st), dur: d * STEP * (sec === 'break' ? 1.2 : 1.0),
            m: m + kOff, v: vScale * (gc ? 0.88 : 0.98),
            vStart: v1, vEnd: v2, scoop: sc, gateCut: gc, pan,
            shimmer: isHigh && (!gc || sec === 'climaxB'), wetBoost: sec === 'break',
          });
        }
      }
    } else if (LEAD_STYLE === 'chime_arp') {
      for (const { step, durSteps, m, vel, liftOct, humanSec } of playPhraseBar) {
        if (cutLastBeat && step >= 12) continue;
        add(ev.dreamPluck, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), dur: durSteps * STEP, m, v: vel * 0.66, bright: 1.05, pan: ((m % 5) - 2) * 0.15 });
        add(ev.bell, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), m, v: vel * 0.56, pan: step % 2 ? 0.32 : -0.32 });
        if ((sec === 'fullB' || sec === 'climax') && liftOct) {
          add(ev.chime, { t: T(bar, step), m: m + 12, v: vel * 0.34, pan: 0 });
        }
      }
    } else {
      // fm_bell phrase hook (for promo_lategame_djrum: dark late-game Vespers blips + cold Overdrive FM bells!)
      if (FORM === 'promo_lategame_djrum') {
        if (sec === 'lg_rollB' || sec === 'lg_pocket') {
          // Haunting hollow Vespers sung blips echoing over the consistent rolling groove
          const blipNotes = sec === 'lg_pocket'
            ? [[0, 69], [4, 72], [8, 76], [12, 70]]
            : (odd ? [[0, 69], [6, 72], [11, 76]] : [[2, 74], [10, 72]]);
          for (const [st, m] of blipNotes) {
            if (cutLastBeat && st >= 12) continue;
            add(ev.blip, { t: T(bar, st, false), dur: 0.42, m: m + KEY_OFF, v: sec === 'lg_pocket' ? 0.68 : 0.56, pan: (st % 4 ? 0.28 : -0.28) });
          }
          if (sec === 'lg_rollB' && !odd) {
            add(ev.bell, { t: T(bar, 0, false), m: 69 + KEY_OFF, v: 0.65, pan: -0.24 });
          }
        } else if (sec === 'lg_drive' || sec === 'lg_climaxA' || sec === 'lg_climaxB') {
          // Cold metallic late-game Warden / Overdrive FM bell motif (A-Bb-C-E-F Phrygian tension!)
          const bellPat = sec === 'lg_drive'
            ? (odd ? [[0, 69], [3, 70], [6, 76], [10, 72]] : [[0, 69], [6, 72], [10, 70], [14, 67]])
            : (odd ? [[0, 69], [3, 76], [6, 77], [10, 76], [13, 72]] : [[0, 69], [3, 70], [6, 76], [10, 81], [14, 77]]);
          for (const [st, m] of bellPat) {
            if (cutLastBeat && st >= 12) continue;
            add(ev.bell, { t: T(bar, st, false), m: m + KEY_OFF, v: (sec === 'lg_climaxB' ? 0.88 : 0.76), pan: (st % 2 ? 0.34 : -0.34) });
            if (sec === 'lg_climaxB' && st === 0) add(ev.bell, { t: T(bar, st, false), m: m + 12 + KEY_OFF, v: 0.36, pan: 0 });
          }
          if (sec === 'lg_climaxA' || sec === 'lg_climaxB') {
            add(ev.blip, { t: T(bar, 0, false), dur: 0.55, m: (odd ? 76 : 72) + KEY_OFF, v: 0.58, pan: odd ? 0.25 : -0.25 });
          }
        }
      } else {
        for (const { step, m, vel, liftOct, humanSec } of playPhraseBar) {
          if (cutLastBeat && step >= 12) continue;
          add(ev.bell, { t: Math.max(0, T(bar, step) + (humanSec ?? 0)), m, v: vel * 0.88, pan: step % 2 ? 0.34 : -0.34 });
          if ((sec === 'fullB' || sec === 'climax') && liftOct) {
            add(ev.bell, { t: T(bar, step), m: m + 12, v: vel * 0.32, pan: 0 });
          }
        }
      }
    }

    // Crystal Chimes (delicate crystalline swells on section changes & 8-bar turns only)
    const chimeLvl = LEAD_STYLE === 'chime_arp' ? Math.max(0.75, CHIMES) : CHIMES;
    const suppressChime = sec === 'void_intro' || sec === 'filter_rise' || sec === 'drop1_raw' || sec === 'drop2_club' || sec === 'ritual_build' || sec === 'halo_outro';
    if (!suppressChime && chimeLvl > 0.1) {
      const isBloomBar = (secStart && sec !== 'verse') || (bar % 8 === 0 && chimeLvl >= 0.45) || (sec === 'break' && inSlot === 0);
      if (isBloomBar) {
        const arpNotes = [ch.pad[0] + 12, ch.pad[2] + 12, ch.pad[Math.min(4, ch.pad.length - 1)] + 12];
        const count = Math.min(arpNotes.length, Math.round(2 + 1.5 * chimeLvl));
        const spacing = sec === 'break' || sec === 'drift' || sec === 'outro' ? 1.25 : 1.0;
        for (let k = 0; k < count; k++) {
          add(ev.chime, {
            t: T(bar, k * spacing, false),
            m: arpNotes[k],
            v: (0.34 + 0.30 * chimeLvl) * Math.pow(0.86, k),
            pan: -0.45 + 0.9 * (k / Math.max(1, count - 1)),
          });
        }
      }
    }
  }

  // Automatic Section Transitions
  const isAnyPromo = FORM === 'promo_kinetic' || FORM === 'promo_hybrid' || FORM === 'promo_djrum' || FORM === 'promo_lategame_djrum';
  if (!isAnyPromo) {
    add(ev.crash, { t: T(0, 0, false), v: 0.48 });
    add(ev.impact, { t: T(0, 0, false), v: 0.85 });
  }
  for (const b of transitionIntoFull) {
    const isDrop1 = isAnyPromo && (sections[b] === 'drop1_raw' || sections[b] === 'lg_rollA');
    add(ev.crash, { t: T(b, 0, false), v: isDrop1 ? 0.62 : 0.88 });
    if (!(isAnyPromo && sections[b - 1] === 'void_intro')) {
      add(ev.revCym, { tEnd: T(b, 0, false), dur: isDrop1 ? 1.1 : 1.4, v: 0.88 });
    }
    add(ev.impact, { t: T(b, 0, false), v: 0.95 });
    if (b >= 2 && !isAnyPromo) add(ev.riser, { t: T(b - 2, 0, false), dur: 2 * BAR, v: 0.95 });
  }
  for (const b of transitionIntoBreak) {
    if (sections[b] !== 'halo_outro' && sections[b] !== 'stasis_vacuum') {
      add(ev.revCym, { tEnd: T(b, 0, false), dur: 1.5, v: 0.7 });
      add(ev.impact, { t: T(b, 0, false), v: 0.95 });
    }
  }
  if (!ONESHOT) add(ev.revCym, { tEnd: T(BARS, 0, false), dur: 1.6, v: 0.85 });

  function renderEvents(name, list, bus, fn) {
    for (let p = 0; p < PASSES; p++) {
      const off = p * LOOP;
      for (const e of list) {
        fn(bus, { ...e, t: (e.t ?? 0) + off, tEnd: e.tEnd !== undefined ? e.tEnd + off : undefined }, rngFor(name, e.id));
      }
    }
  }

  // ---------------------------------------------------------------- instruments
  function kick(bus, e, rnd) {
    let ph = 0;
    const pMult = Math.pow(2, (e.pitch || 0) / 12);
    if (KICK_FLAVOR === 'club_punch') {
      // Modern UK club / future-garage kick: tight chest-punching pitch drop, clean click transient, zero mud
      const clickBp = new SVF(2600, 1.4);
      span(e.t, 0.28, (i, t, n, len) => {
        const f = (46 + 135 * Math.exp(-t / 0.017) + 460 * Math.exp(-t / 0.0018)) * pMult;
        ph += TAU * f / SR;
        const env = Math.min(1, t / 0.0008) * Math.exp(-t / 0.125);
        clickBp.tick(rnd() * 2 - 1);
        const click = clickBp.bp * Math.exp(-t / 0.0028) * 0.42;
        const body = Math.tanh(1.95 * Math.sin(ph) * env);
        const s = (body + click) * e.v * fadeOut(n, len, 30);
        bus.L[i] += s; bus.R[i] += s;
      });
      return;
    }
    const fFloor = KICK_FLAVOR === 'sub808' ? 38 : KICK_FLAVOR === 'tight' ? 52 : 45;
    const fSweep = KICK_FLAVOR === 'sub808' ? 115 : KICK_FLAVOR === 'tight' ? 165 : (135 + 35 * JUNGLE + 40 * AGGRO);
    const dur = KICK_FLAVOR === 'sub808' ? 0.58 : KICK_FLAVOR === 'tight' ? 0.36 : 0.52;
    const dec = KICK_FLAVOR === 'sub808' ? 0.34 : KICK_FLAVOR === 'tight' ? 0.14 : (0.24 - 0.04 * JUNGLE);
    span(e.t, dur, (i, t, n, len) => {
      const f = (fFloor + fSweep * Math.exp(-t / 0.025) + 420 * Math.exp(-t / 0.0022)) * pMult;
      ph += TAU * f / SR;
      const env = Math.min(1, t / 0.0012) * Math.exp(-t / dec);
      let s = Math.tanh((1.75 + 0.45 * JUNGLE + 0.75 * AGGRO) * Math.sin(ph) * env) * fadeOut(n, len, 45);
      s += (rnd() * 2 - 1) * Math.exp(-t / 0.002) * (KICK_FLAVOR === 'tight' ? 0.28 : 0.2);
      s = tapeWarmth(s, GRIT * 0.4) * e.v;
      bus.L[i] += s; bus.R[i] += s;
    });
  }

  function snare(bus, e, rnd) {
    if (SNARE_TONE === 'club_snap') {
      // Dry, razor-crisp UK club snare + 3-tap handclap flam + sharp upper-mid presence crack (2-5 kHz)
      const pMult = Math.pow(2, ((e.pitch || 0) * 0.75) / 12);
      const clapBpL = new SVF(2200 * pMult, 1.15), clapBpR = new SVF(2450 * pMult, 1.15);
      const snapBpL = new SVF(3900 * pMult, 1.2), snapBpR = new SVF(4100 * pMult, 1.2);
      const airHpL = new SVF(5600, 0.8), airHpR = new SVF(5600, 0.8);
      const [gl, gr] = panG(e.pan ?? 0);
      const v = e.v * (0.95 + 0.05 * rnd());
      const dur = e.tight ? 0.11 : 0.19;
      const decBody = e.tight ? 0.028 : 0.044;
      const decTail = e.tight ? 0.026 : 0.052;
      let p1 = 0, pRim = 0;
      span(e.t, dur, (i, t, n, len) => {
        const f = (215 + 165 * Math.exp(-t / 0.0045)) * pMult;
        p1 += TAU * f / SR; pRim += TAU * (1620 * pMult) / SR;
        const body = 0.82 * Math.sin(p1) * Math.exp(-t / decBody) + 0.52 * Math.sin(pRim) * Math.exp(-t / 0.0065);
        // 3-tap micro-spread clap flam (0ms, 7ms, 14ms) + ultra-crisp 2-5kHz transient crack
        const flam = 1.15 * Math.exp(-t / 0.004)
          + (t >= 0.007 ? 0.90 * Math.exp(-(t - 0.007) / 0.005) : 0)
          + (t >= 0.014 ? 1.05 * Math.exp(-(t - 0.014) / decTail) : 0);
        const wL = rnd() * 2 - 1, wR = rnd() * 2 - 1;
        clapBpL.tick(wL); clapBpR.tick(wR);
        snapBpL.tick(wL); snapBpR.tick(wR);
        airHpL.tick(wL); airHpR.tick(wR);
        const cL = (clapBpL.bp * 0.95 + snapBpL.bp * 0.85 + airHpL.hp * 0.42) * flam;
        const cR = (clapBpR.bp * 0.95 + snapBpR.bp * 0.85 + airHpR.hp * 0.42) * flam;
        const env = Math.min(1, t / 0.0004) * fadeOut(n, len, 12) * v;
        bus.L[i] += Math.tanh(1.85 * (body * 0.65 + cL * 0.95)) * env * gl;
        bus.R[i] += Math.tanh(1.85 * (body * 0.65 + cR * 0.95)) * env * gr;
      });
      return;
    }
    const tonePitch = SNARE_TONE === 'tight_crack' ? 1.8 : SNARE_TONE === 'fat_low' ? -2.2 : 0;
    const pMult = Math.pow(2, ((e.pitch || 0) * 0.65 + tonePitch + JUNGLE * 1.1 + AGGRO * 0.7) / 12);
    const bodyBp = new SVF(1100 * pMult, 0.95);
    const wireBp = new SVF((SNARE_TONE === 'fat_low' ? 2300 : 2850) * pMult, 1.0);
    const wireCrisp = new SVF((SNARE_TONE === 'fat_low' ? 4600 : 5800) * pMult, 1.05);
    const snapBp = new SVF(2050, 1.25);
    const lpCut = SNARE_TONE === 'fat_low' ? 4600 : SNARE_TONE === 'tight_crack' ? 7600 : 6200;
    const lp1 = new SVF(lpCut, 0.707);
    const [gl, gr] = panG(e.pan ?? ((rnd() - 0.5) * 0.1 * JUNGLE));
    const v = e.v * (0.94 + 0.06 * rnd());
    let p1 = 0, p2 = 0, p3 = 0, rimP = 0, pink = 0;
    // Coupled wooden shell / membrane comb resonators (removes pure-sine drum machine feel)
    const d1Len = Math.max(40, Math.round(SR * 0.0041 / pMult));
    const d2Len = Math.max(60, Math.round(SR * 0.0063 / pMult));
    const d1 = new Float32Array(d1Len), d2 = new Float32Array(d2Len);
    let i1 = 0, i2 = 0, shellPrev1 = 0, shellPrev2 = 0;

    const dur = e.tight ? 0.15 : e.ghost ? 0.19 : 0.34;
    const scaleD = SNARE_TONE === 'tight_crack' ? 0.78 : SNARE_TONE === 'fat_low' ? 1.12 : 1.0;
    const wireDecay = (e.tight ? 0.042 : e.ghost ? 0.052 : 0.088) * scaleD;
    const bodyDecay = (e.tight ? 0.045 : e.ghost ? 0.055 : 0.078) * scaleD;
    span(e.t, dur, (i, t, n, len) => {
      const f = 212 * pMult * (1 + 0.58 * Math.exp(-t / 0.0085));
      p1 += TAU * f / SR; p2 += TAU * f * 1.56 / SR; p3 += TAU * (134 * pMult) / SR;
      const body = 0.95 * Math.sin(p1) * Math.exp(-t / bodyDecay)
                 + 0.45 * Math.sin(p2) * Math.exp(-t / (bodyDecay * 0.68))
                 + 0.40 * Math.sin(p3) * Math.exp(-t / 0.042);

      const white = rnd() * 2 - 1;
      pink = 0.54 * pink + 0.46 * white;
      bodyBp.tick(pink); wireBp.tick(0.5 * pink + 0.5 * white); wireCrisp.tick(white); snapBp.tick(white);
      const stick = snapBp.bp * Math.exp(-t / 0.0052) * (SNARE_TONE === 'tight_crack' ? 1.15 : 0.98);

      // Membrane resonator driven by stick crack + head thump
      const exc = stick * 0.65 + body * 0.18;
      const r1 = d1[i1], r2 = d2[i2];
      shellPrev1 = 0.6 * shellPrev1 + 0.4 * r1;
      shellPrev2 = 0.6 * shellPrev2 + 0.4 * r2;
      d1[i1] = exc + shellPrev1 * 0.46;
      d2[i2] = exc * 0.8 + shellPrev2 * 0.44;
      if (++i1 >= d1Len) i1 = 0;
      if (++i2 >= d2Len) i2 = 0;

      // Body-coupled snare wire rattle + crisp sizzle above 5 kHz (no dual-LP dulling)
      const wireMod = 0.65 + 0.55 * Math.min(1, Math.abs(body) * 1.4);
      const wireEnv = (1 - 0.5 * Math.exp(-t / 0.003)) * Math.exp(-t / wireDecay) * wireMod;
      const wires = (bodyBp.bp * 0.75 + wireBp.bp * 0.72 + wireCrisp.bp * 0.42) * wireEnv;

      let rimLayer = 0;
      if (SNARE_TONE === 'rim_layered' && !e.ghost) {
        rimP += TAU * 1440 / SR;
        rimLayer = 0.40 * Math.sin(rimP) * Math.exp(-t / 0.009);
      }
      const raw = 0.80 * body + 0.28 * (shellPrev1 + shellPrev2) + 0.62 * (stick + wires) + rimLayer;
      const filtered = lp1.tick(raw);
      const s = Math.tanh((1.5 + 0.45 * AGGRO) * filtered) * v * fadeOut(n, len, 18) * Math.min(1, t / 0.0006);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function rimshot(bus, e, rnd) {
    const bp1 = new SVF(460, 3.5), bp2 = new SVF(1650, 2.8);
    const [gl, gr] = panG((rnd() - 0.5) * 0.25);
    let p1 = 0, p2 = 0;
    span(e.t, 0.09, (i, t, n, len) => {
      p1 += TAU * 390 / SR; p2 += TAU * 1480 / SR;
      const tone = Math.sin(p1) * Math.exp(-t / 0.018) + 0.65 * Math.sin(p2) * Math.exp(-t / 0.007);
      const nz = (rnd() * 2 - 1) * Math.exp(-t / 0.008);
      bp1.tick(nz); bp2.tick(nz);
      const s = Math.tanh(1.8 * (tone * 0.7 + bp1.bp + bp2.bp)) * e.v * fadeOut(n, len, 10);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function percussionHit(bus, e, rnd) {
    if (e.kind === 'tamb') {
      const hp = new SVF(5600, 1.1), bp = new SVF(8800, 1.8);
      const [gl, gr] = panG(0.32 + (rnd() - 0.5) * 0.12);
      span(e.t, 0.11, (i, t, n, len) => {
        const nz = rnd() * 2 - 1;
        hp.tick(nz); bp.tick(hp.hp);
        const s = (hp.hp * 0.35 + bp.bp * 0.75) * Math.min(1, t / 0.004) * Math.exp(-t / 0.026) * e.v * fadeOut(n, len, 10);
        bus.L[i] += s * gl; bus.R[i] += s * gr;
      });
      return;
    }
    // Synthesized bongo/conga hand drum with rapid pitch envelope & hand-slap transient
    const baseF = e.kind === 'hi' ? 318 : 196;
    const [gl, gr] = panG(e.kind === 'hi' ? -0.32 : 0.26);
    const slapBp = new SVF(1250, 1.5);
    let p1 = 0, p2 = 0;
    span(e.t, 0.22, (i, t, n, len) => {
      const f = baseF * (1 + 0.48 * Math.exp(-t / 0.012));
      p1 += TAU * f / SR; p2 += TAU * (f * 2.15) / SR;
      slapBp.tick((rnd() * 2 - 1) * Math.exp(-t / 0.005));
      const body = (Math.sin(p1) * Math.exp(-t / 0.055) + 0.24 * Math.sin(p2) * Math.exp(-t / 0.022));
      const s = Math.tanh(1.3 * (body + 0.45 * slapBp.bp)) * Math.min(1, t / 0.001) * e.v * fadeOut(n, len, 15);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];

  function hat(bus, e, rnd) {
    const kind = e.kind;
    const decay = kind === 'open' ? 0.155 : kind === 'shaker' ? 0.028 : 0.032;
    const att = kind === 'shaker' ? 0.005 : 0.0007;
    const hp = new SVF(kind === 'shaker' ? 3800 : 6200, 0.85), bp = new SVF(kind === 'shaker' ? 5600 : 9000, 1.3);
    const [gl, gr] = panG(kind === 'shaker' ? 0.28 : (rnd() - 0.5) * 0.28);
    const v = e.v * (0.85 + 0.15 * rnd()) * (kind === 'shaker' ? 0.62 : 1.0);
    const jitter = (rnd() - 0.5) * 0.0035;
    const ph = METAL.map(() => rnd());
    let prevWhite = 0;
    span(e.t + jitter, decay * 7 + 0.01, (i, t, n, len) => {
      const white = rnd() * 2 - 1;
      const crisp = white - 0.30 * prevWhite;
      prevWhite = white;
      let metal = 0;
      for (let k = 0; k < 6; k++) { ph[k] += (METAL[k] * 4.2) / SR; metal += ((ph[k] % 1) < 0.5 ? 1 : -1) * 0.09; }
      hp.tick(crisp + metal * (kind === 'shaker' ? 0.18 : 1.1)); bp.tick(hp.hp);
      let s = (hp.hp * 0.42 + bp.bp * 0.92) * Math.exp(-t / decay) * Math.min(1, t / att);
      s = tapeWarmth(s, GRIT * 0.4) * v * fadeOut(n, len);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function clubHat(bus, e, rnd) {
    // Pure crisp airy club hi-hat (zero square-wave metal buzz): clean HF noise + tight transient snap + choke
    const isOpen = !!e.open;
    const decay = isOpen ? 0.078 : 0.017;
    const dur = Math.min(e.chokeSec ?? 0.16, decay * 5.2 + 0.015);
    const hp = new SVF(isOpen ? 6800 : 7800, 0.85);
    const bp = new SVF(isOpen ? 10200 : 11400, 1.15);
    const [gl, gr] = panG(isOpen ? 0.16 : ((rnd() - 0.5) * 0.24));
    const v = e.v * (0.90 + 0.10 * rnd());
    let prev = 0;
    span(e.t, dur, (i, t, n, len) => {
      const w = rnd() * 2 - 1;
      const diff = w - 0.45 * prev;
      prev = w;
      hp.tick(diff); bp.tick(hp.hp);
      const env = Math.min(1, t / 0.0005) * Math.exp(-t / decay) * fadeOut(n, len, isOpen ? 10 : 4);
      const s = (hp.hp * 0.46 + bp.bp * 0.88) * env * v;
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function glitchTick(bus, e, rnd) {
    // Micro-chopped 32nd-note granular / percussive stutter slice (Villager turnaround signature)
    const pMult = Math.pow(2, (e.pitch || 0) / 12);
    const bp = new SVF((e.kind === 'rim' ? 1950 : 3400) * pMult, 2.2);
    const hp = new SVF(650, 0.707);
    const [gl, gr] = panG(e.pan ?? 0);
    let ph = 0;
    span(e.t, e.dur, (i, t, n, len) => {
      const f = (e.kind === 'rim' ? 540 : 920) * pMult * (1 + 0.35 * Math.exp(-t / 0.006));
      ph += TAU * f / SR;
      const nz = rnd() * 2 - 1;
      bp.tick(nz + 0.35 * Math.sin(ph));
      hp.tick(bp.bp + 0.45 * Math.sin(ph) * Math.exp(-t / 0.012));
      const env = Math.min(1, t / 0.0008) * Math.exp(-t / (e.dur * 0.48)) * fadeOut(n, len, 3) * e.v;
      const s = Math.tanh(1.8 * hp.hp) * env;
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function tunedTom(bus, e, rnd) {
    // Tactile DjRUM hand-drum / tuned tom (80-600 Hz bevelled circular-membrane physics + wooden cavity comb + palm slap)
    const f0 = mtof(e.m, DETUNE);
    const [gl, gr] = panG(e.pan ?? 0);
    const isWarm = !!e.warm;
    const dur = e.tight ? 0.13 : isWarm ? 0.21 : 0.24;
    const dec1 = e.tight ? 0.044 : isWarm ? 0.072 : 0.088;
    const slapBp = new SVF(isWarm ? 1150 : 1450, 1.5);
    const warmLp = isWarm ? new SVF(1350, 0.707) : null;
    const cLen = Math.max(36, Math.round(SR * 0.0031));
    const comb = new Float32Array(cLen);
    let ci = 0, p1 = 0, p2 = 0, p3 = 0, cPrev = 0;
    span(e.t, dur, (i, t, n, len) => {
      const f = f0 * (1 + (isWarm ? 0.36 : 0.62) * Math.exp(-t / 0.010));
      p1 += TAU * f / SR;
      p2 += TAU * (f * 1.594) / SR; // Circular membrane 2nd Bessel mode
      p3 += TAU * (f * 2.136) / SR;
      const head = 0.92 * Math.sin(p1) * Math.exp(-t / dec1)
                 + (isWarm ? 0.24 : 0.32) * Math.sin(p2) * Math.exp(-t / 0.022)
                 + 0.12 * Math.sin(p3) * Math.exp(-t / 0.010);
      slapBp.tick((rnd() * 2 - 1) * Math.exp(-t / 0.0035));
      const cOut = comb[ci];
      cPrev = 0.55 * cPrev + 0.45 * cOut;
      comb[ci] = slapBp.bp * 0.58 + head * 0.25 + cPrev * 0.34;
      if (++ci >= cLen) ci = 0;
      const raw = head + (isWarm ? 0.34 : 0.48) * slapBp.bp + (isWarm ? 0.22 : 0.32) * cPrev;
      const shaped = warmLp ? warmLp.tick(raw) : raw;
      const s = Math.tanh(1.65 * shaped) * Math.min(1, t / 0.0008) * e.v * fadeOut(n, len, 12);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function ricochetClick(bus, e, rnd) {
    // Stereo-darting wooden/metallic laser-deflection ping (DjRUM 0:15-0:34 tactile sparks)
    const f = mtof(e.m, DETUNE);
    const [gl, gr] = panG(e.pan ?? 0);
    const bp = new SVF(Math.min(5500, f * 2.4), 5.0);
    let p1 = 0, p2 = 0;
    span(e.t, 0.055, (i, t, n, len) => {
      const fp = f * (1 + 0.30 * Math.exp(-t / 0.004));
      p1 += TAU * fp / SR; p2 += TAU * (fp * 2.756) / SR;
      bp.tick((rnd() * 2 - 1) * Math.exp(-t / 0.005));
      const s = Math.tanh(1.6 * (0.65 * Math.sin(p1) * Math.exp(-t / 0.018) + 0.42 * Math.sin(p2) * Math.exp(-t / 0.009) + 0.7 * bp.bp)) * e.v * fadeOut(n, len, 5);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function slingshotWhip(bus, e, rnd) {
    // Pitch-bending laser-whip riser (DjRUM 0:12-0:15 cosmic warp-slingshot)
    const f0 = e.fStart ?? 140, f1 = e.fEnd ?? 2400;
    const bpL = new SVF(f0, 3.2), bpR = new SVF(f0, 3.2);
    let ph = 0, pm = 0, lfoP = 0;
    span(e.t, e.dur, (i, t, n, len) => {
      const u = n / len;
      const fc = f0 * Math.pow(f1 / f0, Math.pow(u, 1.45));
      if ((n & 15) === 0) {
        bpL.set(Math.min(9000, fc * 1.15), 2.8 + 1.8 * u);
        bpR.set(Math.min(9000, fc * 1.25), 2.8 + 1.8 * u);
      }
      lfoP += TAU * (6 + 24 * u * u) / SR;
      const flutter = 0.65 + 0.35 * Math.sin(lfoP);
      ph += TAU * fc / SR; pm += TAU * (fc * 1.5) / SR;
      const fm = Math.sin(ph + (1.2 + 2.4 * u) * Math.sin(pm)) + 0.25 * (rnd() * 2 - 1);
      bpL.tick(fm); bpR.tick(fm);
      const env = Math.pow(u, 1.35) * flutter * e.v * fadeOut(n, len, 6);
      const [gl, gr] = panG(-0.55 + 1.1 * u);
      bus.L[i] += Math.tanh(1.5 * bpL.bp) * env * gl;
      bus.R[i] += Math.tanh(1.5 * bpR.bp) * env * gr;
    });
  }

  function cymbalWash(bus, e, rnd) {
    // DjRUM 0:50 +10.5 dB white-hot wide-stereo cymbal-wash rupture
    const hpL = new SVF(4600, 0.75), hpR = new SVF(4600, 0.75);
    const bpL = new SVF(8600, 1.0), bpR = new SVF(9200, 1.0);
    span(e.t, e.dur + 0.35, (i, t, n, len) => {
      const u = Math.min(1, t / e.dur);
      const wL = rnd() * 2 - 1, wR = rnd() * 2 - 1;
      hpL.tick(wL); hpR.tick(wR);
      bpL.tick(hpL.hp); bpR.tick(hpR.hp);
      const env = Math.min(1, t / 0.08) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.14) : (0.72 + 0.28 * u)) * e.v * fadeOut(n, len, 40);
      bus.L[i] += (hpL.hp * 0.45 + bpL.bp * 0.85) * env;
      bus.R[i] += (hpR.hp * 0.45 + bpR.bp * 0.85) * env;
    });
  }

  function rubberBass(bus, e) {
    // DjRUM rubbery pitch-bent acid/sub bass pluck (bubbles & darts in 40-350 Hz)
    const fT = mtof(e.m), fS = fT * Math.pow(2, (e.bendSemis ?? 3) / 12);
    const lp = new SVF(420, 2.2);
    let ph = 0;
    span(e.t, e.dur + 0.08, (i, t, n, len) => {
      const f = fT + (fS - fT) * Math.exp(-t / 0.026);
      if ((n & 15) === 0) lp.set(110 + 540 * Math.exp(-t / 0.065), 2.1);
      ph += f / SR; if (ph >= 1) ph -= 1;
      const raw = 0.78 * Math.sin(TAU * ph) + 0.42 * (2 * ph - 1 - polyblep(ph, f / SR));
      const y = Math.tanh(1.85 * lp.tick(raw)) / Math.tanh(1.85);
      const env = Math.min(1, t / 0.004) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.024) : 1.0) * e.v * fadeOut(n, len, 10);
      bus.L[i] += y * env; bus.R[i] += y * env;
    });
  }

  function phrygianWall(bus, e, rnd) {
    // DjRUM 0:34-0:51 massive dark detuned Phrygian cathedral horn/cello/choir wall (A-Bb-E-F semitone friction!)
    const voices = [];
    for (let k = 0; k < e.notes.length; k++) {
      const f = mtof(e.notes[k], DETUNE);
      const panBase = ((k / Math.max(1, e.notes.length - 1)) - 0.5) * 1.45;
      voices.push({ f: f * cents(-13), ph: rnd(), g: panG(Math.max(-1, panBase - 0.25)), a: k === 0 ? 0.75 : 0.42 });
      voices.push({ f: f * cents(13),  ph: rnd(), g: panG(Math.min(1,  panBase + 0.25)), a: k === 0 ? 0.75 : 0.42 });
    }
    const lpL = new SVF(420, 1.35), lpR = new SVF(420, 1.35);
    const fmtL = new SVF(920, 2.0), fmtR = new SVF(960, 2.0);
    const att = e.att ?? 0.55, rel = e.rel ?? 1.2;
    span(e.t, e.dur + rel, (i, t, n, len) => {
      const u = Math.min(1, t / e.dur);
      if ((n & 15) === 0) {
        const fc = 360 * Math.pow(7.2, Math.pow(u, 0.85));
        lpL.set(Math.min(3400, fc), 1.35); lpR.set(Math.min(3400, fc * 1.05), 1.35);
      }
      const env = (t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1.0)
                * (t > e.dur ? Math.exp(-(t - e.dur) / (rel * 0.35)) : (0.65 + 0.35 * u)) * e.v * fadeOut(n, len, 80);
      let sL = 0, sR = 0;
      for (const v of voices) {
        const dt = v.f / SR;
        v.ph += dt; if (v.ph >= 1) v.ph -= 1;
        const saw = 2 * v.ph - 1 - polyblep(v.ph, dt);
        const tri = 1 - 4 * Math.abs(v.ph - 0.5);
        const sigV = (0.68 * saw + 0.32 * tri) * v.a;
        sL += sigV * v.g[0]; sR += sigV * v.g[1];
      }
      const yL = lpL.tick(sL), yR = lpR.tick(sR);
      fmtL.tick(yL); fmtR.tick(yR);
      bus.L[i] += Math.tanh(1.45 * (yL + 0.38 * fmtL.bp)) * env;
      bus.R[i] += Math.tanh(1.45 * (yR + 0.38 * fmtR.bp)) * env;
    });
  }

  function thinkBreak(bus, e, rnd) {
    const bp1 = new SVF(3000, 1.7), bp2 = new SVF(5800, 1.5), lp = new SVF(9200, 0.7);
    const [gl, gr] = panG(-0.14 + (rnd() - 0.5) * 0.16);
    let pThump = 0, pink = 0;
    span(e.t, 0.095, (i, t, n, len) => {
      const white = rnd() * 2 - 1;
      pink = 0.52 * pink + 0.48 * white;
      pThump += TAU * (245 * (1 + 0.4 * Math.exp(-t / 0.006))) / SR;
      const chest = Math.sin(pThump) * Math.exp(-t / 0.016) * 0.22;
      bp1.tick(pink); bp2.tick(0.5 * pink + 0.5 * white);
      const y = lp.tick(chest + bp1.bp * 0.68 + bp2.bp * 0.85);
      const env = Math.min(1, t / 0.002) * (0.62 * Math.exp(-t / 0.024) + 0.38 * Math.exp(-t / 0.048));
      const s = tapeWarmth(y * env, GRIT * 0.45) * e.v * fadeOut(n, len, 12);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function ride(bus, e, rnd) {
    const bp = new SVF(6400 - 600 * JUNGLE, 1.4), hp = new SVF(4000 - 400 * JUNGLE, 0.7);
    const ph = METAL.map(() => rnd()), fr = METAL.map(f => f * (3.1 - 0.15 * JUNGLE));
    const [gl, gr] = panG(-0.25);
    span(e.t, 1.1, (i, t, n, len) => {
      let m = 0;
      for (let k = 0; k < 6; k++) { ph[k] += fr[k] / SR; m += (ph[k] % 1) < 0.5 ? 1 : -1; }
      bp.tick(m * 0.16 + (rnd() * 2 - 1) * 0.28); hp.tick(bp.bp);
      let s = hp.hp * (0.55 * Math.exp(-t / 0.42) + 0.8 * Math.exp(-t / 0.015));
      s = tapeWarmth(s, GRIT * 0.4) * e.v * fadeOut(n, len, 50);
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }
  function crash(bus, e, rnd) {
    const hl = new SVF(3500, 0.7), hr = new SVF(3500, 0.7);
    span(e.t, 3.6, (i, t, n, len) => {
      const env = Math.min(1, t / 0.002) * (0.7 * Math.exp(-t / 1.1) + 0.5 * Math.exp(-t / 0.08)) * e.v * fadeOut(n, len, 200);
      hl.tick(rnd() * 2 - 1); hr.tick(rnd() * 2 - 1);
      bus.L[i] += hl.hp * env; bus.R[i] += hr.hp * env;
    });
  }
  function revCym(bus, e, rnd) {
    const hl = new SVF(2000, 0.8), hr = new SVF(2000, 0.8);
    span(e.tEnd - e.dur, e.dur, (i, t, n, len) => {
      const u = n / len;
      if ((n & 15) === 0) { const fc = 1500 * Math.pow(6, u); hl.set(fc, 0.8); hr.set(fc, 0.8); }
      hl.tick(rnd() * 2 - 1); hr.tick(rnd() * 2 - 1);
      const env = Math.pow(u, 3) * e.v * fadeOut(n, len, 4);
      bus.L[i] += hl.hp * env; bus.R[i] += hr.hp * env;
    });
  }
  function impact(bus, e, rnd) {
    let ph = 0;
    const ll = new SVF(3000, 0.9), lr = new SVF(3000, 0.9);
    span(e.t, 3.2, (i, t, n, len) => {
      const f = 36 + 34 * Math.exp(-t / 0.16);
      ph += TAU * f / SR;
      if ((n & 15) === 0) { const fc = 140 + 3200 * Math.exp(-t / 0.42); ll.set(fc, 0.9); lr.set(fc, 0.9); }
      ll.tick(rnd() * 2 - 1); lr.tick(rnd() * 2 - 1);
      const boom = Math.tanh(1.6 * Math.sin(ph)) * Math.exp(-t / 0.95) * Math.min(1, t / 0.004);
      const wash = Math.exp(-t / 0.75) * Math.min(1, t / 0.01) * 0.6;
      const k = e.v * fadeOut(n, len, 300);
      bus.L[i] += (boom + ll.lp * wash) * k; bus.R[i] += (boom + lr.lp * wash) * k;
    });
  }
  function riser(bus, e, rnd) {
    const bl = new SVF(300, 1.4), br = new SVF(300, 1.4);
    span(e.t, e.dur, (i, t, n, len) => {
      const u = n / len;
      if ((n & 15) === 0) { const fc = 260 * Math.pow(22, u); bl.set(fc, 1.4); br.set(fc, 1.4); }
      bl.tick(rnd() * 2 - 1); br.tick(rnd() * 2 - 1);
      const env = u * u * e.v * fadeOut(n, len, 10);
      bus.L[i] += bl.bp * env; bus.R[i] += br.bp * env;
    });
  }

  function sub(bus, e) {
    const fBase = mtof(e.m), att = e.att ?? 0.006, rel = e.rel ?? 0.08;
    let ph = 0;
    const drive = 1.4 + 0.45 * JUNGLE + 0.65 * AGGRO;
    const norm = Math.tanh(drive);
    span(e.t, e.dur + rel, (i, t) => {
      const pitchDrop = e.boom ? (1 + (0.55 + 0.25 * AGGRO) * Math.exp(-t / 0.065)) : 1;
      ph += TAU * (fBase * pitchDrop) / SR;
      const env = (t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1) * (t > e.dur ? Math.exp(-(t - e.dur) / (rel / 4)) : 1);
      const s = Math.tanh(drive * Math.sin(ph)) / norm * env * e.v;
      bus.L[i] += s; bus.R[i] += s;
    });
  }

  function glidingSub(bus, e) {
    // Villager-grade warm mono gliding 808/sine-triangle sub with smooth portamento & laptop-audible 2nd/3rd harmonics
    const fT = mtof(e.m), fS = e.glideFrom ? mtof(e.glideFrom) : fT;
    const rel = 0.075;
    let ph = 0;
    const lp = new SVF(260, 0.707);
    span(e.t, e.dur + rel, (i, t, n, len) => {
      const glideF = fT + (fS - fT) * Math.exp(-t / 0.038);
      const punch = e.boom ? (1 + 0.32 * Math.exp(-t / 0.022)) : 1.0;
      ph += TAU * (glideF * punch) / SR;
      const raw = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.07 * Math.sin(3 * ph);
      const shaped = Math.tanh(1.55 * lp.tick(raw)) / Math.tanh(1.55);
      const env = Math.min(1, t / 0.005) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.022) : 1.0) * e.v * fadeOut(n, len, 10);
      const s = shaped * env;
      bus.L[i] += s; bus.R[i] += s;
    });
  }

  function voidDrone(bus, e, rnd) {
    // Abyssal dark cathedral sub-brass/choir drone (low-passed hollow resonance that breathes in stereo)
    const fRoot = mtof(e.root, DETUNE);
    const chordFreqs = [fRoot, fRoot * 2, ...e.notes.slice(0, 4).map(m => mtof(m, DETUNE))];
    const voices = chordFreqs.map((f, idx) => ({
      f, ph1: rnd(), ph2: rnd(),
      a: idx === 0 ? 0.65 : idx === 1 ? 0.55 : 0.28,
      g: panG(idx <= 1 ? 0 : ((idx / 4) - 0.5) * 0.9),
    }));
    const lpL = new SVF(420, 1.15), lpR = new SVF(420, 1.15);
    const att = Math.min(0.65, e.dur * 0.3), rel = 1.6;
    span(e.t, e.dur + rel, (i, t, n, len) => {
      if ((n & 15) === 0) {
        const fc = 280 + 260 * Math.sin(TAU * 0.22 * t) * 0.5 + 160 * Math.min(1, t / e.dur);
        lpL.set(Math.max(180, fc), 1.15); lpR.set(Math.max(180, fc * 1.06), 1.15);
      }
      const env = (t < att ? 0.5 - 0.5 * Math.cos(Math.PI * t / att) : 1.0)
                * (t > e.dur ? Math.exp(-(t - e.dur) / 0.52) : 1.0) * e.v * fadeOut(n, len, 120);
      let sL = 0, sR = 0;
      for (const v of voices) {
        const dt1 = (v.f * cents(-7)) / SR, dt2 = (v.f * cents(7)) / SR;
        v.ph1 += dt1; if (v.ph1 >= 1) v.ph1 -= 1;
        v.ph2 += dt2; if (v.ph2 >= 1) v.ph2 -= 1;
        const tri = 0.5 * ((1 - 4 * Math.abs(v.ph1 - 0.5)) + (1 - 4 * Math.abs(v.ph2 - 0.5)));
        const saw = 0.5 * ((2 * v.ph1 - 1 - polyblep(v.ph1, dt1)) + (2 * v.ph2 - 1 - polyblep(v.ph2, dt2)));
        const sigV = (0.55 * saw + 0.45 * tri) * v.a;
        sL += sigV * v.g[0]; sR += sigV * v.g[1];
      }
      bus.L[i] += Math.tanh(1.25 * lpL.tick(sL)) * env;
      bus.R[i] += Math.tanh(1.25 * lpR.tick(sR)) * env;
    });
  }

  const VOWEL_FORMANTS = {
    ah: [[730, 1.0], [1160, 0.72], [2550, 0.34]],
    eh: [[540, 1.0], [1840, 0.68], [2520, 0.34]],
    oh: [[480, 1.0], [880, 0.68], [2480, 0.24]],
    oo: [[340, 1.0], [790, 0.52], [2320, 0.18]],
    ee: [[310, 0.95], [2250, 0.66], [3020, 0.32]],
  };

  function vocalChopNote(bus, e, rnd) {
    // Procedural soulful chopped R&B vocal-formant synthesizer (v3):
    // Warm velvety glottal tone (minimal nasal saw buzz) + subtle chest sub-octave + breathy whisper onset
    // + silky 3-formant parallel vocal tract + clean MPC gate-cut + glossy wide octave halo.
    const fTarget = mtof(e.m, DETUNE);
    const scoopSemis = e.scoop ?? 0.4;
    const fStart = fTarget * Math.pow(2, -scoopSemis / 12);
    const v1 = VOWEL_FORMANTS[e.vStart] ?? VOWEL_FORMANTS.oh;
    const v2 = VOWEL_FORMANTS[e.vEnd] ?? VOWEL_FORMANTS.ah;
    const [gl, gr] = panG(e.pan ?? 0);
    const bp = [new SVF(v1[0][0], 4.0), new SVF(v1[1][0], 4.8), new SVF(v1[2][0], 5.5)];
    const breathBp = new SVF(3000, 1.3);
    const consBp = new SVF(4200, 1.4);
    const bodyLp = new SVF(3900, 0.707);
    const rel = e.gateCut ? 0.015 : 0.18;
    let ph1 = rnd(), ph2 = rnd(), phSub = rnd(), phHi = rnd();
    const hasShim = !!e.shimmer;
    const shimBp = hasShim ? new SVF(1900, 4.4) : null;

    span(e.t, e.dur + rel, (i, t, n, len) => {
      const u = Math.min(1, t / Math.max(0.05, e.dur));
      const scoop = scoopSemis !== 0 ? (fTarget + (fStart - fTarget) * Math.exp(-t / 0.018)) : fTarget;
      const vib = e.gateCut ? 1.0 : (1 + 0.0040 * Math.min(1, Math.max(0, (t - 0.10) / 0.14)) * Math.sin(TAU * 5.2 * t));
      const f = scoop * vib;
      if ((n & 15) === 0) {
        const m = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, u * 1.1));
        for (let k = 0; k < 3; k++) {
          const fc = v1[k][0] + (v2[k][0] - v1[k][0]) * m;
          bp[k].set(fc, k === 0 ? 4.0 : k === 1 ? 4.8 : 5.5);
        }
      }
      const dt1 = (f * cents(-4.0)) / SR, dt2 = (f * cents(4.0)) / SR;
      ph1 += dt1; if (ph1 >= 1) ph1 -= 1;
      ph2 += dt2; if (ph2 >= 1) ph2 -= 1;
      phSub += (f * 0.5) / SR; if (phSub >= 1) phSub -= 1;
      // Silky soulful R&B harmonic core (warm fundamental + smooth 2nd-4th harmonics, minimal reedy buzz)
      const pA = TAU * ph1, pB = TAU * ph2;
      const glottal = 0.58 * (Math.sin(pA) + 0.54 * Math.sin(2 * pA) + 0.30 * Math.sin(3 * pA) + 0.14 * Math.sin(4 * pA))
                    + 0.34 * (Math.sin(pB) + 0.44 * Math.sin(2 * pB) + 0.22 * Math.sin(3 * pB))
                    + 0.16 * (2 * ph1 - 1 - polyblep(ph1, dt1));
      const nz = rnd() * 2 - 1;
      breathBp.tick(nz); consBp.tick(nz);
      const consonant = consBp.bp * Math.exp(-t / 0.008) * 0.28;
      const src = glottal + 0.14 * breathBp.bp + consonant;

      const m = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, u * 1.1));
      let formantSum = 0;
      const fBoost = [1.22, 1.18, 0.90];
      for (let k = 0; k < 3; k++) {
        bp[k].tick(src);
        const amp = (v1[k][1] + (v2[k][1] - v1[k][1]) * m) * fBoost[k];
        formantSum += bp[k].bp * bp[k].k * amp * 1.28;
      }
      const chest = 0.18 * Math.sin(TAU * phSub) + 0.16 * Math.sin(pA);
      const core = Math.tanh(1.22 * bodyLp.tick(formantSum + chest + consonant * 0.35));
      const env = Math.min(1, t / 0.008)
                * (t > e.dur ? Math.exp(-(t - e.dur) / (e.gateCut ? 0.0055 : 0.072)) : (1 - 0.10 * u))
                * e.v * fadeOut(n, len, e.gateCut ? 5 : 20);
      let sL = core * env * gl, sR = core * env * gr;
      if (hasShim && shimBp) {
        phHi += (f * 2.0) / SR; if (phHi >= 1) phHi -= 1;
        const hiSrc = Math.sin(TAU * phHi) + 0.40 * Math.sin(2 * TAU * phHi) + 0.12 * (2 * phHi - 1);
        shimBp.tick(hiSrc);
        const sh = shimBp.bp * shimBp.k * 0.34 * env;
        sL += sh * gr; sR += sh * gl;
      }
      bus.L[i] += sL; bus.R[i] += sR;
    });
  }

  function reese(bus, e, rnd) {
    const fTarget = mtof(e.m), fStart = e.glideFrom ? mtof(e.glideFrom) : fTarget, rel = 0.14;
    const det = 11 + 8 * REESE + 5 * AGGRO;
    const ratios = [cents(-det), cents(det), cents(-det * 0.45), 2 * cents(5)];
    const amp = [1, 1, 0.75 * REESE, 0.35 + 0.25 * AGGRO], pan = [-0.55, 0.55, 0, 0];
    const ph = ratios.map(() => rnd()), g = pan.map(panG);
    span(e.t, e.dur + rel, (i, t) => {
      const f = fTarget + (fStart - fTarget) * Math.exp(-t / 0.055);
      const env = Math.min(1, t / 0.018) * (t > e.dur ? Math.exp(-(t - e.dur) / (rel / 4)) : 1) * e.v;
      for (let k = 0; k < 4; k++) {
        const dt = (f * ratios[k]) / SR;
        ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1;
        const s = (2 * ph[k] - 1 - polyblep(ph[k], dt)) * amp[k] * env;
        bus.L[i] += s * g[k][0]; bus.R[i] += s * g[k][1];
      }
    });
  }

  function pluckBass(bus, e, rnd) {
    const f = mtof(e.m, DETUNE);
    const lp = new SVF(1200, 1.3);
    let p1 = rnd(), p2 = rnd();
    span(e.t, e.dur + 0.12, (i, t, n, len) => {
      p1 += f / SR; p2 += (f * 2) / SR;
      if ((n & 15) === 0) lp.set(160 + 950 * Math.exp(-t / 0.13), 1.3);
      const raw = 0.85 * Math.sin(TAU * p1) + 0.45 * Math.sin(TAU * p2) * Math.exp(-t / 0.22);
      const env = Math.min(1, t / 0.005) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.03) : Math.exp(-t / 0.48)) * e.v * fadeOut(n, len, 12);
      const y = Math.tanh(1.3 * lp.tick(raw)) * env;
      bus.L[i] += y; bus.R[i] += y;
    });
  }

  function neuroBass(bus, e, rnd) {
    const fTarget = mtof(e.m), fStart = e.glideFrom ? mtof(e.glideFrom) : fTarget, rel = 0.14;
    let pcL = rnd(), pcR = rnd(), pm1 = rnd(), pm2 = rnd();
    const gL = panG(-0.3), gR = panG(0.3);
    span(e.t, e.dur + rel, (i, t) => {
      const f = fTarget + (fStart - fTarget) * Math.exp(-t / 0.05);
      pcL += (f * cents(-7)) / SR; pcR += (f * cents(7)) / SR;
      pm1 += f / SR; pm2 += (f * 1.5) / SR;
      const modIdx = 1.4 + 2.2 * REESE * (0.5 + 0.5 * Math.sin(TAU * 2.4 * t));
      const m = modIdx * Math.sin(TAU * pm1) + 0.65 * Math.sin(TAU * pm2);
      const sL = Math.tanh(1.8 * Math.sin(TAU * pcL + m));
      const sR = Math.tanh(1.8 * Math.sin(TAU * pcR + m * 0.92));
      const env = Math.min(1, t / 0.015) * (t > e.dur ? Math.exp(-(t - e.dur) / (rel / 4)) : 1) * e.v;
      bus.L[i] += (sL * gL[0] + sR * gR[0]) * 0.5 * env;
      bus.R[i] += (sL * gL[1] + sR * gR[1]) * 0.5 * env;
    });
  }

  function organStab(bus, e, rnd) {
    const notes = [e.mBass, ...e.chord];
    const freqs = notes.map(m => mtof(m, DETUNE));
    const ph = freqs.map(() => rnd());
    const lpL = new SVF(1800, 1.4), lpR = new SVF(1800, 1.4);
    const [gl, gr] = panG((rnd() - 0.5) * 0.25);
    span(e.t, e.dur + 0.18, (i, t, n, len) => {
      if ((n & 15) === 0) { const fc = 380 + 2400 * Math.exp(-t / 0.065); lpL.set(fc, 1.4); lpR.set(fc, 1.4); }
      let sum = 0;
      for (let k = 0; k < freqs.length; k++) {
        ph[k] += freqs[k] / SR;
        const p = ph[k];
        sum += (Math.sin(TAU * p) + 0.55 * Math.sin(TAU * p * 1.4983) + 0.4 * Math.sin(TAU * p * 2)) * (k === 0 ? 0.45 : 0.25);
      }
      const env = Math.min(1, t / 0.004) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.045) : Math.exp(-t / 0.28)) * e.v * fadeOut(n, len, 20);
      bus.L[i] += lpL.tick(sum) * env * gl; bus.R[i] += lpR.tick(sum) * env * gr;
    });
  }

  function padNote(bus, e, rnd) {
    const f = mtof(e.m, DETUNE);
    const spread = (rnd() - 0.5) * 0.35;
    const isVelvet = PAD_STYLE === 'velvet_poly';
    const det = isVelvet ? 5.8 : (PAD_STYLE === 'warm_strings' ? 8.5 + 4 * DARK : 6.5 + 4 * DARK);
    const voices = [
      { f: f * cents(-det), a: 1.0, p: -0.55 + spread },
      { f: f * cents(det), a: 0.85, p: 0.55 + spread },
      { f: f * 2 * cents(3), a: isVelvet ? 0.18 : (PAD_STYLE === 'warm_strings' ? 0.32 : 0.22 * AIR), p: spread, pure: true },
    ].map(v => ({ ...v, ph: rnd(), g: panG(v.p), drift: rnd() }));
    const tot = e.dur + e.rel;
    span(e.t, tot, (i, t) => {
      const env = (t < e.att ? 0.5 - 0.5 * Math.cos(Math.PI * t / e.att) : 1) * (t > e.dur ? Math.exp(-(t - e.dur) / (e.rel / 4)) : 1) * (e.v ?? 1);
      for (const v of voices) {
        const dt = v.f * (1 + (0.0014 + 0.0008 * DARK) * Math.sin(TAU * (0.19 * t + v.drift))) / SR;
        v.ph += dt; if (v.ph >= 1) v.ph -= 1;
        const tri = 1 - 4 * Math.abs(v.ph - 0.5);
        const saw = 2 * v.ph - 1 - polyblep(v.ph, dt);
        // Hardware string / velvet poly blend (smooths saw edge with triangle + sine warmth so sustained chords never buzz)
        const s = v.pure ? (0.6 * tri + 0.4 * Math.sin(TAU * v.ph))
                : isVelvet ? (0.34 * saw + 0.42 * tri + 0.24 * Math.sin(TAU * v.ph))
                : (0.56 * saw + 0.44 * tri);
        const o = s * v.a * env;
        bus.L[i] += o * v.g[0]; bus.R[i] += o * v.g[1];
      }
    });
  }

  function rhodesNote(bus, e, rnd) {
    const f = mtof(e.m, DETUNE);
    let p1 = rnd(), pTine = rnd(), pHammer = 0;
    const [gl, gr] = panG(e.pan ?? 0);
    const att = e.padMode ? 0.016 : 0.003;
    const rel = e.padMode ? 0.65 : 0.30;
    const hammerHz = Math.max(160, Math.min(480, f * 0.85));
    span(e.t, e.dur + rel, (i, t, n, len) => {
      const vib = 1 + 0.0012 * Math.sin(TAU * 3.6 * t);
      p1 += (f * vib) / SR; pTine += (f * 7.0) / SR; pHammer += hammerHz / SR;
      const hammer = 0.22 * Math.sin(TAU * pHammer) * Math.exp(-t / 0.007);
      const tine = 0.28 * Math.sin(TAU * pTine) * Math.exp(-t / 0.038);
      const body = Math.sin(TAU * p1) + 0.34 * Math.sin(TAU * 2 * p1) * Math.exp(-t / 0.42) + 0.12 * Math.sin(TAU * 3 * p1) * Math.exp(-t / 0.18);
      const trem = 0.86 + 0.14 * Math.sin(TAU * 3.4 * t);
      const env = Math.min(1, t / att) * (t > e.dur ? Math.exp(-(t - e.dur) / (rel / 3)) : Math.exp(-t / 1.5)) * e.v * fadeOut(n, len, 24);
      const drive = body * trem + tine + hammer;
      // Subtle asymmetric tube bark gives vintage Mark I electric piano warmth
      const s = Math.tanh(1.22 * drive + 0.14 * drive * drive) * env;
      bus.L[i] += s * gl; bus.R[i] += s * gr;
    });
  }

  function choirNote(bus, e, rnd) {
    const f = mtof(e.m, DETUNE);
    const voices = [-6, 6].map((c, k) => ({ f: f * cents(c), ph: rnd(), vp: rnd(), g: panG(k ? 0.42 : -0.42) }));
    span(e.t, e.dur + e.rel, (i, t) => {
      const env = (t < e.att ? 0.5 - 0.5 * Math.cos(Math.PI * t / e.att) : 1) * (t > e.dur ? Math.exp(-(t - e.dur) / (e.rel / 4)) : 1) * e.v;
      const vibDepth = 0.004 * Math.min(1, t / 1.2);
      for (const v of voices) {
        const dt = v.f * (1 + vibDepth * Math.sin(TAU * (5.1 * t + v.vp))) / SR;
        v.ph += dt; if (v.ph >= 1) v.ph -= 1;
        const s = (2 * v.ph - 1 - polyblep(v.ph, dt)) * env;
        bus.L[i] += s * v.g[0]; bus.R[i] += s * v.g[1];
      }
    });
  }

  function choirBlip(bus, e, rnd) {
    const f = mtof(e.m, DETUNE), [gl, gr] = panG(e.pan ?? 0);
    let p1 = rnd(), p2 = rnd();
    const bp = new SVF(1150, 2.2), lp = new SVF(1950, 0.8);
    span(e.t, e.dur + 0.35, (i, t, n, len) => {
      const dt1 = f * cents(-5) / SR, dt2 = f * cents(5) / SR;
      p1 += dt1; if (p1 >= 1) p1 -= 1;
      p2 += dt2; if (p2 >= 1) p2 -= 1;
      const saw = (2 * p1 - 1 - polyblep(p1, dt1)) + 0.65 * (2 * p2 - 1 - polyblep(p2, dt2));
      bp.tick(saw);
      const y = lp.tick(saw * 0.55 + bp.bp * 0.9);
      const env = Math.min(1, t / 0.025) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.09) : 1) * e.v * fadeOut(n, len, 20);
      bus.L[i] += y * env * gl; bus.R[i] += y * env * gr;
    });
  }

  function fluteNote(bus, e, rnd) {
    const fT = mtof(e.m, DETUNE), fS = e.glideFrom ? mtof(e.glideFrom, DETUNE) : fT;
    const [gl, gr] = panG(e.pan ?? 0);
    const breathBp = new SVF(Math.min(3200, fT * 2.0), 1.5);
    const lp = new SVF(3600, 0.707);
    let ph = rnd();
    span(e.t, e.dur + 0.25, (i, t, n, len) => {
      const f = fT + (fS - fT) * Math.exp(-t / 0.045);
      const vib = 1 + 0.005 * Math.min(1, t / 0.14) * Math.sin(TAU * 5.1 * t);
      ph += (f * vib) / SR;
      breathBp.tick((rnd() * 2 - 1) * 0.12);
      const raw = 0.85 * Math.sin(TAU * ph) + 0.2 * Math.sin(TAU * 2 * ph) + 0.25 * breathBp.bp;
      const tone = lp.tick(raw);
      const env = Math.min(1, t / 0.045) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.085) : 1) * e.v * fadeOut(n, len, 30);
      bus.L[i] += tone * env * gl; bus.R[i] += tone * env * gr;
    });
  }

  function dreamPluckNote(bus, e, rnd) {
    const f = mtof(e.m, DETUNE);
    const [gl, gr] = panG(e.pan ?? 0);
    const det = 6.5 + 3 * AIR;
    let pL = rnd(), pR = rnd(), pSub = rnd();
    const lpL = new SVF(2000, 1.35), lpR = new SVF(2000, 1.35);
    const bright = e.bright ?? 1.0;
    const fcPeak = (2800 + 1900 * bright) * (1 - 0.18 * DARK);
    const fcBase = 440 + 160 * bright;
    const rel = 0.26;
    span(e.t, e.dur + rel, (i, t, n, len) => {
      if ((n & 15) === 0) {
        const fc = Math.min(8200, fcBase + fcPeak * Math.exp(-t / 0.095));
        lpL.set(fc, 1.35); lpR.set(fc, 1.35);
      }
      const dtL = f * cents(-det) / SR, dtR = f * cents(det) / SR, dtS = f / SR;
      pL += dtL; if (pL >= 1) pL -= 1;
      pR += dtR; if (pR >= 1) pR -= 1;
      pSub += dtS; if (pSub >= 1) pSub -= 1;
      // Blend warm triangle-sine core with softened saw edge -> musical JV/Juno pluck rather than raw buzz
      const triL = 1 - 4 * Math.abs(pL - 0.5), triR = 1 - 4 * Math.abs(pR - 0.5);
      const oscL = 0.52 * (2 * pL - 1 - polyblep(pL, dtL)) + 0.34 * triL + 0.38 * Math.sin(TAU * pSub);
      const oscR = 0.52 * (2 * pR - 1 - polyblep(pR, dtR)) + 0.34 * triR + 0.38 * Math.sin(TAU * pSub);
      const yL = lpL.tick(oscL), yR = lpR.tick(oscR);
      const decay = 0.58 * Math.exp(-t / 0.20) + 0.42 * Math.exp(-t / 0.72);
      const env = Math.min(1, t / 0.003) * decay * (t > e.dur ? Math.exp(-(t - e.dur) / 0.085) : 1) * e.v * fadeOut(n, len, 35);
      bus.L[i] += Math.tanh(1.12 * yL) * env * (0.8 * gl + 0.2 * gr);
      bus.R[i] += Math.tanh(1.12 * yR) * env * (0.8 * gr + 0.2 * gl);
    });
  }

  function dreamLeadNote(bus, e, rnd) {
    const fT = mtof(e.m, DETUNE), fS = e.glideFrom ? mtof(e.glideFrom, DETUNE) : fT;
    const [gl, gr] = panG(e.pan ?? 0);
    let p1 = rnd(), p2 = rnd(), p5 = rnd();
    const lp = new SVF(1950, 1.1), lp2 = new SVF(3200, 0.707);
    const bright = e.bright ?? 1.0;
    const fcMax = (1900 + 1450 * bright) * (1 - 0.16 * DARK);
    span(e.t, e.dur + 0.30, (i, t, n, len) => {
      const f = fT + (fS - fT) * Math.exp(-t / 0.042);
      const vib = 1 + 0.0045 * Math.min(1, t / 0.14) * Math.sin(TAU * 5.0 * t);
      const fv = f * vib;
      if ((n & 15) === 0) {
        const fc = Math.min(6500, 560 + fcMax * Math.min(1, t / 0.075) * Math.exp(-t / 0.90));
        lp.set(fc, 1.1);
      }
      const dt1 = fv * cents(-5) / SR, dt2 = fv * cents(5) / SR;
      p1 += dt1; if (p1 >= 1) p1 -= 1;
      p2 += dt2; if (p2 >= 1) p2 -= 1;
      p5 += (fv * 1.5) / SR; if (p5 >= 1) p5 -= 1;
      const tri = 0.5 * ((1 - 4 * Math.abs(p1 - 0.5)) + (1 - 4 * Math.abs(p2 - 0.5)));
      const saw = 0.45 * ((2 * p1 - 1 - polyblep(p1, dt1)) + (2 * p2 - 1 - polyblep(p2, dt2)));
      const warm = 0.48 * Math.sin(TAU * p1) + 0.14 * Math.sin(TAU * p5);
      const y = Math.tanh(1.15 * lp2.tick(lp.tick(saw * 0.48 + tri * 0.34 + warm)));
      const env = Math.min(1, t / 0.025) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.10) : 1) * e.v * fadeOut(n, len, 35);
      bus.L[i] += y * env * gl; bus.R[i] += y * env * gr;
    });
  }

  function dubStab(bus, e, rnd) {
    const freqs = e.chord.map(m => mtof(m + 12, DETUNE));
    const ph = freqs.map(() => rnd());
    const bp = new SVF(650, 1.3), lp = new SVF(1600, 1.6);
    const [gl, gr] = panG(e.pan ?? 0);
    span(e.t, e.dur + 0.3, (i, t, n, len) => {
      if ((n & 15) === 0) { const fc = 320 + 2100 * Math.exp(-t / 0.08); bp.set(fc, 1.3); lp.set(fc * 1.4, 1.6); }
      let sum = 0;
      for (let k = 0; k < freqs.length; k++) {
        ph[k] += freqs[k] / SR; if (ph[k] >= 1) ph[k] -= 1;
        sum += (2 * ph[k] - 1) * 0.26;
      }
      bp.tick(sum);
      const y = lp.tick(bp.bp + sum * 0.45);
      const env = Math.min(1, t / 0.006) * (t > e.dur ? Math.exp(-(t - e.dur) / 0.07) : Math.exp(-t / 0.18)) * e.v * fadeOut(n, len, 20);
      bus.L[i] += y * env * gl; bus.R[i] += y * env * gr;
    });
  }

  function bell(bus, e, rnd) {
    const f = mtof(e.m, DETUNE), [gl, gr] = panG(e.pan);
    let pc = rnd(), pm = rnd(), p2 = rnd();
    const v = e.v * (0.9 + 0.1 * rnd());
    const ratio = DARK >= 0.5 ? 2.76 : 3.5;
    const idx0 = 2.2 - 0.65 * DARK;
    span(e.t, 2.8, (i, t, n, len) => {
      pm += f * ratio / SR; pc += f / SR; p2 += f * 2.0 / SR;
      const idx = idx0 * Math.exp(-t / 0.22) + 0.2;
      const s = Math.sin(TAU * pc + idx * Math.sin(TAU * pm)) * Math.exp(-t / 0.95)
              + 0.25 * Math.sin(TAU * p2) * Math.exp(-t / 0.35);
      const o = s * Math.min(1, t / 0.002) * v * fadeOut(n, len, 100);
      bus.L[i] += o * gl; bus.R[i] += o * gr;
    });
  }

  function crystalChime(bus, e, rnd) {
    const f = mtof(e.m, DETUNE), [gl, gr] = panG(e.pan);
    let p1 = rnd(), p2 = rnd(), pOct = rnd(), p3 = rnd();
    const v = e.v * (0.92 + 0.08 * rnd());
    span(e.t, 3.0, (i, t, n, len) => {
      p1 += (f * cents(-3.5)) / SR; p2 += (f * cents(3.5)) / SR;
      pOct += (f * 2.0) / SR; p3 += (f * 3.01) / SR;
      // Glass celesta/marimba harmonic decay (warm crystalline clarity instead of FM clang)
      const body = 0.62 * Math.sin(TAU * p1) + 0.48 * Math.sin(TAU * p2)
                 + 0.34 * Math.sin(TAU * pOct) * Math.exp(-t / 0.32)
                 + 0.14 * Math.sin(TAU * p3) * Math.exp(-t / 0.11);
      const env = Math.min(1, t / 0.0025) * (0.68 * Math.exp(-t / 0.95) + 0.32 * Math.exp(-t / 0.18)) * v * fadeOut(n, len, 120);
      bus.L[i] += body * env * (0.78 * gl + 0.22 * gr);
      bus.R[i] += body * env * (0.78 * gr + 0.22 * gl);
    });
  }

  // ---------------------------------------------------------------- effects
  function freeverb(inp, out, { size = 0.9, damp = 0.45, wet = 3, width = 1, scale = 1.3, predelay = 0.025 }) {
    const combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], apT = [556, 441, 341, 225], spread = 23;
    const fb = size * 0.28 + 0.7, pd = Math.round(predelay * SR), g = 0.015;
    const mk = len => ({ buf: new Float32Array(len), i: 0, s: 0 });
    const cl = combT.map(t => mk(Math.round(t * scale))), cr = combT.map(t => mk(Math.round((t + spread) * scale)));
    const al = apT.map(t => mk(Math.round(t * scale))), ar = apT.map(t => mk(Math.round((t + spread) * scale)));
    const wet1 = wet * (width / 2 + 0.5), wet2 = wet * ((1 - width) / 2), d1 = 1 - damp;
    const comb = (c, x) => { const o = c.buf[c.i]; c.s = o * d1 + c.s * damp; c.buf[c.i] = x + c.s * fb; if (++c.i >= c.buf.length) c.i = 0; return o; };
    const ap = (a, x) => { const b = a.buf[a.i]; a.buf[a.i] = x + b * 0.5; if (++a.i >= a.buf.length) a.i = 0; return b - x; };
    for (let n = 0; n < TOTAL; n++) {
      const j = n - pd;
      const x = j >= 0 ? (inp.L[j] + inp.R[j]) * g : 0;
      let yl = 0, yr = 0;
      for (let k = 0; k < 8; k++) { yl += comb(cl[k], x); yr += comb(cr[k], x); }
      for (let k = 0; k < 4; k++) { yl = ap(al[k], yl); yr = ap(ar[k], yr); }
      out.L[n] += yl * wet1 + yr * wet2; out.R[n] += yr * wet1 + yl * wet2;
    }
  }
  function pingPong(inp, out, { time, fb = 0.45, wet = 1, tone = 3500 }) {
    const d = Math.max(1, Math.round(time * SR)), bl = new Float32Array(d), br = new Float32Array(d);
    const a = Math.exp(-TAU * tone / SR);
    let sl = 0, sr = 0, idx = 0;
    for (let n = 0; n < TOTAL; n++) {
      const dl = bl[idx], dr = br[idx], x = (inp.L[n] + inp.R[n]) * 0.5;
      sl = (1 - a) * (x + dr * fb) + a * sl;
      sr = (1 - a) * (dl * fb) + a * sr;
      bl[idx] = sl; br[idx] = sr;
      if (++idx >= d) idx = 0;
      out.L[n] += dl * wet; out.R[n] += dr * wet;
    }
  }
  function filterBus(bus, makeFilters, perSample) {
    const fl = makeFilters(), fr = makeFilters();
    for (let n = 0; n < TOTAL; n++) {
      bus.L[n] = perSample(fl, bus.L[n], n, 0);
      bus.R[n] = perSample(fr, bus.R[n], n, 1);
    }
  }
  function stereoChorus(bus, { rate1 = 0.37, rate2 = 0.53, depthMs = 3.8, baseMs = 13, wet = 0.48 } = {}) {
    if (wet <= 0.001) return;
    // Lock LFO cycles to integer multiples of the loop length N so pass 1 -> pass 2 stitches with zero phase jump.
    const c1 = Math.max(1, Math.round(rate1 * LOOP));
    let c2 = Math.max(1, Math.round(rate2 * LOOP));
    if (c2 === c1) c2 += 1;
    const maxMs = baseMs + depthMs + 2;
    const bufLen = Math.ceil((maxMs * 0.001) * SR) + 4;
    const bL = new Float32Array(bufLen), bR = new Float32Array(bufLen);
    const lfo1 = TAU * c1 / N, lfo2 = TAU * c2 / N;
    const lpL = new SVF(6400, 0.707), lpR = new SVF(6400, 0.707);
    const read = (buf, w, dMs) => {
      const ds = Math.max(1, Math.min(bufLen - 2, dMs * 0.001 * SR));
      const di = Math.floor(ds), fr = ds - di;
      const i0 = (w - di + bufLen) % bufLen, i1 = (i0 - 1 + bufLen) % bufLen;
      return buf[i0] * (1 - fr) + buf[i1] * fr;
    };
    let w = 0;
    const dryMix = 1 - 0.30 * wet;
    for (let n = 0; n < TOTAL; n++) {
      const xl = bus.L[n], xr = bus.R[n];
      bL[w] = xl; bR[w] = xr;
      const ph1 = lfo1 * n, ph2 = lfo2 * n;
      const dL = baseMs + depthMs * (0.68 * Math.sin(ph1) + 0.32 * Math.cos(ph2));
      const dR = baseMs + depthMs * (0.68 * Math.cos(ph1) - 0.32 * Math.sin(ph2));
      const tL = lpL.tick(read(bL, w, dL)), tR = lpR.tick(read(bR, w, dR));
      bus.L[n] = xl * dryMix + (0.85 * tL + 0.15 * tR) * wet * 0.68;
      bus.R[n] = xr * dryMix + (0.85 * tR + 0.15 * tL) * wet * 0.68;
      if (++w >= bufLen) w = 0;
    }
  }
  function processDrumBus(bus, { roomAmt = 0.25, compAmt = 0.48, gritAmt = 0.25 } = {}) {
    // Tight wooden studio early reflections (high-passed >180 Hz so sub kick punch stays dry/mono) + parallel SSL-style glue.
    const tapsMs = [5.1, 8.7, 13.3, 19.1, 25.4, 33.7];
    const spread = [-3, 4, -5, 6, -7, 5];
    const gains = [0.24, -0.19, 0.16, -0.13, 0.10, -0.08];
    const pans = [-0.45, 0.50, -0.35, 0.42, -0.28, 0.30];
    const dL = tapsMs.map((ms, k) => Math.max(8, Math.round(ms * 0.001 * SR) + spread[k]));
    const dR = tapsMs.map((ms, k) => Math.max(8, Math.round(ms * 0.001 * SR) - spread[k]));
    const roomBufLen = Math.max(...dL, ...dR) + 8;
    const rL = new Float32Array(roomBufLen), rR = new Float32Array(roomBufLen);
    const hpL = new SVF(180, 0.707), hpR = new SVF(180, 0.707);
    const dampL = new SVF(3900 - 900 * DARK, 0.707), dampR = new SVF(3900 - 900 * DARK, 0.707);
    const hpCompL = new SVF(55, 0.707), hpCompR = new SVF(55, 0.707);
    const attC = Math.exp(-1 / (0.006 * SR)), relC = Math.exp(-1 / (0.065 * SR));
    const gritBlend = gritAmt > 0.25 ? Math.min(0.16, (gritAmt - 0.25) * 0.22) : 0;
    const dryScale = 1 - 0.16 * compAmt, paraScale = 0.30 * compAmt, roomScale = 0.38 * roomAmt;
    let rw = 0, env = 0, holdL = 0, holdR = 0;
    for (let n = 0; n < TOTAL; n++) {
      let xl = bus.L[n], xr = bus.R[n];
      if (gritBlend > 0) {
        if ((n & 1) === 0) { holdL = xl; holdR = xr; }
        xl = xl * (1 - gritBlend) + holdL * gritBlend;
        xr = xr * (1 - gritBlend) + holdR * gritBlend;
      }
      hpL.tick(xl); hpR.tick(xr);
      rL[rw] = dampL.tick(hpL.hp); rR[rw] = dampR.tick(hpR.hp);
      let refL = 0, refR = 0;
      for (let k = 0; k < tapsMs.length; k++) {
        const sL = rL[(rw - dL[k] + roomBufLen) % roomBufLen];
        const sR = rR[(rw - dR[k] + roomBufLen) % roomBufLen];
        const p = pans[k];
        refL += sL * gains[k] * (0.72 - 0.28 * p);
        refR += sR * gains[k] * (0.72 + 0.28 * p);
      }
      if (++rw >= roomBufLen) rw = 0;

      hpCompL.tick(xl + refL * roomScale); hpCompR.tick(xr + refR * roomScale);
      const cl = hpCompL.hp, cr = hpCompR.hp;
      const lvl = Math.max(Math.abs(cl), Math.abs(cr));
      env = lvl > env ? attC * env + (1 - attC) * lvl : relC * env + (1 - relC) * lvl;
      const g = env > 0.14 ? Math.pow(env / 0.14, -0.75) : 1;
      const squeezeL = Math.tanh(1.45 * cl * g * 1.45);
      const squeezeR = Math.tanh(1.45 * cr * g * 1.45);

      bus.L[n] = (xl + refL * roomScale) * dryScale + squeezeL * paraScale;
      bus.R[n] = (xr + refR * roomScale) * dryScale + squeezeR * paraScale;
    }
  }

  // ---------------------------------------------------------------- render & mix
  const master = newBus(), revSend = newBus(), dlySend = newBus();
  const stats = [];
  function mix(name, bus, gain, rev = 0, dly = 0, target = master) {
    let acc = 0;
    for (let n = 0; n < TOTAL; n++) {
      const l = bus.L[n] * gain, r = bus.R[n] * gain;
      target.L[n] += l; target.R[n] += r;
      if (rev) { revSend.L[n] += l * rev; revSend.R[n] += r * rev; }
      if (dly) { dlySend.L[n] += l * dly; dlySend.R[n] += r * dly; }
      if (n >= OUT_OFFSET && n < OUT_OFFSET + OUT_N) acc += l * l + r * r;
    }
    stats.push([name, 10 * Math.log10(acc / (2 * OUT_N) + 1e-12)]);
  }

  const duck = new Float32Array(TOTAL);
  for (let p = 0; p < PASSES; p++) for (const e of ev.kick) {
    span(e.t + p * LOOP, 0.34, (i, t) => {
      const d = Math.min(1, t / 0.003) * Math.exp(-t / (BREAK_KIT === 'future_ukg' ? 0.095 : 0.11)) * Math.min(1, e.v * 1.15);
      if (d > duck[i]) duck[i] = d;
    });
  }

  const isDryClub = BREAK_KIT === 'future_ukg' || BREAK_KIT === 'djrum_poly' || BREAK_KIT === 'djrum_lategame';
  const drumBus = newBus();
  { const b = newBus(); renderEvents('kick', ev.kick, b, kick); mix('kick', b, isDryClub ? 0.72 : 0.46, isDryClub ? 0.0 : 0.03 * JUNGLE, 0, drumBus); }
  { const b = newBus(); renderEvents('snare', ev.snare, b, snare); mix('snare', b, isDryClub ? 1.15 : 0.92, isDryClub ? 0.03 : 0.16, isDryClub ? 0.01 : 0.04 * JUNGLE, drumBus); }
  if (ev.rim.length > 0) { const b = newBus(); renderEvents('rim', ev.rim, b, rimshot); mix('rimshot', b, isDryClub ? 0.76 : 0.72, isDryClub ? 0.05 : 0.22, isDryClub ? 0.05 : 0.12, drumBus); }
  if (ev.perc.length > 0) { const b = newBus(); renderEvents('perc', ev.perc, b, percussionHit); mix('percussion', b, 0.85, isDryClub ? 0.06 : 0.28, isDryClub ? 0.05 : 0.15, drumBus); }
  if (ev.tunedTom.length > 0) { const b = newBus(); renderEvents('tunedTom', ev.tunedTom, b, tunedTom); mix('tuned toms (4:3)', b, FORM === 'promo_djrum' ? 0.96 : FORM === 'promo_lategame_djrum' ? 0.72 : 0.78, 0.10, 0.08, drumBus); }
  if (ev.ricochetClick.length > 0) { const b = newBus(); renderEvents('ricochetClick', ev.ricochetClick, b, ricochetClick); mix('ricochet clicks', b, 0.72, 0.14, 0.24, drumBus); }
  { const b = newBus(); renderEvents('snareSoft', ev.snareSoft, b, snare); mix('snare (rolls)', b, 0.62, 0.45, 0.16 * JUNGLE, drumBus); }
  if (ev.hat.length > 0) { const b = newBus(); renderEvents('hat', ev.hat, b, hat); mix('hats', b, 1.15, 0.12, 0, drumBus); }
  if (ev.clubHat.length > 0) { const b = newBus(); renderEvents('clubHat', ev.clubHat, b, clubHat); mix('club hats', b, 0.96, 0.02, 0.01, drumBus); }
  if (ev.glitchTick.length > 0) { const b = newBus(); renderEvents('glitchTick', ev.glitchTick, b, glitchTick); mix('glitch ticks', b, 0.94, 0.08, 0.18, drumBus); }
  if (ev.cymbalWash.length > 0) {
    const b = newBus(); renderEvents('cymbalWash', ev.cymbalWash, b, cymbalWash);
    filterBus(b, () => new SVF(4200, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.55 * DUCK_DEPTH * duck[n]); });
    mix('cymbal wash', b, 0.58, 0.35, 0, drumBus);
  }
  if (ev.think.length > 0) {
    const b = newBus(); renderEvents('think', ev.think, b, thinkBreak);
    mix('think break', b, (BREAK_KIT === 'think' ? 1.05 : 0.76) * Math.max(0.45, JUNGLE), 0.16, 0, drumBus);
  }
  {
    const b = newBus();
    renderEvents('ride', ev.ride, b, ride); renderEvents('crash', ev.crash, b, crash); renderEvents('revCym', ev.revCym, b, revCym);
    mix('cymbals', b, isDryClub ? 0.42 : 0.58, 0.26, 0, drumBus);
  }
  processDrumBus(drumBus, {
    roomAmt: isDryClub ? 0.05 : (0.20 + 0.16 * JUNGLE + 0.10 * AIR),
    compAmt: isDryClub ? 0.72 : (0.42 + 0.22 * JUNGLE + 0.15 * AGGRO),
    gritAmt: isDryClub ? Math.min(0.32, GRIT) : GRIT,
  });
  mix('drum bus (glued)', drumBus, isDryClub ? 1.04 : 0.96);
  if (ev.slingshotWhip.length > 0) {
    const b = newBus(); renderEvents('slingshotWhip', ev.slingshotWhip, b, slingshotWhip);
    mix('slingshot whips', b, 0.54, 0.38, 0.34);
  }
  if (ev.sub.length > 0) {
    const b = newBus();
    renderEvents('sub', ev.sub, b, sub);
    filterBus(b, () => new SVF(28, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.55 * DUCK_DEPTH * duck[n]); });
    mix('sub', b, 0.34);
  }
  if (ev.glidingSub.length > 0) {
    const b = newBus();
    renderEvents('glidingSub', ev.glidingSub, b, glidingSub);
    filterBus(b, () => new SVF(27, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.78 * DUCK_DEPTH * duck[n]); });
    mix('gliding 808 sub', b, 0.76);
  }
  if (ev.rubberBass.length > 0) {
    const b = newBus();
    renderEvents('rubberBass', ev.rubberBass, b, rubberBass);
    filterBus(b, () => new SVF(28, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.68 * DUCK_DEPTH * duck[n]); });
    mix('rubber acid sub', b, 0.74);
  }
  if (ev.phrygianWall.length > 0) {
    const b = newBus();
    renderEvents('phrygianWall', ev.phrygianWall, b, phrygianWall);
    filterBus(b, () => new SVF(95, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.42 * DUCK_DEPTH * duck[n]); });
    stereoChorus(b, { rate1: 0.25, rate2: 0.41, depthMs: 4.8, baseMs: 14, wet: 0.48 });
    mix('phrygian horn wall', b, 0.42, 0.68);
  }
  if (ev.voidDrone.length > 0) {
    const b = newBus();
    renderEvents('voidDrone', ev.voidDrone, b, voidDrone);
    filterBus(b, () => new SVF(34, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.45 * DUCK_DEPTH * duck[n]); });
    stereoChorus(b, { rate1: 0.24, rate2: 0.38, depthMs: 5.2, baseMs: 16, wet: 0.55 });
    mix('void drone', b, 0.38, 0.85);
  }
  if (ev.reese.length > 0) {
    const b = newBus();
    renderEvents('reese', ev.reese, b, reese);
    const res = 1.2 + 0.95 * REESE + 0.5 * AGGRO, drive = 1.0 + 1.15 * REESE + 0.85 * AGGRO;
    filterBus(b, () => ({ lp: new SVF(360, res), lp2: new SVF(500, 0.8), notch: new SVF(260, 2.2) }), (f, x, n) => {
      if ((n & 15) === 0) {
        const sweep = 0.5 + 0.5 * lfo(n, Math.max(4, Math.round(BARS / 2))) + (0.25 * REESE + 0.25 * AGGRO) * lfo(n, 11, 0.3);
        const fc = (260 - 40 * DARK + 80 * AGGRO) * Math.pow(2, (1.2 + 0.65 * REESE + 0.45 * AGGRO) * sweep);
        f.lp.set(fc, res); f.lp2.set(fc * 1.45, 0.8); f.notch.set(fc * 0.75, 2.2);
      }
      const y = Math.tanh(drive * f.lp2.tick(f.lp.tick(x)));
      f.notch.tick(y);
      return (y - 0.35 * REESE * f.notch.bp) * (1 - 0.7 * DUCK_DEPTH * duck[n]);
    });
    mix('reese', b, 0.085 + 0.065 * REESE + 0.03 * AGGRO, 0.06);
  }
  if (ev.pluckBass.length > 0) {
    const b = newBus();
    renderEvents('pluckBass', ev.pluckBass, b, pluckBass);
    filterBus(b, () => new SVF(180, 0.707), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.55 * DUCK_DEPTH * duck[n]); });
    mix('warm pluck bass', b, 0.24, 0.1);
  }
  if (ev.neuroBass.length > 0) {
    const b = newBus();
    renderEvents('neuroBass', ev.neuroBass, b, neuroBass);
    filterBus(b, () => ({ bp: new SVF(420, 1.5), notch: new SVF(820, 2.0), hp: new SVF(110, 0.707) }), (f, x, n) => {
      if ((n & 15) === 0) {
        const sw = 0.5 + 0.5 * lfo(n, 16);
        const fc = 240 * Math.pow(2, (1.8 + 0.5 * AGGRO) * sw);
        f.bp.set(fc, 1.5); f.notch.set(fc * 1.75, 2.2);
      }
      f.hp.tick(x);
      f.bp.tick(f.hp.hp);
      const y = Math.tanh((1.5 + 0.8 * AGGRO) * (f.hp.hp * 0.65 + f.bp.bp * 0.55));
      f.notch.tick(y);
      return (y - 0.42 * f.notch.bp) * (1 - 0.75 * DUCK_DEPTH * duck[n]);
    });
    mix('neuro fm bass', b, 0.14 + 0.05 * AGGRO, 0.09);
  }
  if (ev.organ.length > 0) {
    const b = newBus(); renderEvents('organ', ev.organ, b, organStab); mix('organ stabs', b, 0.24, 0.35, 0.28);
  }
  {
    const b = newBus();
    renderEvents('pad', ev.pad, b, padNote);
    const bandScale = (1 - 0.25 * DARK) * (1 - 0.22 * HOLLOW) * (0.85 + 0.3 * AIR);
    filterBus(b, () => ({ h1: new SVF(200), h2: new SVF(200), lp: new SVF(1350, 0.9), lp2: new SVF(1800, 0.7), fmt: new SVF(1150, 1.8), g: 1 }), (f, x, n, ch) => {
      if ((n & 15) === 0) {
        const barNow = Math.min(BARS - 1, Math.floor(((n % N) / SR) / BAR));
        const e = barEnergy[barNow] ?? 0.75;
        const fc = (1350 + 2100 * e) * bandScale * Math.pow(2, 0.4 * lfo(n, 11, ch * 0.25));
        f.lp.set(fc, 0.9); f.lp2.set(fc * 1.15, 0.7);
        f.g = 0.72 + 0.38 * (1 - e * 0.4);
      }
      f.h1.tick(x); f.h2.tick(f.h1.hp);
      const y1 = f.lp.tick(f.h2.hp), y2 = f.lp2.tick(y1);
      f.fmt.tick(y2);
      const hol = PAD_STYLE === 'hollow_vespers' ? Math.max(0.75, HOLLOW) : HOLLOW;
      return (y1 * (1 - hol) + (y2 + 0.35 * f.fmt.bp) * hol) * f.g * (1 - 0.38 * DUCK_DEPTH * duck[n]);
    });
    stereoChorus(b, { rate1: 0.31, rate2: 0.47, depthMs: 4.2, baseMs: 14, wet: isDryClub ? 0.36 : 0.52 });
    mix('pad', b, isDryClub ? 0.145 : 0.11, isDryClub ? 0.24 : (0.42 + 0.15 * AIR));
  }
  if (ev.rhodes.length > 0) {
    const b = newBus();
    renderEvents('rhodes', ev.rhodes, b, rhodesNote);
    filterBus(b, () => new SVF(240), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.35 * DUCK_DEPTH * duck[n]); });
    stereoChorus(b, { rate1: 0.42, rate2: 0.61, depthMs: 3.4, baseMs: 11, wet: 0.42 });
    mix('rhodes ep', b, 0.36, 0.45, 0.36);
  }
  {
    const b = newBus();
    renderEvents('choir', ev.choir, b, choirNote);
    if (ev.blip.length > 0) renderEvents('blip', ev.blip, b, choirBlip);
    const AH = [[730, 1], [1090, 0.5], [2440, 0.22]], OO = [[300, 1], [870, 0.35], [2240, 0.1]];
    filterBus(b, () => ({ bp: [new SVF(), new SVF(), new SVF()], hp: new SVF(240), amp: [1, 1, 1] }), (f, x, n) => {
      if ((n & 15) === 0) {
        const m = Math.min(1, (0.5 + 0.5 * lfo(n, 4)) * (1 - 0.35 * DARK) + 0.35 * DARK);
        for (let k = 0; k < 3; k++) { f.bp[k].set(AH[k][0] + (OO[k][0] - AH[k][0]) * m, 7); f.amp[k] = AH[k][1] + (OO[k][1] - AH[k][1]) * m; }
      }
      f.hp.tick(x);
      let y = 0;
      for (let k = 0; k < 3; k++) { f.bp[k].tick(f.hp.hp); y += f.bp[k].bp * f.bp[k].k * f.amp[k]; }
      return y * (1 - 0.25 * DUCK_DEPTH * duck[n]);
    });
    stereoChorus(b, { rate1: 0.28, rate2: 0.43, depthMs: 4.6, baseMs: 15, wet: 0.40 });
    mix('choir', b, 0.40, 0.8 + 0.15 * AIR);
  }
  if (ev.bell.length > 0) {
    const b = newBus(); renderEvents('bell', ev.bell, b, bell);
    filterBus(b, () => new SVF(300), (f, x) => { f.tick(x); return f.hp; });
    mix('bells', b, FORM === 'promo_lategame_djrum' ? 0.36 : 0.22, 0.45, 0.44);
  }
  if (ev.flute.length > 0) {
    const b = newBus(); renderEvents('flute', ev.flute, b, fluteNote);
    filterBus(b, () => new SVF(300), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.16 * DUCK_DEPTH * duck[n]); });
    mix('ethereal flute', b, 0.46, 0.65, 0.52);
  }
  if (ev.dreamPluck.length > 0) {
    const b = newBus(); renderEvents('dreamPluck', ev.dreamPluck, b, dreamPluckNote);
    filterBus(b, () => new SVF(240), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.2 * DUCK_DEPTH * duck[n]); });
    stereoChorus(b, { rate1: 0.39, rate2: 0.58, depthMs: 2.8, baseMs: 10, wet: 0.30 });
    mix('dream pluck', b, 0.88, 0.58, 0.52);
  }
  if (ev.dreamLead.length > 0) {
    const b = newBus(); renderEvents('dreamLead', ev.dreamLead, b, dreamLeadNote);
    filterBus(b, () => new SVF(220), (f, x, n) => { f.tick(x); return f.hp * (1 - 0.16 * DUCK_DEPTH * duck[n]); });
    stereoChorus(b, { rate1: 0.35, rate2: 0.51, depthMs: 3.1, baseMs: 11.5, wet: 0.34 });
    mix('dream lead', b, 0.84, 0.62, 0.48);
  }
  if (ev.vocalChop.length > 0) {
    // Split dry-foreground drop vocal chops vs cavernous stasis/outro halo vocal chops!
    const dryChops = ev.vocalChop.filter(e => !e.wetBoost);
    const wetChops = ev.vocalChop.filter(e => !!e.wetBoost);
    if (dryChops.length > 0) {
      const b = newBus();
      renderEvents('vocalChopDry', dryChops, b, vocalChopNote);
      filterBus(b, () => ({ hp: new SVF(260, 0.707), pres: new SVF(2200, 0.9) }), (f, x, n) => {
        f.hp.tick(x); f.pres.tick(f.hp.hp);
        return (f.hp.hp + 0.24 * f.pres.bp) * (1 - 0.42 * DUCK_DEPTH * duck[n]);
      });
      stereoChorus(b, { rate1: 0.36, rate2: 0.54, depthMs: 2.2, baseMs: 8.5, wet: 0.22 });
      mix('vocal chops (dry)', b, 0.84, 0.22, 0.32);
    }
    if (wetChops.length > 0) {
      const b = newBus();
      renderEvents('vocalChopWet', wetChops, b, vocalChopNote);
      filterBus(b, () => ({ hp: new SVF(240, 0.707), pres: new SVF(2200, 1.0) }), (f, x) => {
        f.hp.tick(x); f.pres.tick(f.hp.hp);
        return f.hp.hp + 0.35 * f.pres.bp;
      });
      stereoChorus(b, { rate1: 0.32, rate2: 0.49, depthMs: 3.4, baseMs: 12.0, wet: 0.38 });
      mix('vocal chops (halo)', b, 0.84, 0.92, 0.65);
    }
  }
  if (ev.dubStab.length > 0) {
    const b = newBus(); renderEvents('dubStab', ev.dubStab, b, dubStab);
    filterBus(b, () => new SVF(220), (f, x) => { f.tick(x); return f.hp; });
    mix('dub stabs', b, 0.42, 0.55, 0.85);
  }
  if (ev.chime.length > 0) {
    const b = newBus(); renderEvents('chime', ev.chime, b, crystalChime);
    filterBus(b, () => new SVF(450), (f, x) => { f.tick(x); return f.hp; });
    mix('shimmer chimes', b, 0.52 * (0.65 + 0.55 * CHIMES), 0.65, 0.55);
  }
  {
    const b = newBus();
    renderEvents('impact', ev.impact, b, impact); renderEvents('riser', ev.riser, b, riser);
    // Subtle analog tape/vinyl room air instead of heavy continuous bandpass noise wind.
    const nr = rngFor('airbed', 0), tabL = new Float32Array(N), tabR = new Float32Array(N);
    for (let n = 0; n < N; n++) { tabL[n] = nr() * 2 - 1; tabR[n] = nr() * 2 - 1; }
    const lpl = new SVF(1900, 0.707), lpr = new SVF(1900, 0.707);
    const hpl = new SVF(320, 0.707), hpr = new SVF(320, 0.707);
    const airBedGain = isAnyPromo ? 0.008 : (0.015 + 0.025 * AIR + 0.035 * GRIT);
    for (let n = 0; n < TOTAL; n++) {
      hpl.tick(tabL[n % N]); hpr.tick(tabR[n % N]);
      const tickDust = (GRIT > 0.35 && ((n % 7919) === 17)) ? (nr() > 0.5 ? 0.18 : -0.18) * GRIT : 0;
      const airGate = (isAnyPromo && n > Math.round(32.5 * SR)) ? Math.max(0, 1 - (n - 32.5 * SR) / (1.8 * SR)) : 1.0;
      b.L[n] += (lpl.tick(hpl.hp) + tickDust) * airBedGain * airGate;
      b.R[n] += (lpr.tick(hpr.hp) + tickDust * 0.6) * airBedGain * airGate;
    }
    mix('fx/air', b, isAnyPromo ? 0.18 : 0.11, 0.45);
  }

  const dlyFb = 0.44 + 0.08 * JUNGLE + 0.08 * CHIMES;
  const dlyTone = 3500 - 1000 * DARK + 900 * AIR;
  pingPong(dlySend, master, { time: DLY_SUBDIV * STEP, fb: dlyFb, wet: 1, tone: dlyTone });
  pingPong(dlySend, revSend, { time: DLY_SUBDIV * STEP, fb: dlyFb, wet: 0.55, tone: dlyTone });
  // High-damped Lexicon 224/480 input stage keeps tails silky without HF hiss/fizz
  filterBus(revSend, () => ({ h: new SVF(220), h2: new SVF(220), lp: new SVF(5800 - 1600 * DARK + 1400 * AIR, 0.707) }), (f, x) => {
    f.h.tick(x); f.h2.tick(f.h.hp); return f.lp.tick(f.h2.hp);
  });
  freeverb(revSend, master, { size: REV_SIZE, damp: REV_DAMP, wet: REV_WET, scale: 1.3, predelay: 0.025 });

  // ---------------------------------------------------------------- master (Macro Filter + EQ Tilt + M/S Width + Tape Ceiling)
  const outL = new Float32Array(OUT_N), outR = new Float32Array(OUT_N);
  {
    const hl = new SVF(25), hr = new SVF(25);
    const msLow = new SVF(150, 0.707);
    const tiltL = new SVF(650, 0.55), tiltR = new SVF(650, 0.55);
    const macroLpL = new SVF(18000, 0.85), macroLpR = new SVF(18000, 0.85);
    const lowTiltGain = Math.pow(10, (-EQ_TILT * 4.5) / 20);
    const highTiltGain = Math.pow(10, (EQ_TILT * 4.5) / 20);
    const isPromoKinetic = isAnyPromo;

    let peak = 0;
    let curLp = 18000;
    let curWidth = STEREO_WIDTH;
    for (let n = 0; n < TOTAL; n++) {
      hl.tick(master.L[n]); hr.tick(master.R[n]);
      let l = hl.hp, r = hr.hp;

      // Macro underwater low-pass sweep & Stasis wide-stereo halo bloom for promo_kinetic
      if (isPromoKinetic) {
        if ((n & 31) === 0) {
          const secTime = (n % N) / SR;
          const barFloat = secTime / BAR;
          const barIdx = Math.min(BARS - 1, Math.floor(barFloat));
          const barFrac = barFloat - barIdx;
          const s = sections[barIdx];
          let tgtLp = 19000;
          let tgtW = STEREO_WIDTH;
          if (s === 'void_intro') {
            tgtLp = 520 + 280 * barFrac;
            tgtW = 0.82 + 0.35 * barFrac;
          } else if (s === 'filter_rise') {
            tgtLp = 600 * Math.pow(24, Math.pow(barFrac, 1.25));
            tgtW = 1.05;
          } else if (s === 'stasis_vacuum') {
            tgtLp = 8200;
            tgtW = 1.62;
          } else if (s === 'lg_pocket') {
            // Sleek consistent dark filter tunnel (drums & sub keep rolling relentlessly!)
            const isBar2 = barIdx > 0 && sections[barIdx - 1] === 'lg_pocket';
            tgtLp = isBar2 ? (2200 * Math.pow(7.5, Math.pow(barFrac, 1.4))) : 2100;
            tgtW = 1.18;
          } else if (s === 'lg_climaxA' || s === 'lg_climaxB') {
            tgtLp = 19000;
            tgtW = s === 'lg_climaxB' ? 1.24 : 1.12;
          } else if (s === 'ritual_build') {
            const isBar2 = barIdx > 0 && sections[barIdx - 1] === 'ritual_build';
            tgtLp = isBar2 ? (1400 * Math.pow(13, Math.pow(barFrac, 1.1))) : (1100 + 400 * barFrac);
            tgtW = isBar2 ? (1.05 + 0.25 * barFrac) : 1.15;
          } else if (s === 'halo_outro') {
            const outroSec = Math.max(0, secTime - 18 * BAR);
            tgtLp = Math.max(1200, 14000 * Math.exp(-outroSec / 2.4));
            tgtW = 1.68;
          }
          curLp += (tgtLp - curLp) * 0.18;
          curWidth += (tgtW - curWidth) * 0.14;
          macroLpL.set(Math.min(19000, curLp), curLp < 4500 ? 1.05 : 0.72);
          macroLpR.set(Math.min(19000, curLp), curLp < 4500 ? 1.05 : 0.72);
        }
        if (curLp < 18200) {
          l = macroLpL.tick(l); r = macroLpR.tick(r);
        }
        // Clean fade to complete silence between 31.4s and 34.4s so Superdemon's 6.2s Victory Chimes shine untouched
        if (ONESHOT) {
          const tSec = n / SR;
          if (tSec > 31.2) {
            const f = Math.max(0, Math.min(1, 1 - (tSec - 31.2) / 3.1));
            const smooth = f * f * (3 - 2 * f);
            l *= smooth; r *= smooth;
          }
        }
      }

      // Apply optional reference-matched spectral tilt
      if (Math.abs(EQ_TILT) > 0.01) {
        tiltL.tick(l); tiltR.tick(r);
        l = tiltL.lp * lowTiltGain + (l - tiltL.lp) * highTiltGain;
        r = tiltR.lp * lowTiltGain + (r - tiltR.lp) * highTiltGain;
      }

      // Mono sub below 150 Hz + adjustable M/S stereo width above 150 Hz
      const mid = 0.5 * (l + r), side = 0.5 * (l - r);
      msLow.tick(side);
      const sideHi = (side - msLow.lp) * (isPromoKinetic ? curWidth : STEREO_WIDTH);
      l = mid + sideHi;
      r = mid - sideHi;

      if (n >= OUT_OFFSET && n < OUT_OFFSET + OUT_N) {
        const idx = n - OUT_OFFSET;
        outL[idx] = l; outR[idx] = r;
        peak = Math.max(peak, Math.abs(l), Math.abs(r));
      }
    }
    const drive = (isDryClub ? 2.15 : 1.35) + 0.15 * JUNGLE + 0.25 * AGGRO, pre = 1 / Math.max(1e-6, peak), ceil = Math.pow(10, -1 / 20);
    let p2 = 0;
    for (let n = 0; n < OUT_N; n++) {
      outL[n] = Math.tanh(outL[n] * pre * drive);
      outR[n] = Math.tanh(outR[n] * pre * drive);
      p2 = Math.max(p2, Math.abs(outL[n]), Math.abs(outR[n]));
    }
    const post = ceil / Math.max(1e-6, p2);
    for (let n = 0; n < OUT_N; n++) { outL[n] *= post; outR[n] *= post; }
  }

  // ---------------------------------------------------------------- write WAV (PCM16 + optional smpl loop chunk)
  {
    const dataBytes = OUT_N * 4, smplBytes = ONESHOT ? 0 : 60;
    const buf = Buffer.alloc(44 + dataBytes + (ONESHOT ? 0 : (8 + smplBytes)));
    let o = 0;
    const str = s => { buf.write(s, o, 'ascii'); o += 4; };
    const u32 = v => { buf.writeUInt32LE(v >>> 0, o); o += 4; };
    const u16 = v => { buf.writeUInt16LE(v, o); o += 2; };
    str('RIFF'); u32(buf.length - 8); str('WAVE');
    str('fmt '); u32(16); u16(1); u16(2); u32(SR); u32(SR * 4); u16(4); u16(16);
    str('data'); u32(dataBytes);
    const dr = mulberry(12345);
    for (let n = 0; n < OUT_N; n++) {
      for (const x of [outL[n], outR[n]]) {
        const v = Math.round(x * 32767 + (dr() - dr()));
        buf.writeInt16LE(Math.max(-32768, Math.min(32767, v)), o); o += 2;
      }
    }
    if (!ONESHOT) {
      str('smpl'); u32(smplBytes);
      u32(0); u32(0); u32(Math.round(1e9 / SR)); u32(60); u32(0); u32(0); u32(0); u32(1); u32(0);
      u32(0); u32(0); u32(0); u32(OUT_N - 1); u32(0); u32(0);
    }
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, buf);
  }

  const db = x => (20 * Math.log10(x + 1e-12)).toFixed(1);
  const rms = (a, b, from, to) => { let s = 0; for (let n = from; n < to; n++) s += a[n] * a[n] + b[n] * b[n]; return Math.sqrt(s / (2 * (to - from))); };
  const elapsed = ((Date.now() - t0Clock) / 1000).toFixed(1);
  const actualSec = OUT_N / SR;
  console.log(`[${elapsed}s] wrote ${path.relative(ROOT, OUT)} (${actualSec.toFixed(3)}s${ONESHOT ? ' oneshot' : ''}, ${BPM} BPM, ${BARS} bars, form=${FORM}, kit=${BREAK_KIT}, prog=${PROG_NAME}, lead=${LEAD_STYLE}, RMS ${db(rms(outL, outR, 0, OUT_N))} dBFS)`);
  return { out: OUT, bpm: BPM, bars: BARS, loopSec: actualSec, config: cfg, stats };
}

// ---------------------------------------------------------------- CLI entry
function parseCli() {
  const args = process.argv.slice(2);
  const hasFlag = name => args.includes(name);
  const argVal = (name, def = undefined) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };

  if (hasFlag('--help') || hasFlag('-h')) {
    console.log([
      'Usage: node dnb_loop.mjs [options]',
      '  --list-presets                 List all 10 built-in style presets',
      '  --preset <name>                Render a built-in preset (e.g. 01_celestial_chimes)',
      '  --profile <file.profile.json>  Render from a reference acoustic profile JSON',
      '  --all-variants                 Render all 10 presets (--outdir <dir>)',
      '  --out <file.wav>               Output WAV path',
      '  Overrides: --style --form --progression --chord-bars --key-offset --break-kit',
      '             --kick-flavor --snare-tone --bass-style --pad-style --lead-style',
      '             --bpm --bars --seed --jungle --dark --chop --reese --grit --air',
      '             --chimes --aggro --ukg --swing --organ --hollow --perc --melody-density',
      '             --eq-tilt --stereo-width --dly-subdiv --rev-size --rev-damp --rev-wet --duck-depth',
    ].join('\n'));
    return;
  }

  if (hasFlag('--list-presets')) {
    for (const [k, v] of Object.entries(PRESETS)) console.log(`${k}: ${v.title}`);
    return;
  }

  if (hasFlag('--all-variants')) {
    const outDir = path.resolve(argVal('--outdir', path.join(DEFAULT_OUT_DIR, 'variants')));
    console.log(`Rendering all ${Object.keys(PRESETS).length} variants to ${path.relative(ROOT, outDir)} ...`);
    for (const [key, preset] of Object.entries(PRESETS)) {
      console.log(`\n--- ${preset.title} ---`);
      renderLoop({ ...preset, out: path.join(outDir, `${key}.wav`) });
    }
    return;
  }

  const presetKey = argVal('--preset', null);
  const profilePath = argVal('--profile', null);
  const base = {
    ...(presetKey && PRESETS[presetKey] ? PRESETS[presetKey] : {}),
    ...(profilePath ? loadProfileFile(profilePath) : {}),
  };

  const flagMap = {
    '--style': 'style', '--form': 'form', '--progression': 'progression',
    '--chord-bars': 'chordBars', '--key-offset': 'keyOffset',
    '--break-kit': 'breakKit', '--kick-flavor': 'kickFlavor', '--snare-tone': 'snareTone',
    '--bass-style': 'bassStyle', '--pad-style': 'padStyle', '--lead-style': 'leadStyle',
    '--jungle': 'jungle', '--dark': 'dark', '--chop': 'chop', '--reese': 'reese',
    '--grit': 'grit', '--air': 'air', '--chimes': 'chimes', '--aggro': 'aggro',
    '--ukg': 'ukg', '--swing': 'swing', '--organ': 'organ', '--hollow': 'hollow',
    '--detuneCents': 'detuneCents', '--perc': 'perc', '--melody-density': 'melodyDensity',
    '--eq-tilt': 'eqTilt', '--stereo-width': 'stereoWidth', '--dly-subdiv': 'dlySubdiv',
    '--rev-size': 'revSize', '--rev-damp': 'revDamp', '--rev-wet': 'revWet',
    '--duck-depth': 'duckDepth', '--bpm': 'bpm', '--bars': 'bars', '--seed': 'seed',
    '--duration': 'durationSec',
  };

  const overrides = {};
  if (hasFlag('--oneshot')) overrides.oneshot = true;
  for (const [flag, key] of Object.entries(flagMap)) {
    const val = argVal(flag, undefined);
    if (val !== undefined) overrides[key] = val;
  }
  const merged = { ...base, ...overrides };
  if (overrides.bpm !== undefined && overrides.bars === undefined && base.bars === undefined) {
    merged.bars = snapBarsFor60s(overrides.bpm);
  }
  const defaultName = presetKey ? `${presetKey}.wav`
                    : profilePath ? `${path.basename(profilePath).replace(/\.profile\.json$|\.json$/i, '')}_rendered.wav`
                    : (merged.style === 'jungle' ? 'jungle_ethereal_loop.wav' : 'ethereal_dnb_loop.wav');
  merged.out = path.resolve(argVal('--out', path.join(DEFAULT_OUT_DIR, defaultName)));
  renderLoop(merged);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  parseCli();
}
