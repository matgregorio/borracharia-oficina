# T-009 — Ajustes de UX/UI da Auditoria da Fase 1 no Frontend
- Responsável: frontend
- Fase: 1
- Status: concluida
- Depende de: T-008
- Revisão de segurança: não

## Descrição
Implementar no `frontend/src/` as correções obrigatórias e melhorias aprovadas na auditoria de UX da Fase 1 (`T-008`), detalhadas em `docs/design/auditoria-ux-fase-1.md`, `docs/coordenacao/mensagens/frontend/20261115-2045-de-ux-parecer-auditoria-t008.md` e nas especificações atualizadas em `docs/design/design-system.md`, `docs/design/navegacao.md` e `docs/design/fluxos/nucleo-clientes-e-veiculos.md`.

### Correções Obrigatórias
1. **Remover pré-seleção cega de cliente em `frontend/src/core/vehicles/VehicleFormPage.tsx`**:
   - Ao abrir `/veiculos/novo` sem `client_id` na URL, manter `clientId` inicialmente vazio (`""`) — nunca atribuir `clientsRes.items[0].id` automaticamente.
   - Garantir exibição clara da validação existente (`"Escolha o cliente dono do veículo antes de salvar."`) ao tentar enviar sem cliente selecionado.
2. **Eliminar empilhamento de barras inferiores (`BottomActionBar` sobre `BottomNav`)**:
   - Em `frontend/src/core/layout/HomePage.tsx`: remover `bottomAction` do `AppShell` (deixar somente `BottomNav`) e posicionar o botão `+ CADASTRAR CLIENTE / VEÍCULO` no fluxo normal do corpo da página (abaixo da grade de atalhos), preservando `data-testid="home-primary-action-button"`.
   - Em `frontend/src/core/clients/ClientsAndVehiclesListPage.tsx`: remover `bottomAction` do `AppShell` (deixar somente `BottomNav`) e posicionar os botões `+ Cadastrar novo cliente` (`data-testid="client-new-button"`) e `+ Cadastrar novo veículo` (`data-testid="vehicle-new-button"`) no corpo/topo da lista dentro do fluxo da página, mantendo visibilidade e altura mínima `56px`.
3. **Aumentar espaçamento entre botões pareados para `gap-3` (`12px`)**:
   - `frontend/src/core/layout/AppShell.tsx` (seletor de unidade no `TopHeader`): `gap-2` → `gap-3`.
   - `frontend/src/core/clients/ClientsAndVehiclesListPage.tsx` (abas `Clientes` vs `Veículos`): `gap-2` → `gap-3`.
   - `frontend/src/core/settings/UsersListPage.tsx` (ações `Editar` vs `Desativar`): `gap-2` → `gap-3`.
4. **Reforçar contraste e estado ativo nos chips de sugestão rápida em `frontend/src/core/vehicles/VehicleFormPage.tsx`**:
   - Chips de marca e cor com borda `border-2 border-border-strong` (visível sob luz solar), texto forte e estado selecionado explícito (`bg-brand-light border-brand-primary text-brand-primary font-bold`).

### Refinamentos Visuais / Conforto Recomendados (`docs/design/design-system.md`)
5. **Auto-rolagem suave ao focar campos em `frontend/src/design-system/Fields.tsx`**:
   - Acionar `scrollIntoView({ behavior: 'smooth', block: 'center' })` no `onFocus` dos inputs (preservando callbacks `onFocus` recebidos via props) para evitar que o teclado virtual cubra o campo em celulares 360px.
6. **Feedback tátil opcional (`navigator.vibrate(40)`)**:
   - Helper seguro para microvibração (`40ms`) ao trocar de unidade, salvar cliente/veículo com sucesso e alternar módulos (verificando suporte do navegador sem lançar exceções).

## Critérios de aceite
- Todas as 4 correções obrigatórias e os 2 refinamentos recomendados implementados conforme `docs/design/` e `20261115-2045-de-ux-parecer-auditoria-t008.md`.
- Todos os `data-testid` existentes usados pela suíte E2E (`tests/e2e/specs/01..05.spec.ts`, especialmente `home-primary-action-button`, `client-new-button`, `vehicle-new-button`) preservados e funcionais.
- Testes unitários/componentes no `frontend` (`npm.cmd test`) atualizados/cobrindo os comportamentos alterados (ex.: `/veiculos/novo` sem cliente pré-selecionado, ausência de barra dupla nas telas-raiz) e passando integralmente.
- Build de produção (`npm.cmd run build`) sem erros de TypeScript ou Vite/PWA.
- `## Notas de entrega` preenchida, tarefa alterada para `Status: em-revisao` e aviso enviado ao `techlead` (com cópia ao `ux`).

