// Refurbished Organic Percussion, Foley Micro-Groove & Crystal-Clear Mastering DSP (`organic_perc_dsp.mjs`)
// Eliminates "square / run-of-the-mill" drum-machine patterns & sub-bloated muddiness:
//   - Modal Acoustic Drumheads (Bessel-ratio shells, multi-burst crisp snare wires, damped organic kick)
//   - Human Multi-Tap Stereo Handclap / Rim-Snap (4 micro-flammed offset impulses, never rigid single-hit!)
//   - Organic Foley Suite: Birch Woodblock/Clave, Wrist-Motion Seed Shaker, Glass/Metal Tinks,
//     Burial/Four Tet Micro-Clicks, Pitch-Bending Tuned Tabla/Bongo, and Reversed Air-Suck Pulls!
//   - Authentic Pitched Breakbeat Chop Slicer (Akai-style room-gated jungle chops & 32nd ratchets)
//   - Crystal-Clear Lookahead Mastering Limiter + Spectral Balance EQ (zero master tanh sub-smear!)

import {
  SR,
  TAU,
  mtof,
  clamp,
  lerp,
  panGains,
  SVF,
  Biquad,
  mixAdd,
  mixAddStereo,
} from './lush_dsp.mjs';

// ---------------------------------------------------------------- 1. DAMPED ORGANIC CLUB / ACOUSTIC KICK
// Tight, punchy, controlled sub decay (NO bloated 50Hz mud tail, NO cheesy 2.3kHz sine beep!)
export function synthOrganicKick(vel = 1.0, {
  pitchSemis = 0, tight = false, ghost = false, woody = 0.45, rng,
} = {}) {
  const dur = ghost ? 0.11 : (tight ? 0.155 : 0.185);
  const N = Math.round(dur * SR);
  const out = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12) * (ghost ? 1.12 : 1.0);
  const beaterBP = new SVF(clamp(1080 * pMul, 680, 2200), 1.6);
  const skinBP = new SVF(clamp(320 * pMul, 200, 620), 2.2);
  const hp = new SVF(34, 0.707);
  let ph = 0;
  const bodyTau = ghost ? 0.032 : (tight ? 0.048 : 0.058);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const f = (45 + 135 * Math.exp(-t / 0.0075) + 28 * Math.exp(-t / 0.026)) * pMul;
    ph += (TAU * f) / SR;
    const atk = 1 - Math.exp(-t / 0.00055);
    const body = Math.sin(ph) * Math.exp(-t / bodyTau) * atk;
    const n = rng() * 2 - 1;
    // Organic felt/wood beater transient instead of sterile sine click!
    const beater = t < 0.014 ? beaterBP.tick(n) * Math.exp(-t / 0.0022) * (0.52 + 0.48 * woody) : 0;
    const skin = t < 0.028 ? skinBP.tick(n * 0.5 + body * 0.5) * Math.exp(-t / 0.0085) * 0.34 : 0;
    const endFade = t > dur - 0.015 ? clamp((dur - t) / 0.015, 0, 1) : 1.0;
    hp.tick(Math.tanh((body * 1.12 + beater * 0.72 + skin) * 1.38));
    out[i] = hp.hp * endFade * vel * (ghost ? 0.64 : 0.96);
  }
  return out;
}

