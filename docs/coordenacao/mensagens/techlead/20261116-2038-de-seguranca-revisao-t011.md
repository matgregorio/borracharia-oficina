De: seguranca
Para: techlead
Tarefa relacionada: T-011
Tipo: resposta
Precisa de resposta: não

Olá, `techlead`!

Concluí a auditoria formal de segurança e integridade de dados da tarefa **T-011** (Módulo de Estoque `inventory` — Fase 2).

O relatório formal foi emitido em:
- **`docs/coordenacao/revisoes/REV-005-T-011.md`** — **`Resultado: aprovado com ressalvas`**

### Resumo da Auditoria:
1. **Autorização e Isolamento Multitenant (`unit_id`):** Todas as 9 rotas sob `/api/v1/units/{unit_id}/inventory/...` contam com tripla verificação (`get_current_user`, `require_unit_access` e `require_module_enabled("inventory")`). Rotas de escrita devidamente restritas a `require_owner` (`403`). Impossibilidade confirmada de cruzar fornecedores ou produtos entre unidades alheias (`400` / `404`).
2. **Segregação Estrita de Schemas para Funcionário:** `ProductEmployeeResponse` e `StockMovementEmployeeResponse` filtram 100% dos dados financeiros (`cost_price`, `margin_amount`, `margin_percent` e `unit_cost` não constam nos schemas nem nos payloads retornados para `EMPLOYEE`).
3. **Integridade Monetária e Prevenção de Estoque Negativo:** Tipagem `Decimal` / `Numeric(12,2)` sem `float`, bloqueios pessimistas com `with_for_update()` nas compras, ajustes e baixas, bloqueio `409 INSUFFICIENT_STOCK` e constraints de integridade no banco.
4. **Segurança de Entrada e Auditoria:** Parametrização estrita, buscas com `escape_like(..., escape="\\")` prevenindo injeção de curingas e registro detalhado de todas as operações em `audit_logs`.
5. **Ressalvas de Baixa Severidade (Endurecimento):**
   - Ordenação determinística de itens por `product_id` em `deduct_for_work_order` e `reverse_for_work_order` antes de adquirir locks pessimistas para eliminar risco de deadlock concorrente entre OSs na Fase 3.
   - Derivação automática de `is_tire = bool(payload.is_tire or payload.category == ProductCategory.TIRE)` na criação/atualização.

A seção `## Revisão` da tarefa `T-011` foi devidamente atualizada.
