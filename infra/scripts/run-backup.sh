#!/usr/bin/env sh
# ==============================================================================
# Script de execução de backup do PostgreSQL e XMLs Fiscais
# (pg_dump + tar.gz fiscal + sha256 + rclone + retenção de 30 dias)
# Executado pelo agendador diário do container backup ou manualmente.
# Nenhum segredo em texto claro ou argumento de linha de comando.
# ==============================================================================
set -eu

export TZ="${TZ:-America/Sao_Paulo}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
STORAGE_DIR="${STORAGE_DIR:-/app/storage}"
FISCAL_STORAGE_DIR="${FISCAL_STORAGE_DIR:-${STORAGE_DIR}/fiscal}"
LOG_FILE="${BACKUP_DIR}/backup.log"
STATUS_FILE="/tmp/backup_last_status"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
DB_HOST="${POSTGRES_HOST:-db}"
DB_PORT="${POSTGRES_PORT:-5432}"
DB_NAME="${POSTGRES_DB:-borracharia}"
DB_USER="${POSTGRES_USER:-borracharia_user}"
RCLONE_REMOTE="${RCLONE_REMOTE_NAME:-gdrive}"
RCLONE_FOLDER="${RCLONE_REMOTE_PATH:-borracharia-backups}"

TIMESTAMP="$(date '+%Y%m%d-%H%M%S')"
ISO_NOW="$(date '+%Y-%m-%dT%H:%M:%S%z')"
# Nomes padronizados conforme DEC-010, DEC-011, T-029 e T-036
BACKUP_FILENAME="backup-borracharia-${TIMESTAMP}.sql.gz"
BACKUP_FILEPATH="${BACKUP_DIR}/${BACKUP_FILENAME}"
CHECKSUM_FILEPATH="${BACKUP_FILEPATH}.sha256"

FISCAL_BACKUP_FILENAME="backup-borracharia-fiscal-${TIMESTAMP}.tar.gz"
FISCAL_BACKUP_FILEPATH="${BACKUP_DIR}/${FISCAL_BACKUP_FILENAME}"
FISCAL_CHECKSUM_FILEPATH="${FISCAL_BACKUP_FILEPATH}.sha256"
FISCAL_BACKUP_CREATED="false"

log_msg() {
    level="$1"
    shift
    msg="[$(date '+%Y-%m-%d %H:%M:%S %Z')] [${level}] $*"
    echo "${msg}"
    if [ -w "${BACKUP_DIR}" ] || [ -w "${LOG_FILE}" ]; then
        echo "${msg}" >> "${LOG_FILE}"
    fi
}

fail_backup() {
    reason="$1"
    log_msg "ERROR" "FALHA NO BACKUP: ${reason}"
    echo "FAILED $(date '+%Y-%m-%dT%H:%M:%S%z') ${reason}" > "${STATUS_FILE}"
    rm -f "${BACKUP_FILEPATH}.tmp" "${FISCAL_BACKUP_FILEPATH}.tmp"
    exit 1
}

mkdir -p "${BACKUP_DIR}"
chmod 0700 "${BACKUP_DIR}" 2>/dev/null || true

if [ -z "${POSTGRES_PASSWORD:-}" ]; then
    fail_backup "Variável POSTGRES_PASSWORD não definida no ambiente."
fi

# Configura arquivo .pgpass temporário com permissão 0600 (evita senha em ps/argv)
PGPASS_FILE="/tmp/.pgpass_$$"
trap 'rm -f "${PGPASS_FILE}" "${BACKUP_FILEPATH}.tmp" "${FISCAL_BACKUP_FILEPATH}.tmp"' EXIT INT TERM
umask 0077
printf "%s:%s:%s:%s:%s\n" "${DB_HOST}" "${DB_PORT}" "${DB_NAME}" "${DB_USER}" "${POSTGRES_PASSWORD}" > "${PGPASS_FILE}"
chmod 0600 "${PGPASS_FILE}"
export PGPASSFILE="${PGPASS_FILE}"

log_msg "INFO" "Iniciando pg_dump do banco '${DB_NAME}' em '${DB_HOST}:${DB_PORT}'..."

