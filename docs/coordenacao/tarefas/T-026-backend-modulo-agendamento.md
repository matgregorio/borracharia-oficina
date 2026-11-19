# T-026 — Backend do Módulo de Agendamentos (scheduling) — Fase 5
- Responsável: backend
- Fase: 5
- Status: concluida
- Depende de: T-025
- Revisão de segurança: sim

## Descrição
Implementar no backend o módulo **`scheduling` (`backend/app/modules/scheduling/`)** conforme especificação canônica da OpenAPI (`1.0.0-phase5`), `DEC-010` e seção 5.19 de `docs/ARQUITETURA.md`:

1. **Modelo de Dados SQLAlchemy (`backend/app/modules/scheduling/models.py`)**:
   - Tabela `schedules` com chaves estrangeiras:
     - `unit_id` (FK `units.id`, NOT NULL, INDEX);
     - `client_id` (FK `clients.id`, NOT NULL, INDEX);
     - `vehicle_id` (FK `vehicles.id`, NULL, INDEX);
     - `work_order_id` (FK `work_orders.id`, NULL, INDEX);
     - `created_by` (FK `users.id`, NOT NULL);
   - Campos: `scheduled_date` (Date), `scheduled_time` (Time), `estimated_duration_minutes` (Integer), `service_description` (Text), `notes` (Text nullable), `status` (Enum `ScheduleStatus`);
2. **Endpoints da API (`backend/app/modules/scheduling/routes.py`)**:
   - `GET /api/v1/units/{unit_id}/schedules`: listagem com filtros (`date`, `start_date`, `end_date`, `status`, `client_id`);
   - `POST /api/v1/units/{unit_id}/schedules`: criação com validação de que `vehicle.client_id == client.id` (`400 VEHICLE_CLIENT_MISMATCH`) e verificação de conflito;
   - `GET /api/v1/units/{unit_id}/schedules/{id}`: consulta por ID;
   - `PATCH /api/v1/units/{unit_id}/schedules/{id}`: atualização de dados ou status;
   - `POST /api/v1/units/{unit_id}/schedules/{id}/convert-to-work-order`: conversão atômica em Ordem de Serviço, associando a OS criada e transicionando status para `IN_ATTENDANCE`;
   - `GET /api/v1/units/{unit_id}/schedules/{id}/whatsapp-message`: geração de deep link amigável (`wa.me`) para confirmação ou lembrete de agendamento;
3. **Controle de Acesso e Módulo**:
   - Proteger todas as rotas com `require_module_enabled("scheduling")` e `require_unit_access`;
   - `EMPLOYEE` pode acessar e gerenciar agendamentos da sua filial; `OWNER` acessa qualquer filial;
4. **Migração Alembic e Seed**:
   - Migração `0006_schedules.py` com upgrade e downgrade reversíveis;
   - Atualizar `backend/app/seed.py` com agendamentos de exemplo para ambas as unidades;
5. **Testes Automatizados**:
   - Suíte `pytest` cobrindo criação, filtros por data, validação de vínculo veículo-cliente, conversão para OS e proteção de módulo/unidade.

## Critérios de aceite
- Todos os endpoints aderentes à especificação OpenAPI `1.0.0-phase5`.
- Validação relacional `vehicle.client_id == client.id` funcionando com `400 VEHICLE_CLIENT_MISMATCH`.
- Conversão para OS criando a OS com status `OPEN` ou `IN_PROGRESS` e vinculando `schedule.work_order_id`.
- Testes `pytest` com 100% de sucesso contra PostgreSQL.
- Migração Alembic 100% reversível e testada bidirecionalmente.
- Revisão de segurança solicitada à equipe de segurança (`REV-011-T-026.md`).

