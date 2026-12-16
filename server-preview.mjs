/**
 * TransObra — servidor local de produção
 * ------------------------------------------------------------
 * Serve o SPA (dist/) e faz proxy de /api/* para o Cloudflare Worker.
 * Assim o sistema funciona completo na LAN, sem depender do domínio público
 * para os arquivos estáticos.
 *
 * Uso:
 *   npm run build
 *   npm run serve                 # escuta 0.0.0.0:2999
 *   HOST=192.168.0.94 PORT=2999 npm run serve
 *   UPSTREAM=https://... npm run serve
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 2999);
const HOST = process.env.HOST || '0.0.0.0';
const UPSTREAM = (process.env.UPSTREAM || 'https://transobras.suporte04.workers.dev').replace(/\/$/, '');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
};

function send(res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, { 'Content-Length': buf.length, ...headers });
  res.end(buf);
}

function sendJson(res, status, obj) {
  send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8' });
}

async function proxyApi(req, res, url) {
  const target = `${UPSTREAM}${url.pathname}${url.search}`;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;

  const headers = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (!['host', 'connection', 'content-length', 'accept-encoding'].includes(key.toLowerCase())) {
      headers[key] = value;
    }
  }

  try {
    const upstream = await fetch(target, { method: req.method, headers, body, redirect: 'manual' });
    const outHeaders = {};
    for (const [key, value] of upstream.headers) {
      const lower = key.toLowerCase();
      if (['content-length', 'content-encoding', 'transfer-encoding', 'connection',
        'access-control-allow-origin'].includes(lower)) continue;
      outHeaders[key] = value;
    }
    send(res, upstream.status, Buffer.from(await upstream.arrayBuffer()), outHeaders);
  } catch (err) {
    sendJson(res, 502, { error: 'Upstream indisponível', detail: err.message, upstream: UPSTREAM });
  }
}

function serveStatic(req, res, url) {
  let decoded;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    return sendJson(res, 400, { error: 'URL inválida' });
  }
  if (decoded.includes('\0')) return sendJson(res, 400, { error: 'URL inválida' });

  let filePath = path.resolve(DIST, `.${decoded}`);
  if (filePath !== DIST && !filePath.startsWith(DIST + path.sep)) {
    return sendJson(res, 403, { error: 'Acesso negado' });
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html'); // SPA fallback
  }
  if (!fs.existsSync(filePath)) {
    return sendJson(res, 503, { error: 'Build ausente — rode npm run build' });
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  if (url.pathname.startsWith('/assets/')) {
    headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  } else {
    headers['Cache-Control'] = 'no-cache';
  }
  const body = fs.readFileSync(filePath);
  send(res, 200, req.method === 'HEAD' ? Buffer.alloc(0) : body, headers);
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let status = 200;
  const originalWriteHead = res.writeHead.bind(res);
  res.writeHead = (code, ...args) => {
    status = code;
    return originalWriteHead(code, ...args);
  };
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (url.pathname === '/__local/health') {
      return sendJson(res, 200, {
        status: 'ok',
        service: 'transobra-preview',
        upstream: UPSTREAM,
        dist: fs.existsSync(path.join(DIST, 'index.html')),
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname.startsWith('/api/')) {
      await proxyApi(req, res, url);
      return;
    }
    serveStatic(req, res, url);
  } catch (err) {
    status = 500;
    sendJson(res, 500, { error: 'Erro interno', detail: err.message });
  } finally {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} -> ${status} (${Date.now() - started}ms)`);
  }
});

server.on('error', (err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const interfaces = os.networkInterfaces();
  const ips = Object.values(interfaces)
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
  console.log('==========================================');
  console.log('  TRANSOBRA — servidor local ATIVO');
  console.log('==========================================');
  console.log(`  Local:    http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  LAN:      http://${ip}:${PORT}`);
  console.log(`  Upstream: ${UPSTREAM}`);
  console.log(`  Assets:   ${DIST}`);
  console.log('  Ctrl+C para parar');
  console.log('==========================================');
});
