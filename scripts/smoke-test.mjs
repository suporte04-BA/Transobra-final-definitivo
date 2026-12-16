/**
 * TransObra — teste de fumaça ponta a ponta
 * Uso: BASE_URL=http://192.168.0.94:2999 npm run test:smoke
 */
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:2999').replace(/\/$/, '');
const TIMEOUT = Number(process.env.TIMEOUT_MS || 30000);

let passed = 0;
let failed = 0;

async function request(name, path, check, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: options.method || 'GET',
      headers: options.headers || {},
      body: options.body,
      redirect: 'manual',
      signal: controller.signal,
    });
    const text = await res.text();
    const result = check(res, text);
    if (result.ok) {
      passed++;
      console.log(`  PASS  ${name} (HTTP ${res.status}, ${text.length} bytes)`);
    } else {
      failed++;
      console.log(`  FAIL  ${name}: ${result.detail} (HTTP ${res.status})`);
      console.log(`        corpo: ${text.slice(0, 200)}`);
    }
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name}: ${err.message}`);
  } finally {
    clearTimeout(timer);
  }
}

const isJson = (res) => (res.headers.get('content-type') || '').includes('json');
const okStatus = (status) => (res, text) => ({ ok: res.status === status, detail: `esperado HTTP ${status}` });

console.log('==========================================');
console.log(`  TRANSOBRA — SMOKE TEST`);
console.log(`  Base: ${BASE}`);
console.log(`  ${new Date().toISOString()}`);
console.log('==========================================');

await request('Servidor local (/__local/health)', '/__local/health', (res, text) => {
  try {
    const d = JSON.parse(text);
    return {
      ok: res.status === 200 && d.status === 'ok' && d.dist === true,
      detail: `dist=${d.dist}, upstream=${d.upstream}`,
    };
  } catch (e) { return { ok: false, detail: e.message }; }
});

await request('SPA (index.html)', '/', (res, text) => ({
  ok: res.status === 200 && text.includes('id="root"'), detail: 'sem <div id="root">',
}));

await request('SPA fallback (/rota/inexistente)', '/rota/inexistente', (res, text) => ({
  ok: res.status === 200 && text.includes('id="root"'), detail: 'fallback não serviu index.html',
}));

// Descobre o nome real do bundle a partir do index.html servido (o hash muda
// entre o build local e a versão publicada na Cloudflare).
let mainAsset = null;
try {
  const html = await fetch(BASE).then((r) => r.text());
  mainAsset = html.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1] || null;
} catch { /* o teste abaixo reportará a falha */ }

if (!mainAsset) {
  failed++;
  console.log('  FAIL  Descoberta do asset principal: index.html sem /assets/index-*.js');
} else {
  await request(`Asset JS principal (${mainAsset})`, mainAsset, (res, text) => ({
    ok: res.status === 200 && text.length > 10000
      && (res.headers.get('content-type') || '').includes('javascript'),
    detail: `content-type=${res.headers.get('content-type')}, bytes=${text.length}`,
  }));
}

await request('HEAD /', '/', okStatus(200), { method: 'HEAD' });

await request('API /api/health (proxy)', '/api/health', (res, text) => {
  try {
    const d = JSON.parse(text);
    return { ok: res.status === 200 && d.status === 'ok', detail: text.slice(0, 120) };
  } catch (e) { return { ok: false, detail: e.message }; }
});

await request('API /api/config (proxy)', '/api/config', (res, text) => ({
  ok: res.status === 200 && isJson(res) && text.includes('emailRecipient'), detail: text.slice(0, 120),
}));

await request('API /api/dashboard (proxy + Supabase)', '/api/dashboard', (res, text) => {
  try {
    const d = JSON.parse(text);
    return { ok: res.status === 200 && !!d.metricas, detail: 'sem metricas' };
  } catch (e) { return { ok: false, detail: e.message }; }
});

await request('API /api/whatsapp/status', '/api/whatsapp/status', (res, text) => ({
  ok: res.status === 200 && isJson(res), detail: text.slice(0, 160),
}));

await request('API /api/whatsapp/instance', '/api/whatsapp/instance', (res, text) => ({
  ok: res.status === 200 && isJson(res), detail: text.slice(0, 160),
}));

await request('API /api/whatsapp/queue/count', '/api/whatsapp/queue/count', (res, text) => ({
  ok: res.status === 200 && isJson(res), detail: text.slice(0, 120),
}));

console.log('==========================================');
console.log(`  RESULTADO: ${passed} PASS / ${failed} FAIL`);
console.log('==========================================');
process.exit(failed === 0 ? 0 : 1);
