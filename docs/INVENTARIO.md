# Inventário do que está publicado

Data da coleta: **2026-12-16**.

## Cloudflare

- Account ID: `3b8a5aa418a5d7ae254ba675291f540c`
- Worker: `transobras`
- URL: `https://transobras.suporte04.workers.dev`
- `has_assets: true`, `has_modules: true`, compat date `2024-09-23`,
  flags `nodejs_compat`
- Última versão obtida via API:
  `GET /accounts/{acc}/workers/scripts/transobras` (multipart `index.js`,
  1.357.607 bytes) — salva em `snapshot-producao/worker-transobras.bundle.js`.
- Deployments visíveis via API; o mais recente em 2026-07-31.

### Rotas do Worker

`GET /api/health`, `/api/config`, `/api/dashboard`, `/api/whatsapp/status`,
`/api/whatsapp/qrcode`, `/api/whatsapp/pairing-code`, `/api/whatsapp/*`,
CRUD em `/api/ordens`, `/api/equipamentos`, `/api/contratos`,
`/api/comprovantes`, `/api/notas`, `/api/assinaturas`, `/api/edge/:func`,
`/api/users/*`. Qualquer outro caminho → SPA (`index.html`).

### Assets da SPA

48 chunks JavaScript + 1 CSS + favicon/icons/logo/_headers. Lista completa em
`snapshot-producao/MANIFEST.json`. Arquivos principais:

- `assets/index-BJK9gb4t.js` — 517.582 bytes
- `assets/index-D_TrlaQB.css` — 49.653 bytes
- `assets/chunk-Cyuzqnbw.js`, `preload-helper-zJ_50EbN.js`,
  `jsx-runtime-ByebIJFG.js`

## Supabase

- URL: `https://mbcdbclosomqpfboyffj.supabase.co`
- Tabelas confirmadas via REST (anon key):
  `assinaturas`, `comprovantes_entrega`, `contratos`, `email_logs`,
  `equipamentos`, `notas`, `ordens_servico`, `profiles`, `whatsapp_logs`,
  `whatsapp_queue`. A API do Worker também consulta `devolucoes`.
- `email_logs` continha 4.253 registros na coleta.
- Storage: nenhum bucket visível com a anon key (acesso restrito).

### Edge Functions

| Função | Status observado |
|---|---|
| `send-email` | publicada (500 sem corpo — aguardando payload) |
| `manage-users` | publicada (401 sem JWT) |
| `setup-admin` | publicada (401 sem JWT) |
| `run-sql` | publicada (401 sem JWT) |
| `run-migration` | publicada (401 sem JWT) |
| `get-dashboard-stats`, `processar-pdf`, `process-signature`, `send-daily-report` | fonte presente no repo, mas 404 no projeto (não publicadas) |

Código-fonte de todas está em `supabase/functions/`.

### Outro projeto citado nos scripts antigos

`rdmbayprbfqbjhfqcasp.supabase.co` aparece apenas no heartbeat legado
(`keepalive-supabase.sh`). O projeto **ativo** é `mbcdbclosomqpfboyffj`.
A versão consolidada do heartbeat usa `SUPABASE_URL` configurável.

## Evolution API

- Imagem `evoapicloud/evolution-api:v2.3.7`
- Instância: `transobras`
- Túnel: `https://president-unbundle-quill.ngrok-free.dev`
- Dependências: `redis:7.2-alpine`, `postgres:15-alpine`
- Volumes: `evolution_instances`, `evolution_redis`, `postgres_data`
- Estado: containers `Exited`, ngrok parado, auto-start bloqueado.

## Repositórios GitHub

| Repo | Situação |
|---|---|
| `suporte04-BA/industrialflow-crm` | público, branch `master`, 111 commits — fonte do CRM |
| `suporte04-BA/evolution-api-transobras` | **404** (não existe/no access) — reconstruído do servidor local |
| demais (`inventario-ti`, `controle-coletores`, `marcador-de-reuniao`, dashboards, `Teste-de-rede`) | sistemas separados, **fora do escopo** desta unificação |
