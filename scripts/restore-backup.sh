#!/usr/bin/env bash
# ==============================================================================
# Script de Restauração de Backup (PostgreSQL + XMLs Fiscais) — Fases 5 e 6
# Suporta restauração de arquivo local (no volume /backups ou caminho do host) ou
# download seguro do Google Drive via rclone antes de restaurar.
#
# Etapas executadas:
#   1. Validação de integridade (gzip -t, sha256sum e inspeção anti-path-traversal)
#   2. Backup de segurança preventivo do estado atual (banco + XMLs fiscais)
#   3. Interrupção do backend e desconexão de sessões ativas (pg_terminate_backend)
#   4. Restauração transacional atômica do PostgreSQL
#   5. Restauração atômica dos XMLs/PDFs fiscais em /app/storage/fiscal (UID 10001)
#   6. Validação pós-restore (tabelas/registros do banco e contagem fiscal)
#   7. Reinicialização do backend
#
# Uso:
#   ./scripts/restore-backup.sh <arquivo.sql.gz> [--fiscal-file <arquivo_fiscal.tar.gz>] [--skip-fiscal] [--from-remote] [--yes]
#   ./scripts/restore-backup.sh --fiscal-only <arquivo_fiscal.tar.gz> [--from-remote] [--yes]
#
# Exemplos:
#   ./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz
#   ./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --from-remote
#   ./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --fiscal-file backup-borracharia-fiscal-20261118-030000.tar.gz
#   ./scripts/restore-backup.sh --fiscal-only backup-borracharia-fiscal-20261118-030000.tar.gz
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

usage() {
  echo "Uso:" >&2
  echo "  $0 <arquivo_backup.sql.gz> [--fiscal-file <arquivo_fiscal.tar.gz>] [--skip-fiscal] [--from-remote] [--yes]" >&2
  echo "  $0 --fiscal-only <arquivo_fiscal.tar.gz> [--from-remote] [--yes]" >&2
  echo "" >&2
  echo "Para listar os backups disponíveis, execute: ./scripts/backup.sh list" >&2
  exit 1
}

if [ $# -lt 1 ]; then
  usage
fi

validate_archive_basename() {
  local name="$1"
  local label="$2"
  if [ -z "${name}" ] || [ "${name}" = "." ] || [ "${name}" = ".." ] || [[ ! "${name}" =~ ^[a-zA-Z0-9._-]+$ ]]; then
    echo "[ERRO] Nome de arquivo ${label} inválido: ${name}" >&2
    exit 1
  fi
}

BACKUP_ARG=""
FISCAL_ARG=""
FISCAL_ONLY="false"
SKIP_FISCAL="false"
FROM_REMOTE="false"
AUTO_CONFIRM="false"

while [ $# -gt 0 ]; do
  case "$1" in
    --from-remote)
      FROM_REMOTE="true"
      shift
      ;;
    --yes|-y)
      AUTO_CONFIRM="true"
      shift
      ;;
    --skip-fiscal)
      SKIP_FISCAL="true"
      shift
      ;;
    --fiscal-file)
      if [ $# -lt 2 ]; then
        echo "[ERRO] --fiscal-file requer o nome ou caminho do arquivo .tar.gz." >&2
        exit 1
      fi
      FISCAL_ARG="$2"
      shift 2
      ;;
    --fiscal-file=*)
      FISCAL_ARG="${1#--fiscal-file=}"
      shift
      ;;
    --fiscal-only)
      if [ $# -lt 2 ]; then
        echo "[ERRO] --fiscal-only requer o nome ou caminho do arquivo .tar.gz." >&2
        exit 1
      fi
      FISCAL_ONLY="true"
      FISCAL_ARG="$2"
      shift 2
      ;;
    --fiscal-only=*)
      FISCAL_ONLY="true"
      FISCAL_ARG="${1#--fiscal-only=}"
      shift
      ;;
    -h|--help)
      usage
      ;;
    -*)
      echo "[ERRO] Opção desconhecida: $1" >&2
      exit 1
      ;;
    *)
      if [ -z "${BACKUP_ARG}" ]; then
        BACKUP_ARG="$1"
      else
        echo "[ERRO] Argumento posicional inesperado: $1" >&2
        exit 1
      fi
      shift
      ;;
  esac
