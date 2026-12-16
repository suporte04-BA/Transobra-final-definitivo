# Relatório de auditoria em tempo real — 2026-12-16

Auditoria profunda feita **direto no servidor**, com emulação controlada do
stack (subido, validado e parado novamente). Nada ficou ativo ao final.

## Resumo executivo

| Camada | Resultado |
|---|---|
| Cloudflare Worker + SPA | ✅ 100% íntegro e funcionando |
| Assets publicados | ✅ 55/55 idênticos ao snapshot versionado |
| Bundle do Worker | ✅ byte a byte idêntico ao deploy atual |
| Supabase | ✅ tabelas e funções respondendo |
| Evolution API (emulada) | ✅ sobe e responde; cadeia Worker→ngrok→API funciona |
| ngrok (emulado) | ✅ túnel ativo e acessível publicamente |
| WhatsApp | ⚠️ instância desconectada — requer **re-emparelhamento via QR** |
| E-mail (Google Apps Script) | ⚠️ URL retorna página de login do Google, não JSON |
| Backups | ✅ íntegros (1 arquivo vazio de 45 bytes) |
| Scripts de inicialização | ⚠️ corrigidos para `docker-compose` v1 (bug real) |

---

## 1. Cloudflare (produção — não foi alterada)

```
GET /                       200  text/html (1019 bytes)
GET /api/health             200  {"status":"ok","timestamp":"..."}
GET /api/config             200  e-mail + resendConfigured=true
GET /api/dashboard          200  181.365 bytes de JSON (103 OS, 65 contratos)
GET /favicon.svg            200  image/svg+xml
```

Comparação de todos os 55 arquivos do snapshot com a URL pública:
**55 OK, 0 divergências** (SHA-256 idênticos).

Bundle do Worker baixado via Cloudflare API: 1.357.607 bytes,
SHA-256 `427409892c8ecf7915080589317a719ba1575183746786df7e5814ce70ace4d6`
— **idêntico** ao commitado em `snapshot-producao/`.

## 2. Supabase

Todas as tabelas responderam via REST com a anon key:
`assinaturas`, `comprovantes_entrega`, `contratos`, `devolucoes`, `email_logs`,
`equipamentos`, `notas`, `ordens_servico`, `profiles`, `whatsapp_logs`,
`whatsapp_queue`.

Edge Functions: `send-email`, `manage-users`, `setup-admin`, `run-sql`,
`run-migration` publicadas (401/500 sem payload é o comportamento esperado).
As demais (`get-dashboard-stats`, `processar-pdf`, `process-signature`,
`send-daily-report`) existem no código, mas retornam 404 no projeto — não
estão publicadas.

> Observação de dados (não é bug de código): o dashboard mostra 65 contratos
> vencidos e 102 de 103 OS abertas. Vale revisar a base/rotinas de fechamento.

## 3. Emulação do servidor (Evolution + ngrok)

Estado original: containers parados, ngrok parado, flag
`~/.transobras-service.disabled` presente.

Sequência executada:

1. `docker start` de Postgres, Redis e API (ver §5 para o motivo de não usar
   `compose up`).
2. Evolution API respondeu em `http://localhost:8080` após ~45 s (Prisma
   migrations/generate): instância `transobras` presente.
3. `deploy/scripts/start-ngrok.sh` abriu
   `https://president-unbundle-quill.ngrok-free.dev` (HTTP 200).
4. Cadeia completa confirmada:
   - `/api/whatsapp/instance` → 200 (status `connecting`)
   - `/api/whatsapp/connection-state` → 200 `{"connected":false,"state":"connecting"}`
   - `/api/whatsapp/qr` → 200 (QR PNG em base64)
   - `/api/whatsapp/logs` → 200 `[]`
   - `/api/whatsapp/queue/count` → 200 `{"count":0}`
5. Restauração: containers parados, ngrok morto, porta 8080 fechada, flag de
   bloqueio mantida. Worker voltou a reportar erro de túnel offline, como antes.

### ⚠️ WhatsApp requer re-emparelhamento

A instância traz `disconnectionReasonCode: 401` (`device_removed`) desde
`2026-10-21T20:43:45Z`. O QR é gerado, mas o número não está conectado. Enquanto
isso, `/api/whatsapp/send` enfileira mensagens em `whatsapp_queue` em vez de
enviar. Para corrigir: abrir o painel WhatsApp no CRM e escanear o QR atual.

## 4. ⚠️ E-mail — Google Apps Script

`GET /api/email/gas-status` retornou HTML de login do Google
(`accounts.google.com`/`ppConfig`), não o JSON esperado
`{"status":"ok","message":"TransObra Email API v7",...}`.

Interpretação: o deployment do Apps Script não está mais publicamente
acessível (ou foi desautorizado). O Worker trata isso como falha e usa o
fallback Maileroo → Resend — `resendConfigured: true` em `/api/config`, então
o envio de e-mail deve continuar funcionando pelos provedores secundários.

Ação recomendada: reimplantar o script como *Web app* com acesso
"Qualquer pessoa" e atualizar o secret `GOOGLE_SCRIPT_URL`.

## 5. ⚠️ Bug real: docker-compose v1.29.2

`docker-compose up -d` falhou no servidor:

```
KeyError: 'ContainerConfig'
compose/project.py ... get_container_data_volumes
```

Motivo: docker-compose v1.29.2 é incompatível com o Docker Engine atual.
A falha ainda renomeou Postgres/Redis para nomes com prefixo hash antes de
falhar; os nomes foram restaurados.

**Correção aplicada neste repositório:**
- `deploy/scripts/lib-compose.sh` detecta o v1 e usa `docker start` dos
  containers existentes (sem recriar), preservando volumes e sessão.
- `start-transobras.sh` e `transobras-service.sh` usam esse helper.
- `COMPOSE_DIR` pode apontar para `/opt/transobras`, onde está o `.env` real.

Validação: com a correção, os três containers subiram e a API respondeu 200.

## 6. Backups e snapshot

- 16 tarballs em `/home/transobra/backups` — **todos íntegros** (`tar -tzf` OK).
- `Dashboard auditoria-20261021-154133.tar.gz` tem apenas 45 bytes: é um gzip
  válido, mas **vazio** (backup incompleto).
- Esses backups são de outros projetos (dashboards / Teste-de-rede), não do
  CRM ativo. Os arquivos **do site ativo** estão preservados em
  `snapshot-producao/` e foram validados contra a URL pública (55/55).

## 7. Estado final

- Nenhum container da Evolution foi deixado rodando.
- ngrok parado; túnel público volta a 404 (como antes da auditoria).
- Cloudflare Worker **não foi modificado** e continua servindo a versão
  original.
- Repositório local limpo e alterações desta auditoria commitadas/pushadas.

## Prioridades de ação (fora do escopo desta auditoria)

1. Re-emparelhar WhatsApp via QR (alternativamente, reautorizar o número).
2. Reimplantar o Google Apps Script como Web app pública.
3. Instalar Docker Compose v2 no servidor (`docker compose version`) para
   eliminar a dependência do fallback.
4. Revisar dados de contratos vencidos/OS abertas no Supabase.
5. Substituir o backup vazio de 45 bytes por um novo.
