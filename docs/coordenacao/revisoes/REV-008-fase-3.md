# REV-008 — Consolidada da Fase 3 (T-015 a T-019)
- Resultado: aprovado

## Achados
Nenhum achado pendente. As recomendações de endurecimento e integridade cadastral apontadas na revisão técnica individual `REV-007-T-016.md` foram integralmente aplicadas no backend e reverificadas no código-fonte.

---

## Reverificação das Ressalvas de `REV-007` (T-016 — Backend OS, Orçamentos e WhatsApp)

1. **Validação de Vínculo de Titularidade entre Cliente e Veículo (`VEHICLE_CLIENT_MISMATCH`):**
   - **Onde:** `backend/app/modules/work_orders/service.py:295-300` e `backend/app/modules/quotes/service.py:193-198`.
   - **Correção verificada:** Implementada checagem relacional estrita:
     ```python
     if vehicle.client_id != client.id:
         raise AppException(
             status_code=400,
             code="VEHICLE_CLIENT_MISMATCH",
             message="O veículo informado não pertence ao cliente selecionado.",
         )
     ```
   - **Resultado:** Elimina o risco de discrepância cadastral ou ataques de confusão de identidade ao vincular veículos de terceiros a um cliente arbitrário. Status: **Resolvido e Aprovado**.

2. **Parâmetro Explícito `escape="\\"` nas Buscas `ILIKE`:**
   - **Onde:** `backend/app/modules/work_orders/service.py:229-230` e `backend/app/modules/quotes/service.py:130-131`.
   - **Correção verificada:** Cláusulas de busca rápida por nome de cliente e placa de veículo padronizadas para:
     `Client.full_name.ilike(like_pattern, escape="\\")` e `Vehicle.license_plate.ilike(like_pattern, escape="\\")`.
   - **Resultado:** Garante tratamento uniforme de caracteres curinga (`%` e `_`) entre diferentes drivers PostgreSQL, impedindo deformação semântica de filtros. Status: **Resolvido e Aprovado**.

---

## Verificado sem problemas na Fase 3

### 1. Superfície de Ataque e Isolamento Multitenant por Unidade (`unit_id`)
- **Proteção Global nos Roteadores:**
  Os roteadores dos três módulos (`work_orders`, `quotes` e `whatsapp`) declaram `dependencies=[Depends(require_module_enabled(...))]` diretamente na instanciação do `APIRouter`. Toda requisição a esses endpoints valida:
  1. Autenticação JWT válida com verificação de usuário ativo;
  2. Isolamento de Unidade (`require_unit_access`): usuários com perfil `EMPLOYEE` ficam estritamente restritos à sua `user.unit_id`. Requisições cross-unit recebem **`403 Forbidden` (`code: "UNIT_ACCESS_DENIED"`)**;
  3. Habilitação de Módulo: unidades com o módulo desativado retornam **`403 Forbidden` (`code: "MODULE_DISABLED"`)**.
- **Chaves Estrangeiras e Unicidade por Unidade:**
  Todas as tabelas criadas na migração `0004_work_orders_quotes_whatsapp.py` (`work_orders`, `work_order_items`, `work_order_checklist`, `quotes`, `quote_items`, `whatsapp_messages`) contêm `unit_id` obrigatório indexado e referenciando `units.id`.
- **Prevenção de Injeção de Peças Cross-Unit:**
  Ao adicionar uma peça à OS (`POST /work-orders/{id}/items` com `item_type=PRODUCT`), o serviço consulta o catálogo via `InventoryServiceContract.get_product_snapshot(product_id, unit_id)`. Se o produto pertencer a outra unidade, o item é rejeitado com `404 PRODUCT_NOT_FOUND`.

### 2. Segregação Rigorosa de Perfis e Sigilo Financeiro (`OWNER` vs `EMPLOYEE`)
- **Defesa em Profundidade na Serialização Pydantic:**
  - `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse` omitem estruturalmente os campos sensíveis `cost_price`, `total_cost`, `total_profit` e `margin_percent`. Mesmo interceptando o tráfego HTTP, o funcionário não recebe nenhuma informação de custo ou rentabilidade da oficina.
  - Apenas requisições autenticadas como `OWNER` recebem `WorkOrderOwnerResponse` e `WorkOrderItemOwnerResponse`, que herdam os schemas base e injetam os indicadores financeiros.
  - Orçamentos (`QuoteResponse`) operam exclusivamente com preços de venda para o cliente, sem dados de margem interna.
