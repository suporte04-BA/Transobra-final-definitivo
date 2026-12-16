# ============================================
# Helpers de Docker Compose compartilhados
# ============================================
# Funciona com Docker Compose v2 ("docker compose") e v1 ("docker-compose").
# No servidor TransObra, o v1.29.2 falha ao recriar containers com Docker novo
# (KeyError: 'ContainerConfig') e pode renomear containers. Por isso, quando
# o v1 é detectado, usamos `docker start` dos containers existentes — sem
# recriar — preservando volumes e sessões do WhatsApp.

compose_cmd() {
  if docker compose version >/dev/null 2>&1; then
    docker compose "$@"
  else
    docker-compose "$@"
  fi
}

start_existing_containers() {
  # Nomes fixos do docker-compose.yml
  docker start evolution_postgres >/dev/null 2>&1 || true
  docker start evolution_redis >/dev/null 2>&1 || true
  sleep 3
  docker start evolution_api >/dev/null 2>&1 || true

  # Fallback por nome, caso os containers tenham prefixo do projeto
  for c in $(docker ps -a --format '{{.Names}}' | grep -E 'evolution_(postgres|redis)$' || true); do
    docker start "$c" >/dev/null 2>&1 || true
  done
  sleep 3
  for c in $(docker ps -a --format '{{.Names}}' | grep -E 'evolution_api$' || true); do
    docker start "$c" >/dev/null 2>&1 || true
  done
}

compose_up() {
  if docker compose version >/dev/null 2>&1; then
    compose_cmd up -d && return 0
  else
    local v
    v="$(docker-compose --version 2>/dev/null || true)"
    if printf '%s' "$v" | grep -qE 'version 1\.(2[0-9]|3[0-9])'; then
      echo "[aviso] $v detectado: usando 'docker start' (sem recriar containers)."
      start_existing_containers
      return 0
    fi
    compose_cmd up -d && return 0
  fi

  echo "[aviso] 'compose up -d' falhou; iniciando containers existentes."
  start_existing_containers
}

compose_stop() {
  if ! compose_cmd stop; then
    echo "[aviso] 'compose stop' falhou; parando containers diretamente."
    for c in $(docker ps -a --format '{{.Names}}' | grep -E 'evolution_(api|postgres|redis)$' || true); do
      docker stop "$c" >/dev/null 2>&1 || true
    done
  fi
}
