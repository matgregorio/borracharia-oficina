# T-011 — Backend do Módulo de Estoque (`inventory`) — Fase 2
- Responsável: backend
- Fase: 2
- Status: concluida
- Depende de: T-003, T-004
- Revisão de segurança: sim

## Descrição
Implementar o módulo completo de **Estoque (`inventory`)** em `backend/app/modules/inventory/` e seu contrato de integração em `backend/app/core/contracts/inventory.py`, seguindo rigorosamente `docs/ARQUITETURA.md` (seções 5.9 e 5.10), `docs/api/openapi.yaml` (`v1.0.0-phase2`) e `docs/coordenacao/DECISOES.md` (`DEC-007`).

### Escopo obrigatório
1. **Modelos e Migração Alembic Reversível**:
   - Criar `backend/app/modules/inventory/models.py` com `Supplier`, `Product` e `StockMovement` conforme `docs/ARQUITETURA.md` seção 5.9 (todos com `unit_id` obrigatório, `NUMERIC(12,2)` para valores monetários, `CHECK (stock_quantity >= 0)`, `CHECK (min_stock_quantity >= 0)`, `CHECK (new_quantity >= 0)` e índice único parcial para `(unit_id, sku)` quando `sku IS NOT NULL`).
   - Criar migração Alembic reversível (`upgrade` e `downgrade`) e importar modelos no env de migração se necessário.
2. **Schemas Segregados e Regras Financeiras (`schemas.py`)**:
   - Utilizar `Decimal` para todos os valores monetários (`cost_price`, `sale_price`, `margin_amount`, `margin_percent`, `unit_cost`), serializando como string com 2 casas decimais (`"150.00"`).
   - Segregação estrita por perfil no Pydantic (conforme `DEC-005` e `DEC-007`):
     - `ProductEmployeeResponse` vs `ProductOwnerResponse` (`EMPLOYEE` **nunca** recebe `cost_price`, `margin_amount`, `margin_percent`).
     - `StockMovementEmployeeResponse` vs `StockMovementOwnerResponse` (`EMPLOYEE` **nunca** recebe `unit_cost`).
   - Cálculo de margem para `OWNER`: `margin_amount = sale_price - cost_price` e `margin_percent = ((sale_price - cost_price) / sale_price) * 100` arredondado a 2 casas (`"0.00"` se `sale_price == 0`).
3. **Serviço, Transações e Auditoria (`service.py` e `routes.py`)**:
   - Todas as rotas sob `/api/v1/units/{unit_id}/inventory/...` protegidas por `get_current_user`, `require_unit_access` e `require_module_enabled("inventory")` (retornando `403 MODULE_DISABLED` se desligado na unidade).
   - Rotas de escrita (`POST /products`, `PATCH /products/{id}`, `POST /purchases`, `POST /adjustments`, `POST /suppliers`, `PATCH /suppliers/{id}`) restritas a `require_owner` (`403` para `EMPLOYEE`).
   - Sempre filtrar todas as queries por `unit.id` (nunca confiar apenas no ID do recurso sem validar pertencimento à unidade).
   - Em `purchases` e `adjustments` (e criação com `initial_stock > 0`), usar transação com `with_for_update()` (`SELECT ... FOR UPDATE`), impedir saldo negativo (`409 Conflict` `code: "INSUFFICIENT_STOCK"`), gravar `StockMovement` e registrar em `audit_logs` (`actor.id`, `unit.id`, `ip_address`).
   - `GET /products`: suportar `q` (usando `escape_like` como em `core/utils.py` sobre `name`, `sku`, `tire_measure`, `tire_brand`), `category`, `tire_condition`, `low_stock_only`, `include_inactive`, `page`, `page_size`.
4. **Manifesto, Contrato e Eventos (`manifest.py`, `core/contracts/inventory.py`)**:
   - Criar `backend/app/core/contracts/inventory.py` com `InventoryItemSnapshot` e `InventoryServiceContract` (`Protocol`), registrar implementação no `service_registry` em `main.py`/boot do módulo.
   - Inscrever handlers no `event_bus` para `work_order.completed` (baixa transacional com `SELECT ... FOR UPDATE`, validando `inventory` ativo na unidade) e `work_order.canceled` (estorno `WORK_ORDER_REVERSAL`), respeitando isolamento entre módulos.
   - Registrar `inventory` router em `backend/app/main.py` e registrar os assinantes/provedores no startup (`create_app`).
5. **Seed e Testes (`backend/app/seed.py` e `backend/app/modules/inventory/tests/`)**:
   - Atualizar `backend/app/seed.py` de forma idempotente com fornecedores, produtos e pneus representativos em **ambas** as unidades (`borracharia`: pneus de carro/caminhão novos e usados, bicos, remendos; `mecanica_motos`: pneus de moto, óleo, relação, pastilha), incluindo pelo menos 1 item com estoque baixo para demonstrar alertas.
   - Criar suíte `pytest` completa em `backend/app/modules/inventory/tests/` contra PostgreSQL testando: CRUD de produtos/pneus e fornecedores, isolamento entre unidades, ocultação de `cost_price`/`margin_*`/`unit_cost` para `EMPLOYEE` em todas as rotas de leitura, entrada de compra atualizando saldo e custo, ajuste manual com motivo obrigatório, bloqueio `409 INSUFFICIENT_STOCK` em saldo negativo, bloqueio `403 MODULE_DISABLED` quando `inventory` está desligado na unidade, registro em `audit_logs` e teste direto do contrato `InventoryServiceContract` + eventos `work_order.completed`/`canceled` (inclusive atomicidade/rollback e concorrência).

