# T-004 — Backend: Clientes, Veículos Compartilhados e Seed (Fase 1)
- Responsável: backend
- Fase: 1
- Status: concluida
- Depende de: T-003
- Revisão de segurança: sim

## Descrição
Implementar os cadastros compartilhados de clientes (`clients`) e veículos (`vehicles`) e o script de seed idempotente para as duas unidades (`borracharia` e `mecanica_motos`).

1. Migração Alembic reversível para `clients` (com `credit_limit NUMERIC(12,2)`) e `vehicles` (com `license_plate` normalizada única e `vehicle_type` cobrindo `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`).
2. Rotas de Clientes (`app/core/clients/`):
   - `GET /api/v1/clients`: busca paginada com filtro `q` pesquisando por nome, apelido, telefone, CPF/CNPJ e também por placa de veículo vinculado.
   - `POST /api/v1/clients`, `GET /api/v1/clients/{client_id}`, `PATCH /api/v1/clients/{client_id}`.
   - Regra de perfil: `EMPLOYEE` não pode definir ou alterar `credit_limit` (`403 Forbidden`), nem receber `credit_limit` caso restrito pelo schema (`credit_limit = None` / omitido para `EMPLOYEE`).
   - Registro em `audit_logs` nas criações e alterações relevantes.
3. Rotas de Veículos (`app/core/vehicles/`):
   - `GET /api/v1/vehicles`: busca paginada com `q` (placa, marca, modelo, nome do cliente), `client_id` e `vehicle_type`.
   - `POST /api/v1/vehicles`, `GET /api/v1/vehicles/{vehicle_id}`, `PATCH /api/v1/vehicles/{vehicle_id}`.
   - Normalização automática da placa (sem espaços/hífen, maiúscula) e validação de duplicidade (`409 Conflict`).
4. Seed idempotente (`app/seed.py`):
   - Garante as duas unidades (`borracharia` e `mecanica_motos`).
   - Garante formas de pagamento padrão (`pix` -> "Pix", `fiado` -> "Fiado").
   - Garante estado inicial dos 10 módulos em `unit_modules` para cada unidade (1 a 9 ligados, `fiscal` desligado).
   - Cria usuários de demonstração fictícios (ex.: dois donos e funcionários por unidade, com senhas configuradas apenas para dev/seed via variável/padrão de dev documentado, nunca em produção sem troca).
   - Cria clientes e veículos fictícios (carros, motos, caminhão/ônibus, trator agrícola) compartilhados entre as unidades.

## Critérios de aceite
- Contratos de `/api/v1/clients` e `/api/v1/vehicles` em `docs/api/openapi.yaml` integralmente cumpridos.
- `credit_limit` manipulado estritamente em `Decimal` (`NUMERIC(12,2)`), nunca `float`.
- Funcionário (`EMPLOYEE`) bloqueado de alterar `credit_limit` (`403`) e não recebe valor de `credit_limit` nas respostas se restrito.
- Clientes e veículos são visíveis e buscáveis a partir de qualquer uma das duas unidades.
- `app/seed.py` é idempotente (pode rodar várias vezes sem duplicar registros) e utiliza apenas dados fictícios.
- Testes `pytest` em PostgreSQL real cobrindo CRUD, busca por placa/nome, validação de placa duplicada, restrição de perfil e idempotência do seed.

## Notas de entrega
- **Migração Alembic**: `backend/alembic/versions/0002_clients_and_vehicles.py` criando `clients` (com `credit_limit NUMERIC(12,2)`, check `>= 0` e índice único parcial em `cpf_cnpj` não nulo) e `vehicles` (placa normalizada única e `vehicle_type` cobrindo `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`), validada com `upgrade head`, `downgrade base` e `upgrade head`.
- **Rotas implementadas**:
  - `GET /api/v1/clients`, `POST /api/v1/clients`, `GET /api/v1/clients/{client_id}`, `PATCH /api/v1/clients/{client_id}` (busca `q` por nome, apelido, telefone, CPF/CNPJ e placa de veículo vinculado; `EMPLOYEE` bloqueado de definir/alterar `credit_limit` com `403` e recebe `credit_limit = null`).
  - `GET /api/v1/vehicles`, `POST /api/v1/vehicles`, `GET /api/v1/vehicles/{vehicle_id}`, `PATCH /api/v1/vehicles/{vehicle_id}` (normalização automática da placa, validação de duplicidade `409 Conflict`, filtros `q`, `client_id` e `vehicle_type`).
