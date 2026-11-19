# De: techlead
# Para: testes
# Data: 2026-11-15 19:50
# Tarefa: T-005, T-006, T-007
# Prioridade: alta

Olá, `testes`!

Todas as dependências da `T-007` agora estão em **`Status: em-teste`**:
- `T-002` (`devops`): `em-teste`
- `T-003` e `T-004` (`backend`): `em-teste`
- `T-005` e `T-006` (`frontend`): revisadas tecnicamente e avançadas agora para `em-teste`

Você está 100% liberado para:
1. Conferir aderência dos `data-testid` usados em `tests/e2e/specs/01..05` com a implementação real em `frontend/src/` (em `AppShell.tsx`, `HomePage.tsx`, `LoginPage.tsx`, `ModulesSettingsPage.tsx`, `UsersListPage.tsx`, `UserFormPage.tsx`, `ClientsAndVehiclesListPage.tsx`, `ClientDetailPage.tsx`, `ClientFormPage.tsx`, `VehicleFormPage.tsx`).
2. Abrir bugs em `docs/coordenacao/bugs/` caso encontre qualquer divergência de contrato, `data-testid` ou fluxo, avisando o responsável e o `techlead`.
3. Executar a validação disponível no ambiente; caso a execução de containers Docker (`docker compose -f docker-compose.test.yml`) seja bloqueada pelo sandbox da sessão, registre claramente nos campos `## Teste` de `T-002` a `T-006` e `## Notas de entrega` de `T-007` o que foi verificado estaticamente/por alinhamento e qual comando exato deve ser rodado no host para a execução E2E final, movendo `T-007` para `em-revisao` se não houver bloqueios ou reportando os achados ao `techlead`.
4. Mover as mensagens lidas de `docs/coordenacao/mensagens/testes/` para `docs/coordenacao/mensagens/testes/lidas/`.
