#!/usr/bin/env bash
# ============================================
# TransObra — exportar a imagem Docker pronta
# ============================================
# Gera docker/transobras-plataforma.tar.gz para
# compartilhar com quem nao tem Docker Hub.
#
#   bash scripts/exportar-imagem-docker.sh
#
# O arquivo gerado (~200 MB) NAO entra no Git
# (esta no .gitignore). Compartilhe pelo Drive,
# OneDrive, WeTransfer, pendrive ou GitHub Releases.
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE="${IMAGE:-transobras-plataforma:latest}"
OUT_DIR="docker"
OUT="$OUT_DIR/transobras-plataforma.tar.gz"

mkdir -p "$OUT_DIR"

echo "=========================================="
echo " Exportando imagem Docker do TransObra"
echo "=========================================="
echo " Imagem: $IMAGE"
echo " Destino: $OUT"
echo

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "[1/3] Imagem ausente — construindo..."
  docker build -t "$IMAGE" .
else
  echo "[1/3] Imagem ja existe localmente."
fi

echo "[2/3] Salvando (pode levar alguns minutos)..."
docker save "$IMAGE" | gzip -1 > "$OUT"

echo "[3/3] Verificando integridade..."
if ! gzip -t "$OUT"; then
  echo "[ERRO] Arquivo corrompido. Tente novamente."
  exit 1
fi

SIZE="$(du -h "$OUT" | cut -f1)"
echo
echo "=========================================="
echo " PRONTO: $OUT ($SIZE)"
echo "=========================================="
echo " Para usar em outro computador:"
echo "   1) copie o arquivo .tar.gz e o docker-compose.imagem.yml"
echo "   2) docker load -i transobras-plataforma.tar.gz"
echo "   3) docker compose -f docker-compose.imagem.yml up -d"
echo "   4) abra http://IP_DA_MAQUINA:2999"
