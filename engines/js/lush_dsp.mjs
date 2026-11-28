// Studio-Grade Lush & Wet Synthesis + Spatial FX Toolkit (`lush_dsp.mjs`)
// Eliminates dry "default MIDI" synth stiffness with genuine physical modeling, analog modulation,
// granular cloud diffusion, sympathetic resonance, and an 8-channel modulated FDN Shimmer Hall:
//   - renderLushShimmerHall: 8-channel Hadamard FDN with LFO-modulated fractional delays + octave shimmer
//   - applyAnalogChorus:     3-voice Juno/Dimension-D BBD stereo chorus & ensemble widening
//   - applyWetTapeEcho:      Analog tape ping-pong delay with wow/flutter pitch drift & warm feedback saturation
//   - renderGranularCloud:   Overlapping stereo micro-grain cloud (forward, reversed & +12st shimmering grains!)
//   - renderWaveguidePluck:  Dispersive Karplus-Strong physical string resonator + acoustic body resonance
//   - renderTapeGrandPiano:  Sympathetic-resonance acoustic piano with subtle analog tape wow & lush bloom
//   - renderLiquidJunoPad:   PWM + supersaw + sub-tri through resonant 4-pole ladder LP + BBD stereo chorus
//   - renderLushVocalCloud:  Formant-morphing ethereal vocal choir ("oo"->"ah"->"eh") + airy halo
//   - renderLushBowedCello:  Portamento acoustic cello/viola sweetened with ensemble chorus & rosin texture
//   - applyLushClarityEQ:    Zero-mud 200Hz HPF + gentle 300Hz dip + silky 5.5kHz air shelf

export const SR = 44100;
export const TAU = Math.PI * 2;

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mtof = (m, detCents = 0) => 440 * Math.pow(2, (m - 69 + detCents / 100) / 12);
export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export function panGains(pan) {
  const c = clamp(pan, -1, 1);
  return [Math.cos((c + 1) * Math.PI / 4), Math.sin((c + 1) * Math.PI / 4)];
}

export class SVF {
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

export class Biquad {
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
    } else {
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

export function polyblep(t, dt) {
  if (dt <= 0) return 0;
  if (t < dt) { const u = t / dt; return u + u - u * u - 1; }
  if (t > 1 - dt) { const u = (t - 1) / dt; return u * u + u + u + 1; }
  return 0;
}

export function mixAdd(L, R, startIdx, srcL, srcR, gain = 1, pan = 0) {
  const [gL, gR] = panGains(pan);
  const len = srcL.length, maxN = L.length;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= maxN) continue;
    L[idx] += srcL[i] * gain * gL;
    R[idx] += (srcR ? srcR[i] : srcL[i]) * gain * gR;
  }
}

export function mixAddStereo(L, R, startIdx, srcL, srcR, gain = 1) {
  const len = srcL.length, maxN = L.length;
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= maxN) continue;
    L[idx] += srcL[i] * gain;
    R[idx] += srcR[i] * gain;
  }
}

export function applyLushClarityEQ(L, R, { hpHz = 185, mudCutDb = -2.6, airBoostDb = 2.0 } = {}) {
  const hpL = new Biquad('highpass', hpHz, 0.707), hpR = new Biquad('highpass', hpHz, 0.707);
  const mudL = new Biquad('peaking', 300, 1.0, mudCutDb), mudR = new Biquad('peaking', 300, 1.0, mudCutDb);
  const airL = new Biquad('highshelf', 5200, 0.72, airBoostDb), airR = new Biquad('highshelf', 5200, 0.72, airBoostDb);
  for (let i = 0; i < L.length; i++) {
    L[i] = airL.tick(mudL.tick(hpL.tick(L[i])));
    R[i] = airR.tick(mudR.tick(hpR.tick(R[i])));
  }
}

