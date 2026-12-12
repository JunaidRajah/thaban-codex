/**
 * server.js
 * Zero-dependency local HTTP server for the Thaban D&D Campaign Codex.
 * Usage: node server.js [port]
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PUBLIC_DIR = path.join(__dirname, 'public');
const CODEX_JS_PATH = path.join(PUBLIC_DIR, 'codex-data.js');
const BASE_PORT = parseInt(process.argv[2] || process.env.PORT || '3000', 10);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

let cachedCodexJson = null;

function loadCodexJson() {
  if (cachedCodexJson) return cachedCodexJson;
  const code = fs.readFileSync(CODEX_JS_PATH, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  cachedCodexJson = JSON.stringify(sandbox.window.THABAN_CODEX);
  return cachedCodexJson;
}

function createRequestHandler() {
  return (req, res) => {
    const reqUrl = (req.url || '/').split('?')[0];

    if (reqUrl === '/api/codex') {
      try {
        const json = loadCodexJson();
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache'
        });
        res.end(json);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Failed to load codex data', detail: err.message }));
      }
      return;
    }

    if (reqUrl === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ status: 'ok', service: 'thaban-codex' }));
      return;
    }

    const safePath = path.normalize(reqUrl === '/' ? '/index.html' : reqUrl).replace(/^(\.\.[/\\])+/, '');
    const fullPath = path.join(PUBLIC_DIR, safePath);

    if (!fullPath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.stat(fullPath, (err, stats) => {
      if (err || !stats.isFile()) {
        // Fallback to index.html for unknown routes
        const fallback = path.join(PUBLIC_DIR, 'index.html');
        fs.readFile(fallback, (fbErr, data) => {
          if (fbErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not found');
            return;
          }
          res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
          res.end(data);
        });
        return;
      }

      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      fs.createReadStream(fullPath).pipe(res);
    });
  };
}

function startServer(port, maxAttempts = 10) {
  const server = http.createServer(createRequestHandler());

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && maxAttempts > 1) {
      console.warn(`Port ${port} is busy, trying ${port + 1}...`);
      startServer(port + 1, maxAttempts - 1);
    } else {
      console.error('Server failed to start:', err);
      process.exit(1);
    }
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`\n==================================================`);
    console.log(`  THABAN — City of the Eternal Horizon (DM Codex)`);
    console.log(`  Local Webapp Running at: http://localhost:${port}`);
    console.log(`  API JSON Endpoint:       http://localhost:${port}/api/codex`);
    console.log(`  Press Ctrl+C to stop.`);
    console.log(`==================================================\n`);
  });
}

startServer(BASE_PORT);

