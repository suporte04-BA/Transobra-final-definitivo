#!/usr/bin/env bash
# ============================================
# TRANSOBRA — iniciar tudo (Linux/servidor)
# Uso: bash iniciar.sh
#   COMPOSE_DIR=/opt/transobras bash iniciar.sh   # usa o .env real do servidor
# ============================================
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
SCRIPT_DIR="$(pwd)"
PORT="${PORT:-2999}"

echo "============================================"
echo " TRANSOBRA - INICIALIZACAO COMPLETA"
echo "============================================"

echo "[1/5] Dependencias..."
[[ -d node_modules ]] || npm ci

echo "[2/5] Configuracao..."
[[ -f .env ]] || cp .env.example .env

echo "[3/5] Evolution API - opcional..."
COMPOSE_DIR="${COMPOSE_DIR:-$SCRIPT_DIR/evolution-api}"
if [[ -f "$COMPOSE_DIR/.env" ]]; then
  # shellcheck source=deploy/scripts/lib-compose.sh
  source "$SCRIPT_DIR/deploy/scripts/lib-compose.sh"
  (cd "$COMPOSE_DIR" && compose_up)
  echo "      Evolution API iniciada"
else
  echo "      AVISO: $COMPOSE_DIR/.env ausente - pulando"
fi

echo "[4/5] Tunel ngrok - opcional..."
if command -v ngrok >/dev/null 2>&1 || [[ -x "$HOME/.local/bin/ngrok" ]]; then
  bash "$SCRIPT_DIR/deploy/scripts/start-ngrok.sh" || echo "      AVISO: ngrok falhou"
else
  echo "      AVISO: ngrok nao encontrado - pulando"
fi

echo "[5/5] Aplicacao web na porta $PORT..."
[[ -f dist/index.html ]] || npm run build

# Evita duplicar instancia
if [[ -f "$SCRIPT_DIR/.preview.pid" ]] && kill -0 "$(cat "$SCRIPT_DIR/.preview.pid")" 2>/dev/null; then
  echo "      Servidor ja esta rodando (PID $(cat "$SCRIPT_DIR/.preview.pid"))"
else
  nohup env PORT="$PORT" npm run serve > "$SCRIPT_DIR/preview.log" 2>&1 &
  echo $! > "$SCRIPT_DIR/.preview.pid"
  sleep 5
fi

echo ""
echo "============================================"
echo " PRONTO - TRANSOBRA ATIVO"
echo "============================================"
echo " Web:   http://localhost:$PORT"
echo " LAN:   http://192.168.0.94:$PORT"
echo " API:   http://localhost:$PORT/api/health"
echo " Teste: BASE_URL=http://192.168.0.94:$PORT npm run test:smoke"
echo " Parar: kill \$(cat .preview.pid) ; pkill -f ngrok"
echo "============================================"