done

if [ "${FISCAL_ONLY}" = "true" ] && [ -n "${BACKUP_ARG}" ]; then
  echo "[ERRO] Não combine --fiscal-only com arquivo .sql.gz posicional." >&2
  exit 1
fi

if [ "${FISCAL_ONLY}" = "true" ] && [ "${SKIP_FISCAL}" = "true" ]; then
  echo "[ERRO] Não é possível combinar --fiscal-only com --skip-fiscal." >&2
  exit 1
fi

if [ "${FISCAL_ONLY}" != "true" ] && [ -z "${BACKUP_ARG}" ]; then
  usage
fi

if [ ! -f ".env" ]; then
  echo "[ERRO] Arquivo .env não encontrado na raiz do projeto." >&2
  exit 1
fi

RESTORE_DB="true"
BACKUP_BASENAME=""
AUTO_FISCAL_BASENAME=""
FISCAL_BASENAME=""
FISCAL_EXPLICIT="false"
HAS_FISCAL_BACKUP="false"

if [ "${FISCAL_ONLY}" = "true" ]; then
  RESTORE_DB="false"
  FISCAL_EXPLICIT="true"
else
  BACKUP_BASENAME="$(basename "${BACKUP_ARG}")"
  validate_archive_basename "${BACKUP_BASENAME}" "de backup do banco"
  if [[ "${BACKUP_BASENAME}" != *.sql.gz ]]; then
    echo "[ERRO] O arquivo do banco deve ter extensão .sql.gz (para restaurar apenas XMLs fiscais, use --fiscal-only)." >&2
    exit 1
  fi
  if [ "${SKIP_FISCAL}" != "true" ] && [ -z "${FISCAL_ARG}" ]; then
    if [[ "${BACKUP_BASENAME}" =~ ^backup-borracharia-([0-9]{8}-[0-9]{6})\.sql\.gz$ ]]; then
      AUTO_FISCAL_BASENAME="backup-borracharia-fiscal-${BASH_REMATCH[1]}.tar.gz"
    fi
  fi
fi

if [ -n "${FISCAL_ARG}" ]; then
  if [ "${SKIP_FISCAL}" = "true" ]; then
    echo "[ERRO] Não é possível combinar --fiscal-file com --skip-fiscal." >&2
    exit 1
  fi
  FISCAL_EXPLICIT="true"
  FISCAL_BASENAME="$(basename "${FISCAL_ARG}")"
  validate_archive_basename "${FISCAL_BASENAME}" "de backup fiscal"
  if [[ "${FISCAL_BASENAME}" != *.tar.gz ]]; then
    echo "[ERRO] O arquivo de backup fiscal deve ter extensão .tar.gz." >&2
    exit 1
  fi
fi

if [ "${AUTO_CONFIRM}" != "true" ]; then
  echo "=============================================================================="
  echo "ATENÇÃO: OPERAÇÃO DESTRUTIVA — RESTAURAÇÃO DE BACKUP"
  if [ "${RESTORE_DB}" = "true" ]; then
    echo "O banco de dados atual será substituído pelo conteúdo do backup:"
    echo "  Banco:  ${BACKUP_ARG} (remoto: ${FROM_REMOTE})"
  fi
  if [ "${FISCAL_EXPLICIT}" = "true" ]; then
    echo "  Fiscal: ${FISCAL_ARG} (substituirá /app/storage/fiscal; remoto: ${FROM_REMOTE})"
  elif [ -n "${AUTO_FISCAL_BASENAME}" ]; then
    echo "  Fiscal: ${AUTO_FISCAL_BASENAME} (restaurado automaticamente se existir)"
  else
    echo "  Fiscal: ignorado"
  fi
  echo "=============================================================================="
  read -r -p "Digite RESTAURAR (em maiúsculas) para confirmar: " CONFIRMATION
  if [ "${CONFIRMATION}" != "RESTAURAR" ]; then
    echo "[restore] Operação cancelada pelo usuário."
    exit 1
  fi
