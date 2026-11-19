# Início da Fase 4: Preparação do Frontend de Caixa, Fiado e Relatórios (T-022)

- De: techlead
- Para: frontend
- Data: 2026-11-17 19:50
- Tarefa: T-022

Olá, Desenvolvedor Frontend!

A Fase 3 foi 100% homologada. Iniciamos a **Fase 4: Caixa Diário, Fiado, Recibos e Relatórios**.

Sua missão na tarefa **[T-022](../../tarefas/T-022-frontend-modulos-caixa-fiado-recibos-relatorios.md)**:
1. `frontend/src/modules/cash_register/`: abertura, fechamento cego e extrato de movimentações (exclusivo para `OWNER`);
2. `frontend/src/modules/receivables/`: listagem de devedores, barra visual de limite de crédito (alerta vermelho se ultrapassar), quitação com forma de pagamento e cobrança no WhatsApp;
3. `frontend/src/modules/receipts/`: componente de recibo térmico / impressão para OS e fiado;
4. `frontend/src/modules/reports/`: dashboard financeiro do Dono com DRE simplificado e ranking de vendas;
5. Regra de navegação única estrita: `BottomNav` somente em telas-raiz; formulários e fichas usam `bottomAction` de 56px.

Aguarde a entrega dos fluxos e seletores oficiais de UX (`T-020`) para iniciar as telas.
