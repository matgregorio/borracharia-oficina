#!/usr/bin/env bash
# ==============================================================================
# Script Único para Subir o Ambiente Isolado de Testes e Rodar as Suítes
# Garante banco PostgreSQL limpo (tmpfs), migrações Alembic e seed a cada execução.
#
# Uso:
#   ./scripts/run-tests.sh              # Roda pytest + Playwright E2E
#   ./scripts/run-tests.sh pytest       # Roda apenas a suíte pytest do backend
#   ./scripts/run-tests.sh playwright   # Roda apenas a suíte Playwright E2E
#   ./scripts/run-tests.sh up-only      # Apenas sobe o ambiente limpo com seed e mantém rodando
#   ./scripts/run-tests.sh reset-db     # Recria apenas o banco limpo + migrações + seed rapidamente
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

MODE="${1:-all}"
COMPOSE_FILE="docker-compose.test.yml"

cleanup() {
  if [ "${MODE}" != "up-only" ] && [ "${MODE}" != "reset-db" ] && [ "${KEEP_TEST_ENV:-false}" != "true" ]; then
    echo "[test] Limpando containers e volumes temporários de teste..."
    docker compose -f "${COMPOSE_FILE}" down -v --remove-orphans >/dev/null 2>&1 || true
  fi
}

trap cleanup EXIT INT TERM

if [ "${MODE}" = "reset-db" ]; then
  echo "[test] Resetando banco PostgreSQL (tmpfs) e reaplicando migrações + seed..."
  docker compose -f "${COMPOSE_FILE}" rm -sfv db
  docker compose -f "${COMPOSE_FILE}" up -d --wait db
  docker compose -f "${COMPOSE_FILE}" restart backend
  docker compose -f "${COMPOSE_FILE}" up -d --wait backend nginx
  echo "[test] Banco limpo e seed reaplicados com sucesso!"
  exit 0
fi

echo "[test] 1. Removendo estado anterior para garantir banco 100% limpo..."
docker compose -f "${COMPOSE_FILE}" down -v --remove-orphans

if [ "${MODE}" = "pytest" ]; then
  echo "[test] 2. Subindo PostgreSQL limpo e executando migrações + suíte pytest..."
  docker compose -f "${COMPOSE_FILE}" up -d --wait db
  docker compose -f "${COMPOSE_FILE}" run --rm pytest
  echo "[test] Suíte pytest concluída com sucesso!"
  exit 0
fi

echo "[test] 2. Subindo PostgreSQL limpo, Backend (migrações + seed) e Nginx/Frontend..."
docker compose -f "${COMPOSE_FILE}" up -d --build --wait db backend nginx

if [ "${MODE}" = "up-only" ]; then
  echo "[test] Ambiente de testes no ar com banco limpo e seed aplicado:"
  echo "  - URL do App (Nginx/Frontend): http://localhost:${TEST_FRONTEND_PORT:-4173}"
  echo "  - URL da API (Backend):        http://localhost:${TEST_BACKEND_PORT:-8001}/api/v1/health"
  echo "  Para encerrar depois: ./scripts/down.sh test"
  exit 0
fi

if [ "${MODE}" = "all" ]; then
  echo "[test] 3. Executando suíte de testes do Backend (pytest)..."
  docker compose -f "${COMPOSE_FILE}" run --rm pytest
  echo "[test] 4. Recriando banco limpo + seed antes da suíte E2E (Playwright)..."
  docker compose -f "${COMPOSE_FILE}" down -v --remove-orphans
  docker compose -f "${COMPOSE_FILE}" up -d --wait db backend nginx
fi

if [ "${MODE}" = "all" ] || [ "${MODE}" = "playwright" ] || [ "${MODE}" = "e2e" ]; then
  echo "[test] Executando suíte E2E Mobile (Playwright: Android Chromium + iPhone WebKit)..."
  docker compose -f "${COMPOSE_FILE}" run --rm playwright
fi

echo "[test] Todas as verificações solicitadas (${MODE}) passaram com sucesso!"
