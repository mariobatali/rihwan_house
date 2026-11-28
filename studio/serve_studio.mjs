#!/usr/bin/env node
/**
 * Rihwan House — Side-by-Side A/B Studio Server
 *
 * Serves the zero-lag WebAudio A/B Studio (studio/ab_studio.html), live-merged candidate
 * manifest (studio/candidates_manifest.json + handoff_claude/ + Claude outputs/), all
 * rendered tracks (renders/*.mp3, handoff_claude/audio/*, Claude outputs/*), and an
 * optional mounted promo video target with full HTTP 206 byte-range seeking.
 *
 * Usage:
 *   node studio/serve_studio.mjs [--port 4173] [--video <path/to/video.mp4>] [--renders <dir>]
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const STUDIO_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(STUDIO_DIR, '..');
const HTML_PATH = path.join(STUDIO_DIR, 'ab_studio.html');
const MANIFEST_PATH = path.join(STUDIO_DIR, 'candidates_manifest.json');

const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

const PORT = Number(getArg('--port', '4173'));
const RENDERS_DIR = path.resolve(getArg('--renders', path.join(REPO_ROOT, 'renders')));
const CLAUDE_HANDOFF_DIR = path.join(REPO_ROOT, 'handoff_claude');
const CLAUDE_MANIFEST_PATH = path.join(CLAUDE_HANDOFF_DIR, 'claude_candidates_manifest.json');
const CLAUDE_HANDOFF_AUDIO_DIR = path.join(CLAUDE_HANDOFF_DIR, 'audio');
const CLAUDE_OUTPUTS_DIR = path.join(REPO_ROOT, 'Claude outputs');

const cliVideo = getArg('--video', null);
const VIDEO_CANDIDATES = [
  ...(cliVideo ? [path.resolve(cliVideo)] : []),
  path.resolve(REPO_ROOT, '..', 'superdemon_all', 'promo', '5.0', 'superdemon_5.0_trailer_kinetic_1080p60.mp4'),
  'C:\\Users\\User\\Desktop\\agi_territory\\superdemon_all\\promo\\5.0\\superdemon_5.0_trailer_kinetic_1080p60.mp4',
];
const VIDEO_PATH = VIDEO_CANDIDATES.find(p => fs.existsSync(p)) ?? VIDEO_CANDIDATES[0];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4':  'video/mp4',
  '.mp3':  'audio/mpeg',
  '.wav':  'audio/wav',
  '.ogg':  'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a':  'audio/mp4',
  '.js':   'text/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
};

const AUDIO_EXT_RE = /\.(mp3|wav|ogg|flac|m4a)$/i;
const EXT_PRIORITY = { '.mp3': 3, '.m4a': 2, '.ogg': 2, '.flac': 1, '.wav': 0 };

function safeJsonRead(filePath, fallback = []) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`[manifest] Failed to parse ${filePath}:`, err.message);
    return fallback;
  }
}

function statSafe(filePath) {
  try {
    return fs.statSync(filePath);
  } catch {
    return null;
  }
}

function isInsideDir(baseDir, targetPath) {
  const rel = path.relative(path.resolve(baseDir), path.resolve(targetPath));
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function collectAudioFiles(dirPath, maxDepth = 2, depth = 0, relPrefix = '') {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  for (const ent of entries) {
    const abs = path.join(dirPath, ent.name);
    const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      if (depth < maxDepth) {
        results.push(...collectAudioFiles(abs, maxDepth, depth + 1, rel));
      }
    } else if (ent.isFile() && AUDIO_EXT_RE.test(ent.name)) {
      const st = statSafe(abs);
      if (st && st.size > 0) {
        results.push({
          absPath: abs,
          relPath: rel,
          name: ent.name,
          ext: path.extname(ent.name).toLowerCase(),
          mtimeMs: Math.round(st.mtimeMs),
          size: st.size,
        });
      }
    }
  }
  return results;
}

function canonicalClaudeInfo(fileName) {
  const stem = fileName.replace(AUDIO_EXT_RE, '');
  const m = /^(?:candidate_)?(cl\d+)(?:[_\-\s]+(.*))?$/i.exec(stem);
  if (m) {
    const id = m[1].toLowerCase();
    const badge = m[1].toUpperCase();
    const rest = (m[2] || '').trim();
    const prettyRest = rest
      ? rest.replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
      : badge;
    return { id, badge, title: prettyRest, isNumberedClaude: true };
  }
  const slug = stem.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const pretty = stem.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const shortBadge = stem.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'CL';
  return {
    id: `cl_scan_${slug || 'track'}`,
    badge: `CL·${shortBadge}`,
    title: pretty || fileName,
    isNumberedClaude: false,
  };
}

/**
 * Fast pure-Node 120-point RMS waveform + Bastion swing extractor for 16-bit PCM WAV files.
 * Returns null if not a standard PCM WAV (browser will compute waveform on decode).
 */
