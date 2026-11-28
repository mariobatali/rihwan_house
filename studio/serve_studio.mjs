#!/usr/bin/env node
/**
 * Rihwan House — Side-by-Side A/B Studio Server
 *
 * Serves the zero-lag WebAudio A/B Studio (studio/ab_studio.html), candidate manifest
 * (studio/candidates_manifest.json), all rendered tracks (renders/*.mp3), and an optional
 * mounted promo video target with full HTTP 206 byte-range seeking.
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
  '.js':   'text/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
};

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

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const p = decodeURIComponent(url.pathname);

  if (p === '/' || p === '/index.html') {
    streamFileWithRanges(req, res, HTML_PATH);
    return;
  }
  if (p === '/manifest.json') {
    streamFileWithRanges(req, res, MANIFEST_PATH);
    return;
  }
  if (p === '/media/video.mp4' || p === '/media/trailer.mp4') {
    streamFileWithRanges(req, res, VIDEO_PATH);
    return;
  }
  if (p.startsWith('/media/music/')) {
    const base = path.basename(p);
    if (!/^[a-zA-Z0-9._-]+\.(mp3|wav)$/.test(base)) {
      res.writeHead(400);
      res.end('Bad filename');
      return;
    }
    streamFileWithRanges(req, res, path.join(RENDERS_DIR, base));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Rihwan House A/B Studio running at http://127.0.0.1:${PORT}/`);
  console.log(`  Renders:  ${RENDERS_DIR}`);
  console.log(`  Manifest: ${MANIFEST_PATH}`);
  console.log(`  Video:    ${VIDEO_PATH} (${fs.existsSync(VIDEO_PATH) ? 'OK' : 'OPTIONAL / NOT MOUNTED'})`);
});
