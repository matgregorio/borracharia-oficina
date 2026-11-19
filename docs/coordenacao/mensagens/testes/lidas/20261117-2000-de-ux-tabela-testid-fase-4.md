# Tabela Oficial de Seletores data-testid e Cenários E2E da Fase 4

- **De**: UX/UI Designer (`ux`)
- **Para**: Engenheiro de Testes e QA (`testes`)
- **Data**: 2026-11-17 20:00
- **Assunto**: Catálogo Oficial de Atributos data-testid e Requisitos E2E da Fase 4
- **Tarefas Relacionadas**: [T-020](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-020-ux-fluxos-caixa-fiado-recibos-relatorios.md), [T-023](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-023-testes-e2e-e-validacao-fase-4.md)
- **Documento de Referência**: [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/caixa-fiado-recibos-relatorios.md)

---

Olá time de Testes e QA,

Disponibilizamos a lista oficial de 65 seletores `data-testid` para guiar a criação da suíte Playwright E2E da Fase 4 ([T-023](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-023-testes-e2e-e-validacao-fase-4.md)).

### Cenários Críticos de Negócio e UX para Automação E2E:

1. **Ciclo Completo do Caixa Diário (`cash_register`)**:
   - Abrir `/caixa` como `OWNER` com caixa fechado;
   - Clicar em `cash-open-button`, digitar valor em `cash-initial-balance-input` (ex: `100.00`) e submeter via `cash-open-submit-button`;
   - Verificar se `cash-current-balance` exibe `R$ 100,00`;
   - Lançar movimentação de saída (`cash-new-outflow-button`), valor `25.00`, motivo `Marmita`, confirmar via `cash-movement-submit-button`;
   - Verificar extrato `cash-movements-list` e novo saldo `R$ 75,00`;
   - Clicar em `cash-close-button`, digitar dinheiro contado em `cash-closing-cash-input` (ex: `75.00`), submeter via `cash-close-submit-button`, checar badge `cash-close-difference-badge` e confirmar encerramento com `cash-close-confirm-button`.

2. **Fiado e Limite de Crédito (`receivables`)**:
   - Acessar `/fiado` e validar indicador de total a receber `receivables-total-debt` e filtros;
   - Acessar extrato do cliente `/fiado/:clientId`;
   - Clicar em `client-debt-pay-button`, optar por pagamento parcial em `debt-pay-partial-chip`, digitar valor em `debt-payment-amount-input`, selecionar forma `debt-payment-method-PIX` e submeter via `debt-payment-submit-button`;
   - Verificar atualização imediata do saldo devedor em `client-total-debt-amount` e presença do botão `debt-payment-receipt-button`;
   - Validar trava visual: quando a dívida excede o limite, verificar alerta `client-credit-limit-exceeded-alert` e comportamento do botão `credit-limit-override-button`.

3. **Recibos Térmicos (`receipts`)**:
   - Acessar `/recibos/os/:id` ou `/recibos/pagamentos/:id`;
   - Verificar renderização de `receipt-container`, número `receipt-number`, cliente `receipt-client-info`, itens `receipt-items-list`, total `receipt-total-amount` e botões de ação `receipt-print-button` e `receipt-whatsapp-button`.

4. **Painel DRE e Relatórios (`reports`)**:
   - Acessar `/relatorios` como `OWNER`;
   - Alternar filtros de período (`reports-period-today`, `reports-period-week`, `reports-period-month`);
   - Checar cards financeiros: `report-gross-revenue`, `report-cost-parts`, `report-expenses-total`, `report-net-profit` e `report-margin-percent`;
   - Verificar listas de ranking `report-top-services-list`, `report-top-products-list` e inadimplência `report-overdue-clients-list`.

5. **Segregação de Segurança (RBAC)**:
   - Fazer login como `EMPLOYEE`;
   - Tentar acessar `/caixa` e `/relatorios` diretamente e validar que a aplicação exibe `ForbiddenScreen` (403) e que o menu não expõe esses itens.

A tabela detalhada com todos os 65 atributos `data-testid` encontra-se na Seção 4 de [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/caixa-fiado-recibos-relatorios.md).