function analyzeWavQuick(wavPath, numBins = 120) {
  try {
    const buf = fs.readFileSync(wavPath);
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
      return null;
    }
    let offset = 12;
    let audioFmt = 0;
    let channels = 0;
    let sampleRate = 0;
    let bitsPerSample = 0;
    let dataOffset = -1;
    let dataSize = 0;

    while (offset + 8 <= buf.length) {
      const id = buf.toString('ascii', offset, offset + 4);
      const size = buf.readUInt32LE(offset + 4);
      const chunkStart = offset + 8;
      if (id === 'fmt ' && chunkStart + 16 <= buf.length) {
        audioFmt = buf.readUInt16LE(chunkStart);
        channels = buf.readUInt16LE(chunkStart + 2);
        sampleRate = buf.readUInt32LE(chunkStart + 4);
        bitsPerSample = buf.readUInt16LE(chunkStart + 14);
      } else if (id === 'data') {
        dataOffset = chunkStart;
        dataSize = Math.min(size, buf.length - chunkStart);
        break;
      }
      offset = chunkStart + size + (size % 2);
    }

    if (audioFmt !== 1 || bitsPerSample !== 16 || channels < 1 || sampleRate < 8000 || dataOffset < 0) {
      return null;
    }

    const bytesPerFrame = channels * 2;
    const totalFrames = Math.floor(dataSize / bytesPerFrame);
    if (totalFrames < numBins) return null;
    const dur = Number((totalFrames / sampleRate).toFixed(2));
    const framesPerBin = totalFrames / numBins;
    const stride = Math.max(1, Math.floor(framesPerBin / 256));

    const rmsBins = new Array(numBins).fill(0);
    let maxRms = 1e-6;
    for (let b = 0; b < numBins; b++) {
      const f0 = Math.floor(b * framesPerBin);
      const f1 = Math.min(totalFrames, Math.floor((b + 1) * framesPerBin));
      let sumSq = 0;
      let count = 0;
      for (let f = f0; f < f1; f += stride) {
        const pos = dataOffset + f * bytesPerFrame;
        let mono = 0;
        for (let ch = 0; ch < channels; ch++) {
          mono += buf.readInt16LE(pos + ch * 2) / 32768;
        }
        mono /= channels;
        sumSq += mono * mono;
        count++;
      }
      const r = count > 0 ? Math.sqrt(sumSq / count) : 0;
      rmsBins[b] = r;
      if (r > maxRms) maxRms = r;
    }

    const wave = rmsBins.map(r => Number((r / maxRms).toFixed(3)));

    // Compute Bastion swing (Act III 17.5..28.0s vs Dark Bastion 13.8..16.8s)
    const meanRangeRms = (t0, t1) => {
      const b0 = Math.max(0, Math.floor((t0 / dur) * numBins));
      const b1 = Math.min(numBins, Math.ceil((t1 / dur) * numBins));
      if (b1 <= b0) return 1e-5;
      let s = 0;
      for (let i = b0; i < b1; i++) s += rmsBins[i] * rmsBins[i];
      return Math.sqrt(s / (b1 - b0));
    };
    let swingDb = 0;
    if (dur >= 28) {
      const act3 = meanRangeRms(17.5, 28.0);
      const bast = Math.max(1e-6, meanRangeRms(13.8, 16.8));
      swingDb = Number((20 * Math.log10(act3 / bast)).toFixed(1));
    }

    return { dur, wave, swingDb };
  } catch {
    return null;
  }
}

