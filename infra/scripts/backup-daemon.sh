#!/usr/bin/env sh
# ==============================================================================
# Daemon não root de agendamento diário de backup (fuso America/Sao_Paulo)
# ==============================================================================
set -eu

export TZ="${TZ:-America/Sao_Paulo}"
SCHEDULE_TIME="${BACKUP_SCHEDULE_TIME:-03:00}"
STATUS_FILE="/tmp/backup_last_status"
HEARTBEAT_FILE="/tmp/backup_daemon_heartbeat"

echo "[backup-daemon] Iniciado como usuário $(id -un) (UID $(id -u)) no fuso ${TZ}."
echo "[backup-daemon] Horário diário configurado: ${SCHEDULE_TIME} | Retenção: ${BACKUP_RETENTION_DAYS:-30} dias."

echo "READY $(date '+%Y-%m-%dT%H:%M:%S%z')" > "${STATUS_FILE}"
date '+%s' > "${HEARTBEAT_FILE}"

# Se configurado para rodar backup imediatamente ao iniciar o container
if [ "${BACKUP_ON_STARTUP:-false}" = "true" ]; then
    echo "[backup-daemon] Executando backup inicial de subida (BACKUP_ON_STARTUP=true)..."
    /usr/local/bin/run-backup.sh || echo "[backup-daemon] Aviso: backup inicial falhou; verifique os logs."
fi

LAST_RUN_DATE=""

while true; do
    date '+%s' > "${HEARTBEAT_FILE}"
    CURRENT_DATE="$(date '+%Y-%m-%d')"
    CURRENT_HM="$(date '+%H:%M')"

    if [ "${CURRENT_HM}" = "${SCHEDULE_TIME}" ] && [ "${LAST_RUN_DATE}" != "${CURRENT_DATE}" ]; then
        echo "[backup-daemon] Horário agendado atingido (${CURRENT_DATE} ${CURRENT_HM}). Disparando run-backup.sh..."
        if /usr/local/bin/run-backup.sh; then
            LAST_RUN_DATE="${CURRENT_DATE}"
        else
            echo "[backup-daemon] ERRO na execução agendada em ${CURRENT_DATE} ${CURRENT_HM}."
            LAST_RUN_DATE="${CURRENT_DATE}"
        fi
    fi

    sleep 30
done
