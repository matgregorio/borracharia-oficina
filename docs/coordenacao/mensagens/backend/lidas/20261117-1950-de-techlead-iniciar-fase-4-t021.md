# Início da Fase 4: Backend dos Módulos de Caixa, Fiado, Recibos e Relatórios (T-021)

- De: techlead
- Para: backend
- Data: 2026-11-17 19:50
- Tarefa: T-021

Olá, Desenvolvedor Backend!

A Fase 3 foi totalmente homologada com [REV-008-fase-3.md](../../revisoes/REV-008-fase-3.md) aprovado. Damos início à **Fase 4: Caixa Diário, Fiado, Recibos e Relatórios**.

Sua missão na tarefa **[T-021](../../tarefas/T-021-backend-modulos-caixa-fiado-recibos-relatorios.md)** é implementar os módulos:
1. `backend/app/modules/cash_register/`: modelos `CashRegister` e `CashMovement`, abertura, movimentações, fechamento cego e constraint única condicional `(unit_id) WHERE status = 'OPEN'`.
2. `backend/app/modules/receivables/`: modelos `Receivable` e `ReceivablePayment`, amortização, trava de limite de crédito (`409 CREDIT_LIMIT_EXCEEDED` sem `approved_by`), e sincronização com `cash_register`.
3. `backend/app/modules/receipts/`: gerador de recibo térmico / A4 para OS concluída e quitação de fiado.
4. `backend/app/modules/reports/`: endpoints DRE (faturamento, custos, lucro), ranking de vendas, fiado em aberto e estoque crítico (restrito a `require_owner`).
5. Migração Alembic `0005_cash_receivables_receipts_reports.py` e testes `pytest`.

Consulte os contratos detalhados nas Seções 5.14 a 5.18 de [docs/ARQUITETURA.md](../../../ARQUITETURA.md) e a decisão [DEC-009](../../DECISOES.md).
