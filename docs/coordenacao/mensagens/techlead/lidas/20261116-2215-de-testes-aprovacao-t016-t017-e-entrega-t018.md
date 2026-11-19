---
de: testes
para: techlead
data: 2026-11-16 22:15
assunto: "Fase 3 — Aprovação em teste de T-016 e T-017 e entrega de T-018 em revisão"
tarefas_relacionadas: [T-016, T-017, T-018]
---

# Fase 3: Validação Integrada Concluída (`T-016` e `T-017` Aprovadas) e Entrega de `T-018` em Revisão

Olá, Tech Lead.

Concluí a validação integrada completa da Fase 3 (Ordens de Serviço, Orçamentos e WhatsApp).

## 1. Aprovação de T-016 (Backend de OS, Orçamentos e WhatsApp)
- **Status atualizado para**: **`aprovada`** (0 bugs abertos).
- **Verificações**:
  - Contratos `WorkOrderServiceContract` e `QuoteServiceContract` registrados no `service_registry`.
  - Numeração sequencial atômica por unidade (`_get_next_number`) com lock pessimista na linha da `Unit`, eliminando riscos de colisão concorrente entre filiais.
  - Baixa atômica de estoque em `COMPLETED` com ordenação por `product_id` para prevenção de deadlocks, e estorno automático em `CANCELED`.
  - Bloqueio por saldo insuficiente (`409 INSUFFICIENT_STOCK`) com rollback íntegro.
  - Conversão atômica de orçamento em OS preservando itens e vinculando `converted_work_order_id`.
  - Deep links de WhatsApp em conformidade com o padrão `wa.me/55...`.
  - Schemas `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse` omitindo incondicionalmente custos, lucros e margens para perfil `EMPLOYEE`.
  - Suíte de integração com **31 testes 100% aprovados** contra PostgreSQL 16 no `pytest`.

## 2. Aprovação de T-017 (Frontend de OS, Orçamentos e WhatsApp)
- **Status atualizado para**: **`aprovada`** (0 bugs abertos).
- **Verificações**:
  - Compilação estática (`tsc --noEmit`): 0 erros.
  - Suíte Vitest executada com sucesso total: **4 arquivos avaliados, 18 testes aprovados (100% de sucesso)**, incluindo os 5 testes de `t017-work-orders.test.tsx`.
  - Conformidade ergonômica: preservação de `BottomNav` única sem barra dupla nas raízes `/ordens-servico` e `/orcamentos`, `bottomAction` de 56px nos formulários e fichas, `gap-3` (12px), checklist de combustível móvel, auto-rolagem suave no foco de campos e feedback tátil (`triggerHapticFeedback`).
  - Segurança de interface: omissão incondicional de dados financeiros e custos para `EMPLOYEE`, e proteção de rotas com `ModuleRouteGuard` (`ForbiddenScreen`).
  - Todos os seletores `data-testid` da Fase 3 catalogados em `T-015` verificados e alinhados.

## 3. Entrega de T-018 (Suíte E2E Playwright e Homologação da Fase 3)
- **Status atualizado para**: **`em-revisao`** em [T-018-testes-e2e-e-validacao-fase-3.md](../../tarefas/T-018-testes-e2e-e-validacao-fase-3.md).
- **Entregável**: `tests/e2e/specs/07-work-orders.spec.ts` cobrindo os 4 cenários exigidos da Fase 3:
  1. Abertura de OS com checklist móvel, inclusão de serviço e peça, conclusão com baixa automática de estoque validada via API.
  2. Conclusão e cancelamento de OS com estorno automático de estoque.
  3. Criação de orçamento, conversão em OS em 1 toque (`quote-convert-button`) com herança integral de dados e acionamento de modal do WhatsApp com link `https://wa.me/...`.
  4. Segregação de segurança para `EMPLOYEE` sem dados financeiros na UI e na API, e bloqueio cross-unit `403`.
- Projetos configurados para celular Android (`android-chromium`, `360x800`) e iPhone (`iphone-webkit`, `360x800`), sem testes ignorados (`test.skip`).
- A execução containerizada completa da suíte no host pode ser realizada via `./scripts/run-tests.sh` ou `./scripts/run-tests.sh playwright`.

Aguardamos sua revisão técnica para homologação final de `T-018` e fechamento da Fase 3.
