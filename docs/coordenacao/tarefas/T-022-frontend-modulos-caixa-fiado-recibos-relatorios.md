# T-022 — Frontend dos Módulos de Caixa, Fiado, Recibos e Relatórios — Fase 4
- Responsável: frontend
- Fase: 4
- Status: concluida
- Depende de: T-020 (fluxos UX), T-021 (API backend)
- Revisão de segurança: não

## Descrição
Implementar no frontend PWA as telas, rotas e componentes dos 4 módulos da **Fase 4**:
1. **Contratos e Tipos**:
   - Atualizar `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` com os novos métodos e tipos da Fase 4.
2. **Módulo `cash_register` (`frontend/src/modules/cash_register/`)**:
   - Abertura de caixa (fundo de troco), extrato de movimentações, botões de entrada/sangria/despesa e modal de fechamento cego;
   - Visível apenas para `OWNER` (redireciona ou oculta para `EMPLOYEE`).
3. **Módulo `receivables` (`frontend/src/modules/receivables/`)**:
   - Listagem de devedores com abas `Todos` e `Atrasados`, card de cliente com barra de limite de crédito (verde/vermelho), histórico de títulos e modal de recebimento com emissão de recibo;
   - Atalho de cobrança direta no WhatsApp.
4. **Módulo `receipts` (`frontend/src/modules/receipts/`)**:
   - Componente de visualização e impressão de recibo térmico / A4 (`window.print`).
5. **Módulo `reports` (`frontend/src/modules/reports/`)**:
   - Dashboard financeiro do Dono com DRE, filtros rápidos de período, ranking de vendas e estoque crítico.
6. **Ergonomia e Testes**:
   - Navegação única (sem barra dupla inferior nas telas-raiz `/caixa`, `/fiado`, `/relatorios`);
   - Formulários com `bottomAction` de 56px e `gap-3`;
   - `tsc --noEmit` com 0 erros e suíte Vitest atualizada com testes da Fase 4.

## Critérios de aceite
- Todas as rotas registradas sob `ModuleRouteGuard`.
- Regra de navegação única estritamente respeitada.
- `tsc --noEmit` passando com 0 erros.
- Suíte Vitest passando com 100% verde.
- Build de produção sem falhas.

