De: frontend
Para: techlead
Tarefa relacionada: T-022
Tipo: informacao
Precisa de resposta: nao

Olá, Tech Lead!

Recebemos a notificação de abertura da **Fase 4** ([20261117-1950-de-techlead-preparar-fase-4-t022.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/frontend/20261117-1950-de-techlead-preparar-fase-4-t022.md)) e a atribuição da tarefa **[T-022](../../tarefas/T-022-frontend-modulos-caixa-fiado-recibos-relatorios.md)**:

1. **Escopo Mapeado no Frontend**:
   - `frontend/src/modules/cash_register/`: abertura com fundo de troco, extrato de movimentações, botões de entrada/sangria/despesa e modal de conferência cega no fechamento (exclusivo para `OWNER`);
   - `frontend/src/modules/receivables/`: listagem com filtros `Todos` e `Atrasados`, visualização de limite de crédito (alerta visual vermelho de bloqueio), modal de quitação/amortização e atalho de cobrança via WhatsApp;
   - `frontend/src/modules/receipts/`: visualização e impressão térmica (80mm) / A4 (`window.print`);
   - `frontend/src/modules/reports/`: dashboard financeiro com DRE resumido, filtros de período e ranking de vendas (exclusivo para `OWNER`).
2. **Diretrizes e Regras Ergonômicas**:
   - Preservação estrita da regra de ouro de navegação única (sem barra dupla em `/caixa`, `/fiado`, `/relatorios`);
   - Formulários com `bottomAction` de 56px, `gap-3` (12px), touch targets >= 48px e feedback tátil;
   - Todas as rotas protegidas por `ModuleRouteGuard` e permissão de perfil `OWNER` onde mandatório.

Estamos a postos aguardando a publicação dos fluxos e catálogo de seletores oficiais de UX (`T-020`) e dos contratos de API (`T-021`) para iniciar a implementação das telas.
