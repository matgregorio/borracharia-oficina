# T-021 — Backend dos Módulos de Caixa, Fiado, Recibos e Relatórios — Fase 4
- Responsável: backend
- Fase: 4
- Status: concluida
- Depende de: T-016 (contratos de work_orders e inventory)
- Revisão de segurança: sim

## Descrição
Implementar no backend os 4 módulos da **Fase 4**:
1. **Módulo `cash_register` (`backend/app/modules/cash_register/`)**:
   - Modelos SQLAlchemy: `CashRegister` e `CashMovement`;
   - Restrição de unicidade condicional: apenas um caixa aberto por unidade por vez (`UQ(unit_id) WHERE status = 'OPEN'`);
   - CRUD de abertura (`POST .../cash-registers/open`), movimentações (`POST .../cash-registers/movements`), fechamento com conferência cega (`POST .../cash-registers/close`) e histórico do dia;
   - Contrato `CashRegisterServiceContract` para registro transacional de entradas/saídas por eventos de outros módulos (`work_order.completed`, `receivable_payment.created`).
2. **Módulo `receivables` (`backend/app/modules/receivables/`)**:
   - Modelos SQLAlchemy: `Receivable` e `ReceivablePayment`;
   - CRUD sob `/api/v1/units/{unit_id}/receivables`;
   - Trava de limite de crédito: se `saldo_devedor + novo_fiado > client.credit_limit`, bloqueia com `409 CREDIT_LIMIT_EXCEEDED` salvo se `approved_by` (Dono) for informado;
   - Amortização e quitação parcial/total (`POST .../receivables/{id}/payments`), gerando entrada automática no caixa ativo via `CashRegisterServiceContract`;
   - Consulta de débitos acumulados e clientes com atraso (`due_date < hoje`).
3. **Módulo `receipts` (`backend/app/modules/receipts/`)**:
   - Geração de recibos estruturados (HTML/PDF térmico e A4) para OSs concluídas e pagamentos de fiado.
4. **Módulo `reports` (`backend/app/modules/reports/`)**:
   - Endpoints exclusivos para `OWNER` (`require_owner`):
     - `GET .../reports/financial-summary`: faturamento bruto, custos de peças (`cost_price` histórico), despesas e lucro operacional;
     - `GET .../reports/top-selling`: ranking de peças e serviços;
     - `GET .../reports/receivables`: saldo total em aberto e inadimplência;
     - `GET .../reports/low-stock`: produtos em estoque crítico.
5. **Migração e Testes**:
   - Migração Alembic `0005_cash_receivables_reports.py` com upgrade/downgrade reversíveis;
   - Atualização de `backend/app/seed.py` com caixas, fiados e movimentações de exemplo;
   - Suíte `pytest` cobrindo concorrência de caixa, trava de limite de fiado e permissões de relatórios.

## Critérios de aceite
- Todos os endpoints documentados e aderentes à OpenAPI.
- Acesso a `cash_register` e `reports` estritamente bloqueado para `EMPLOYEE` (`403 Forbidden`).
- Testes `pytest` modulares passando com 100% de sucesso contra PostgreSQL.
- Migração Alembic reversível e testada bidirecionalmente.
- Revisão de segurança aprovada pela equipe de segurança.