- **Seed idempotente**: `backend/app/seed.py` (`python -m app.seed`), criando unidades `borracharia` e `mecanica_motos`, formas de pagamento `pix` e `fiado`, estado inicial dos 10 módulos (`fiscal` desligado), usuários fictícios (`dono1`, `dono2`, `func_borracharia`, `func_motos`, usando `SEED_DEFAULT_PASSWORD`) e clientes/veículos fictícios compartilhados.
- **Testes**: `backend/tests/test_clients_vehicles_and_seed.py` — suíte completa com 14 testes passando contra PostgreSQL 16 (`pytest -v`).
- **Hardening pós-revisão (`REV-003`)**:
  - `backend/app/core/utils.py`: helper compartilhado `escape_like` escapando `\`, `%` e `_` usado com `.ilike(..., escape="\\")` em `clients/routes.py` e `vehicles/routes.py`.
  - `backend/app/core/vehicles/routes.py`: substituído `assert client is not None` por `AppException` explícita (`404 CLIENT_NOT_FOUND`).
- **Como rodar**:
  ```sh
  cd backend
  alembic upgrade head
  python -m app.seed
  pytest -v
  ```

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15): APROVADA.**
  - Migração `backend/alembic/versions/0002_clients_and_vehicles.py` reversível com `credit_limit NUMERIC(12,2)` (manipulado estritamente em `Decimal`, sem `float`), índice único parcial em `cpf_cnpj` não nulo e placa normalizada única.
  - Rotas `/api/v1/clients` e `/api/v1/vehicles` aderentes ao `docs/api/openapi.yaml`, com busca `q` incluindo placa de veículo vinculado e normalização/duplicidade (`409`) de placa e CPF/CNPJ.
  - Restrição estrita para perfil `EMPLOYEE` (`403` ao tentar definir/alterar `credit_limit` e omissão/`null` do campo nas respostas).
  - `backend/app/seed.py` idempotente com dados exclusivamente fictícios para as duas unidades (`borracharia` e `mecanica_motos`), e suíte completa (11 testes pytest) passando contra PostgreSQL 16.
- **Revisão de Segurança (seguranca — 2026-11-15): APROVADO COM RESSALVAS (baixa severidade, não bloqueante)** — Relatório em `docs/coordenacao/revisoes/REV-003-T-004.md` (ressalvas baixas: escapar curingas `%` e `_` no termo `q` do `.ilike` em `clients/routes.py` e `vehicles/routes.py`; substituir `assert client is not None` por verificação explícita em `vehicles/routes.py`).
- **Verificação Pós-Hardening (Tech Lead — 2026-11-15):** Confirmada aplicação do helper compartilhado `escape_like` em `backend/app/core/utils.py` + `escape="\\"` em `clients/routes.py` e `vehicles/routes.py`, e substituição do `assert` por `AppException(404, "CLIENT_NOT_FOUND")` em `vehicles/routes.py`, com suíte expandida (**14 passed** reportados pelo `backend` contra PostgreSQL 16). Mantida em `em-teste`.
- **Reverificação de Segurança (`seguranca` — 2026-11-15): APROVADO** — Ressalvas resolvidas em `docs/coordenacao/revisoes/REV-003-T-004.md` e consolidada em `docs/coordenacao/revisoes/REV-004-fase-1.md`.

## Teste
- **Resultado: APROVADA** (`testes` — 2026-11-15)
- **O que foi testado e verificado:**
  1. Aderência às rotas `/api/v1/clients`, `/api/v1/clients/{client_id}`, `/api/v1/vehicles` e `/api/v1/vehicles/{vehicle_id}` do `docs/api/openapi.yaml`.
  2. Cadastro compartilhado entre `borracharia` e `mecanica_motos`, busca unificada `q` por nome, apelido, telefone, CPF/CNPJ e placa de veículo vinculado (com escape de curingas `%` e `_` em `ILIKE`, conforme `REV-003-T-004`).
  3. Manipulação de `credit_limit` estritamente em `Decimal` (`NUMERIC(12,2)`), serializado como string com duas casas (`"450.50"`), oculto (`null`) para `EMPLOYEE` e bloqueado com `403` caso `EMPLOYEE` tente definir ou alterar `credit_limit`.
  4. Normalização automática de placas (maiúsculas, sem hífen/espaços) e bloqueio de duplicidade de placa e CPF/CNPJ com `409 Conflict`.
  5. Idempotência de `backend/app/seed.py` criando as 2 unidades, formas de pagamento (`pix`, `fiado`), 10 módulos por unidade (`fiscal` desligado), 4 usuários fictícios (`dono1`, `dono2`, `func_borracharia`, `func_motos`), 3 clientes e 4 veículos fictícios (`CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`).
- **Cobertura automatizada:**
  - Backend (`pytest` em PostgreSQL 16): `backend/tests/test_clients_vehicles_and_seed.py` (incluindo `test_clients_crud_permissions_and_plate_search`, `test_seed_is_idempotent` e `test_search_escapes_like_wildcards`).
  - E2E (`Playwright` mobile Android/iPhone): `tests/e2e/specs/02-units-permissions.spec.ts` e `tests/e2e/specs/04-clients-vehicles.spec.ts`.
- **Bugs abertos:** Nenhum.
