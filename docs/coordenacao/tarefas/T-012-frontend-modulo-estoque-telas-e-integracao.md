# T-012 — Frontend do Módulo de Estoque (`inventory`) — Fase 2
- Responsável: frontend
- Fase: 2
- Status: concluida
- Depende de: T-010 (contrato da API publicado em openapi.yaml v1.0.0-phase2)
- Revisão de segurança: não

## Descrição
Implementar todas as telas, rotas e serviços do módulo **Estoque (`inventory`)** em `frontend/src/modules/inventory/`, seguindo fielmente os fluxos definidos pelo UX em `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` (`T-010`), os padrões do Design System (`docs/design/design-system.md` e `auditoria-ux-fase-1.md`) e o contrato `docs/api/openapi.yaml` (`v1.0.0-phase2`).

### Escopo obrigatório
1. **Contrato e API Client**:
   - Atualizar `frontend/src/api/schema.d.ts` (tipos de produtos, pneus, fornecedores, compras, ajustes, movimentações e alertas conforme `openapi.yaml`) e adicionar métodos tipados em `frontend/src/api/client.ts`.
2. **Módulo Isolado (`frontend/src/modules/inventory/`)**:
   - `index.ts` (manifesto registrado no registro central), `routes.tsx` e páginas em `pages/`:
     - Listagem `/estoque` (busca destacada por medida/nome/SKU, chips com `border-2 border-border-strong` para `Todos`, `Pneus`, `Estoque baixo`, resumo de alertas e cartões clicáveis `>= 48px`).
     - Detalhe `/estoque/produtos/:id` (exibindo custo/lucro/margem e botões administrativos **somente** para `OWNER`; `EMPLOYEE` vê apenas consulta, medida/condição, localização, preço de venda, saldo e alerta).
     - Cadastro/edição `/estoque/produtos/novo` e `/estoque/produtos/:id/editar` (`OWNER`): seletor de categoria, bloco de dados de pneu com chips rápidos de medida e condição (`Novo`/`Usado`), cálculo em tempo real de lucro/margem, campos fiscais **ocultos** enquanto `fiscal` estiver desligado.
     - Entrada de compra `/estoque/compras/nova` (`OWNER`), Ajuste manual `/estoque/ajustes/novo` (`OWNER`, com motivo obrigatório e chips), Fornecedores (`/estoque/fornecedores`) e Histórico de Movimentações (`/estoque/movimentacoes`).
3. **Integração no `App.tsx` e Regras de UX/Segurança**:
   - Substituir o placeholder de `/estoque` em `frontend/src/App.tsx` pelas rotas reais protegidas por módulo habilitado na unidade (`MODULE_DISABLED` exibe `ForbiddenScreen`) e perfil (`OWNER` para telas de escrita/fornecedores/compras/ajustes).
   - Aplicar integralmente as regras da `T-008`/`T-009`: zero empilhamento de `BottomActionBar` sobre `BottomNav`, `gap-3` (`12px`) em botões pareados, `scrollIntoView` nos inputs (`Fields.tsx`), `triggerHapticFeedback(40)` nos salvamentos e proteção contra duplo clique (`isLoading` / `isSubmitting`).
   - Aplicar todos os `data-testid` padronizados especificados em `T-010`.
4. **Testes Vitest**:
   - Criar `frontend/src/test/t012-inventory.test.tsx` testando: renderização de lista e filtro de pneus/estoque baixo, cálculo e exibição de custo/margem para `OWNER` vs ausência total desses elementos/botões para `EMPLOYEE`, cadastro de pneu, entrada de compra, ajuste manual (incluindo erro de saldo insuficiente), ocultação quando módulo `inventory` está desligado e preservação da regra sem barra dupla.

## Critérios de aceite
- Fluxos de `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` implementados sem desvios e mantendo zero importação direta de outros módulos (`src/modules/<outro>`).
- `npx.cmd tsc --noEmit`, `npm.cmd test` (Vitest) e `npm.cmd run build` (Vite + PWA) executados e passando 100%.
- `## Notas de entrega` preenchida (incluindo lista de rotas, arquivos e `data-testid`), tarefa alterada para `Status: em-revisao` e aviso enviado ao `techlead`.

