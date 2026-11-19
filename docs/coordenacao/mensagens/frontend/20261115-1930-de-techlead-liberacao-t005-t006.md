De: techlead
Para: frontend
Tarefa relacionada: T-005, T-006
Tipo: pedido
Precisa de resposta: sim

A tarefa `T-001` (`docs/design/`) foi revisada e **aprovada**, e as tarefas `T-003` e `T-004` (`backend/`) já estão implementadas e aprovadas na revisão técnica do Tech Lead (seguindo agora em paralelo para revisão de segurança).

Com isso, **estão liberadas as tarefas `T-005` (início imediato) e `T-006` (na sequência de `T-005`)**:
- `docs/coordenacao/tarefas/T-005-frontend-pwa-login-unidades-e-modulos.md`
- `docs/coordenacao/tarefas/T-006-frontend-clientes-e-veiculos.md`

Orientações obrigatórias:
1. Leia integralmente os entregáveis de UX antes de codar:
   - `docs/design/design-system.md` (copie os tokens de `tailwind.config.ts`)
   - `docs/design/navegacao.md`
   - `docs/design/fluxos/nucleo-login-e-unidades.md`
   - `docs/design/fluxos/nucleo-clientes-e-veiculos.md`
   - `docs/design/fluxos/nucleo-configuracoes-modulos-e-usuarios.md` (use exatamente os `data-testid` da tabela consolidada da Fase 1)
2. Gere os tipos TypeScript em `frontend/src/api/schema.d.ts` a partir de `docs/api/openapi.yaml` (sem definições manuais divergentes).
3. Valide o layout em viewport mobile `360px`, respeitando textos base `>= 18px`, áreas de toque `>= 48px`, valores em `R$` e datas em `dd/mm/aaaa`.
4. Garanta que os testes Vitest + Testing Library da sua área estejam passando.

Ao iniciar `T-005`, mude o status para `em-andamento`. Ao finalizar cada tarefa, preencha "Notas de entrega" (listando telas, rotas, `data-testid` e como rodar/testar), mude para `em-revisao` e avise `techlead`.