- **Camada de Interface (Frontend):**
  - O componente de visualização de OS condiciona a renderização de indicadores financeiros (`work-order-financial-block`, `work-order-cost-total`, `work-order-profit-amount`) a `user?.role === 'OWNER'`.
  - Funcionários visualizam apenas serviços, peças, quantidades, preços de venda ao cliente e valor total da OS.
- **Validação E2E Automatizada:**
  - O teste E2E `tests/e2e/specs/07-work-orders.spec.ts` validou tanto via API quanto via UI Playwright que tokens de `EMPLOYEE` não recebem os campos de custo e lucro no JSON, não renderizam os blocos na tela e são bloqueados com `403` ao tentar acessar dados de outra filial.

### 3. Concorrência, Numeração Sequencial Atômica e Integridade de Estoque
- **Numeração Sequencial Humana Atômica (`_get_next_number`):**
  - Implementada através de bloqueio pessimista exclusivo na linha da filial (`sa.select(Unit.id).where(Unit.id == unit_id).with_for_update()`), complementada pela restrição de unicidade no banco `UniqueConstraint("unit_id", "number")`.
  - Evita lacunas, colisões e condições de corrida entre atendimentos simultâneos no balcão.
- **Baixa Transacional de Peças (`work_order.completed`):**
  - Ao concluir a OS (`COMPLETED`), o serviço aciona `InventoryServiceContract.deduct_for_work_order`.
  - Conforme endurecido na Fase 2, os itens da OS são previamente ordenados de forma determinística por `product_id` antes da aquisição dos locks `SELECT ... FOR UPDATE`, eliminando matematicamente o risco de deadlocks concorrentes entre mecânicos finalizando OSs ao mesmo tempo.
  - O custo unitário (`cost_price`) vigente no momento da baixa é congelado historicamente na linha de `WorkOrderItem`.
  - Caso qualquer peça não possua saldo suficiente, é levantada exceção `409 INSUFFICIENT_STOCK` e toda a transação sofre rollback atômico, sem baixas parciais órfãs.
- **Estorno Automático no Cancelamento (`work_order.canceled`):**
  - O cancelamento de OS previamente concluída executa `InventoryServiceContract.reverse_for_work_order`, recompondo o saldo em estoque e registrando movimentação de estorno na auditoria.
  - OSs canceladas são imutáveis; tentativas de reabertura indevida são rejeitadas.

### 4. Orçamentos e Conversão Atômica em Ordem de Serviço
- **Conversão Atômica em 1 Clique:**
  - `convert_to_work_order` bloqueia a linha do Orçamento com `with_for_update()`, valida se já não foi convertido (`409 QUOTE_ALREADY_CONVERTED`), instancia a OS com a próxima numeração da unidade, clona todos os itens e gera a lista padrão de checklist.
  - O orçamento é marcado como `CONVERTED` e recebe a chave estrangeira `converted_work_order_id`, mantendo rastreabilidade bidirecional íntegra.

### 5. Higienização, Codificação e Auditoria no Módulo de WhatsApp
- **Sanitização de Destinatários e Links:**
  - Extração estrita de dígitos no telefone, remoção de zeros à esquerda desnecessários, prefixação internacional com código do Brasil (`55`) e validação de formato.
  - Todo o texto da mensagem é serializado com `urllib.parse.quote` (backend) e `encodeURIComponent` (frontend) na montagem de `https://wa.me/55...`, neutralizando injeção de parâmetros em URLs.
- **Rastreabilidade e Trilha de Auditoria:**
  - Cada mensagem gerada é gravada na tabela `whatsapp_messages` com status `SENT`, destinatário, modelo utilizado e usuário remetente.
  - Ações operacionais (criação, edição, transição de status de OS e conversão de orçamentos) são auditadas em `audit_logs` registrando `actor_user_id`, `unit_id`, `client_ip` e payload de alteração.

