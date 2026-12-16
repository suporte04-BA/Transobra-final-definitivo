# Configuração e segredos

**Nenhuma credencial real está neste repositório.** Todo valor sensível foi
substituído por placeholder. Configure novamente antes de qualquer deploy ou
reativação.

## 1. Frontend (Vite)

```bash
cp .env.example .env
```

| Variável | Valor | Observação |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://mbcdbclosomqpfboyffj.supabase.co` | opcional (fallback no código) |
| `VITE_SUPABASE_ANON_KEY` | anon key do projeto | pública por design; RLS protege os dados |

## 2. Worker — valores públicos (`wrangler.toml` `[vars]`)

Já preenchidos: `EMAIL_RECIPIENT`, `EMAIL_FROM`, `MAILEROO_FROM`,
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `EVOLUTION_API_URL`,
`EVOLUTION_INSTANCE`, `WHATSAPP_ENABLED`.

Ajuste `EVOLUTION_API_URL` se o domínio do túnel mudar.

## 3. Worker — segredos

Em produção, configure um por um:

```bash
wrangler secret put GOOGLE_SCRIPT_URL        # URL /macros/s/<ID>/exec
wrangler secret put GOOGLE_SCRIPT_API_KEY    # deve casar com GAS_CODE_UPDATE.js
wrangler secret put MAILEROO_API_KEY
wrangler secret put RESEND_API_KEY
wrangler secret put EVOLUTION_API_KEY        # = AUTHENTICATION_API_KEY do .env local
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
wrangler secret put SUPABASE_JWT_SECRET      # se usado pelas Edge Functions
```

Para desenvolvimento local:

```bash
cp .dev.vars.example .dev.vars
npx wrangler dev
```

Listar segredos configurados: `wrangler secret list`.

> Se `GOOGLE_SCRIPT_URL`/`API_KEY` não estiverem definidos, o Worker tenta
> Maileroo e depois Resend. Sem nenhum dos três, o envio de e-mail falha.

## 4. Google Apps Script

- Código em `google-apps-script/Code.gs` e `GAS_CODE_UPDATE.js`.
- `GOOGLE_SCRIPT_API_KEY` no Worker deve ser **idêntico** ao `API_KEY` usado
  no Apps Script. Nos arquivos versionados o valor aparece como
  `<GOOGLE_SCRIPT_API_KEY>` — substitua antes de implantar.
- Em ambiente novo, gere um valor aleatório (`openssl rand -hex 16`) e,
  preferencialmente, mova o valor do script para
  `PropertiesService.getScriptProperties()`.
- O Apps Script é o único provedor que suporta imagens inline (`cid:`) nos
  e-mails de comprovante.

## 5. Evolution API (`evolution-api/.env`)

```bash
cd evolution-api
cp .env.example .env
```

Preencha obrigatoriamente:

- `AUTHENTICATION_API_KEY` — gere com `openssl rand -hex 32`
- `DATABASE_CONNECTION_URI` / `DATABASE_URL` — com usuário e senha reais
- `CACHE_REDIS_URI` — senha do Redis, se houver
- `POSTGRES_PASSWORD` — a mesma usada nas URIs acima

Valores não sensíveis (já corretos no exemplo): portas, `evolution_db`,
prefixo `evolution`, `CONFIG_SESSION_PHONE_CLIENT=TransObra CRM`, `QRCODE_LIMIT=30`.

```bash
# gerar chave da API
openssl rand -hex 32
```

## 6. ngrok

```bash
mkdir -p ~/.config/ngrok
cp deploy/ngrok/ngrok.yml.example ~/.config/ngrok/ngrok.yml
# edite authtoken e, se necessário, o hostname
chmod 600 ~/.config/ngrok/ngrok.yml
```

Por padrão os scripts usam `president-unbundle-quill.ngrok-free.dev`. Para
outro domínio: `export NGROK_DOMAIN=seu-dominio.ngrok-free.dev`.

## 7. Cron (heartbeat do Supabase)

```cron
*/5 * * * * /home/transobra/transobras-plataforma-completa/deploy/scripts/keepalive-watchdog.sh
0 6,18 * * * /home/transobra/transobras-plataforma-completa/deploy/scripts/keepalive-supabase.sh
```

As variáveis `SUPABASE_URL` e `SUPABASE_ANON_KEY` podem vir do `.env` da raiz
ou do ambiente do cron.

## 8. GitHub Actions (segredos do repositório)

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

O workflow é `workflow_dispatch` (manual) para não sobrescrever a versão de
produção. Veja [`DEPLOY.md`](DEPLOY.md).
