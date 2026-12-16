/**
 * TransObra — teste profundo ponta a ponta
 * ------------------------------------------------------------
 * Cobre: servidor local, proxy, Worker, Supabase, Evolution API
 * local, túnel público e QR do WhatsApp.
 *
 * Uso:
 *   EVOLUTION_API_KEY=<chave> npm run test:deep
 *   BASE_URL=http://192.168.0.94:2999 EVOLUTION_API_KEY=<chave> npm run test:deep
 */
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:2999').replace(/\/$/, '');
const WORKER = (process.env.WORKER_URL || 'https://transobras.suporte04.workers.dev').replace(/\/$/, '');
const EVOLUTION = (process.env.EVOLUTION_URL || 'http://localhost:8080').replace(/\/$/, '');
const PUBLIC_EVOLUTION = (process.env.EVOLUTION_PUBLIC_URL || 'https://president-unbundle-quill.ngrok-free.dev').replace(/\/$/, '');
const SUPABASE = (process.env.SUPABASE_URL || 'https://mbcdbclosomqpfboyffj.supabase.co').replace(/\/$/, '');
const ANON = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1iY2RiY2xvc29tcXBmYm95ZmZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MDcxMTksImV4cCI6MjA5NzE4MzExOX0.iNh0wpvpblUGCAo3wOkNxelMTlLUe7RBoFlqPLjxXxE';
const KEY = process.env.EVOLUTION_API_KEY || '';

let pass = 0, fail = 0, skip = 0;

async function check(name, url, validate, options = {}) {
  if (options.skipIf && options.skipIf()) {
    skip++;
    console.log(`  SKIP  ${name} (pré-requisito ausente)`);
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || 30000);
  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers: options.headers || {},
      body: options.body,
      signal: controller.signal,
      redirect: 'manual',
    });
    const text = await res.text();
    const r = validate(res, text);
    if (r.ok) { pass++; console.log(`  PASS  ${name}`); }
    else { fail++; console.log(`  FAIL  ${name}: ${r.detail} (HTTP ${res.status}) :: ${text.slice(0, 140)}`); }
  } catch (e) {
    fail++;
    console.log(`  FAIL  ${name}: ${e.message}`);
  } finally {
    clearTimeout(timer);
  }
}

const evoHeaders = { apikey: KEY, 'ngrok-skip-browser-warning': 'true' };
const jsonOk = (res, t) => ({ ok: res.status === 200 && (t.startsWith('{') || t.startsWith('[')), detail: 'JSON inválido' });

console.log('==========================================');
console.log(' TRANSOBRA — TESTE PROFUNDO');
console.log(` ${new Date().toISOString()}`);
console.log('==========================================');

console.log('\n[1] Servidor local e SPA');
await check('health local', `${BASE}/__local/health`, jsonOk);
await check('index.html', `${BASE}/`, (r, t) => ({ ok: r.status === 200 && t.includes('id="root"'), detail: 'sem root' }));
await check('SPA fallback', `${BASE}/ordens/XYZ`, (r, t) => ({ ok: r.status === 200 && t.includes('id="root"'), detail: 'sem fallback' }));
const html = await fetch(BASE).then((r) => r.text()).catch(() => '');
const asset = html.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1];
await check('bundle JS', `${BASE}${asset || '/assets/inexistente.js'}`, (r, t) => ({
  ok: r.status === 200 && t.length > 10000 && (r.headers.get('content-type') || '').includes('javascript'),
  detail: `bytes=${t.length}`,
}));

console.log('\n[2] Proxy /api (local -> Cloudflare)');
await check('GET /api/health via proxy', `${BASE}/api/health`, (r, t) => {
  try { return { ok: r.status === 200 && JSON.parse(t).status === 'ok', detail: t.slice(0, 100) }; }
  catch { return { ok: false, detail: 'JSON inválido' }; }
});
await check('GET /api/config via proxy', `${BASE}/api/config`, jsonOk);
await check('GET /api/dashboard via proxy', `${BASE}/api/dashboard`, (r, t) => {
  try { const d = JSON.parse(t); return { ok: r.status === 200 && !!d.metricas, detail: Object.keys(d).join(',') }; }
  catch { return { ok: false, detail: 'JSON inválido' }; }
});
await check('OPTIONS preflight', `${BASE}/api/health`, (r) => ({ ok: r.status === 204, detail: `HTTP ${r.status}` }), { method: 'OPTIONS', headers: { Origin: BASE } });

console.log('\n[3] Worker / WhatsApp');
await check('/api/whatsapp/status', `${WORKER}/api/whatsapp/status`, jsonOk);
await check('/api/whatsapp/instance', `${WORKER}/api/whatsapp/instance`, jsonOk);
await check('/api/whatsapp/connection-state', `${WORKER}/api/whatsapp/connection-state`, jsonOk);
await check('/api/whatsapp/qr', `${WORKER}/api/whatsapp/qr`, (r, t) => ({
  ok: r.status === 200 && t.includes('base64'), detail: t.slice(0, 100),
}));
await check('/api/whatsapp/queue/count', `${WORKER}/api/whatsapp/queue/count`, jsonOk);

console.log('\n[4] Evolution API local');
await check('fetchInstances (local)', `${EVOLUTION}/instance/fetchInstances`, jsonOk,
  { headers: evoHeaders, skipIf: () => !KEY });
await check('connectionState (local)', `${EVOLUTION}/instance/connectionState/transobras`, jsonOk,
  { headers: evoHeaders, skipIf: () => !KEY });

console.log('\n[5] Túnel público (ngrok)');
await check('fetchInstances (público)', `${PUBLIC_EVOLUTION}/instance/fetchInstances`, jsonOk,
  { headers: evoHeaders, skipIf: () => !KEY });

console.log('\n[6] Supabase / Edge Functions');
await check('REST equipamentos', `${SUPABASE}/rest/v1/equipamentos?select=id&limit=1`,
  (r, t) => ({ ok: r.status === 200 || r.status === 206, detail: t.slice(0, 80) }),
  { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } });
await check('Edge Function send-email (alcance)', `${SUPABASE}/functions/v1/send-email`,
  (r) => ({ ok: r.status < 500 || r.status === 500, detail: `HTTP ${r.status}` }),
  { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: '{}' });

console.log('\n==========================================');
console.log(` RESULTADO: ${pass} PASS / ${fail} FAIL / ${skip} SKIP`);
console.log('==========================================');
process.exit(fail === 0 ? 0 : 1);
