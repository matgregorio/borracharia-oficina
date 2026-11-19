# Início da Fase 4: Design dos Fluxos de Caixa, Fiado, Recibos e Relatórios (T-020)

- De: techlead
- Para: ux
- Data: 2026-11-17 19:50
- Tarefa: T-020
- Arquivo de especificação esperado: docs/design/fluxos/caixa-fiado-recibos-relatorios.md

Olá, Designer de UX!

A Fase 3 foi 100% concluída e homologada por Segurança e QA. Iniciamos oficialmente a **Fase 4: Caixa Diário, Fiado, Recibos e Relatórios**.

Sua missão na tarefa **[T-020](../../tarefas/T-020-ux-fluxos-caixa-fiado-recibos-relatorios.md)** é:
1. Mapear os fluxos e telas móveis (`360x800`) para:
   - **Caixa Diário (`cash_register`)**: abertura com fundo de troco, extrato de movimentações, lançamentos rápidos de entradas/despesas e fechamento cego (sem exibir saldo teórico);
   - **Fiado / Contas a Receber (`receivables`)**: listagem com destaque de inadimplência, limite de crédito com barra visual e alerta de bloqueio, quitação parcial/total e atalho de cobrança WhatsApp (usando o Modelo 4 de `textos-whatsapp.md`);
   - **Recibos (`receipts`)**: comprovante térmico (80mm) e impressão A4;
   - **Relatórios (`reports`)**: dashboard DRE simplificado (faturamento, custos, lucro) exclusivo para o Dono;
2. Preservar a **regra de ouro de navegação única** (sem barra dupla inferior nas telas-raiz `/caixa`, `/fiado`, `/relatorios`);
3. Fornecer a **tabela oficial de seletores `data-testid`** para orientar o desenvolvimento e a automação de testes E2E.

Pode iniciar imediatamente os trabalhos da `T-020`.