if ! pg_dump --host="${DB_HOST}" --port="${DB_PORT}" --username="${DB_USER}" \
    --dbname="${DB_NAME}" --format=plain --no-owner --no-acl --clean --if-exists \
    | gzip -9 > "${BACKUP_FILEPATH}.tmp"; then
    fail_backup "Erro durante execução do pg_dump ou compactação gzip."
fi

# Verifica integridade do arquivo compactado e se não está vazio
if [ ! -s "${BACKUP_FILEPATH}.tmp" ] || ! gzip -t "${BACKUP_FILEPATH}.tmp"; then
    fail_backup "Arquivo de backup gerado está vazio ou corrompido."
fi

mv "${BACKUP_FILEPATH}.tmp" "${BACKUP_FILEPATH}"
chmod 0600 "${BACKUP_FILEPATH}"
(cd "${BACKUP_DIR}" && sha256sum "${BACKUP_FILENAME}") > "${CHECKSUM_FILEPATH}"
chmod 0600 "${CHECKSUM_FILEPATH}"

FILE_SIZE="$(du -h "${BACKUP_FILEPATH}" | awk '{print $1}')"
log_msg "INFO" "Dump concluído com sucesso: ${BACKUP_FILENAME} (${FILE_SIZE})."

# Backup dos XMLs/PDFs fiscais autorizados (/app/storage/fiscal quando existir)
if [ -d "${FISCAL_STORAGE_DIR}" ]; then
    if [ ! -r "${FISCAL_STORAGE_DIR}" ] || [ ! -x "${FISCAL_STORAGE_DIR}" ]; then
        fail_backup "Sem permissão de leitura/acesso ao diretório fiscal '${FISCAL_STORAGE_DIR}'."
    fi

    if find "${FISCAL_STORAGE_DIR}" \( -type d -a \( ! -readable -o ! -executable \) \) -o \( -type f -a ! -readable \) | grep -q .; then
        fail_backup "Existem arquivos ou diretórios fiscais sem permissão de leitura em '${FISCAL_STORAGE_DIR}'."
    fi

    FISCAL_PARENT_DIR="$(dirname "${FISCAL_STORAGE_DIR}")"
    FISCAL_DIR_NAME="$(basename "${FISCAL_STORAGE_DIR}")"
    log_msg "INFO" "Compactando arquivos fiscais de '${FISCAL_STORAGE_DIR}'..."

    if ! tar -czf "${FISCAL_BACKUP_FILEPATH}.tmp" -C "${FISCAL_PARENT_DIR}" "${FISCAL_DIR_NAME}"; then
        fail_backup "Erro durante compactação dos arquivos fiscais em '${FISCAL_STORAGE_DIR}'."
    fi

    if [ ! -s "${FISCAL_BACKUP_FILEPATH}.tmp" ] || ! gzip -t "${FISCAL_BACKUP_FILEPATH}.tmp" || ! tar -tzf "${FISCAL_BACKUP_FILEPATH}.tmp" >/dev/null; then
        fail_backup "Arquivo de backup fiscal gerado está vazio ou corrompido."
    fi

    mv "${FISCAL_BACKUP_FILEPATH}.tmp" "${FISCAL_BACKUP_FILEPATH}"
    chmod 0600 "${FISCAL_BACKUP_FILEPATH}"
    (cd "${BACKUP_DIR}" && sha256sum "${FISCAL_BACKUP_FILENAME}") > "${FISCAL_CHECKSUM_FILEPATH}"
    chmod 0600 "${FISCAL_CHECKSUM_FILEPATH}"
    FISCAL_BACKUP_CREATED="true"

    FISCAL_SIZE="$(du -h "${FISCAL_BACKUP_FILEPATH}" | awk '{print $1}')"
    log_msg "INFO" "Backup fiscal concluído com sucesso: ${FISCAL_BACKUP_FILENAME} (${FISCAL_SIZE})."
else
    log_msg "INFO" "Diretório fiscal '${FISCAL_STORAGE_DIR}' inexistente nesta instalação; backup de XMLs fiscais ignorado."
fi