fi

# Garante que db e backup estejam ativos mesmo em cenários de recuperação do zero
if ! docker compose --env-file .env -f docker-compose.yml ps --status running backup 2>/dev/null | grep -q -E "(backup|borracharia-prod-backup)"; then
  echo "[restore] Iniciando serviços db e backup para executar a restauração..."
  docker compose --env-file .env -f docker-compose.yml up -d --wait db
  docker compose --env-file .env -f docker-compose.yml up -d backup
  sleep 2
fi

# Copia ou baixa o backup do banco quando aplicável
if [ "${RESTORE_DB}" = "true" ]; then
  if [ -f "${BACKUP_ARG}" ]; then
    echo "[restore] Copiando arquivo local '${BACKUP_ARG}' para o volume /backups..."
    docker compose --env-file .env -f docker-compose.yml cp "${BACKUP_ARG}" "backup:/backups/${BACKUP_BASENAME}"
    if [ -f "${BACKUP_ARG}.sha256" ]; then
      docker compose --env-file .env -f docker-compose.yml cp "${BACKUP_ARG}.sha256" "backup:/backups/${BACKUP_BASENAME}.sha256"
    fi
    if [ -n "${AUTO_FISCAL_BASENAME}" ]; then
      HOST_AUTO_FISCAL="$(dirname "${BACKUP_ARG}")/${AUTO_FISCAL_BASENAME}"
      if [ -f "${HOST_AUTO_FISCAL}" ]; then
        echo "[restore] Copiando arquivo fiscal correspondente '${HOST_AUTO_FISCAL}' para /backups..."
        docker compose --env-file .env -f docker-compose.yml cp "${HOST_AUTO_FISCAL}" "backup:/backups/${AUTO_FISCAL_BASENAME}"
        if [ -f "${HOST_AUTO_FISCAL}.sha256" ]; then
          docker compose --env-file .env -f docker-compose.yml cp "${HOST_AUTO_FISCAL}.sha256" "backup:/backups/${AUTO_FISCAL_BASENAME}.sha256"
        fi
        FISCAL_BASENAME="${AUTO_FISCAL_BASENAME}"
        HAS_FISCAL_BACKUP="true"
      fi
    fi
  elif [ "${FROM_REMOTE}" = "true" ]; then
    echo "[restore] Baixando '${BACKUP_BASENAME}' do Google Drive via rclone..."
    docker compose --env-file .env -f docker-compose.yml exec -T -e BACKUP_BASENAME="${BACKUP_BASENAME}" backup sh -ec '
      RCLONE_CONF="${RCLONE_CONFIG:-/home/backupuser/.config/rclone/rclone.conf}"
      RCLONE_REMOTE="${RCLONE_REMOTE_NAME:-gdrive}"
      RCLONE_FOLDER="${RCLONE_REMOTE_PATH:-borracharia-backups}"
      rclone copy "${RCLONE_REMOTE}:${RCLONE_FOLDER}/${BACKUP_BASENAME}" /backups/ --config "${RCLONE_CONF}"
      rclone copy "${RCLONE_REMOTE}:${RCLONE_FOLDER}/${BACKUP_BASENAME}.sha256" /backups/ --config "${RCLONE_CONF}" 2>/dev/null || true
    '
  fi
fi

