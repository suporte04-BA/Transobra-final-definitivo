#!/usr/bin/env bash
# ============================================
# Heartbeat do projeto Supabase (evita pausa por inatividade no plano free)
# Faz UMA leitura via REST. Não grava dados e não altera o Worker.
# Uso: SUPABASE_URL=... SUPABASE_ANON_KEY=... bash keepalive-supabase.sh
#      (ou configure essas variáveis no ambiente / cron)
# ============================================
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$(cd "$SCRIPT_DIR/../.." && pwd)/.env"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  . "$ENV_FILE" 2>/dev/null || true
  set +a
fi

SUPABASE_URL="${SUPABASE_URL:-https://mbcdbclosomqpfboyffj.supabase.co}"
ANON_KEY="${SUPABASE_ANON_KEY:-${VITE_SUPABASE_ANON_KEY:-}}"
LOG="${KEEPALIVE_LOG:-$HOME/.local/log/keepalive-supabase.log}"

if [[ -z "$ANON_KEY" ]]; then
  echo "ERRO: defina SUPABASE_ANON_KEY (ou VITE_SUPABASE_ANON_KEY)."
  exit 1
fi

mkdir -p "$(dirname "$LOG")"
if [[ -f "$LOG" ]] && [[ "$(stat -c%s "$LOG" 2>/dev/null || echo 0)" -gt 524288 ]]; then
  tail -c 262144 "$LOG" > "${LOG}.tmp" && mv "${LOG}.tmp" "$LOG"
fi

TS="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
RESPONSE="$(curl -sS --max-time 20 -w '\nHTTP_CODE:%{http_code}' \
  -H "apikey: ${ANON_KEY}" -H 'Accept: application/json' \
  "${SUPABASE_URL}/rest/v1/equipamentos?select=id&limit=1" 2>&1)"
RC=$?
CODE="$(printf '%s\n' "$RESPONSE" | grep '^HTTP_CODE:' | tail -n1 | cut -d: -f2)"
BODY="$(printf '%s\n' "$RESPONSE" | grep -v '^HTTP_CODE:' | head -c 200)"

if [[ "$RC" -eq 0 ]] && { [[ "$CODE" == "200" ]] || [[ "$CODE" == "206" ]]; }; then
  printf '%s OK http=%s body=%s\n' "$TS" "$CODE" "$BODY" >> "$LOG"
  exit 0
fi
printf '%s FALHA curl_rc=%s http=%s body=%s\n' "$TS" "$RC" "${CODE:-sem-resposta}" "$BODY" >> "$LOG"
exit 1
