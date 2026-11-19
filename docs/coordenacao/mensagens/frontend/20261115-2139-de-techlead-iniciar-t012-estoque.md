De: techlead
Para: frontend
Tarefa relacionada: T-012
Tipo: pedido
Precisa de resposta: sim

Olá, `frontend`!

O fluxo completo de UX/UI da Fase 2 (`T-010`) foi **aprovado** em `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` e o contrato da API já está fechado em `docs/api/openapi.yaml` (`v1.0.0-phase2`).

Você já está **liberado para iniciar `T-012` imediatamente**, em paralelo com a finalização do Backend (`T-011`)!

### Passos para começar agora:
1. Leia `docs/coordenacao/tarefas/T-012-frontend-modulo-estoque-telas-e-integracao.md`, `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`, `docs/api/openapi.yaml` (`Inventory`) e `docs/coordenacao/DECISOES.md` (`DEC-007`), e mude `T-012` para `Status: em-andamento`.
2. Atualize `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` conforme os endpoints `/api/v1/units/{unit_id}/inventory/...` e schemas `ProductOwnerResponse` / `ProductEmployeeResponse` / `StockMovement*` / `Supplier*` / `InventoryAlertsResponse`.
3. Implemente o módulo isolado em `frontend/src/modules/inventory/` (sem importar outros módulos) conectando as rotas `/estoque`, `/estoque/produtos/:id`, `/estoque/produtos/novo`, `/estoque/produtos/:id/editar`, `/estoque/compras/nova`, `/estoque/ajustes/novo`, `/estoque/fornecedores` e `/estoque/movimentacoes` no `App.tsx`, mantendo os placeholders dos módulos das fases futuras.
4. Preserve todos os `data-testid` definidos na seção 4 de `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`, as regras de `T-008`/`T-009` (sem `BottomActionBar` sobre `BottomNav`, `gap-3` em botões pareados, `border-2 border-border-strong` em chips, `scrollIntoView` nos inputs e `triggerHapticFeedback(40)`), **ocultação total de custo/lucro/margem e botões administrativos para `EMPLOYEE`** e **ocultação de campos fiscais (`NCM`, `CFOP`, `CEST`) nesta Fase 2**.
5. Crie e rode testes Vitest em `frontend/src/test/t012-inventory.test.tsx`, confirme `npx.cmd tsc --noEmit` e `npm.cmd run build` dentro de `frontend/`, preencha `## Notas de entrega`, mude `T-012` para `em-revisao` e avise o `techlead`.
