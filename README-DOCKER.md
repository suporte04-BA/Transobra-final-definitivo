# TransObra — acesso exclusivamente via Docker

Este guia cobre **apenas Docker**: como rodar o sistema em qualquer computador
e como acessá-lo de outros computadores. Não é necessário saber Node, npm,
Supabase ou Cloudflare — o container já contém tudo o que precisa para servir
a aplicação.

> **Como este projeto foi compartilhado:** é o modelo **Docker Compose**
> (arquivos `docker-compose.yml` + `Dockerfile` + código-fonte), **não** uma
> imagem publicada no Docker Hub. Portanto **não existe** `docker pull` aqui:
> você recebe a pasta e roda `docker compose up -d --build`. O repositório é
> público, então não precisa de convite nem de login.

---

## 1. Pré-requisito

Apenas **Docker** com o plugin Compose:

```bash
docker --version
docker compose version     # se der erro: docker-compose --version
```

Se não tiver, instale o Docker Desktop (Windows/Mac) ou Docker Engine (Linux).

---

## 2. Baixar os arquivos

Você não precisa usar Git. Baixe o repositório em ZIP e extraia, ou clone:

- ZIP: https://github.com/suporte04-BA/Transobra-final-definitivo/archive/refs/heads/main.zip
- Git: `git clone https://github.com/suporte04-BA/Transobra-final-definitivo.git`

Entre na pasta que contém `docker-compose.yml`:

```bash
cd Transobra-final-definitivo
```

---

## 3. Subir (um comando)

```bash
docker compose up -d --build
```

Na primeira vez o build leva alguns minutos. Para acompanhar:

```bash
docker compose logs -f
```

Pronto. O container fica chamado **`transobras-web`** e escuta na porta **2999**.

---

## 4. Acessar de OUTRO computador

### a) Descubra o IP da máquina onde o Docker está rodando

Linux:
```bash
ip -4 addr | grep inet
```
Windows:
```
ipconfig
```
Exemplo: `192.168.0.94`.

### b) Abra no navegador de qualquer PC da mesma rede

```
http://192.168.0.94:2999
```

(substitua pelo IP real da sua máquina)

### c) Confira se está funcionando

```
http://192.168.0.94:2999/__local/health
```
Deve responder: `{"status":"ok","service":"transobra-preview","dist":true,...}`

```
http://192.168.0.94:2999/api/health
```
Deve responder: `{"status":"ok","timestamp":"..."}`

---

## 5. Liberar a porta no firewall

### Windows
Painel de Controle → Firewall do Windows → Configurações avançadas →
**Regras de entrada** → Nova regra → Porta → TCP → **2999** → Permitir.

Ou, no PowerShell como administrador:
```powershell
New-NetFirewallRule -DisplayName "TransObra 2999" -Direction Inbound -Protocol TCP -LocalPort 2999 -Action Allow
```

### Linux (UFW)
```bash
sudo ufw allow 2999/tcp
```

Se os PCs estiverem em redes diferentes, libere a porta também no roteador.

---

## 6. Acessar pela internet (fora da rede local)

Escolha **uma** das opções:

### Opção A — túnel (mais fácil, sem abrir porta)

```bash
ngrok http 2999
```
O ngrok mostrará uma URL pública, por exemplo `https://abc123.ngrok-free.app`.
Compartilhe essa URL.

Com Cloudflare Tunnel:
```bash
cloudflared tunnel --url http://localhost:2999
```

### Opção B — port forward no roteador

Redirecione a porta externa `2999` (ou outra) para o IP da máquina Docker na
porta `2999`. Depois acesse `http://IP_PUBLICO:2999`.

### Opção C — domínio + HTTPS (recomendado se for público)

Coloque um reverse proxy (Nginx/Caddy/Traefik) na frente do container e use
certificado HTTPS. Evite expor a aplicação diretamente na internet.

> A aplicação tem tela de login. Mesmo assim, não compartilhe credenciais e
> evite expor funções administrativas sem autenticação.

---

## 7. Portas

| Porta | Uso | Obrigatória? |
|---|---|---|
| **2999** | Aplicação TransObra (SPA + API) | ✅ Sim |
| 8080 | Evolution API (WhatsApp) | Opcional |
| 4040 | Painel do ngrok | Opcional |

Para WhatsApp, rode também `evolution-api/docker-compose.yml` no mesmo host e
configure o túnel. O container web conversa com o Worker, que conversa com o
túnel. **Sem WhatsApp o sistema funciona normalmente** — só não envia mensagens.

---

## 8. Comandos do dia a dia

```bash
docker compose up -d --build     # subir / atualizar
docker compose logs -f           # ver logs
docker compose restart           # reiniciar
docker compose down              # parar e remover o container
docker compose ps                # ver status
```

Atualizar com uma versão nova do repositório:

```bash
git pull                         # (ou baixe o ZIP novo)
docker compose up -d --build
```

Trocar a porta visível (exemplo: 4000):

```bash
PORT=4000 docker compose up -d
# acesso: http://<IP>:4000
```

---

## 9. Resolução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| `port is already allocated` | Porta 2999 ocupada | `docker compose down` ou troque com `PORT=4000` |
| Página em branco | Build não terminou | `docker compose logs -f` e aguarde o health |
| Outro PC não acessa | Firewall / IP errado | Libere a 2999 e confirme o IP com `ipconfig`/`ip addr` |
| `/api/*` retorna 502 | Sem internet no host | O container precisa acessar `https://transobras.suporte04.workers.dev` |
| Dados não carregam | Worker fora do ar | Teste `curl https://transobras.suporte04.workers.dev/api/health` |
| Container "unhealthy" | Health check falhou | `docker compose logs transobras-web` |

---

## 10. Observações

- A imagem **não contém senhas nem tokens**. Nada precisa ser configurado antes de subir.
- Os dados ficam no Supabase, não dentro do container — atualizar ou recriar o container não apaga nada.
- O container precisa de internet apenas para o `/api/*` (Worker → Supabase/WhatsApp).
- Se quiser apontar para outro Worker:
  ```bash
  UPSTREAM=https://seu-worker.example.workers.dev docker compose up -d --build
  ```

**Resumo:** baixou a pasta → `docker compose up -d --build` → abriu `http://IP_DA_MAQUINA:2999` em qualquer PC da rede.
