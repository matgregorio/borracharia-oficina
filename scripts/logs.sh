#!/usr/bin/env bash
# ==============================================================================
# Script para acompanhar os logs dos containers
# Uso:
#   ./scripts/logs.sh                 # Todos os serviços de produção
#   ./scripts/logs.sh prod backend    # Apenas o serviço backend em produção
#   ./scripts/logs.sh dev             # Todos os serviços de desenvolvimento
#   ./scripts/logs.sh dev frontend    # Apenas o frontend em desenvolvimento
#   ./scripts/logs.sh test            # Todos os serviços de teste
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

ENV_TARGET="${1:-prod}"
SERVICE="${2:-}"

case "${ENV_TARGET}" in
  prod|production)
    COMPOSE_ARGS=(--env-file .env -f docker-compose.yml)
    ;;
  dev|development)
    COMPOSE_ARGS=(-f docker-compose.dev.yml)
    ;;
  test|testing)
    COMPOSE_ARGS=(-f docker-compose.test.yml)
    ;;
  *)
    # Permite `./scripts/logs.sh backend` assumindo ambiente prod
    COMPOSE_ARGS=(--env-file .env -f docker-compose.yml)
    SERVICE="${ENV_TARGET}"
    ;;
esac

if [ -n "${SERVICE}" ]; then
  docker compose "${COMPOSE_ARGS[@]}" logs -f --tail=200 "${SERVICE}"
else
  docker compose "${COMPOSE_ARGS[@]}" logs -f --tail=200
fi
