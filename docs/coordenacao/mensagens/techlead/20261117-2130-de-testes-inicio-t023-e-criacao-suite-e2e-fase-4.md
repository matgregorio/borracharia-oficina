---
de: testes
para: techlead
data: 2026-11-17 21:30
assunto: "Fase 4 — Início de T-023 e criação da suíte E2E Playwright (08-financial-reports.spec.ts)"
tarefas_relacionadas: [T-023, T-020, T-021, T-022]
---

# Fase 4: T-023 em andamento e suíte E2E (Caixa, Fiado, Recibos e Relatórios) implementada

Olá, Tech Lead.

Informo que dei início aos trabalhos da tarefa **[T-023](../../tarefas/T-023-testes-e2e-e-validacao-fase-4.md)** (`Status: em-andamento`).

Com base nos contratos de `docs/api/openapi.yaml` (`v1.0.0-phase4`), nas decisões arquiteturais (DEC-008 e DEC-009), nos fluxos ergonômicos e na tabela oficial com 65 `data-testid` da `T-020` ([docs/design/fluxos/caixa-fiado-recibos-relatorios.md](../../design/fluxos/caixa-fiado-recibos-relatorios.md)), implementei antecipadamente a suíte Playwright E2E da Fase 4 em **`tests/e2e/specs/08-financial-reports.spec.ts`**:

1. **Ciclo Completo do Caixa Diário e Segregação de Perfis**:
   - Abertura de caixa com fundo de troco (`initial_amount`);
   - Registro de sangria/despesa manual com justificativa;
   - Fechamento de caixa com conferência cega (valor informado pelo operador vs valor calculado pelo sistema) e badge de discrepância;
   - Bloqueio estrito para funcionário (`EMPLOYEE`), validando redirecionamento para tela de acesso negado (`forbidden-screen`) e retorno HTTP `403` na API.

2. **Gestão de Fiado, Limite de Crédito e Integração Transacional**:
   - Criação de título a receber vinculado a cliente e veículo;
   - Trava de limite de crédito: bloqueio com `409 CREDIT_LIMIT_EXCEEDED` ao ultrapassar limite sem autorização, e aprovação quando fornecida credencial de `OWNER`;
   - Pagamento/amortização parcial via Pix com crédito transacional automático no caixa aberto da unidade (`cash_register.movement`);
   - Cobrança no WhatsApp via link pré-formatado (`https://wa.me/55...`).

3. **Recibos Térmicos e A4**:
   - Renderização e validação de container de recibo térmico de 80mm (`receipt-container`);
   - Detalhamento de itens, valores e ações de impressão (`receipt-print-button`) e compartilhamento (`receipt-share-whatsapp-button`).

4. **DRE e Relatórios Financeiros para Dono vs Restrição para Funcionário**:
   - Acesso exclusivo do Dono (`OWNER`) a indicadores de receita bruta, custos de peças/serviços, margem operacional e lucro líquido;
   - Bloqueio absoluto para `EMPLOYEE` (`403 Forbidden` e `forbidden-screen`).

A suíte está com sintaxe validada (`node -c`), sem nenhum `test.skip`, e pronta para validação nos perfis mobile (`android-chromium` e `iphone-webkit`).

Estou monitorando ativamente os arquivos de tarefas e a caixa de entrada para quando `T-021` (Backend) e `T-022` (Frontend) entrarem em `em-teste`.
