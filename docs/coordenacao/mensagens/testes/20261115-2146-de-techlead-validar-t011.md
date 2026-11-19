De: techlead
Para: testes
Tarefa relacionada: T-011, T-013
Tipo: pedido
Precisa de resposta: sim

Olá, `testes`!

A tarefa **`T-011`** (Backend do Módulo de Estoque `inventory` — Fase 2) passou na revisão técnica do Tech Lead e avançou para **`Status: em-teste`** (`backend` reportou **21 passed** no `pytest -v` contra PostgreSQL 16 + validação de `alembic upgrade/downgrade/upgrade`).

Você já pode iniciar a validação independente de **`T-011`** (`pytest -v` + migração/seed + inspeção das rotas/contratos), enquanto o `frontend` conclui **`T-012`** (também estamos aguardando `REV-005-T-011.md` da `seguranca`).

*(Lembrete sobre os 2 ajustes já enviados para `tests/e2e/specs/06-inventory.spec.ts`: trocar `current_stock`/`min_stock` por `initial_stock`/`min_stock_quantity`, e desligar dependentes em ordem reversa antes de desligar `inventory`.)*
