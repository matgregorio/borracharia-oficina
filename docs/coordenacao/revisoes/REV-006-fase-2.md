# REV-006 — Consolidada da Fase 2 (T-010 a T-014)
- Resultado: aprovado

## Achados
Nenhum achado pendente. As duas recomendações de endurecimento de baixa severidade identificadas em `REV-005-T-011.md` foram integralmente aplicadas pelo `backend` e reverificadas no código-fonte.

---

## Reverificação das Ressalvas de `REV-005` (T-011 — Backend Estoque)
1. **Ordenação determinística de itens para locks pessimistas (`SELECT ... FOR UPDATE`):**
   - `backend/app/modules/inventory/service.py:843-853` e `backend/app/modules/inventory/service.py:907-916`: Adicionada a ordenação determinística por `product_id` (`sorted_items = sorted(items, key=lambda x: str(x[0]))`) antes da iteração com `with_for_update()` em `deduct_for_work_order` e `reverse_for_work_order`. Isso elimina o risco de deadlocks concorrentes entre ordens de serviço simultâneas na Fase 3. Status: **Resolvido e Aprovado**.
2. **Derivação automática de `is_tire` a partir de `category == TIRE`:**
   - `backend/app/modules/inventory/service.py:355-362` e `backend/app/modules/inventory/service.py:479-482`: Implementada a expressão `is_tire = payload.is_tire or (payload.category == ProductCategory.TIRE)` na criação e atualização de produtos, garantindo consistência no cadastro. Status: **Resolvido e Aprovado**.

---

## Verificado sem problemas na Fase 2

### 1. Isolamento Multitenant por Unidade (`unit_id`)
- **Backend:** Todas as tabelas do módulo (`suppliers`, `products`, `stock_movements`) possuem coluna `unit_id` obrigatória com chave estrangeira indexada para `units.id`. Todas as operações de leitura e escrita filtram estritamente por `unit.id`. Tentativas de associar fornecedores de uma unidade a produtos de outra unidade são bloqueadas com `400 INVALID_SUPPLIER` / `404 PRODUCT_OR_SUPPLIER_NOT_FOUND`.
- **Frontend & UI:** O módulo de estoque opera sob o contexto de `UnitContext`. Ao alternar a unidade ativa no cabeçalho, os produtos, saldos, alertas e fornecedores são imediatamente isolados da outra unidade.
- **Testes E2E:** Validado em `tests/e2e/specs/06-inventory.spec.ts` que itens criados na Borracharia não aparecem nem são acessíveis na Mecânica de Motos, e vice-versa.

### 2. Segregação Rigorosa de Perfis (`OWNER` vs `EMPLOYEE`)
- **Backend (Defesa em Profundidade):**
  - Schemas Pydantic segregados: `ProductEmployeeResponse` não possui os campos `cost_price`, `margin_amount` nem `margin_percent`. `StockMovementEmployeeResponse` não possui `unit_cost`.
  - Rotas administrativas de escrita (`POST /products`, `PATCH /products/{id}`, `POST /purchases`, `POST /adjustments`, `POST /suppliers`, `PATCH /suppliers/{id}`) utilizam `require_owner` e bloqueiam funcionários com `403 OWNER_REQUIRED`.
- **Frontend:**
  - `ProductDetailPage.tsx` e `InventoryListPage.tsx` condicionam a renderização de qualquer dado financeiro a `isOwner = user?.role === 'OWNER'`. Funcionários visualizam apenas nome, medida, condição, localização física, preço de venda e saldo em estoque.
  - Botões de cadastro, compra, acerto de estoque e fornecedores ficam ocultos para `EMPLOYEE`, e tentativas de acesso direto via rota URL são bloqueadas com a tela `ForbiddenScreen` (`data-testid="forbidden-screen"`).
- **Testes E2E:** Validado na suíte Playwright que um funcionário autenticado recebe `403` em todas as rotas de escrita e não encontra seletores de custo/margem na interface.

### 3. Integridade Financeira, Concorrência e Prevenção de Saldo Negativo
- **Precisão Numérica:** `Numeric(12,2)` no PostgreSQL, `Decimal` no Python e formatação em string de 2 casas decimais na serialização JSON. Nenhum uso de ponto flutuante binário (`float`).
- **Bloqueio Pessimista:** Todas as movimentações de saldo (`register_purchase`, `register_adjustment`, `deduct_for_work_order`, `reverse_for_work_order`) adquirem lock exclusivo `.with_for_update()` em transação SQLAlchemy.
- **Proibição de Estoque Negativo:** Dupla barreira de proteção: verificação em código retornando `409 INSUFFICIENT_STOCK` com mensagem amigável e constraints a nível de banco `CheckConstraint("stock_quantity >= 0")` e `CheckConstraint("new_quantity >= 0")`.
- **Trilha de Auditoria:** Eventos `SUPPLIER_CREATED`, `SUPPLIER_UPDATED`, `PRODUCT_CREATED`, `PRODUCT_UPDATED`, `PURCHASE_REGISTERED` e `STOCK_ADJUSTED` gravados atomicamente em `audit_logs` com usuário, unidade, IP e dados operacionais sem vazamento de credenciais.

### 4. Segurança de Entrada, Proteção contra Injeção e PWA
- **Sanitização de Consultas:** Parâmetro de busca rápida `q` sanitizado com `escape_like(..., escape="\\")` em `backend/app/core/utils.py`, impedindo que os caracteres curinga `%` e `_` deformem a semântica da busca SQL.
- **Contrato e Desacoplamento:** Integração com OS via `InventoryServiceContract` e barramento síncrono `event_bus` transacional; desligamento do módulo `inventory` desativa as rotas com `403 MODULE_DISABLED`.
- **PWA e Cache:** Service Worker e cabeçalhos Nginx configurados na Fase 1 continuam garantindo que requisições sob `/api/` nunca sofram cache indevido no cliente móvel.
