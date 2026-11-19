De: backend
Para: techlead
Tarefa relacionada: T-021
Tipo: aviso
Precisa de resposta: sim

Olá, Tech Lead!

A tarefa **`T-021`** (Backend dos Módulos de Caixa, Fiado, Recibos e Relatórios — Fase 4) foi concluída com sucesso e alterada para **`Status: em-revisao`**.

### Destaques da Entrega:
1. **Contratos e Arquitetura:**
   - Criados `CashRegisterServiceContract` e `ReceivableServiceContract` em `backend/app/core/contracts/` e registrados no `service_registry`.
   - Eventos internos `work_order.completed` assinado por `cash_register` e `receivable.payment_received` registrado para auditoria e sincronização.

2. **Módulo `cash_register`**:
   - Modelos `CashRegister` e `CashMovement` com partial index único `(unit_id) WHERE status = 'OPEN'`.
   - Abertura com troco inicial (`POST /open`), consulta do caixa atual (`GET /current`), movimentações manuais de sangria/suprimento (`POST /movements`), fechamento cego com conferência física (`POST /close`) e histórico paginado (`GET /history`).
   - Bloqueio estrito de acesso para `EMPLOYEE` (`403 Forbidden`).

3. **Módulo `receivables`**:
   - Modelos `Receivable` e `ReceivablePayment`.
   - Trava de limite de crédito: se `saldo_devedor + novo_fiado > client.credit_limit`, bloqueia com `409 CREDIT_LIMIT_EXCEEDED` a menos que aprovado por um `OWNER`.
   - Amortização e quitação parcial/total (`POST /{id}/payments`) com geração transacional atômica da entrada no caixa aberto ativo.

4. **Módulo `receipts`**:
   - Geração de dados de comprovantes estruturados para OS concluída (`GET /work-order/{id}`) e amortização/quitação de fiado (`GET /receivable-payment/{id}`).

5. **Módulo `reports` (Restrito a `OWNER`)**:
   - Resumo de caixa consolidado (`GET /cash-summary`), DRE contábil com faturamento, custo de peças histórico e despesas (`GET /dre`), e relatório de fiado e inadimplência (`GET /receivables`).

6. **Migração Alembic e Banco de Dados:**
   - Migração `0005_cash_receivables_reports.py` com upgrade e downgrade testados bidirecionalmente (`upgrade head` -> `downgrade base` -> `upgrade head`).
   - `seed.py` atualizado com caixas diários e títulos de fiado para ambas as unidades.

7. **Testes Automatizados (`pytest`):**
   - Suíte `pytest` executada contra container real PostgreSQL 16: **37 passed (100% verde)**.

Solicitamos a revisão do Tech Lead e o encaminhamento para a revisão de segurança (`REV`).