function encodeUrlPath(relPath) {
  return relPath.split('/').map(seg => encodeURIComponent(seg)).join('/');
}

/**
 * Dynamically merges:
 *   1. studio/candidates_manifest.json (base tracks)
 *   2. handoff_claude/claude_candidates_manifest.json (Claude manifest tracks)
 *   3. Live directory scan of handoff_claude/audio/, Claude outputs/, and renders/candidate_cl*
 */
function buildMergedManifest() {
  const baseRaw = safeJsonRead(MANIFEST_PATH, []);
  const claudeManifestRaw = safeJsonRead(CLAUDE_MANIFEST_PATH, []);

  // Also pick up any extra *claude*manifest*.json files placed in handoff_claude/ or Claude outputs/
  const extraClaudeManifests = [];
  for (const dir of [CLAUDE_HANDOFF_DIR, CLAUDE_OUTPUTS_DIR]) {
    if (!fs.existsSync(dir)) continue;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!ent.isFile() || !ent.name.toLowerCase().endsWith('.json')) continue;
      const abs = path.join(dir, ent.name);
      if (path.resolve(abs) === path.resolve(CLAUDE_MANIFEST_PATH)) continue;
      if (/manifest/i.test(ent.name)) {
        const parsed = safeJsonRead(abs, []);
        if (Array.isArray(parsed)) extraClaudeManifests.push(...parsed);
      }
    }
  }
  const allClaudeManifestEntries = [...claudeManifestRaw, ...extraClaudeManifests];

  // Scan audio files in Claude directories (and renders/candidate_cl*)
  const handoffFiles = collectAudioFiles(CLAUDE_HANDOFF_AUDIO_DIR, 2).map(f => ({
    ...f,
    sourceDir: 'handoff_claude/audio',
    audioUrl: `/media/claude-handoff/${encodeUrlPath(f.relPath)}`,
  }));
  const claudeOutFiles = collectAudioFiles(CLAUDE_OUTPUTS_DIR, 2).map(f => ({
    ...f,
    sourceDir: 'Claude outputs',
    audioUrl: `/media/claude-outputs/${encodeUrlPath(f.relPath)}`,
  }));
  const rendersClaudeFiles = collectAudioFiles(RENDERS_DIR, 0)
    .filter(f => /^candidate_cl\d+\.(mp3|wav)$/i.test(f.name))
    .map(f => ({
      ...f,
      sourceDir: 'renders',
      audioUrl: `/media/music/${encodeUrlPath(f.name)}`,
    }));

  // Index scanned Claude audio by canonical ID, keeping best audio format (.mp3 > .wav) + optional .wav path for quick waveform analysis
  const scannedById = new Map();
  const allScanned = [...rendersClaudeFiles, ...handoffFiles, ...claudeOutFiles];
  for (const f of allScanned) {
    const info = canonicalClaudeInfo(f.name);
    const existing = scannedById.get(info.id);
    if (!existing) {
      scannedById.set(info.id, {
        info,
        best: f,
        wavPath: f.ext === '.wav' ? f.absPath : null,
        sources: new Set([f.sourceDir]),
      });
    } else {
      existing.sources.add(f.sourceDir);
      if (f.ext === '.wav' && !existing.wavPath) existing.wavPath = f.absPath;
      const curPri = EXT_PRIORITY[existing.best.ext] ?? -1;
      const newPri = EXT_PRIORITY[f.ext] ?? -1;
      // Prefer higher-priority format (mp3 over wav), or newer mtime on tie
      if (newPri > curPri || (newPri === curPri && f.mtimeMs > existing.best.mtimeMs)) {
        existing.best = f;
      }
      // Prefer descriptive title from handoff/Claude outputs over bare "candidate_cl10"
      if (existing.info.title === existing.info.badge && info.title !== info.badge) {
        existing.info.title = info.title;
      }
    }
  }

  // Build base list (skip any stale cl* duplicates if claude manifest will provide fresher data)
  const claudeManifestById = new Map();
  for (const c of allClaudeManifestEntries) {
    if (!c || !c.id) continue;
    claudeManifestById.set(String(c.id).toLowerCase(), c);
  }

  const baseCandidates = [];
  const seenIds = new Set();
  for (const c of baseRaw) {
    if (!c || !c.id) continue;
    const key = String(c.id).toLowerCase();
    if (claudeManifestById.has(key)) continue; // Let live Claude manifest supply authoritative entry
    const st = c.file ? statSafe(path.join(RENDERS_DIR, c.file)) : null;
    baseCandidates.push({
      ...c,
      source: c.source || 'studio',
      audioUrl: c.audioUrl || `/media/music/${encodeURIComponent(c.file)}`,
      mtimeMs: st ? Math.round(st.mtimeMs) : 0,
    });
    seenIds.add(key);
  }

  // Resolve Claude manifest entries
  const claudeFromManifest = [];
  for (const c of allClaudeManifestEntries) {
    if (!c || !c.id) continue;
    const key = String(c.id).toLowerCase();
    if (seenIds.has(key)) continue;

    let audioUrl = c.file ? `/media/music/${encodeURIComponent(c.file)}` : null;
    let mtimeMs = 0;
    const renderPath = c.file ? path.join(RENDERS_DIR, c.file) : null;
    const renderStat = renderPath ? statSafe(renderPath) : null;
    const scanned = scannedById.get(key);

    if (renderStat && (!scanned || renderStat.mtimeMs >= scanned.best.mtimeMs - 1000)) {
      mtimeMs = Math.round(renderStat.mtimeMs);
      audioUrl = `/media/music/${encodeURIComponent(c.file)}`;
    } else if (scanned) {
      audioUrl = scanned.best.audioUrl;
      mtimeMs = scanned.best.mtimeMs;
    } else if (renderStat) {
      mtimeMs = Math.round(renderStat.mtimeMs);
    }

    if (!audioUrl) continue;
    claudeFromManifest.push({
      ...c,
      source: 'claude-manifest',
      isClaude: true,
      audioUrl,
      mtimeMs,
    });
    seenIds.add(key);
  }

  // Add newly discovered audio files in Claude directories that aren't in any manifest yet
  const claudeFromDirScan = [];
  const sortedScanned = [...scannedById.entries()].sort((a, b) => b[1].best.mtimeMs - a[1].best.mtimeMs);
  for (const [key, item] of sortedScanned) {
    if (seenIds.has(key)) continue;
    const best = item.best;
    const wavAnalysis = item.wavPath ? analyzeWavQuick(item.wavPath) : null;
    const sizeMb = (best.size / (1024 * 1024)).toFixed(2);
    const dirsLabel = [...item.sources].join(' + ');
    claudeFromDirScan.push({
      id: key,
      badge: item.info.badge,
      title: item.info.title,
      group: 'Claude · Scanned',
      meta: `${best.ext.slice(1).toUpperCase()} · ${sizeMb} MB · ${best.sourceDir}`,
      desc: `Auto-discovered in ${dirsLabel}/${best.relPath}. Hit Rescan anytime new files are dropped in.`,
      file: best.name,
      audioUrl: best.audioUrl,
      dur: wavAnalysis ? wavAnalysis.dur : 36.57,
      swingDb: wavAnalysis ? wavAnalysis.swingDb : 0,
      wave: wavAnalysis ? wavAnalysis.wave : [],
      source: 'claude-scan',
      isClaude: true,
      mtimeMs: best.mtimeMs,
    });
    seenIds.add(key);
  }

  // Order: keep newest studio group (first batch in candidates_manifest.json) at the top,
  // then newly scanned Claude files, then Claude manifest tracks, then the rest of the studio archive.
  const firstGroup = baseCandidates.length ? baseCandidates[0].group : null;
  const topStudio = firstGroup ? baseCandidates.filter(c => c.group === firstGroup) : [];
  const restStudio = firstGroup ? baseCandidates.filter(c => c.group !== firstGroup) : baseCandidates;

  const candidates = [
    ...topStudio,
    ...claudeFromDirScan,
    ...claudeFromManifest,
    ...restStudio,
  ];

  const scannedDirs = [
    { name: 'renders', path: RENDERS_DIR, exists: fs.existsSync(RENDERS_DIR) },
    { name: 'handoff_claude', path: CLAUDE_HANDOFF_DIR, exists: fs.existsSync(CLAUDE_HANDOFF_DIR) },
    { name: 'handoff_claude/audio', path: CLAUDE_HANDOFF_AUDIO_DIR, exists: fs.existsSync(CLAUDE_HANDOFF_AUDIO_DIR) },
    { name: 'Claude outputs', path: CLAUDE_OUTPUTS_DIR, exists: fs.existsSync(CLAUDE_OUTPUTS_DIR) },
  ];

  return {
    candidates,
    stats: {
      total: candidates.length,
      studioTotal: baseCandidates.length,
      claudeTotal: claudeFromManifest.length + claudeFromDirScan.length,
      fromClaudeManifest: claudeFromManifest.length,
      fromClaudeDirScan: claudeFromDirScan.length,
      scannedDirs,
      timestamp: new Date().toISOString(),
    },
  };
}

