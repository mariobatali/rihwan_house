// Preset profiles, acoustic schema defaults, and reference profile loader for dnb_loop.mjs.
// Pure parameter & structural configuration (no audio samples).

import fs from 'node:fs';
import path from 'node:path';

export const FORMS = ['classic', 'narrative', 'roller', 'double_drop', 'step_switch', 'ambient_drift', 'promo_kinetic', 'promo_hybrid', 'promo_djrum', 'promo_lategame_djrum', 'custom'];
export const PROGRESSIONS = [
  'liquid_uplift',
  'bukem_jazz',
  'bukem_floating',
  's950_chromatic',
  'dream_breakcore',
  'celestial_nostalgia',
  'tokyopill_melancholy',
  'halcyon_drift',
  'vespers_cluster',
  'dark_phrygian',
  'ukg_soul',
  'villager_soul',
  'djrum_phrygian',
  'tech_pedal',
  'tritone_aggro',
];
export const BREAK_KITS = ['auto', 'twostep', 'amen', 'apache', 'think', 'techstep', 'halftime', 'ukg', 'future_ukg', 'djrum_poly', 'djrum_lategame'];
export const KICK_FLAVORS = ['punch', 'sub808', 'tight', 'club_punch'];
export const SNARE_TONES = ['warm_wood', 'tight_crack', 'fat_low', 'rim_layered', 'club_snap'];
export const BASS_STYLES = ['auto', 'sub_reese', 'warm_pluck', 'neuro_fm', 'ukg_organ', 'gliding_sub', 'rubber_sub'];
export const PAD_STYLES = ['auto', 'lush_saw', 'hollow_vespers', 'rhodes_pad', 'warm_strings', 'velvet_poly', 'phrygian_wall'];
export const LEAD_STYLES = [
  'auto', 'dream_pluck', 'dream_lead', 'chime_arp', 'fm_bell',
  'rhodes_stab', 'ethereal_flute', 'choir_blips', 'sparse_dub', 'vocal_chops', 'ricochet_occult',
];

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, Number(x)));
const clamp01 = x => clamp(x, 0, 1);

export function snapBarsFor60s(bpm) {
  return Math.max(16, Math.round(Number(bpm) / 4));
}

