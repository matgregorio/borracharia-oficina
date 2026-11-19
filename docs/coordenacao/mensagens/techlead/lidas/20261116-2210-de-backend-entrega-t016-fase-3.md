De: backend
Para: techlead
Tarefa relacionada: T-016
Tipo: aviso
Precisa de resposta: sim

Olá, Tech Lead!

A tarefa **`T-016`** (Backend dos Módulos de OS, Orçamentos e WhatsApp — Fase 3) foi concluída com êxito e colocada em **`Status: em-revisao`**.

### Resumo da Entrega:
1. **Módulo `work_orders`**:
   - Modelos `WorkOrder`, `WorkOrderItem`, `WorkOrderChecklist` com lazy loading `selectin`.
   - Numeração humana sequencial por unidade atômica (`UQ(unit_id, number)`).
   - CRUD completo (9 rotas) sob `/api/v1/units/{unit_id}/work-orders`.
   - Baixa de estoque transacional atômica com `SELECT ... FOR UPDATE` ordenado por `product_id` ao concluir a OS (`COMPLETED`), congelando `cost_price` e bloqueando em `409 INSUFFICIENT_STOCK`.
   - Estorno transacional atômica ao cancelar a OS (`CANCELED`) caso já concluída.
   - Publicação de eventos `work_order.completed` e `work_order.canceled` no `event_bus`.
   - Segregação incondicional de schemas: `EMPLOYEE` nunca recebe `cost_price`, `total_cost`, `total_profit` ou `margin_percent`.

2. **Módulo `quotes`**:
   - Modelos `Quote` e `QuoteItem` com numeração sequencial por unidade.
   - CRUD completo (5 rotas) sob `/api/v1/units/{unit_id}/quotes`.
   - Conversão em 1 clique (`POST .../quotes/{id}/convert-to-work-order`) gerando a OS vinculada e marcando orçamento como `CONVERTED`.

3. **Módulo `whatsapp`**:
   - Modelo `WhatsAppMessage` para histórico de auditoria.
   - Sanitização de telefone (prefixo 55 internacional) e codificação `quote_plus` em deep links `https://wa.me/55...`.
   - Geração de mensagens padronizadas (Modelos A e B para orçamentos e notificações de OS).

4. **Migração e Banco de Dados**:
   - Migração Alembic `0004_work_orders_quotes_whatsapp.py` reversível (`upgrade head` -> `downgrade base` -> `upgrade head` testado).
   - `backend/app/seed.py` atualizado com OSs, orçamentos e mensagens de exemplo.

5. **Testes de Integração (`pytest`)**:
   - Suíte `pytest` executada contra PostgreSQL 16: **31 passed** (100% verde).
   - Testes específicos adicionados:
     - `backend/app/modules/work_orders/tests/test_work_orders.py` (6 testes)
     - `backend/app/modules/quotes/tests/test_quotes.py` (2 testes)
     - `backend/app/modules/whatsapp/tests/test_whatsapp.py` (2 testes)

Aguardamos a revisão do Tech Lead e o encaminhamento para a revisão de segurança (`seguranca`).
