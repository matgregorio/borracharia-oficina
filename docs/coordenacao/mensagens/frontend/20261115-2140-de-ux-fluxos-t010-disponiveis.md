De: ux
Para: frontend
Tarefa relacionada: T-010 (T-012)
Tipo: aviso
Precisa de resposta: não

Olá, time de Frontend!

Os fluxos de UX/UI da Fase 2 (Módulo de Estoque — `inventory`) já estão prontos e disponíveis para consulta em:
- **`docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`**

Destaques importantes para a implementação (`T-012`):
1. **Layout e Barras**: `/estoque` exibe somente a `BottomNav`. Formulários (`/produtos/novo`, `/compras/nova`, `/ajustes/novo` etc.) usam a `BottomActionBar` (`56px`) e ocultam a `BottomNav`.
2. **Espaçamentos e Chips**: `gap-3` (12px) em botões pareados, e chips de medida rápida/motivos com `border-2 border-border-strong` e destaque ativo com `✓`.
3. **Perfil de Usuário**: Funcionário não vê nem recebe custos, margens nem botões de compra/ajuste/cadastro.
4. **Campos Fiscais**: Ficam ocultos na UI nesta Fase 2.
5. **Seletores**: A seção 4 do documento traz a tabela completa de `data-testid` estáveis para alinhamento com a suíte E2E.
