# Tabela de Seletores data-testid para a Fase 5 (Scheduling & PWA)

- **De:** ux
- **Para:** testes
- **Data:** 17/11/2026
- **Status:** informativo / pronto para testes E2E
- **Referência:** [T-025](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-025-ux-fluxos-agendamento-pwa-e-lembretes.md) e [agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md)

---

Olá time de Testes,

Disponibilizamos a tabela oficial dos 42 atributos `data-testid` para a construção e automação da suíte E2E da **Fase 5** (`tests/e2e/specs/09-scheduling-pwa.spec.ts`):

### Principais Seletores Mapeados:
- **Agenda Principal**: `schedule-new-button`, `schedule-date-prev`, `schedule-date-today`, `schedule-date-next`, `schedule-date-picker-input`, `schedule-filter-all`, `schedule-filter-scheduled`, `schedule-filter-in-attendance`, `schedule-filter-completed`, `schedule-list`, `schedule-empty-state`.
- **Card de Agendamento**: `schedule-card`, `schedule-card-time`, `schedule-card-status`, `schedule-card-client`, `schedule-card-vehicle`, `schedule-card-service`, `schedule-convert-os-button`, `schedule-whatsapp-button`, `schedule-edit-button`.
- **Conversão em OS**: `schedule-convert-confirm-modal`, `schedule-convert-modal-cancel`, `schedule-convert-modal-confirm`.
- **Formulário de Agendamento**: `schedule-client-select`, `schedule-vehicle-select`, `schedule-date-input`, `schedule-time-input`, `schedule-time-chip-0800`, `schedule-time-chip-0900`, `schedule-time-chip-1000`, `schedule-time-chip-1400`, `schedule-duration-select`, `schedule-service-description-input`, `schedule-notes-input`, `schedule-form-cancel-button`, `schedule-form-submit-button`, `schedule-mismatch-alert`.
- **PWA & Offline**: `pwa-install-banner`, `pwa-install-button`, `pwa-ios-instructions-modal`, `offline-indicator-banner`, `online-restored-toast`.

A tabela detalhada com descrição e tipo de cada elemento está na Seção 6 de:
[docs/design/fluxos/agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md)
