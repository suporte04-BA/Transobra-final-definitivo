# Operação no servidor

## Estado atual (2026-12-16)

| Item | Estado |
|---|---|
| Cloudflare Worker `transobras` | **ativo** — `https://transobras.suporte04.workers.dev` |
| SPA (assets) | **ativa** no Worker |
| Supabase `mbcdbclosomqpfboyffj` | **ativo** |
| Evolution API (Docker) | **parado** (`restart: "no"`) |
| ngrok | **parado** |
| systemd `transobras.service` | instalado mas com auto-start bloqueado |

O bloqueio é o arquivo `~/.transobras-service.disabled`, verificado por
`deploy/scripts/transobras-service.sh`.

## Reativar o stack local

```bash
# 1. conferir/preencher segredos
cd /home/transobra/transobras-plataforma-completa
cp evolution-api/.env.example evolution-api/.env   # se ainda não existir
nano evolution-api/.env

# 2. ngrok (token em ~/.config/ngrok/ngrok.yml)
cp deploy/ngrok/ngrok.yml.example ~/.config/ngrok/ngrok.yml
nano ~/.config/ngrok/ngrok.yml && chmod 600 ~/.config/ngrok/ngrok.yml

# 3. subir tudo manualmente
bash deploy/scripts/start-transobras.sh
```

Para liberar o auto-start via systemd:

```bash
sudo sed -i 's|{{REPO_DIR}}|/home/transobra/transobras-plataforma-completa|g' \
  deploy/systemd/transobras.service
sudo cp deploy/systemd/transobras.service /etc/systemd/system/transobras.service
sudo systemctl daemon-reload
rm ~/.transobras-service.disabled     # remove o bloqueio
sudo systemctl enable --now transobras.service
```

Para **desativar** novamente:

```bash
sudo systemctl disable --now transobras.service
touch ~/.transobras-service.disabled
cd evolution-api && docker compose stop
pkill -9 ngrok || true
```

## Compatibilidade do Docker Compose

Este servidor tem **docker-compose v1.29.2**, que falha ao recriar containers
com o Docker Engine atual (`KeyError: 'ContainerConfig'`). Os scripts em
`deploy/scripts/` detectam isso e usam `docker start` nos containers já
existentes (via `lib-compose.sh`), preservando volumes e a sessão do WhatsApp.
Se o domínio do túnel ou o `.env` mudar, instale o Compose v2
(`docker compose version`) antes de recriar containers.

## Comandos úteis

```bash
# containers (use o comando disponível no servidor)
docker-compose -f evolution-api/docker-compose.yml ps
docker-compose -f evolution-api/docker-compose.yml logs -f api
# equivalente com Compose v2: docker compose -f ... ps
docker exec evolution_redis redis-cli ping
docker exec evolution_postgres pg_isready

# instâncias WhatsApp
curl -s http://localhost:8080/instance/fetchInstances -H "apikey: $API_KEY"

# túnel
curl -s http://localhost:4040/api/tunnels
tail -f /tmp/ngrok.log

# Worker
curl -s https://transobras.suporte04.workers.dev/api/health
npx wrangler tail transobras
```

## Heartbeat do Supabase

Planos free pausam projetos após inatividade. Dois scripts mantêm atividade:

- `deploy/scripts/keepalive-watchdog.sh` — checagem leve a cada 5 min; dispara
  o heartbeat só na transição "rede caiu → voltou".
- `deploy/scripts/keepalive-supabase.sh` — uma leitura `GET /rest/v1/equipamentos`
  que gera atividade no banco sem gravar dados.

Logs: `~/.local/log/keepalive-supabase.log`.

## Portas em uso no servidor

| Porta | Serviço |
|---|---|
| 8080 | Evolution API (quando ativo) |
| 4040 | API de admin do ngrok |
| 8081 | Zabbix web |
| 5433 | Postgres da Agenda BA |
| 9000, 9909, 5963 | outros serviços locais |
