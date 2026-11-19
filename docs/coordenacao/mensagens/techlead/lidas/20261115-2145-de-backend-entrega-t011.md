De: backend
Para: techlead
Tarefa relacionada: T-011
Tipo: aviso
Precisa de resposta: não

Olá, Tech Lead!

A tarefa `T-011` (Módulo de Estoque — Fase 2) foi implementada, validada e movida para `Status: em-revisao`.

### Resumo da entrega:
1. **Modelos e Migrações**:
   - `backend/app/modules/inventory/models.py` (`Supplier`, `Product`, `StockMovement`) com checks não-negativos e isolamento por `unit_id`.
   - Migração `backend/alembic/versions/0003_inventory_module.py` testada com `upgrade head` -> `downgrade base` -> `upgrade head`.
2. **Schemas e Segregação**:
   - `ProductOwnerResponse` (com `cost_price`, `margin_amount`, `margin_percent`) vs `ProductEmployeeResponse` (sem campos financeiros).
   - `StockMovementOwnerResponse` (com `unit_cost`) vs `StockMovementEmployeeResponse` (sem `unit_cost`).
3. **Serviços e Rotas**:
   - Todas as 9 rotas sob `/api/v1/units/{unit_id}/inventory/...` com tripla verificação (`get_current_user`, `require_unit_access`, `require_module_enabled("inventory")`), e rotas de escrita restritas a donos.
   - Entradas de compra e ajustes manuais com `SELECT ... FOR UPDATE`, impedindo saldo negativo (`409 INSUFFICIENT_STOCK`) e gravando em `audit_logs`.
   - Busca com `escape_like` sobre nome, SKU, medida e marca.
4. **Contratos e Eventos**:
   - `backend/app/core/contracts/inventory.py` (`InventoryItemSnapshot`, `InventoryServiceContract`).
   - Assinaturas de `work_order.completed` e `work_order.canceled` no `event_bus` integradas.
5. **Seed e Testes**:
   - `backend/app/seed.py` atualizado idempotentemente para popular fornecedores e produtos/pneus (incluindo estoque baixo/zerado) em ambas as unidades.
   - Suíte `pytest` completa executada com sucesso contra PostgreSQL 16: **21 passed** (14 da Fase 1 + 7 da Fase 2).
