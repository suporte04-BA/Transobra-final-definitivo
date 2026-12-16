# TransObra — acesso exclusivamente via Docker

Este guia cobre **apenas Docker**: como rodar o sistema em qualquer computador
e como acessá-lo de outros computadores. Não é necessário saber Node, npm,
Supabase ou Cloudflare.

---

## Respondendo às 3 perguntas do modelo de compartilhamento

> **Onde o projeto foi armazenado?**
> **Arquivo Docker Compose** (`docker-compose.yml` + `docker-compose.imagem.yml`)
> + **imagem Docker exportada** (`docker/transobras-plataforma.tar.gz`).
> **Não** está no Docker Hub e **não** exige conta, token ou login em lugar nenhum.

> **O que foi disponibilizado?**
> Um **link** (repositório GitHub público, sem invite) **e** os arquivos
> `docker-compose*.yml` + o `.tar.gz` da imagem.

> **A pessoa recebe acesso ao código-fonte completo?**
> **Sim.** O repositório é público e contém todo o código (frontend + Worker).
> Se ela só quiser **executar**, basta o compose + o `.tar.gz` (106 MB) —
> sem código, sem build, sem internet para compilar.

### Três formas de usar (escolha uma)

| # | Forma | O que a pessoa faz | Precisa de internet? | Precisa do código? |
|---|---|---|---|---|
| **1** | **Docker Hub** | `docker pull usuario/imagem` | Sim (só no pull) | Não |
| **2** ✅ | **Compose + imagem pronta** | `docker load` + `docker compose up -d` | Não | Não |
| **3** | **Compose + build local** | `docker compose up -d` | Sim (no build) | Sim |

> Este projeto usa a **forma 2** (é a mais confiável: não depende do Docker
> Hub, de registry público nem de internet para subir). A forma 3 também
> funciona e está documentada. A forma 1 só existiria se a imagem fosse
> publicada no Docker Hub — hoje ela **não** está.

---

## 1. Pré-requisito

Apenas **Docker** com Compose:

```bash
docker --version
docker compose version      # se der erro: docker-compose --version
```

Instale o **Docker Desktop** (Windows/Mac) ou o **Docker Engine** (Linux).
Nada mais — não precisa de Node, npm, Git ou banco de dados local.

---

## 2. Forma 2 — Compose + imagem pronta (RECOMENDADA)

### 2.1 Obter os 2 arquivos

Baixe do repositório público (sem login, sem convite):

- `docker-compose.imagem.yml`
- `docker/transobras-plataforma.tar.gz` (106 MB)

**Links diretos:**

