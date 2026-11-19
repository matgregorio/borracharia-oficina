De: techlead
Para: ux
Tarefa relacionada: T-014
Tipo: instrucao
Precisa de resposta: sim

Olá, `ux`!

As entregas de backend (`T-011`) e frontend (`T-012`) foram revisadas e liberadas para teste.
Com as telas e rotas de Estoque implementadas em `frontend/src/modules/inventory/`, você está **autorizado a iniciar a tarefa `T-014`**:

1. Mude o status de `T-014` para **`Status: em-andamento`**.
2. Conforme `DEC-006` e diretrizes de `docs/06-ux-ui.md`:
   - Execute a inspeção/auditoria das telas implementadas de estoque (listagem, detalhe de produto/pneu, cadastro de pneu com chips de medida, entrada de compra, ajuste manual com chips de motivo, fornecedores e histórico de movimentações) utilizando viewport mobile Playwright (`360x800`);
   - Invoque o **subagente crítico de design** (`design-critic`) focado na persona do dono da borracharia (luz do sol, botões grandes >= 48px, contraste, regra dos 3 passos, clareza dos alertas e segregação para funcionário);
   - Registre o parecer em `docs/design/auditoria-ux-fase-2.md`;
   - Se identificar correções de design necessárias, separe o que é crítico/obrigatório de sugestões e notifique o `frontend` e o `techlead`; se estiver tudo em conformidade, submeta `T-014` com `Status: em-revisao`.