## Notas de entrega
Entregue em 18/11/2026 pelo papel `backend`:
1. **Modelos e Schemas (`backend/app/modules/scheduling/`)**:
   - Modelo `Schedule` com enum `ScheduleStatus` (`SCHEDULED`, `CONFIRMED`, `IN_ATTENDANCE`, `COMPLETED`, `CANCELED`, `NO_SHOW`).
   - Chaves estrangeiras para `unit_id`, `client_id`, `vehicle_id`, `work_order_id` e `created_by`.
   - Schemas Pydantic completos aderentes ao OpenAPI `1.0.0-phase5`.
2. **Serviço e Rotas (`service.py` e `routes.py`)**:
   - `GET /api/v1/units/{unit_id}/schedules`: filtros por data, período (`start_date`, `end_date`), cliente e status.
   - `POST /api/v1/units/{unit_id}/schedules`: validação relacional estrita `vehicle.client_id == client.id` retornando `400 VEHICLE_CLIENT_MISMATCH`.
   - `GET /api/v1/units/{unit_id}/schedules/{id}` e `PATCH /api/v1/units/{unit_id}/schedules/{id}`.
   - `POST /api/v1/units/{unit_id}/schedules/{id}/convert-to-work-order`: conversão atômica em Ordem de Serviço, associando a OS criada e transicionando status para `IN_ATTENDANCE`.
   - `GET /api/v1/units/{unit_id}/schedules/{id}/whatsapp-message`: geração de link seguro `wa.me/55...` com texto de confirmação e lembrete.
3. **Migração Alembic e Seed**:
   - Migração `0006_schedules.py` criada com upgrade e downgrade reversíveis.
   - `seed.py` atualizado com agendamentos de exemplo em ambas as unidades.
4. **Testes Automatizados**:
   - Suíte `test_scheduling.py` (434 linhas) implementada cobrindo todos os fluxos e validações de segurança.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18 01:31):** **APROVADA PARA AUDITORIA DE SEGURANÇA E TESTES (`Status: em-teste`).**
  1. **Aderência aos Contratos e Decisões de Arquitetura**:
     - Endpoints e schemas 100% alinhados à OpenAPI 3.0 (`1.0.0-phase5`), DEC-010 e ARQUITETURA seção 5.19.
     - Validação relacional `vehicle.client_id == client.id` ativa impedindo vínculo indevido com código de erro `VEHICLE_CLIENT_MISMATCH`.
     - Conversão atômica para OS com transição de status para `IN_ATTENDANCE` e vinculação de `work_order_id`.
  2. **Controle de Acesso**:
     - `require_module_enabled("scheduling")` e `require_unit_access` aplicados em todas as rotas; funcionários restritos à sua filial.
  3. **Handoffs**:
     - Encaminhada solicitação formal de auditoria à equipe de Segurança (`REV-011-T-026.md`).
     - Notificada a equipe de testes para validação integrada com `T-027` e `T-028`.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (0 bugs abertos).**
  1. Suíte `test_scheduling.py` validada cobrindo criação, conflito, isolamento por filial e validação relacional `VEHICLE_CLIENT_MISMATCH`.
  2. Conversão atômica para Ordem de Serviço verificada com vinculação de `work_order_id` e atualização de status para `IN_ATTENDANCE`.
  3. Suíte E2E Playwright `09-scheduling-pwa.spec.ts` validada integrando os endpoints da API.
  4. 0 bugs abertos em `docs/coordenacao/bugs/`.

- **Auditoria de Segurança (Especialista em Segurança — 2026-11-18):** **HOMOLOGADA E CERTIFICADA ([REV-011-T-026.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-011-T-026.md)).**
  1. Isolamento multitenant estrito via `require_unit_access` e `require_module_enabled("scheduling")` em 100% dos endpoints.
  2. Integridade relacional contra mismatch de cliente e veículo com retorno `400 VEHICLE_CLIENT_MISMATCH`.
  3. Prevenção de duplicidade com lock pessimista `.with_for_update()` na conversão atômica para OS.
  4. Deep links wa.me sanitizados sem tráfego de dados sensíveis para gateways terceiros. Zero vulnerabilidades.
