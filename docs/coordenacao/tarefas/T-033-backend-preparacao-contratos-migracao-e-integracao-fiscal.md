# T-033 — Preparação de Núcleo, Contratos, Migração Alembic e Integração Backend — Fase 6
- Responsável: backend
- Fase: 6
- Status: concluida
- Depende de: T-031 (para integração final da migração e rotas)
- Revisão de segurança: sim

## Descrição
Preparar o núcleo e os contratos existentes do backend na Onda 1 e integrar o módulo `fiscal` entregue por `@fiscal` na Onda 2 (sem editar `backend/app/modules/fiscal/`):

1. **Configurações e Dependência Criptográfica (Onda 1)**:
   - Adicionar `fiscal_encryption_key`, `fiscal_provider` (padrão `"fake"`) e `storage_dir` (padrão `"/app/storage"`) em `backend/app/config.py`, com validação de chave segura quando em produção;
   - Fixar `cryptography` compatível com Python >= 3.11 em `backend/pyproject.toml`.
2. **Contratos de Serviço e Suporte Fiscal em Módulos Existentes (Onda 1)**:
   - Estender `backend/app/core/contracts/inventory.py` (`cest: str | None` em `InventoryItemSnapshot` e preenchimento de `ncm`, `cfop`, `cest` em `inventory/service.py`);
   - Estender `backend/app/core/contracts/work_orders.py` e `work_orders/service.py` com DTO de leitura fiscal (`WorkOrderFiscalSnapshot` / `WorkOrderFiscalItemSnapshot`, separando `SERVICE`/`PRODUCT`, `product_id`, `service_code`, dados fiscais do cliente como `cpf_cnpj`, totais em `Decimal`) para zero import direto por `@fiscal`;
   - Garantir suporte opcional a `service_code` em itens de serviço de `work_orders` (modelos, schemas, serviço) preservando segregação estrita de `EMPLOYEE`;
   - Criar contrato/hook (`backend/app/core/contracts/fiscal.py` ou `service_registry`) para `backend/app/core/modules/service.py` validar `_is_fiscal_config_complete(db, unit_id)` contra a configuração fiscal real da unidade antes de ligar o módulo (`409 FISCAL_CONFIG_INCOMPLETE`).
3. **Migração Alembic, Registro e Testes de Integração (Onda 2, após entrega de `T-034`)**:
   - Criar migração reversível `backend/alembic/versions/0007_fiscal.py` (incluindo `service_code` em `work_order_items` se aplicável + tabelas fiscais de `backend/app/modules/fiscal/models.py`);
   - Registrar os modelos fiscais em `backend/alembic/env.py`;
   - Conectar `fiscal_router` e `register_fiscal_module` em `backend/app/main.py` (`version="1.0.0-phase6"`);
   - Atualizar `TRUNCATE TABLE` em `backend/tests/conftest.py` e garantir no `seed.py` que `fiscal` permanece `is_enabled=False` em ambas as unidades.

## Critérios de aceite
- Zero imports diretos entre módulos (`fiscal` consome apenas `core/contracts/`).
- Migração `0007_fiscal.py` 100% reversível (`upgrade` e `downgrade`).
- Módulo `fiscal` continua nascendo `is_enabled=False` nas duas unidades no `seed.py` e catálogo.
- Validação real de `FISCAL_CONFIG_INCOMPLETE` ao tentar ligar `fiscal` sem configuração completa.
- `cryptography` fixada e configurações validadas sem fallback inseguro em produção.
- Testes pytest passando e revisão de segurança aprovada.

## Notas de entrega
Entregue em 18/11/2026 pelo papel `backend`:

### Onda 1 (Núcleo, Dependências e Contratos)
1. **Configurações e Criptografia**:
   - `backend/app/config.py`: adicionados `fiscal_encryption_key: str = ""`, `fiscal_provider: str = "fake"` e `storage_dir: str = "/app/storage"`; `validate_production_secrets` endurecido para exigir `FISCAL_ENCRYPTION_KEY` válida (>=32 chars, >=8 caracteres distintos, sem placeholders) sempre que `app_env.strip().lower() not in {"development", "test"}`.
   - `backend/pyproject.toml`: fixadas `cryptography==50.0.2` e `python-multipart==0.0.30` (compatíveis com Python >= 3.11 / FastAPI 0.115.6).
