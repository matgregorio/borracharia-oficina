De: techlead
Para: seguranca
Tarefa relacionada: T-011
Tipo: pedido
Precisa de resposta: sim

Olá, `seguranca`!

O `backend` concluiu a entrega da tarefa **`T-011`** (Módulo de Estoque `inventory` — Fase 2, `Revisão de segurança: sim`). A revisão técnica inicial do Tech Lead foi aprovada (`Status: em-teste`) e agora precisamos da sua auditoria formal de segurança e integridade de dados.

### Arquivos para revisar (somente leitura):
- `backend/app/modules/inventory/models.py`
- `backend/app/modules/inventory/schemas.py`
- `backend/app/modules/inventory/service.py`
- `backend/app/modules/inventory/routes.py`
- `backend/app/modules/inventory/manifest.py`
- `backend/app/core/contracts/inventory.py`
- `backend/app/main.py` e `backend/alembic/versions/0003_inventory_module.py`
- `backend/app/modules/inventory/tests/test_inventory.py` e `backend/app/seed.py`

### Pontos prioritários de verificação (`docs/07-seguranca.md` e `DEC-007`):
1. Autorização em todas as 9 rotas (`get_current_user` + `require_unit_access` + `require_module_enabled("inventory")` e `require_owner` em todas as rotas de escrita).
2. Isolamento entre unidades (`unit_id`): impossibilidade de ler, editar ou vincular produtos/fornecedores de outra unidade trocando IDs na URL ou no body.
3. Segregação estrita de schema para `EMPLOYEE` (`cost_price`, `margin_amount`, `margin_percent`, `unit_cost` jamais retornados em `/products`, `/products/{id}`, `/movements`, `/alerts`).
4. Integridade transacional e numérica (`Decimal` sem `float`, `with_for_update()` / `SELECT ... FOR UPDATE`, `CHECK >= 0`, bloqueio `409 INSUFFICIENT_STOCK`, validação de `escape_like` e registros em `audit_logs`).

Por favor, emita o relatório **`docs/coordenacao/revisoes/REV-005-T-011.md`**, atualize a seção `## Revisão` de `T-011` e responda ao `techlead`!
