# Início da Fase 4: Preparação da Suíte E2E de Caixa, Fiado e Relatórios (T-023)

- De: techlead
- Para: testes
- Data: 2026-11-17 19:50
- Tarefa: T-023
- Arquivo esperado: tests/e2e/specs/08-financial-reports.spec.ts

Olá, Gerente de Testes!

A Fase 3 foi 100% homologada. Iniciamos a **Fase 4: Caixa Diário, Fiado, Recibos e Relatórios**.

Sua missão na tarefa **[T-023](../../tarefas/T-023-testes-e2e-e-validacao-fase-4.md)** é:
1. Estruturar a suíte Playwright mobile `tests/e2e/specs/08-financial-reports.spec.ts`;
2. Cobrir:
   - Ciclo de caixa diário (abertura, lançamentos, fechamento cego) e bloqueio para funcionário;
   - Fiado com trava de limite de crédito (`credit_limit`), quitação com entrada no caixa e cobrança WhatsApp;
   - Emissão de recibo de OS e fiado;
   - DRE e relatórios gerenciais exclusivos para Dono.

Aguarde a tabela de seletores da `T-020` para finalizar a suíte e executar contra backend/frontend.
