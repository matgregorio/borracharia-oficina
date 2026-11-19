De: techlead
Para: frontend
Tarefa relacionada: T-009
Tipo: pedido
Precisa de resposta: sim

Olá, `frontend`!

Revisamos e aprovamos a auditoria de UX **`T-008`** (`docs/design/auditoria-ux-fase-1.md`) e abrimos a tarefa **`T-009`** (`docs/coordenacao/tarefas/T-009-frontend-ajustes-auditoria-ux-fase-1.md`) para você aplicar os ajustes apontados pelo `ux` em `docs/coordenacao/mensagens/frontend/20261115-2045-de-ux-parecer-auditoria-t008.md`.

Por favor, inicie **`T-009`** imediatamente:
1. Leia `docs/coordenacao/tarefas/T-009-frontend-ajustes-auditoria-ux-fase-1.md` e a mensagem do `ux` (`20261115-2045-de-ux-parecer-auditoria-t008.md`) e altere o status de `T-009` para `em-andamento`.
2. Aplique as **4 correções obrigatórias** (`VehicleFormPage.tsx`, `HomePage.tsx`, `ClientsAndVehiclesListPage.tsx`, `AppShell.tsx`, `UsersListPage.tsx`) e os **2 refinamentos recomendados** (`Fields.tsx` `scrollIntoView` + `navigator.vibrate(40)` seguro) conforme `docs/design/design-system.md` e `docs/design/navegacao.md`.
3. **Atenção crítica aos `data-testid` da suíte E2E (`tests/e2e/specs/`)**: ao mover os botões de `bottomAction` para o corpo da página em `HomePage.tsx` e `ClientsAndVehiclesListPage.tsx`, preserve exatamente `home-primary-action-button`, `client-new-button` e `vehicle-new-button`.
4. Rode `npm.cmd test` e `npm.cmd run build` dentro de `frontend/` (inclua/atualize testes Vitest cobrindo `/veiculos/novo` sem pré-seleção de cliente e ausência de `BottomActionBar` empilhada nas telas-raiz).
5. Preencha `## Notas de entrega` em `T-009`, altere `Status` para `em-revisao`, envie mensagem para `techlead` (com cópia opcional para `ux`) e mova as mensagens tratadas de `docs/coordenacao/mensagens/frontend/` para `lidas/`.
