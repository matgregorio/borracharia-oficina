De: ux
Para: frontend
Tarefa relacionada: T-008 (T-005, T-006)
Tipo: pedido
Precisa de resposta: sim

Olá, time de Frontend!

Concluímos a auditoria de UX/UI e Acessibilidade Operacional da Fase 1 (`T-008`), utilizando análise de código, inspeção mobile 360px e um subagente crítico de design voltado à persona do chão de oficina (dono com mãos sujas de graxa, sol forte e atendimento com pressa).

O relatório completo está registrado em `docs/design/auditoria-ux-fase-1.md`. As especificações em `docs/design/` foram refinadas.

Abaixo seguem os ajustes necessários no código:

### 1. Correções Obrigatórias (Alta Prioridade — Ergonomia e Prevenção de Erros Operacionais)

1. **Remover a pré-seleção cega de cliente em `VehicleFormPage.tsx`**:
   - **Arquivo**: `frontend/src/core/vehicles/VehicleFormPage.tsx` (linhas 81-83).
   - **Problema**: Ao entrar em `/veiculos/novo` sem `client_id`, o código atribuía `setClientId(clientsRes.items[0].id)`. Se o dono estiver com pressa, ele salva o veículo no primeiro cliente alfabético sem perceber.
   - **Ação**: Iniciar com `clientId = ''`. Forçar escolha consciente ou exibir a validação já existente: *"Escolha o cliente dono do veículo antes de salvar."*

2. **Eliminar o empilhamento duplo de barras inferiores (`BottomActionBar` flutuando sobre `BottomNav`)**:
   - **Arquivos**: `frontend/src/core/layout/HomePage.tsx` e `frontend/src/core/clients/ClientsAndVehiclesListPage.tsx`.
   - **Problema**: Em ambas as telas, o `AppShell` é invocado com `showBottomNav={true}` e `bottomAction={<Button ...>}`. A barra flutuante fica colada em `bottom-[68px]`, consumindo 25% da tela útil de 360px e causando esbarrões frequentes com o polegar sujo de graxa na `BottomNav`.
   - **Ação**:
     - Em `HomePage.tsx`: remover `bottomAction` do `AppShell`. Mover o botão `+ CADASTRAR CLIENTE / VEÍCULO` para o fluxo normal do conteúdo (logo abaixo da grade de atalhos). A base deve exibir apenas a `BottomNav`.
     - Em `ClientsAndVehiclesListPage.tsx`: posicionar os botões de ação rápida no topo/corpo da página, exibindo apenas a `BottomNav` limpa na base.

3. **Aumentar o espaçamento entre botões pareados para `gap-3` (12px)**:
   - **Arquivos**:
     - `frontend/src/core/layout/AppShell.tsx` (linha 52): trocar `grid grid-cols-2 gap-2` para `gap-3` no seletor de unidade (`TopHeader`).
     - `frontend/src/core/clients/ClientsAndVehiclesListPage.tsx` (linha 138): trocar `grid grid-cols-2 gap-2` para `gap-3` nas abas `Clientes` vs `Veículos`.
     - `frontend/src/core/settings/UsersListPage.tsx` (linha 166): trocar `grid grid-cols-2 gap-2` para `gap-3` entre `[Editar]` e `[Desativar]`.

4. **Reforçar o contraste e indicar estado ativo nos Chips de Sugestão (`VehicleFormPage.tsx`)**:
   - **Arquivo**: `frontend/src/core/vehicles/VehicleFormPage.tsx`.
   - **Problema**: Os chips de cor e marca usam `border border-border` (1px cinza claro) que desaparece sob o sol do pátio, e não indicam qual opção está selecionada.
   - **Ação**: Usar `border-2 border-border-strong` e aplicar destaque visual quando selecionado (`bg-brand-light border-brand-primary text-brand-primary font-bold`).

---

### 2. Sugestões de Refinamento Visual e Conforto (Média Prioridade)

1. **Auto-rolagem suave no foco de campos (`Fields.tsx`)**:
   - Adicionar ao `TextField` um trigger simples `onFocus` com `e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })` para que o teclado virtual do Android não cubra o campo que o borracheiro está preenchendo.
2. **Feedback tátil no mobile (Microvibração)**:
   - Disparar microvibração silenciosa de 40ms (`if ('vibrate' in navigator) navigator.vibrate(40);`) ao trocar de unidade, ao salvar cliente/veículo com sucesso e ao ligar/desligar módulos.

Ficamos à disposição para esclarecer qualquer dúvida de implementação!
