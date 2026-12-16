# Arquitetura do sistema TransObra

## Visão geral

O sistema é uma SPA React servida por um **Cloudflare Worker** com assets
estáticos. O mesmo Worker expõe `/api/*`, que faz proxy para o Supabase e para
a Evolution API de WhatsApp.

```
                         ┌──────────────────────────────┐
   Browser ── HTTPS ───▶ │ Cloudflare Worker (transobras)│
                         │  • assets: dist/ (SPA)       │
                         │  • /api/*: backend           │
                         └───────┬──────────────┬───────┘
                                 │              │
                 Supabase REST   │              │  HTTPS + apikey
                 Auth / Edge Fn  │              │  (ngrok-skip-browser-warning)
                                 ▼              ▼
                 ┌──────────────────────┐   ┌─────────────────────────┐
                 │ Supabase            │   │ Evolution API v2.3.7     │
                 │ mbcdbclosomqpfboyffj │   │ Docker (evolution_api)  │
                 │ • PostgreSQL/RLS    │   │ • Redis                 │
                 │ • Auth              │   │ • PostgreSQL            │
                 │ • Edge Functions    │   │ • instância "transobras"│
                 └──────────────────────┘   └───────────┬─────────────┘
                                                        │ túnel HTTPS
                                              president-unbundle-quill
                                                    .ngrok-free.dev
```

## Componentes e Responsabilidades

### 1. Frontend (`src/`)

React 19 + Vite 8 + Tailwind 3, React Query, Recharts, Lucide, Sonner.

- Páginas: Dashboard, Ordens de Serviço, Equipamentos, Contratos,
  Comprovantes, Documentos, Usuários, Perfil, Histórico.
- Acesso ao Supabase é feito diretamente pelo browser com a **anon key**
  (`src/lib/supabase.js`), protegido por RLS.
- PDFs: `html2pdf.js`, `pdf-lib`, `pdfjs-dist` (importação de PDF com IA).
- Configuração runtime vem de `/api/config` com fallback para os defaults.

### 2. Worker (`src/worker/index.js`)

Entrada: `wrangler.toml` → `main = "src/worker/index.js"`.

Responsabilidades:

- Servir os assets estáticos (`[assets] directory = "dist"`).
- Proxy REST/Auth para Supabase com a anon key; operações administrativas
  usam `SUPABASE_SERVICE_ROLE_KEY` quando disponível.
- Endpoints:

| Endpoint | Método | Função |
|---|---|---|
| `/api/health` | GET | healthcheck |
| `/api/config` | GET | config pública de e-mail/Supabase |
| `/api/dashboard` | GET | métricas consolidadas |
| `/api/ordens*`, `/api/equipamentos*`, `/api/contratos*`, `/api/comprovantes*`, `/api/notas*` | GET/POST/PUT/DELETE | CRUD via Supabase |
| `/api/assinaturas` | POST | grava assinatura |
| `/api/edge/:func` | POST | chama Edge Function do Supabase |
| `/api/users/*` | GET/POST/PATCH/DELETE | gestão de usuários (admin) |
| `/api/whatsapp/*` | GET/POST | status, QR, pairing, criar/deletar/reiniciar instância, envio |

- CORS restrito a origens conhecidas + headers de segurança.
- E-mail com cadeia de fallback: **Google Apps Script → Maileroo → Resend**,
  com rate limit e deduplicação por idempotency key.
- WhatsApp com retry, delay anti-spam e log no Supabase
  (`whatsapp_logs`, `whatsapp_queue`).

### 3. Supabase

- Banco PostgreSQL com RLS; schema e migrations versionados em `supabase/`.
- Edge Functions em `supabase/functions/` (deployadas: `send-email`,
  `manage-users`, `setup-admin`, `run-sql`, `run-migration`).
- Projeto ativo: `mbcdbclosomqpfboyffj`.
- Heartbeat externo evita pausa por inatividade no plano free
  (`deploy/scripts/keepalive-supabase.sh`).

### 4. Evolution API + túnel

- Evolution API v2.3.7 em Docker, porta local `8080`.
- Depende de Redis (cache) e PostgreSQL (persistência das instâncias).
- O Worker acessa via URL pública do ngrok porque não enxerga `localhost`.
- A chave `AUTHENTICATION_API_KEY` do `.env` local deve ser igual ao secret
  `EVOLUTION_API_KEY` do Worker.

## Fluxo: assinatura de contrato → notificação

1. Usuário assina na SPA (canvas/upload) → `/api/assinaturas` ou tabela
   `assinaturas`.
2. Worker gera PDF com `pdf-lib` (fotos + assinatura).
3. Envia e-mail pela cadeia de fallback; em paralelo envia WhatsApp via
   Evolution API usando `sendText`/`sendDocument`.
4. Resultado é registrado em `email_logs` e `whatsapp_logs`; falhas entram na
   fila `whatsapp_queue`.

## Variáveis por camada

| Camada | Configuração | Arquivo |
|---|---|---|
| Browser | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | `.env` / `.env.example` |
| Worker (público) | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `EVOLUTION_API_URL`, `EVOLUTION_INSTANCE`, e-mails | `wrangler.toml` `[vars]` |
| Worker (segredo) | `GOOGLE_SCRIPT_URL`, `GOOGLE_SCRIPT_API_KEY`, `MAILEROO_API_KEY`, `RESEND_API_KEY`, `EVOLUTION_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | `wrangler secret` / `.dev.vars` |
| Evolution API | `AUTHENTICATION_API_KEY`, senhas, URIs | `evolution-api/.env` |
| ngrok | `authtoken`, domínio | `~/.config/ngrok/ngrok.yml` |
