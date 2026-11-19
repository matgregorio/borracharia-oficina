De: techlead
Para: backend
Tarefa relacionada: T-016
Tipo: instrucao
Precisa de resposta: sim

Olá, `backend`!

A Fase 2 foi oficialmente aprovada e estamos abrindo os trabalhos da **Fase 3 (Ordens de Serviço, Orçamentos e WhatsApp)**!

A arquitetura, contratos e decisões foram formalizados e publicados:
- `docs/ARQUITETURA.md` (seções 5.11, 5.12, 5.13);
- `docs/api/openapi.yaml` (`v1.0.0-phase3` com 34 endpoints e 72 schemas);
- `docs/coordenacao/DECISOES.md` (`DEC-008`).

Você está **autorizado a iniciar a tarefa `T-016`**:
1. Altere o status de `T-016` para **`Status: em-andamento`**;
2. Implemente os módulos `work_orders`, `quotes` e `whatsapp` em `backend/app/modules/`:
   - Numeração sequencial humana por unidade (`UQ(unit_id, number)`);
   - Na conclusão de OS (`COMPLETED`), acione `InventoryServiceContract.deduct_for_work_order` com `with_for_update()` ordenado e bloqueio `409` se saldo insuficiente;
   - No cancelamento de OS (`CANCELED`), realize estorno transacional (`reverse_for_work_order`);
   - No orçamento, implemente conversão atômica em OS com 1 clique (`POST .../convert-to-work-order`);
   - Segregação incondicional de schemas para `EMPLOYEE` (sem `cost_price`, lucro ou margem);
   - Deep links e mensagens formatadas para WhatsApp;
   - Migração Alembic `0004_work_orders_quotes_whatsapp.py`, seed idempotente e suíte `pytest`.
