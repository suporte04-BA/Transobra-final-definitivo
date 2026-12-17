# TransObra — Plataforma Completa

Repositório único e coeso do ecossistema **TransObra**: CRM de locação de
equipamentos, integração WhatsApp (Evolution API), camada de dados (Supabase),
API/SPA na Cloudflare e scripts de operação.

**Guia exclusivo de acesso via Docker:** [`README-DOCKER.md`](README-DOCKER.md)
(compose + imagem pronta, sem Docker Hub e sem build)

**Imagem pronta para download (106 MB):**
https://github.com/suporte04-BA/Transobra-final-definitivo/releases/download/v1.0.0-docker/transobras-plataforma.tar.gz

**Repositório oficial:** https://github.com/suporte04-BA/Transobra-final-definitivo

**Fluxo completo (entrega → assinatura → devolução, com WhatsApp e anti-spam):**
[`docs/FLUXO_CONTRATO.md`](docs/FLUXO_CONTRATO.md)

**Status dos serviços no servidor (fechados em 17/12/2026):**
[`docs/STATUS_SERVICOS.md`](docs/STATUS_SERVICOS.md)

**Docker para rodar em outro servidor:** `docker compose up -d --build` →
`http://<IP>:2999` (ver [`Dockerfile`](Dockerfile) e
[`docker-compose.yml`](docker-compose.yml)).


> **Estado em 2026-12-16:** o Worker em
> [`https://transobras.suporte04.workers.dev`](https://transobras.suporte04.workers.dev)
> está **ativo e funcionando**, exatamente como antes. O stack local
> (Evolution API + ngrok) está **parado por decisão explícita** — este
> repositório não ativa nada no servidor. Durante a auditoria o stack foi
> subido, validado de ponta a ponta e parado novamente; o WhatsApp precisa de
> re-emparelhamento via QR e o Apps Script de e-mail precisa ser reimplantado.
> Relatórios: [`docs/RELATORIO_ATIVACAO.md`](docs/RELATORIO_ATIVACAO.md) (ativação e testes) e
> [`docs/RELATORIO_AUDITORIA.md`](docs/RELATORIO_AUDITORIA.md) (auditoria anterior).

---

## O que foi unificado

| Origem | O que entrou aqui |
|---|---|
| `suporte04-BA/industrialflow-crm` | Frontend React, Worker, schema/migrations e Edge Functions do Supabase, Apps Script de e-mail |
| Evolution API local (`/opt/transobras`, v2.3.7) | `docker-compose.yml`, `.env.example`, README e scripts de inicialização/túnel |
| Cloudflare (deploy atual) | Bundle do Worker e snapshot completo dos assets da SPA em `snapshot-producao/` |
| Supabase `mbcdbclosomqpfboyffj` | SQL de schema/migrations + funções; inventário em `docs/INVENTARIO.md` |
| Servidor (systemd, ngrok, cron) | `deploy/` com scripts sanitizados e templates |

O repositório `suporte04-BA/evolution-api-transobras` **não existe mais** no
GitHub (HTTP 404, verificado com o token fornecido). Seu conteúdo equivalente
foi recuperado da instalação local que estava em `/opt/transobras` e
reconstruído de forma limpa em `evolution-api/`.

---

## Arquitetura

```
   Navegador
      │  HTTPS
      ▼
 Cloudflare Worker  ──[assets]──▶  SPA React (dist/)
   │  /api/*
   ├──▶ Supabase REST/Auth  ──▶  PostgreSQL + RLS + Storage
   └──▶ HTTPS (ngrok) ──▶ Evolution API v2.3.7 (Docker local)
                              ├── Redis
                              └── PostgreSQL
```

Documentação completa: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

---

## Estrutura

```
.
├── src/                     # Frontend (React + Vite) e código-fonte do Worker
│   └── worker/              #   index.js, whatsapp.js, logo-base64.js
├── functions/api/           # Handler compatível com Cloudflare Pages
├── supabase/                # schema.sql, migrations/, functions/
├── evolution-api/           # docker-compose.yml + .env.example + README
├── deploy/                  # scripts, systemd, ngrok, ecosystem.pm2
├── snapshot-producao/       # versão EXATA que está hoje na Cloudflare
├── google-apps-script/      # fallback de e-mail (Gmail)
├── docs/                    # arquitetura, config, deploy, operação, auditoria
├── wrangler.toml            # config do Worker (sem segredos)
├── .env.example             # variáveis do frontend
└── .dev.vars.example        # segredos do Worker para desenvolvimento
```

---

## Começo rápido

**Guia completo de inicialização:** [`COMO_INICIAR.md`](COMO_INICIAR.md)
(Windows: duplo clique em `iniciar.bat`; Linux: `bash iniciar.sh`).

```bash
npm ci
cp .env.example .env            # opcional: os defaults já funcionam
npm run dev                     # frontend em http://localhost:5173
npm run build                   # gera dist/
npm run lint
```

Servidor local completo (SPA + proxy `/api`) na LAN:

```bash
npm run serve                   # 0.0.0.0:2999 -> http://192.168.0.94:2999
npm run test:smoke              # validação ponta a ponta
```

Worker local:

```bash
cp .dev.vars.example .dev.vars  # preencha os segredos
npx wrangler dev
```

Stack local (somente quando quiser reativar WhatsApp):

```bash
cd evolution-api
cp .env.example .env            # preencha os <...>
docker compose up -d
```

> **Nenhum segredo real está versionado.** Todas as chaves, tokens e senhas
> foram removidos e substituídos por placeholders. Veja
> [`docs/CONFIGURACAO.md`](docs/CONFIGURACAO.md).

---

## Verificação da versão de produção

O conteúdo de `snapshot-producao/` foi baixado diretamente da Cloudflare em
2026-12-16. O build local do fonte gera a mesma lógica (diferem apenas os
hashes dos nomes de arquivos, por diferença de ambiente de build). Detalhes e
comandos de verificação em [`docs/AUDITORIA.md`](docs/AUDITORIA.md).

---

## Licença / responsabilidade

Uso interno TransObra / BA Elétrica. Não redistribuir credenciais.