### 6. Integridade de Dados, Migração Alembic e Acessibilidade PWA
- **Migração Alembic `0004_work_orders_quotes_whatsapp.py`:**
  - Totalmente reversível (`upgrade head` -> `downgrade base` -> `upgrade head`).
  - Restrições a nível de banco: `CheckConstraint("total_amount >= 0")`, `CheckConstraint("discount >= 0")`, `CheckConstraint("quantity > 0")`, `CheckConstraint("unit_price >= 0")` e `CheckConstraint("total_price >= 0")`.
  - Tratamento com precisão arbitrária `Numeric(12, 2)` / `Decimal` em toda a cadeia, sem risco de imprecisão com ponto flutuante binário.
- **UX Mobile e Operação em Ambiente de Oficina (T-015, T-017, T-019):**
  - Touch targets mínimos de 48px garantem operação segura em dispositivos móveis mesmo com mãos sujas ou luvas.
  - Layouts de checklist interativo com feedback visual claro e prevenção de envio duplo acidental.

---

## Recomendações de Segurança para a Fase 4 (Caixa, Fiado e Relatórios)

Com a abertura do desenvolvimento da Fase 4 (`cash_register`, `receivables`, `receipts` e `reports`), a Segurança estabelece as seguintes diretrizes obrigatórias:

1. **Módulo `cash_register` (Caixa Diário):**
   - **Exclusividade de Caixa Aberto:** Garantir por constraint única condicional no PostgreSQL (`CREATE UNIQUE INDEX ON cash_registers (unit_id) WHERE status = 'OPEN'`) e lock pessimista que apenas uma sessão de caixa possa estar aberta simultaneamente por filial.
   - **Conferência Cega de Fechamento:** No fechamento do caixa, o operador deve informar os valores contados em espécie e comprovantes sem que o sistema exiba o saldo teórico antes da digitação, prevenindo fraudes e apropriação indébita de sobras.
   - **Sincronização com OS:** Ao concluir OS com pagamento à vista (`cash`, `pix`, `card`), o lançamento de `INFLOW` no caixa ativo deve ocorrer dentro da mesma transação atômica SQLAlchemy. Se não houver caixa aberto, a conclusão deve ser bloqueada com erro amigável (`409 CASH_REGISTER_NOT_OPEN`).

2. **Módulo `receivables` (Fiado / Contas a Receber):**
   - **Validação Rígida de Limite de Crédito:** O lançamento de venda a prazo deve calcular atômica e pessimistamente `saldo_devedor_atual + valor_novo_fiado`. Se ultrapassar `client.credit_limit`, a operação DEVE ser bloqueada com `409 CREDIT_LIMIT_EXCEEDED`, a menos que um usuário com perfil `OWNER` autentique expressamente a liberação.
   - **Recebimento Parcial / Quitação:** O pagamento de fiado (`receivable_payments`) deve abater o saldo da dívida e gerar atomicamente uma entrada (`INFLOW`) no caixa aberto da unidade onde o valor foi recebido.
   - **Sigilo de Limite para Funcionários:** O limite de crédito concedido a clientes deve continuar restrito ao perfil `OWNER`, não devendo ser editável por `EMPLOYEE`.

3. **Módulo `reports` (Relatórios Financeiros e Operacionais):**
   - **Acesso Estritamente Restrito a `OWNER`:** O módulo inteiro deve ter guarda `require_owner` em todos os endpoints e `ownerOnly` no menu/rotas do frontend. Funcionários não podem ter acesso a relatórios de faturamento, DRE, lucratividade nem fluxo de caixa.
   - **Parametrização e Sanitização de Filtros:** Consultas analíticas com agregação temporal (`date_from`, `date_to`) e filtros de unidade devem usar exclusivamente SQL parametrizado, sem concatenação de strings.

4. **Módulo `receipts` (Recibos Térmicos e Digitais):**
   - **Prevenção de XSS na Impressão/Visualização:** Ao renderizar recibos térmicos (80mm) ou comprovantes digitais (HTML/PDF), todos os dados cadastrais (nome do cliente, modelo do veículo, observações) devem ser escapados contra injeção de HTML/scripts.
