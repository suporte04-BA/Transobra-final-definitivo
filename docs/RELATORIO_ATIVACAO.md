# Relatório de ativação e testes — 2026-12-16 14:35 UTC

Sistema **ativado no servidor** e validado de forma profunda. Ao final de todos
os testes, os serviços continuam rodando.

![Tela de login em 192.168.0.94:2999](screenshots/login-192.168.0.94-2999.png)

## Serviços ativos

| Serviço | Endereço | Estado |
|---|---|---|
| SPA + proxy `/api` | `http://192.168.0.94:2999` | ✅ ativo (`0.0.0.0:2999`) |
| Evolution API | `http://localhost:8080` | ✅ ativo (container `evolution_api`) |
| PostgreSQL Evolution | interna | ✅ ativo |
| Redis | interna | ✅ ativo |
| Túnel ngrok | `https://president-unbundle-quill.ngrok-free.dev` | ✅ ativo |
| Cloudflare Worker | `https://transobras.suporte04.workers.dev` | ✅ ativo (inalterado) |
| Supabase | `https://mbcdbclosomqpfboyffj.supabase.co` | ✅ ativo |
| systemd `transobras.service` | — | habilitado para reboot; iniciado manualmente (sem sudo para `systemctl start`) |

Portas em escuta: `2999` (Node), `8080` (Evolution), `4040` (admin ngrok).
O arquivo `~/.transobras-service.disabled` foi removido para não bloquear o
auto-start do serviço.

## Testes executados

### 1. Build e qualidade

- `npm ci` ✅
- `npm run lint` ✅ — 0 erros (23 avisos herdados)
- `npm run build` ✅ — 58 assets gerados

### 2. Smoke test — localhost

```
RESULTADO: 11 PASS / 0 FAIL
```

Health local, SPA, fallback de rota, bundle JS real (517.565 bytes), HEAD,
proxy de `/api/health`, `/api/config`, `/api/dashboard`, WhatsApp status,
instance e fila.

### 3. Smoke test — LAN `192.168.0.94:2999`

```
RESULTADO: 11 PASS / 0 FAIL
```

Mesmas verificações, acessando pelo IP da rede — confirma que o servidor está
alcançável na LAN, não apenas em loopback.

### 4. Teste profundo

```
RESULTADO: 18 PASS / 0 FAIL / 0 SKIP
```

Cobre: servidor local, proxy, preflight `OPTIONS` (204), Worker/WhatsApp
(status, instance, connection-state, QR, fila), Evolution API local
(`fetchInstances`, `connectionState`), túnel público ngrok, Supabase REST e
Edge Function `send-email`.

### 5. Integridade dos assets

- 58/58 arquivos de `dist/assets/` servidos com SHA-256 idêntico ao build
  local, MIME correto e `Cache-Control: immutable`. ✅
- Proteção a path traversal (`/../../etc/passwd`, `%2e%2e`, travessia em
  `/assets/`): nenhum vazamento. ✅
- SPA fallback em `/dashboard`, `/ordens-servico`, `/usuarios`, `/contratos`,
  `/equipamentos`: todos 200 com o app. ✅

### 6. Navegador real (Chromium headless)

- Carregou `http://192.168.0.94:2999/` → redirecionou para `/login`.
- Título: `TransObra - Locacao de Equipamentos`.
- Formulário "Entrar / Nome ou E-mail / Senha" renderizado com logo.
- **0 erros** de console, pageerror ou request failed.
- Screenshot salvo em `docs/screenshots/`.

### 7. Logs

`preview.log` sem erros; todas as requisições retornaram 200/204. Latência do
proxy `/api/dashboard`: ~450 ms.

## Correções feitas durante os testes

1. `scripts/smoke-test.mjs`: passou a descobrir o nome real do bundle a partir
   do `index.html` (o hash muda entre build local e versão publicada) e a
   validar o `Content-Type` — antes o teste podia passar com HTML no lugar do JS.
2. `scripts/deep-test.mjs`: corrigida a lógica invertida do `skipIf` e o caminho
   do endpoint `connectionState` (`/instance/connectionState/transobras`).
3. `iniciar.bat`: detecta `docker compose` v2 ou `docker-compose` v1.
4. `deploy/scripts/lib-compose.sh`: já uso contornado o bug do compose v1.29.2.

## Pendências (fora do escopo técnico)

- **WhatsApp**: instância `transobras` segue em `connecting` com
  `device_removed` desde 21/10 — é preciso escanear o QR no painel do CRM para
  re-emparelhar. Mensagens enviadas enquanto isso ficam em `whatsapp_queue`.
- **E-mail**: o Google Apps Script ainda responde com página de login do
  Google; os fallbacks Maileroo/Resend cobrem o envio.
- **Windows**: o `iniciar.bat` foi escrito e revisado, mas não pôde ser
  executado neste servidor Linux.

## Como parar / reiniciar

```bash
# parar
kill "$(cat .preview.pid)"
pkill -f ngrok
cd /opt/transobras && docker-compose stop

# iniciar novamente
COMPOSE_DIR=/opt/transobras bash /home/transobra/transobras-plataforma-completa/iniciar.sh
```
