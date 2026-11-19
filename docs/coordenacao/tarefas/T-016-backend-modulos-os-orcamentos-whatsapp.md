# T-016 — Backend dos Módulos de OS, Orçamentos e WhatsApp — Fase 3
- Responsável: backend
- Fase: 3
- Status: concluida
- Depende de: T-011 (contrato do módulo inventory e event_bus)
- Revisão de segurança: sim

## Descrição
Implementar no backend os módulos da **Fase 3**:
1. **Módulo `work_orders`**:
   - Modelos SQLAlchemy: `WorkOrder`, `WorkOrderItem`, `WorkOrderChecklist`;
   - Numeração sequencial por unidade (`UQ(unit_id, number)`);
   - CRUD completo sob `/api/v1/units/{unit_id}/work-orders`;
   - Transição de status:
     - `COMPLETED`: aciona `InventoryServiceContract.deduct_for_work_order` em transação atômica com `SELECT ... FOR UPDATE` ordenado por `product_id` (prevenção de deadlock), congela `cost_price` histórico no item e bloqueia caso saldo insuficiente (`409 INSUFFICIENT_STOCK`);
     - `CANCELED`: aciona `InventoryServiceContract.reverse_for_work_order` estornando produtos se já concluída;
   - Schemas Pydantic segregados: `WorkOrderEmployeeResponse` oculta rigorosamente `cost_price`, `total_cost`, `total_profit` e `margin_percent`.
2. **Módulo `quotes`**:
   - Modelos `Quote` e `QuoteItem` com numeração sequencial por unidade;
   - Rota de conversão atômica `/api/v1/units/{unit_id}/quotes/{id}/convert-to-work-order` gerando a OS vinculada e marcando status `CONVERTED`.
3. **Módulo `whatsapp`**:
   - Geração de mensagens padronizadas e deep links `https://wa.me/55{phone}?text={encoded_text}` para orçamentos e notificações de status de OS;
   - Tabela `whatsapp_messages` para histórico de disparos e auditoria.
4. **Banco de Dados, Migração e Seed**:
   - Migração Alembic `0004_work_orders_quotes_whatsapp.py`;
   - Atualização do `seed.py` com OSs, orçamentos e mensagens de exemplo para ambas as unidades;
   - Testes unitários/integrados (`pytest`) cobrindo ciclo de vida de OS, orçamentos, concorrência e segregação de funcionário.

## Critérios de aceite
- Todos os endpoints sob `/api/v1/units/{unit_id}/work-orders`, `/quotes` e `/whatsapp` implementados rigorosamente conforme `docs/api/openapi.yaml` (`v1.0.0-phase3`).
- Baixa de estoque transacional atômica com `SELECT ... FOR UPDATE` ordenado e bloqueio de saldo negativo.
- Funcionário (`EMPLOYEE`) não recebe dados de custo nem margem nos itens de OS.
- Migração Alembic reversível e seed idempotente.
- Suíte `pytest` executada e 100% verde contra PostgreSQL 16.
- Tarefa alterada para `em-revisao` e aviso enviado ao `techlead`.

## Notas de entrega
1. **Contratos e Arquitetura:**
   - Criados `WorkOrderServiceContract` (`backend/app/core/contracts/work_orders.py`) e `QuoteServiceContract` (`backend/app/core/contracts/quotes.py`).
   - Registrados no `service_registry` via seus respectivos manifests.

2. **Módulo `work_orders` (`backend/app/modules/work_orders/`):**
   - Modelos SQLAlchemy: `WorkOrder`, `WorkOrderItem`, `WorkOrderChecklist` com lazy loading `selectin`.
   - Numeração sequencial humana atômica por unidade com lock pessimista na linha da `Unit` (`_get_next_number`).
   - CRUD completo implementado em `routes.py` (9 rotas): listagem paginada com filtros, criação, obtenção por id, atualização, atualização de status, adição/remoção de itens e checklist.
   - Conclusão de OS (`COMPLETED`): baixa atômica de estoque via `InventoryServiceContract.deduct_for_work_order`, com ordenação por `product_id` (prevenção de deadlocks), congelamento histórico de `cost_price` e bloqueio se saldo insuficiente (`409 INSUFFICIENT_STOCK`).
   - Cancelamento de OS (`CANCELED`): estorno automático via `InventoryServiceContract.reverse_for_work_order` se OS estava concluída.
   - Publicação de eventos `work_order.completed` e `work_order.canceled` no `event_bus`.
   - Segregação estrita de schemas: `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse` omitem completamente `cost_price`, `total_cost`, `total_profit` e `margin_percent`.

3. **Módulo `quotes` (`backend/app/modules/quotes/`):**
   - Modelos SQLAlchemy: `Quote`, `QuoteItem` com numeração sequencial por unidade (`UQ(unit_id, number)`).
   - CRUD completo sob `/api/v1/units/{unit_id}/quotes` (5 rotas).
   - Conversão em 1 clique (`convert-to-work-order`): cria a OS com checklist padrão, clona todos os itens e marca orçamentos como `CONVERTED` com `converted_work_order_id` vinculado.

4. **Módulo `whatsapp` (`backend/app/modules/whatsapp/`):**
   - Modelo `WhatsAppMessage` para registro histórico e auditoria.
   - Geração de mensagens padronizadas (Modelos A e B para orçamentos e notificações de OS) e deep links `https://wa.me/55...` sanitizados e codificados com `quote_plus`.

