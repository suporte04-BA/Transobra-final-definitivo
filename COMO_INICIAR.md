# Como iniciar o TransObra (tudo pronto)

Este guia cobre Windows e Linux/servidor. O objetivo é deixar o sistema
completo rodando em **http://192.168.0.94:2999** (ou `localhost:2999`).

## O que sobe

| Serviço | Endereço | Observação |
|---|---|---|
| SPA + proxy `/api` | `http://192.168.0.94:2999` | servidor Node local (`server-preview.mjs`) |
| Cloudflare Worker | `https://transobras.suporte04.workers.dev` | upstream do proxy, permanece ativo |
| Supabase | `https://mbcdbclosomqpfboyffj.supabase.co` | acessado pelo Worker |
| Evolution API | `http://localhost:8080` | Docker, opcional mas recomendado |
| Túnel ngrok | `https://president-unbundle-quill.ngrok-free.dev` | liga o Worker à Evolution API |

> O navegador fala só com a porta 2999. Todo `/api/*` é repassado ao Worker,
> que fala com Supabase e WhatsApp. Isso funciona mesmo sem internet? **Não** —
> o proxy precisa do Worker. Para uso 100% offline seria preciso outro backend.

---

## Windows — 1 clique

### Via Docker (recomendado — não precisa de Node)

1. Instale o **Docker Desktop** (https://www.docker.com/products/docker-desktop/).
2. Baixe/extraia este repositório.
3. Dê **duplo clique em `INICIAR-DOCKER.bat`**.

O `.bat` detecta o Docker, carrega a imagem de `docker\` (se presente), sobe o
container e abre `http://localhost:2999`. Detalhes em
[`README-DOCKER.md`](README-DOCKER.md).

### Via Node (desenvolvimento)

1. Instale **Node.js 20+** (https://nodejs.org) e, se quiser WhatsApp,
   **Docker Desktop** e **ngrok**.
2. Baixe/extraia este repositório.
3. Dê **duplo clique em `iniciar.bat`**.

O `.bat`:
- instala dependências (`npm ci`);
- cria `.env` a partir do exemplo;
- sobe a Evolution API se `evolution-api/.env` existir;
- abre o túnel ngrok se ele estiver no PATH;
- gera o build e abre `http://localhost:2999`.

Para configurar a Evolution API no Windows:

```bat
copy evolution-api\.env.example evolution-api\.env
notepad evolution-api\.env
```

Preencha `AUTHENTICATION_API_KEY`, `DATABASE_*` e `POSTGRES_PASSWORD`.

Para parar: feche a janela **"TransObra Web"** (ou `Ctrl+C` nela) e, se
quiser, `docker-compose -f evolution-api\docker-compose.yml stop`.

---

## Linux / servidor

### Via Docker (recomendado)

```bash
cd /home/transobra/transobras-plataforma-completa

# carrega a imagem pronta (se existir) e sobe o container
bash iniciar-docker.sh

# ou manualmente
docker load -i docker/transobras-plataforma.tar.gz
docker compose -f docker-compose.imagem.yml up -d
```

Detalhes em [`README-DOCKER.md`](README-DOCKER.md).

### Via Node + Evolution API local

```bash
cd /home/transobra/transobras-plataforma-completa

# com o .env real do servidor (recomendado)
COMPOSE_DIR=/opt/transobras bash iniciar.sh

# ou, usando o .env dentro do próprio repo:
cp evolution-api/.env.example evolution-api/.env   # preencher
bash iniciar.sh
```

Parar:

```bash
kill "$(cat .preview.pid)"
pkill -f ngrok
cd /opt/transobras && docker-compose stop
```

---

## Instalação manual (passo a passo)

```bash
npm ci
cp .env.example .env
npm run build
PORT=2999 HOST=0.0.0.0 npm run serve
```

Em outro terminal:

```bash
BASE_URL=http://192.168.0.94:2999 npm run test:smoke
```

---

## Testes disponíveis

```bash
npm run lint           # 0 erros (avisos herdados)
npm run build          # gera dist/
npm run test:smoke     # 11 verificações ponta a ponta
npm run test:deep      # 18 verificações (local, proxy, Worker, Evolution, ngrok, Supabase)
```

Para o `test:deep` testar também a Evolution API local, passe a chave:

```bash
EVOLUTION_API_KEY=<chave do evolution-api/.env> npm run test:deep
```

O smoke test valida: health local, SPA, fallback de rotas, asset principal,
HEAD, proxy de `/api/health`, `/api/config`, `/api/dashboard`,
`/api/whatsapp/status`, `/api/whatsapp/instance` e fila de mensagens.

Para testar a LAN de verdade:

```bash
BASE_URL=http://192.168.0.94:2999 npm run test:smoke
```

---

## Portas e firewall

- A porta **2999** precisa estar liberada no firewall se o acesso vier de
  outra máquina da rede.
- O servidor escuta em `0.0.0.0:2999`; o IP `192.168.0.94` é o desta máquina.
- Se quiser outra porta: `PORT=3000 npm run serve`.

---

## Solução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| `Falha ao iniciar: EADDRINUSE` | porta 2999 ocupada | `ss -tlnp | grep 2999` e mate o processo, ou use `PORT=3000` |
| `/api/*` retorna 502 | Worker fora do ar | `curl https://transobras.suporte04.workers.dev/api/health` |
| Página em branco | `dist/` ausente | `npm run build` |
| WhatsApp `connecting` | sessão removida em 21/10 | abrir QR no painel do CRM e re-emparelhar |
| `docker-compose up` falha | v1.29.2 incompatível | use `bash iniciar.sh` — ele usa `docker start` via `lib-compose.sh` |
| ngrok 404 | túnel não iniciado | `bash deploy/scripts/start-ngrok.sh` |

## Docker em outro servidor

```bash
docker compose up -d --build
# acesso: http://<IP_DO_SERVIDOR>:2999
```

A imagem contém o SPA e o proxy `/api`; não contém segredos. Para WhatsApp no
mesmo host, rode também `evolution-api/docker-compose.yml` e o túnel ngrok.
Health check: `http://<IP>:2999/__local/health`.

Relatórios e fluxos:
[`docs/FLUXO_CONTRATO.md`](docs/FLUXO_CONTRATO.md),
[`docs/RELATORIO_ATIVACAO.md`](docs/RELATORIO_ATIVACAO.md) e
[`docs/RELATORIO_AUDITORIA.md`](docs/RELATORIO_AUDITORIA.md).
