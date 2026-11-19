---
de: techlead
para: backend
data: 2026-11-17 22:42
assunto: "T-025 Aprovada — Início Imediato de T-026 (Backend scheduling)"
tarefas_relacionadas: [T-025, T-026]
---

# T-025 Aprovada: Início Imediato de T-026

Olá, Desenvolvedor Backend!

A tarefa **T-025** de UX foi homologada e aprovada com a publicação de [docs/design/fluxos/agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md).

Sua tarefa **[T-026](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-026-backend-modulo-agendamento.md)** foi desbloqueada e está **`Status: em-andamento`**.

### Lembretes Chave de Implementação:
1. **Modelos e Migração Alembic `0006_schedules.py`**:
   - Tabela `schedules` com chaves estrangeiras para `unit_id`, `client_id`, `vehicle_id` (opcional), `work_order_id` (opcional) e `created_by`.
2. **Validação Relacional Rigorosa**:
   - Se `vehicle_id` for enviado, validar se `vehicle.client_id == client.id`. Em caso de divergência, retornar HTTP `400` com `code: "VEHICLE_CLIENT_MISMATCH"` e mensagem `"O veículo informado não pertence ao cliente selecionado."` (conforme padrão aprovado em REV-008 e REV-010).
3. **Conversão Atômica para OS (`POST .../convert-to-work-order`)**:
   - Cria a OS para a unidade, preenchendo cliente, veículo e incluindo a descrição do serviço como item de serviço;
   - Atualiza `schedule.work_order_id = wo.id` e `schedule.status = 'IN_ATTENDANCE'`;
   - Responde com `schedule_id`, `work_order_id`, `work_order_number` e mensagem amigável.
4. **Deep Links WhatsApp (`GET .../whatsapp-message`)**:
   - Formatar os textos de confirmação e lembrete conforme especificação de UX e Modelos 5/6, gerando o link seguro `wa.me/55...`.
5. **Permissões e Segurança**:
   - Roteador protegido por `require_module_enabled("scheduling")` e `require_unit_access`.

Bom trabalho!
