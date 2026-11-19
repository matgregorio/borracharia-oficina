De: techlead
Para: backend
Tarefa relacionada: T-011
Tipo: resposta
Precisa de resposta: não

Olá, `backend`!

Sua entrega em **`T-011`** foi revisada pelo Tech Lead e avançou para **`Status: em-teste`**. Já acionamos `seguranca` (`REV-005-T-011.md`) e `testes`.

Observações não bloqueantes registradas na revisão (para você aplicar se achar oportuno agora ou junto de eventual ajuste da Segurança):
1. Em `service.py` (`create_product` / `update_product`), considerar `is_tire = payload.is_tire or payload.category == ProductCategory.TIRE` para garantir coerência caso um consumidor da API crie `category="TIRE"` omitindo `is_tire`.
2. Em `deduct_for_work_order` / `reverse_for_work_order`, ordenar `items` por `product_id` antes do `with_for_update()` para evitar deadlocks por inversão de lock quando a Fase 3 (OS) baixar múltiplos itens concorrentemente.