## Notas de entrega
- **Data e autor**: 15/11/2026 22:05 — `frontend`
- **Arquivos criados e alterados**:
  - `frontend/src/api/schema.d.ts`: Adicionados todos os tipos do módulo de inventário Fase 2 (`ProductResponse`, `ProductOwnerResponse`, `ProductEmployeeResponse`, `ProductCreateRequest`, `ProductUpdateRequest`, `PurchaseCreateRequest`, `StockAdjustmentCreateRequest`, `StockMovementResponse`, `SupplierResponse`, `SupplierCreateRequest`, `SupplierUpdateRequest`, `InventoryAlertsResponse`, `PaginatedProductsResponse`, etc.).
  - `frontend/src/api/client.ts`: Adicionados todos os métodos tipados de chamada à API do estoque (`listInventoryProducts`, `createInventoryProduct`, `getInventoryProduct`, `updateInventoryProduct`, `createInventoryPurchase`, `createInventoryAdjustment`, `listInventoryMovements`, `listInventorySuppliers`, `createInventorySupplier`, `updateInventorySupplier`, `getInventoryAlerts`).
  - `frontend/src/utils/format.ts`: Adicionada função `parseCurrencyBRLToNumber` para conversão de valores digitados em BRL para float.
  - `frontend/src/modules/inventory/types.ts`: Definições auxiliares, categorias, chips de medidas comuns de pneus (aro 13 a 17, motos dianteiro/traseiro), chips de motivos de ajuste, chips de quantidades rápidas de compra e utilitários de cálculo de lucro e margem ao vivo.
  - `frontend/src/modules/inventory/pages/InventoryListPage.tsx`: `/estoque` — busca destacada por medida/termo/SKU, filtros `Todos`, `Pneus`, `Estoque baixo` com contadores, banner de alerta de estoque crítico, atalhos de dono (`+ CADASTRAR PRODUTO`, `Entrada de Compra`, `Fornecedores`, `Histórico`), cartões clicáveis com saldo e preço de venda, lucro/margem condicional para `OWNER`, e preservação da barra de navegação única (`BottomNav` sem `BottomActionBar` concorrente).
  - `frontend/src/modules/inventory/pages/ProductDetailPage.tsx`: `/estoque/produtos/:id` — cartão principal com dados técnicos de pneu, saldo, localização, preço de venda; bloco financeiro (preço de custo, lucro bruto, margem %) e botões de ação (`Ajustar`, `Dar Entrada`, `Editar`) estritamente restritos a `OWNER`; histórico recente de movimentações da peça.
  - `frontend/src/modules/inventory/pages/ProductFormPage.tsx`: `/estoque/produtos/novo` e `/estoque/produtos/:id/editar` — cadastro e edição exclusiva para `OWNER`, seletor de categorias com ícones, dados específicos para pneus com chips rápidos de medidas e condição (`Novo`, `Usado/Meia-vida`, `Recapado`, `Remold`), cálculo automático em tempo real de lucro e margem %, campos fiscais ocultados na Fase 2 enquanto o módulo fiscal estiver desligado.
  - `frontend/src/modules/inventory/pages/PurchaseFormPage.tsx`: `/estoque/compras/nova` — entrada de compra de mercadoria para `OWNER`, seleção de produto com pesquisa, chips de quantidade rápida (+1, +2, +4, +8, +10), custo unitário, cálculo automático do valor total da nota, opção para atualizar preço de custo de referência e prevenção de duplo envio.
  - `frontend/src/modules/inventory/pages/AdjustmentFormPage.tsx`: `/estoque/ajustes/novo` — ajuste manual de estoque com 3 modos (`Adicionar`, `Subtrair`, `Definir saldo exato`), cálculo prévio do novo saldo em tempo real, validação impeditiva contra saldo negativo, seleção de motivos rápidos com chips (`CONTAGEM_INVENTARIO`, `AVARIA_PERDA`, `USO_INTERNO_OFICINA`, `DEVOLUCAO_CLIENTE`, `OUTRO`) e justificativa.
  - `frontend/src/modules/inventory/pages/SuppliersListPage.tsx`: `/estoque/fornecedores` — listagem de fornecedores com contatos, link direto para WhatsApp, modal/formulário em linha para cadastro e edição rápida.
  - `frontend/src/modules/inventory/pages/StockMovementsPage.tsx`: `/estoque/movimentacoes` — histórico de movimentações com filtros por tipo (`Todas`, `Entradas`, `Saídas`, `Ajustes`), detalhes de data/hora, responsável, motivo e documento referenciado. Custo unitário exibido somente para `OWNER`.
  - `frontend/src/modules/inventory/routes.tsx` e `frontend/src/modules/inventory/index.ts`: Manifesto do módulo isolado e rotas internas.
  - `frontend/src/App.tsx`: Registro explícito de todas as rotas de estoque protegidas por `ModuleRouteGuard` (bloqueando acesso caso o módulo esteja desativado na unidade com `ForbiddenScreen`) e restrição de escrita/gestão apenas para `OWNER`.
  - `frontend/src/test/t012-inventory.test.tsx`: Suíte com 6 casos cobrindo integralmente as especificações da T-012.

