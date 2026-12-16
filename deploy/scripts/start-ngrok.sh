#!/usr/bin/env bash
# ============================================
# TRANSOBRA — iniciar túnel HTTPS para a Evolution API
# Uso: NGROK_AUTHTOKEN=... bash deploy/scripts/start-ngrok.sh
# ============================================
set -euo pipefail

NGROK_BIN="${NGROK_BIN:-$HOME/.local/bin/ngrok}"
NGROK_DOMAIN="${NGROK_DOMAIN:-president-unbundle-quill.ngrok-free.dev}"
NGROK_CONF="${NGROK_CONF:-$HOME/.config/ngrok/ngrok.yml}"
LOG="${NGROK_LOG:-/tmp/ngrok.log}"

pkill -9 ngrok 2>/dev/null || true
sleep 2

echo "[TransObra] Iniciando túnel para http://localhost:8080 ..."
ARGS=(http http://localhost:8080 --domain="$NGROK_DOMAIN")
[[ -f "$NGROK_CONF" ]] && ARGS+=(--config="$NGROK_CONF")
nohup "$NGROK_BIN" "${ARGS[@]}" > "$LOG" 2>&1 &
echo "[TransObra] ngrok PID: $!"
sleep 6

if curl -fsS --max-time 5 http://localhost:4040/api/tunnels >/dev/null 2>&1; then
  URL="$(curl -s http://localhost:4040/api/tunnels \
    | python3 -c 'import sys,json;print(json.load(sys.stdin)["tunnels"][0]["public_url"])' 2>/dev/null || true)"
  echo "[TransObra] Túnel ONLINE: ${URL:-$NGROK_DOMAIN}"
else
  echo "[TransObra] Falhou. Últimas linhas de $LOG:"
  tail -n 10 "$LOG" || true
  exit 1
fi
