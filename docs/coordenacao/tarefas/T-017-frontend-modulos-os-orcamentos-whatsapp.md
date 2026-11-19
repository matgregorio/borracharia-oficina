# T-017 — Frontend dos Módulos de OS, Orçamentos e WhatsApp — Fase 3
- Responsável: frontend
- Fase: 3
- Status: concluida
- Depende de: T-015 (fluxos UX), T-016 (API backend)
- Revisão de segurança: não

## Descrição
Implementar no frontend as telas, rotas e componentes dos módulos da **Fase 3** em `frontend/src/modules/`:
1. **Contrato e Tipos**:
   - Atualizar `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` com os tipos e métodos da Fase 3 (`listWorkOrders`, `createWorkOrder`, `getWorkOrder`, `updateWorkOrderStatus`, `addWorkOrderItem`, `removeWorkOrderItem`, `saveWorkOrderChecklist`, `listQuotes`, `createQuote`, `convertQuoteToWorkOrder`, `generateWhatsAppMessage`).
2. **Módulo `work_orders` (`frontend/src/modules/work_orders/`)**:
   - Listagem de OS (`/ordens-servico`): busca rápida por placa/cliente/número, abas por status (`Todas`, `Abertas`, `Em Andamento`, `Concluídas`), cartões táteis com placa em destaque e atalho para nova OS;
   - Abertura de OS (`/ordens-servico/nova`): seleção/criação rápida de cliente e veículo, relato do problema, técnico responsável;
   - Detalhe de OS (`/ordens-servico/:id`): gestão de itens (serviços e peças), checklist de entrada (combustível com chips, odômetro, avarias), mudança rápida de status, bloco de lucratividade exibido exclusivamente para `OWNER`, atalho para envio de status via WhatsApp;
3. **Módulo `quotes` (`frontend/src/modules/quotes/`)**:
   - Listagem de orçamentos (`/orcamentos`);
   - Criação/edição de orçamento (`/orcamentos/novo`);
   - Botão de 1 toque: `Converter em Ordem de Serviço`;
   - Botão de 1 toque: `Enviar Orçamento no WhatsApp`;
4. **Integração no `App.tsx` e Regras Ergonômicas**:
   - Rotas protegidas por `ModuleRouteGuard moduleCode="work_orders"` e `quotes`;
   - Preservar regra de ouro: tela-raiz usa apenas `BottomNav` (sem barra dupla inferior); telas filhas usam `bottomAction` fixo e sem `BottomNav`;
   - `gap-3` (12px), auto-rolagem suave (`scrollIntoView`), vibração tátil defensiva e todos os `data-testid` catalogados em `T-015`;
5. **Testes Vitest**:
   - Criar `frontend/src/test/t017-work-orders.test.tsx` testando renderização de OS, conversão de orçamento, ocultação de custos para `EMPLOYEE` e bloqueio quando módulo desligado.

## Critérios de aceite
- Telas e componentes implementados conforme `docs/design/fluxos/os-orcamentos-e-whatsapp.md` mantendo zero importação direta entre módulos de negócio.
- `npx.cmd tsc --noEmit` passando com 0 erros.
- Suíte Vitest atualizada e 100% verde.
- Build PWA de produção (`npm.cmd run build`) sem erros.
- Tarefa alterada para `em-revisao` e aviso enviado ao `techlead`.

## Notas de entrega
- **Data da entrega**: 2026-11-16
- **Responsável**: frontend
- **Arquivos criados/alterados**:
  - `frontend/src/api/schema.d.ts`: Adicionados todos os contratos da Fase 3 (WorkOrders, Quotes, WhatsApp, Checklist, Status, FuelLevel).
  - `frontend/src/api/client.ts`: Adicionados 14 novos métodos de API para OS, Orçamentos, Itens, Checklists e WhatsApp.
  - `frontend/src/core/registry/index.ts`: Rota canônica de `work_orders` ajustada para `/ordens-servico` com `showInBottomNav: true`.
  - `frontend/src/core/layout/AppShell.tsx`: Aba tátil de "Serviços" (`nav-tab-work-orders`) integrada à `BottomNav` quando o módulo `work_orders` estiver ativo.
  - `frontend/src/core/units/UnitContext.tsx`: Estabilização de dependências de inicialização de unidade por IDs primitivos (`user?.id`, `user?.role`, `user?.unit_id`), eliminando flicker e re-montagens desnecessárias.
  - `frontend/src/modules/work_orders/`:
    - `types.ts`: Definições de status, chips de combustível, cores e atalhos.
    - `components/WhatsAppModal.tsx`: Modal acessível para visualização de texto gerado, cópia para área de transferência e abertura direta do WhatsApp (`wa.me`).
    - `pages/WorkOrdersListPage.tsx`: Listagem com busca combinada (placa/cliente/número), filtros de status em carrossel horizontal, placa em destaque, total e lucro visível exclusivamente para `OWNER`.
    - `pages/WorkOrderFormPage.tsx`: Abertura de OS com seleção de veículo/cliente, relato do problema com chips rápidos ("Furo no pneu", "Alinhamento", "Balanceamento", "Troca de bico"), odômetro e nível de combustível em chips táteis (Reserva, 1/4, 1/2, 3/4, Cheio).
    - `pages/WorkOrderDetailPage.tsx`: Ficha completa com badges de status, transição rápida com confirmação, checklist de entrada expansível, adição/remoção de itens de serviço e peças com saldo de estoque em tempo real, bloco financeiro e margem segregados para `OWNER`, e atalhos de WhatsApp por status.
    - `routes.tsx` e `index.ts`: Isolamento modular e exportações públicas.
  - `frontend/src/modules/quotes/`:
    - `pages/QuotesListPage.tsx`: Listagem de orçamentos com filtros de status e cards táteis.
    - `pages/QuoteFormPage.tsx`: Elaboração de orçamento comercial com itens dinâmicos e cálculo em tempo real de subtotais e total geral.
    - `pages/QuoteDetailPage.tsx`: Detalhe do orçamento com botão de 1 toque para conversão em OS aberta e botão de envio de proposta via WhatsApp.
    - `routes.tsx` e `index.ts`: Isolamento modular e exportações públicas.
  - `frontend/src/App.tsx`: Registro das rotas `/ordens-servico`, `/ordens-servico/nova`, `/ordens-servico/:id`, `/os` (redirecionamento), `/orcamentos`, `/orcamentos/novo`, `/orcamentos/:id` sob `ModuleRouteGuard`.
  - `frontend/src/test/t017-work-orders.test.tsx`: Suíte abrangente cobrindo listagem de OS com placa em destaque e lucro para OWNER, segregação total de custos/lucro para EMPLOYEE, criação de nova OS com checklist e odômetro, conversão de orçamento aprovado em OS, e bloqueio com ForbiddenScreen quando o módulo está desligado.