# Envio ao Google Drive via rclone (se configurado e habilitado)
if [ "${BACKUP_RCLONE_ENABLED:-false}" = "true" ]; then
    RCLONE_CONF="${RCLONE_CONFIG:-/home/backupuser/.config/rclone/rclone.conf}"
    if [ ! -f "${RCLONE_CONF}" ]; then
        fail_backup "BACKUP_RCLONE_ENABLED=true, mas arquivo rclone.conf não encontrado em ${RCLONE_CONF}."
    fi

    log_msg "INFO" "Enviando ${BACKUP_FILENAME} para ${RCLONE_REMOTE}:${RCLONE_FOLDER}/ via rclone..."
    if ! rclone copy "${BACKUP_FILEPATH}" "${RCLONE_REMOTE}:${RCLONE_FOLDER}/" --config "${RCLONE_CONF}" --stats-one-line; then
        fail_backup "Falha no envio do backup para ${RCLONE_REMOTE}:${RCLONE_FOLDER}/ via rclone."
    fi
    if ! rclone copy "${CHECKSUM_FILEPATH}" "${RCLONE_REMOTE}:${RCLONE_FOLDER}/" --config "${RCLONE_CONF}" --stats-one-line; then
        fail_backup "Falha no envio do checksum para ${RCLONE_REMOTE}:${RCLONE_FOLDER}/ via rclone."
    fi

    if [ "${FISCAL_BACKUP_CREATED}" = "true" ]; then
        log_msg "INFO" "Enviando ${FISCAL_BACKUP_FILENAME} para ${RCLONE_REMOTE}:${RCLONE_FOLDER}/ via rclone..."
        if ! rclone copy "${FISCAL_BACKUP_FILEPATH}" "${RCLONE_REMOTE}:${RCLONE_FOLDER}/" --config "${RCLONE_CONF}" --stats-one-line; then
            fail_backup "Falha no envio do backup fiscal para ${RCLONE_REMOTE}:${RCLONE_FOLDER}/ via rclone."
        fi
        if ! rclone copy "${FISCAL_CHECKSUM_FILEPATH}" "${RCLONE_REMOTE}:${RCLONE_FOLDER}/" --config "${RCLONE_CONF}" --stats-one-line; then
            fail_backup "Falha no envio do checksum fiscal para ${RCLONE_REMOTE}:${RCLONE_FOLDER}/ via rclone."
        fi
    fi

    log_msg "INFO" "Aplicando política de retenção remota (${RETENTION_DAYS} dias) em ${RCLONE_REMOTE}:${RCLONE_FOLDER}/..."
    if ! rclone delete "${RCLONE_REMOTE}:${RCLONE_FOLDER}/" --min-age "${RETENTION_DAYS}d" --config "${RCLONE_CONF}"; then
        log_msg "WARN" "Não foi possível remover arquivos antigos no destino remoto rclone."
    fi
else
    log_msg "INFO" "Envio externo rclone desabilitado (BACKUP_RCLONE_ENABLED=${BACKUP_RCLONE_ENABLED:-false}). Backup mantido localmente."
fi

# Retenção local (30 dias por padrão)
log_msg "INFO" "Aplicando retenção local (${RETENTION_DAYS} dias) em ${BACKUP_DIR}..."
find "${BACKUP_DIR}" -maxdepth 1 -type f \( \
    -name "backup-borracharia-*.sql.gz" -o -name "backup-borracharia-*.sql.gz.sha256" -o \
    -name "backup-borracharia-fiscal-*.tar.gz" -o -name "backup-borracharia-fiscal-*.tar.gz.sha256" -o \
    -name "borracharia_*.sql.gz" -o -name "borracharia_*.sql.gz.sha256" \
\) -mtime +"${RETENTION_DAYS}" -delete

if [ "${FISCAL_BACKUP_CREATED}" = "true" ]; then
    echo "OK ${ISO_NOW} ${BACKUP_FILENAME} ${FISCAL_BACKUP_FILENAME}" > "${STATUS_FILE}"
    log_msg "INFO" "SUCESSO NO BACKUP: ${BACKUP_FILENAME} + ${FISCAL_BACKUP_FILENAME}"
else
    echo "OK ${ISO_NOW} ${BACKUP_FILENAME}" > "${STATUS_FILE}"
    log_msg "INFO" "SUCESSO NO BACKUP: ${BACKUP_FILENAME}"
fi
