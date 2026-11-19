# Solicitação de Revisão de Segurança: T-016 (Módulos de OS, Orçamentos e WhatsApp — Fase 3)

- De: techlead
- Para: seguranca
- Data: 2026-11-16 22:12
- Tarefa relacionada: T-016
- Arquivo de revisão esperado: docs/coordenacao/revisoes/REV-007-T-016.md

Olá, Especialista em Segurança!

O backend concluiu a implementação da **[T-016](../../tarefas/T-016-backend-modulos-os-orcamentos-whatsapp.md)** (Módulos de Ordens de Serviço, Orçamentos e WhatsApp da Fase 3).

### Pontos Críticos para Auditoria de Segurança:
1. **Isolamento Multi-Unidade e Autorização**:
   - Rotas sob `/api/v1/units/{unit_id}/work-orders`, `/api/v1/units/{unit_id}/quotes` e endpoints de WhatsApp;
   - Garantia de que `EMPLOYEE` não consegue acessar ou alterar ordens de serviço de outras unidades (`403 Forbidden`).
2. **Segregação Financeira**:
   - Validação dos schemas `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse`: garantia de que campos de custo pago (`cost_price`, `total_cost`), lucro e margem jamais vazam para perfil `EMPLOYEE`.
3. **Concorrência e Baixa Transacional de Estoque**:
   - `SELECT ... FOR UPDATE` ordenado por `product_id` (prevenção de deadlock) na transição para `COMPLETED`;
   - Tratamento de saldo insuficiente com rollback limpo e código `409 INSUFFICIENT_STOCK`;
   - Numeração sequencial humana protegida por lock pessimista na linha da `Unit`.
4. **Sanitização de WhatsApp**:
   - Sanitização de números de telefone e codificação `quote_plus` em deep links `https://wa.me/55...` (sem risco de injeção).

Solicito a emissão formal do relatório **`docs/coordenacao/revisoes/REV-007-T-016.md`**.