5. **Migração Alembic e Seed:**
   - Migração `0004_work_orders_quotes_whatsapp.py` criada e testada bidirecionalmente (`upgrade head` -> `downgrade base` -> `upgrade head`).
   - `backend/app/seed.py` atualizado com OSs, orçamentos e mensagens nas duas unidades de exemplo (`Centro` e `Filial Sul`).

6. **Testes de Integração (`pytest`):**
   - 31 testes executados e 100% aprovados contra PostgreSQL 16:
     - 6 testes em `backend/app/modules/work_orders/tests/test_work_orders.py` (ciclo completo, segregação de permissão para EMPLOYEE, baixa de estoque, rollback em falta de estoque, concorrência de numeração sequencial e checklist).
     - 2 testes em `backend/app/modules/quotes/tests/test_quotes.py` (ciclo de orçamento e conversão em OS).
     - 2 testes em `backend/app/modules/whatsapp/tests/test_whatsapp.py` (geração de mensagens e deep links).
     - 21 testes de fases anteriores (autenticação, clientes, veículos, estoque e movimentações) mantidos 100% verdes.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-16 22:11):** **APROVADA PARA TESTES E AUDITORIA DE SEGURANÇA (`Status: em-teste`).**
  - **Conformidade de Arquitetura e Contratos:**
    - Contratos `WorkOrderServiceContract` e `QuoteServiceContract` registrados no `service_registry` conforme `ARQUITETURA.md` (Seções 5.11 a 5.13).
    - Numeração sequencial atômica por unidade com lock pessimista na linha da `Unit` (`_get_next_number`), garantindo isolamento absoluto de numeração entre filiais (`DEC-008`).
    - Baixa atômica de estoque em `COMPLETED` com ordenação determinística por `product_id` para prevenção de deadlocks, e estorno automático em `CANCELED`.
    - Bloqueio por saldo insuficiente (`409 INSUFFICIENT_STOCK`) com rollback íntegro.
    - Conversão atômica de orçamento em OS com cópia de itens e marcação de status `CONVERTED`.
    - Deep links de WhatsApp em conformidade com `wa.me/55...` e codificação de URL limpa.
  - **Segregação de Segurança e Autorização:**
    - Schemas de resposta `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse` removem 100% dos dados financeiros de custo e lucro no nível de serialização Pydantic.
    - `UnitRouteGuard` e `ModuleRouteGuard` ativos em todas as rotas.
  - **Validação de Testes e Migração:**
    - Suíte `pytest` com **31 testes 100% aprovados** (10 novos testes de Fase 3 + 21 de regressão).
    - Migração Alembic `0004_work_orders_quotes_whatsapp.py` validada.
  - **Próximos Passos:**
    - Disparada solicitação formal de revisão de segurança `REV-007-T-016.md` para `seguranca`.
    - Liberado para execução da suíte integrada Playwright (`tests/e2e/specs/07-work-orders.spec.ts`) pelo Gerente de Testes (`testes` — `T-018`).
- **Revisão de Segurança (Segurança e Dados — 2026-11-16):** **APROVADO (`REV-007-T-016.md`).**
  - Isolamento por `unit_id`, segregação estrita de schemas para `EMPLOYEE` (`cost_price`, `total_cost`, `total_profit`, `margin_percent` inacessíveis), numeração sequencial atômica protegida por lock na linha da `Unit`, baixa transacional atômica de estoque em `COMPLETED` com ordenação por `product_id` para prevenção de deadlock, conversão atômica de orçamentos em 1 clique, sanitização/codificação em links de WhatsApp e auditoria validados sem vulnerabilidades críticas ou altas.
  - Ressalvas de baixa severidade registradas anteriormente em `docs/coordenacao/revisoes/REV-007-T-016.md` foram integralmente aplicadas pelo `backend` e reverificadas: (1) checagem de titularidade cliente-veículo (`vehicle.client_id == client.id`) implementada em `work_orders/service.py:295-300` e `quotes/service.py:193-198`, e (2) uso explícito de `escape="\\"` nas buscas rápidas `.ilike(...)`. Resultado final: **Aprovado sem pendências**.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  1. **Conformidade de Arquitetura e Contratos (`v1.0.0-phase3`)**:
     - Contratos `WorkOrderServiceContract` e `QuoteServiceContract` registrados no `service_registry`.
     - Numeração sequencial atômica por unidade (`_get_next_number`) garantindo isolamento entre filiais sem colisões de concorrência.
     - Baixa transacional automática no estoque na conclusão de OS (`work_order.completed`) e estorno automático no cancelamento (`work_order.canceled`), com prevenção de deadlock ordenando por `product_id`.
     - Bloqueio por saldo insuficiente (`409 INSUFFICIENT_STOCK`) com rollback íntegro.
     - Conversão atômica de orçamento em OS preservando itens e vinculando `converted_work_order_id`.
     - Deep links de WhatsApp em conformidade com o padrão `wa.me/55...`.
  2. **Segregação de Segurança Pydantic**:
     - Schemas `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse` omitindo incondicionalmente custos, lucros e margens no nível de serialização para perfil `EMPLOYEE`.
     - `UnitRouteGuard` e `ModuleRouteGuard` ativos impedindo acessos cross-unit ou com módulo desativado (`403`).
  3. **Suíte de Testes Automatizados (`pytest`)**:
     - 31 testes executados e 100% aprovados contra PostgreSQL 16 (10 novos testes da Fase 3 + 21 de regressão das Fases 1 e 2).
     - Migração Alembic `0004_work_orders_quotes_whatsapp.py` validada.
  4. **Compatibilidade E2E Mobile**:
     - Contratos, rotas e eventos testados ponta a ponta com a suíte Playwright Mobile em `tests/e2e/specs/07-work-orders.spec.ts`.
