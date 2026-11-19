#!/usr/bin/env bash
# ==============================================================================
# Script para subir os ambientes do sistema (prod | dev | test)
# Uso:
#   ./scripts/up.sh          # Sobe produção (padrão)
#   ./scripts/up.sh prod     # Sobe produção
#   ./scripts/up.sh dev      # Sobe desenvolvimento com hot-reload
#   ./scripts/up.sh test     # Sobe os serviços base do ambiente de testes
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

ENV_TARGET="${1:-prod}"

case "${ENV_TARGET}" in
  prod|production)
    if [ ! -f ".env" ]; then
      echo "[ERRO] Arquivo .env não encontrado na raiz do projeto." >&2
      echo "Copie .env.example para .env e preencha os segredos antes de subir produção:" >&2
      echo "  cp .env.example .env && chmod 600 .env" >&2
      exit 1
    fi
    if grep -q "<PREENCHER_" .env; then
      echo "[ERRO] O arquivo .env ainda contém placeholders (<PREENCHER_...>)." >&2
      echo "Edite o arquivo .env com valores reais antes de subir produção." >&2
      exit 1
    fi
    echo "[up] Subindo ambiente de PRODUÇÃO..."
    docker compose --env-file .env -f docker-compose.yml up -d --build
    echo "[up] Ambiente de produção iniciado. Status dos containers:"
    docker compose --env-file .env -f docker-compose.yml ps
    ;;

  dev|development)
    echo "[up] Subindo ambiente de DESENVOLVIMENTO (hot-reload)..."
    docker compose -f docker-compose.dev.yml up -d --build
    echo "[up] Ambiente de desenvolvimento iniciado:"
    echo "  - Frontend (Vite): http://localhost:${DEV_FRONTEND_PORT:-5173}"
    echo "  - Backend (API):   http://localhost:${DEV_BACKEND_PORT:-8000}/api/v1/health"
    docker compose -f docker-compose.dev.yml ps
    ;;

  test|testing)
    echo "[up] Recriando ambiente de TESTES com banco PostgreSQL limpo e seed..."
    docker compose -f docker-compose.test.yml down -v --remove-orphans
    docker compose -f docker-compose.test.yml up -d --build --wait db backend nginx
    echo "[up] Ambiente de testes pronto e saudável:"
    echo "  - Frontend/Nginx (E2E): http://localhost:${TEST_FRONTEND_PORT:-4173}"
    echo "  - Backend (API):        http://localhost:${TEST_BACKEND_PORT:-8001}/api/v1/health"
    docker compose -f docker-compose.test.yml ps
    ;;

  *)
    echo "Uso: $0 [prod|dev|test]" >&2
    exit 1
    ;;
esac
