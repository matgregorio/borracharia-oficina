# syntax=docker/dockerfile:1
# ==============================================================================
# Dockerfile do Serviço de Backup (PostgreSQL pg_dump + gzip + rclone)
# Imagem com versão fixada, fuso America/Sao_Paulo e execução não root
# ==============================================================================

FROM postgres:16.6-alpine3.20

ENV TZ=America/Sao_Paulo

RUN apk add --no-cache \
        tzdata \
        rclone \
        ca-certificates \
        coreutils \
        findutils && \
    cp /usr/share/zoneinfo/America/Sao_Paulo /etc/localtime && \
    echo "America/Sao_Paulo" > /etc/timezone && \
    addgroup -g 10002 backupuser && \
    adduser -D -u 10002 -G backupuser -h /home/backupuser backupuser && \
    mkdir -p /backups /app/storage /home/backupuser/.config/rclone && \
    chown -R backupuser:backupuser /backups /home/backupuser && \
    chown 10001:10001 /app/storage && chmod 0755 /app/storage

COPY --chown=backupuser:backupuser infra/scripts/run-backup.sh /usr/local/bin/run-backup.sh
COPY --chown=backupuser:backupuser infra/scripts/backup-daemon.sh /usr/local/bin/backup-daemon.sh

RUN sed -i 's/\r$//' /usr/local/bin/run-backup.sh /usr/local/bin/backup-daemon.sh && \
    chmod 0755 /usr/local/bin/run-backup.sh /usr/local/bin/backup-daemon.sh

USER backupuser
WORKDIR /backups

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["sh", "-c", "test -f /tmp/backup_daemon_heartbeat && ! grep -q '^FAILED' /tmp/backup_last_status 2>/dev/null"]

CMD ["/usr/local/bin/backup-daemon.sh"]
