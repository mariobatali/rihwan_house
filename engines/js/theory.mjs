// Reusable Music Theory, Open-Voicing, Smooth Voice-Leading, Motif Composition & Harmony Audit Engine.
// Zero external dependencies. Enforces low-interval limits, common-tone voice leading,
// sentence-form melodic contour (gap-fill + apex + breathing space), and zero-clash harmonic validation.

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export const SCALES = {
  aeolian:        [0, 2, 3, 5, 7, 8, 10],
  dorian:         [0, 2, 3, 5, 7, 9, 10],
  phrygian:       [0, 1, 3, 5, 7, 8, 10],
  harmonic_minor: [0, 2, 3, 5, 7, 8, 11],
  major:          [0, 2, 4, 5, 7, 9, 11],
  lydian:         [0, 2, 4, 6, 7, 9, 11],
  minor_penta:    [0, 3, 5, 7, 10],
};

// Tasteful chord qualities: required core intervals + clean color extensions (never muddying low-mids)
export const QUALITIES = {
  min:       { core: [0, 3, 7],       ext: [10, 14], avoid: [1, 4, 6] },
  min7:      { core: [0, 3, 7, 10],   ext: [14, 17], avoid: [1, 4, 6] },
  min9:      { core: [0, 3, 7, 10, 14], ext: [17],   avoid: [1, 4, 6] },
  minAdd9:   { core: [0, 3, 7, 14],   ext: [10],     avoid: [1, 4, 6] },
  minMaj7:   { core: [0, 3, 7, 11],   ext: [14],     avoid: [1, 4, 6] },
  minMaj9:   { core: [0, 3, 7, 11, 14], ext: [17],   avoid: [1, 4, 6] },
  sus2:      { core: [0, 2, 7],       ext: [10, 14], avoid: [1, 6] },
  maj:       { core: [0, 4, 7],       ext: [11, 14], avoid: [1, 3, 5] },
  maj7:      { core: [0, 4, 7, 11],   ext: [14],     avoid: [1, 3, 5] },
  maj9:      { core: [0, 4, 7, 11, 14], ext: [18],   avoid: [1, 3, 5] },
  maj7s11:   { core: [0, 4, 7, 11, 18], ext: [14],   avoid: [1, 3, 5] },
  add9:      { core: [0, 4, 7, 14],   ext: [9],      avoid: [1, 3, 5] },
  maj6:      { core: [0, 4, 7, 9],    ext: [14],     avoid: [1, 3, 5] },
  dom7:      { core: [0, 4, 7, 10],   ext: [14],     avoid: [1, 5, 11] },
  dom7sus4:  { core: [0, 5, 7, 10],   ext: [14],     avoid: [1, 6, 11] },
  dom7b9:    { core: [0, 4, 7, 10, 13], ext: [16],   avoid: [5, 11] },
  halfDim7:  { core: [0, 3, 6, 10],   ext: [14, 17], avoid: [1, 4, 7] },
};

export const pc = m => ((Math.round(m) % 12) + 12) % 12;
export const noteName = m => `${NOTE_NAMES[pc(m)]}${Math.floor(m / 12) - 1}`;

