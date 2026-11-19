#!/usr/bin/env bash
# ==============================================================================
# Script para atualizar o sistema em PRODUÇÃO com segurança
# Passos:
#   1. Dispara backup preventivo do banco de dados (se o banco já estiver rodando)
#   2. Reconstrói as imagens Docker de produção
#   3. Recria os containers aplicando migrações Alembic automaticamente
#   4. Verifica a saúde dos serviços e remove imagens órfãs antigas
# Uso:
#   ./scripts/update.sh
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

if [ ! -f ".env" ]; then
  echo "[ERRO] Arquivo .env não encontrado na raiz do projeto." >&2
  exit 1
fi

echo "[update] 1/4 Executando backup preventivo antes da atualização..."
if docker compose --env-file .env -f docker-compose.yml ps --status running | grep -q "borracharia-prod-backup"; then
  docker compose --env-file .env -f docker-compose.yml exec -T backup /usr/local/bin/run-backup.sh
else
  echo "[update] Container de backup não está em execução no momento; prosseguindo com a subida."
fi

echo "[update] 2/4 Construindo novas imagens de produção..."
docker compose --env-file .env -f docker-compose.yml build --pull

echo "[update] 3/4 Aplicando atualização e migrações de banco..."
docker compose --env-file .env -f docker-compose.yml up -d --remove-orphans

echo "[update] 4/4 Aguardando verificação de saúde (healthcheck) do backend e nginx..."
sleep 5
docker compose --env-file .env -f docker-compose.yml ps

echo "[update] Limpando imagens antigas não utilizadas..."
docker image prune -f

echo "[update] Atualização concluída com sucesso!"
