'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = parseInt(process.env.PORT || '8080', 10) || 8080;
const VIDEO_EXT_RE = /\.(mp4|mov|avi|webm|mkv|m4v|3gp|wmv|flv)(\?|$)/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const BLOCKED_PREFIXES = [
  '/backend', '/android', '/scripts', '/functions', '/.git',
  '/.firebaserc', '/firestore.rules', '/storage.rules',
  '/firebase-blueprint.json', '/firebase.json', '/cloudrun_server.js', '/package.json',
];

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJson(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('payload_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (_) {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

function requireBearerAuth(req) {
  const h = String(req.headers.authorization || '');
  if (!h.startsWith('Bearer ') || h.slice(7).trim().length < 20) {
    return { ok: false, error: 'auth_required' };
  }
  return { ok: true, token: h.slice(7).trim() };
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // Health check (public)
  if (urlPath === '/health' || urlPath === '/healthz') {
    sendJson(res, 200, { ok: true, service: 'lobygo', videoAllowed: false });
    return;
  }

  // Protected API boundary: ALL /api/v1/* routes require Bearer token & block video!
  if (urlPath.startsWith('/api/v1/')) {
    const auth = requireBearerAuth(req);
    if (!auth.ok) {
      sendJson(res, 401, { ok: false, error: 'unauthorized', message: 'OTP doğrulanmış oturum gerekli.' });
      return;
    }

    if (urlPath === '/api/v1/video' || urlPath.startsWith('/api/v1/video/')) {
      sendJson(res, 403, { ok: false, error: 'video_disabled', message: 'Video yükleme ve paylaşımı tamamen kapalıdır.' });
      return;
    }

    if (req.method === 'POST' && (urlPath === '/api/v1/dm/photos' || urlPath === '/api/v1/media/validate')) {
      try {
        const body = await readJson(req);
        const mime = String(body.mime || '').toLowerCase();
        const filename = String(body.filename || '').toLowerCase();
        const url = String(body.url || body.dataUrl || '');
        if (mime.startsWith('video/') || VIDEO_EXT_RE.test(filename) || VIDEO_EXT_RE.test(url) || url.startsWith('data:video/')) {
          sendJson(res, 400, { ok: false, error: 'video_blocked', message: 'Video dosyaları kesinlikle kabul edilmez.' });
          return;
        }
        // Note: Full Firebase Admin SDK ID token + OTP verification runs on Cloud Functions / Blaze deployment.
        sendJson(res, 503, {
          ok: false,
          error: 'firebase_functions_not_deployed',
          message: 'Canlı doğrulama için Cloud Functions + Secret Manager kurulumu tamamlanmalıdır.',
        });
        return;
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message || 'bad_request' });
        return;
      }
    }

    sendJson(res, 404, { ok: false, error: 'not_found' });
    return;
  }

  let safeRel;
  try {
    safeRel = path.posix.normalize(decodeURIComponent(urlPath));
  } catch (_) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  if (safeRel === '/' || safeRel === '') safeRel = '/index.html';
  if (safeRel.includes('..') || BLOCKED_PREFIXES.some(p => safeRel === p || safeRel.startsWith(p + '/'))) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const filePath = path.join(ROOT, safeRel.slice(1));
  if (!filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      if (!path.extname(safeRel)) {
        const indexPath = path.join(ROOT, 'index.html');
        fs.readFile(indexPath, (readErr, buf) => {
          if (readErr) {
            res.writeHead(404);
            res.end('Not Found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-cache',
          });
          res.end(buf);
        });
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isDynamicConfig = safeRel === '/firebase-applet-config.json' || ext === '.html';
    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': isDynamicConfig ? 'no-store' : 'public, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LOBYGO Cloud Run server listening on 0.0.0.0:${PORT}`);
  });
}

module.exports = { server };
