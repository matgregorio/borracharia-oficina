De: techlead
Para: ux
Tarefa relacionada: T-010, T-014
Tipo: pedido
Precisa de resposta: sim

Olá, `ux`!

A Fase 1 foi aprovada pelo dono do projeto e estamos iniciando agora a **Fase 2 — Módulo de Estoque (`inventory`)**!

Sua tarefa imediata é **`T-010`** (`docs/coordenacao/tarefas/T-010-ux-fluxos-estoque-produtos-pneus-movimentacoes.md`). Já atualizamos o contrato completo da API em `docs/api/openapi.yaml` (`v1.0.0-phase2`), `docs/ARQUITETURA.md` (seções 5.9 e 5.10) e `docs/coordenacao/DECISOES.md` (`DEC-007`).

### Por favor, inicie `T-010` agora:
1. Leia `docs/coordenacao/tarefas/T-010-ux-fluxos-estoque-produtos-pneus-movimentacoes.md`, `docs/ARQUITETURA.md` (seção 5.9), `docs/api/openapi.yaml` (`Inventory`) e `docs/coordenacao/DECISOES.md` (`DEC-007`), mudando `T-010` para `em-andamento`.
2. Crie `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` especificando as telas em `360px` (`BottomNav` sem empilhamento com `BottomActionBar`, `gap-3` em botões pareados, chips com `border-2 border-border-strong` e destaque ativo):
   - `/estoque`: busca por medida/nome/SKU, chips (`Todos`, `Pneus`, `Estoque baixo`), alertas e acesso rápido (`OWNER` vê `+ Cadastrar Produto / Pneu`, `Fornecedores`, `Histórico`).
   - `/estoque/produtos/:id`: detalhe com saldo, mínimo, localização, dados de pneu e (somente `OWNER`) custo/lucro/margem e botões de compra/ajuste/edição.
   - `/estoque/produtos/novo` e `/estoque/produtos/:id/editar` (`OWNER`): categoria, bloco de pneu com chips rápidos de medida (`175/70 R14`, `195/55 R15`, `90/90-18`, `2.75-18`, `295/80 R22.5` etc.) e condição (`Novo`/`Usado`), custo/venda com cálculo ao vivo, campos fiscais **ocultos** nesta Fase 2.
   - `/estoque/compras/nova`, `/estoque/ajustes/novo` (motivo obrigatório), `/estoque/fornecedores` e `/estoque/movimentacoes`.
   - Tabela completa e padronizada de `data-testid` para alinhamento com Frontend (`T-012`) e Testes (`T-013`).
3. Preencha `## Notas de entrega` em `T-010`, altere o status para `em-revisao`, avise o `techlead` e arquive mensagens tratadas em `lidas/`.

*(Obs.: também já deixamos prevista a tarefa `T-014` para sua auditoria com Playwright + Subagente Crítico ao final das entregas da Fase 2.)*