| Arquivo | Link |
|---|---|
| Imagem pronta (106 MB) | [`releases/download/v1.0.0-docker/transobras-plataforma.tar.gz`](https://github.com/suporte04-BA/Transobra-final-definitivo/releases/download/v1.0.0-docker/transobras-plataforma.tar.gz) |
| Compose (só imagem) | [`docker-compose.imagem.yml`](https://raw.githubusercontent.com/suporte04-BA/Transobra-final-definitivo/main/docker-compose.imagem.yml) |
| Repositório inteiro (ZIP) | [`archive/refs/heads/main.zip`](https://github.com/suporte04-BA/Transobra-final-definitivo/archive/refs/heads/main.zip) |

> O `.tar.gz` fica no **Release** (não no Git), porque tem 106 MB. O SHA-256
> do arquivo publicado é `9987917c8851f8d8fa814704b5cfc69626912618e3076dd4cb45b5c4e28347d7`.
> Se quiser conferir: `sha256sum transobras-plataforma.tar.gz`.

### 2.2 Carregar a imagem

```bash
docker load -i transobras-plataforma.tar.gz
```

Saída esperada: `Loaded image: transobras-plataforma:latest`

### 2.3 Subir

```bash
docker compose -f docker-compose.imagem.yml up -d
```

*(Se o seu Docker for antigo e usar `docker-compose` v1, troque por
`docker-compose -f docker-compose.imagem.yml up -d`.)*

### 2.4 Acessar

Descubra o IP da máquina que está com o Docker:

```bash
ip -4 addr | grep inet        # Linux
ipconfig                       # Windows
```

Abra no navegador de **qualquer PC da mesma rede**:

```
http://192.168.0.94:2999
```

(substitua pelo IP real)

Testes rápidos:

```
http://192.168.0.94:2999/__local/health   -> {"status":"ok",...}
http://192.168.0.94:2999/api/health       -> {"status":"ok","timestamp":"..."}
```

### 2.5 Atalho automático (Windows)

Na pasta, dê duplo clique em **`INICIAR-DOCKER.bat`**. Ele detecta o Docker,
carrega a imagem se ela estiver na pasta `docker\`, sobe o container e abre o
navegador.

---

## 3. Forma 3 — Compose + build a partir do código-fonte

Se a pessoa quiser **modificar o código** (abrir no VS Code, mudar telas,
publicar o Worker), ela clona o repositório e deixa o Docker construir:

```bash
git clone https://github.com/suporte04-BA/Transobra-final-definitivo.git
cd Transobra-final-definitivo
docker compose up -d --build
```

O build leva alguns minutos (baixa Node 22 Alpine + dependências). A partir
daí, a pessoa tem **o código-fonte completo** e pode desenvolver normalmente.

> O `docker-compose.yml` (principal) usa `build: .` — se a imagem
> `transobras-plataforma:latest` já existir localmente, ele **reaproveita**;
> se não existir, **constrói sozinho**, mesmo sem a flag `--build`.

### 3.1 Atalho automático

- **Windows:** duplo clique em `INICIAR-DOCKER.bat`
- **Linux/macOS:** `bash iniciar-docker.sh`

---

## 4. Acessar de OUTRO computador (LAN)

1. O Docker roda em **um** computador/servidor (o "host").
2. Descubra o IP do host (`ipconfig` / `ip -4 addr`).
3. Em **qualquer outro PC da mesma rede**, abra no navegador:

```
http://IP_DO_HOST:2999
```

Não é preciso instalar Docker no PC que só vai **usar** — só no host.

### Liberar a porta no firewall

**Windows** (PowerShell como administrador):

```powershell
New-NetFirewallRule -DisplayName "TransObra 2999" -Direction Inbound -Protocol TCP -LocalPort 2999 -Action Allow
```

**Linux (UFW):**

```bash
sudo ufw allow 2999/tcp
```

---

## 5. Acessar pela internet (fora da rede local)

Escolha **uma**:

### Opção A — túnel (mais fácil, sem abrir porta)

```bash
ngrok http 2999
# ou
cloudflared tunnel --url http://localhost:2999
```

O túnel mostra uma URL pública (ex.: `https://abc123.ngrok-free.app`) para
compartilhar. Rodando dentro do container, use a porta interna 2999.

### Opção B — port forwarding no roteador

Redirecione uma porta externa (ex.: 2999) para `IP_DO_HOST:2999`.

### Opção C — domínio + HTTPS (recomendado para uso público)

Coloque um reverse proxy (Nginx / Caddy / Traefik) à frente do container e use
certificado TLS. Evite expor a aplicação diretamente na internet.

---

## 6. Portas

| Porta | Uso | Obrigatória? |
|---|---|---|
| **2999** | Aplicação TransObra (SPA + proxy `/api`) | ✅ Sim |
| 8080 | Evolution API (WhatsApp) | Opcional |
| 4040 | Painel do ngrok | Opcional |

**Sobre o WhatsApp:** o container web serve a interface e repassa `/api/*` para
o Worker na Cloudflare (`https://transobras.suporte04.workers.dev`), que por
sua vez fala com a Evolution API. **Sem a Evolution API + túnel rodando, o
sistema funciona normalmente — apenas não envia mensagens.** Para ativar o
WhatsApp no mesmo host, rode também `evolution-api/docker-compose.yml` e
configure o ngrok apontando para a porta 8080.

---

## 7. Comandos do dia a dia

```bash
docker compose -f docker-compose.imagem.yml up -d   # subir
docker compose -f docker-compose.imagem.yml logs -f  # ver logs
docker compose -f docker-compose.imagem.yml restart  # reiniciar
docker compose -f docker-compose.imagem.yml down     # parar
docker compose -f docker-compose.imagem.yml ps       # status
```

*(Se você tem o código-fonte, pode omitir `-f docker-compose.imagem.yml` e
usar `docker-compose.yml`.)*

Atualizar para uma versão nova:

```bash
git pull
docker compose up -d --build
```

Trocar a porta visível:

```bash
PORT=4000 docker compose -f docker-compose.imagem.yml up -d
# acesso: http://IP_DO_HOST:4000
```

---

## 8. Comandos que **NÃO** funcionam neste projeto

| Comando | Por quê |
|---|---|
| `docker pull transobras-plataforma` | A imagem **não** está no Docker Hub. Use `docker load`. |
| `docker pull suporte04/transobras-plataforma` | Idem — não publicamos no Docker Hub. |
| `docker run usuario/imagem` | Não há nome de usuário/imagem no registry. Use o compose. |

---

## 9. Resolução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| `port is already allocated` | Porta 2999 ocupada | `docker compose down` ou use `PORT=4000` |
| `Unable to find image 'transobras-plataforma:latest'` | Imagem não carregada | `docker load -i transobras-plataforma.tar.gz` |
| Página em branco | Build/load ainda em andamento | `docker compose logs -f` e aguarde o health |
| Outro PC não acessa | Firewall ou IP errado | Libere a 2999; confirme o IP com `ipconfig` / `ip -4 addr` |
| `/api/*` retorna 502 | Host sem internet | O container precisa alcançar `https://transobras.suporte04.workers.dev` |
| Dados não carregam | Worker fora do ar | Teste `curl https://transobras.suporte04.workers.dev/api/health` |
| Container "unhealthy" | Health check falhou | `docker compose logs transobras-web` |
| `docker load` falha por espaço | Disco cheio | A imagem ocupa ~580 MB descomprimida / 106 MB compactada |

---

## 10. Observações importantes

- **A imagem não contém senhas nem tokens.** Nada precisa ser configurado antes de subir.
- **Os dados ficam no Supabase**, não dentro do container — recriar o container não apaga nada.
- O container precisa de internet **apenas** para o `/api/*` (Worker → Supabase / WhatsApp).
- Para apontar para outro Worker:
  ```bash
  UPSTREAM=https://seu-worker.example.workers.dev docker compose -f docker-compose.imagem.yml up -d
  ```
- O `.tar.gz` (106 MB) fica em `docker/` localmente e **não é versionado no Git** — está publicado no **Release** `v1.0.0-docker` para download. Para regerar:
  ```bash
  bash scripts/exportar-imagem-docker.sh
  ```

---

## Resumo (cola)

```bash
# FORMA 2 (recomendada — sem código-fonte)
# 1. baixe a imagem (106 MB):
#    https://github.com/suporte04-BA/Transobra-final-definitivo/releases/download/v1.0.0-docker/transobras-plataforma.tar.gz
# 2. baixe o compose:
#    https://raw.githubusercontent.com/suporte04-BA/Transobra-final-definitivo/main/docker-compose.imagem.yml
docker load -i transobras-plataforma.tar.gz
docker compose -f docker-compose.imagem.yml up -d
# abrir em qualquer PC da rede: http://IP_DO_HOST:2999

# FORMA 3 (com código-fonte)
git clone https://github.com/suporte04-BA/Transobra-final-definitivo.git
cd Transobra-final-definitivo
docker compose up -d --build
# abrir: http://IP_DO_HOST:2999
```