// ---------------------------------------------------------------- 2. MODAL ACOUSTIC SNARE / BRUSH / JUNGLE CHOP
// Real circular-membrane Bessel modes [1.0, 1.59, 2.14, 2.65] + crisp airy wire chatter + optional room-gate chop!
export function synthModalSnare(vel = 0.92, {
  style = 'crisp', // 'crisp' | 'ghost' | 'rimshot' | 'jungle_chop' | 'brush'
  pitchSemis = 0, pan = 0, rng,
} = {}) {
  const isGhost = style === 'ghost';
  const isRim = style === 'rimshot';
  const isJungle = style === 'jungle_chop';
  const isBrush = style === 'brush';

  const pMul = Math.pow(2, (pitchSemis + (isJungle ? 3.2 : (isRim ? 1.8 : 0))) / 12);
  const dur = isGhost ? 0.068 : (isBrush ? 0.13 : (isJungle ? 0.145 : (isRim ? 0.095 : 0.125)));
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);

  const f0 = (isRim ? 255 : 208) * pMul;
  // Circular membrane inharmonic modal ratios!
  const modes = [
    { r: 1.00, amp: 0.78, tau: isGhost ? 0.016 : 0.028 },
    { r: 1.59, amp: 0.42, tau: isGhost ? 0.012 : 0.021 },
    { r: 2.14, amp: 0.24, tau: 0.015 },
    { r: 2.65, amp: 0.16, tau: 0.011 },
  ];
  const ph = modes.map(() => rng() * TAU);

  const wireHP = new SVF(clamp(2600 * pMul, 1800, 6200), 0.72);
  const wireAir = new SVF(clamp(7400 * pMul, 4600, 12800), 1.35);
  const crackBP = new SVF(clamp((isRim ? 3100 : 2400) * pMul, 1500, 6800), 2.1);
  const outHP = new SVF(210, 0.707);

  // Subtle uneven wire-chatter LFO & room tail for jungle chops
  const chatterHz = 95 + rng() * 65;

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / (isBrush ? 0.008 : 0.00045));
    const pitchDrop = 1 + (isRim ? 0.42 : 0.28) * Math.exp(-t / 0.0042);

    let shell = 0;
    for (let m = 0; m < modes.length; m++) {
      const freq = Math.min(SR * 0.43, f0 * modes[m].r * pitchDrop);
      ph[m] += (TAU * freq) / SR;
      shell += Math.sin(ph[m]) * modes[m].amp * Math.exp(-t / modes[m].tau);
    }

    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    const nM = (nL + nR) * 0.5;
    wireHP.tick(nM);
    wireAir.tick(nM);
    crackBP.tick(nM);

    const chatter = 0.78 + 0.22 * Math.sin(TAU * chatterHz * t);
    const wireTau = isGhost ? 0.020 : (isBrush ? 0.062 : (isJungle ? 0.056 : 0.044));
    const wireEnv = (isBrush ? Math.sin(Math.min(1, t / 0.022) * Math.PI * 0.5) : 1.0) * Math.exp(-t / wireTau);
    const wires = (wireHP.hp * 0.62 + wireAir.bp * 0.88) * wireEnv * chatter;
    const crack = crackBP.bp * Math.exp(-t / (isRim ? 0.011 : 0.0065)) * (isRim ? 1.15 : (isGhost ? 0.35 : 0.78));

    // Authentic Akai S950 sample-gate cutoff for jungle chops!
    const gate = isJungle && t > dur - 0.010 ? clamp((dur - t) / 0.010, 0, 1)
      : (t > dur - 0.014 ? clamp((dur - t) / 0.014, 0, 1) : 1.0);

    const core = shell * (isBrush ? 0.26 : (isGhost ? 0.46 : 0.68)) + wires * (isRim ? 0.56 : 0.94) + crack;
    outHP.tick(Math.tanh(core * (isJungle ? 1.62 : 1.38)));
    const mono = outHP.hp * atk * gate * vel * (isGhost ? 0.62 : 0.90);
    const stereoFizz = (nL - nR) * wireEnv * 0.14 * vel * gate;

    outL[i] = mono * pL + stereoFizz;
    outR[i] = mono * pR - stereoFizz;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 3. HUMAN MULTI-TAP STEREO HANDCLAP / RIM-SNAP
