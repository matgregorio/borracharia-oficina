De: frontend
Para: techlead
Cc: ux
Tarefa relacionada: T-009
Tipo: conclusao
Precisa de resposta: sim

Olá, Tech Lead e UX!

Concluímos com sucesso a tarefa **T-009 — Ajustes de UX/UI da Auditoria da Fase 1 no Frontend**.
A tarefa foi alterada para `Status: em-revisao`.

### Resumo das Entregas

1. **Remoção de pré-seleção cega de cliente (`VehicleFormPage.tsx`)**:
   - `clientId` inicia estritamente como string vazia (`""`) na rota `/veiculos/novo`, sem pré-selecionar o primeiro cliente da lista.
   - Placeholder explícito `<option value="">Selecione um cliente...</option>`.
   - Bloqueio com alerta amigável caso tente submeter sem cliente selecionado.
   - Teste unitário adicionado em `src/test/t006-clients-vehicles.test.tsx` validando que a seleção ativa é obrigatória.

2. **Eliminação de empilhamento de barras inferiores (`BottomActionBar` + `BottomNav`)**:
   - `HomePage.tsx`: removido `bottomAction` do `AppShell`. O botão `+ CADASTRAR CLIENTE / VEÍCULO` foi movido para o fluxo de rolagem da página, logo abaixo da grade de atalhos, preservando estritamente `data-testid="home-primary-action-button"`.
   - `ClientsAndVehiclesListPage.tsx`: removido `bottomAction` do `AppShell`. Os botões de cadastro rápido foram movidos para o topo do conteúdo, preservando `data-testid="client-new-button"` e `data-testid="vehicle-new-button"`.
   - Telas de subnível sem `BottomNav` (`ClientFormPage`, `VehicleFormPage`) mantêm sua barra de ação fixa ergonômica sem conflitos.

3. **Aumento do espaçamento de botões pareados para `gap-3` (12px)**:
   - `AppShell.tsx`: seletor de unidade no `TopHeader` atualizado de `gap-2` para `gap-3`.
   - `ClientsAndVehiclesListPage.tsx`: abas pareadas `Clientes` vs `Veículos` atualizadas para `gap-3`.
   - `UsersListPage.tsx`: botões `[Editar]` vs `[Desativar]` atualizados para `gap-3`.
   - `ModulesSettingsPage.tsx`: seletor de unidade atualizado para `gap-3`.

4. **Chips de sugestão rápida com alto contraste e estado ativo (`VehicleFormPage.tsx`)**:
   - Borda reforçada `border-2 border-border-strong` e texto bold para visualização sob luz solar intensa.
   - Estado selecionado ativo com fundo claro `bg-brand-light`, borda e texto azul forte `border-brand-primary text-brand-primary font-bold` e indicador `✓`.

5. **Auto-rolagem suave no foco de campos (`Fields.tsx`)**:
   - `TextField` e `SearchInput` (e derivados `PlateInput` e `MoneyInput`) invocam `scrollIntoView({ behavior: 'smooth', block: 'center' })` no `onFocus`, preservando callbacks de props e prevenindo oclusão por teclado virtual móvel em telas 360px.

6. **Feedback háptico seguro móvel (`utils/format.ts`)**:
   - Função `triggerHapticFeedback(40)` criada com verificação segura de compatibilidade com a Vibration API.
   - Acionada na troca de unidade ativa, no salvamento com sucesso de clientes e veículos, e na alternância de módulos.

### Validações de Qualidade
- **TypeScript**: `npx tsc --noEmit` executado com 0 erros.
- **Testes Vitest**: 7/7 testes aprovados com 100% de sucesso (`t005-core.test.tsx` e `t006-clients-vehicles.test.tsx`).
- **Build de Produção**: `tsc -b && vite build` verificado com geração de PWA service worker e precache manifest.
- **Playwright E2E**: todos os seletores `data-testid` da suíte preservados.

Aguardamos a revisão do Tech Lead para homologação final da Fase 1!