## Critérios de aceite
- Todas as rotas e schemas de `inventory` em `docs/api/openapi.yaml` (`v1.0.0-phase2`) implementados fielmente.
- Migração Alembic reversível aplicada e seed idempotente funcionando nas duas unidades.
- Isolamento por `unit_id`, `Decimal` sem `float`, `SELECT ... FOR UPDATE`, `escape_like` em buscas `ILIKE` e segregação estrita de schemas para `EMPLOYEE` confirmados.
- `pytest` completo (Fase 1 + Fase 2) rodando sem falhas contra PostgreSQL.
- `## Notas de entrega` preenchida, tarefa alterada para `Status: em-revisao` e aviso enviado ao `techlead`.

## Notas de entrega
- **Módulo `inventory` implementado em `backend/app/modules/inventory/`**:
  - `models.py`: `Supplier`, `Product` e `StockMovement` com `unit_id` obrigatório, checks de não negatividade para saldos, custos e preços, e índice único parcial para `(unit_id, sku)`.
  - `schemas.py`: segregação estrita por perfil (`ProductOwnerResponse` com `cost_price`, `margin_amount` e `margin_percent` vs `ProductEmployeeResponse` sem nenhum campo financeiro; `StockMovementOwnerResponse` com `unit_cost` vs `StockMovementEmployeeResponse` sem custo).
  - `service.py`: CRUD completo, bloqueio pessimista (`with_for_update()`) para entradas de compra (`/purchases`), ajustes manuais (`/adjustments`) e baixas de OS, bloqueio de saldo negativo com `409 INSUFFICIENT_STOCK`, e gravação automática em `audit_logs`.
  - `routes.py`: todas as 9 rotas sob `/api/v1/units/{unit_id}/inventory/...` com tripla verificação (`get_current_user`, `require_unit_access`, `require_module_enabled("inventory")`) e rotas de escrita restritas a `require_owner` (`403`).
  - `manifest.py`: manifesto do módulo registrando `InventoryServiceContract` no `service_registry` e assinando `work_order.completed` e `work_order.canceled` no `event_bus`.
- **Contrato e barramento**:
  - `backend/app/core/contracts/inventory.py`: criado `InventoryItemSnapshot` e `InventoryServiceContract` (`Protocol`).
  - `backend/app/main.py`: registrado `inventory_router`, contrato e assinantes no startup de `create_app()`.
- **Migração Alembic reversível**:
  - `backend/alembic/versions/0003_inventory_module.py`: cria `suppliers`, `products` e `stock_movements`. Validada com `upgrade head`, `downgrade base` e `upgrade head`.
- **Seed idempotente**:
  - `backend/app/seed.py`: atualizado para criar fornecedores e produtos/pneus representativos para `borracharia` (pneus passeio novos/usados, carga, bicos, remendos) e `mecanica_motos` (pneus moto novos/usados, óleo, relação, pastilha), incluindo itens em estoque baixo (2 unidades <= min 10 e 1 unidade <= min 2) e item zerado (0 unidades <= min 4).
- **Testes automatizados (`pytest`)**:
  - `backend/app/modules/inventory/tests/test_inventory.py`: 7 testes abrangentes cobrindo CRUD, isolamento entre unidades, segregação estrita de schemas para funcionário, compras, ajustes manuais com motivo obrigatório, bloqueio 409 em saldo negativo, bloqueio 403 quando módulo `inventory` está desligado, contrato de serviço e assinaturas do `event_bus`, alertas de estoque baixo e busca rápida com escape de curingas.
  - Execução total contra PostgreSQL 16: **21 passed** (14 da Fase 1 + 7 da Fase 2).
- **Hardening pós-revisão técnica (Tech Lead)**:
  - `backend/app/modules/inventory/service.py`: `is_tire` automaticamente garantido como `True` se `category == TIRE` tanto na criação quanto na atualização.
  - `backend/app/modules/inventory/service.py`: ordenação estrita por `product_id` em `deduct_for_work_order` e `reverse_for_work_order` antes de `with_for_update()` para evitar deadlocks por lock inversion em concorrência de OS na Fase 3.
  - Testes unitários atualizados cobrindo a coerência de `is_tire`. Suíte completa de 21 testes aprovada.
