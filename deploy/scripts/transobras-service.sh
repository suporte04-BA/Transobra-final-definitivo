#!/usr/bin/env bash
# ============================================
# TRANSOBRA — wrapper usado pelo systemd
# Uso: transobras-service.sh {start|stop|restart}
# ============================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
export HOME="${HOME:-/home/transobra}"
export PATH="$HOME/.local/bin:$PATH"

NGROK_DOMAIN="${NGROK_DOMAIN:-president-unbundle-quill.ngrok-free.dev}"
NGROK_CONF="${NGROK_CONF:-$HOME/.config/ngrok/ngrok.yml}"

case "${1:-}" in
  start)
    # Trava explícita: sistema mantido desativado no servidor.
    if [[ -f "$HOME/.transobras-service.disabled" ]]; then
      echo "TransObra/Evolution desativado: inicialização automática bloqueada."
      exit 0
    fi
    cd "$REPO_DIR/evolution-api"
    /usr/bin/docker compose up -d
    sleep 15
    pkill -9 ngrok 2>/dev/null || true
    sleep 1
    ARGS=(http http://localhost:8080 --domain="$NGROK_DOMAIN")
    [[ -f "$NGROK_CONF" ]] && ARGS+=(--config="$NGROK_CONF")
    exec "$HOME/.local/bin/ngrok" "${ARGS[@]}"
    ;;
  stop)
    pkill -9 ngrok 2>/dev/null || true
    cd "$REPO_DIR/evolution-api"
    /usr/bin/docker compose stop
    ;;
  restart)
    "$0" stop
    sleep 3
    "$0" start
    ;;
  *)
    echo "Uso: $0 {start|stop|restart}" >&2
    exit 2
    ;;
esac
