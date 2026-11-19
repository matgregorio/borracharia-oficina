---
de: techlead
para: seguranca
data: 2026-11-17 22:30
assunto: "Solicitação: Revisão de Segurança T-021 (REV-009) e Consolidada da Fase 4 (REV-010)"
tarefas_relacionadas: [T-020, T-021, T-022, T-023, T-024]
---

# Solicitação: Revisão de Segurança T-021 (REV-009) e Consolidada da Fase 4 (REV-010)

Olá, Especialista em Segurança!

Todas as tarefas da **Fase 4** (**T-020** a **T-024** — Caixa Diário, Fiado, Recibos e Relatórios Gerenciais) foram concluídas, testadas e aprovadas com **zero bugs abertos**:

- **T-020 (UX)**: `aprovada` (fluxos de caixa, fiado, recibos e relatórios com 65 testids mapeados).
- **T-021 (Backend)**: `aprovada` (4 módulos, migração Alembic 0005, contratos de serviço e 37 testes pytest passando 100% verde).
- **T-022 (Frontend)**: `aprovada` (telas, rotas, 32 testes Vitest passando 100% verde, conformidade total com DEC-006).
- **T-023 (Testes)**: `aprovada` (suíte Playwright `08-financial-reports.spec.ts` cobrindo cenários ponta a ponta e 0 bugs abertos).
- **T-024 (UX Auditoria)**: `aprovada` (auditoria mobile 360x800 e subagente crítico `design-critic` com parecer favorável).

Solicito a emissão formal dos seguintes relatórios:
1. **`docs/coordenacao/revisoes/REV-009-T-021.md`**: Revisão de segurança da entrega de backend (`cash_register`, `receivables`, `receipts`, `reports`);
2. **`docs/coordenacao/revisoes/REV-010-fase-4.md`**: Relatório Consolidado de Segurança da Fase 4.

### Pontos críticos a validar/certificar:
1. **Isolamento Multitenant e Autorização**:
   - Bloqueio rigoroso de `EMPLOYEE` em rotas financeiras `/cash-registers` e `/reports` via `require_owner` (`403 Forbidden`).
   - Isolamento estrito por `unit_id` com bloqueio cross-unit (`UNIT_ACCESS_DENIED`).
2. **Integridade Financeira e Concorrência**:
   - Garantia de unicidade de caixa aberto por unidade via índice parcial no banco (`uq_cash_register_open_per_unit`).
   - Fechamento cego: blindagem do saldo teórico esperado no momento da conferência física.
   - Trava de limite de crédito no fiado (`409 CREDIT_LIMIT_EXCEEDED`) com liberação exclusiva de `OWNER`.
   - Baixa transacional e atômica de fiado com injeção automática no caixa ativo via `CashRegisterServiceContract`.
3. **Privacidade e Sanitização**:
   - Formatação segura de comprovantes térmicos e links de cobrança WhatsApp (`wa.me`).
