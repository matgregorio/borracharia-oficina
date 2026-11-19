---
de: techlead
para: seguranca
data: 2026-11-18 01:30
assunto: "Solicitação: Revisão de Segurança T-026 (Módulo scheduling)"
tarefas_relacionadas: [T-026]
---

# Solicitação: Revisão de Segurança T-026 (REV-011)

Olá, Especialista em Segurança!

A implementação do módulo de **Agendamentos (`scheduling`)** foi concluída no backend ([T-026](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-026-backend-modulo-agendamento.md)).

Solicito a realização da auditoria formal de segurança e emissão de:
- **`docs/coordenacao/revisoes/REV-011-T-026.md`**

### Pontos Chave para Auditoria:
1. **Isolamento Multitenant por Unidade (`unit_id`)**:
   - Rotas protegidas por `require_module_enabled("scheduling")` e `require_unit_access`;
   - Usuário `EMPLOYEE` bloqueado com `403 UNIT_ACCESS_DENIED` ao tentar acessar/modificar agendamentos de outra unidade;
2. **Validação de Vínculo de Titularidade Veículo-Cliente**:
   - Rejeição obrigatória com `400 VEHICLE_CLIENT_MISMATCH` quando o veículo informado não pertencer ao cliente selecionado;
3. **Conversão Atômica para OS (`POST .../convert-to-work-order`)**:
   - Transição consistente para status `IN_ATTENDANCE` e vinculação de `work_order_id` sem vazar dados entre filiais;
4. **Sanitização de Mensagens do WhatsApp**:
   - Geração de links seguros `wa.me/55...` com codificação URL de texto sem exposição de dados sigilosos;
5. **Migração Alembic `0006_schedules.py`**:
   - Chaves estrangeiras e integridade referencial (`RESTRICT` em `units`, `clients`, `users`, `vehicles`).