# Copia ou baixa o arquivo fiscal (explícito ou auto-detectado)
if [ "${FISCAL_EXPLICIT}" = "true" ]; then
  if [ -f "${FISCAL_ARG}" ]; then
    echo "[restore] Copiando arquivo fiscal local '${FISCAL_ARG}' para o volume /backups..."
    docker compose --env-file .env -f docker-compose.yml cp "${FISCAL_ARG}" "backup:/backups/${FISCAL_BASENAME}"
    if [ -f "${FISCAL_ARG}.sha256" ]; then
      docker compose --env-file .env -f docker-compose.yml cp "${FISCAL_ARG}.sha256" "backup:/backups/${FISCAL_BASENAME}.sha256"
    fi
  elif [ "${FROM_REMOTE}" = "true" ]; then
    echo "[restore] Baixando arquivo fiscal '${FISCAL_BASENAME}' do Google Drive via rclone..."
    docker compose --env-file .env -f docker-compose.yml exec -T -e FISCAL_BASENAME="${FISCAL_BASENAME}" backup sh -ec '
      RCLONE_CONF="${RCLONE_CONFIG:-/home/backupuser/.config/rclone/rclone.conf}"
      RCLONE_REMOTE="${RCLONE_REMOTE_NAME:-gdrive}"
      RCLONE_FOLDER="${RCLONE_REMOTE_PATH:-borracharia-backups}"
      rclone copy "${RCLONE_REMOTE}:${RCLONE_FOLDER}/${FISCAL_BASENAME}" /backups/ --config "${RCLONE_CONF}"
      rclone copy "${RCLONE_REMOTE}:${RCLONE_FOLDER}/${FISCAL_BASENAME}.sha256" /backups/ --config "${RCLONE_CONF}" 2>/dev/null || true
    '
  fi
  HAS_FISCAL_BACKUP="true"
elif [ -n "${AUTO_FISCAL_BASENAME}" ] && [ "${HAS_FISCAL_BACKUP}" != "true" ]; then
  if [ "${FROM_REMOTE}" = "true" ]; then
    if docker compose --env-file .env -f docker-compose.yml exec -T -e AUTO_FISCAL_BASENAME="${AUTO_FISCAL_BASENAME}" backup sh -ec '
      RCLONE_CONF="${RCLONE_CONFIG:-/home/backupuser/.config/rclone/rclone.conf}"
      RCLONE_REMOTE="${RCLONE_REMOTE_NAME:-gdrive}"
      RCLONE_FOLDER="${RCLONE_REMOTE_PATH:-borracharia-backups}"
      if [ -n "$(rclone lsf "${RCLONE_REMOTE}:${RCLONE_FOLDER}/" --files-only --include "${AUTO_FISCAL_BASENAME}" --config "${RCLONE_CONF}" 2>/dev/null)" ]; then
        rclone copy "${RCLONE_REMOTE}:${RCLONE_FOLDER}/${AUTO_FISCAL_BASENAME}" /backups/ --config "${RCLONE_CONF}"
        rclone copy "${RCLONE_REMOTE}:${RCLONE_FOLDER}/${AUTO_FISCAL_BASENAME}.sha256" /backups/ --config "${RCLONE_CONF}" 2>/dev/null || true
        exit 0
      fi
      exit 1
    '; then
      FISCAL_BASENAME="${AUTO_FISCAL_BASENAME}"
      HAS_FISCAL_BACKUP="true"
    fi
  else
    if docker compose --env-file .env -f docker-compose.yml exec -T -e AUTO_FISCAL_BASENAME="${AUTO_FISCAL_BASENAME}" backup sh -ec '
      test -f "/backups/${AUTO_FISCAL_BASENAME}"
    '; then
      FISCAL_BASENAME="${AUTO_FISCAL_BASENAME}"
      HAS_FISCAL_BACKUP="true"
    fi
  fi

  if [ "${HAS_FISCAL_BACKUP}" != "true" ]; then
    echo "[restore] Nenhum backup fiscal correspondente (${AUTO_FISCAL_BASENAME}) encontrado; restaurando apenas o banco de dados."
  fi
fi

