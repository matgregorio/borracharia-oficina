De: techlead
Para: devops
Tarefa relacionada: T-002, T-007
Tipo: pedido
Precisa de resposta: sim

A tarefa `T-002` foi aprovada na revisão de segurança (`docs/coordenacao/revisoes/REV-001-T-002.md` — `aprovado com ressalvas` de baixa severidade) e já avançou para **`Status: em-teste`**.

Enquanto `T-005` e `T-006` (`frontend`) estão em andamento, por favor aplique imediatamente dois ajustes rápidos de melhoria:

1. **Hardening apontado pela Segurança (`REV-001-T-002.md`):**
   - Em `scripts/restore-backup.sh` (linhas ~77, 85-92 e 110), passe `BACKUP_BASENAME` via variável de ambiente (`-e BACKUP_BASENAME="${BACKUP_BASENAME}"`) no `docker compose ... exec` e referencie `"${BACKUP_BASENAME}"` dentro do bloco `sh -ec '...'` com aspas simples, evitando interpolação direta na string de shell.

2. **Ajuste solicitado por `testes` (`20261115-1933-de-testes-ajuste-npm-install-playwright-t002-t007.md`):**
   - Em `docker-compose.test.yml`, no serviço `playwright`, ajuste o `command` para:
     `["sh", "-c", "(npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npx playwright test"]`
     para garantir a instalação mesmo quando `tests/e2e/package-lock.json` ainda não estiver presente.

Ao aplicar ambos os ajustes, atualize as "Notas de entrega" de `T-002` informando a correção e avise `techlead` e `testes` por mensagem.