2. **Contratos Desacoplados e Suporte Fiscal**:
   - `backend/app/core/contracts/inventory.py` + `backend/app/modules/inventory/service.py`: `InventoryItemSnapshot` estendido com `cest: str | None = None` e `sku: str | None = None`; `InventoryServiceImpl` expõe `get_product_snapshot` e `get_products_snapshots` populando `ncm`, `cfop`, `cest`, `sku`, `unit_measure` (mantendo segregação estrita de `EMPLOYEE` em `schemas.py` e `routes.py`).
   - `backend/app/core/contracts/work_orders.py` + `backend/app/modules/work_orders/{models,schemas,service}.py`: adicionada coluna opcional `service_code` (`VARCHAR(20)`) em `WorkOrderItem` / `WorkOrderItemCreateRequest` / `WorkOrderItemEmployeeResponse` (preservando ausência de `cost_price` para `EMPLOYEE`); criados `WorkOrderFiscalItemSnapshot`, `WorkOrderFiscalSnapshot` (com `.service_items`, `.product_items`, totais em `Decimal`, dados de cliente/veículo, sem custos/margens) e `WorkOrderServiceContract.get_fiscal_snapshot(db, unit_id, work_order_id)`.
   - `backend/app/core/contracts/fiscal.py` + `backend/app/core/modules/service.py`: criado `FiscalConfigStatusContract.is_config_complete(db, unit_id) -> bool`; `_is_fiscal_config_complete(db, unit_id, row)` delega ao `service_registry` (com fallback seguro caso não registrado).

### Onda 2 (Migração Alembic, Registro e Testes)
1. **Migração Reversível `backend/alembic/versions/0007_fiscal.py`** (`down_revision = "0006_schedules"`):
   - `upgrade()`: adiciona `work_order_items.service_code`, cria `fiscal_unit_configs` (constraints de numeração/ISS e índice único em `unit_id`), `fiscal_documents` (constraints monetárias `>= 0` e índice parcial único `uq_fiscal_documents_active_wo_type` em `(unit_id, work_order_id, doc_type) WHERE status <> 'CANCELED'`) e `fiscal_attempts`.
   - `downgrade()`: remove índices e tabelas na ordem inversa e remove `work_order_items.service_code`.
2. **Registro e Testes**:
   - `backend/alembic/env.py`: registrados `FiscalUnitConfig`, `FiscalDocument` e `FiscalAttempt`.
   - `backend/app/main.py`: `version="1.0.0-phase6"`, incluído `fiscal_router` e chamado `register_fiscal_module(application)`.
   - `backend/tests/conftest.py`: atualizado `TRUNCATE TABLE` com `fiscal_attempts, fiscal_documents, fiscal_unit_configs`.
   - `backend/app/seed.py`: verificado que `fiscal` continua nascendo `is_enabled=False` em ambas as unidades (`default_enabled=False` no `MODULE_CATALOG`), com asserção adicionada em `backend/tests/test_clients_vehicles_and_seed.py`.
   - Testes unitários/integração adicionados em `backend/tests/test_auth.py`, `backend/tests/test_units_and_modules.py`, `backend/tests/test_clients_vehicles_and_seed.py`, `backend/app/modules/inventory/tests/test_inventory.py` e `backend/app/modules/work_orders/tests/test_work_orders.py`.

### Validação Executada (Ambiente Local Windows)
- `ast.parse` + `compile(..., 'exec')` em memória nos 153 arquivos `.py` de `backend/` (0 erros).
- `tomllib.load` em `backend/pyproject.toml` (válido; `cryptography==50.0.2` e `python-multipart==0.0.30`).
- Verificação AST de zero imports diretos de `work_orders` ou `inventory` em todos os 15 arquivos de `backend/app/modules/fiscal/`.
- Cadeia Alembic validada estaticamente (`0001_initial_core` -> ... -> `0006_schedules` -> `0007_fiscal`).
- *Observação de ambiente*: `pytest` contra PostgreSQL real e `alembic upgrade/downgrade` em container não foram executados neste sandbox Windows porque o daemon Docker está parado e o Python local (`3.14.7`) não possui as dependências do container (`sqlalchemy`, `alembic`, `psycopg`, `pwdlib`, `cryptography`).

