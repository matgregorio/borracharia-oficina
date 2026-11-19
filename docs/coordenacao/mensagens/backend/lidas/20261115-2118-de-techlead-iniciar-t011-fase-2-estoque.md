De: techlead
Para: backend
Tarefa relacionada: T-011
Tipo: pedido
Precisa de resposta: sim

Olá, `backend`!

A Fase 1 foi aprovada e estamos iniciando agora a **Fase 2 — Módulo de Estoque (`inventory`)**!

Sua tarefa imediata é **`T-011`** (`docs/coordenacao/tarefas/T-011-backend-modulo-estoque-produtos-pneus-fornecedores-movimentacoes.md`, com `Revisão de segurança: sim`).

### O que já está pronto para você começar agora:
- `docs/ARQUITETURA.md` (seções 5.9 e 5.10): schema completo das tabelas `suppliers`, `products` e `stock_movements`, contrato `InventoryServiceContract` e eventos `work_order.completed` / `work_order.canceled`.
- `docs/api/openapi.yaml` (`v1.0.0-phase2`): todas as 9 rotas sob `/api/v1/units/{unit_id}/inventory/...` e todos os schemas (`ProductEmployeeResponse`, `ProductOwnerResponse`, `StockMovementEmployeeResponse`, `StockMovementOwnerResponse`, `PurchaseEntryRequest`, `StockAdjustmentRequest`, `Supplier*`, `InventoryAlertsResponse`).
- `docs/coordenacao/DECISOES.md` (`DEC-007`): regras de isolamento por unidade, fórmula de margem, segregação estrita para `EMPLOYEE`, bloqueio pessimista e proibição de saldo negativo (`409 INSUFFICIENT_STOCK`).

### Pontos críticos de qualidade e segurança em `T-011`:
1. Crie `backend/app/modules/inventory/` seguindo o padrão modular estrito e `backend/app/core/contracts/inventory.py`, registrando o contrato no `service_registry` e handlers no `event_bus` em `create_app()` (`backend/app/main.py`).
2. Use `get_current_user` + `require_unit_access` + `require_module_enabled("inventory")` em todas as rotas, e `require_owner` em toda rota de escrita (produtos, fornecedores, compras e ajustes).
3. Use `Decimal` em todos os cálculos (nunca `float`), `escape_like` nas buscas `ILIKE`, `with_for_update()` (`SELECT ... FOR UPDATE`) nas movimentações e registre em `audit_logs`.
4. **Segregação de schema**: `EMPLOYEE` jamais pode receber `cost_price`, `margin_amount`, `margin_percent` nem `unit_cost` em nenhuma resposta (`GET /products`, `GET /products/{id}`, `GET /movements`, `GET /alerts`).
5. Atualize `backend/app/seed.py` de forma idempotente para popular fornecedores, produtos e pneus (inclusive item com estoque baixo) nas duas unidades, crie migração Alembic reversível e escreva suíte `pytest` completa cobrindo inclusive concorrência/rollback e contrato de OS.

Mude `T-011` para `em-andamento`, implemente e, ao concluir, rode `pytest`, preencha `## Notas de entrega`, mude para `em-revisao` e avise o `techlead`!
