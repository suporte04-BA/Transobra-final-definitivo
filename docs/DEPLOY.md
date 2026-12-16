# Deploy

## 0. Antes de começar

1. Preencha todos os segredos — [`CONFIGURACAO.md`](CONFIGURACAO.md).
2. Decida se deseja sobrescrever a versão que hoje está em produção. O
   workflow do GitHub está manual por padrão exatamente para evitar isso.
3. O stack local (Evolution API/ngrok) está parado por decisão explícita.

## 1. Instalar ferramentas

```bash
npm install -g wrangler       # CLI da Cloudflare
wrangler login
wrangler whoami
```

## 2. Instalar dependências e validar

```bash
npm ci
npm run lint
npm run build
```

`npm run build` gera `dist/` (consumido por `[assets]` no `wrangler.toml`).

## 3. Configurar segredos do Worker

```bash
wrangler secret put GOOGLE_SCRIPT_URL
wrangler secret put GOOGLE_SCRIPT_API_KEY
wrangler secret put MAILEROO_API_KEY
wrangler secret put RESEND_API_KEY
wrangler secret put EVOLUTION_API_KEY
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
wrangler secret put SUPABASE_JWT_SECRET
```

## 4. Publicar

```bash
npm run deploy:worker     # npm run build && wrangler deploy
```

Ou via GitHub: **Actions → Deploy TransObra (Cloudflare Worker) → Run workflow**.
Para reativar deploy automático a cada push, descomente o bloco `push:` em
`.github/workflows/deploy.yml`.

> O Worker se chama `transobras` e a URL pública é
> `https://transobras.suporte04.workers.dev`.

## 5. Supabase

```bash
npm install -g supabase
supabase login
supabase link --project-ref mbcdbclosomqpfboyffj
```

Aplicar o schema (primeira instalação): cole `supabase/schema.sql` no SQL
Editor do projeto. Para evoluções, aplique os arquivos em ordem:

```
supabase/migration_v4.sql
supabase/migration_v5.sql
supabase/migration_v6.sql
supabase/migration_add_fotos.sql
supabase/migration_add_patrimonio.sql
supabase/migration_add_tipo_documento.sql
supabase/migration_anon_policies.sql
supabase/migrations/20260716_whatsapp_logs.sql
supabase/migrations/20260722_whatsapp_queue.sql
supabase/migrations/20260723_fix_assinaturas_table.sql
```

Edge Functions (as que hoje estão publicadas são `send-email`, `manage-users`,
`setup-admin`, `run-sql`, `run-migration`):

```bash
supabase functions deploy send-email --use-api
supabase functions deploy manage-users --use-api
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<valor>
```

## 6. E-mail (Google Apps Script)

1. Abra o Apps Script do projeto.
2. Substitua o código por `google-apps-script/Code.gs` (ou
   `GAS_CODE_UPDATE.js`, conforme a versão em uso).
3. Implantar → **New deployment** → tipo **Web app**, acesso **Anyone**.
4. Copie a URL e coloque em `wrangler secret put GOOGLE_SCRIPT_URL`.
5. Confira que a chave usada no script é a mesma de
   `wrangler secret put GOOGLE_SCRIPT_API_KEY`.

## 7. Stack local / WhatsApp (opcional)

```bash
cd evolution-api
cp .env.example .env      # preencher segredos
docker compose up -d
bash ../deploy/scripts/start-ngrok.sh   # ou start-transobras.sh
```

Para habilitar na inicialização do servidor, veja
[`OPERACOES.md`](OPERACOES.md) — hoje o auto-start está bloqueado.

## 8. Verificação

```bash
curl -s https://transobras.suporte04.workers.dev/api/health
curl -s https://transobras.suporte04.workers.dev/api/whatsapp/status
```

Resposta esperada de `/api/health`: `{"status":"ok","timestamp":"..."}`.

## Rollback

O bundle e os assets da versão atualmente em produção estão preservados em
`snapshot-producao/`. Em caso de problema, redeploy do commit anterior ou
restauração manual dos arquivos do snapshot.