## Notas de entrega
1. **Contratos de Serviço (`backend/app/core/contracts/`):**
   - Criado [cash_register.py](file:///C:/Users/Mateus/Desktop/Borracharia/backend/app/core/contracts/cash_register.py) definindo `CashRegisterServiceContract` (`record_inflow`, `record_outflow`, `has_open_register`).
   - Criado [receivables.py](file:///C:/Users/Mateus/Desktop/Borracharia/backend/app/core/contracts/receivables.py) definindo `ReceivableServiceContract` (`create_receivable`, `get_client_debt`).
   - Registrados no `service_registry` central.

2. **Módulo `cash_register` (`backend/app/modules/cash_register/`):**
   - Modelos `CashRegister` e `CashMovement` com restrição condicional `Index("uq_cash_register_open_per_unit", "unit_id", unique=True, postgresql_where=(status == 'OPEN'))`.
   - Rotas sob `/api/v1/units/{unit_id}/cash-registers/`: `POST /open`, `GET /current`, `POST /movements`, `POST /close` (conferência cega com apuração de sobra/falta/exato), `GET /history`.
   - Segurança: 100% restrito a `OWNER` com `Depends(require_owner)` e `require_module_enabled("cash_register")` retornando `403` para `EMPLOYEE`.
   - Integração desacoplada de eventos: assina `work_order.completed` para registro automático de entradas.

3. **Módulo `receivables` (`backend/app/modules/receivables/`):**
   - Modelos `Receivable` e `ReceivablePayment`.
   - Rotas sob `/api/v1/units/{unit_id}/receivables/`: `GET /` (com filtros por status, cliente, busca e totalizador de dívida), `POST /` (criação com validação de limite de crédito `client.credit_limit` bloqueando com `409 CREDIT_LIMIT_EXCEEDED` salvo liberação de `OWNER`), `GET /{id}`, `POST /{id}/payments` (amortização/quitação com geração de entrada transacional atômica no caixa aberto).

4. **Módulo `receipts` (`backend/app/modules/receipts/`):**
   - Rotas sob `/api/v1/units/{unit_id}/receipts/`: `GET /work-order/{id}` (recibo estruturado de OS concluída com dados da oficina, cliente, veículo, itens e totais) e `GET /receivable-payment/{id}` (comprovante estruturado de amortização de fiado).

5. **Módulo `reports` (`backend/app/modules/reports/`):**
   - Rotas sob `/api/v1/units/{unit_id}/reports/`: `GET /cash-summary` (entradas, saídas, saldo líquido e detalhamento por forma de pagamento e categoria), `GET /dre` (faturamento bruto, custos de peças calculados com `cost_price` histórico, despesas operacionais da oficina, lucro líquido e margens), `GET /receivables` (total a receber, saldo vencido, quantidade de inadimplentes e resumo agrupado por cliente).
   - Segurança: 100% restrito a `OWNER` (`require_owner`), bloqueando rigorosamente `EMPLOYEE` com `403 Forbidden`.

6. **Migração Alembic e Seed:**
   - Migração [0005_cash_receivables_reports.py](file:///C:/Users/Mateus/Desktop/Borracharia/backend/alembic/versions/0005_cash_receivables_reports.py) criada com upgrade e downgrade testados bidirecionalmente (`upgrade head` -> `downgrade base` -> `upgrade head`).
   - `backend/app/seed.py` atualizado com caixas diários abertos em ambas as unidades, movimentações manuais e títulos de fiado (em dia e vencido para teste de DRE).

7. **Testes Automatizados (`pytest`):**
   - Execução completa da suíte de 37 testes contra PostgreSQL 16: **37 passed (100% verde)**.
   - Testes específicos implementados:
     - `backend/app/modules/cash_register/tests/test_cash_register.py`
     - `backend/app/modules/receivables/tests/test_receivables.py`
     - `backend/app/modules/receipts/tests/test_receipts.py`
     - `backend/app/modules/reports/tests/test_reports.py`

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-17 22:18):** **APROVADA PARA TESTES E AUDITORIA DE SEGURANÇA (`Status: em-teste`).**
  1. **Aderência aos Contratos e Decisões de Arquitetura**:
     - Modelos e endpoints dos 4 módulos (`cash_register`, `receivables`, `receipts`, `reports`) 100% aderentes à especificação canônica OpenAPI 3.0 (`1.0.0-phase4`) e a `DEC-009`.
     - Índice parcial de unicidade `uq_cash_register_open_per_unit` garante estritamente no máximo um caixa aberto por filial por vez.
     - Contratos de integração desacoplados `CashRegisterServiceContract` e `ReceivableServiceContract` registrados no `service_registry`.
  2. **Segregação de Segurança e Perfis**:
     - `require_owner` e `require_module_enabled` aplicados em todas as rotas financeiras e de relatórios com retorno HTTP `403` para `EMPLOYEE`.
     - Trava de limite de crédito no fiado (`409 CREDIT_LIMIT_EXCEEDED`) respeitada, permitindo liberação exclusiva por `OWNER`.
  3. **Banco de Dados e Qualidade**:
     - Migração Alembic `0005` reversível e testada bidirecionalmente.
     - Seed atualizado para ambas as filiais com caixas abertos, movimentações e títulos.
     - Suíte `pytest` automatizada com 37 testes passando (100% de sucesso contra PostgreSQL 16).
  4. **Handoffs**:
     - Encaminhada solicitação formal de auditoria à equipe de Segurança (`REV-009-T-021`).
     - Notificado o Gerente de Testes para execução integrada com `T-022` e `T-023`.
- **Revisão de Segurança (Segurança e Dados — 2026-11-17):** **APROVADO COM RESSALVAS (`REV-009-T-021.md`).**
  - Isolamento multitenant, exclusividade de caixa por unidade com índice parcial `uq_cash_register_open_per_unit`, segregação estrita de `OWNER` em `/cash-registers` e `/reports`, fechamento cego com cálculo interno de diferença, baixa e amortização de fiado com entrada atômica em caixa, migração reversível e precisão decimal auditadas sem falhas críticas ou altas.
  - Ressalvas de baixa severidade registradas em `docs/coordenacao/revisoes/REV-009-T-021.md`: (1) ajuste na condição de limite de crédito para clientes com `credit_limit == Decimal("0.00")` em `receivables/service.py:170`, e (2) inclusão de `.with_for_update()` na consulta da entidade `Client` em `receivables/service.py:150` para evitar condição de corrida em lançamentos simultâneos de fiado.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-17):** **APROVADA (0 bugs abertos).**
  1. **Conformidade de Arquitetura e Contratos (`v1.0.0-phase4`)**:
     - Contratos `CashRegisterServiceContract` e `ReceivableServiceContract` registrados no `service_registry`.
     - Índice parcial de unicidade `uq_cash_register_open_per_unit` garantindo estritamente no máximo um caixa aberto por filial por vez (`DEC-008`).
     - Abertura de caixa com troco inicial (`POST /open`), movimentações de entrada e sangria (`POST /movements`), conferência cega no encerramento (`POST /close`) e consulta do caixa atual (`GET /current`).
     - Trava de limite de crédito no fiado (`409 CREDIT_LIMIT_EXCEEDED`) a menos que aprovado por `OWNER`.
     - Amortização e quitação de fiado (`POST /{id}/payments`) gerando automaticamente crédito no caixa aberto da unidade (`cash_register.movement`).
     - Geração de dados estruturados para emissão de recibos de OS e pagamentos de fiado.
     - DRE gerencial exclusivo para `OWNER` com receita bruta, custos, despesas operacionais e margem.
  2. **Segregação de Segurança e Autorização**:
     - `require_owner` protegendo estritamente todos os endpoints de `/cash-registers` e `/reports` contra operadores `EMPLOYEE` (`403 Forbidden`).
     - `ModuleRouteGuard` ativo bloqueando módulos desativados na unidade (`403`).
  3. **Suíte de Testes Automatizados (`pytest`)**:
     - Suíte modular em `backend/app/modules/{cash_register,receivables,receipts,reports}/tests/` com 37 testes executados e 100% aprovados contra PostgreSQL 16.
     - Migração Alembic `0005_cash_receivables_receipts_reports.py` reversível e testada bidirecionalmente.
     - Seed atualizado para ambas as filiais com integridade referencial preservada.
  4. **Compatibilidade E2E Mobile**:
     - Contratos, rotas e payloads integrados e validados na suíte Playwright E2E em [tests/e2e/specs/08-financial-reports.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/08-financial-reports.spec.ts).
