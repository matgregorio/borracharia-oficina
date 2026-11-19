---
de: techlead
para: seguranca
data: 2026-11-17 22:43
assunto: "Solicitação: Revisão de Segurança T-029 (Rotinas de Backup e Restauração)"
tarefas_relacionadas: [T-029]
---

# Solicitação: Revisão de Segurança T-029 (REV-012)

Olá, Especialista em Segurança!

A tarefa **[T-029](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-029-devops-rotinas-de-backup-e-restauracao.md)** (Rotinas de Backup Automatizado e Restauração do Banco) foi concluída pela equipe de DevOps e revisada tecnicamente pelo Tech Lead, avançando para `Status: em-teste`.

Solicito a realização da auditoria formal de segurança e emissão de:
- **`docs/coordenacao/revisoes/REV-012-T-029.md`**

### Pontos Chave para Auditoria:
1. **Credenciais e Segredos**:
   - Inspecionar `scripts/backup.sh`, `scripts/restore-backup.sh`, `infra/scripts/run-backup.sh` e `infra/README-BACKUP.md`;
   - Ausência total de senhas ou chaves em texto claro;
   - Uso de arquivo `.pgpass` efêmero (`0600`) destruído no `trap EXIT`;
2. **Defesa contra Injeção de Comandos**:
   - Sanitização de argumentos de entrada (`BACKUP_BASENAME`);
3. **Resiliência e Integridade**:
   - Checagem prévia de integridade (`gzip -t` e conferência de checksum SHA-256);
   - Backup preventivo antes da restauração e restauração atômica em transação.