echo "[restore] 1/7 Validando integridade dos arquivos de backup..."
if [ "${RESTORE_DB}" = "true" ]; then
  docker compose --env-file .env -f docker-compose.yml exec -T -e BACKUP_BASENAME="${BACKUP_BASENAME}" backup sh -ec '
    cd /backups
    if [ ! -f "${BACKUP_BASENAME}" ]; then
      echo "[ERRO] Arquivo /backups/${BACKUP_BASENAME} não encontrado." >&2
      exit 1
    fi
    gzip -t "${BACKUP_BASENAME}"
    if [ -f "${BACKUP_BASENAME}.sha256" ]; then
      sha256sum -c "${BACKUP_BASENAME}.sha256"
    fi
  '
fi

if [ "${HAS_FISCAL_BACKUP}" = "true" ]; then
  echo "[restore] Validando integridade e segurança anti-path-traversal de /backups/${FISCAL_BASENAME}..."
  docker compose --env-file .env -f docker-compose.yml exec -T -e FISCAL_BASENAME="${FISCAL_BASENAME}" backup sh -ec '
    cd /backups
    if [ ! -f "${FISCAL_BASENAME}" ]; then
      echo "[ERRO] Arquivo fiscal /backups/${FISCAL_BASENAME} não encontrado." >&2
      exit 1
    fi
    gzip -t "${FISCAL_BASENAME}"
    if [ -f "${FISCAL_BASENAME}.sha256" ]; then
      sha256sum -c "${FISCAL_BASENAME}.sha256"
    fi
    if ! tar -tzf "${FISCAL_BASENAME}" | awk '\''
      /^\// || /(^|\/)\.\.(\/|$)/ || ($0 != "fiscal" && $0 !~ /^fiscal\//) {
        printf("[ERRO] Caminho não permitido no arquivo fiscal: %s\n", $0) > "/dev/stderr";
        bad = 1;
      }
      END { exit bad ? 1 : 0 }
    '\''; then
      exit 1
    fi
    if ! tar -tvzf "${FISCAL_BASENAME}" | awk '\''
      substr($1, 1, 1) !~ /^[-d]$/ {
        printf("[ERRO] Tipo de entrada não permitido no tar fiscal (%s): %s\n", substr($1, 1, 1), $0) > "/dev/stderr";
        bad = 1;
      }
      END { exit bad ? 1 : 0 }
    '\''; then
      exit 1
    fi
  '
fi

echo "[restore] 2/7 Gerando backup de segurança preventivo do estado atual..."
docker compose --env-file .env -f docker-compose.yml exec -T backup /usr/local/bin/run-backup.sh

echo "[restore] 3/7 Parando o backend para evitar escritas concorrentes..."
docker compose --env-file .env -f docker-compose.yml stop backend

if [ "${RESTORE_DB}" = "true" ]; then
  echo "[restore] Encerrando sessões ativas no PostgreSQL..."
  docker compose --env-file .env -f docker-compose.yml exec -T backup sh -ec '
    PGPASS_FILE="/tmp/.pgpass_restore_$$"
    trap "rm -f ${PGPASS_FILE}" EXIT INT TERM
    umask 0077
    printf "%s:%s:%s:%s:%s\n" "${POSTGRES_HOST:-db}" "${POSTGRES_PORT:-5432}" "${POSTGRES_DB}" "${POSTGRES_USER}" "${POSTGRES_PASSWORD}" > "${PGPASS_FILE}"
    chmod 0600 "${PGPASS_FILE}"
    export PGPASSFILE="${PGPASS_FILE}"

    psql \
      --host="${POSTGRES_HOST:-db}" \
      --port="${POSTGRES_PORT:-5432}" \
      --username="${POSTGRES_USER}" \
      --dbname="${POSTGRES_DB}" \
      --command="SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid();" >/dev/null 2>&1 || true
  '

  echo "[restore] 4/7 Restaurando o banco de dados a partir de /backups/${BACKUP_BASENAME}..."
  docker compose --env-file .env -f docker-compose.yml exec -T -e BACKUP_BASENAME="${BACKUP_BASENAME}" backup sh -ec '
    PGPASS_FILE="/tmp/.pgpass_restore_$$"
    trap "rm -f ${PGPASS_FILE}" EXIT INT TERM
    umask 0077
    printf "%s:%s:%s:%s:%s\n" "${POSTGRES_HOST:-db}" "${POSTGRES_PORT:-5432}" "${POSTGRES_DB}" "${POSTGRES_USER}" "${POSTGRES_PASSWORD}" > "${PGPASS_FILE}"
    chmod 0600 "${PGPASS_FILE}"
    export PGPASSFILE="${PGPASS_FILE}"

    gunzip -c "/backups/${BACKUP_BASENAME}" | psql \
      --host="${POSTGRES_HOST:-db}" \
      --port="${POSTGRES_PORT:-5432}" \
      --username="${POSTGRES_USER}" \
      --dbname="${POSTGRES_DB}" \
      --set ON_ERROR_STOP=on \
      --single-transaction
  '
