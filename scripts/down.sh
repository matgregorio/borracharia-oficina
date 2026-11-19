#!/usr/bin/env bash
# ==============================================================================
# Script para parar os ambientes do sistema (prod | dev | test)
# Uso:
#   ./scripts/down.sh          # Para produção (preserva volumes de dados)
#   ./scripts/down.sh prod     # Para produção (preserva volumes de dados)
#   ./scripts/down.sh dev      # Para desenvolvimento (preserva banco dev)
#   ./scripts/down.sh test     # Para e limpa completamente o ambiente de testes
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

ENV_TARGET="${1:-prod}"

case "${ENV_TARGET}" in
  prod|production)
    echo "[down] Parando ambiente de PRODUÇÃO (volumes de dados preservados)..."
    if [ -f ".env" ]; then
      docker compose --env-file .env -f docker-compose.yml down --remove-orphans
    else
      docker compose -f docker-compose.yml down --remove-orphans
    fi
    ;;

  dev|development)
    echo "[down] Parando ambiente de DESENVOLVIMENTO..."
    docker compose -f docker-compose.dev.yml down --remove-orphans
    ;;

  test|testing)
    echo "[down] Parando e limpando ambiente de TESTES..."
    docker compose -f docker-compose.test.yml down -v --remove-orphans
    ;;

  *)
    echo "Uso: $0 [prod|dev|test]" >&2
    exit 1
    ;;
esac

echo "[down] Concluído."
