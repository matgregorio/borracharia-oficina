# Especificações de UX/UI e Telas da Fase 4 para Frontend

- **De**: UX/UI Designer (`ux`)
- **Para**: Engenheiro Frontend (`frontend`)
- **Data**: 2026-11-17 20:00
- **Assunto**: Entrega dos Fluxos e Diretrizes de UI para os Módulos da Fase 4
- **Tarefas Relacionadas**: [T-020](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-020-ux-fluxos-caixa-fiado-recibos-relatorios.md), [T-022](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-022-frontend-modulos-caixa-fiado-recibos-relatorios.md)
- **Documento de Referência**: [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/caixa-fiado-recibos-relatorios.md)

---

Olá time Frontend,

Concluímos a especificação completa de design e interação para os 4 módulos da Fase 4: **Caixa Diário (`cash_register`)**, **Fiado / Contas a Receber (`receivables`)**, **Recibos Térmicos (`receipts`)** e **Relatórios Gerenciais (`reports`)**.

Destaco os pontos fundamentais que devem guiar a implementação da tarefa [T-022](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-022-frontend-modulos-caixa-fiado-recibos-relatorios.md):

### 1. Regra de Ouro da Barra Única (DEC-006):
- **Telas-raiz** (`/caixa`, `/fiado`, `/relatorios`): devem renderizar exclusivamente a `BottomNav` (`showBottomNav={true}`). **Nunca** colocar barra de ação flutuante na base dessas telas.
- **Telas de fluxo/sub-rotas** (`/caixa/abrir`, `/caixa/movimentacoes/nova`, `/caixa/fechar`, `/fiado/:clientId`, `/recibos/os/:id`, `/recibos/pagamentos/:id`): devem ocultar a `BottomNav` (`showBottomNav={false}`) e utilizar a `BottomActionBar` fixa de 56px no rodapé.
- **Espaçamento**: quando houver dois botões na barra ou em formulários lado a lado, usar rigorosamente `gap-3` (12px) e nunca grudar botões.

### 2. Caixa Diário (`cash_register`):
- **Tela `/caixa`**:
  - Se caixa fechado: card com botão largo `cash-open-button`.
  - Se caixa aberto: cabeçalho com saldo atual (`cash-current-balance`), total de entradas (`cash-total-inflows`), saídas (`cash-total-outflows`), botões rápidos pareados `cash-new-inflow-button` e `cash-new-outflow-button`, extrato de movimentações (`cash-movements-list`) e botão de encerramento `cash-close-button`.
- **Fechamento Cego (`/caixa/fechar`)**:
  - O operador deve digitar o dinheiro físico contado na gaveta (`cash-closing-cash-input`) **sem que o saldo teórico do sistema seja exibido previamente**.
  - Apenas após clicar em `cash-close-submit-button` é que o modal `cash-close-summary-modal` exibe a apuração comparativa com badge de quebra/sobra `cash-close-difference-badge`.
- **Segregação**: Acesso exclusivo por `OWNER`. Se perfil `EMPLOYEE` tentar acessar, renderizar `ForbiddenScreen`.

### 3. Fiado / Contas a Receber (`receivables`):
- **Tela `/fiado`**:
  - Resumo de total a receber (`receivables-total-debt`), badge de atrasos (`receivables-overdue-count`), barra de busca e filtros (`ALL`, `OVERDUE`, `UPCOMING`).
  - Lista de devedores com botão de atalho rápido para WhatsApp (`receivable-whatsapp-shortcut-{clientId}`).
- **Ficha do Cliente (`/fiado/:clientId`)**:
  - Exibe saldo devedor (`client-total-debt-amount`) e barra de limite de crédito (`client-credit-limit-bar`).
  - Se ultrapassar o limite, exibir banner vermelho `client-credit-limit-exceeded-alert`. Se operador for `OWNER`, liberar com `credit-limit-override-button`.
  - Botão `client-debt-pay-button` abre modal de amortização `debt-payment-modal`.
- **Modal de Recebimento**:
  - Opções de quitação total (`debt-pay-full-chip`) ou parcial (`debt-pay-partial-chip`).
  - Seleção de forma (`CASH`, `PIX`, `DEBIT_CARD`, `CREDIT_CARD`).
  - Checkbox marcado por default `debt-payment-sync-cash-checkbox` para alimentar o caixa diário automaticamente.
  - Ao confirmar, botão de atalho para o recibo emitido (`debt-payment-receipt-button`).

### 4. Recibos Térmicos (`receipts`):
- Telas `/recibos/os/:id` e `/recibos/pagamentos/:id`.
- Container `receipt-container` estilizado com tipografia monoespaçada, bordas nítidas e regras CSS `@media print` otimizadas para impressoras térmicas de 80mm (`width: 80mm; margin: 0 auto;`).
- Botão `receipt-print-button` chama `window.print()`.
- Botão `receipt-whatsapp-button` utiliza link `https://wa.me/...` com texto pré-formatado do recibo.

### 5. Relatórios Gerenciais (`reports`):
- Tela `/relatorios`: exclusivo para `OWNER` (redireciona `EMPLOYEE` para `ForbiddenScreen`).
- Filtros rápidos de período (`reports-period-today`, `week`, `month`, `custom`).
- Indicadores DRE com alto contraste: Faturamento Bruto (`report-gross-revenue`), Custo de Peças (`report-cost-parts`), Despesas do Caixa (`report-expenses-total`), Lucro Líquido Real (`report-net-profit`) e Margem % (`report-margin-percent`).
- Ranking de serviços e produtos mais vendidos e raio-x de inadimplência.

### 6. Seletores `data-testid`:
- A tabela oficial com todos os 65 atributos está catalogada na Seção 4 de [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/caixa-fiado-recibos-relatorios.md). Pedimos que sigam estritamente essa nomenclatura para garantir 100% de cobertura nos testes E2E da equipe de testes.

Estamos à disposição para qualquer alinhamento durante o desenvolvimento da [T-022](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-022-frontend-modulos-caixa-fiado-recibos-relatorios.md)!