else
  echo "[restore] 4/7 Restauração do banco ignorada (--fiscal-only)."
fi

if [ "${HAS_FISCAL_BACKUP}" = "true" ]; then
  echo "[restore] 5/7 Restaurando XMLs/PDFs fiscais em /app/storage/fiscal a partir de /backups/${FISCAL_BASENAME}..."
  docker compose --env-file .env -f docker-compose.yml exec -T -e FISCAL_BASENAME="${FISCAL_BASENAME}" backup sh -ec '
    cat "/backups/${FISCAL_BASENAME}"
  ' | docker compose --env-file .env -f docker-compose.yml run --rm -T --no-deps --entrypoint python backend -c '
import os
import pathlib
import shutil
import sys
import tarfile
import tempfile

storage_dir = pathlib.Path(os.environ.get("STORAGE_DIR", "/app/storage")).resolve()
storage_dir.mkdir(parents=True, exist_ok=True)
fiscal_dir = storage_dir / "fiscal"

tmp_tar_path = None
staging_dir = pathlib.Path(tempfile.mkdtemp(prefix=".fiscal_restore_", dir=storage_dir))
backup_old_dir = None

try:
    with tempfile.NamedTemporaryFile(dir=storage_dir, prefix=".fiscal_archive_", suffix=".tar.gz", delete=False) as tmp_f:
        tmp_tar_path = pathlib.Path(tmp_f.name)
        shutil.copyfileobj(sys.stdin.buffer, tmp_f)

    with tarfile.open(tmp_tar_path, mode="r:gz") as tf:
        members = tf.getmembers()
        for member in members:
            if not (member.isdir() or member.isreg()):
                raise ValueError(f"Tipo de entrada nao permitido no tar: {member.name}")
            if member.issym() or member.islnk() or member.isdev():
                raise ValueError(f"Link ou dispositivo nao permitido no tar: {member.name}")
            p = pathlib.PurePosixPath(member.name)
            if p.is_absolute() or ".." in p.parts or not p.parts or p.parts[0] != "fiscal":
                raise ValueError(f"Caminho fora de fiscal/ rejeitado: {member.name}")
            dest = (staging_dir / p).resolve()
            if not dest.is_relative_to(staging_dir.resolve()):
                raise ValueError(f"Path traversal detectado: {member.name}")

        for member in members:
            p = pathlib.PurePosixPath(member.name)
            dest = (staging_dir / p).resolve()
            if member.isdir():
                dest.mkdir(parents=True, exist_ok=True)
                os.chmod(dest, 0o755)
            elif member.isreg():
                dest.parent.mkdir(parents=True, exist_ok=True)
                os.chmod(dest.parent, 0o755)
                src = tf.extractfile(member)
                if src is None:
                    raise ValueError(f"Falha ao ler membro do arquivo: {member.name}")
                with src, open(dest, "wb") as out:
                    shutil.copyfileobj(src, out)
                os.chmod(dest, 0o644)

    staged_fiscal = staging_dir / "fiscal"
    if not staged_fiscal.exists():
        staged_fiscal.mkdir(parents=True, exist_ok=True)
    for root_p, dirs_p, _ in os.walk(staged_fiscal):
        os.chmod(root_p, 0o755)
        for d in dirs_p:
            os.chmod(os.path.join(root_p, d), 0o755)

    if fiscal_dir.exists():
        backup_old_dir = storage_dir / f".fiscal_previous_{os.getpid()}"
        if backup_old_dir.exists():
            shutil.rmtree(backup_old_dir)
        shutil.move(str(fiscal_dir), str(backup_old_dir))

    shutil.move(str(staged_fiscal), str(fiscal_dir))

    if backup_old_dir is not None and backup_old_dir.exists():
        shutil.rmtree(backup_old_dir)

    file_count = sum(1 for item in fiscal_dir.rglob("*") if item.is_file())
    print(f"[restore] Arquivos fiscais restaurados em {fiscal_dir}: {file_count} arquivo(s).")
