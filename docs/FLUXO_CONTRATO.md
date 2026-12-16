# Fluxo completo de contrato — entrega, assinatura e devolução

Documentação do processo executado em **2026-12-16** no contrato de teste
**CT-120**, com o telefone **92 99144-3678** (normalizado para
`5592991443678`). Relatório bruto: [`relatorios/fluxo-CT-120.json`](relatorios/fluxo-CT-120.json).

## Resultado em uma linha

✅ Contrato corrigido, comprovante de entrega, devolução registrada e
**3 mensagens WhatsApp entregues** (1 texto de "novo contrato" + PDF de
"finalização com assinatura" + PDF de "devolução"), com anti-spam respeitado.

---

## 1. Pré-requisitos verificados

| Item | Verificação |
|---|---|
| WhatsApp conectado | `GET /api/whatsapp/status` → `{"connected":true,"state":"open"}` |
| Contrato de teste | `CT-120` (cliente "Teste", CNPJ 30.652.566/0001-69) |
| Comprovante de entrega | `20d8c63a-d18f-4c2e-b59c-da7471e98131` (tipo `entrega`) |
| Telefone obrigatório | `(92) 99144-3678` → `5592991443678` |
| PDF de 3 páginas | `docs/comprovantes/comprovante-teste-CT-120.pdf` |

## 2. Por que as mensagens manuais não chegaram

Diagnóstico feito no código:

1. **`Contratos.jsx` não enviava WhatsApp na criação.** O único ponto que
   chamava `/api/whatsapp/send` era `AssinaturaDigital.jsx` (tipo
   `contrato_assinado`). Por isso a mensagem de **novo contrato** nunca era
   disparada. → Corrigido: `handleCreate` agora chama
   `notifyContractCreated()` com tipo `contrato_criado`.
2. **`DevolucaoEntrega.jsx` só enviava e-mail.** → Corrigido: agora dispara
   `devolucao_registrada` após 3,5 s (delay anti-spam).
3. **Instância esteve desconectada** (`device_removed` desde 21/10). Após o
   re-emparelhamento por QR, `connected: true` — as mensagens passaram a sair
   da fila.
4. **Log automático falhava silenciosamente**: `logWhatsAppMessage()` usava
   `await import('./index.js')` dentro do bundle do Worker. → Corrigido para
   `fetch` direto ao Supabase. *(Requer redeploy do Worker para valer em produção.)*

## 3. Teste de importação de PDF

`npm run pdf:sample` gera um PDF A4 de 3 páginas no formato TransObra:

- Página 1 — dados do contrato e da entrega;
- Página 2 — itens locados, assinatura e observação;
- Página 3 — registro fotográfico.

O importador (`src/lib/pdfExtractor/`) foi testado contra esse PDF:

| Campo | Valor extraído |
|---|---|
| `contrato` / `numero_pedido` | `1235/26` |
| `locatario` | `TESTE` |
| `cpf_cnpj` | `30.652.566/0001-69` |
| `rg` | `28272358` |
| `telefone` | `(92) 99144-3678` |
| `telefone_entrega` | `(92) 99144-3678` |
| `local_entrega` | `Lua` |
| `cidade` / `cep` | `MANAUS` / `23456-786` |
| `contato` | `Bruno Silva da Silva de Silva` |

Correções aplicadas no importador:

- novos padrões para `Numero: 1235/26`, `CPF/CNPJ:`, `Telefone Entrega:`;
- `findTelefoneEntrega()` agora percorre **todos** os padrões (antes usava só 2);
- linhas de rótulo/cabeçalho/foto deixaram de ser interpretadas como itens.

Validação dos números obrigatórios para WhatsApp — todos os formatos abaixo
normalizam para o mesmo E.164:

| Entrada | Resultado |
|---|---|
| `(92) 99144-3678` | `5592991443678` |
| `92 99144-3678` | `5592991443678` |
| `92991443678` | `5592991443678` |
| `+5592991443678` | `5592991443678` |

