#!/usr/bin/env bash
# ==============================================================================
# Script para Disparo e Gestão de Backups (PostgreSQL + XMLs Fiscais)
# Gera dumps compactados (backup-borracharia-YYYYMMDD-HHMMSS.sql.gz) e arquivo
# compactado de XMLs/PDFs fiscais (backup-borracharia-fiscal-YYYYMMDD-HHMMSS.tar.gz)
# com checksum SHA-256, envio opcional ao Google Drive via rclone e retenção 30d.
#
# Uso:
#   ./scripts/backup.sh           # Dispara backup imediato
#   ./scripts/backup.sh run       # Dispara backup imediato
#   ./scripts/backup.sh list      # Lista backups locais no volume /backups
#   ./scripts/backup.sh status    # Exibe o status da última execução e logs
#   ./scripts/backup.sh verify <nome-do-arquivo.sql.gz|.tar.gz> # Valida integridade
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

if [ ! -f ".env" ]; then
  echo "[ERRO] Arquivo .env não encontrado na raiz do projeto." >&2
  echo "Copie .env.example para .env e preencha as variáveis necessárias." >&2
  exit 1
fi

ACTION="${1:-run}"
TARGET_FILE="${2:-}"

# Executa comando no container de backup (via exec se em execução, ou via run --rm)
run_in_backup_container() {
  if docker compose --env-file .env -f docker-compose.yml ps --status running 2>/dev/null | grep -q -E "(backup|borracharia-prod-backup)"; then
    docker compose --env-file .env -f docker-compose.yml exec -T backup "$@"
  else
    docker compose --env-file .env -f docker-compose.yml run --rm --no-deps backup "$@"
  fi
}

run_in_backup_container_with_file() {
  local file_basename="$1"
  shift
  if docker compose --env-file .env -f docker-compose.yml ps --status running 2>/dev/null | grep -q -E "(backup|borracharia-prod-backup)"; then
    docker compose --env-file .env -f docker-compose.yml exec -T -e FILE_BASENAME="${file_basename}" backup "$@"
  else
    docker compose --env-file .env -f docker-compose.yml run --rm --no-deps -e FILE_BASENAME="${file_basename}" backup "$@"
  fi
}

case "${ACTION}" in
  run)
    echo "[backup] Disparando rotina de backup consistente (PostgreSQL + XMLs fiscais)..."
    run_in_backup_container /usr/local/bin/run-backup.sh
    echo "[backup] Concluído. Status:"
    run_in_backup_container cat /tmp/backup_last_status 2>/dev/null || true
    ;;

  list)
    echo "[backup] Backups salvos no volume /backups:"
    run_in_backup_container ls -lh /backups
    ;;

  status)
    echo "[backup] Status da última execução:"
    run_in_backup_container cat /tmp/backup_last_status 2>/dev/null || echo "[backup] Nenhum status registrado ainda."
    echo ""
    echo "[backup] Últimas 30 linhas do log operacional (/backups/backup.log):"
    run_in_backup_container tail -n 30 /backups/backup.log 2>/dev/null || true
    ;;

  verify)
    if [ -z "${TARGET_FILE}" ]; then
      echo "Uso: $0 verify <nome-do-arquivo.sql.gz|.tar.gz>" >&2
      exit 1
    fi
    FILE_BASENAME="$(basename "${TARGET_FILE}")"
    if [ -z "${FILE_BASENAME}" ] || [ "${FILE_BASENAME}" = "." ] || [ "${FILE_BASENAME}" = ".." ] || [[ ! "${FILE_BASENAME}" =~ ^[a-zA-Z0-9._-]+$ ]]; then
      echo "[ERRO] Nome de arquivo de backup inválido: ${FILE_BASENAME}" >&2
      exit 1
    fi
    echo "[backup] Validando integridade de /backups/${FILE_BASENAME}..."
    run_in_backup_container_with_file "${FILE_BASENAME}" sh -ec '
      cd /backups
      if [ ! -f "${FILE_BASENAME}" ]; then
        echo "[ERRO] Arquivo /backups/${FILE_BASENAME} não encontrado." >&2
        exit 1
      fi
      echo "-> Testando descompactação gzip..."
      gzip -t "${FILE_BASENAME}"
      echo "-> Gzip test OK."
      case "${FILE_BASENAME}" in
        *.tar.gz)
          echo "-> Testando estrutura tar..."
          tar -tzf "${FILE_BASENAME}" >/dev/null
          echo "-> Tar test OK."
          ;;
      esac
      if [ -f "${FILE_BASENAME}.sha256" ]; then
        echo "-> Conferindo checksum SHA-256..."
        sha256sum -c "${FILE_BASENAME}.sha256"
      else
        echo "-> Aviso: arquivo .sha256 não encontrado para verificação de hash."
      fi
      echo "-> Arquivo íntegro e validado!"
    '
    ;;

  *)
    echo "Uso: $0 [run|list|status|verify <arquivo>]" >&2
    exit 1
    ;;
esac