except Exception:
    if backup_old_dir is not None and backup_old_dir.exists() and not fiscal_dir.exists():
        shutil.move(str(backup_old_dir), str(fiscal_dir))
    raise
finally:
    if tmp_tar_path is not None and tmp_tar_path.exists():
        tmp_tar_path.unlink(missing_ok=True)
    if staging_dir.exists():
        shutil.rmtree(staging_dir, ignore_errors=True)
'
else
  echo "[restore] 5/7 Restauração de arquivos fiscais não aplicável nesta execução."
fi

echo "[restore] 6/7 Validando integridade pós-restore..."
if [ "${RESTORE_DB}" = "true" ]; then
  docker compose --env-file .env -f docker-compose.yml exec -T backup sh -ec '
    PGPASS_FILE="/tmp/.pgpass_restore_$$"
    trap "rm -f ${PGPASS_FILE}" EXIT INT TERM
    umask 0077
    printf "%s:%s:%s:%s:%s\n" "${POSTGRES_HOST:-db}" "${POSTGRES_PORT:-5432}" "${POSTGRES_DB}" "${POSTGRES_USER}" "${POSTGRES_PASSWORD}" > "${PGPASS_FILE}"
    chmod 0600 "${PGPASS_FILE}"
    export PGPASSFILE="${PGPASS_FILE}"

    echo "--- Resumo Pós-Restauração (PostgreSQL) ---"
    psql --host="${POSTGRES_HOST:-db}" --port="${POSTGRES_PORT:-5432}" --username="${POSTGRES_USER}" --dbname="${POSTGRES_DB}" --tuples-only --no-align --command="
      SELECT '\''Total de tabelas restauradas: '\'' || count(*) FROM information_schema.tables WHERE table_schema = '\''public'\'';
    "
    psql --host="${POSTGRES_HOST:-db}" --port="${POSTGRES_PORT:-5432}" --username="${POSTGRES_USER}" --dbname="${POSTGRES_DB}" --command="
      SELECT
        (SELECT count(*) FROM units) AS units,
        (SELECT count(*) FROM users) AS users,
        (SELECT count(*) FROM clients) AS clients,
        (SELECT count(*) FROM vehicles) AS vehicles,
        (SELECT count(*) FROM unit_modules) AS modules;
    "
  '
fi

if [ "${HAS_FISCAL_BACKUP}" = "true" ]; then
  docker compose --env-file .env -f docker-compose.yml exec -T backup sh -ec '
    if [ ! -d "/app/storage/fiscal" ]; then
      echo "[ERRO] Diretório /app/storage/fiscal ausente após restauração." >&2
      exit 1
    fi
    count="$(find /app/storage/fiscal -type f | wc -l | tr -d " ")"
    echo "--- Resumo Pós-Restauração (Fiscal Storage): ${count} arquivo(s) em /app/storage/fiscal ---"
  '
fi

echo "[restore] 7/7 Reiniciando backend..."
docker compose --env-file .env -f docker-compose.yml start backend

echo "[restore] Restauração concluída e validada com sucesso!"