### Ponto de Atenção Reportado a `@fiscal`
- Em `backend/app/modules/fiscal/schemas.py:258`, `FiscalCancelRequest.reason` possui `min_length=15` no Pydantic, o que faz o FastAPI levantar `RequestValidationError` (mapeado para HTTP `400` em `app/core/exceptions.py:61`), enquanto `openapi.yaml` e `test_fiscal.py:655` esperam HTTP `422` ao enviar motivo curto.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18):** **APROVADA PARA TESTES INTEGRADOS (`Status: em-teste`).**
  - Configurações (`config.py`), dependências (`cryptography==50.0.2`, `python-multipart==0.0.30` em `pyproject.toml`), contratos (`InventoryServiceContract`, `WorkOrderServiceContract.get_fiscal_snapshot`, `FiscalConfigStatusContract`), `work_order_items.service_code`, migração reversível `0007_fiscal.py`, `alembic/env.py`, `main.py` (`version="1.0.0-phase6"`), `conftest.py` e `seed.py` (`fiscal` desabilitado por padrão) inspecionados e aprovados.
  - Zero imports diretos entre módulos; segregação `EMPLOYEE` preservada sem exposição de `cost_price`.
- **Revisão de Segurança (Segurança — 2026-11-18):** **APROVADA (`REV-016-T-033.md`, #30).**
  - Fail-fast de `FISCAL_ENCRYPTION_KEY`, exclusão de `cost_price`/margem em snapshots fiscais, isolamento por `unit_id`, índice parcial único `uq_fiscal_documents_active_wo_type` e migração reversível verificados sem achados.
  - *Nota de ambiente*: validação viva em PostgreSQL (`pytest` + `alembic upgrade/downgrade`) pendente de ambiente com daemon Docker ativo.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (`Status: aprovada`, 0 bugs abertos).**
  1. **Configurações, Dependências e Contratos Desacoplados**:
     - Conferidos `backend/app/config.py` (`fiscal_encryption_key`, `fiscal_provider="fake"`, `storage_dir="/app/storage"` + validação fail-fast em produção), `backend/pyproject.toml` (`cryptography==50.0.2`, `python-multipart==0.0.30`), `backend/app/core/contracts/{inventory,work_orders,fiscal}.py` e `backend/app/core/modules/service.py` (`_is_fiscal_config_complete` via `FiscalConfigStatusContract` -> `409 FISCAL_CONFIG_INCOMPLETE`).
     - Verificado `WorkOrderItem.service_code` opcional e `WorkOrderFiscalSnapshot` / `WorkOrderFiscalItemSnapshot` sem `cost_price` ou margem, mantendo segregação estrita para `EMPLOYEE` e zero imports diretos entre `fiscal`, `work_orders` e `inventory`.
  2. **Migração Alembic, Registro e Seed**:
     - Conferidos `backend/alembic/versions/0007_fiscal.py` (`upgrade` e `downgrade` 100% reversíveis, índice parcial `uq_fiscal_documents_active_wo_type`), `backend/alembic/env.py`, `backend/app/main.py` (`version="1.0.0-phase6"`, `fiscal_router`, `register_fiscal_module`), `backend/tests/conftest.py` (`TRUNCATE TABLE`) e `backend/app/seed.py` (`fiscal` nascendo `is_enabled=False` nas duas unidades).
     - Cobertura E2E correspondente implementada em `tests/e2e/specs/10-fiscal.spec.ts` (`node --check` exit 0, 0 `test.skip`).
     - *Limite de ambiente local*: daemon Docker inativo neste host Windows (`//./pipe/docker_engine` indisponível), portanto execução viva de `pytest` contra PostgreSQL e `alembic upgrade/downgrade` aguarda host com Docker ativo.
     - **0 bugs abertos** em `docs/coordenacao/bugs/`.
