# T-003 — Backend: Núcleo, Autenticação, Unidades, Usuários e Registro de Módulos
- Responsável: backend
- Fase: 1
- Status: concluida
- Depende de: Nenhuma
- Revisão de segurança: sim

## Descrição
Implementar a fundação do backend em `backend/` (FastAPI, SQLAlchemy, Alembic, PostgreSQL) seguindo exatamente `docs/ARQUITETURA.md` e `docs/api/openapi.yaml`:

1. Configuração base (`pyproject.toml`, `app/config.py`, `app/database.py`, `app/main.py`, `app/core/exceptions.py`), tratamento padronizado de `ErrorResponse` em português e `GET /api/v1/health`.
2. Migração Alembic inicial reversível criando `units`, `users`, `refresh_tokens`, `unit_modules`, `payment_methods` e `audit_logs`.
3. Autenticação e sessão (`app/core/auth/`):
   - Hash de senha forte (Argon2id/bcrypt via passlib/pwdlib).
   - Access Token JWT + Refresh Token opaco armazenado em hash SHA-256 na tabela `refresh_tokens`, com rotação e detecção de reuso.
   - Bloqueio temporário após falhas consecutivas (`429 Too Many Requests`).
   - Rotas `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
4. Unidades e Registro Central de Módulos (`app/core/units/`, `app/core/modules/`):
   - Catálogo oficial dos 10 módulos (`inventory`..`fiscal`) com dependências e flag `owner_only`.
   - `GET /api/v1/units`, `GET /api/v1/units/{unit_id}`.
   - `GET /api/v1/units/{unit_id}/modules` (filtrando `owner_only` e módulos desligados quando o usuário for `EMPLOYEE`).
   - `PATCH /api/v1/units/{unit_id}/modules/{module_code}` (somente `OWNER`, validando dependências ativas com `409 Conflict` ao desligar, dependências desligadas com `409 Conflict` ao ligar, e bloqueio ao ligar `fiscal` sem configuração completa; registro em `audit_logs`).
   - Dependências FastAPI reutilizáveis: `get_current_user`, `require_owner`, `require_unit_access`, `require_module_enabled(module_code)` retornando `403 Forbidden` (`MODULE_DISABLED`) quando desligado.
5. Usuários e Formas de Pagamento (`app/core/users/`, `app/core/payment_methods/`):
   - `GET/POST /api/v1/users`, `GET/PATCH /api/v1/users/{user_id}` (somente `OWNER`; validação de `EMPLOYEE` vinculado a `unit_id`).
   - `GET/POST /api/v1/payment-methods` (`POST` somente `OWNER`).
6. Barramento de eventos interno (`app/core/events/bus.py`) e contratos base (`app/core/contracts/`) rodando na mesma sessão SQLAlchemy.

## Critérios de aceite
- Todas as rotas implementam exatamente o contrato em `docs/api/openapi.yaml` (códigos HTTP, campos e `ErrorResponse` em pt-BR).
- Funcionário (`EMPLOYEE`) não acessa outra unidade (`403`), não acessa `/users`, não altera módulos (`403`), nem vê módulos `owner_only` ou desligados.
- Desligar um módulo com dependente ativo retorna `409 Conflict` com mensagem clara citando os dependentes; ligar módulo com dependência desligada retorna `409 Conflict`.
- `require_module_enabled` retorna `403` (`code: "MODULE_DISABLED"`) quando o módulo está desligado para a unidade.
- Migração Alembic é aplicável e reversível (`upgrade` e `downgrade`).
- Suíte `pytest` rodando contra PostgreSQL real cobrindo autenticação, rotação/revogação de refresh token, bloqueio por tentativas, permissões de perfil/unidade, liga/desliga de módulos com dependências e criação de usuários/pagamentos.

## Notas de entrega
- **Estrutura base**: `backend/pyproject.toml`, `backend/alembic.ini`, `backend/alembic/env.py`, `backend/app/config.py`, `backend/app/database.py`, `backend/app/main.py`, `backend/app/core/exceptions.py`, `backend/app/core/events/bus.py`, `backend/app/core/contracts/__init__.py`, `backend/app/core/audit/`.
- **Migração Alembic**: `backend/alembic/versions/0001_initial_core.py` criando `units`, `users`, `refresh_tokens`, `unit_modules`, `payment_methods` e `audit_logs` (validada com `alembic upgrade head`, `alembic downgrade base` e `alembic upgrade head`).
- **Rotas implementadas**:
  - `GET /api/v1/health`
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
  - `GET /api/v1/units`, `GET /api/v1/units/{unit_id}`
  - `GET /api/v1/units/{unit_id}/modules`, `PATCH /api/v1/units/{unit_id}/modules/{module_code}`
  - `GET /api/v1/users`, `POST /api/v1/users`, `GET /api/v1/users/{user_id}`, `PATCH /api/v1/users/{user_id}`
  - `GET /api/v1/payment-methods`, `POST /api/v1/payment-methods`
- **Dependências de autorização**: `get_current_user`, `require_owner`, `require_unit_access`, `require_module_enabled(module_code)`.
- **Testes**: `backend/tests/test_health.py`, `test_auth.py`, `test_units_and_modules.py`, `test_users_and_payment_methods.py` — suíte completa com 14 testes executados e aprovados contra PostgreSQL 16 (`pytest -v`).
- **Hardening pós-revisão (`REV-002`)**:
  - `backend/app/core/auth/service.py`: `verify_password` executado antes da checagem de conta inativa (`INACTIVE_USER`), evitando enumeração sem senha.
  - `backend/app/config.py`: validador `@model_validator` em `Settings` rejeitando `JWT_SECRET_KEY` padrão de dev ou `< 32` caracteres quando `APP_ENV=production`.
- **Como rodar**:
  ```sh
  cd backend
  pip install -e ".[dev]"
  alembic upgrade head
  pytest -v
  ```
- **Variáveis de ambiente esperadas**: `APP_ENV`, `TZ`, `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCKOUT_MINUTES`, `CORS_ORIGINS`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15): APROVADA.**
  - Implementação fiel ao contrato `docs/api/openapi.yaml` e à arquitetura `docs/ARQUITETURA.md` (`ErrorResponse` padronizado em `pt-BR`, `GET /api/v1/health`, rotas de auth, units, modules, users e payment-methods).
  - Migração `backend/alembic/versions/0001_initial_core.py` reversível (`upgrade`/`downgrade` validados).
  - Autenticação JWT + refresh token opaco em hash SHA-256 com rotação, detecção de reuso (revogação em cascata), revogação ao desativar usuário e bloqueio `429` após tentativas falhas.
  - Dependências `get_current_user`, `require_owner`, `require_unit_access` e `require_module_enabled` (`403 MODULE_DISABLED`), além de validação das dependências entre os 10 módulos (`409 MODULE_HAS_ACTIVE_DEPENDENTS`, `409 MODULE_DEPENDENCY_DISABLED`, `409 FISCAL_CONFIG_INCOMPLETE`) e ocultação de módulos `owner_only`/desligados para `EMPLOYEE`.
  - EventBus interno, contratos base e 9 testes pytest passando contra PostgreSQL 16.
- **Revisão de Segurança (seguranca — 2026-11-15): APROVADO COM RESSALVAS (baixa severidade, não bloqueante)** — Relatório em `docs/coordenacao/revisoes/REV-002-T-003.md` (ressalvas baixas: executar `verify_password`/`verify_dummy_password` antes de retornar erro para usuário inativo em `auth/service.py`; validar em `Settings` que `jwt_secret_key` não use o default de dev quando `app_env == "production"`).
- **Verificação Pós-Hardening (Tech Lead — 2026-11-15):** Confirmada aplicação das duas correções em `backend/app/core/auth/service.py` (`verify_password` antes da checagem `is_active`) e `backend/app/config.py` (`@model_validator` `validate_production_secrets`), com suíte expandida e passando (**14 passed** reportados pelo `backend` contra PostgreSQL 16). Mantida em `em-teste`.
- **Reverificação de Segurança (`seguranca` — 2026-11-15): APROVADO** — Ressalvas resolvidas em `docs/coordenacao/revisoes/REV-002-T-003.md` e consolidada em `docs/coordenacao/revisoes/REV-004-fase-1.md`.

## Teste
- **Resultado: APROVADA** (`testes` — 2026-11-15)
- **O que foi testado e verificado:**
  1. Aderência integral ao contrato `docs/api/openapi.yaml` para `/api/v1/health`, `/api/v1/auth/{login,refresh,logout,me}`, `/api/v1/units`, `/api/v1/units/{unit_id}`, `/api/v1/units/{unit_id}/modules`, `/api/v1/units/{unit_id}/modules/{module_code}`, `/api/v1/users`, `/api/v1/users/{user_id}` e `/api/v1/payment-methods`, incluindo formato padronizado `ErrorResponse` em `pt-BR`.
  2. Autenticação JWT + refresh token opaco em SHA-256 com rotação, detecção de reuso com revogação de todas as sessões ativas, bloqueio `429 Too Many Requests` (`ACCOUNT_LOCKED`) após 5 falhas consecutivas, verificação de hash antes de erro de usuário inativo e validação de `JWT_SECRET_KEY` forte em produção (`REV-002-T-003`).
  3. Regras de permissão por perfil e unidade (`OWNER` vs `EMPLOYEE`): funcionário restrito à própria unidade (`403` na outra unidade), bloqueado em `/users` e `PATCH .../modules/...` (`403`), e sem receber módulos `owner_only` (`cash_register`, `reports`) ou desligados (`fiscal`).
  4. Grafo de dependências dos 10 módulos canônicos: `409 MODULE_HAS_ACTIVE_DEPENDENTS` ao tentar desligar módulo com dependentes ativos, `409 MODULE_DEPENDENCY_DISABLED` ao ligar módulo com dependência desligada, `409 FISCAL_CONFIG_INCOMPLETE` para `fiscal` e `403 MODULE_DISABLED` via `require_module_enabled`.
- **Cobertura automatizada:**
  - Backend (`pytest` em PostgreSQL 16): `backend/tests/test_health.py`, `test_auth.py` (6 testes), `test_units_and_modules.py` (2 testes), `test_users_and_payment_methods.py` (2 testes).
  - E2E (`Playwright` mobile Android/iPhone): `tests/e2e/specs/01-auth-session.spec.ts`, `tests/e2e/specs/02-units-permissions.spec.ts` e `tests/e2e/specs/03-modules-registry.spec.ts`.
- **Bugs abertos:** Nenhum.
