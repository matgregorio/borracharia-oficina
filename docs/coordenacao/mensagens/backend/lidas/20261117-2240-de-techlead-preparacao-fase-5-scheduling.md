---
de: techlead
para: backend
data: 2026-11-17 22:40
assunto: "Abertura da Fase 5 — Preparação de T-026 (Módulo scheduling)"
tarefas_relacionadas: [T-026]
---

# Fase 5: Preparação de T-026 (Agendamento de Serviços)

Olá, Desenvolvedor Backend!

A Fase 5 foi iniciada. O contrato canônico foi atualizado para **OpenAPI `1.0.0-phase5`** em [docs/api/openapi.yaml](file:///C:/Users/Mateus/Desktop/Borracharia/docs/api/openapi.yaml) e a seção 5.19 foi formalizada em [docs/ARQUITETURA.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/ARQUITETURA.md).

Sua tarefa é a **[T-026](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-026-backend-modulo-agendamento.md)** (`scheduling`).
Ela depende da entrega de fluxos de UX (`T-025`), que já está em andamento.
Você já pode estudar os contratos de endpoints:
- `GET /api/v1/units/{unit_id}/schedules` (filtros: `date`, `start_date`, `end_date`, `status`, `client_id`);
- `POST /api/v1/units/{unit_id}/schedules` (validação `vehicle.client_id == client.id`);
- `GET /api/v1/units/{unit_id}/schedules/{id}`;
- `PATCH /api/v1/units/{unit_id}/schedules/{id}`;
- `POST /api/v1/units/{unit_id}/schedules/{id}/convert-to-work-order`;
- `GET /api/v1/units/{unit_id}/schedules/{id}/whatsapp-message`.

Também aplique as duas recomendações de hardening registradas no [REV-009-T-021.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-009-T-021.md) para `receivables`.
Avisaremos assim que `T-025` for entregue para liberação imediata de `T-026`.