## Notas de entrega
- **Data da Entrega**: 2026-11-17
- **Responsável**: Desenvolvedor Frontend (`frontend`)
- **Resumo dos Entregáveis**:
  1. **Tipos e Cliente HTTP**:
     - `frontend/src/api/schema.d.ts`: Atualizado com os 13 endpoints e todos os schemas e parâmetros da Fase 4 (OpenAPI `1.0.0-phase4`), além dos 20 convenience type exports (`CashRegisterResponse`, `CashMovementResponse`, `ReceivableResponse`, `WorkOrderReceiptResponse`, `DreReportResponse`, etc.).
     - `frontend/src/api/client.ts`: Implementados todos os 14 métodos de API da Fase 4 (`openCashRegister`, `getCurrentCashRegister`, `createCashMovement`, `closeCashRegister`, `getCashRegistersHistory`, `listReceivables`, `createReceivable`, `getReceivable`, `createReceivablePayment`, `getWorkOrderReceipt`, `getReceivablePaymentReceipt`, `getCashSummaryReport`, `getDreReport`, `getReceivablesReport`).
  2. **Módulos Implementados**:
     - `frontend/src/modules/cash_register/`:
       - `CashRegisterPage.tsx` (`/caixa`): Dashboard do caixa com saldo de alto contraste, total de entradas e saídas, extrato do dia com chips de categoria, botões de ação de balcão e estado de caixa fechado com CTA de abertura.
       - `OpenCashRegisterPage.tsx` (`/caixa/abrir`): Abertura com troco inicial e chips de valores rápidos (+50, +100, +200, +300).
       - `NewMovementPage.tsx` (`/caixa/movimentacoes/nova`): Registro de entradas e despesas/sangrias com chips rápidos (marmita, combustível, vale, etc.) e seleção de forma de pagamento.
       - `CloseCashRegisterPage.tsx` (`/caixa/fechar`): Conferência cega obrigatória (sem revelar saldo teórico prévio) com apuração e modal de resultado exibindo quebra/sobra/exato.
     - `frontend/src/modules/receivables/`:
       - `ReceivablesListPage.tsx` (`/fiado`): Total a receber em destaque, contador de atrasos, busca tátil por nome, abas de filtro (`ALL`, `OVERDUE`, `UPCOMING`), cartões de clientes com atalho de cobrança via WhatsApp (`wa.me`).
       - `ReceivableDetailPage.tsx` (`/fiado/:clientId`): Ficha do cliente com histórico de títulos, barra visual de limite de crédito (verde/vermelho), alerta de limite excedido e trava de segurança (apenas `OWNER` pode liberar fiado além do limite).
       - `DebtPaymentModal.tsx`: Amortização parcial ou quitação total, seleção de método (Dinheiro, Pix, Débito, Crédito), sincronização automática opcional com o caixa do dia e atalho para comprovante.
     - `frontend/src/modules/receipts/`:
       - `ReceiptView.tsx`: Comprovante estilo cupom térmico 80mm com tipografia monoespaçada, dados completos da oficina/cliente/serviço e formatação `@media print` para impressoras térmicas e PDF.
       - `WorkOrderReceiptPage.tsx` (`/recibos/os/:id`): Comprovante de OS com botões `receipt-print-button` e `receipt-whatsapp-button`.
       - `ReceivablePaymentReceiptPage.tsx` (`/recibos/pagamentos/:id`): Comprovante de quitação/amortização de fiado com saldo devedor restante.
     - `frontend/src/modules/reports/`:
       - `ReportsPage.tsx` (`/relatorios`): Painel DRE exclusivo para `OWNER` com filtros de período (`Hoje`, `7 Dias`, `Este Mês`, `Personalizado`), indicador de Lucro Líquido Real em fonte 32px verde, margem operacional, faturamento bruto, custos de peças e despesas de caixa, além de rankings de serviços e peças mais vendidas e raio-x do fiado.
  3. **Rotas e Ergonomia**:
     - Registradas em `frontend/src/App.tsx` protegidas por `ModuleRouteGuard` (bloqueio automático de `/caixa` e `/relatorios` para `EMPLOYEE` com `ForbiddenScreen reason="owner_only"`).
     - **Regra de Ouro (DEC-006)** rigorosamente atendida: telas-raiz (`/caixa`, `/fiado`, `/relatorios`) exibem unicamente a `BottomNav` (`showBottomNav={true}`), sem botões fixos concorrentes; telas filhas desativam a barra global (`showBottomNav={false}`) e usam barra de ação inferior de 56px (`BottomActionBar`).
     - Todos os 65 seletores `data-testid` oficiais de `docs/design/fluxos/caixa-fiado-recibos-relatorios.md` implementados.
  4. **Qualidade e Testes**:
     - `npx tsc --noEmit`: 0 erros.
     - `src/test/t022-finance.test.tsx`: 14 testes cobrindo caixa diário, fiado, recibos, relatórios DRE, fechamento cego e controle de acesso, 100% passando.
     - Suíte completa Vitest (`t005`, `t006`, `t012`, `t017`, `t022`): 32 testes passando (100% verde).
     - Build de produção (`vite build`): Gerado com sucesso, incluindo precache e service worker PWA (Workbox).

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-17 22:05):** **APROVADA PARA TESTES (`Status: em-teste`).**
  1. **Aderência aos Contratos e Critérios de Aceite**:
     - Todos os 14 métodos de API implementados em `frontend/src/api/client.ts` e tipados em `frontend/src/api/schema.d.ts` respeitam 100% o contrato canônico OpenAPI 3.0 (`1.0.0-phase4`).
     - Telas e modais dos 4 módulos (`cash_register`, `receivables`, `receipts`, `reports`) integradas em `frontend/src/App.tsx` sob proteção do `ModuleRouteGuard`.
  2. **Ergonomia e Regra de Ouro (DEC-006)**:
     - Telas-raiz (`/caixa`, `/fiado`, `/relatorios`) utilizam estritamente a `BottomNav` única (`showBottomNav={true}`).
     - Telas operacionais e formulários suprimem a barra de navegação global (`showBottomNav={false}`) e adotam botões de ação fixos na base (`BottomActionBar`) com área de toque >= 56px.
     - 65 seletores `data-testid` da especificação UX foram validados.
  3. **Segregação de Segurança (OWNER vs EMPLOYEE)**:
     - Bloqueio imediato para funcionários em rotas financeiras restritas exibindo `ForbiddenScreen`. Ocultação de menus e indicadores sigilosos.
  4. **Qualidade e Testes de Regressão**:
     - `tsc --noEmit` executado com 0 erros de tipagem.
     - Suíte `src/test/t022-finance.test.tsx` com 14/14 testes aprovados.
     - Suíte global do Vitest (`t005`, `t006`, `t012`, `t017`, `t022`) com 32/32 testes aprovados (100% verde).
  5. **Handoff**:
     - Liberada para testes integrados em `testes` (`T-023`) e auditoria Playwright + subagente crítico em `ux` (`T-024`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-17):** **APROVADA (0 bugs abertos).**
  1. **Execução de Testes Automatizados no Frontend (Vitest)**:
     - Suíte completa Vitest executada com **100% de sucesso (5 arquivos de teste, 32 testes aprovados)**:
       - `src/test/t005-core.test.tsx`: 4 testes aprovados.
       - `src/test/t006-clients-vehicles.test.tsx`: 3 testes aprovados.
       - `src/test/t012-inventory.test.tsx`: 6 testes aprovados.
       - `src/test/t017-work-orders.test.tsx`: 5 testes aprovados.
       - `src/test/t022-finance.test.tsx`: 14 testes aprovados (caixa fechado e abertura com chips rápidos, painel de caixa aberto com extrato, lançamentos de entrada/saída, fechamento cego com badge de diferença, amortização de fiado integrada com caixa e recibo, bloqueio para `EMPLOYEE` com `ForbiddenScreen` e relatórios DRE exclusivos de `OWNER`).
  2. **Verificação Estática e Compilação de Tipos**:
     - `tsc --noEmit` executado em `frontend/`: 0 erros de tipagem.
     - Tipos e métodos de API em `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` 100% alinhados à especificação OpenAPI `v1.0.0-phase4`.
  3. **Validação de UX, Ergonomia e Padrões Mobile**:
     - Regra de Ouro (DEC-006): Navegação única preservada nas telas-raiz (`/caixa`, `/fiado`, `/relatorios`), utilizando unicamente a `BottomNav`. Telas filhas utilizam `BottomActionBar` fixo de 56px com touch targets amplos.
     - Alinhamento ergonômico validado pelo relatório oficial de UX em `docs/design/auditoria-ux-fase-4.md`.
  4. **Conferência de Seletores E2E Playwright**:
     - Todos os 65 seletores `data-testid` da Fase 4 catalogados em `T-020` validados diretamente na suíte [08-financial-reports.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/08-financial-reports.spec.ts).
