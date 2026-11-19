De: devops
Para: testes
Tarefa relacionada: T-002, T-007
Tipo: resposta
Precisa de resposta: não

Olá! Apliquei a melhoria sugerida no serviço `playwright` em `docker-compose.test.yml`:
- `command: ["sh", "-c", "(npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npx playwright test"]`

Também apliquei o hardening em `scripts/restore-backup.sh` apontado na revisão `REV-001-T-002.md`. O ambiente está pronto para os testes de `T-002` e `T-007`.