- **Conformidade de UX e Ergonomia de Oficina**:
  - Regra de Ouro (T-008): telas raiz utilizam unicamente a `BottomNav` fixa sem barra dupla; telas filhas utilizam `bottomAction` fixo e suprimem a `BottomNav`.
  - Padrão de layout móvel (360px viewport), espaçamentos `gap-3` (12px), touch targets >= 48px e feedback tátil via `triggerHapticFeedback`.
  - Segregação de privilégios: campos de custo, lucro e margem nunca chegam à renderização para perfil `EMPLOYEE`.
- **Resultados de Verificação**:
  - `npx.cmd tsc --noEmit`: 0 erros.
  - Suíte Vitest: 4 arquivos de teste, 18 testes executados, 18 aprovados (100% verde):
    - `src/test/t005-core.test.tsx`: 4/4 passed
    - `src/test/t006-clients-vehicles.test.tsx`: 3/3 passed
    - `src/test/t012-inventory.test.tsx`: 6/6 passed
    - `src/test/t017-work-orders.test.tsx`: 5/5 passed
  - Build de Produção (`vite build`): 80 módulos compilados com sucesso e service worker PWA gerado com precache.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-16 21:56):** **APROVADA PARA TESTES (`Status: em-teste`).**
  - **Conformidade de Arquitetura e Contratos:**
    - `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` 100% aderentes à OpenAPI v1.0.0-phase3 (`work_orders`, `quotes`, `whatsapp`).
    - Isolamento estrito entre módulos: sem importações cruzadas entre `work_orders` e `quotes`.
    - Registro de rotas com `ModuleRouteGuard` para `/ordens-servico` e `/orcamentos`.
  - **Ergonomia e Padrões Mobile:**
    - Padrão de navegação única verificado: `BottomNav` exclusiva nas raízes `/ordens-servico` e `/orcamentos`; formulários utilizam `bottomAction` fixo de 56px sem sobreposição.
    - Seletores `data-testid` catalogados na `T-015` devidamente incorporados para suporte à suíte Playwright `07-work-orders.spec.ts`.
    - Segregação de segurança ativa: margens, lucros e custos estritamente ocultos para perfil `EMPLOYEE`.
  - **Verificação de Compilação e Testes:**
    - `tsc --noEmit` executado com **0 erros**.
    - Suíte Vitest executada com **18/18 testes passando** (incluindo 5/5 testes de `t017-work-orders.test.tsx`).
  - **Próximo Passo:** Liberado para validação integrada pelo Gerente de Testes (`testes` — `T-018`) e inspeção de UX (`ux` — `T-019`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  1. **Execução de Testes Automatizados no Frontend (Vitest)**:
     - Suíte Vitest executada com **100% de sucesso (4 arquivos de teste, 18 testes aprovados)**:
       - `src/test/t005-core.test.tsx`: 4 testes aprovados.
       - `src/test/t006-clients-vehicles.test.tsx`: 3 testes aprovados.
       - `src/test/t012-inventory.test.tsx`: 6 testes aprovados.
       - `src/test/t017-work-orders.test.tsx`: 5 testes aprovados (listagem com placa em destaque e lucro para OWNER, segregação total de custos para EMPLOYEE, nova OS com checklist e odômetro, conversão de orçamento aprovado em OS e bloqueio com `ForbiddenScreen`).
  2. **Verificação Estática e Compilação de Tipos**:
     - `tsc --noEmit` executado em `frontend/`: 0 erros de tipagem.
     - Tipos e métodos de API em `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` 100% alinhados à especificação OpenAPI `v1.0.0-phase3`.
  3. **Validação de UX, Ergonomia e Padrões Mobile**:
     - Preservada a regra de navegação única em telas-raiz (sem empilhamento de barras inferiores em `/ordens-servico` e `/orcamentos`).
     - Formulários e fichas utilizam `bottomAction` fixo de 56px com supressão de `BottomNav`.
     - Espaçamentos `gap-3` (12px), touch targets >= 48px, checklist de combustível móvel, auto-rolagem suave no foco de campos (`scrollIntoView`) e feedback tátil (`triggerHapticFeedback`).
  4. **Conferência de Seletores E2E Playwright**:
     - Todos os seletores `data-testid` da Fase 3 catalogados em `T-015` validados diretamente na suíte [07-work-orders.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/07-work-orders.spec.ts).
