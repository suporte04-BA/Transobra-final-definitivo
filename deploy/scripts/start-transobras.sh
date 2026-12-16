#!/usr/bin/env bash
# ============================================
# TRANSOBRA — inicialização completa do stack local
#   Docker (Evolution API + Redis + Postgres) + túnel ngrok
#
# Uso:  bash deploy/scripts/start-transobras.sh
# ============================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_DIR="${COMPOSE_DIR:-$REPO_DIR/evolution-api}"
ENV_FILE="$COMPOSE_DIR/.env"

# Compatível com Docker Compose v2 ("docker compose") e v1 ("docker-compose"),
# com fallback para `docker start` quando o v1 falha ao recriar containers.
# shellcheck source=lib-compose.sh
source "$SCRIPT_DIR/lib-compose.sh"

GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; NC='\033[0m'

if [[ ! -f "$ENV_FILE" ]]; then
  echo -e "${RED}ERRO: $ENV_FILE não existe. Copie evolution-api/.env.example e preencha.${NC}"
  exit 1
fi

# Lê um valor do .env sem fazer "source" (há valores com espaços).
env_value() {
  grep -E "^$1=" "$ENV_FILE" | head -n1 | cut -d= -f2- | sed -E 's/^["'"'"']|["'"'"']$//g'
}

API_KEY="$(env_value AUTHENTICATION_API_KEY)"
NGROK_BIN="${NGROK_BIN:-$HOME/.local/bin/ngrok}"
NGROK_DOMAIN="${NGROK_DOMAIN:-president-unbundle-quill.ngrok-free.dev}"
NGROK_CONF="${NGROK_CONF:-$HOME/.config/ngrok/ngrok.yml}"
WORKER_URL="${WORKER_URL:-https://transobras.suporte04.workers.dev}"

echo -e "${YELLOW}=========================================="
echo "  TRANSOBRA - INICIANDO SISTEMA LOCAL"
echo "  $(date)"
echo -e "==========================================${NC}"

echo -e "${YELLOW}[1/4]${NC} Subindo containers..."
(cd "$COMPOSE_DIR" && compose_up)

echo -e "${YELLOW}[2/4]${NC} Aguardando Evolution API..."
for i in $(seq 1 30); do
  if curl -fsS --max-time 5 "http://localhost:8080/instance/fetchInstances" \
       -H "apikey: $API_KEY" >/dev/null 2>&1; then
    echo -e "${GREEN}  Evolution API pronta.${NC}"
    break
  fi
  [[ "$i" -eq 30 ]] && { echo -e "${RED}  Evolution API não respondeu.${NC}"; exit 1; }
  echo "  Aguardando... ($i/30)"
  sleep 2
done

echo -e "${YELLOW}[3/4]${NC} Iniciando túnel ngrok..."
pkill -9 ngrok 2>/dev/null || true
sleep 2
NGROK_ARGS=(http http://localhost:8080 --domain="$NGROK_DOMAIN")
[[ -f "$NGROK_CONF" ]] && NGROK_ARGS+=(--config="$NGROK_CONF")
nohup "$NGROK_BIN" "${NGROK_ARGS[@]}" > /tmp/ngrok.log 2>&1 &
echo "  ngrok PID: $!"
sleep 6
if curl -fsS --max-time 5 http://localhost:4040/api/tunnels >/dev/null 2>&1; then
  TUNNEL_URL="$(curl -s http://localhost:4040/api/tunnels \
    | python3 -c 'import sys,json;print(json.load(sys.stdin)["tunnels"][0]["public_url"])' 2>/dev/null || true)"
  echo -e "${GREEN}  Túnel ONLINE: ${TUNNEL_URL:-$NGROK_DOMAIN}${NC}"
else
  echo -e "${RED}  ngrok falhou — veja /tmp/ngrok.log${NC}"
  tail -n 5 /tmp/ngrok.log || true
fi

echo -e "${YELLOW}[4/4]${NC} Verificando integrações..."
echo -n "  Redis: "
docker exec evolution_redis redis-cli ping 2>/dev/null || echo "indisponível"
echo -n "  PostgreSQL: "
docker exec evolution_postgres pg_isready 2>/dev/null || echo "indisponível"
echo -n "  Worker: "
curl -fsS --max-time 10 "$WORKER_URL/api/health" 2>/dev/null || echo "indisponível"
echo -n "  WhatsApp: "
curl -fsS --max-time 10 "$WORKER_URL/api/whatsapp/status" 2>/dev/null || echo "indisponível"

echo -e "${GREEN}=========================================="
echo "  Stack local pronta (serviços NÃO ficam ativos automaticamente)"
echo "==========================================${NC}"
