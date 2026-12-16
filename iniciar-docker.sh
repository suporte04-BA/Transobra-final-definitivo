#!/usr/bin/env bash
# ============================================
# TransObra — iniciar via Docker (Linux/macOS)
# ============================================
# Sobe o container do TransObra e mostra o endereco
# para acesso por outros computadores da rede.
set -euo pipefail
cd "$(dirname "$0")"

echo "=========================================="
echo " TRANSOBRA - INICIAR VIA DOCKER"
echo "=========================================="

# --- 1. Docker instalado e rodando? ---
if ! command -v docker >/dev/null 2>&1; then
  echo "[ERRO] Docker nao encontrado."
  echo "Instale o Docker Engine: https://docs.docker.com/engine/install/"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "[ERRO] Docker instalado, mas o servico nao esta rodando."
  echo "No Linux: sudo systemctl start docker"
  exit 1
fi

if docker compose version >/dev/null 2>&1; then
  DC=(docker compose)
else
  DC=(docker-compose)
fi
echo "[1/4] Docker OK  (usando: ${DC[*]})"

# --- 2. Carregar imagem pre-construida, se houver ---
TAR=""
for f in docker/*.tar docker/*.tar.gz; do
  [ -e "$f" ] && TAR="$f"
done
if [ -n "$TAR" ]; then
  echo "[2/4] Carregando imagem: $TAR"
  if docker load -i "$TAR"; then
    echo "      Imagem carregada OK"
  else
    echo "      AVISO: falha ao carregar a imagem; sera construida do codigo-fonte."
  fi
else
  echo "[2/4] Nenhuma imagem pre-construida em docker/ — sera construida do codigo-fonte."
fi

# --- 3. Subir ---
echo "[3/4] Subindo o container..."
"${DC[@]}" -f docker-compose.yml up -d
"${DC[@]}" -f docker-compose.yml ps

# --- 4. Endereco de acesso ---
PORT_USADA="${PORT:-2999}"
IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
[ -z "$IP" ] && IP="$(ip -4 addr show scope global 2>/dev/null | awk -F'/' '/inet /{print $1}' | awk '{print $NF}' | head -1)"
[ -z "$IP" ] && IP="localhost"

echo
echo "=========================================="
echo " PRONTO - TRANSOBRA ATIVO VIA DOCKER"
echo "=========================================="
echo " Nesta maquina:  http://localhost:${PORT_USADA}"
echo " Outro PC (LAN): http://${IP}:${PORT_USADA}"
echo " Teste:          http://localhost:${PORT_USADA}/__local/health"
echo
echo " Ver logs: ${DC[*]} -f docker-compose.yml logs -f"
echo " Parar:    ${DC[*]} -f docker-compose.yml down"
echo "=========================================="