## Notas de entrega
Entregue em 15/11/2026 pelo papel `frontend`:

1. **Remoção de pré-seleção cega de cliente (`VehicleFormPage.tsx`)**:
   - `clientId` inicia estritamente vazio (`""`) quando não fornecido via parâmetro `client_id` na URL.
   - O primeiro cliente retornado da API não é mais atribuído automaticamente.
   - Adicionado placeholder explícito `<option value="">Selecione um cliente...</option>`.
   - Tentativa de envio sem selecionar cliente bloqueia a submissão e exibe o alerta: `"Escolha o cliente dono do veículo antes de salvar."`.
   - Adicionado teste unitário dedicado em `src/test/t006-clients-vehicles.test.tsx` validando que `/veiculos/novo` exige seleção ativa.

2. **Eliminação do empilhamento duplo de barras inferiores (`BottomActionBar` + `BottomNav`)**:
   - `HomePage.tsx`: removida prop `bottomAction` do `AppShell` (permanece apenas a `BottomNav` fixa na base). O botão `+ CADASTRAR CLIENTE / VEÍCULO` foi posicionado no fluxo natural rolável da página, logo abaixo da grade de atalhos da unidade, preservando estritamente `data-testid="home-primary-action-button"` (altura mínima 56px, variante primária).
   - `ClientsAndVehiclesListPage.tsx`: removida prop `bottomAction` do `AppShell`. Os botões de cadastro rápido (`+ Cadastrar novo cliente` / `+ Cadastrar novo veículo`) foram movidos para o topo do conteúdo da página, logo abaixo das abas, preservando `data-testid="client-new-button"` e `data-testid="vehicle-new-button"`.
   - Telas de formulário e detalhe (`ClientFormPage.tsx`, `VehicleFormPage.tsx`) continuam usando `bottomAction` onde `showBottomNav={false}`, garantindo botão fixo ergonômico sem sobreposição.

3. **Aumento do espaçamento de botões pareados para `gap-3` (12px)**:
   - `AppShell.tsx`: seletor de unidade no `TopHeader` atualizado de `gap-2` para `gap-3` (12px).
   - `ClientsAndVehiclesListPage.tsx`: abas pareadas `Clientes` vs `Veículos` atualizadas para `gap-3`.
   - `UsersListPage.tsx`: botões pareados `[Editar]` vs `[Desativar]` atualizados para `gap-3`.
   - `ModulesSettingsPage.tsx`: seletor de unidade para configuração de módulos atualizado para `gap-3`.

4. **Chips de sugestão rápida com alto contraste e estado ativo (`VehicleFormPage.tsx`)**:
   - Sugestões rápidas de marcas e cores atualizadas para borda reforçada `border-2 border-border-strong` e texto bold para visualização sob luz solar direta.
   - Estado selecionado ativo implementado com `border-brand-primary bg-brand-light text-brand-primary font-bold` e indicador de seleção `✓`.

5. **Auto-rolagem suave no foco de campos (`Fields.tsx`)**:
   - `TextField` e `SearchInput` agora invocam `scrollIntoView({ behavior: 'smooth', block: 'center' })` no evento `onFocus`, preservando quaisquer callbacks customizados via props, prevenindo oclusão por teclado virtual móvel em telas 360px.
   - `PlateInput` e `MoneyInput` herdam o comportamento automaticamente por comporem `TextField`.

6. **Feedback háptico seguro móvel (`utils/format.ts`)**:
   - Criada a função `triggerHapticFeedback(durationMs = 40)` com checagem segura de suporte a `navigator.vibrate` e tratamento defensivo `try/catch`.
   - Integrada com microvibração de 40ms em:
     - Troca de unidade ativa em `UnitContext.tsx` (`selectUnitById`).
     - Sucesso de cadastro/edição de cliente em `ClientFormPage.tsx`.
     - Sucesso de cadastro/edição de veículo em `VehicleFormPage.tsx`.
     - Ativação/desativação de módulos em `ModulesSettingsPage.tsx`.

