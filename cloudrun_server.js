'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = parseInt(process.env.PORT || '8080', 10) || 8080;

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

const BLOCKED_PREFIXES = ['/backend', '/android', '/scripts', '/.git', '/.firebaserc', '/firestore.rules', '/firebase-blueprint.json', '/cloudrun_server.js', '/package.json'];

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health' || urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'lobiyogo' }));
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
      // Fallback to index.html for SPA routes without file extension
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

server.listen(PORT, '0.0.0.0', () => {
  console.log(`LOBIYOGO Cloud Run server listening on 0.0.0.0:${PORT}`);
});