function streamFileWithRanges(req, res, filePath) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end(`Not found: ${path.basename(filePath)}`);
    return;
  }
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
    if (start >= total || end < start) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  }
}

function sendJson(res, obj) {
  const payload = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': payload.length,
    'Cache-Control': 'no-cache',
  });
  res.end(payload);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  let p;
  try {
    p = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad URL encoding');
    return;
  }

  if (p === '/' || p === '/index.html') {
    streamFileWithRanges(req, res, HTML_PATH);
    return;
  }
  if (p === '/manifest.json') {
    const { candidates } = buildMergedManifest();
    sendJson(res, candidates);
    return;
  }
  if (p === '/api/rescan') {
    const result = buildMergedManifest();
    sendJson(res, result);
    return;
  }
  if (p === '/media/video.mp4' || p === '/media/trailer.mp4') {
    streamFileWithRanges(req, res, VIDEO_PATH);
    return;
  }
  if (p.startsWith('/media/music/')) {
    const base = path.basename(p);
    if (!AUDIO_EXT_RE.test(base) || base.includes('..') || base.includes('/') || base.includes('\\')) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Bad filename');
      return;
    }
    const candidatesPaths = [
      path.join(RENDERS_DIR, base),
      path.join(CLAUDE_HANDOFF_AUDIO_DIR, base),
      path.join(CLAUDE_OUTPUTS_DIR, base),
    ];
    const found = candidatesPaths.find(fp => fs.existsSync(fp)) ?? candidatesPaths[0];
    streamFileWithRanges(req, res, found);
    return;
  }
  if (p.startsWith('/media/claude-handoff/')) {
    const rel = p.slice('/media/claude-handoff/'.length);
    const target = path.resolve(CLAUDE_HANDOFF_AUDIO_DIR, rel);
    if (!isInsideDir(CLAUDE_HANDOFF_AUDIO_DIR, target) || !AUDIO_EXT_RE.test(target)) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Bad path');
      return;
    }
    streamFileWithRanges(req, res, target);
    return;
  }
  if (p.startsWith('/media/claude-outputs/')) {
    const rel = p.slice('/media/claude-outputs/'.length);
    const target = path.resolve(CLAUDE_OUTPUTS_DIR, rel);
    if (!isInsideDir(CLAUDE_OUTPUTS_DIR, target) || !AUDIO_EXT_RE.test(target)) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Bad path');
      return;
    }
    streamFileWithRanges(req, res, target);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  const { stats } = buildMergedManifest();
  console.log(`Rihwan House A/B Studio running at http://127.0.0.1:${PORT}/`);
  console.log(`  Renders:        ${RENDERS_DIR}`);
  console.log(`  Manifest:       ${MANIFEST_PATH}`);
  console.log(`  Claude Handoff: ${CLAUDE_HANDOFF_DIR} (${fs.existsSync(CLAUDE_HANDOFF_DIR) ? 'OK' : 'MISSING'})`);
  console.log(`  Claude Outputs: ${CLAUDE_OUTPUTS_DIR} (${fs.existsSync(CLAUDE_OUTPUTS_DIR) ? 'OK' : 'MISSING'})`);
  console.log(`  Video:          ${VIDEO_PATH} (${fs.existsSync(VIDEO_PATH) ? 'OK' : 'OPTIONAL / NOT MOUNTED'})`);
  console.log(`  Loaded:         ${stats.total} tracks (${stats.studioTotal} studio + ${stats.claudeTotal} Claude)`);
});
