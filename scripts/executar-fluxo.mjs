/**
 * TransObra — execução guiada do fluxo completo (entrega + devolução)
 * ------------------------------------------------------------
 * Usa o contrato de teste CT-120, corrige os campos importados e
 * dispara as notificações WhatsApp respeitando o anti-spam.
 *
 * Uso: node scripts/executar-fluxo.mjs
 *      DRY_RUN=1 node scripts/executar-fluxo.mjs   (só simula)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SUPABASE = 'https://mbcdbclosomqpfboyffj.supabase.co';
const WORKER = 'https://transobras.suporte04.workers.dev';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1iY2RiY2xvc29tcXBmYm95ZmZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MDcxMTksImV4cCI6MjA5NzE4MzExOX0.iNh0wpvpblUGCAo3wOkNxelMTlLUe7RBoFlqPLjxXxE';
const DRY = process.env.DRY_RUN === '1';
const ANTI_SPAM_DELAY = 4000; // ms entre notificações (worker usa 3s entre números)

const report = { executado_em: new Date().toISOString(), dry_run: DRY, etapas: [], erros: [] };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (etapa, dados) => {
  report.etapas.push({ etapa, ...dados });
  console.log(`\n[${etapa}]`, JSON.stringify(dados).slice(0, 500));
};

async function rest(method, table, body, query = '') {
  const res = await fetch(`${SUPABASE}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

async function whatsapp(body) {
  if (DRY) return { status: 200, data: { dry_run: true } };
  const res = await fetch(`${WORKER}/api/whatsapp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

console.log('==========================================');
console.log(' TRANSOBRA — FLUXO COMPLETO CT-120');
console.log(DRY ? ' MODO SIMULAÇÃO' : ' MODO EXECUÇÃO REAL');
console.log('==========================================');

// --- Etapa 1: status do WhatsApp -----------------------------------------
const statusRes = await fetch(`${WORKER}/api/whatsapp/status`).then((r) => r.json());
log('1-status-whatsapp', statusRes);
if (!statusRes.connected && !DRY) {
  report.erros.push('WhatsApp desconectado — mensagens seriam enfileiradas');
}

// --- Etapa 2: ler e corrigir o contrato de teste --------------------------
const before = await rest('GET', 'contratos', null, '?id=eq.CT-120&select=*&limit=1');
const ct = Array.isArray(before.data) ? before.data[0] : null;
if (!ct) {
  report.erros.push('CT-120 não encontrado');
} else {
  log('2-contrato-antes', {
    id: ct.id, numero: ct.numero, telefone: ct.telefone,
    telefone_entrega: ct.telefone_entrega, assinado: ct.assinado,
  });

  const itensCorrigidos = (ct.itens || []).map((it) => ({
    ...it,
    data_locacao: String(it.data_locacao || '').replace('/22027', '/2026') || '12/12/2026',
    data_devolucao: it.data_devolucao || '10/01/2028',
  }));

  const patch = {
    numero: '1235/26',
    telefone: '(92) 99144-3678',
    telefone_entrega: '(92) 99144-3678',
    itens: itensCorrigidos,
    observacao: 'e novo',
    tipo_documento: 'entrega',
  };
  if (!DRY) {
    const upd = await rest('PATCH', 'contratos', patch, '?id=eq.CT-120');
    log('2b-correcao-importacao', { status: upd.status, numero: patch.numero, data_locacao: itensCorrigidos[0]?.data_locacao });
    if (upd.status >= 400) report.erros.push(`PATCH contratos falhou: ${upd.status}`);
  }
}

// --- Etapa 3: comprovante de entrega -------------------------------------
const compRes = await rest('GET', 'comprovantes_entrega', null,
  '?contrato=eq.CT-120&select=*&order=created_at.desc&limit=1');
const comp = Array.isArray(compRes.data) ? compRes.data[0] : null;
log('3-comprovante-entrega', comp ? { id: comp.id, data: comp.data, tipo: comp.tipo_documento } : compRes);

const contratoPayload = {
  id: 'CT-120',
  numero: '1235/26',
  cliente: 'Teste',
  cnpj: '30.652.566/0001-69',
  telefone: '(92) 99144-3678',
  telefoneEntrega: '(92) 99144-3678',
  inicio: '2026-12-25',
  fim: '2026-12-30',
  valorMensal: 30,
  equipamentos: ['maarico', 'macarico'],
};

// --- Etapa 4: mensagem 1 — novo contrato ---------------------------------
const msg1 = await whatsapp({
  tipo: 'contrato_criado',
  contrato_id: 'CT-120',
  contrato: contratoPayload,
});
log('4-whatsapp-contrato-criado', msg1);

await sleep(ANTI_SPAM_DELAY); // anti-spam entre notificações

// --- Etapa 5: mensagem 2 — finalização com assinatura + PDF ---------------
const pdfPath = path.join(ROOT, 'docs', 'comprovantes', 'comprovante-teste-CT-120.pdf');
const pdfBase64 = fs.existsSync(pdfPath) ? fs.readFileSync(pdfPath).toString('base64') : null;
const msg2 = await whatsapp({
  tipo: 'contrato_assinado',
  contrato_id: 'CT-120',
  comprovante_id: comp?.id || null,
  contrato: contratoPayload,
  comprovante: {
    locatario: 'Teste',
    cpf: '30.652.566/0001-69',
    total: 30,
    tipoDocumento: 'entrega',
    itens: ct?.itens || [],
  },
  signatario: {
    nome: 'Bruno Silva da Silva de Silva',
    cpf: '30.652.566/0001-69',
    data: new Date().toISOString(),
  },
  pdfBase64,
});
log('5-whatsapp-contrato-assinado', { status: msg2.status, data: msg2.data, pdfKb: pdfBase64 ? Math.round(pdfBase64.length / 1024) : 0 });

await sleep(ANTI_SPAM_DELAY); // anti-spam entre notificações

// --- Etapa 6: registrar devolução ----------------------------------------
const devolucao = {
  id: `DEV-FLOW-${Date.now()}`,
  numero: `DEV-${String(Date.now()).slice(-6)}`,
  contrato_id: 'CT-120',
  comprovante_id: comp?.id || null,
  locatario: 'Teste',
  data: new Date().toISOString().slice(0, 10),
  hora: new Date().toTimeString().slice(0, 5),
  itens: ct?.itens || [],
  signatarioNome: 'Bruno Silva da Silva de Silva',
  status: 'devolvido',
};
let savedDev = null;
if (!DRY) {
  const devRes = await rest('POST', 'devolucoes', devolucao);
  savedDev = { status: devRes.status, data: devRes.data };
  log('6-devolucao-registrada', savedDev);
  if (devRes.status >= 400) report.erros.push(`POST devolucoes falhou: ${devRes.status}`);
} else {
  log('6-devolucao-registrada', { dry_run: true, devolucao });
}

await sleep(ANTI_SPAM_DELAY);

// --- Etapa 7: mensagem 3 — devolução registrada ---------------------------
const msg3 = await whatsapp({
  tipo: 'devolucao_registrada',
  contrato_id: 'CT-120',
  comprovante_id: comp?.id || null,
  contrato: contratoPayload,
  comprovante: { locatario: 'Teste', tipoDocumento: 'devolucao' },
  signatario: { nome: 'Bruno Silva da Silva de Silva' },
});
log('7-whatsapp-devolucao', msg3);

// --- Etapa 8: evidências no Supabase -------------------------------------
if (!DRY) {
  await sleep(1500);
  const logs = await rest('GET', 'whatsapp_logs', null, '?contrato_id=eq.CT-120&select=*&order=created_at.desc&limit=20');
  const queue = await rest('GET', 'whatsapp_queue', null, '?contrato_id=eq.CT-120&select=id,tipo,status,created_at&order=created_at.desc&limit=20');
  log('8-evidencias', {
    whatsapp_logs: Array.isArray(logs.data) ? logs.data.length : 0,
    ultimos: Array.isArray(logs.data) ? logs.data.slice(0, 5).map((l) => ({ tipo: l.tipo, status: l.status, destinatario: l.destinatario })) : logs.data,
    fila: Array.isArray(queue.data) ? queue.data.map((q) => ({ tipo: q.tipo, status: q.status })) : queue.data,
  });
}

const outDir = path.join(ROOT, 'docs', 'relatorios');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'fluxo-CT-120.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log('\n==========================================');
console.log(` RELATÓRIO: ${outPath}`);
console.log(` ETAPAS: ${report.etapas.length} | ERROS: ${report.erros.length}`);
console.log('==========================================');
process.exit(report.erros.length ? 1 : 0);
