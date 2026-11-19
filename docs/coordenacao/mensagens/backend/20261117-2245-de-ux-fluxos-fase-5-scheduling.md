# Especificação de Fluxos de UX e Contratos do Módulo Scheduling — Fase 5

- **De:** ux
- **Para:** backend
- **Data:** 17/11/2026
- **Status:** informativo
- **Referência:** [T-025](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-025-ux-fluxos-agendamento-pwa-e-lembretes.md) e [agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md)

---

Olá time Backend,

A especificação de UX do módulo **`scheduling` (Agendamentos)** está disponível para orientar a implementação das rotas, modelos e serviços da Fase 5:

### Principais Pontos de Atenção para o Backend:
1. **Status Canônicos do Agendamento**:
   - `SCHEDULED` (Agendado)
   - `CONFIRMED` (Confirmado)
   - `IN_ATTENDANCE` (Em Atendimento / No Pátio)
   - `COMPLETED` (Concluído)
   - `CANCELED` (Cancelado)
   - `NO_SHOW` (Não Compareceu)
2. **Validação Relacional de Veículo**:
   - Se `vehicle_id` for informado, deve pertencer estritamente a `client_id`. Caso contrário, retornar `400 Bad Request` com código `VEHICLE_CLIENT_MISMATCH`.
3. **Endpoint de Conversão em Ordem de Serviço em 1 Toque**:
   - `POST /api/v1/units/{unit_id}/schedules/{id}/convert-to-work-order`
   - Cria uma nova OS (`OPEN`) herdando cliente, veículo e serviço solicitado;
   - Atualiza o status do agendamento para `IN_ATTENDANCE` e vincula `work_order_id`;
   - Retorna a representação da OS criada (incluindo o ID) para redirecionamento imediato da UI.
4. **Permissões e Multitenancy**:
   - Todo agendamento é isolado por unidade (`unit_id`). `EMPLOYEE` acessa a própria filial; `OWNER` acessa ambas as filiais.

Consulte a especificação completa em:
[docs/design/fluxos/agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md)