7. **Verificações de Qualidade e Testes**:
   - Type check: `npx tsc --noEmit` executado com sucesso (0 erros).
   - Testes unitários/componentes: Vitest suite completa executada com 100% de sucesso (`7 passed in 2 files` cobrindo `t005-core.test.tsx` e `t006-clients-vehicles.test.tsx`).
   - Build Vite: `tsc -b && vite build` verificado gerando bundle de produção PWA com service worker e precache manifest (13 entries).
   - Seletores E2E Playwright: todos os `data-testid` requeridos em `tests/e2e/specs/01..05.spec.ts` preservados.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15):** **APROVADA PARA TESTE (`Status: em-teste`).**
  - Conferidos os arquivos implementados pelo `frontend`: `VehicleFormPage.tsx`, `HomePage.tsx`, `ClientsAndVehiclesListPage.tsx`, `AppShell.tsx`, `UsersListPage.tsx`, `ModulesSettingsPage.tsx`, `Fields.tsx`, `format.ts`, `vite.config.ts`, `t005-core.test.tsx` e `t006-clients-vehicles.test.tsx`.
  - Confirmados: remoção da pré-seleção cega de cliente em `/veiculos/novo` (`clientId = ""` + `<option value="">Selecione um cliente...</option>` + validação e teste dedicado), remoção de `bottomAction` em `HomePage.tsx` e `ClientsAndVehiclesListPage.tsx` preservando `home-primary-action-button`, `client-new-button` e `vehicle-new-button`, espaçamento `gap-3` nos botões pareados, chips com `border-2 border-border-strong` e destaque ativo + `✓`, `scrollIntoView` no foco e `triggerHapticFeedback(40)`.
  - **Observação não bloqueante de higiene (`Fields.tsx`):** em `TextField` (linhas 64/74) e `SearchInput` (linhas 179/182), `onFocus={handleFocus}` aparece antes de `{...rest}`; caso um chamador passe `onFocus` via props no futuro, `{...rest}` sobrescreverá `handleFocus`. Recomendado mover `onFocus={handleFocus}` para depois de `{...rest}` em oportunidade futura.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-15):** **APROVADA (0 bugs abertos).**
  1. **Inspeção Estática e Aderência aos Critérios de UX (`T-008` / `auditoria-ux-fase-1.md`)**:
     - `VehicleFormPage.tsx`: confirmado que `clientId` inicia estritamente como string vazia (`""`) na ausência de `client_id` na URL, sem pré-seleção cega do primeiro cliente da API. O `<option value="">Selecione um cliente...</option>` foi incluído e a submissão é bloqueada com exibição de alerta claro `"Escolha o cliente dono do veículo antes de salvar."`.
     - `HomePage.tsx` e `ClientsAndVehiclesListPage.tsx`: conferida a remoção de `bottomAction` do `AppShell` nas telas que possuem barra de navegação inferior (`BottomNav`), eliminando a barra dupla empilhada. Os botões `home-primary-action-button`, `client-new-button` e `vehicle-new-button` foram perfeitamente acomodados no fluxo de corpo da página mantendo tamanho ergonômico `>= 48px` (56px) e `data-testid` intactos.
     - Espaçamentos ergonômicos: botões pareados em `AppShell.tsx`, `ClientsAndVehiclesListPage.tsx`, `UsersListPage.tsx` e `ModulesSettingsPage.tsx` atualizados para `gap-3` (12px), prevenindo toques acidentais em dispositivos de 360px de largura.
     - Chips de sugestão rápida: marcas e cores com borda `border-2 border-border-strong` e marcação selecionada ativa `border-brand-primary bg-brand-light text-brand-primary font-bold` com `✓`.
     - Ergonomia móvel: `scrollIntoView` suave integrado ao `onFocus` em `Fields.tsx` e microvibração tátil defensiva `triggerHapticFeedback(40)` presente em trocas de unidade, módulos e cadastros.
  2. **Execução da Suíte de Testes Unitários e Componentes (Vitest)**:
     - Executado `vitest` em `frontend/`: **2 arquivos de teste avaliados, 7 testes executados, 7 testes aprovados (100% de sucesso)**:
       - `src/test/t005-core.test.tsx` (4 testes passando): autenticação, refresh token, alternância de unidades, catálogo de módulos e rotas protegidas.
       - `src/test/t006-clients-vehicles.test.tsx` (3 testes passando): cadastro unificado, busca rápida, normalização de placas, proteção contra duplo clique e teste dedicado de seleção ativa obrigatória de cliente em `/veiculos/novo`.
  3. **Checagem de Tipos TypeScript**:
     - `tsc --noEmit` executado em `frontend/` sem qualquer erro de tipagem (0 erros).
  4. **Atualização da Suíte E2E Playwright (`tests/e2e/specs/04-clients-vehicles.spec.ts`)**:
     - Incorporada asserção automatizada validando o fluxo corrigido em `T-009`: acesso a `/veiculos/novo` sem `client_id` na query string verifica `vehicle-form-client-select` com valor `""`, tenta submissão vazia e confirma exibição do alerta `"Escolha o cliente dono do veículo antes de salvar."`.
     - Compatibilidade e preservação integral de todos os `data-testid` utilizados nos testes E2E mobile confirmada.
  5. **Conclusão de QA**: Todos os requisitos e ajustes foram validados com sucesso. Tarefa aprovada para fechamento da Fase 1.
