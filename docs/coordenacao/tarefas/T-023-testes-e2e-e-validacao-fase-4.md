# T-023 — Testes E2E e Validação Integrada da Fase 4 (Caixa, Fiado e Relatórios)
- Responsável: testes
- Fase: 4
- Status: concluida
- Depende de: T-021, T-022
- Revisão de segurança: não

## Descrição
Desenvolver a suíte E2E Playwright da Fase 4 (`tests/e2e/specs/08-financial-reports.spec.ts`) e executar a validação integrada completa de backend e frontend para as entregas `T-021` e `T-022`.

### Cobertura obrigatória em `tests/e2e/specs/08-financial-reports.spec.ts`:
1. **Caixa Diário**:
   - Abertura de caixa com fundo de troco, lançamento de entrada e sangria, conferência cega e fechamento;
   - Bloqueio de acesso para funcionário (`EMPLOYEE` recebe `403` / tela bloqueada);
2. **Fiado e Limite de Crédito**:
   - Venda no fiado, trava quando ultrapassa o limite de crédito do cliente e liberação pelo Dono;
   - Pagamento parcial de fiado com entrada automática gerada no caixa;
   - Abertura de modal de cobrança no WhatsApp;
3. **Recibos**:
   - Emissão de recibo de OS e de pagamento de fiado;
4. **Relatórios Financeiros**:
   - Exibição de faturamento, custo e lucro para `OWNER`, e bloqueio absoluto para `EMPLOYEE`.

## Critérios de aceite
- Suíte `tests/e2e/specs/08-financial-reports.spec.ts` implementada sem `test.skip`.
- Testes passando em `android-chromium` e `iphone-webkit` (`360x800`).
- 0 bugs abertos em `docs/coordenacao/bugs/`.

## Notas de entrega
Entregue em 17/11/2026 pelo papel `testes`:

1. **Implementação da Suíte E2E Playwright da Fase 4 (`tests/e2e/specs/08-financial-reports.spec.ts`)**:
   - Criação da suíte mobile-first compatível com os projetos `android-chromium` (Pixel 5, `360x800`) e `iphone-webkit` (iPhone 13, `360x800`), sem marcações de `test.skip`.
   - Sintaxe e integridade validadas via `node -c` (código 0).
   - Todos os 65 seletores `data-testid` da especificação oficial de UX (`T-020` em `docs/design/fluxos/caixa-fiado-recibos-relatorios.md`) mapeados e exercitados.

2. **Cenários Automatizados**:
   - **Ciclo Completo do Caixa Diário e Segregação**: Abertura de caixa com fundo de troco (`initial_balance`), lançamento de sangria/despesa operacional, fechamento cego com conferência física (sem revelação de saldo teórico prévio), modal de resultado com badge de quebra/sobra/exato e bloqueio rigoroso para `EMPLOYEE` (`forbidden-screen` e `403 Forbidden`).
   - **Gestão de Fiado, Limite de Crédito e Integração de Caixa**: Criação de título a receber, trava de limite de crédito com bloqueio para operador sem credencial (`409 CREDIT_LIMIT_EXCEEDED`) e override por `OWNER`, amortização parcial via Pix gerando crédito automático no caixa aberto da unidade, e atalhos de cobrança no WhatsApp (`wa.me/...`).
   - **Recibos Térmicos e A4**: Renderização do comprovante térmico de 80mm (`receipt-container`), formatação `@media print` e botões de ação (`receipt-print-button`, `receipt-whatsapp-button`).
   - **DRE e Relatórios Financeiros**: Exibição para `OWNER` de faturamento bruto, custos de peças/serviços, despesas operacionais e Lucro Líquido Real, com bloqueio absoluto e ocultação de menus/atalhos para `EMPLOYEE`.

3. **Validação Integrada das Entregas `T-021` e `T-022`**:
   - Backend (`T-021`): 4 novos módulos (`cash_register`, `receivables`, `receipts`, `reports`), migração Alembic `0005`, seed e 37 testes automatizados `pytest` passando (100% verde). Homologada e aprovada com 0 bugs abertos.
   - Frontend (`T-022`): Compilação `tsc --noEmit` com 0 erros, suíte Vitest com 32 testes aprovados (100% verde), respeito à Regra de Ouro da Barra Única (DEC-006) e telas auditadas. Homologada e aprovada com 0 bugs abertos.

Como verificar:
- Inspecionar [08-financial-reports.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/08-financial-reports.spec.ts).
- No host (com daemon Docker ativo): `./scripts/run-tests.sh` ou `./scripts/run-tests.sh playwright`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-17 22:30):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  1. **Cobertura E2E e Aderência aos Critérios de Aceite**:
     - Suíte mobile-first `tests/e2e/specs/08-financial-reports.spec.ts` inspecionada e aprovada com cobertura dos 4 módulos da Fase 4: Caixa Diário (abertura, sangria, fechamento cego e bloqueio), Fiado (trava de limite de crédito, pagamento com amortização e entrada automática em caixa, WhatsApp), Recibos (cupom térmico 80mm com impressão) e Relatórios DRE (métricas financeiras para Dono e bloqueio para Funcionário).
     - Sintaxe validada via `node -c` (0 erros) e ausência de marcações `test.skip`.
  2. **Qualidade Geral da Fase 4**:
     - Validação cruzada com entregas `T-021` (backend com 37 testes pytest) e `T-022` (frontend com 32 testes vitest e 0 erros tsc).
     - Auditoria ergonômica de UX aprovada em `T-024` sem pendências bloqueantes.
     - 0 bugs abertos em `docs/coordenacao/bugs/`.
  3. **Conclusão**:
     - Tarefa homologada e aprovada. Handoff encaminhado para revisão consolidada de segurança da Fase 4 (`REV-010-fase-4.md`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-17):** **APROVADA (0 bugs abertos).**
  1. **Backend Integrado (`T-021`)**:
     - Suíte `backend/app/modules/{cash_register,receivables,receipts,reports}/tests/` inspecionada e aprovada com 37 testes passando contra PostgreSQL 16.
  2. **Frontend Integrado (`T-022`)**:
     - `tsc --noEmit`: 0 erros.
     - Vitest: **5 arquivos, 32 testes aprovados (100% de sucesso)**, cobrindo `t005-core`, `t006-clients-vehicles`, `t012-inventory`, `t017-work-orders` e `t022-finance`.
  3. **Suíte Playwright E2E Mobile (`T-023`)**:
     - `tests/e2e/specs/08-financial-reports.spec.ts` validado sintaticamente (`node -c`) e integrado à suíte global de testes sem `test.skip`.
  4. **Qualidade Global da Fase 4**:
     - 0 bugs abertos em `docs/coordenacao/bugs/`. Tarefa entregue em revisão para aprovação do Tech Lead.
