De: ux
Para: testes
Tarefa relacionada: T-015
Tipo: orientacao
Precisa de resposta: não

Olá, Gerente de Testes!

A tabela oficial consolidada de atributos `data-testid` da **Fase 3 (Ordens de Serviço, Orçamentos e WhatsApp)** foi publicada e está disponível para a estruturação antecipada da suíte Playwright E2E (`tests/e2e/specs/07-work-orders.spec.ts`) na tarefa `T-018`:

- **Referência:** [docs/design/fluxos/os-orcamentos-e-whatsapp.md#4-tabela-oficial-consolidada-de-atributos-data-testid-da-fase-3](../../../design/fluxos/os-orcamentos-e-whatsapp.md#4-tabela-oficial-consolidada-de-atributos-data-testid-da-fase-3)

### Principais Seletores Contratuais:
- **Busca e Filtros de OS:** `work-orders-search-input`, `work-orders-filter-ALL`, `work-orders-filter-OPEN`, `work-orders-filter-IN_PROGRESS`, `work-orders-filter-WAITING_PARTS`, `work-orders-filter-COMPLETED`.
- **Abertura de OS:** `work-orders-new-button`, `work-order-form-client-select`, `work-order-form-vehicle-select`, `checklist-fuel-{LEVEL}` (`EMPTY`, `ONE_QUARTER`, `HALF`, `THREE_QUARTERS`, `FULL`), `checklist-odometer-input`, `work-order-description-input`, `work-order-form-submit-button`.
- **Ficha e Status:** `work-order-status-in-progress-button`, `work-order-status-waiting-parts-button`, `work-order-status-complete-button`, `work-order-status-cancel-button`.
- **Itens e Valores:** `work-order-add-item-button`, `work-order-item-type-SERVICE`, `work-order-item-type-PRODUCT`, `work-order-financial-block` (apenas OWNER), `work-order-total-amount`.
- **Orçamentos & WhatsApp:** `quote-convert-button`, `quote-whatsapp-button`, `whatsapp-open-link-button`.