## 4. Execução passo a passo

```bash
# Simulação (não grava, não envia)
DRY_RUN=1 npm run fluxo:run

# Execução real
npm run fluxo:run
```

Etapas executadas:

1. **Status WhatsApp** — conexão confirmada.
2. **Correção do import** — `numero` `1235/26`, telefone normalizado, data
   `12/12/22027` → `12/12/2026` (PATCH HTTP 200).
3. **Leitura do comprovante de entrega** de CT-120.
4. **Mensagem 1 — `contrato_criado`** (texto):
   `msgId 3EB08AB06EEC5D9829D0C1`, `success: true`.
5. **Aguarda 4 s** (anti-spam).
6. **Mensagem 2 — `contrato_assinado`** (PDF 3 páginas):
   `msgId 3EB051C9F65E9B704BFC90`, `type: pdf`.
7. **Aguarda 4 s**.
8. **Devolução registrada** — `DEV-FLOW-001` / `DEV-343392` (POST HTTP 201).
9. **Aguarda 4 s**.
10. **Mensagem 3 — `devolucao_registrada`** (PDF):
    `msgId 3EB04E879F9634A8B672EF`.
11. **Evidências** — 3 linhas em `whatsapp_logs` para `CT-120`, destinatário
    `5592991443678`, status `enviado`.

## 5. Regras anti-spam respeitadas

| Regra | Onde | Valor |
|---|---|---|
| Delay entre números | `whatsapp.js` | 3.000 ms |
| Delay entre notificações | script de fluxo | 4.000 ms |
| Retentativas | `whatsapp.js` | máx. 1 |
| Timeout de envio | `whatsapp.js` | 30.000 ms |
| `presence: composing` | `whatsapp.js` | delay 1.200 ms |
| Limite horário | resposta da API | 30/h (warmup day 1) |
| Limite diário | resposta da API | 20/dia (warmup day 1) |
| Deduplicação de e-mail | `index.js` | 1 h (idempotency key) |
| Rate limit de e-mail | `index.js` | 15/min por domínio |

As respostas da API trouxeram contadores reais, por exemplo:
`{"hourlyUsed":2,"hourlyMax":30,"dailyUsed":2,"dailyMax":20,"warmupDay":1}`.

> Em produção, após um deploy, mantenha os intervalos acima. O Worker usa
> isolamento por instância — os contadores podem variar entre réplicas.

## 6. Geração do PDF de 3 páginas

O PDF de teste foi gerado com `pdf-lib` (`npm run pdf:sample`) e segue a mesma
estrutura do documento de referência `contrato-1235_26.pdf`:

1. cabeçalho TransObra + dados do contrato/entrega;
2. itens locados, declaração, assinatura digital e observação;
3. registro fotográfico com datas/horários e rodapé.

No app, os PDFs oficiais são gerados por `src/lib/pdfExport.js`
(`generateContratoPDF`, `generateEntregaPDF`, `generateDevolucaoPDF`).

## 7. Docker público (para outro servidor)

```bash
docker compose up -d --build
# http://<IP_DO_SERVIDOR>:2999
```

- `Dockerfile` — build multi-stage, runtime Node 22, enxuto, sem segredos.
- `docker-compose.yml` — publica a porta 2999 e health check em `/__local/health`.
- `.dockerignore` — exclui `.env`, `.git`, `node_modules`, logs.
- Para WhatsApp no mesmo host: rode também `evolution-api/docker-compose.yml`
  e configure o túnel ngrok; o Worker continua sendo o upstream padrão.

## 8. Observações

- O contrato CT-120 é **de teste**; os dados reais de clientes não foram
  alterados.
- O token de serviço enviado não é uma JWT válida para a REST API; por isso
  todas as operações foram feitas com a anon key (pública, protegida por RLS).
- Mudanças no Worker (`whatsapp.js`) e no frontend precisam de
  `npm run deploy:worker` para valerem na URL pública. O servidor local
  `192.168.0.94:2999` já usa o build atualizado.
