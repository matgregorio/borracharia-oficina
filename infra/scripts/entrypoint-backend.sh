#!/usr/bin/env sh
set -eu

echo "[entrypoint] Ambiente: ${APP_ENV:-development} | Fuso: ${TZ:-America/Sao_Paulo}"

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    if [ -f "/app/alembic.ini" ] && [ -d "/app/alembic" ]; then
        echo "[entrypoint] Executando migrações Alembic (alembic upgrade head)..."
        alembic upgrade head
    else
        echo "[entrypoint] Aviso: alembic.ini ou diretório alembic/ ainda não encontrado; pulando migração."
    fi
fi

if [ "${RUN_SEED:-false}" = "true" ]; then
    if [ -f "/app/app/seed.py" ]; then
        echo "[entrypoint] Executando seed inicial (python -m app.seed)..."
        python -m app.seed
    else
        echo "[entrypoint] Aviso: app/seed.py ainda não encontrado; pulando seed."
    fi
fi

echo "[entrypoint] Iniciando comando: $*"
exec "$@"
