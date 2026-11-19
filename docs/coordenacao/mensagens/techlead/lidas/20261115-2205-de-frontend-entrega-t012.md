De: frontend
Para: techlead
Tarefa relacionada: T-012
Tipo: conclusao
Precisa de resposta: sim

Olá, Tech Lead!

Concluímos a implementação integral do frontend do módulo **Estoque (`inventory`) — Fase 2** conforme especificado na tarefa [T-012](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-012-frontend-modulo-estoque-telas-e-integracao.md) e nos fluxos de UX definidos em [docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md).

### Resumo dos Entregáveis:
1. **API Client & Contrato**:
   - `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` atualizados com todos os tipos e métodos tipados de produtos, fornecedores, compras, ajustes manuais, movimentações e alertas de estoque.
2. **Módulo Isolado `frontend/src/modules/inventory/`**:
   - `pages/InventoryListPage.tsx`: listagem `/estoque` com busca destacada por medida/SKU, filtros `Todos`, `Pneus`, `Estoque baixo`, banner de alertas críticos, atalhos de dono e cartões otimizados.
   - `pages/ProductDetailPage.tsx`: detalhe `/estoque/produtos/:id` com segregação de permissão (custos, lucro, margem % e ações de compra/ajuste/edição estritamente para `OWNER`; `EMPLOYEE` vê apenas saldo, localização e preço de venda).
   - `pages/ProductFormPage.tsx`: cadastro/edição `/estoque/produtos/novo` e `/editar` com chips rápidos de medidas de pneus, condição, cálculo ao vivo de lucratividade e campos fiscais omitidos.
   - `pages/PurchaseFormPage.tsx`: `/estoque/compras/nova` com chips rápidos de quantidade, custo unitário e total calculado em tempo real.
   - `pages/AdjustmentFormPage.tsx`: `/estoque/ajustes/novo` com modos adição/subtração/saldo exato, preview de saldo e trava contra saldo negativo.
   - `pages/SuppliersListPage.tsx`: `/estoque/fornecedores` com listagem e link direto para WhatsApp.
   - `pages/StockMovementsPage.tsx`: `/estoque/movimentacoes` com filtros por tipo de movimentação.
3. **Integração no `App.tsx`**:
   - Rotas registradas e guardadas por `ModuleRouteGuard moduleCode="inventory"` e perfil `OWNER` onde aplicável. Preservação da regra T-008 (zero sobreposição de barras inferiores).
4. **Qualidade e Testes**:
   - `frontend/src/test/t012-inventory.test.tsx`: 6 testes de integração cobrindo fluxos de ponta a ponta e matriz de permissão OWNER/EMPLOYEE.
   - **Vitest**: 13 de 13 testes passando em 100% dos arquivos (`t005-core`, `t006-clients-vehicles`, `t012-inventory`).
   - **TypeScript**: `tsc --noEmit` executado com 0 erros.
   - **Vite Build**: Bundle de produção e PWA gerados com sucesso.

A tarefa `T-012` foi atualizada com o status `em-revisao` e suas notas de entrega foram preenchidas.
Solicitamos a revisão técnica e liberação para testes.
