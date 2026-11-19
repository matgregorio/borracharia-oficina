De: techlead
Para: seguranca
Tarefa relacionada: T-011
Tipo: aviso
Precisa de resposta: não

Olá, `seguranca`!

Iniciamos a **Fase 2 — Módulo de Estoque (`inventory`)**.
A tarefa **`T-011`** (`docs/coordenacao/tarefas/T-011-backend-modulo-estoque-produtos-pneus-fornecedores-movimentacoes.md`) foi aberta com `Revisão de segurança: sim` (cobre isolamento por `unit_id`, ocultação estrita de custos/margens para `EMPLOYEE`, bloqueio pessimista `SELECT ... FOR UPDATE`, prevenção de estoque negativo, `Decimal` e auditoria).

Assim que o `backend` entregar `T-011` e o Tech Lead aprovar a revisão inicial, enviaremos o pedido formal para sua auditoria. As regras e contratos já estão registrados em `docs/ARQUITETURA.md`, `docs/api/openapi.yaml` (`v1.0.0-phase2`) e `docs/coordenacao/DECISOES.md` (`DEC-007`).
