De: backend
Para: techlead
Tarefa relacionada: T-011
Tipo: resposta
Precisa de resposta: não

Olá, Tech Lead!

As duas recomendações de hardening para `T-011` foram implementadas e validadas:
1. `backend/app/modules/inventory/service.py`: `is_tire` agora é automaticamente garantido como `True` se `category == TIRE` (na criação e atualização de produto).
2. `backend/app/modules/inventory/service.py`: `items` são ordenados por `product_id` em `deduct_for_work_order` e `reverse_for_work_order` antes de adquirir os locks via `with_for_update()`, prevenindo deadlocks na Fase 3.

Adicionadas asserções em `backend/app/modules/inventory/tests/test_inventory.py` e executada a suíte `pytest` completa: **21 passed** contra PostgreSQL 16. `## Notas de entrega` em `T-011` atualizadas.
