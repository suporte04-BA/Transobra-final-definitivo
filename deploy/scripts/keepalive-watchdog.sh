#!/usr/bin/env bash
# ============================================
# Watchdog de rede do heartbeat do Supabase.
# Dispara o heartbeat apenas na transição rede caiu -> rede voltou.
# Roda via cron a cada 5 minutos.
# ============================================
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$(cd "$SCRIPT_DIR/../.." && pwd)/.env"
[[ -f "$ENV_FILE" ]] && { set -a; . "$ENV_FILE" 2>/dev/null || true; set +a; }

BASE="${KEEPALIVE_STATE_DIR:-$HOME/.local}"
STATE="${BASE}/state/keepalive-net.state"
LOG="${KEEPALIVE_LOG:-$HOME/.local/log/keepalive-supabase.log}"
SUPABASE_URL="${SUPABASE_URL:-https://mbcdbclosomqpfboyffj.supabase.co}"
ANON_KEY="${SUPABASE_ANON_KEY:-${VITE_SUPABASE_ANON_KEY:-}}"
HEARTBEAT="$SCRIPT_DIR/keepalive-supabase.sh"
TS="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

mkdir -p "$(dirname "$STATE")" "$(dirname "$LOG")"

# Checagem leve de conectividade (não consulta o banco).
if curl -fsS -o /dev/null --max-time 10 -H "apikey: ${ANON_KEY}" \
    "${SUPABASE_URL}/rest/v1/equipamentos?select=id&limit=1" 2>/dev/null; then
  CURRENT="up"
else
  CURRENT="down"
fi

PREVIOUS="unknown"
[[ -f "$STATE" ]] && PREVIOUS="$(cat "$STATE" 2>/dev/null || echo unknown)"
printf '%s\n' "$CURRENT" > "$STATE"

if [[ "$CURRENT" == "up" && "$PREVIOUS" != "up" ]]; then
  printf '%s EVENTO rede voltou (anterior: %s) -> heartbeat\n' "$TS" "$PREVIOUS" >> "$LOG"
  "$HEARTBEAT" || true
elif [[ "$CURRENT" == "down" && "$PREVIOUS" != "down" ]]; then
  printf '%s EVENTO rede caiu -> aguardando reconexão\n' "$TS" >> "$LOG"
fi
exit 0