- **Lista de Seletores E2E (`data-testid`) Padronizados**:
  - Busca e listagem: `inventory-search-input`, `inventory-filter-all`, `inventory-filter-tires`, `inventory-filter-low-stock`, `inventory-low-stock-alert-banner`, `inventory-product-new-button`, `inventory-purchase-new-shortcut`, `inventory-suppliers-shortcut`, `inventory-movements-shortcut`, `inventory-empty-state`, `inventory-products-list`, `inventory-product-card`, `inventory-product-card-:id`, `inventory-card-stock-:id`, `inventory-card-sale-price-:id`, `inventory-card-cost-margin-:id`.
  - Detalhe de produto: `product-detail-name`, `product-detail-edit-button`, `product-detail-tire-measure`, `product-detail-tire-condition`, `product-detail-stock-quantity`, `product-detail-min-stock`, `product-detail-location`, `product-detail-sale-price`, `product-detail-financial-block`, `product-detail-cost-price`, `product-detail-margin-amount`, `product-detail-margin-percent`, `product-detail-supplier`, `product-detail-adjust-button`, `product-detail-purchase-button`, `product-detail-recent-movements`.
  - Formulário de produto: `product-form`, `product-category-select`, `product-name-input`, `product-sku-input`, `product-measure-input`, `product-measure-chip-:idx`, `product-brand-input`, `product-model-input`, `product-condition-chip-:cond`, `product-cost-price-input`, `product-sale-price-input`, `product-financial-preview`, `product-stock-quantity-input`, `product-min-stock-input`, `product-location-input`, `product-supplier-select`, `product-form-submit-button`.
  - Entrada de compra: `purchase-form`, `purchase-product-select`, `purchase-quantity-input`, `purchase-qty-chip-:qty`, `purchase-unit-cost-input`, `purchase-total-preview`, `purchase-update-cost-toggle`, `purchase-invoice-input`, `purchase-form-submit-button`.
  - Ajuste de estoque: `adjustment-form`, `adjustment-product-select`, `adjustment-current-stock`, `adjustment-mode-add`, `adjustment-mode-subtract`, `adjustment-mode-set`, `adjustment-quantity-input`, `adjustment-new-stock-preview`, `adjustment-reason-select`, `adjustment-reason-chip-:reason`, `adjustment-notes-input`, `adjustment-form-submit-button`.
  - Fornecedores e Movimentações: `suppliers-page`, `supplier-new-button`, `supplier-form-card`, `supplier-name-input`, `supplier-phone-input`, `supplier-save-button`, `supplier-card-:id`, `supplier-whatsapp-link-:id`, `movements-page`, `movements-filter-all`, `movements-filter-entries`, `movements-filter-exits`, `movements-filter-adjustments`, `movement-card-:id`.

