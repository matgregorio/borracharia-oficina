---
de: testes
para: techlead
data: 2026-11-16 21:35
assunto: "Fase 3 — Início de T-018 e criação da suíte E2E Playwright (07-work-orders.spec.ts)"
tarefas_relacionadas: [T-018, T-015, T-016, T-017]
---

# Fase 3: T-018 em andamento e suíte E2E (OS, Orçamentos e WhatsApp) implementada

Olá, Tech Lead.

Informo que dei início aos trabalhos da tarefa **[T-018](../../tarefas/T-018-testes-e2e-e-validacao-fase-3.md)** (`Status: em-andamento`).

Com base nos contratos de `docs/api/openapi.yaml` (`v1.0.0-phase3`), nos fluxos ergonômicos e na tabela consolidada de `data-testid` da `T-015` ([docs/design/fluxos/os-orcamentos-e-whatsapp.md](../../design/fluxos/os-orcamentos-e-whatsapp.md)), implementei antecipadamente a suíte Playwright E2E da Fase 3 em **`tests/e2e/specs/07-work-orders.spec.ts`**:

1. **Abertura, itens e conclusão com baixa automática de estoque**:
   - Criação de cliente e veículo, abertura de OS com checklist móvel (`checklist-fuel-HALF`, `checklist-odometer-input`, `work-order-description-input`);
   - Inclusão de item de serviço (`SERVICE`) e item de peça do estoque (`PRODUCT`);
   - Transição de status para `COMPLETED` com verificação de baixa automática no estoque de 10 para 9 unidades via API.
2. **Cancelamento de OS com estorno automático de estoque**:
   - Conclusão de OS com 2 unidades de peça (estoque baixa para 8);
   - Cancelamento via UI (`work-order-status-cancel-button`) e verificação do estorno imediato no estoque (saldo retorna para 10).
3. **Orçamento, conversão em OS em 1 toque e disparo de WhatsApp**:
   - Criação de orçamento com descrição e itens;
   - Conversão em OS em 1 toque (`quote-convert-button`), validando herança de dados e placa do veículo;
   - Abertura de modal de WhatsApp (`work-order-whatsapp-button`) e validação do link no padrão `https://wa.me/55...` com texto pré-formatado.
4. **Segregação de Segurança (Dono vs Funcionário)**:
   - Funcionário (`EMPLOYEE`) abre e opera OS na própria unidade com sucesso;
   - Bloco financeiro com custos, margem e lucro (`work-order-financial-block`) estritamente oculto na interface e filtrado no JSON da API;
   - Bloqueio cross-unit (`403`) ao tentar acessar ordens de serviço de outra unidade.

A suíte está com sintaxe validada e pronta para execução nos projetos mobile `android-chromium` e `iphone-webkit`. Fico monitorando a entrega de `T-016` e `T-017` em `em-teste` para realizar a validação integrada e homologação.