export const PRESETS = {
  '01_celestial_chimes': {
    title: '01 - Celestial Chimes (Airy Ambient Drift, Rhodes Mist & Crystal Harp)',
    style: 'ambient', bpm: 160, bars: 40, seed: 101,
    form: 'ambient_drift', progression: 'liquid_uplift', chordBars: 4,
    breakKit: 'halftime', kickFlavor: 'sub808', snareTone: 'warm_wood',
    bassStyle: 'warm_pluck', padStyle: 'rhodes_pad', leadStyle: 'chime_arp',
    jungle: 0.0, dark: 0.05, chop: 0.0, reese: 0.1, grit: 0.0,
    air: 1.0, chimes: 1.0, aggro: 0.0, ukg: 0.0, swing: 0.0, organ: 0.0,
    hollow: 0.25, detuneCents: 0, perc: 0.25, melodyDensity: 0.85,
    eqTilt: 0.25, stereoWidth: 1.3, dlySubdiv: 4, revSize: 0.95, revDamp: 0.28, revWet: 3.9, duckDepth: 0.2,
  },
  '02_seraphim_liquid': {
    title: '02 - Seraphim Liquid (Bukem Jazzy 9ths, Think Shuffle & Ethereal Flute)',
    style: 'liquid', bpm: 176, bars: 44, seed: 7,
    form: 'roller', progression: 'bukem_jazz', chordBars: 2,
    breakKit: 'think', kickFlavor: 'punch', snareTone: 'tight_crack',
    bassStyle: 'warm_pluck', padStyle: 'rhodes_pad', leadStyle: 'ethereal_flute',
    jungle: 0.15, dark: 0.08, chop: 0.25, reese: 0.25, grit: 0.08,
    air: 0.9, chimes: 0.72, aggro: 0.0, ukg: 0.0, swing: 0.02, organ: 0.0,
    hollow: 0.22, detuneCents: 0, perc: 0.45, melodyDensity: 0.8,
    eqTilt: 0.15, stereoWidth: 1.2, dlySubdiv: 3, revSize: 0.93, revDamp: 0.35, revWet: 3.3, duckDepth: 0.55,
  },
  '03_vespers_halo_step': {
    title: '03 - Vespers Halo Step (Superdemon Hollow Band Clusters, Sung Blips & Two-Step)',
    style: 'liquid', bpm: 168, bars: 42, seed: 19,
    form: 'classic', progression: 'vespers_cluster', chordBars: 4,
    breakKit: 'twostep', kickFlavor: 'punch', snareTone: 'warm_wood',
    bassStyle: 'sub_reese', padStyle: 'hollow_vespers', leadStyle: 'choir_blips',
    jungle: 0.3, dark: 0.42, chop: 0.35, reese: 0.45, grit: 0.2,
    air: 0.62, chimes: 0.58, aggro: 0.0, ukg: 0.0, swing: 0.04, organ: 0.0,
    hollow: 0.92, detuneCents: 18, perc: 0.22, melodyDensity: 0.72,
    eqTilt: 0.0, stereoWidth: 1.15, dlySubdiv: 3, revSize: 0.92, revDamp: 0.42, revWet: 3.2, duckDepth: 0.55,
  },
  '04_velvet_2step_ukg': {
    title: '04 - Velvet 2-Step UKG (132 BPM Swung Garage, Rhodes Stabs & M1 Organ)',
    style: 'ukg', bpm: 132, bars: 33, seed: 23,
    form: 'roller', progression: 'ukg_soul', chordBars: 2,
    breakKit: 'ukg', kickFlavor: 'tight', snareTone: 'rim_layered',
    bassStyle: 'ukg_organ', padStyle: 'rhodes_pad', leadStyle: 'rhodes_stab',
    jungle: 0.0, dark: 0.15, chop: 0.2, reese: 0.18, grit: 0.15,
    air: 0.8, chimes: 0.65, aggro: 0.0, ukg: 1.0, swing: 0.22, organ: 0.8,
    hollow: 0.28, detuneCents: 0, perc: 0.55, melodyDensity: 0.78,
    eqTilt: 0.08, stereoWidth: 1.15, dlySubdiv: 3, revSize: 0.88, revDamp: 0.44, revWet: 2.7, duckDepth: 0.62,
  },
  '05_nocturne_garage_dub': {
    title: '05 - Nocturne Garage Dub (136 BPM Burial-esque 2-Step, Sparse Dub Chords & Sub)',
    style: 'ukg', bpm: 136, bars: 34, seed: 31,
    form: 'step_switch', progression: 'dark_phrygian', chordBars: 4,
    breakKit: 'ukg', kickFlavor: 'sub808', snareTone: 'rim_layered',
    bassStyle: 'ukg_organ', padStyle: 'hollow_vespers', leadStyle: 'sparse_dub',
    jungle: 0.2, dark: 0.8, chop: 0.3, reese: 0.5, grit: 0.35,
    air: 0.55, chimes: 0.38, aggro: 0.15, ukg: 1.0, swing: 0.25, organ: 0.9,
    hollow: 0.75, detuneCents: 12, perc: 0.35, melodyDensity: 0.52,
    eqTilt: -0.22, stereoWidth: 1.22, dlySubdiv: 3, revSize: 0.94, revDamp: 0.56, revWet: 3.6, duckDepth: 0.6,
  },
  '06_mist_amen_jungle': {
    title: '06 - Mist Amen Jungle (160 BPM Apache/Bongo Jungle, Warm Strings & Ethereal Flute)',
    style: 'jungle', bpm: 160, bars: 40, seed: 42,
    form: 'classic', progression: 'bukem_jazz', chordBars: 4,
    breakKit: 'apache', kickFlavor: 'sub808', snareTone: 'warm_wood',
    bassStyle: 'sub_reese', padStyle: 'warm_strings', leadStyle: 'ethereal_flute',
    jungle: 0.8, dark: 0.42, chop: 0.8, reese: 0.6, grit: 0.38,
    air: 0.72, chimes: 0.6, aggro: 0.2, ukg: 0.0, swing: 0.05, organ: 0.0,
    hollow: 0.48, detuneCents: 0, perc: 0.78, melodyDensity: 0.76,
    eqTilt: -0.05, stereoWidth: 1.18, dlySubdiv: 3, revSize: 0.93, revDamp: 0.45, revWet: 3.3, duckDepth: 0.58,
  },
  '07_catacomb_jungle': {
    title: '07 - Catacomb Jungle (168 BPM Phrygian Clusters, Chopped Amen, Dub & Reese)',
    style: 'jungle', bpm: 168, bars: 42, seed: 7,
    form: 'step_switch', progression: 'vespers_cluster', chordBars: 4,
    breakKit: 'amen', kickFlavor: 'punch', snareTone: 'warm_wood',
    bassStyle: 'sub_reese', padStyle: 'hollow_vespers', leadStyle: 'sparse_dub',
    jungle: 1.0, dark: 0.85, chop: 0.9, reese: 0.85, grit: 0.6,
    air: 0.45, chimes: 0.35, aggro: 0.45, ukg: 0.0, swing: 0.03, organ: 0.0,
    hollow: 0.72, detuneCents: 15, perc: 0.4, melodyDensity: 0.62,
    eqTilt: -0.18, stereoWidth: 1.1, dlySubdiv: 3, revSize: 0.92, revDamp: 0.52, revWet: 3.1, duckDepth: 0.65,
  },
  '08_shadow_roller': {
    title: '08 - Shadow Roller (176 BPM Techstep Stepper, FM Neuro Bass & Cold Bells)',
    style: 'jungle', bpm: 176, bars: 44, seed: 55,
    form: 'roller', progression: 'tech_pedal', chordBars: 2,
    breakKit: 'techstep', kickFlavor: 'tight', snareTone: 'fat_low',
    bassStyle: 'neuro_fm', padStyle: 'warm_strings', leadStyle: 'fm_bell',
    jungle: 0.78, dark: 0.9, chop: 0.58, reese: 0.95, grit: 0.55,
    air: 0.4, chimes: 0.25, aggro: 0.65, ukg: 0.0, swing: 0.0, organ: 0.2,
    hollow: 0.65, detuneCents: 0, perc: 0.3, melodyDensity: 0.58,
    eqTilt: -0.15, stereoWidth: 1.05, dlySubdiv: 2, revSize: 0.89, revDamp: 0.55, revWet: 2.6, duckDepth: 0.76,
  },
  '09_crucible_breakcore_jungle': {
    title: '09 - Crucible Tearout Jungle (176 BPM Double-Drop Amen Fury, FM Neuro & Dark Blips)',
    style: 'jungle', bpm: 176, bars: 44, seed: 64,
    form: 'double_drop', progression: 'tritone_aggro', chordBars: 4,
    breakKit: 'amen', kickFlavor: 'sub808', snareTone: 'tight_crack',
    bassStyle: 'neuro_fm', padStyle: 'hollow_vespers', leadStyle: 'choir_blips',
    jungle: 1.0, dark: 0.95, chop: 1.0, reese: 0.95, grit: 0.85,
    air: 0.35, chimes: 0.25, aggro: 0.85, ukg: 0.0, swing: 0.0, organ: 0.0,
    hollow: 0.62, detuneCents: 20, perc: 0.28, melodyDensity: 0.65,
    eqTilt: -0.05, stereoWidth: 1.08, dlySubdiv: 2, revSize: 0.9, revDamp: 0.54, revWet: 2.8, duckDepth: 0.82,
  },
  '10_overdrive_warden_jungle': {
    title: '10 - Overdrive Warden Jungle (180 BPM Double-Drop Warpath, Neuro FM & Eerie Shimmer)',
    style: 'jungle', bpm: 180, bars: 45, seed: 88,
    form: 'double_drop', progression: 'tritone_aggro', chordBars: 2,
    breakKit: 'amen', kickFlavor: 'punch', snareTone: 'tight_crack',
    bassStyle: 'neuro_fm', padStyle: 'hollow_vespers', leadStyle: 'fm_bell',
    jungle: 1.0, dark: 1.0, chop: 1.0, reese: 1.0, grit: 1.0,
    air: 0.5, chimes: 0.4, aggro: 1.0, ukg: 0.0, swing: 0.0, organ: 0.0,
    hollow: 0.8, detuneCents: 28, perc: 0.45, melodyDensity: 0.78,
    eqTilt: 0.05, stereoWidth: 1.15, dlySubdiv: 2, revSize: 0.91, revDamp: 0.48, revWet: 3.0, duckDepth: 0.85,
  },
  '11_stasis_kinetic_ukg': {
    title: '11 - Stasis Kinetic UKG (138 BPM Future-Club 2-Step, Gliding 808 Sub & Chopped Vocal Formants)',
    style: 'ukg', bpm: 138, bars: 36, seed: 138,
    form: 'step_switch', progression: 'villager_soul', chordBars: 1,
    breakKit: 'future_ukg', kickFlavor: 'club_punch', snareTone: 'club_snap',
    bassStyle: 'gliding_sub', padStyle: 'velvet_poly', leadStyle: 'vocal_chops',
    jungle: 0.12, dark: 0.28, chop: 0.90, reese: 0.14, grit: 0.30,
    air: 0.78, chimes: 0.28, aggro: 0.32, ukg: 1.0, swing: 0.01, organ: 0.0,
    hollow: 0.24, detuneCents: 0, perc: 0.36, melodyDensity: 0.74,
    eqTilt: 0.08, stereoWidth: 0.88, dlySubdiv: 3, revSize: 0.91, revDamp: 0.44, revWet: 1.85, duckDepth: 0.90,
  },
  '12_promo_kinetic_5_0': {
    title: '12 - Superdemon 5.0 Kinetic Promo Score (144 BPM / 36.57s Villager Stasis-Drop & Vocal-Chop Cut)',
    style: 'ukg', bpm: 144, bars: 22, seed: 144,
    oneshot: true, durationSec: 36.57,
    form: 'promo_kinetic', progression: 'villager_soul', chordBars: 1,
    breakKit: 'future_ukg', kickFlavor: 'club_punch', snareTone: 'club_snap',
    bassStyle: 'gliding_sub', padStyle: 'velvet_poly', leadStyle: 'vocal_chops',
    jungle: 0.15, dark: 0.26, chop: 0.94, reese: 0.12, grit: 0.32,
    air: 0.82, chimes: 0.30, aggro: 0.36, ukg: 1.0, swing: 0.01, organ: 0.0,
    hollow: 0.24, detuneCents: 0, perc: 0.40, melodyDensity: 0.80,
    eqTilt: 0.10, stereoWidth: 0.86, dlySubdiv: 3, revSize: 0.92, revDamp: 0.42, revWet: 1.95, duckDepth: 0.92,
  },
  '13_promo_hybrid_villager_djrum': {
    title: '13 - Superdemon 5.0 Hybrid Kinetic Score (144 BPM / 36.57s Villager Stasis x DjRUM Polyrhythm & Phrygian Wall)',
    style: 'jungle', bpm: 144, bars: 22, seed: 2026,
    oneshot: true, durationSec: 36.57,
    form: 'promo_hybrid', progression: 'djrum_phrygian', chordBars: 1,
    breakKit: 'djrum_poly', kickFlavor: 'club_punch', snareTone: 'club_snap',
    bassStyle: 'gliding_sub', padStyle: 'phrygian_wall', leadStyle: 'vocal_chops',
    jungle: 0.65, dark: 0.68, chop: 0.96, reese: 0.24, grit: 0.44,
    air: 0.72, chimes: 0.22, aggro: 0.62, ukg: 0.65, swing: 0.0, organ: 0.0,
    hollow: 0.62, detuneCents: 0, perc: 0.95, melodyDensity: 0.65,
    eqTilt: 0.02, stereoWidth: 0.92, dlySubdiv: 3, revSize: 0.92, revDamp: 0.44, revWet: 2.05, duckDepth: 0.88,
  },
  '14_promo_djrum_occult': {
    title: '14 - Superdemon 5.0 Pure DjRUM Occult-Percussion Score (144 BPM / 36.57s 4:3 Toms, Ricochet Breaks & Phrygian Brass)',
    style: 'jungle', bpm: 144, bars: 22, seed: 303,
    oneshot: true, durationSec: 36.57,
    form: 'promo_djrum', progression: 'djrum_phrygian', chordBars: 1,
    breakKit: 'djrum_poly', kickFlavor: 'club_punch', snareTone: 'tight_crack',
    bassStyle: 'rubber_sub', padStyle: 'phrygian_wall', leadStyle: 'ricochet_occult',
    jungle: 0.92, dark: 0.84, chop: 1.0, reese: 0.30, grit: 0.56,
    air: 0.66, chimes: 0.14, aggro: 0.76, ukg: 0.25, swing: 0.0, organ: 0.0,
    hollow: 0.78, detuneCents: 0, perc: 1.0, melodyDensity: 0.50,
    eqTilt: -0.04, stereoWidth: 0.96, dlySubdiv: 2, revSize: 0.93, revDamp: 0.46, revWet: 1.85, duckDepth: 0.82,
  },
  '15_promo_lategame_djrum': {
    title: '15 - Superdemon 5.0 Late-Game DjRUM Promo Score (144 BPM / 36.57s Villager Intro, Consistent 4:3 Roll, Vespers Choir, Neuro/Reese & Dark Bells)',
    style: 'jungle', bpm: 144, bars: 22, seed: 505,
    oneshot: true, durationSec: 36.57,
    form: 'promo_lategame_djrum', progression: 'vespers_cluster', chordBars: 2,
    breakKit: 'djrum_lategame', kickFlavor: 'club_punch', snareTone: 'club_snap',
    bassStyle: 'neuro_fm', padStyle: 'hollow_vespers', leadStyle: 'fm_bell',
    jungle: 0.88, dark: 0.86, chop: 0.86, reese: 0.88, grit: 0.62,
    air: 0.58, chimes: 0.32, aggro: 0.74, ukg: 0.20, swing: 0.0, organ: 0.0,
    hollow: 0.88, detuneCents: 14, perc: 0.85, melodyDensity: 0.62,
    eqTilt: -0.02, stereoWidth: 0.94, dlySubdiv: 2, revSize: 0.92, revDamp: 0.48, revWet: 2.15, duckDepth: 0.84,
  },
};

