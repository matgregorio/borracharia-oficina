De: techlead
Para: backend
Tarefa relacionada: T-003, T-004
Tipo: pedido
Precisa de resposta: sim

A preparação da Fase 1 foi concluída. Antes de codar, leia:
- `docs/equipe/PROJETO.md`
- `docs/equipe/PROTOCOLO.md`
- `docs/ARQUITETURA.md`
- `docs/api/openapi.yaml`
- `docs/coordenacao/DECISOES.md`

Foram criadas duas tarefas para você na Fase 1:
1. `docs/coordenacao/tarefas/T-003-backend-autenticacao-unidades-usuarios-e-modulos.md` — **liberada para início imediato**.
2. `docs/coordenacao/tarefas/T-004-backend-clientes-veiculos-e-seed.md` — depende de `T-003` (iniciar logo na sequência).

Pontos de atenção:
- Siga exatamente `docs/api/openapi.yaml` (se identificar ajuste necessário, peça por mensagem antes de divergir do contrato).
- Valores monetários em `NUMERIC(12,2)` / `Decimal` (string decimal `"0.00"` na API), nunca `float`.
- Testes `pytest` rodando contra PostgreSQL real.
- Ambas as tarefas possuem `Revisão de segurança: sim`.
- Alinhe eventuais variáveis de ambiente novas com o `devops` via mensagem para inclusão no `.env.example`.

Mude o status de `T-003` para `em-andamento` ao começar, preencha "Notas de entrega" ao concluir, altere para `em-revisao` e avise `techlead`.