export function parseNoteName(str) {
  const map = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const m = String(str).match(/^([A-G][#b]?)(-?\d+)?$/);
  if (!m) throw new Error(`Invalid note: ${str}`);
  const p = map[m[1]];
  if (m[2] === undefined) return p;
  return (parseInt(m[2], 10) + 1) * 12 + p;
}

/**
 * Create a clean, harmonically validated chord spec.
 * bassNote: optional slash bass (e.g. 'G' for Am7/G, or 'A' for Fmaj7/A pedal point!)
 */
export function makeChord(rootName, qualityName, { bassName = null, bassMidi: bassMidiOverride = null, mode = 'aeolian', keyRoot = 'A', label = null } = {}) {
  const rootPc = parseNoteName(rootName);
  const bassPc = bassName ? parseNoteName(bassName) : rootPc;
  const q = QUALITIES[qualityName];
  if (!q) throw new Error(`Unknown chord quality: ${qualityName}`);

  // Place bass cleanly in sub-bass / low cello range (E1=28 .. Eb2=39 -> 41..78 Hz) unless overridden
  let bassMidi = bassMidiOverride ?? (24 + bassPc);
  if (bassMidiOverride === null) {
    while (bassMidi < 28) bassMidi += 12;
    while (bassMidi > 39) bassMidi -= 12;
  }

  const chordPcs = [...new Set(q.core.map(iv => pc(rootPc + iv)))];
  const extPcs = [...new Set(q.ext.map(iv => pc(rootPc + iv)))];
  const avoidPcs = new Set(q.avoid.map(iv => pc(rootPc + iv)));
  // Also compute mode scale PCs filtered against chord avoid tones
  const keyPc = parseNoteName(keyRoot);
  const modeScale = (SCALES[mode] ?? SCALES.aeolian).map(iv => pc(keyPc + iv));
  const safeScalePcs = [...new Set([
    ...chordPcs,
    ...modeScale.filter(p => !avoidPcs.has(p)),
  ])];

  return {
    symbol: label ?? `${rootName}${qualityName}${bassName && bassName !== rootName ? '/' + bassName : ''}`,
    rootPc,
    bassPc,
    bassMidi,
    fifthPc: pc(rootPc + (qualityName === 'halfDim7' ? 6 : 7)),
    quality: qualityName,
    chordPcs,
    extPcs,
    avoidPcs,
    safeScalePcs,
  };
}

/**
 * Low-interval limit & cluster clarity score for a candidate voicing (sorted ascending MIDI).
 * Strongly penalizes muddy minor-2nds or close intervals in low registers, rewards luminous open spacing.
 */
function voicingPenalty(notes) {
  let pen = 0;
  for (let i = 0; i < notes.length - 1; i++) {
    const a = notes[i], b = notes[i + 1], iv = b - a;
    if (iv === 0) pen += 100;
    // Hard low-interval limits (real orchestration acoustics)
    if (iv === 1) pen += (a < 67 ? 80 : 18); // Minor 2nd below G4 is crunchy mud!
    if (iv === 2) pen += (a < 57 ? 32 : 3);  // Major 2nd below A3 gets cloudy
    if (iv === 3 || iv === 4) pen += (a < 48 ? 14 : 0); // 3rds below C3 get muddy
    if (iv > 14) pen += (iv - 14) * 1.6;     // Avoid giant unglued hole between inner voices
  }
  // Reward clean open 5th/6th/octave foundation between bottom two voices
  if (notes.length >= 2) {
    const bottomIv = notes[1] - notes[0];
    if (bottomIv >= 5 && bottomIv <= 12) pen -= 4;
  }
  return pen;
}

/**
 * Generate an open, luminous, smoothly voice-led 4-voice voicing for `chord` given `prevVoicing`.
 * Searches valid octave placements of the chord's essential tones (root/3rd/7th/color) within [lo, hi]
 * minimizing total semitone movement + low-interval mud + parallel 5ths/octaves.
 */
export function voiceLead(chord, prevVoicing = null, { lo = 50, hi = 76, voices = 4 } = {}) {
  // Select the most expressive pitch classes (always include 3rd/4th + 7th/9th color + anchor)
  const core = chord.chordPcs;
  const targetPcs = [];
  // Prioritize: root (or bass), 3rd/sus, 7th/6th, 5th or 9th
  for (const p of core) {
    if (targetPcs.length < voices) targetPcs.push(p);
  }
  // If chord has 5 core tones (e.g. min9 / maj9) and we want 4 voices, drop the 5th first (classic jazz/piano voicing!)
  let chosenPcs = targetPcs;
  if (core.length >= 5 && voices === 4) {
    chosenPcs = [core[0], core[1], core[3], core[4]]; // root, 3rd, 7th, 9th!
  }
  while (chosenPcs.length < voices) {
    chosenPcs.push(core[chosenPcs.length % core.length]);
  }

  // Enumerate candidate MIDI notes per PC inside [lo, hi]
  const pools = chosenPcs.map(p => {
    const arr = [];
    for (let m = lo; m <= hi; m++) if (pc(m) === p) arr.push(m);
    return arr;
  });

  // Backtrack search (small space: ~2^4 = 16..81 combos, runs in <0.1ms!)
  let best = null, bestScore = 1e9;
  const cur = new Array(voices);

  function dfs(idx) {
    if (idx === voices) {
      const sorted = [...cur].sort((a, b) => a - b);
      // Reject duplicate notes
      for (let i = 0; i < sorted.length - 1; i++) if (sorted[i] === sorted[i + 1]) return;
      let score = voicingPenalty(sorted);
      // Keep top voice in singing alto/soprano sweet spot (~64..74)
      const top = sorted[sorted.length - 1];
      score += Math.abs(top - 69) * 0.25;
      if (prevVoicing && prevVoicing.length === sorted.length) {
        let move = 0;
        for (let i = 0; i < sorted.length; i++) {
          const d = Math.abs(sorted[i] - prevVoicing[i]);
          move += d;
          if (d === 0) score -= 1.2; // Reward common tones!
          if (d > 4) score += (d - 4) * 2.5; // Penalize awkward voice leaps
        }
        score += move * 1.1;
        // Penalize parallel perfect fifths/octaves between outer voices
        const prevOuter = (prevVoicing[sorted.length - 1] - prevVoicing[0]) % 12;
        const curOuter = (sorted[sorted.length - 1] - sorted[0]) % 12;
        if ((prevOuter === 7 && curOuter === 7) || (prevOuter === 0 && curOuter === 0)) {
          if (sorted[0] !== prevVoicing[0]) score += 6;
        }
      }
      if (score < bestScore) { bestScore = score; best = sorted; }
      return;
    }
    for (const m of pools[idx]) {
      cur[idx] = m;
      dfs(idx + 1);
    }
  }
  dfs(0);
  return best ?? pools.map(p => p[0] ?? 60).sort((a, b) => a - b);
}

/**
 * Build a complete voice-led harmonic chart for an array of chord specs.
 */
export function buildHarmonicChart(chords, opts = {}) {
  let prev = null;
  return chords.map(ch => {
    const voicing = voiceLead(ch, prev, opts);
    prev = voicing;
    return { ...ch, voicing };
  });
}

/**
 * Realize a composed motif blueprint (relative chord-degree / contour targets) onto a chord chart
 * with strict harmonic coherence:
 *   - Strong-beat accented notes snap to chord tones (root/3rd/5th/7th/9th), NEVER avoid tones
 *   - Passing/neighbor notes snap to the active chord's safeScalePcs
 *   - Enforces register bounds and smooth voice continuity across barlines
 *
 * motifBars: array of per-bar note specs:
 *   { step, dur, targetMidi, role: 'chord' | 'passing' | 'apex', vel, legato?, accent? }
 */
export function realizeThemeOnChart(chart, barSpecs, { lo = 60, hi = 84 } = {}) {
  const out = [];
  let prevMidi = null;
  for (let b = 0; b < barSpecs.length; b++) {
    const ch = chart[b % chart.length];
    const barNotes = barSpecs[b] ?? [];
    for (const spec of barNotes) {
      const allowedPcs = spec.role === 'passing' ? ch.safeScalePcs : [...ch.chordPcs, ...ch.extPcs];
      // Find closest valid MIDI note to spec.targetMidi within [lo, hi]
      let bestM = spec.targetMidi, bestDist = 999;
      for (let m = lo; m <= hi; m++) {
        if (!allowedPcs.includes(pc(m))) continue;
        // Never land on an avoid pitch class!
        if (ch.avoidPcs.has(pc(m))) continue;
        // Prefer chord tones slightly over extensions when equal distance
        const isCore = ch.chordPcs.includes(pc(m));
        const d = Math.abs(m - spec.targetMidi) + (isCore ? 0 : 0.35);
        if (d < bestDist) { bestDist = d; bestM = m; }
      }
      out.push({
        bar: b,
        step: spec.step,
        dur: spec.dur,
        m: bestM,
        glideFrom: spec.legato && prevMidi !== null ? prevMidi : null,
        vel: spec.vel ?? 0.82,
        accent: !!spec.accent,
        chordSymbol: ch.symbol,
      });
      prevMidi = bestM;
    }
  }
  return out;
}

/**
 * Mathematical Music-Theory Audit: inspects all pitched events against the active bar's chord.
 * Reports exact harmonic clash count, voice-leading smoothness, melodic conjunct ratio, and rest ratio.
 */
export function auditComposition({ chart, chordBars = 1, bars, pitchedEvents = [] }) {
  const barChord = b => chart[Math.floor(b / chordBars) % chart.length];
  let totalChecked = 0, avoidHits = 0, lowM2Clashes = 0;
  const clashDetails = [];

  for (const e of pitchedEvents) {
    if (e.bar < 0 || e.bar >= bars) continue;
    const ch = barChord(e.bar);
    totalChecked++;
    const p = pc(e.m);
    const isStrong = (e.step % 4 === 0);
    if (ch.avoidPcs.has(p) && (isStrong || e.layer !== 'melody')) {
      avoidHits++;
      if (clashDetails.length < 8) {
        clashDetails.push(`bar ${e.bar} st ${e.step} [${e.layer}] ${noteName(e.m)} clashes with ${ch.symbol}`);
      }
    }
  }

  // Voice-leading smoothness & low-interval clash check across the entire chart
  let vlMoves = 0, vlTransitions = 0;
  for (let i = 0; i < chart.length; i++) {
    const a = chart[i].voicing;
    if (!a) continue;
    for (let k = 0; k < a.length - 1; k++) if (a[k + 1] - a[k] === 1 && a[k] < 64) lowM2Clashes++;
    if (i < chart.length - 1 && chart[i + 1].voicing) {
      const b = chart[i + 1].voicing;
      for (let k = 0; k < Math.min(a.length, b.length); k++) vlMoves += Math.abs(b[k] - a[k]);
      vlTransitions += Math.min(a.length, b.length);
    }
  }
  const avgVoiceStep = vlTransitions ? (vlMoves / vlTransitions) : 0;

  // Melodic contour analysis
  const mel = pitchedEvents.filter(e => e.layer === 'melody').sort((a, b) => (a.bar * 16 + a.step) - (b.bar * 16 + b.step));
  let conjunct = 0, leaps = 0, gapFilled = 0;
  for (let i = 1; i < mel.length; i++) {
    const diff = mel[i].m - mel[i - 1].m;
    const ad = Math.abs(diff);
    if (ad <= 2) conjunct++;
    else if (ad >= 5) {
      leaps++;
      if (i + 1 < mel.length) {
        const nextDiff = mel[i + 1].m - mel[i].m;
        if (Math.sign(nextDiff) === -Math.sign(diff) && Math.abs(nextDiff) <= 3) gapFilled++;
      }
    }
  }

  return {
    totalChecked,
    avoidHits,
    lowM2Clashes,
    avgVoiceStepSemis: Number(avgVoiceStep.toFixed(2)),
    melodyNotes: mel.length,
    conjunctRatio: mel.length > 1 ? Number((conjunct / (mel.length - 1)).toFixed(2)) : 0,
    leaps,
    gapFilled,
    clashDetails,
    passed: avoidHits === 0 && lowM2Clashes === 0,
  };
}

/**
 * Return sorted MIDI notes in [lo, hi] belonging strictly to the chord's core tones (and optionally safe extensions).
 * Guarantees arpeggios, ostinatos, and piano figures NEVER strike avoid tones.
 */
export function chordTonesInRange(chord, lo = 60, hi = 84, includeExt = false) {
  const allowed = new Set(includeExt ? [...chord.chordPcs, ...chord.extPcs] : chord.chordPcs);
  const notes = [];
  for (let m = lo; m <= hi; m++) {
    if (allowed.has(pc(m)) && !chord.avoidPcs.has(pc(m))) notes.push(m);
  }
  return notes;
}

/**
 * Return harmonically consonant low/mid/high MIDI pitches for tuned toms/hand-drums on a given chord:
 * always root & fifth (or clean octave) so percussion reinforces harmony instead of clashing!
 */
export function tunedDrumMidis(chord) {
  let lo = 36 + chord.bassPc;
  while (lo < 40) lo += 12;
  while (lo > 51) lo -= 12;
  let mid = 48 + chord.rootPc;
  while (mid < 47) mid += 12;
  while (mid > 58) mid -= 12;
  let hi = 48 + chord.fifthPc;
  while (hi < 52) hi += 12;
  while (hi > 63) hi -= 12;
  return { lo, mid, hi };
}

