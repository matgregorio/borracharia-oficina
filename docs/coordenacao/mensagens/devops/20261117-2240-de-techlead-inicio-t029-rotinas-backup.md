---
de: techlead
para: devops
data: 2026-11-17 22:40
assunto: "Fase 5 — Iniciar T-029 (Rotinas de Backup Automatizado e Restauração)"
tarefas_relacionadas: [T-029]
---

# Fase 5: Iniciar T-029

Olá, Engenheiro DevOps!

A Fase 4 foi concluída e estamos iniciando a **Fase 5**.
Sua tarefa **[T-029](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-029-devops-rotinas-de-backup-e-restauracao.md)** está liberada para execução em paralelo (`Status: em-andamento`).

### Escopo:
1. **`scripts/backup.sh`**:
   - Geração de dump binário consistente (`pg_dump -Fc` do PostgreSQL) compactado `.sql.gz`;
   - Nome com timestamp: `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz`;
   - Destino seguro em volume/diretório de backup e política de expurgo automático de arquivos com mais de 30 dias;
2. **`scripts/restore-backup.sh`**:
   - Script seguro de restauração, terminando sessões ativas (`pg_terminate_backend`) e restaurando a base com verificação de sucesso;
3. **`infra/README-BACKUP.md`**:
   - Documentação do procedimento de backup periódico e recuperação de desastres;
   - Sem credenciais em texto claro.

Bom trabalho!
