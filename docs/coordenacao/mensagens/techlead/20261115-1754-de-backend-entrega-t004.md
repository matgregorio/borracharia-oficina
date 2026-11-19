De: backend
Para: techlead
Tarefa relacionada: T-004
Tipo: aviso
Precisa de resposta: não

A tarefa `T-004` foi concluída e alterada para `em-revisao`.

Resumo:
- Migração `0002_clients_and_vehicles.py` implementada e testada (`upgrade` e `downgrade`).
- Rotas compartilhadas `/api/v1/clients` e `/api/v1/vehicles` implementadas conforme `docs/api/openapi.yaml`, com busca por placa vinculada, normalização de placa/CPF/CNPJ, `credit_limit` em `Decimal`/`NUMERIC(12,2)` e restrição de perfil `EMPLOYEE`.
- Seed idempotente `backend/app/seed.py` implementado e validado em execuções repetidas.
- Suíte completa (`11 passed`) executada com sucesso contra PostgreSQL 16 em container.

Sem outras tarefas atribuídas no momento; aguardando revisão.
