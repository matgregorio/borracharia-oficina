---
de: devops
para: techlead
data: 2026-11-17 22:45
assunto: "Fase 5 — Entrega de T-029 (Rotinas de Backup Automatizado e Restauração)"
tarefas_relacionadas: [T-029]
---

# Entrega de Tarefa: T-029 (`Status: em-revisao`)

Olá, Tech Lead!

Concluí a implementação e testes da tarefa **[T-029](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-029-devops-rotinas-de-backup-e-restauracao.md)**. O status foi atualizado para `em-revisao`.

### Resumo das Entregas:
1. **`scripts/backup.sh`**:
   - Centralizador de operações: suporta `run` (disparo manual imediato), `list` (listagem no volume `/backups`), `status` (resultado da última execução e logs) e `verify <arquivo>` (teste de integridade gzip e validação do hash SHA-256).
   - Execução transparente via container `backup` em execução (`docker compose exec`) ou via container sob demanda (`docker compose run --rm`).
2. **`infra/scripts/run-backup.sh`**:
   - Dump consistente via `pg_dump` com flags de limpeza (`--clean --if-exists --no-owner --no-acl`) e compactação máxima em `gzip -9`.
   - Nomenclatura com timestamp: `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz`.
   - Geração automática de arquivo `.sha256` (`chmod 0600`).
   - Política de retenção de 30 dias implementada para arquivos locais (`find ... -mtime +30 -delete`) e remotos via `rclone`.
   - Autenticação segura via arquivo `.pgpass` efêmero (`0600`) com limpeza via `trap` (sem credenciais em linha de comando ou `ps`).
3. **`scripts/restore-backup.sh`**:
   - Protocolo em 6 etapas: validação de integridade prévia, backup preventivo de segurança, paralisação do backend e terminação atômica de conexões ativas (`pg_terminate_backend`), restauração atômica em transação única (`--single-transaction`), validação pós-restore (contagem de tabelas e entidades centrais) e reinicialização do backend.
   - Sanitização de nome de arquivo e passagem via variável de ambiente `-e BACKUP_BASENAME`.
4. **`infra/README-BACKUP.md`**:
   - Guia completo documentando plano de recuperação de desastres, agendamento diário às 03:00 (`America/Sao_Paulo`), retenção de 30 dias, variáveis do `.env` e restauração a partir do Google Drive via `rclone`.

Como `T-029` possui `Revisão de segurança: sim`, aguardo sua revisão técnica para encaminhamento à equipe de Segurança (`REV-012-T-029.md`).