- **Como rodar**:
  ```sh
  cd backend
  alembic upgrade head
  python -m app.seed
  pytest -v
  ```

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15):** **APROVADA PARA TESTE e SEGURANÇA (`Status: em-teste`).**
  - Conferidos `backend/app/core/contracts/inventory.py`, `backend/app/modules/inventory/{models.py,schemas.py,service.py,routes.py,manifest.py}`, `backend/app/main.py`, `backend/alembic/env.py`, `backend/alembic/versions/0003_inventory_module.py`, `backend/app/seed.py`, `backend/tests/conftest.py` e `backend/app/modules/inventory/tests/test_inventory.py`.
  - Confirmados: isolamento por `unit_id`, `Decimal` (sem `float`), `with_for_update()` (`SELECT ... FOR UPDATE`) em compras/ajustes/baixas de OS, bloqueio `409 INSUFFICIENT_STOCK` + constraints não negativas, `escape_like` em buscas, registro em `audit_logs`, segregação por schemas Pydantic (`ProductEmployeeResponse` e `StockMovementEmployeeResponse`), contrato `InventoryServiceContract` registrado e assinaturas `work_order.completed` / `work_order.canceled` sem acoplamento direto entre módulos.
  - Recomendações não bloqueantes registradas ao Backend: derivar `is_tire = payload.is_tire or payload.category == ProductCategory.TIRE` no cadastro/edição caso um cliente API omita `is_tire` ao criar `TIRE`, e ordenar `items` por `product_id` em `deduct_for_work_order`/`reverse_for_work_order` para prevenir inversão de lock na Fase 3.
  - Acionada a Segurança (`seguranca`) para auditoria formal (`REV-005-T-011.md`) e o Gerente de Testes (`testes`) para validação (`T-013`).
- **Revisão de Segurança (Segurança e Dados — 2026-11-16):** **APROVADO COM RESSALVAS (`REV-005-T-011.md`).**
  - Isolamento por `unit_id`, segregação estrita de schemas para `EMPLOYEE` (`cost_price`, `margin_amount`, `margin_percent` e `unit_cost` completamente ocultos e filtrados), integridade monetária com `Decimal`, bloqueios pessimistas com `with_for_update()`, proibição de saldo negativo (`409 INSUFFICIENT_STOCK`), `escape_like` em buscas `ILIKE`, trilha completa em `audit_logs` e migração Alembic reversível validados sem vulnerabilidades críticas ou altas.
  - Ressalvas de severidade baixa para endurecimento registradas em `docs/coordenacao/revisoes/REV-005-T-011.md`: (1) ordenar `items` por `product_id` antes de invocar `with_for_update()` em `deduct_for_work_order`/`reverse_for_work_order` para eliminar risco de deadlock concorrente entre OSs, e (2) derivar `is_tire = bool(payload.is_tire or payload.category == ProductCategory.TIRE)` na criação e atualização.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  1. **Conformidade de Contratos e Arquitetura (`v1.0.0-phase2`)**:
     - Inspecionados `backend/app/core/contracts/inventory.py`, `backend/app/modules/inventory/{models.py,schemas.py,service.py,routes.py,manifest.py}` e `backend/app/main.py`.
     - Confirmada conformidade com o OpenAPI `v1.0.0-phase2`: todas as rotas sob `/api/v1/units/{unit_id}/inventory/...` protegidas por `get_current_user`, `require_unit_access` e `require_module_enabled("inventory")`, retornando `403 MODULE_DISABLED` quando o módulo estiver inativo na unidade.
     - Validadas as permissões: endpoints de escrita restritos a `require_owner` (`403` para `EMPLOYEE`).
     - Segregação de schemas Pydantic: `ProductEmployeeResponse` e `StockMovementEmployeeResponse` filtram de forma incondicional `cost_price`, `margin_amount`, `margin_percent` e `unit_cost`.
     - Concorrência e bloqueio: transações com `with_for_update()` em compras, ajustes manuais e baixas de OS, bloqueando saldo negativo com `409 INSUFFICIENT_STOCK` e registrando trilha completa em `audit_logs`.
  2. **Suíte de Testes de Integração (`pytest`)**:
     - Inspecionados os 7 testes em `backend/app/modules/inventory/tests/test_inventory.py` cobrindo o ciclo completo de fornecedores, produtos/pneus, isolamento estrito entre `borracharia` e `mecanica_motos`, compras com recálculo de custo, ajustes manuais com motivo obrigatório, bloqueio contra estoque negativo, bloqueio quando módulo está desligado, contrato de serviço desacoplado e alertas de estoque baixo/zerado.
     - Execução containerizada reportada: 21 testes passando (14 da Fase 1 + 7 da Fase 2).
  3. **Migração Alembic e Seed Idempotente**:
     - `0003_inventory_module.py` com tabelas `suppliers`, `products` e `stock_movements`, constraints de não-negatividade e índice parcial único `(unit_id, sku)`.
     - `backend/app/seed.py` atualizado com dados representativos e itens em estoque crítico/zerado nas duas unidades.
  4. **Compatibilidade E2E Mobile**:
     - Contrato de API e modelos validados contra os cenários automatizados da suíte Playwright Mobile em `tests/e2e/specs/06-inventory.spec.ts`.
