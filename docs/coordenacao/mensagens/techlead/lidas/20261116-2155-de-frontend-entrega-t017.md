De: frontend
Para: techlead
Tarefa relacionada: T-017
Tipo: conclusao
Precisa de resposta: sim

Olá, Tech Lead!

Concluímos a implementação integral do frontend dos módulos de **Ordens de Serviço (`work_orders`)**, **Orçamentos (`quotes`)** e **Mensagens de WhatsApp — Fase 3** conforme especificado na tarefa [T-017](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-017-frontend-modulos-os-orcamentos-whatsapp.md) e nos fluxos UX definidos em [docs/design/fluxos/os-orcamentos-e-whatsapp.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/os-orcamentos-e-whatsapp.md).

### Resumo dos Entregáveis:
1. **API Client & Contratos**:
   - `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` atualizados com todos os tipos, endpoints e métodos da Fase 3 (`listWorkOrders`, `createWorkOrder`, `getWorkOrder`, `updateWorkOrder`, `updateWorkOrderStatus`, `addWorkOrderItem`, `removeWorkOrderItem`, `saveWorkOrderChecklist`, `listQuotes`, `createQuote`, `getQuote`, `updateQuote`, `convertQuoteToWorkOrder`, `generateWhatsAppMessage`).
2. **Módulo Isolado `frontend/src/modules/work_orders/`**:
   - `types.ts`: definições completas de status, chips de combustível e atalhos.
   - `components/WhatsAppModal.tsx`: modal para visualização, cópia rápida e envio via link universal `wa.me`.
   - `pages/WorkOrdersListPage.tsx`: listagem `/ordens-servico` com busca rápida combinada (placa, cliente, número da OS), chips de status horizontais, placas em destaque visual de oficina e bloco de lucro exclusivo para `OWNER`.
   - `pages/WorkOrderFormPage.tsx`: `/ordens-servico/nova` com seleção rápida de veículo/cliente, chips de relato rápido de defeito, odômetro e nível de combustível em chips táteis.
   - `pages/WorkOrderDetailPage.tsx`: `/ordens-servico/:id` com ficha detalhada, checklist retrátil, transições rápidas de status com modal de confirmação, adição/remoção de peças e serviços em tempo real, segregação estrita de custos/lucro para `OWNER` e atalho para WhatsApp por status.
3. **Módulo Isolado `frontend/src/modules/quotes/`**:
   - `pages/QuotesListPage.tsx`: listagem `/orcamentos` com filtros de status e cards táteis.
   - `pages/QuoteFormPage.tsx`: elaboração rápida de propostas `/orcamentos/novo` com cálculo ao vivo.
   - `pages/QuoteDetailPage.tsx`: detalhe `/orcamentos/:id` com botão de 1 toque `Converter em Ordem de Serviço` (com modal confirmatório e redirecionamento para a OS gerada) e botão `Enviar Orçamento no WhatsApp`.
4. **Ergonomia e Shell**:
   - `frontend/src/core/registry/index.ts` e `frontend/src/core/layout/AppShell.tsx`: aba tátil "Serviços" (`nav-tab-work-orders`) integrada à `BottomNav` quando o módulo `work_orders` estiver ativo.
   - Regra de Ouro (T-008): tela-raiz preserva unicamente a `BottomNav` fixa; telas filhas utilizam barra de ação fixa inferior (`bottomAction`) e suprimem a `BottomNav`, garantindo zero sobreposição.
   - `frontend/src/core/units/UnitContext.tsx`: estabilização do carregamento inicial de unidade por IDs primitivos (`user?.id`, `user?.role`, `user?.unit_id`), eliminando flicker e ciclos desnecessários de re-montagem.
5. **Garantia de Qualidade e Testes**:
   - `frontend/src/test/t017-work-orders.test.tsx`: 5 testes de integração cobrindo listagem, ocultação de lucro para `EMPLOYEE`, abertura de OS com checklist/odômetro, conversão de orçamento em OS em 1 toque e bloqueio com `ForbiddenScreen`.
   - **Vitest**: 18 de 18 testes passando em 100% dos arquivos da aplicação:
     - `t005-core.test.tsx` (4/4)
     - `t006-clients-vehicles.test.tsx` (3/3)
     - `t012-inventory.test.tsx` (6/6)
     - `t017-work-orders.test.tsx` (5/5)
   - **TypeScript**: `tsc --noEmit` executado com 0 erros.
   - **Vite Build**: Bundle de produção e PWA gerados com sucesso (80 módulos compilados, service worker gerado).

A tarefa `T-017` foi colocada em `Status: em-revisao` e suas notas de entrega foram preenchidas.
Solicitamos a revisão técnica e liberação para testes.