// ---------------------------------------------------------------- 1. ANALOG BBD STEREO CHORUS / JUNO ENSEMBLE
export function applyAnalogChorus(inL, inR, {
  rateHz = 0.58, depthMs = 4.2, baseDelayMs = 11.5, wet = 0.48,
} = {}) {
  const N = inL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const bufLen = 4096, mask = bufLen - 1;
  const bL = new Float32Array(bufLen), bR = new Float32Array(bufLen);
  const baseSamp = (baseDelayMs / 1000) * SR;
  const depthSamp = (depthMs / 1000) * SR;
  const lpL = new SVF(7200, 0.7), lpR = new SVF(7200, 0.7);
  let wr = 0;

  for (let i = 0; i < N; i++) {
    bL[wr] = inL[i];
    bR[wr] = inR[i];
    const t = i / SR;
    // 3 phase-offset analog LFO voices (classic Roland Solina / Juno lush stereo swim!)
    const d1 = baseSamp + depthSamp * Math.sin(TAU * rateHz * t);
    const d2 = baseSamp * 1.18 + depthSamp * Math.sin(TAU * rateHz * 1.13 * t + 2.094);
    const d3 = baseSamp * 0.86 + depthSamp * Math.sin(TAU * rateHz * 0.89 * t + 4.188);

    const readFrac = (buf, delay) => {
      const rp = wr - delay;
      const i0 = Math.floor(rp) & mask;
      const i1 = (i0 + 1) & mask;
      const f = rp - Math.floor(rp);
      return buf[i0] * (1 - f) + buf[i1] * f;
    };

    const cL = (readFrac(bL, d1) * 0.45 + readFrac(bR, d2) * 0.35 + readFrac(bL, d3) * 0.25);
    const cR = (readFrac(bR, d2) * 0.45 + readFrac(bL, d3) * 0.35 + readFrac(bR, d1) * 0.25);

    outL[i] = inL[i] * (1 - wet * 0.35) + lpL.tick(cL) * wet;
    outR[i] = inR[i] * (1 - wet * 0.35) + lpR.tick(cR) * wet;
    wr = (wr + 1) & mask;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 2. WET ANALOG TAPE PING-PONG DELAY (WOW & SATURATION!)
export function applyWetTapeEcho(inL, inR, delaySamples, {
  feedback = 0.48, wet = 0.46, dampHz = 3600, hpHz = 240, flutterDepthSamp = 5.5, flutterHz = 1.35,
} = {}) {
  const N = inL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const bufLen = 1 << Math.ceil(Math.log2(delaySamples + 128));
  const mask = bufLen - 1;
  const bL = new Float32Array(bufLen), bR = new Float32Array(bufLen);
  const lpL = new SVF(dampHz, 0.72), lpR = new SVF(dampHz * 0.95, 0.72);
  const hpL = new SVF(hpHz, 0.707), hpR = new SVF(hpHz, 0.707);
  let wr = 0;

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const flL = Math.sin(TAU * flutterHz * t) * flutterDepthSamp + Math.sin(TAU * 0.41 * t) * (flutterDepthSamp * 0.6);
    const flR = Math.sin(TAU * flutterHz * 1.07 * t + 1.4) * flutterDepthSamp + Math.sin(TAU * 0.37 * t + 2.1) * (flutterDepthSamp * 0.6);

    const readTap = (buf, d) => {
      const rp = wr - d;
      const i0 = Math.floor(rp) & mask, i1 = (i0 + 1) & mask, f = rp - Math.floor(rp);
      return buf[i0] * (1 - f) + buf[i1] * f;
    };

    const tapL = readTap(bL, delaySamples + flL);
    const tapR = readTap(bR, delaySamples * 0.992 + flR); // Tiny stereo offset widens the echo!

    outL[i] = inL[i] + tapL * wet;
    outR[i] = inR[i] + tapR * wet;

    // Warm tape saturation inside feedback path!
    hpL.tick(lpL.tick(Math.tanh((inL[i] + tapR * feedback) * 1.15)));
    hpR.tick(lpR.tick(Math.tanh((inR[i] + tapL * feedback) * 1.15)));
    bL[wr] = hpL.hp;
    bR[wr] = hpR.hp;
    wr = (wr + 1) & mask;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 3. 8-CHANNEL MODULATED HADAMARD FDN + SHIMMER HALL REVERB!
export function renderLushShimmerHall(inL, inR, {
  decay = 0.88, dampHz = 5600, hpHz = 230, preDelayMs = 26, shimmerMix = 0.24, modDepth = 10.5,
} = {}) {
  const N = inL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);

  // Pre-delay + 4-stage input diffuser allpasses (silky, zero-metallic splash!)
  const preN = Math.max(1, Math.round((preDelayMs / 1000) * SR));
  const preL = new Float32Array(preN), preR = new Float32Array(preN);
  let preIdx = 0;

  const diffLensL = [142, 211, 379, 541];
  const diffLensR = [149, 223, 389, 557];
  const diffL = diffLensL.map(n => ({ b: new Float32Array(n), i: 0 }));
  const diffR = diffLensR.map(n => ({ b: new Float32Array(n), i: 0 }));

  // 8 prime-spaced FDN delay lines (32..86 ms) with independent LFO chorus modulation!
  const fdnLens = [1429, 1697, 2003, 2347, 2711, 3083, 3491, 3877];
  const fdnBufs = fdnLens.map(n => new Float32Array(n + 32));
  const fdnWr = new Int32Array(8);
  const fdnLp = new Float64Array(8);
  const modRates = [0.23, 0.31, 0.37, 0.43, 0.51, 0.59, 0.67, 0.73];
  const modPh = [0.0, 0.9, 1.7, 2.5, 3.3, 4.1, 5.0, 5.8];
  const dampA = Math.exp(-TAU * dampHz / SR);

  // Dual-window granular octave-up (+12st) pitch shifter fed into the reverb for angelic shimmer!
  const shBufLen = 8192, shMask = shBufLen - 1;
  const shBuf = new Float32Array(shBufLen);
  let shWr = 0, shPhase = 0;
  const shWin = 3072; // ~70ms smooth crossfading shimmer grains!
  const shLP = new SVF(4800, 0.72), shHP = new SVF(520, 0.707);

  const outHPL = new Biquad('highpass', hpHz, 0.707);
  const outHPR = new Biquad('highpass', hpHz, 0.707);
  const s = new Float64Array(8);
  const m = new Float64Array(8);

  for (let i = 0; i < N; i++) {
    let xL = preL[preIdx], xR = preR[preIdx];
    preL[preIdx] = inL[i]; preR[preIdx] = inR[i];
    if (++preIdx >= preN) preIdx = 0;

    // 4-stage input diffusion
    for (let d = 0; d < 4; d++) {
      const aL = diffL[d], vL = aL.b[aL.i];
      aL.b[aL.i] = xL + vL * 0.52; xL = vL - xL * 0.52;
      if (++aL.i >= aL.b.length) aL.i = 0;
      const aR = diffR[d], vR = aR.b[aR.i];
      aR.b[aR.i] = xR + vR * 0.52; xR = vR - xR * 0.52;
      if (++aR.i >= aR.b.length) aR.i = 0;
    }

    // Read all 8 LFO-modulated FDN channels
    const t = i / SR;
    for (let c = 0; c < 8; c++) {
      const buf = fdnBufs[c], len = buf.length;
      const mod = Math.sin(TAU * modRates[c] * t + modPh[c]) * modDepth;
      let rp = fdnWr[c] - fdnLens[c] + mod;
      while (rp < 0) rp += len;
      while (rp >= len) rp -= len;
      const i0 = Math.floor(rp), i1 = (i0 + 1) % len, frac = rp - i0;
      const y = buf[i0] * (1 - frac) + buf[i1] * frac;
      fdnLp[c] = y * (1 - dampA) + fdnLp[c] * dampA;
      s[c] = fdnLp[c] * decay;
    }

    // Subtle octave-up shimmer feedback generated from the lush FDN sum!
    let shim = 0;
    if (shimmerMix > 0.005) {
      const fdnMono = (s[0] + s[2] + s[4] + s[6] - s[1] - s[3] - s[5] - s[7]) * 0.20;
      shBuf[shWr] = fdnMono + (xL + xR) * 0.35;
      // Two overlapping 2.0x speed read heads with Hann windows!
      shPhase = (shPhase + 1.0) % shWin; // Read advances +2 vs write +1 => net +1 sample/sample
      const p1 = shPhase, p2 = (shPhase + shWin * 0.5) % shWin;
      const w1 = 0.5 - 0.5 * Math.cos(TAU * p1 / shWin);
      const w2 = 0.5 - 0.5 * Math.cos(TAU * p2 / shWin);
      const r1 = shBuf[(shWr - Math.floor(shWin - p1)) & shMask];
      const r2 = shBuf[(shWr - Math.floor(shWin - p2)) & shMask];
      shHP.tick(shLP.tick((r1 * w1 + r2 * w2) * 0.72));
      shim = shHP.hp * shimmerMix;
      shWr = (shWr + 1) & shMask;
    }

    // Orthonormal 8x8 Walsh-Hadamard mixing matrix (fast butterfly, energy-preserving!)
    const a0 = s[0] + s[1], a1 = s[0] - s[1], a2 = s[2] + s[3], a3 = s[2] - s[3];
    const a4 = s[4] + s[5], a5 = s[4] - s[5], a6 = s[6] + s[7], a7 = s[6] - s[7];
    const b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3;
    const b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;
    const norm = 0.35355339; // 1 / sqrt(8)
    m[0] = (b0 + b4) * norm; m[1] = (b1 + b5) * norm; m[2] = (b2 + b6) * norm; m[3] = (b3 + b7) * norm;
    m[4] = (b0 - b4) * norm; m[5] = (b1 - b5) * norm; m[6] = (b2 - b6) * norm; m[7] = (b3 - b7) * norm;

    // Inject stereo diffused input + subtle shimmer back into FDN
    const inMono = (xL + xR) * 0.28 + shim * 0.42;
    const inSide = (xL - xR) * 0.24;
    for (let c = 0; c < 8; c++) {
      const buf = fdnBufs[c];
      buf[fdnWr[c]] = m[c] + inMono + ((c & 1) === 0 ? inSide : -inSide);
      if (++fdnWr[c] >= buf.length) fdnWr[c] = 0;
    }

    const yL = (s[0] + s[2] - s[4] + s[6]) * 0.38 + shim * 0.35;
    const yR = (s[1] - s[3] + s[5] + s[7]) * 0.38 - shim * 0.30;
    outL[i] = outHPL.tick(yL);
    outR[i] = outHPR.tick(yR);
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 4. GRANULAR MICRO-CLOUD ENGINE (REVERSED & OCTAVE-UP GRAINS!)
export function renderGranularCloud(srcL, srcR, {
  grainCount = 135, minMs = 95, maxMs = 230, octaveProb = 0.36, reverseProb = 0.45,
  spreadSec = 0.38, wetGain = 0.46, rng,
} = {}) {
  const N = srcL.length;
  const outL = new Float32Array(N), outR = new Float32Array(N);
  // Find active regions where source has audio energy
  for (let g = 0; g < grainCount; g++) {
    const srcCenter = Math.floor((0.03 + 0.88 * rng()) * N);
    // Quick RMS energy check around srcCenter so grains spawn from real musical transients!
    let e = 0;
    for (let k = 0; k < 256 && srcCenter + k < N; k += 8) e += srcL[srcCenter + k] * srcL[srcCenter + k] + srcR[srcCenter + k] * srcR[srcCenter + k];
    if (e < 0.0006) continue;

    const durSamp = Math.round(((minMs + (maxMs - minMs) * rng()) / 1000) * SR);
    const speed = rng() < octaveProb ? 2.0 : 1.0; // +12st shimmering micro-grains!
    const rev = rng() < reverseProb;
    const dstStart = clamp(srcCenter + Math.round((rng() * 0.85 + 0.06) * spreadSec * SR), 0, N - durSamp - 1);
    const pan = (rng() * 2 - 1) * 0.86;
    const [pL, pR] = panGains(pan);
    const amp = wetGain * (speed > 1.5 ? 0.56 : 0.78) * (0.65 + 0.35 * rng());

    for (let i = 0; i < durSamp; i++) {
      const win = 0.5 - 0.5 * Math.cos(TAU * i / durSamp); // Smooth Hann grain envelope (zero clicks!)
      const rel = rev ? (durSamp - 1 - i) : i;
      const sp = srcCenter + rel * speed;
      const i0 = Math.floor(sp);
      if (i0 < 0 || i0 + 1 >= N) continue;
      const f = sp - i0;
      const mono = 0.5 * ((srcL[i0] + srcR[i0]) * (1 - f) + (srcL[i0 + 1] + srcR[i0 + 1]) * f);
      outL[dstStart + i] += mono * win * amp * pL;
      outR[dstStart + i] += mono * win * amp * pR;
    }
  }
  applyLushClarityEQ(outL, outR, { hpHz: 320, mudCutDb: -3.0, airBoostDb: 1.8 });
  return [outL, outR];
}

// ---------------------------------------------------------------- 5. PHYSICAL-MODELING WAVEGUIDE PLUCK (KARPLUS-STRONG HARP / GLASS STRING!)
export function renderWaveguidePluck(midi, vel = 0.82, {
  pan = 0, brightness = 0.92, decaySec = 1.45, pluckPos = 0.24, bodyMix = 0.28, rng,
} = {}) {
  const f0 = mtof(midi);
  const N = Math.round(decaySec * 2.4 * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);

  const dampAlpha = clamp(0.10 + 0.30 * (1 - clamp(brightness, 0, 1)), 0.06, 0.42);
  // Dual slightly-detuned waveguide string loops for lush acoustic stereo chorus!
  const makeString = (freqHz, seedShift) => {
    // Exact group-delay compensation: FIR 2-tap damping filter has exact delay = dampAlpha samples,
    // and Thiran 1st-order allpass handles frac in [0.5, 1.5) to < 0.5 cents pitch accuracy!
    const totalDelay = SR / clamp(freqHz, 40, SR * 0.35) - dampAlpha;
    const dInt = Math.max(2, Math.floor(totalDelay - 0.5));
    const frac = clamp(totalDelay - dInt, 0.15, 1.85);
    const apCoeff = (1 - frac) / (1 + frac);
    const buf = new Float32Array(dInt);
    // Comb-shaped pluck excitation (models plucking position along string!)
    const excLP = new SVF(clamp(1800 + 5400 * brightness * vel, 1200, 9800), 0.72);
    const combOff = Math.max(1, Math.round(dInt * pluckPos));
    const tmp = new Float32Array(dInt);
    for (let k = 0; k < dInt; k++) tmp[k] = excLP.tick((rng() * 2 - 1) * 0.85 + Math.sin(TAU * k / dInt) * 0.35);
    for (let k = 0; k < dInt; k++) buf[k] = (tmp[k] - tmp[(k + combOff) % dInt] * 0.62) * (0.85 + 0.15 * seedShift);
    // Target RT60 decay per cycle
    const cycles = Math.max(1, decaySec * freqHz);
    const gLoop = clamp(Math.pow(0.01, 1 / cycles), 0.92, 0.9994);
    return { buf, len: dInt, idx: 0, apCoeff, apState: 0, prevX: 0, gLoop };
  };

  const s1 = makeString(f0, 0);
  const s2 = makeString(f0 * Math.pow(2, 2.8 / 1200), 1);
  const body1 = new SVF(260, 1.8), body2 = new SVF(590, 1.6);
  const hp = new SVF(160, 0.707);

  const tickStr = (st) => {
    const x = st.buf[st.idx];
    const lp = x * (1 - dampAlpha) + st.prevX * dampAlpha;
    st.prevX = x;
    const apOut = st.apCoeff * lp + st.apState;
    st.apState = lp - st.apCoeff * apOut;
    st.buf[st.idx] = apOut * st.gLoop;
    if (++st.idx >= st.len) st.idx = 0;
    return apOut;
  };

  for (let i = 0; i < N; i++) {
    const y1 = tickStr(s1), y2 = tickStr(s2);
    const mono = (y1 + y2) * 0.42;
    const side = (y1 - y2) * 0.24;
    body1.tick(mono); body2.tick(mono);
    const res = mono + (body1.bp * 0.28 + body2.bp * 0.18) * bodyMix;
    hp.tick(Math.tanh(res * 1.18));
    const sig = hp.hp * vel * 0.62;
    outL[i] = sig * pL + side * vel * 0.35;
    outR[i] = sig * pR - side * vel * 0.35;
  }
  return [outL, outR];
}

// Sweeping Lush Waveguide Harp Waterfall!
export function emitWaveguideHarpWaterfall(dstL, dstR, revL, revR, chord, startSec, durSec, {
  lo = 55, hi = 84, dir = 1, vel = 0.74, gain = 0.54, brightness = 0.92, rng,
} = {}) {
  const tones = [];
  const allowed = new Set([...chord.chordPcs, ...chord.extPcs]);
  for (let m = lo; m <= hi; m++) {
    const p = ((m % 12) + 12) % 12;
    if (allowed.has(p) && !chord.avoidPcs.has(p)) tones.push(m);
  }
  if (tones.length < 3) return;
  const seq = dir >= 0 ? tones : [...tones].reverse();
  const n = seq.length;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const tNote = startSec + Math.pow(u, 0.90) * durSec;
    const pan = (u * 2 - 1) * 0.72 * (dir >= 0 ? 1 : -1);
    const [hL, hR] = renderWaveguidePluck(seq[i], vel * (0.72 + 0.28 * Math.sin(u * Math.PI)), {
      pan, brightness, decaySec: 1.55, pluckPos: 0.22 + 0.08 * u, rng,
    });
    const idx = Math.round(tNote * SR);
    mixAddStereo(dstL, dstR, idx, hL, hR, gain);
    mixAddStereo(revL, revR, idx, hL, hR, gain * 0.95);
  }
}

// ---------------------------------------------------------------- 6. SYMPATHETIC TAPE GRAND PIANO (WITH PEDAL RESONANCE & WOW!)
export function renderTapeGrandPiano(midi, durSec, vel = 0.84, {
  sympatheticMidis = [], brightness = 1.08, sustainSec = 1.95, pan = null, tapeWow = 1.0, rng,
} = {}) {
  const f0 = mtof(midi);
  const N = Math.round((durSec + sustainSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const B = 0.00022 * Math.pow(2, (midi - 60) / 24);
  const partials = [
    { k: 1, amp: 1.00, decayMul: 1.00 },
    { k: 2, amp: 0.58, decayMul: 0.70 },
    { k: 3, amp: 0.34, decayMul: 0.48 },
    { k: 4, amp: 0.20, decayMul: 0.32 },
    { k: 5, amp: 0.11, decayMul: 0.22 },
    { k: 6, amp: 0.06, decayMul: 0.16 },
  ];
  const baseTau = clamp(2.55 * Math.pow(60 / Math.max(36, midi), 0.72), 0.75, 3.3);
  const velBright = clamp((0.44 + 0.60 * vel) * brightness, 0.38, 1.52);
  const det2 = Math.pow(2, 1.45 / 1200), det3 = Math.pow(2, -1.25 / 1200);
  const ph1 = partials.map(() => rng() * TAU);
  const ph2 = partials.map(() => rng() * TAU);
  const ph3 = partials.map(() => rng() * TAU);
  const wowPh = rng() * TAU;

  // Sympathetic open-string resonances (other chord tones softly ringing like real sustain pedal!)
  const sympFreqs = sympatheticMidis.filter(m => m !== midi).slice(0, 3).map(m => mtof(m));
  const sympPh = sympFreqs.map(() => rng() * TAU);

  const woodBP = new SVF(clamp(310 + (midi - 48) * 18, 200, 1400), 1.5);
  const clickBP = new SVF(clamp(1650 + (midi - 52) * 42, 1100, 4400), 1.4);
  const sb1 = new SVF(240, 1.7), sb2 = new SVF(660, 1.5);
  const toneLP = new SVF(clamp(2200 + 4600 * velBright, 1800, 9600), 0.66);
  const pPos = pan !== null ? pan : clamp((midi - 62) / 22, -0.54, 0.54);
  const [pL, pR] = panGains(pPos);
  const relStart = Math.round(durSec * SR), relTau = Math.max(0.24, sustainSec * 0.45);
  const atkN = Math.round(0.0028 * SR);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const atk = i < atkN ? i / atkN : 1.0;
    const rel = i > relStart ? Math.exp(-(i - relStart) / (relTau * SR)) : 1.0;
    const wow = 1 + 0.0018 * tapeWow * (Math.sin(TAU * 0.44 * t + wowPh) * 0.7 + Math.sin(TAU * 1.9 * t) * 0.3);
    let s1 = 0, s2 = 0, s3 = 0;
    for (let j = 0; j < partials.length; j++) {
      const p = partials[j];
      const fHz = f0 * p.k * Math.sqrt(1 + B * p.k * p.k) * wow;
      if (fHz > SR * 0.43) continue;
      const inc = (TAU * fHz) / SR;
      const pw = j === 0 ? 1.0 : Math.pow(velBright, 0.44 * j);
      const env = Math.exp(-t / (baseTau * p.decayMul));
      s1 += Math.sin(ph1[j]) * p.amp * pw * env;
      s2 += Math.sin(ph2[j]) * p.amp * pw * env;
      s3 += Math.sin(ph3[j]) * p.amp * pw * env;
      ph1[j] += inc; ph2[j] += inc * det2; ph3[j] += inc * det3;
    }
    let symp = 0;
    if (sympFreqs.length) {
      const sEnv = (1 - Math.exp(-t / 0.09)) * Math.exp(-t / 1.45) * 0.085;
      for (let k = 0; k < sympFreqs.length; k++) {
        sympPh[k] += (TAU * sympFreqs[k] * wow) / SR;
        symp += Math.sin(sympPh[k]) * sEnv;
      }
    }
    let knock = 0;
    if (t < 0.022) {
      const n = rng() * 2 - 1;
      knock = (woodBP.tick(n * 0.65 + Math.sin(TAU * 175 * t) * 0.35) * Math.exp(-t / 0.0048) * 0.42
        + clickBP.tick(n) * Math.exp(-t / 0.0020) * 0.26) * (0.45 + 0.55 * vel);
    }
    const core = (s1 * 0.42 + s2 * 0.30 + s3 * 0.28) * 0.46 + symp + knock;
    sb1.tick(core); sb2.tick(core);
    const warm = Math.tanh((core + sb1.bp * 0.18 + sb2.bp * 0.14) * 1.14);
    const y = toneLP.tick(warm) * atk * rel * vel;
    const sp = (s2 - s3) * 0.12 * atk * rel * vel;
    outL[i] = y * pL + sp; outR[i] = y * pR - sp;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 7. LIQUID JUNO/SOLINA ANALOG PAD (PWM + 4-POLE LADDER LP + CHORUS!)
export function renderLiquidJunoPad(N, timeChordFn, padStateFn, { rng } = {}) {
  const dryL = new Float32Array(N), dryR = new Float32Array(N);
  const dets = [-16, -7, 0, 7.3, 16.5];
  const ph = Array.from({ length: 4 }, () => dets.map(() => rng()));
  const pwmPh = Array.from({ length: 4 }, () => rng() * TAU);
  const curFreq = new Float64Array(4);
  const initCh = timeChordFn(0);
  for (let v = 0; v < 4; v++) curFreq[v] = mtof(initCh.voicing[v % initCh.voicing.length]);

  // Dual cascaded 2-pole SVF = lush 4-pole resonant analog ladder filter!
  const lp1L = new SVF(1100, 0.95), lp2L = new SVF(1100, 0.72);
  const lp1R = new SVF(1140, 0.95), lp2R = new SVF(1140, 0.72);
  const hpL = new Biquad('highpass', 210, 0.707), hpR = new Biquad('highpass', 210, 0.707);

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const st = padStateFn(t);
    if (st.gain <= 0.0004) continue;
    const ch = timeChordFn(t);
    if ((i & 31) === 0) {
      const drift = 1 + 0.14 * Math.sin(TAU * 0.34 * t);
      const cutL = clamp(st.cutoff * drift, 260, 7200);
      const cutR = clamp(st.cutoff * (2 - drift) * 1.05, 260, 7200);
      const res = 0.85 + 0.45 * (st.res ?? 0.3);
      lp1L.set(cutL, res); lp2L.set(cutL * 1.15, 0.72);
      lp1R.set(cutR, res); lp2R.set(cutR * 1.15, 0.72);
    }
    let sL = 0, sR = 0;
    for (let v = 0; v < 4; v++) {
      const targetF = mtof(ch.voicing[v % ch.voicing.length]);
      curFreq[v] += (targetF - curFreq[v]) * 0.00048;
      const f = curFreq[v];
      const pw = 0.5 + 0.28 * Math.sin(TAU * (0.42 + v * 0.11) * t + pwmPh[v]);
      let vL = 0, vR = 0;
      for (let d = 0; d < 5; d++) {
        const dt = (f * Math.pow(2, dets[d] / 1200)) / SR;
        ph[v][d] = (ph[v][d] + dt) % 1;
        const saw = (2 * ph[v][d] - 1) - polyblep(ph[v][d], dt);
        const pulse = (ph[v][d] < pw ? 1 : -1) + polyblep(ph[v][d], dt) - polyblep((ph[v][d] - pw + 1) % 1, dt);
        const w = saw * 0.56 + pulse * 0.44;
        const panW = d / 4;
        vL += w * (1 - panW) * 0.22; vR += w * panW * 0.22;
      }
      sL += vL; sR += vR;
    }
    const yL = hpL.tick(lp2L.tick(lp1L.tick(Math.tanh(sL * 0.78))));
    const yR = hpR.tick(lp2R.tick(lp1R.tick(Math.tanh(sR * 0.78))));
    dryL[i] = yL * st.gain;
    dryR[i] = yR * st.gain;
  }
  return applyAnalogChorus(dryL, dryR, { rateHz: 0.52, depthMs: 4.8, baseDelayMs: 12.5, wet: 0.62 });
}

// ---------------------------------------------------------------- 8. LUSH MORPHING ETHEREAL VOCAL CHOIR CLOUD
export function renderLushVocalNote(midi, durSec, vel = 0.80, {
  vowelStart = 'oo', vowelEnd = 'ah', pan = 0, attackSec = 0.22, releaseSec = 0.75, rng,
} = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const [pL, pR] = panGains(pan);
  const f0 = mtof(midi);
  const detunes = [-14, -6.5, -1.8, 2.0, 6.8, 14.2];
  const ph = detunes.map(() => rng()), vibPh = detunes.map(() => rng() * TAU);
  const V = { oo: [360, 860, 2450], ah: [680, 1220, 2750], eh: [500, 1820, 2850] };
  const fA = V[vowelStart] ?? V.oo, fB = V[vowelEnd] ?? V.ah;
  const fm1 = new SVF(fA[0], 3.5), fm2 = new SVF(fA[1], 3.9), fm3 = new SVF(fA[2], 3.4);
  const airBP = new SVF(3800, 0.85), lp = new SVF(5600, 0.7), hp = new SVF(220, 0.707);
  const atkN = Math.max(1, Math.round(attackSec * SR)), relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    if ((i & 31) === 0) {
      const m = clamp(Math.sin(clamp(t / Math.max(0.25, durSec), 0, 1) * Math.PI * 0.85), 0, 1);
      fm1.set(lerp(fA[0], fB[0], m), 3.4); fm2.set(lerp(fA[1], fB[1], m), 3.7); fm3.set(lerp(fA[2], fB[2], m), 3.3);
    }
    let sL = 0, sR = 0;
    for (let v = 0; v < 6; v++) {
      const vib = Math.sin(TAU * (4.7 + v * 0.17) * t + vibPh[v]) * 11.5;
      const dt = (f0 * Math.pow(2, (detunes[v] + vib) / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const glot = ((2 * ph[v] - 1) - polyblep(ph[v], dt)) * 0.64 + Math.sin(TAU * ph[v]) * 0.36;
      const w = v / 5;
      sL += glot * (1 - w) * 0.34; sR += glot * w * 0.34;
    }
    const mono = (sL + sR) * 0.5;
    const air = airBP.tick(rng() * 2 - 1) * 0.18;
    const src = mono + air;
    fm1.tick(src); fm2.tick(src); fm3.tick(src);
    hp.tick(lp.tick(fm1.bp * 0.56 + fm2.bp * 0.40 + fm3.bp * 0.22 + air * 0.22));
    const sig = hp.hp * env * vel * 0.74;
    const side = (sL - sR) * 0.18 * env * vel;
    outL[i] = sig * pL + side; outR[i] = sig * pR - side;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 9. LUSH PORTAMENTO BOWED CELLO / VIOLA (NO SYNTHY EDGE!)
export function renderLushCelloNote(midi, durSec, vel = 0.84, {
  glideFrom = null, scoopSemis = 0, pan = -0.10, pressure = 0.58,
  attackSec = 0.15, releaseSec = 0.65, rng,
} = {}) {
  const N = Math.round((durSec + releaseSec) * SR);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  const fTarget = mtof(midi);
  const fStart = glideFrom !== null ? mtof(glideFrom) : mtof(midi + scoopSemis);
  const glideTau = glideFrom !== null ? 0.098 : (scoopSemis !== 0 ? 0.082 : 0.001);
  const detunes = [-8.5, -3.0, 0.0, 3.2, 8.8];
  const ph = detunes.map(() => rng());
  const vibPhase = rng() * TAU;
  const f1 = new SVF(220, 2.3), f2 = new SVF(540, 2.3), f3 = new SVF(1420, 2.0);
  const rosinBP = new SVF(2100, 1.5);
  const hiRoll = midi > 72 ? clamp(1.0 - (midi - 72) * 0.04, 0.55, 1.0) : 1.0;
  const topLP = new SVF((2150 + 950 * pressure) * hiRoll, 0.66);
  const hp = new SVF(130, 0.707);
  const [pL, pR] = panGains(pan);
  const atkN = Math.max(1, Math.round(attackSec * SR));
  const relStart = Math.round(durSec * SR), relN = Math.max(1, Math.round(releaseSec * SR));
  const panW = [0.80, 0.64, 0.50, 0.36, 0.20];

  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let env = 1.0;
    if (i < atkN) { const u = i / atkN; env = u * u * (3 - 2 * u); }
    else if (i > relStart) { const u = clamp((i - relStart) / relN, 0, 1); env = Math.cos(u * Math.PI * 0.5); env *= env; }
    const phrase = 0.74 + 0.36 * Math.sin(Math.min(1, t / Math.max(0.24, durSec)) * Math.PI);
    const vibOn = clamp((t - 0.15) / 0.25, 0, 1);
    const fNow = (fTarget + (fStart - fTarget) * Math.exp(-t / glideTau))
      * Math.pow(2, (Math.sin(TAU * 4.8 * t + vibPhase) * 12.5 * vibOn * vibOn) / 1200);
    let sumL = 0, sumR = 0;
    const sawAmt = (0.48 + 0.22 * pressure) * hiRoll;
    for (let v = 0; v < 5; v++) {
      const dt = (fNow * Math.pow(2, detunes[v] / 1200)) / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const saw = (2 * ph[v] - 1) - polyblep(ph[v], dt);
      const voice = (saw * sawAmt + Math.sin(TAU * ph[v]) * (1 - sawAmt)) * 0.22;
      sumL += voice * panW[v]; sumR += voice * (1 - panW[v]);
    }
    const mono = (sumL + sumR) * 0.5, diff = (sumL - sumR) * 0.68;
    const rosin = rosinBP.tick(rng() * 2 - 1) * (0.035 * pressure + (glideFrom === null && t < 0.11 ? Math.sin(clamp(t / 0.11, 0, 1) * Math.PI) * 0.12 : 0));
    f1.tick(mono); f2.tick(mono); f3.tick(mono);
    const body = Math.tanh((mono * 0.34 + f1.bp * 0.56 + f2.bp * 0.44 + f3.bp * 0.22 + rosin) * 1.10);
    hp.tick(body);
    const sig = topLP.tick(hp.hp) * env * phrase * vel * 0.62;
    outL[i] = sig * pL + diff * env * vel * 0.22;
    outR[i] = sig * pR - diff * env * vel * 0.22;
  }
  return [outL, outR];
}

// ---------------------------------------------------------------- 10. LUSH REVERSE PIANO/HARP SWELL
export function renderLushReverseSwell(chord, durSec = 1.5, gain = 0.72, rng) {
  const revN = Math.round((durSec + 0.40) * SR);
  const dryL = new Float32Array(revN), dryR = new Float32Array(revN);
  chord.voicing.forEach((m, idx) => {
    const [hL, hR] = renderWaveguidePluck(m + 12, 0.72, { brightness: 0.94, decaySec: 1.2, rng });
    mixAddStereo(dryL, dryR, Math.round(idx * 0.015 * SR), hL, hR, 0.44);
  });
  const [vL, vR] = renderLushVocalNote(chord.voicing[chord.voicing.length - 1], 0.55, 0.76, { vowelStart: 'oo', vowelEnd: 'ah', attackSec: 0.06, releaseSec: 0.85, rng });
  mixAddStereo(dryL, dryR, 0, vL, vR, 0.50);
  const [wetL, wetR] = renderLushShimmerHall(dryL, dryR, { decay: 0.89, dampHz: 5200, hpHz: 260, preDelayMs: 12, shimmerMix: 0.30 });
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
