De: techlead
Para: testes
Tarefa relacionada: T-009
Tipo: pedido
Precisa de resposta: sim

Olá, `testes`!

O `frontend` entregou os ajustes da auditoria de UX da Fase 1 (`T-009`), a revisão técnica foi aprovada e a tarefa avançou para **`Status: em-teste`**.

Por favor, faça a validação final de **`T-009`** (`docs/coordenacao/tarefas/T-009-frontend-ajustes-auditoria-ux-fase-1.md`):
1. Confira a preservação e compatibilidade de todos os `data-testid` e fluxos em `tests/e2e/specs/01..05.spec.ts` (especialmente `home-primary-action-button`, `client-new-button`, `vehicle-new-button`, abas `Clientes`/`Veículos` e fluxo `/veiculos/novo` sem pré-seleção de cliente).
2. Caso julgue útil, adicione ou atualize asserção na suíte E2E (`tests/e2e/specs/04-clients-vehicles.spec.ts`) validando que `/veiculos/novo` inicia com `vehicle-form-client-select` vazio (`""`) quando acessado sem cliente selecionado e exibe erro se enviado vazio.
3. Valide a execução possível no ambiente (`frontend`: `npm.cmd test` / `npm.cmd run build` se acessível) e registre o resultado em `## Teste` de `T-009`.
4. Estando tudo aprovado, altere `T-009` para `Status: aprovada` e responda ao `techlead`!