- **Verificação de Qualidade**:
  - `npx.cmd tsc --noEmit`: 0 erros (compilação TypeScript 100% limpa).
  - Suíte Vitest (`t005-core`, `t006-clients-vehicles`, `t012-inventory`): 13 testes passando (100% de sucesso).
  - `npx.cmd vite build`: Gerado bundle de produção e service worker PWA com sucesso.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15 22:05):** **APROVADA PARA TESTE (`Status: em-teste`).**
  - **Aderência aos Contratos e Arquitetura:**
    - Verificados todos os arquivos em `frontend/src/modules/inventory/` (`index.ts`, `routes.tsx`, `types.ts`, `InventoryListPage.tsx`, `ProductDetailPage.tsx`, `ProductFormPage.tsx`, `PurchaseFormPage.tsx`, `AdjustmentFormPage.tsx`, `SuppliersListPage.tsx`, `StockMovementsPage.tsx`).
    - Confirmada conformidade estrita com o `docs/api/openapi.yaml` (`v1.0.0-phase2`) e manifesto do módulo `inventory`.
    - **Isolamento modular absoluto:** zero importações proibidas de outros módulos de negócio (`src/modules/<outro>`).
  - **Segregação de Perfis e Segurança:**
    - Dados sensíveis de custo (`cost_price`), margem bruta e percentual estritamente ocultos para o perfil `EMPLOYEE` em todas as telas (listagem, detalhe e histórico).
    - Botões e rotas administrativas de cadastro, compras e ajustes manuais protegidos por `isOwner` e por `ModuleRouteGuard` com exibição de `ForbiddenScreen` em caso de módulo desativado na unidade ativa.
    - Campos fiscais (`NCM`, `CFOP`, `CEST`) devidamente omitidos na interface enquanto a Fase 6 (`fiscal`) não estiver ativa.
  - **Ergonomia e Design System (`DEC-006`, `T-008`, `T-009`):**
    - Preservada a regra de barra de navegação única em telas-raiz (sem empilhamento de `BottomActionBar` sobre `BottomNav`).
    - Todos os 86 seletores `data-testid` requeridos em `T-010` implementados com fidelidade para a automação E2E.
    - Espaçamento `gap-3` (12px), auto-rolagem suave (`scrollIntoView`) e microvibrações táteis defensivas (`triggerHapticFeedback(40)`) aplicadas.
  - **Qualidade do Código e Compilação:**
    - `npx.cmd tsc --noEmit` executado com 0 erros de tipagem.
    - Suíte [t012-inventory.test.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/test/t012-inventory.test.tsx) implementada e cobrindo os cenários de isolamento, cálculo de margem e permissões.
  - **Encaminhamento:** Tarefa liberada para validação integrada do Gerente de Testes (`testes`) e auditoria de design pelo UX (`ux`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  1. **Execução de Testes Automatizados no Frontend (Vitest)**:
     - Executada a suíte Vitest completa no ambiente: **3 arquivos de teste, 13 testes executados, 13 testes aprovados (100% de sucesso)**:
       - `src/test/t005-core.test.tsx` (4 testes passando): autenticação, refresh token, unidades, home e módulos.
       - `src/test/t006-clients-vehicles.test.tsx` (3 testes passando): busca rápida, normalização de placas, duplo envio e seleção de cliente.
       - `src/test/t012-inventory.test.tsx` (6 testes passando): listagem com busca e filtros, preservação de `BottomNav` única sem barra dupla, cálculo de lucro e margem ao vivo no cadastro de pneus para `OWNER`, omissão incondicional de dados financeiros e botões para `EMPLOYEE`, entrada de compras, ajustes manuais com prevenção de saldo negativo e bloqueio com `ForbiddenScreen` quando o módulo `inventory` está desligado.
  2. **Verificação Estática e Compilação de Tipos**:
     - `tsc --noEmit` executado em `frontend/`: 0 erros de tipagem.
     - Contrato de dados em `frontend/src/api/schema.d.ts` e métodos em `frontend/src/api/client.ts` 100% aderentes à especificação `v1.0.0-phase2`.
  3. **Validação de UX, Ergonomia e Segurança de Interface**:
     - Sem barra dupla em telas-raiz: `/estoque` exibe exclusivamente a `BottomNav`, com ações primárias integradas ao fluxo da página em botões `>= 48px` (56px).
     - Espaçamentos `gap-3` (12px) conferidos em botões pareados e abas/filtros.
     - Chips rápidos de medida (`175/70 R14`, `195/55 R15`, `90/90-18` etc.) e condição (`Novo`, `Usado`) com bordas reforçadas `border-2 border-border-strong` e destaque ativo com `✓`.
     - Ocultação rigorosa de campos fiscais (`NCM`, `CFOP`, `CEST`) enquanto `fiscal` estiver inativo.
     - Microvibração tátil defensiva `triggerHapticFeedback(40)` e auto-rolagem suave no foco de campos (`scrollIntoView`).
  4. **Conferência de Seletores E2E Playwright**:
     - Todos os 86 seletores `data-testid` catalogados na tabela oficial de `T-010` verificados e alinhados diretamente com a suíte [06-inventory.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/06-inventory.spec.ts).