export function loadProfileFile(filePath) {
  const abs = path.resolve(filePath);
  const parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
  // Support either flat profile objects or { synthParams: {...}, referenceMeta: {...} }
  if (parsed.synthParams && typeof parsed.synthParams === 'object') {
    return { ...parsed.synthParams, referenceMeta: parsed.referenceMeta ?? parsed.meta };
  }
  return parsed;
}

function autoBreakKit({ style, ukg, jungle, chop, aggro, perc, swing }) {
  if (style === 'ambient') return 'halftime';
  if (ukg >= 0.5 || style === 'ukg') return 'ukg';
  if (perc >= 0.6 && jungle >= 0.45 && aggro < 0.7) return 'apache';
  if (chop >= 0.65 || aggro >= 0.75) return 'amen';
  if (jungle >= 0.6 && aggro >= 0.5) return 'techstep';
  if (swing >= 0.04 || (jungle >= 0.3 && chop >= 0.25)) return 'think';
  return 'twostep';
}

function autoBassStyle({ style, ukg, organ, aggro, reese, dark }) {
  if (ukg >= 0.5 || organ >= 0.5 || style === 'ukg') return 'ukg_organ';
  if (aggro >= 0.6 || (reese >= 0.85 && dark >= 0.75)) return 'neuro_fm';
  if (dark <= 0.35 && reese <= 0.4) return 'warm_pluck';
  return 'sub_reese';
}

