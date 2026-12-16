# Evolution API — TransObra

Instância WhatsApp que atende o CRM. É um serviço **local** (Docker) exposto à
internet por um túnel HTTPS (ngrok); o Cloudflare Worker conversa com ela por
`EVOLUTION_API_URL`.

## Componentes

| Serviço | Container | Imagem | Porta |
|---|---|---|---|
| API | `evolution_api` | `evoapicloud/evolution-api:v2.3.7` | `8080` |
| Cache | `evolution_redis` | `redis:7.2-alpine` | interna `6379` |
| Banco | `evolution_postgres` | `postgres:15-alpine` | interna `5432` |

Volumes: `evolution_instances`, `evolution_redis`, `postgres_data`.

## Subir

```bash
cd evolution-api
cp .env.example .env      # preencha os <...>
docker compose up -d
curl -s http://localhost:8080/instance/fetchInstances \
  -H "apikey: $AUTHENTICATION_API_KEY"
```

> **`restart: "no"` é intencional.** O sistema foi deixado explicitamente sem
> auto-start no servidor. Para habilitar na inicialização, troque para
> `restart: unless-stopped` e remova o arquivo de bloqueio
> `~/.transobras-service.disabled` (veja `docs/OPERACOES.md`).

## Túnel

O Worker não acessa `localhost`. Use `deploy/scripts/start-ngrok.sh` com um
`ngrok.yml` contendo seu authtoken (modelo em `deploy/ngrok/ngrok.yml.example`).
O domínio padrão usado em produção é
`https://president-unbundle-quill.ngrok-free.dev`.

## Integração com o Worker

O módulo `src/worker/whatsapp.js` usa:

- `EVOLUTION_API_URL` — URL pública do túnel
- `EVOLUTION_INSTANCE` — nome da instância (`transobras`)
- `EVOLUTION_API_KEY` — secret do Worker, igual a `AUTHENTICATION_API_KEY`
- header extra `ngrok-skip-browser-warning: true` (plano free do ngrok)

Endpoints consumidos: `fetchInstances`, `connectionState`, `qrcode`,
`pairingCode`, `instance/create`, `instance/delete`, `instance/restart`,
`instance/connect`, `sendText`, `sendDocument`.

## Estado atual

Em 2026-12-16 os containers estavam **parados** e o túnel **inativo**, por
decisão explícita. O Worker na Cloudflare permanece ativo e funcionando.
