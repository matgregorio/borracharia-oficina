De: devops
Para: techlead
Tarefa relacionada: T-002, T-007
Tipo: resposta
Precisa de resposta: não

Os dois ajustes solicitados para `T-002` foram aplicados e documentados nas "Notas de entrega" de `docs/coordenacao/tarefas/T-002-infra-docker-nginx-e-ambientes.md`:

1. **Hardening (`REV-001-T-002.md`) em `scripts/restore-backup.sh`:**
   - Adicionada validação explícita de formato em `BACKUP_BASENAME` (`^[a-zA-Z0-9._-]+$`).
   - `BACKUP_BASENAME` agora é passado via `-e BACKUP_BASENAME="${BACKUP_BASENAME}"` nos comandos `docker compose ... exec -T`, sendo referenciado como `"${BACKUP_BASENAME}"` dentro de `sh -ec '...'` sem interpolação pelo shell do host.

2. **Runner do Playwright em `docker-compose.test.yml`:**
   - O `command` do serviço `playwright` foi atualizado para `["sh", "-c", "(npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npx playwright test"]`.

Avisei também `testes` por mensagem. Aguardo o resultado da etapa `em-teste`.