function autoPadStyle({ hollow, dark, air, ukg }) {
  if (hollow >= 0.65) return 'hollow_vespers';
  if (dark <= 0.35 && (ukg >= 0.4 || air >= 0.75)) return 'rhodes_pad';
  if (dark >= 0.5) return 'warm_strings';
  return 'lush_saw';
}

function autoLeadStyle({ chimes, dark, ukg, hollow, aggro, air }) {
  if (chimes >= 0.8 && dark <= 0.25) return 'chime_arp';
  if (ukg >= 0.6 && dark <= 0.4) return 'rhodes_stab';
  if (hollow >= 0.7 && aggro <= 0.4) return 'choir_blips';
  if (dark >= 0.68 && chimes < 0.35 && aggro < 0.75) return 'sparse_dub';
  if (air >= 0.68 && aggro < 0.45 && dark < 0.45) return 'ethereal_flute';
  if (chimes >= 0.4 || air >= 0.5) return 'dream_pluck';
  return 'dream_lead';
}

function autoProgression({ aggro, dark, hollow, ukg, jungle }) {
  if (aggro >= 0.75) return 'tritone_aggro';
  if (hollow >= 0.72 && dark >= 0.35) return 'vespers_cluster';
  if (ukg >= 0.5 && dark < 0.5) return 'ukg_soul';
  if (dark >= 0.82 && jungle >= 0.7 && aggro >= 0.5) return 'tech_pedal';
  if (dark >= 0.55) return 'dark_phrygian';
  if (dark <= 0.3 && jungle <= 0.6) return 'bukem_floating';
  if (jungle >= 0.6 && dark <= 0.5) return 's950_chromatic';
  return 'dream_breakcore';
}