// 4 slightly offset micro-transients (7..18ms apart) across stereo -> instantly organic & alive!
export function synthMultiTapClap(vel = 0.88, {
  pitchSemis = 0, pan = 0, snapMix = 0.45, tight = false, rng,
} = {}) {
  const dur = tight ? 0.095 : 0.145;
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const pMul = Math.pow(2, pitchSemis / 12);
  const [pL, pR] = panGains(pan);

  // 4 micro-flammed human palms/fingers (unquantized organic flam!)
  const taps = [
    { tMs: 0.0,                 amp: 0.58, pan: -0.45 },
    { tMs: 6.5 + rng() * 3.0,   amp: 0.72, pan: 0.38 },
    { tMs: 13.5 + rng() * 3.5,  amp: 0.68, pan: -0.22 },
    { tMs: 20.0 + rng() * 4.5,  amp: 1.00, pan: 0.12 },
  ];

  const bp1L = new SVF(clamp(1320 * pMul, 850, 2600), 1.8);
  const bp1R = new SVF(clamp(1390 * pMul, 850, 2600), 1.8);
  const bp2L = new SVF(clamp(3250 * pMul, 1900, 6200), 1.6);
  const bp2R = new SVF(clamp(3420 * pMul, 1900, 6200), 1.6);
  const airHP = new SVF(4600, 0.75);
  const outHP = new SVF(360, 0.707);

  // Optional crisp rim-snap wood transient on the main peak tap!
  const snapStart = Math.round((taps[3].tMs / 1000) * SR);
  let snapPh = 0;

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let excL = 0, excR = 0;
    for (let k = 0; k < taps.length; k++) {
      const dt = t - taps[k].tMs / 1000;
      if (dt < 0) continue;
      const tau = k === 3 ? (tight ? 0.022 : 0.036) : 0.0052;
      const e = taps[k].amp * Math.exp(-dt / tau) * Math.min(1, dt / 0.0004);
      const [tL, tR] = panGains(taps[k].pan);
      excL += (rng() * 2 - 1) * e * tL;
      excR += (rng() * 2 - 1) * e * tR;
    }
    let snap = 0;
    if (i >= snapStart && i < snapStart + Math.round(0.018 * SR)) {
      const dt = (i - snapStart) / SR;
      snapPh += (TAU * (1620 + 620 * Math.exp(-dt / 0.002)) * pMul) / SR;
      snap = Math.sin(snapPh) * Math.exp(-dt / 0.0042) * snapMix * 0.70;
    }
    bp1L.tick(excL); bp1R.tick(excR);
    bp2L.tick(excL); bp2R.tick(excR);
    airHP.tick((excL + excR) * 0.5);
    const gate = t > dur - 0.018 ? clamp((dur - t) / 0.018, 0, 1) : 1.0;

    const sL = Math.tanh((bp1L.bp * 0.84 + bp2L.bp * 0.78 + airHP.hp * 0.32 + snap) * 1.32);
    const sR = Math.tanh((bp1R.bp * 0.84 + bp2R.bp * 0.78 + airHP.hp * 0.32 + snap) * 1.32);
    outL[i] = outHP.tick(sL) * gate * vel * pL * 0.88;
    outR[i] = sR * gate * vel * pR * 0.88;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 4. MODAL WOODBLOCK / BAMBOO CLAVE / RIM-KNOCK
export function synthFoleyWood(vel = 0.78, {
  midi = 74, pan = 0, hollow = 0.55, rng,
} = {}) {
  const f0 = clamp(mtof(midi), 380, 2600);
  const dur = 0.068;
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  // Real wooden bar/block modal ratios
  const modes = [
    { f: f0,           amp: 1.00, tau: 0.018 + 0.012 * hollow },
    { f: f0 * 2.71,    amp: 0.44, tau: 0.0095 },
    { f: f0 * 4.92,    amp: 0.18, tau: 0.0045 },
  ];
  const ph = [0, 0, 0];
  const malBP = new SVF(clamp(f0 * 3.8, 1800, 7200), 2.4);
  const hp = new SVF(320, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0005);
    let y = 0;
    for (let m = 0; m < 3; m++) {
      if (modes[m].f > SR * 0.43) continue;
      ph[m] += (TAU * modes[m].f) / SR;
      y += Math.sin(ph[m]) * modes[m].amp * Math.exp(-t / modes[m].tau);
    }
    const knock = t < 0.006 ? malBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0014) * 0.48 : 0;
    hp.tick(Math.tanh((y * 0.62 + knock) * 1.32));
    const sig = hp.hp * atk * vel * 0.76;
    outL[i] = sig * pL; outR[i] = sig * pR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 5. ORGANIC WRIST-MOTION SEED / SAND SHAKER
// Smooth forward-and-back wrist swell (replaces robotic 16th-note drum-machine hi-hats!)
export function synthOrganicShaker(vel = 0.62, {
  accent = false, pan = 0, bright = 1.0, rng,
} = {}) {
  const dur = accent ? 0.088 : 0.056;
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const bp1 = new SVF(clamp(6800 * bright, 4200, 12500), 1.4);
  const bp2 = new SVF(clamp(10800 * bright, 6500, 15500), 1.8);
  const hp = new SVF(4200, 0.75);
  const peakT = accent ? 0.022 : 0.015; // Natural grain-slide crescendo!

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const env = t < peakT
      ? Math.pow(t / peakT, 1.6)
      : Math.exp(-(t - peakT) / (accent ? 0.024 : 0.014));
    // Micro-grain bead density flutter
    const bead = 0.72 + 0.28 * Math.sin(TAU * (accent ? 190 : 240) * t + rng() * 0.4);
    const n = rng() * 2 - 1;
    hp.tick(n); bp1.tick(hp.hp); bp2.tick(hp.hp);
    const gate = t > dur - 0.008 ? clamp((dur - t) / 0.008, 0, 1) : 1.0;
    const sig = (bp1.bp * 0.68 + bp2.bp * 0.82) * env * bead * gate * vel * 0.72;
    outL[i] = sig * pL; outR[i] = sig * pR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 6. FOUND-SOUND GLASS / METAL FOLEY TINK
// Crystalline struck glass / tiny metal chime / coin flick in 2.4..12 kHz air!
export function synthFoundMetalTink(vel = 0.56, {
  baseHz = 3400, pan = 0, decaySec = 0.095, rng,
} = {}) {
  const N = Math.round(decaySec * 2.6 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const ratios = [1.0, 1.41, 2.09, 2.83, 3.61];
  const ph = ratios.map(() => rng() * TAU);
  const hp = new SVF(1800, 0.75);
  const tickBP = new SVF(clamp(baseHz * 2.1, 3500, 12000), 2.5);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.0005);
    let y = 0;
    for (let k = 0; k < ratios.length; k++) {
      const f = baseHz * ratios[k];
      if (f > SR * 0.44) continue;
      ph[k] += (TAU * f) / SR;
      y += Math.sin(ph[k]) * Math.pow(0.68, k) * Math.exp(-t / (decaySec * Math.pow(0.76, k)));
    }
    const strike = t < 0.004 ? tickBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0010) * 0.45 : 0;
    hp.tick(y * 0.42 + strike);
    const sig = hp.hp * atk * vel * 0.62;
    outL[i] = sig * pL; outR[i] = sig * pR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 7. BURIAL / FOUR TET FOLEY MICRO-CLICK
// Crisp organic tactile tick / lighter-flick / shell-click (propels air without flat hi-hats!)
export function synthFoleyTick(vel = 0.54, { pan = 0, fc = 6400, rng } = {}) {
  const N = Math.round(0.022 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const bp = new SVF(clamp(fc, 2200, 13000), 2.4);
  const hp = new SVF(2200, 0.75);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const n = rng() * 2 - 1;
    bp.tick(n); hp.tick(bp.bp);
    const sig = Math.tanh(hp.hp * 2.0) * Math.exp(-t / 0.0032) * Math.min(1, t / 0.00025) * vel * 0.64;
    outL[i] = sig * pL; outR[i] = sig * pR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 8. REVERSED BREATH / CYMBAL AIR-SUCK PULL!
// Sucks directly into a displaced snare/clap/rim (THE Burial / Djrum organic breath trick!)
export function synthReverseAirSuck(vel = 0.58, {
  durSec = 0.135, pan = 0, fc = 6200, rng,
} = {}) {
  const N = Math.round(durSec * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const bp = new SVF(clamp(fc, 2800, 11500), 1.4);
  const hp = new SVF(2600, 0.75);
  for (let i = 0; i < N; i++) {
    const u = i / N;
    // Exponential inhale swelling cleanly right up to the hit, then crisp 3ms cut!
    const env = Math.pow(u, 2.8) * (u > 0.96 ? clamp((1 - u) / 0.04, 0, 1) : 1.0);
    const nL = rng() * 2 - 1, nR = rng() * 2 - 1;
    bp.tick((nL + nR) * 0.5);
    hp.tick(bp.bp);
    const mono = hp.hp * env * vel * 0.62;
    const airSide = (nL - nR) * 0.08 * env * vel;
    outL[i] = mono * pL + airSide;
    outR[i] = mono * pR - airSide;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 9. TUNED PITCH-SCOOP TABLA / BONGO / SKIN DRUM
export function synthOrganicTabla(midi, vel = 0.80, {
  slap = false, bendUp = false, pan = 0, rng,
} = {}) {
  const f0 = mtof(midi);
  const dur = slap ? 0.082 : 0.155;
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  let p1 = 0, p2 = 0, p3 = 0;
  const slapBP = new SVF(clamp(f0 * 6.2, 1600, 5800), 2.1);
  const hp = new SVF(165, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    // Tabla palm-heel pitch bend (either classic downward drop or expressive upward scoop!)
    const f = bendUp
      ? f0 * (0.86 + 0.20 * (1 - Math.exp(-t / 0.036)))
      : f0 * (1 + (slap ? 0.36 : 0.24) * Math.exp(-t / 0.011));
    p1 += (TAU * f) / SR;
    p2 += (TAU * Math.min(SR * 0.43, f * 1.59)) / SR;
    p3 += (TAU * Math.min(SR * 0.43, f * 2.14)) / SR;
    const skin = (Math.sin(p1) * 0.78 + Math.sin(p2) * 0.32 * Math.exp(-t / 0.028) + Math.sin(p3) * 0.14 * Math.exp(-t / 0.014))
      * Math.exp(-t / (slap ? 0.028 : 0.062));
    const fingers = t < 0.010 ? slapBP.tick(rng() * 2 - 1) * Math.exp(-t / 0.0022) * (slap ? 0.62 : 0.28) : 0;
    hp.tick(Math.tanh((skin + fingers) * 1.36));
    const sig = hp.hp * Math.min(1, t / 0.0006) * vel * 0.80;
    outL[i] = sig * pL; outR[i] = sig * pR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 10. CRISP SILKY JAZZ RIDE CYMBAL (AIRY, NON-HARSH!)
export function synthSilkyRide(vel = 0.56, { bell = false, pan = -0.28, rng } = {}) {
  const dur = bell ? 0.22 : 0.145;
  const N = Math.round(dur * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const hp = new SVF(5400, 0.75), ping = new SVF(bell ? 6600 : 8800, 2.6);
  const freqs = [4410, 6190, 8110, 10680, 12950], ph = freqs.map(() => rng() * TAU);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < freqs.length; k++) {
      ph[k] += (TAU * freqs[k]) / SR;
      m += Math.sin(ph[k]) * (bell ? 0.14 : 0.075);
    }
    hp.tick((rng() * 2 - 1) * 0.72 + m * Math.exp(-t / 0.028));
    ping.tick(hp.hp);
    const gate = t > dur - 0.018 ? clamp((dur - t) / 0.018, 0, 1) : 1.0;
    const sig = (ping.bp * 0.86 + hp.hp * 0.44)
      * (Math.exp(-t / 0.010) * 0.82 + Math.exp(-t / (bell ? 0.078 : 0.044)) * 0.56)
      * Math.min(1, t / 0.0005) * gate * vel * 0.56;
    outL[i] = sig * pL; outR[i] = sig * pR;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 11. CRYSTAL-CLEAR MASTERING EQ & LOOKAHEAD PEAK LIMITER
// ZERO master tanh harmonic smear! Keeps sub punchy, 200-450Hz spotless, and 1.5-14kHz sparkling like modern masters!
export function applyCrystalMasterEQ(L, R, {
  hpHz = 28,
  mudCutDb = -3.0,
  presenceBoostDb = 2.4,
  airBoostDb = 3.2,
} = {}) {
  const hpL = new Biquad('highpass', hpHz, 0.707), hpR = new Biquad('highpass', hpHz, 0.707);
  const mudL = new Biquad('peaking', 290, 0.95, mudCutDb), mudR = new Biquad('peaking', 290, 0.95, mudCutDb);
  const presL = new Biquad('peaking', 2900, 0.78, presenceBoostDb), presR = new Biquad('peaking', 2900, 0.78, presenceBoostDb);
  const airL = new Biquad('highshelf', 6800, 0.72, airBoostDb), airR = new Biquad('highshelf', 6800, 0.72, airBoostDb);

  for (let i = 0; i < L.length; i++) {
    L[i] = airL.tick(presL.tick(mudL.tick(hpL.tick(L[i]))));
    R[i] = airR.tick(presR.tick(mudR.tick(hpR.tick(R[i]))));
  }
}

// True Transparent Lookahead Brickwall Limiter (6ms lookahead, smooth gain-reduction, ZERO sub-to-mid distortion!)
export function applyCleanLookaheadLimiter(L, R, {
  ceilingDb = -0.8,
  lookaheadMs = 6.0,
  releaseMs = 68.0,
} = {}) {
  const N = L.length;
  const ceil = Math.pow(10, ceilingDb / 20);
  const laN = Math.max(1, Math.round((lookaheadMs / 1000) * SR));
  const relCoeff = Math.exp(-1 / ((releaseMs / 1000) * SR));

  // Compute linked stereo peak envelope with exact lookahead maximum!
  const peakEnv = new Float32Array(N);
  // Sliding window max over [i, i + laN] using monotonic deque (O(N)!)
  const mag = new Float32Array(N);
  for (let i = 0; i < N; i++) mag[i] = Math.max(Math.abs(L[i]), Math.abs(R[i]));

  const dq = new Int32Array(N);
  let head = 0, tail = 0;
  for (let i = 0; i < N; i++) {
    const winEnd = Math.min(N - 1, i + laN);
    // Push elements up to winEnd
    if (i === 0) {
      for (let k = 0; k <= winEnd; k++) {
        while (tail > head && mag[dq[tail - 1]] <= mag[k]) tail--;
        dq[tail++] = k;
      }
    } else if (winEnd > Math.min(N - 1, i - 1 + laN)) {
      while (tail > head && mag[dq[tail - 1]] <= mag[winEnd]) tail--;
      dq[tail++] = winEnd;
    }
    while (head < tail && dq[head] < i) head++;
    peakEnv[i] = mag[dq[head]];
  }

  // Smooth attack (instant-ish over lookahead) + musical release gain curve
  let gain = 1.0;
  const atkCoeff = Math.exp(-1 / (0.0022 * SR));
  for (let i = 0; i < N; i++) {
    const reqGain = peakEnv[i] > ceil ? (ceil / peakEnv[i]) : 1.0;
    if (reqGain < gain) gain = reqGain + (gain - reqGain) * atkCoeff;
    else gain = reqGain + (gain - reqGain) * relCoeff;
    // Hard safety clamp guarantees zero inter-sample overshoot
    const safeG = Math.min(gain, mag[i] > ceil ? (ceil / mag[i]) : 1.0);
    L[i] *= safeG;
    R[i] *= safeG;
  }
}

export { mixAdd, mixAddStereo };