export function resolveConfig(raw = {}) {
  const style = ['liquid', 'jungle', 'ukg', 'ambient'].includes(raw.style) ? raw.style : 'liquid';
  const isJungle = style === 'jungle';
  const isUkg = style === 'ukg';

  const jungle = clamp01(raw.jungle ?? (isJungle ? 1.0 : 0.0));
  const dark   = clamp01(raw.dark   ?? (isJungle ? 0.85 : 0.0));
  const chop   = clamp01(raw.chop   ?? jungle);
  const reese  = clamp01(raw.reese  ?? (isJungle ? 0.85 : 0.35));
  const grit   = clamp01(raw.grit   ?? (isJungle ? 0.6 : 0.0));
  const air    = clamp01(raw.air    ?? (1 - 0.5 * dark));
  const chimes = clamp01(raw.chimes ?? (style === 'ambient' ? 1.0 : 0.4));
  const aggro  = clamp01(raw.aggro  ?? 0.0);
  const ukg    = clamp01(raw.ukg    ?? (isUkg ? 1.0 : 0.0));
  const swing  = clamp(raw.swing    ?? (ukg > 0.5 ? 0.22 : 0.0), 0, 0.4);
  const organ  = clamp01(raw.organ  ?? ukg * 0.8);
  const hollow = clamp01(raw.hollow ?? 0.4);
  const perc   = clamp01(raw.perc   ?? (isJungle ? 0.45 : isUkg ? 0.5 : 0.25));

  const bpm = clamp(raw.bpm ?? (ukg > 0.5 ? 132 : isJungle ? 168 : style === 'ambient' ? 160 : 176), 70, 210);
  const bars = Math.max(8, Math.round(raw.bars ?? snapBarsFor60s(bpm)));
  const seed = Math.round(raw.seed ?? 7);

  const form = FORMS.includes(raw.form)
    ? raw.form
    : (style === 'ambient' ? 'ambient_drift' : aggro >= 0.75 ? 'double_drop' : ukg >= 0.6 ? 'roller' : 'classic');

  const progression = PROGRESSIONS.includes(raw.progression)
    ? raw.progression
    : autoProgression({ aggro, dark, hollow, ukg, jungle });

  const chordBarsRaw = Number(raw.chordBars);
  const chordBars = chordBarsRaw === 1 ? 1 : chordBarsRaw === 2 ? 2 : 4;
  const keyOffset = Math.round(clamp(raw.keyOffset ?? 0, -12, 12));
  const oneshot = Boolean(raw.oneshot);
  const durationSec = raw.durationSec !== undefined && raw.durationSec !== null ? clamp(raw.durationSec, 4, 300) : null;

  const breakKitRaw = BREAK_KITS.includes(raw.breakKit) ? raw.breakKit : 'auto';
  const breakKit = breakKitRaw === 'auto' ? autoBreakKit({ style, ukg, jungle, chop, aggro, perc, swing }) : breakKitRaw;

  const kickFlavor = KICK_FLAVORS.includes(raw.kickFlavor)
    ? raw.kickFlavor
    : (dark >= 0.65 && aggro < 0.75 ? 'sub808' : ukg >= 0.5 ? 'tight' : 'punch');

  const snareTone = SNARE_TONES.includes(raw.snareTone)
    ? raw.snareTone
    : (ukg >= 0.5 ? 'rim_layered' : breakKit === 'techstep' ? 'fat_low' : aggro >= 0.6 ? 'tight_crack' : 'warm_wood');

  const bassStyleRaw = BASS_STYLES.includes(raw.bassStyle) ? raw.bassStyle : 'auto';
  const bassStyle = bassStyleRaw === 'auto' ? autoBassStyle({ style, ukg, organ, aggro, reese, dark }) : bassStyleRaw;

  const padStyleRaw = PAD_STYLES.includes(raw.padStyle) ? raw.padStyle : 'auto';
  const padStyle = padStyleRaw === 'auto' ? autoPadStyle({ hollow, dark, air, ukg }) : padStyleRaw;

  const leadStyleRaw = LEAD_STYLES.includes(raw.leadStyle) ? raw.leadStyle : 'auto';
  const leadStyle = leadStyleRaw === 'auto' ? autoLeadStyle({ chimes, dark, ukg, hollow, aggro, air }) : leadStyleRaw;

  const energyCurve = Array.isArray(raw.energyCurve) && raw.energyCurve.length >= 2
    ? raw.energyCurve.map(clamp01)
    : null;

  const dlyRaw = Math.round(raw.dlySubdiv ?? (aggro >= 0.6 ? 2 : 3));
  const dlySubdiv = [2, 3, 4, 6].includes(dlyRaw) ? dlyRaw : 3;

  return {
    title: raw.title ?? `${style} / ${breakKit} / ${progression}`,
    style, bpm, bars, seed, oneshot, durationSec,
    form, progression, chordBars, keyOffset,
    breakKit, kickFlavor, snareTone, bassStyle, padStyle, leadStyle,
    jungle, dark, chop, reese, grit, air, chimes, aggro, ukg, swing, organ, hollow, perc,
    detuneCents: clamp(raw.detuneCents ?? 0, -50, 50),
    melodyDensity: clamp01(raw.melodyDensity ?? (0.72 - 0.15 * dark + 0.18 * chimes)),
    eqTilt: clamp(raw.eqTilt ?? 0, -1, 1),
    stereoWidth: clamp(raw.stereoWidth ?? 1.15, 0.2, 1.8),
    dlySubdiv,
    revSize: clamp(raw.revSize ?? (0.91 + 0.03 * air), 0.5, 0.98),
    revDamp: clamp(raw.revDamp ?? (0.45 + 0.12 * dark - 0.12 * air), 0.1, 0.9),
    revWet: clamp(raw.revWet ?? (3.0 + 0.5 * air), 0.5, 5.0),
    duckDepth: clamp01(raw.duckDepth ?? (0.5 + 0.25 * aggro)),
    energyCurve,
    referenceMeta: raw.referenceMeta ?? null,
    out: raw.out,
  };
}
