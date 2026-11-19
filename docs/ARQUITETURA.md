# Arquitetura do Sistema — Borracharia e Mecânica de Motos

Este documento define a arquitetura técnica, a organização de pastas, o registro central de módulos, os contratos de comunicação interna, o modelo de dados inicial e o padrão de autorização do sistema. Todas as sessões devem segui-lo integralmente.

---

## 1. Visão Geral e Princípios

O sistema adota uma arquitetura **Núcleo + Módulos Independentes**, projetada exclusivamente para duas unidades operacionais no mesmo local físico:

| `slug` | Nome de exibição | Atuação |
|---|---|---|
| `borracharia` | Borracharia | Carros, motos, caminhões/ônibus e tratores/agrícolas |
| `mecanica_motos` | Mecânica de Motos | Serviços e peças para motocicletas |

### Separação por unidade vs. cadastros compartilhados
- **Compartilhados (Núcleo):** usuários (`users`), unidades (`units`), clientes (`clients`), veículos (`vehicles`), formas de pagamento (`payment_methods`) e definições do registro de módulos.
- **Separados por unidade (`unit_id` obrigatório):** configuração ativa de módulos (`unit_modules`), estoque, orçamentos, ordens de serviço, caixa diário, fiado/contas a receber, agendamento, recibos, relatórios, modelos de WhatsApp, auditoria operacional e notas fiscais.

### Padrões obrigatórios
- **Idioma:** código-fonte, nomes de tabelas, colunas, enums, eventos e rotas da API em **inglês**; interface do usuário, mensagens de erro da API e documentação em **português do Brasil (`pt-BR`)**.
- **Valores monetários:** `NUMERIC(12,2)` no PostgreSQL, `Decimal` no Python (nunca `float`) e serializados na API JSON como strings decimais com duas casas (ex.: `"150.00"`).
- **Datas e horários:** armazenados em UTC (`TIMESTAMPTZ` no PostgreSQL) e convertidos na exibição para o fuso `America/Sao_Paulo` no formato `dd/mm/aaaa` (e `dd/mm/aaaa HH:mm` quando houver hora).
- **Auditorias e transações:** operações financeiras e de estoque executam em transação única com bloqueio pessimista (`SELECT ... FOR UPDATE`) quando aplicável e registro obrigatório em `audit_logs` (quem, quando, unidade e o quê).

---

## 2. Estrutura de Pastas do Backend (`backend/`)

```text
backend/
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/                  # Migrações do núcleo e dos módulos (reversíveis)
├── alembic.ini
├── pyproject.toml                 # Dependências fixadas e configuração pytest
├── app/
│   ├── __init__.py
│   ├── main.py                    # Inicialização FastAPI, registro de rotas do núcleo e módulos
│   ├── config.py                  # Settings (lido de variáveis de ambiente; sem segredos no código)
│   ├── database.py                # Engine SQLAlchemy, SessionLocal, Base declarativa
│   ├── seed.py                    # Dados fictícios idempotentes para as duas unidades
│   ├── core/
│   │   ├── __init__.py
│   │   ├── exceptions.py          # Exceções de domínio e handlers para ErrorResponse
│   │   ├── auth/                  # Login, refresh token rotativo, logout, bloqueio de tentativas, JWT
│   │   ├── users/                 # CRUD de usuários e perfis (OWNER / EMPLOYEE)
│   │   ├── units/                 # Consulta às duas unidades
│   │   ├── clients/               # Cadastro compartilhado de clientes e busca rápida
│   │   ├── vehicles/              # Cadastro compartilhado de veículos e busca por placa
│   │   ├── payment_methods/       # Cadastro extensível de formas de pagamento (Pix, Fiado, etc.)
│   │   ├── modules/               # Registro central de módulos, grafo de dependências e enable/disable
│   │   ├── audit/                 # Serviço central de auditoria (`audit_logs`)
│   │   ├── events/
│   │   │   ├── __init__.py
│   │   │   └── bus.py             # EventBus síncrono dentro da mesma transação SQLAlchemy
│   │   └── contracts/             # Interfaces abstratas (Protocols/DTOs) para comunicação entre módulos
│   │       └── __init__.py
│   └── modules/
│       └── <module_code>/         # Um diretório isolado por módulo
│           ├── __init__.py
│           ├── manifest.py        # Declaração de código, dependências, rotas, eventos inscritos
│           ├── models.py          # Modelos SQLAlchemy do módulo
│           ├── schemas.py         # Schemas Pydantic (separando visão OWNER vs EMPLOYEE)
│           ├── service.py         # Regras de negócio e implementação de contratos
│           ├── routes.py          # Rotas FastAPI protegidas por auth + perfil + unidade + módulo ativo
│           └── tests/             # Testes pytest específicos do módulo
└── tests/                         # Testes pytest do núcleo e testes de integração de módulos
    ├── conftest.py                # Fixtures contra PostgreSQL real em container
    └── ...
```

---

## 3. Estrutura de Pastas do Frontend (`frontend/`)

```text
frontend/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts                 # Inclui configuração do vite-plugin-pwa
├── tailwind.config.ts             # Tokens exportados do design system (UX)
├── public/
│   └── icons/                     # Ícones PWA (Android / iOS)
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── api/
    │   ├── client.ts              # Fetch/Axios wrapper com refresh token automático e tratamento offline
    │   └── schema.d.ts            # Tipos TypeScript gerados a partir de docs/api/openapi.yaml
    ├── design-system/             # Componentes base definidos em docs/design/design-system.md
    ├── core/
    │   ├── auth/                  # Contexto de sessão, login, renovação de token e guardas de rota
    │   ├── units/                 # Seletor/contexto da unidade ativa e consulta de módulos habilitados
    │   ├── layout/                # Shell mobile-first, menu dinâmico e barra de navegação
    │   ├── settings/              # Configurações > Módulos (liga/desliga por unidade) e Usuários
    │   ├── clients/               # Telas compartilhadas de clientes
    │   ├── vehicles/              # Telas compartilhadas de veículos
    │   └── registry/              # Registro central de módulos no frontend
    └── modules/
        └── <module_code>/         # Um diretório isolado por módulo
            ├── index.ts           # Manifesto do módulo (código, rotas, atalho Home, item de menu)
            ├── routes.tsx         # Rotas lazy/isoladas do módulo
            ├── pages/             # Telas do módulo
            └── components/        # Componentes exclusivos do módulo
```

---

## 4. Registro Central de Módulos, Dependências e Comunicação Interna

### 4.1 Catálogo oficial dos 10 módulos

| Ordem | `module_code` | Nome (pt-BR) | Fase | `depends_on` | Somente `OWNER`? | Estado inicial (ambas unidades) |
|---|---|---|---|---|---|---|
| 1 | `inventory` | Estoque | 2 | `[]` | Não (funcionário consulta sem custo/margem) | Ligado |
| 2 | `work_orders` | Ordens de Serviço | 3 | `["inventory"]` | Não | Ligado |
| 3 | `quotes` | Orçamentos | 3 | `["inventory", "work_orders"]` | Não | Ligado |
| 4 | `whatsapp` | WhatsApp | 3 | `["work_orders"]` | Não | Ligado |
| 5 | `cash_register` | Caixa Diário | 4 | `[]` | Sim | Ligado |
| 6 | `receivables` | Fiado | 4 | `["work_orders", "cash_register"]` | Não (liberação de limite e visão financeira conforme regra) | Ligado |
| 7 | `receipts` | Recibos | 4 | `["work_orders"]` | Não | Ligado |
| 8 | `reports` | Relatórios | 4 | `["inventory", "work_orders", "cash_register", "receivables"]` | Sim | Ligado |
| 9 | `scheduling` | Agendamento | 5 | `[]` | Não | Ligado |
| 10 | `fiscal` | Nota Fiscal | 6 | `["inventory", "work_orders"]` | Não (configuração fiscal só `OWNER`) | **Desligado** |

> **Observação sobre a Fase 1:** O registro central já conhece o catálogo completo dos módulos (com metadados e dependências), permitindo testar a tela "Configurações > Módulos", a validação de dependências (`409 Conflict`) e a preservação de estado por unidade desde a Fase 1. À medida que cada fase implementa suas rotas, o módulo passa a expor endpoints protegidos pela dependência de módulo habilitado.

### 4.2 Regras para ligar e desligar módulos por unidade
1. **Desligar um módulo (`is_enabled = false`):**
   - O backend verifica todos os módulos com `is_enabled = true` na mesma unidade que listam o módulo alvo em `depends_on`.
   - Se houver ao menos um dependente ativo, a API bloqueia a alteração e retorna **`409 Conflict`** com `code: "MODULE_HAS_ACTIVE_DEPENDENTS"` e mensagem clara em português citando os módulos dependentes (ex.: `"Não é possível desligar Estoque porque Ordens de Serviço e Orçamentos dependem dele e estão ativos nesta unidade."`).
   - Quando permitido, altera `unit_modules.is_enabled = false` e registra em `audit_logs`. Todos os dados do módulo permanecem intactos no banco.
2. **Ligar um módulo (`is_enabled = true`):**
   - O backend verifica se todas as dependências em `depends_on` já estão com `is_enabled = true` na mesma unidade. Se alguma estiver desligada, retorna **`409 Conflict`** (`code: "MODULE_DEPENDENCY_DISABLED"`) informando quais módulos precisam ser ligados primeiro.
   - Regra especial do módulo `fiscal`: só pode ser ligado se a configuração fiscal da unidade estiver completa e validada (iniciando sempre em homologação).
3. **Execução com módulo desligado:**
   - **Frontend:** o módulo desaparece do menu lateral/inferior, dos atalhos da tela inicial e das rotas acessíveis para aquela unidade.
   - **Backend:** toda rota pertencente ao módulo verifica o estado em `unit_modules` para a unidade solicitada. Se `is_enabled == false`, responde **`403 Forbidden`** (`code: "MODULE_DISABLED"`, `"Módulo desabilitado para esta unidade."`).

### 4.3 Comunicação entre módulos (Zero acoplamento direto)
- **Proibição estrita:** código em `backend/app/modules/X/` **nunca** importa arquivos de `backend/app/modules/Y/` (nem no frontend `src/modules/X/` importa `src/modules/Y/`).
- **Contratos de serviço (`backend/app/core/contracts/`):** quando um módulo precisa consultar dados ou acionar operação síncrona de outro (ex.: `fiscal` ler itens de `work_orders` ou dados fiscais de `inventory`), o núcleo define uma `Protocol`/interface abstrata e registra o provedor no boot da aplicação (somente se o módulo provedor estiver disponível).
- **Barramento de eventos interno (`backend/app/core/events/bus.py`):**
  - Executa **dentro da mesma sessão/transação SQLAlchemy** (`db: Session`) da operação original. Se um assinante falhar, toda a transação sofre rollback garantindo atomicidade entre OS, Estoque, Caixa e Fiado.
  - Assinantes verificam se o módulo assinante está ativo na `unit_id` do evento antes de executar efeitos colaterais (ou o próprio `EventBus` respeita módulos habilitados conforme o caso de uso).
  - **Eventos canônicos planejados:**
    - `work_order.completed` → payload inclui `unit_id`, `work_order_id`, `client_id`, `payment_method_code`, `items`, `total_amount`, `actor_user_id`. Assinado por `inventory` (baixa de estoque), `cash_register` (entrada se pagamento à vista/Pix) e `receivables` (lançamento de fiado se pagamento for fiado).
    - `work_order.canceled` → estorno de reserva/baixa quando aplicável.
    - `receivable.payment_received` → assinado por `cash_register` para lançar a entrada do recebimento no caixa da unidade no dia do pagamento.

---

## 5. Modelo de Dados Inicial (Fase 1 — Núcleo)

Todas as chaves primárias utilizam `UUID` gerado no banco/aplicação (`uuid4`). Timestamps usam `TIMESTAMPTZ` (UTC).

### 5.1 `units`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador da unidade |
| `slug` | `VARCHAR(50)` | UNIQUE, NOT NULL | `borracharia` ou `mecanica_motos` |
| `name` | `VARCHAR(120)` | NOT NULL | Nome de exibição (`Borracharia`, `Mecânica de Motos`) |
| `phone` | `VARCHAR(30)` | NULL | Telefone principal da unidade |
| `address` | `VARCHAR(255)` | NULL | Endereço da unidade |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Status ativo |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Atualização (UTC) |

### 5.2 `users`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do usuário |
| `username` | `VARCHAR(60)` | UNIQUE, NOT NULL | Login único (minúsculas, sem espaços) |
| `full_name` | `VARCHAR(150)` | NOT NULL | Nome completo |
| `password_hash` | `VARCHAR(255)` | NOT NULL | Hash forte (Argon2id ou bcrypt) |
| `role` | `VARCHAR(20)` | NOT NULL | `OWNER` ou `EMPLOYEE` |
| `unit_id` | `UUID` | FK `units.id`, NULL | Obrigatório quando `role = EMPLOYEE`; opcional (`NULL`) quando `OWNER` |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Usuário ativo |
| `failed_login_attempts` | `INTEGER` | NOT NULL, DEFAULT 0 | Contador de falhas consecutivas de login |
| `locked_until` | `TIMESTAMPTZ` | NULL | Bloqueio temporário por excesso de tentativas |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Atualização (UTC) |

> **Regra de integridade:** `CHECK ((role = 'OWNER') OR (role = 'EMPLOYEE' AND unit_id IS NOT NULL))`.

### 5.3 `refresh_tokens`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do token |
| `user_id` | `UUID` | FK `users.id`, NOT NULL, INDEX | Dono da sessão |
| `token_hash` | `VARCHAR(128)` | UNIQUE, NOT NULL | Hash SHA-256 do refresh token opaco |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | Expiração (sessão longa, ex.: 30 dias) |
| `revoked_at` | `TIMESTAMPTZ` | NULL | Preenchido no logout, rotação ou desativação |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Emissão (UTC) |
| `user_agent` | `VARCHAR(255)` | NULL | Dispositivo de origem |
| `ip_address` | `VARCHAR(64)` | NULL | IP de origem |

### 5.4 `unit_modules`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador |
| `unit_id` | `UUID` | FK `units.id`, NOT NULL | Unidade |
| `module_code` | `VARCHAR(50)` | NOT NULL | Código canônico do módulo |
| `is_enabled` | `BOOLEAN` | NOT NULL | Estado ligado/desligado na unidade |
| `config_json` | `JSONB` | NOT NULL, DEFAULT `'{}'` | Configurações específicas do módulo na unidade |
| `updated_by` | `UUID` | FK `users.id`, NULL | Último usuário que alterou |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Última alteração (UTC) |

> **Constraint:** `UNIQUE (unit_id, module_code)`.

### 5.5 `clients`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do cliente (compartilhado) |
| `full_name` | `VARCHAR(150)` | NOT NULL, INDEX | Nome completo |
| `nickname` | `VARCHAR(100)` | NULL, INDEX | Apelido / nome fantasia |
| `phone` | `VARCHAR(30)` | NOT NULL, INDEX | WhatsApp / telefone |
| `cpf_cnpj` | `VARCHAR(20)` | NULL, UNIQUE (parcial se não nulo) | CPF ou CNPJ normalizado (apenas dígitos) |
| `notes` | `TEXT` | NULL | Observações gerais |
| `credit_limit` | `NUMERIC(12,2)` | NOT NULL, DEFAULT `0.00` | Limite de fiado (`>= 0`) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Cliente ativo |
| `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário que cadastrou |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Atualização (UTC) |

### 5.6 `vehicles`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do veículo (compartilhado) |
| `client_id` | `UUID` | FK `clients.id`, NOT NULL, INDEX | Proprietário principal |
| `license_plate` | `VARCHAR(10)` | UNIQUE, NOT NULL, INDEX | Placa normalizada (sem hífen, maiúscula) |
| `vehicle_type` | `VARCHAR(20)` | NOT NULL | `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI` |
| `brand` | `VARCHAR(80)` | NOT NULL | Marca |
| `model` | `VARCHAR(100)` | NOT NULL | Modelo |
| `year` | `INTEGER` | NULL | Ano |
| `color` | `VARCHAR(40)` | NULL | Cor |
| `notes` | `TEXT` | NULL | Observações (ex.: medida de pneu habitual) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Veículo ativo |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Atualização (UTC) |

### 5.7 `payment_methods`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador |
| `code` | `VARCHAR(40)` | UNIQUE, NOT NULL | Ex.: `pix`, `fiado`, `cash`, `card` |
| `name` | `VARCHAR(80)` | NOT NULL | Nome exibido (ex.: `Pix`, `Fiado`) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Disponível para uso |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |

### 5.8 `audit_logs`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do evento |
| `unit_id` | `UUID` | FK `units.id`, NULL, INDEX | Unidade relacionada (`NULL` se ação global de núcleo) |
| `user_id` | `UUID` | FK `users.id`, NOT NULL, INDEX | Autor da ação |
| `action` | `VARCHAR(80)` | NOT NULL, INDEX | Ex.: `MODULE_TOGGLED`, `USER_CREATED`, `CLIENT_UPDATED` |
| `entity_type` | `VARCHAR(80)` | NOT NULL | Entidade afetada |
| `entity_id` | `VARCHAR(80)` | NULL | Identificador do registro |
| `details` | `JSONB` | NOT NULL, DEFAULT `'{}'` | Metadados seguros (nunca registrar senhas/tokens/credenciais) |
| `ip_address` | `VARCHAR(64)` | NULL | IP da requisição |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, INDEX | Timestamp UTC |

### 5.9 Modelo de Dados da Fase 2 (`inventory`)

Todas as tabelas do módulo `inventory` são isoladas por unidade (`unit_id` obrigatório com FK `units.id`).

#### `suppliers`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do fornecedor |
| `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade proprietária do registro |
| `name` | `VARCHAR(150)` | NOT NULL, INDEX | Nome ou razão social do fornecedor |
| `phone` | `VARCHAR(30)` | NULL | Telefone / WhatsApp |
| `cpf_cnpj` | `VARCHAR(20)` | NULL | CPF ou CNPJ normalizado (apenas dígitos) |
| `notes` | `TEXT` | NULL | Observações (condição de entrega, prazo etc.) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Fornecedor ativo |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Atualização (UTC) |

#### `products`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador do produto/pneu |
| `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade proprietária do item |
| `sku` | `VARCHAR(60)` | NULL, INDEX | Código interno / referência |
| `name` | `VARCHAR(150)` | NOT NULL, INDEX | Nome de exibição (ex.: `Pneu Pirelli 175/70 R14`, `Óleo Mobil 10W30`) |
| `category` | `VARCHAR(30)` | NOT NULL, INDEX | `TIRE`, `PART`, `ACCESSORY`, `FLUID`, `OTHER` |
| `is_tire` | `BOOLEAN` | NOT NULL, DEFAULT false | Indica se é pneu (exibe medida/marca/condição) |
| `tire_measure` | `VARCHAR(40)` | NULL, INDEX | Medida do pneu (ex.: `175/70 R14`, `90/90-18`) |
| `tire_brand` | `VARCHAR(80)` | NULL, INDEX | Marca do pneu (ex.: `Pirelli`, `Michelin`, `Levorin`) |
| `tire_model` | `VARCHAR(80)` | NULL | Modelo/desenho do pneu (ex.: `Cinturato P1`) |
| `tire_condition` | `VARCHAR(20)` | NULL | `NEW` (novo) ou `USED` (usado/remold) |
| `cost_price` | `NUMERIC(12,2)` | NOT NULL, DEFAULT `0.00` | Custo unitário (`>= 0`; oculto para `EMPLOYEE`) |
| `sale_price` | `NUMERIC(12,2)` | NOT NULL | Preço de venda unitário (`>= 0`) |
| `stock_quantity` | `INTEGER` | NOT NULL, DEFAULT `0`, `CHECK >= 0` | Saldo atual em estoque |
| `min_stock_quantity` | `INTEGER` | NOT NULL, DEFAULT `0`, `CHECK >= 0` | Limite mínimo para alerta de estoque baixo |
| `supplier_id` | `UUID` | FK `suppliers.id`, NULL | Fornecedor padrão |
| `location` | `VARCHAR(80)` | NULL | Localização física na prateleira/pátio |
| `unit_measure` | `VARCHAR(10)` | NOT NULL, DEFAULT `'UN'` | Unidade de medida (`UN`, `PC`, `LT`, `JG`, `PAR`) |
| `ncm` | `VARCHAR(10)` | NULL | Campo fiscal preparado para Fase 6 (oculto sem módulo `fiscal`) |
| `cfop` | `VARCHAR(10)` | NULL | Campo fiscal preparado para Fase 6 (oculto sem módulo `fiscal`) |
| `cest` | `VARCHAR(10)` | NULL | Campo fiscal preparado para Fase 6 (oculto sem módulo `fiscal`) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT true | Produto ativo |
| `created_by` | `UUID` | FK `users.id`, NOT NULL | Autor do cadastro |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Criação (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | Atualização (UTC) |

> **Constraint recomendada:** `UNIQUE NULLS NOT DISTINCT` / índice único parcial em `(unit_id, sku)` quando `sku IS NOT NULL`.

#### `stock_movements`
| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| `id` | `UUID` | PK | Identificador da movimentação |
| `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade |
| `product_id` | `UUID` | FK `products.id`, NOT NULL, INDEX | Produto movimentado |
| `movement_type` | `VARCHAR(30)` | NOT NULL, INDEX | `PURCHASE_ENTRY`, `MANUAL_ADJUSTMENT`, `WORK_ORDER_OUT`, `WORK_ORDER_REVERSAL` |
| `quantity_delta` | `INTEGER` | NOT NULL | Variação de saldo (`> 0` entrada/estorno, `< 0` saída/baixa) |
| `previous_quantity` | `INTEGER` | NOT NULL | Saldo imediatamente anterior |
| `new_quantity` | `INTEGER` | NOT NULL, `CHECK >= 0` | Saldo após a movimentação |
| `unit_cost` | `NUMERIC(12,2)` | NULL | Custo unitário no momento da compra/baixa (oculto para `EMPLOYEE`) |
| `supplier_id` | `UUID` | FK `suppliers.id`, NULL | Fornecedor na entrada de compra |
| `invoice_number` | `VARCHAR(60)` | NULL | Número da nota/recibo de compra |
| `reason` | `VARCHAR(255)` | NOT NULL | Motivo legível (obrigatório em ajuste manual e baixa) |
| `reference_type` | `VARCHAR(40)` | NULL | Origem (`PURCHASE`, `MANUAL`, `WORK_ORDER`, `INITIAL_STOCK`) |
| `reference_id` | `VARCHAR(80)` | NULL | Identificador externo (ex.: `work_order_id`) |
| `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário executor |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, INDEX | Timestamp UTC |

### 5.10 Contrato Interno e Eventos do Módulo `inventory`
- **Contrato de serviço (`backend/app/core/contracts/inventory.py`):**
  - `InventoryItemSnapshot`: `product_id`, `unit_id`, `name`, `sale_price`, `cost_price`, `stock_quantity`, `is_active`, `ncm`, `cfop`, `unit_measure`.
  - `InventoryServiceContract` (`Protocol` registrado em `service_registry`):
    - `get_product_snapshot(db, unit_id, product_id) -> InventoryItemSnapshot | None`
    - `deduct_for_work_order(db, unit_id, work_order_id, items, actor_user_id) -> dict[UUID, Decimal]` (executa `SELECT ... FOR UPDATE` ordenado por `product_id` contra deadlocks, valida saldo suficiente e `is_enabled` da unidade, grava `WORK_ORDER_OUT` e devolve o `cost_price` congelado por `product_id`).
    - `reverse_for_work_order(db, unit_id, work_order_id, items, actor_user_id) -> None` (executa `SELECT ... FOR UPDATE` ordenado por `product_id` e registra `WORK_ORDER_REVERSAL` dentro da mesma transação).
- **Assinatura no `event_bus`:**
  - `work_order.completed`: verifica se `inventory` está ligado na `unit_id`; se houver itens de produto no payload, aciona a baixa transacional com `SELECT ... FOR UPDATE`.
  - `work_order.canceled`: se a OS já havia baixado estoque, realiza o estorno transacional (`WORK_ORDER_REVERSAL`).

### 5.11 Módulo `work_orders` (Ordens de Serviço — Fase 3)
- **Tabela `work_orders`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador único da OS |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade operacional da OS |
  | `number` | `INTEGER` | NOT NULL | Número sequencial por unidade (`UQ(unit_id, number)`) |
  | `client_id` | `UUID` | FK `clients.id`, NOT NULL, INDEX | Cliente proprietário |
  | `vehicle_id` | `UUID` | FK `vehicles.id`, NOT NULL, INDEX | Veículo atendido |
  | `status` | `VARCHAR(30)` | NOT NULL, INDEX | `DRAFT`, `OPEN`, `IN_PROGRESS`, `WAITING_PARTS`, `COMPLETED`, `CANCELED` |
  | `description` | `TEXT` | NOT NULL | Relato do cliente / serviço solicitado |
  | `internal_notes`| `TEXT` | NULL | Observações internas da oficina |
  | `subtotal_services` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Total de mão de obra |
  | `subtotal_products` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Total de peças e pneus |
  | `discount` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Desconto aplicado |
  | `total_amount` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Total líquido da OS |
  | `opened_at` | `TIMESTAMPTZ` | NOT NULL | Data/hora de abertura |
  | `completed_at` | `TIMESTAMPTZ` | NULL | Data/hora de conclusão |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário que abriu a OS |
  | `assigned_to` | `UUID` | FK `users.id`, NULL | Técnico/mecânico atribuído |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Criação |
  | `updated_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Atualização |

- **Tabela `work_order_items`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do item |
  | `work_order_id`| `UUID` | FK `work_orders.id` ON DELETE CASCADE, NOT NULL, INDEX | OS vinculada |
  | `item_type` | `VARCHAR(20)` | NOT NULL | `SERVICE` ou `PRODUCT` |
  | `product_id` | `UUID` | FK `products.id`, NULL, INDEX | Produto do estoque (quando `PRODUCT`) |
  | `service_code` | `VARCHAR(20)` | NULL | Código municipal/LC 116 para NFS-e (quando `SERVICE`; exibido só com `fiscal` ligado) |
  | `name` | `VARCHAR(150)` | NOT NULL | Nome do serviço ou peça/pneu |
  | `quantity` | `INTEGER` | NOT NULL, `CHECK > 0` | Quantidade |
  | `unit_price` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Preço unitário cobrado do cliente |
  | `cost_price` | `NUMERIC(12,2)` | NULL | Custo unitário congelado na conclusão (oculto para `EMPLOYEE`) |
  | `total_price` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | `quantity * unit_price` |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Timestamp |

- **Tabela `work_order_checklists`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do checklist |
  | `work_order_id`| `UUID` | FK `work_orders.id` ON DELETE CASCADE, NOT NULL, UNIQUE | 1:1 com a OS |
  | `fuel_level` | `VARCHAR(20)` | NULL | `EMPTY`, `ONE_QUARTER`, `HALF`, `THREE_QUARTERS`, `FULL` |
  | `odometer` | `INTEGER` | NULL | Quilometragem registrada na entrada |
  | `notes` | `TEXT` | NULL | Avarias visíveis, arranhões, pertences |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Timestamp |

### 5.12 Módulo `quotes` (Orçamentos — Fase 3)
- **Tabela `quotes`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do orçamento |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade operacional |
  | `number` | `INTEGER` | NOT NULL | Número sequencial por unidade (`UQ(unit_id, number)`) |
  | `client_id` | `UUID` | FK `clients.id`, NOT NULL, INDEX | Cliente |
  | `vehicle_id` | `UUID` | FK `vehicles.id`, NOT NULL, INDEX | Veículo |
  | `status` | `VARCHAR(30)` | NOT NULL, INDEX | `DRAFT`, `OPEN`, `APPROVED`, `REJECTED`, `CONVERTED` |
  | `description` | `TEXT` | NOT NULL | Descrição do orçamento |
  | `subtotal_services` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Total mão de obra |
  | `subtotal_products` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Total peças/pneus |
  | `discount` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Desconto |
  | `total_amount` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Total do orçamento |
  | `valid_until` | `DATE` | NULL | Data limite de validade |
  | `converted_work_order_id` | `UUID` | FK `work_orders.id`, NULL | OS gerada na conversão |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário criador |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Timestamp |

- **Tabela `quote_items`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do item |
  | `quote_id` | `UUID` | FK `quotes.id` ON DELETE CASCADE, NOT NULL, INDEX | Orçamento |
  | `item_type` | `VARCHAR(20)` | NOT NULL | `SERVICE` ou `PRODUCT` |
  | `product_id` | `UUID` | FK `products.id`, NULL | Produto de referência |
  | `name` | `VARCHAR(150)` | NOT NULL | Descrição do item |
  | `quantity` | `INTEGER` | NOT NULL, `CHECK > 0` | Quantidade |
  | `unit_price` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Preço unitário |
  | `total_price` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Total do item |

### 5.13 Módulo `whatsapp` (Mensagens e Deep Links — Fase 3)
- Sem dependência de gateway pago na Fase 3: geração inteligente de mensagens padronizadas em texto limpo com links `https://wa.me/55{phone}?text={encoded_message}`.
- Suporta envio de:
  1. Orçamento detalhado para aprovação do cliente;
  2. Notificação de início e conclusão de OS com aviso de retirada;
  3. Resumo financeiro do serviço com chave PIX da unidade (se configurada).
- Tabela `whatsapp_messages`:
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do registro |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade |
  | `client_id` | `UUID` | FK `clients.id`, NOT NULL | Destinatário |
  | `phone` | `VARCHAR(30)` | NOT NULL | Telefone higienizado |
  | `message_type` | `VARCHAR(40)` | NOT NULL | `QUOTE_SEND`, `WORK_ORDER_STATUS`, `WORK_ORDER_READY` |
  | `reference_type` | `VARCHAR(40)` | NOT NULL | `QUOTE`, `WORK_ORDER` |
  | `reference_id` | `UUID` | NOT NULL | ID do objeto |
  | `content` | `TEXT` | NOT NULL | Texto gerado |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário emissor |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Timestamp |

### 5.14 Módulo `cash_register` (Caixa Diário — Fase 4)
- **Regras de Negócio (`DEC-009`):**
  - Todo caixa pertence estritamente a uma unidade (`unit_id`). Apenas um caixa pode estar no status `OPEN` por unidade por vez (`UQ(unit_id, status)` onde `status = 'OPEN'`).
  - Entradas (`INFLOW`): dinheiro, pix, débito, crédito, recebimento de fiado e pagamento de OS.
  - Saídas (`OUTFLOW`): sangria para cofre, despesa operacional da oficina (lanche, combustível de entrega, peças miúdas), vale de funcionário.
  - Fechamento: confere saldo esperado vs saldo contado, registrando quebra/sobra.
  - Acesso restrito: saldos totais, fechamento e sangrias são exclusivos de `OWNER`.
- **Tabela `cash_registers`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador da sessão de caixa |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade do caixa |
  | `status` | `VARCHAR(20)` | NOT NULL, default 'OPEN' | `OPEN` ou `CLOSED` |
  | `opened_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Data/hora de abertura |
  | `closed_at` | `TIMESTAMPTZ` | NULL | Data/hora de fechamento |
  | `opened_by` | `UUID` | FK `users.id`, NOT NULL | Usuário que abriu o caixa |
  | `closed_by` | `UUID` | FK `users.id`, NULL | Usuário que fechou o caixa |
  | `opening_balance` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Fundo de troco inicial |
  | `closing_balance` | `NUMERIC(12,2)` | NULL | Saldo físico contado no fechamento |
  | `total_inflows` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Total acumulado de entradas |
  | `total_outflows` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | Total acumulado de saídas |
  | `expected_balance` | `NUMERIC(12,2)` | NOT NULL, default 0.00 | `opening_balance + inflows - outflows` |
  | `difference` | `NUMERIC(12,2)` | NULL | `closing_balance - expected_balance` |
  | `notes` | `TEXT` | NULL | Justificativa de quebra/sobra ou observações |

- **Tabela `cash_movements`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador da movimentação |
  | `cash_register_id`| `UUID` | FK `cash_registers.id`, NOT NULL, INDEX | Sessão de caixa |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade |
  | `movement_type` | `VARCHAR(20)` | NOT NULL | `INFLOW` ou `OUTFLOW` |
  | `category` | `VARCHAR(40)` | NOT NULL | `SERVICE_PAYMENT`, `RECEIVABLE_PAYMENT`, `SANGRIA`, `EXPENSE`, `OTHER` |
  | `payment_method` | `VARCHAR(30)` | NOT NULL | `CASH`, `PIX`, `CREDIT_CARD`, `DEBIT_CARD`, `OTHER` |
  | `amount` | `NUMERIC(12,2)` | NOT NULL, `CHECK > 0` | Valor movimentado |
  | `description` | `VARCHAR(255)` | NOT NULL | Histórico/motivo |
  | `reference_type` | `VARCHAR(30)` | NULL | `WORK_ORDER`, `RECEIVABLE`, `EXPENSE` |
  | `reference_id` | `UUID` | NULL | ID da referência |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário lançador |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Timestamp |

### 5.15 Módulo `receivables` (Fiado / Contas a Receber — Fase 4)
- **Regras de Negócio (`DEC-009`):**
  - Venda a prazo/fiado gera um título a receber vinculado a `client_id` e `unit_id`.
  - Trava de Limite: se `saldo_devedor_atual + novo_fiado > client.credit_limit`, o lançamento é bloqueado (`409 CREDIT_LIMIT_EXCEEDED`) a menos que aprovado expressamente por um `OWNER` (`approved_by`).
  - Pagamentos parciais registrados em `receivable_payments` atualizam o `current_balance` do título e geram entrada automática no caixa aberto (`cash_register`).
- **Tabela `receivables`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do título |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Unidade credora |
  | `client_id` | `UUID` | FK `clients.id`, NOT NULL, INDEX | Cliente devedor |
  | `work_order_id` | `UUID` | FK `work_orders.id`, NULL, INDEX | OS de origem (se houver) |
  | `status` | `VARCHAR(20)` | NOT NULL, default 'PENDING' | `PENDING`, `PARTIALLY_PAID`, `PAID`, `CANCELED` |
  | `original_amount` | `NUMERIC(12,2)` | NOT NULL, `CHECK > 0` | Valor inicial do débito |
  | `current_balance` | `NUMERIC(12,2)` | NOT NULL, `CHECK >= 0` | Saldo devedor remanescente |
  | `due_date` | `DATE` | NOT NULL, INDEX | Data de vencimento |
  | `description` | `VARCHAR(255)` | NOT NULL | Descrição da dívida |
  | `approved_by` | `UUID` | FK `users.id`, NULL | Dono que liberou acima do limite |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário que registrou |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Criação |
  | `updated_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Atualização |

- **Tabela `receivable_payments`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do pagamento |
  | `receivable_id` | `UUID` | FK `receivables.id` ON DELETE CASCADE, NOT NULL, INDEX | Título |
  | `amount` | `NUMERIC(12,2)` | NOT NULL, `CHECK > 0` | Valor amortizado |
  | `payment_method` | `VARCHAR(30)` | NOT NULL | `CASH`, `PIX`, `CREDIT_CARD`, `DEBIT_CARD` |
  | `payment_date` | `DATE` | NOT NULL, default current_date | Data do pagamento |
  | `cash_movement_id`| `UUID` | FK `cash_movements.id`, NULL | Lançamento gerado no caixa |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário recebedor |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Timestamp |

### 5.16 Módulo `receipts` (Recibos — Fase 4)
- Geração de recibos térmicos (80mm) e páginas de recibo limpas em formato HTML/PDF para:
  1. Conclusão e entrega de Ordem de Serviço paga;
  2. Amortização ou quitação de débito de fiado.
- Inclui cabeçalho da unidade (razão/nome fantasia, telefone, CNPJ se houver), dados do cliente e veículo, discriminação de itens, forma de pagamento e chave Pix para conferência.

### 5.17 Módulo `reports` (Relatórios Financeiros e Operacionais — Fase 4)
- **Exclusividade:** Acesso 100% restrito a `OWNER` (`require_owner`).
- Relatórios agregados por período e unidade:
  1. **DRE da Oficina:** Faturamento bruto, custo histórico de peças (`cost_price`), despesas operacionais e lucro operacional líquido.
  2. **Ranking de Peças e Serviços:** Itens mais vendidos em quantidade e em receita.
  3. **Fiado em Aberto e Inadimplência:** Saldo total a receber, lista de clientes atrasados e dias de atraso.
  4. **Estoque Crítico:** Produtos com quantidade abaixo do estoque mínimo.

### 5.18 Contratos de Serviço e Integração Interna (Fase 4)
- `CashRegisterServiceContract`:
  - `record_inflow(unit_id, amount, payment_method, category, description, reference_type, reference_id, user_id)`
  - `record_outflow(unit_id, amount, payment_method, category, description, user_id)`
- `ReceivableServiceContract`:
  - `create_receivable(unit_id, client_id, amount, due_date, description, work_order_id, user_id)`
  - `get_client_debt(client_id)`
- **Eventos Internos**:
  - `work_order.completed`: Se forma de pagamento for à vista (dinheiro/pix/cartão), aciona `CashRegisterServiceContract.record_inflow`; se forma de pagamento for fiado, aciona `ReceivableServiceContract.create_receivable`.
  - `receivable_payment.created`: Aciona `CashRegisterServiceContract.record_inflow` na unidade correspondente.

### 5.19 Módulo `scheduling` (Agendamento de Serviços — Fase 5)
- **Regras de Negócio (`DEC-010`):**
  - Todo agendamento pertence obrigatoriamente a uma filial (`unit_id`). Funcionários (`EMPLOYEE`) operam agendamentos da própria filial; `OWNER` opera em todas.
  - Vínculo opcional de veículo: se informado `vehicle_id`, valida se `vehicle.client_id == client.id` (`400 VEHICLE_CLIENT_MISMATCH`).
  - Prevenção de conflito de horário por unidade: não permite sobreposição excessiva de agendamentos para o mesmo horário/data na unidade.
  - Status do agendamento: `SCHEDULED` (Agendado), `CONFIRMED` (Confirmado), `IN_ATTENDANCE` (Em Atendimento), `COMPLETED` (Concluído), `CANCELED` (Cancelado), `NO_SHOW` (Não compareceu).
- **Tabela `schedules`:**
  | Coluna | Tipo | Modificadores | Descrição |
  | :--- | :--- | :--- | :--- |
  | `id` | `UUID` | PK, default gen_random_uuid | Identificador do agendamento |
  | `unit_id` | `UUID` | FK `units.id`, NOT NULL, INDEX | Filial |
  | `client_id` | `UUID` | FK `clients.id`, NOT NULL, INDEX | Cliente |
  | `vehicle_id` | `UUID` | FK `vehicles.id`, NULL, INDEX | Veículo associado (se houver) |
  | `scheduled_date` | `DATE` | NOT NULL, INDEX | Data do agendamento |
  | `scheduled_time` | `TIME` | NOT NULL | Horário previsto |
  | `estimated_duration_minutes` | `INTEGER` | NOT NULL, default 30 | Duração estimada em minutos |
  | `service_description` | `TEXT` | NOT NULL | Descrição do serviço solicitado |
  | `notes` | `TEXT` | NULL | Observações adicionais do cliente |
  | `status` | `VARCHAR(30)` | NOT NULL, default 'SCHEDULED', INDEX | Status do agendamento |
  | `work_order_id` | `UUID` | FK `work_orders.id`, NULL, INDEX | OS gerada na conversão |
  | `created_by` | `UUID` | FK `users.id`, NOT NULL | Usuário criador |
  | `created_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Data de criação |
  | `updated_at` | `TIMESTAMPTZ` | NOT NULL, default now() | Data de atualização |

### 5.20 Conversão Agendamento → OS e Integração WhatsApp (Fase 5)
- **Conversão em 1 toque (`POST .../schedules/{id}/convert-to-work-order`):**
  - Cria automaticamente a Ordem de Serviço na unidade, vinculando cliente, veículo e incluindo a descrição do serviço como item inicial de serviço;
  - Atualiza o agendamento com `work_order_id = wo.id` e `status = 'IN_ATTENDANCE'`;
  - Responde com os dados da OS criada para redirecionamento imediato no frontend.
- **Mensagens de WhatsApp (`whatsapp`):**
  - Modelo de confirmação de agendamento: data, hora, unidade e serviço com link seguro para o cliente;
  - Lembrete prévio de agendamento enviado com link `wa.me`.

### 5.21 PWA Final e Rotinas de Backup (Fase 5)
- **PWA Final:**
  - Instalação standalone completa no Android e iOS, splash screens, ícones 192px e 512px;
  - Service worker configurado com cache de shell estático e bloqueio de cache para endpoints dinâmicos (`/api/*`);
  - Indicador de status de rede (online/offline) no cabeçalho ou rodapé.
- **Rotinas de Backup:**
  - Script `scripts/backup.sh` para dump automatizado (`pg_dump -Fc`), compressão `.sql.gz` e retenção de 30 dias;
  - Script `scripts/restore-backup.sh` com procedimento testado de restauração.

### 5.22 Módulo `fiscal` (Nota Fiscal — Fase 6)
- **Regras de Negócio e Segurança (`DEC-011`):**
  - O módulo `fiscal` (`depends_on: ["inventory", "work_orders"]`) nasce **implementado por completo e DESABILITADO por padrão** (`is_enabled = false`) nas duas unidades (`borracharia` e `mecanica_motos`).
  - Enquanto desligado, todas as rotas operacionais retornam `403 Forbidden` (`code: "MODULE_DISABLED"`), e a UI oculta menu/atalho `/notas-fiscais`, botão `"Emitir Nota"` e campos fiscais (`ncm`, `cfop`, `cest`, `service_code`).
  - **Configuração fiscal por unidade antes da ativação:** As rotas `/api/v1/units/{unit_id}/fiscal/config*` são estritamente exclusivas de `OWNER` (`require_owner` + `require_unit_access`) e funcionam mesmo com `fiscal` desligado. Ligar o módulo (`PATCH .../modules/fiscal`) exige configuração completa e validada (`FiscalConfigStatusContract.is_config_complete`); caso contrário, retorna `409 Conflict` (`code: "FISCAL_CONFIG_INCOMPLETE"`).
  - **Homologação padrão + Produção com confirmação explícita:** Toda unidade inicia em `HOMOLOGATION`. A troca para `PRODUCTION` ocorre exclusivamente via `POST .../fiscal/config/environment` por `OWNER` com `confirm_production = true`, `confirmation_phrase = "PRODUCAO"`, configuração completa, certificado A1 válido e bloqueio de `provider_name == "fake"` quando `APP_ENV == "production"`.
  - **Emissão manual, separação de itens e idempotência:** Disparo exclusivamente manual por OS elegível (`OPEN`, `IN_PROGRESS`, `WAITING_PARTS`, `COMPLETED`; `DRAFT` e `CANCELED` retornam `409 FISCAL_WORK_ORDER_NOT_ELIGIBLE`). Itens `SERVICE` vão para `NFSE` e `PRODUCT` para `NFCE` ou `NFE`. Idempotência garantida por índice parcial `uq_fiscal_documents_active_wo_type` em `(unit_id, work_order_id, doc_type) WHERE status <> 'CANCELED'` e lock curto em `fiscal_unit_configs` (sem segurar lock durante I/O HTTP externo).
  - **Processamento assíncrono e isolamento de falhas:** Emissões demoradas retornam `PROCESSING` imediatamente e são atualizadas via consulta não bloqueante (`POST .../refresh-status`). Rejeição ou erro do provedor **nunca** altera OS, estoque, caixa ou fiado, registrando apenas o estado da nota e o histórico em `fiscal_attempts`.
  - **Cancelamento:** `POST .../fiscal/documents/{id}/cancel` é estrito a **`OWNER`** (`require_owner`), exigindo motivo (`min_length=15`) e gravação em `audit_logs`.
- **Provedores (`backend/app/modules/fiscal/providers/`):**
  - `base.py`: Interface `FiscalProvider` (`emit`, `check_status`, `cancel`, `download_xml`, `download_pdf`) e DTOs (`FiscalIssuerData` com `field(repr=False)` nos segredos).
  - `fake.py`: `FakeFiscalProvider` (`FISCAL_PROVIDER=fake`), determinístico para autorização imediata, rejeição simulada, processamento demorado e cancelamento.
  - `real/adapter.py`: Esqueleto isolado e documentado para provedor fiscal real (retorna `501 FISCAL_REAL_PROVIDER_NOT_CONFIGURED` até escolha e contratação pelo dono com o contador).
- **Tabelas do Módulo (`0007_fiscal.py`):**
  - `fiscal_unit_configs`: `id`, `unit_id` (UNIQUE FK), dados jurídicos (`cnpj`, `legal_name`, `trade_name`, `state_registration`, `municipal_registration`, `cnae_main`, `tax_regime`), endereço completo (`cep`, `street`, `address_number`, `complement`, `neighborhood`, `city`, `city_ibge_code`, `state`, `phone`, `email`), `environment` (`HOMOLOGATION`), `production_confirmed_at`, `production_confirmed_by`, `provider_name`, `provider_account_id`, `provider_credentials_encrypted` (`TEXT`), `csc_id` (`VARCHAR(20)`), `csc_token_encrypted` (`TEXT`), certificado A1 criptografado (`certificate_pfx_encrypted` `BYTEA`, `certificate_password_encrypted` `TEXT`, `certificate_filename`, `certificate_subject`, `certificate_expires_at`, `certificate_uploaded_at`), séries/numerações (`nfse_*`, `nfce_*`, `nfe_*`) e padrões opcionais (`default_service_code`, `default_iss_rate`, `default_ncm`, `default_cfop_product`, `default_csosn`).
  - `fiscal_documents`: `id`, `unit_id`, `work_order_id`, `doc_type` (`NFSE`, `NFCE`, `NFE`), `environment`, `status` (`PENDING`, `PROCESSING`, `AUTHORIZED`, `REJECTED`, `CANCELED`, `ERROR`), `idempotency_key` (UNIQUE), `series`, `number`, `provider_name`, `external_id`, `access_key`, `protocol_number`, valores em `NUMERIC(12,2)` (`total_services`, `total_products`, `discount_amount`, `total_amount >= 0`), `items_snapshot_json` (estritamente sem `cost_price`/margem), `recipient_snapshot_json`, `xml_storage_path`, `pdf_storage_path`, `last_error_code`, `last_error_message`, `cancellation_reason`, timestamps e `uq_fiscal_documents_active_wo_type`.
  - `fiscal_attempts`: `id`, `fiscal_document_id`, `unit_id`, `attempt_number`, `operation` (`EMIT`, `RETRY`, `STATUS_CHECK`, `CANCEL`), `provider_name`, `status` (`SUCCESS`, `PROCESSING`, `REJECTED`, `ERROR`), `http_status`, `provider_code`, `provider_message`, `response_summary_json` (sanitizado, sem segredos), `actor_user_id`, `created_at`.
- **Contratos Internos (`backend/app/core/contracts/` — Zero import direto entre módulos):**
  - `WorkOrderServiceContract.get_fiscal_snapshot(db, unit_id, work_order_id) -> WorkOrderFiscalSnapshot | None`: fornece `WorkOrderFiscalSnapshot` e `WorkOrderFiscalItemSnapshot` (com `service_code`, sem `cost_price`).
  - `InventoryServiceContract.get_product_snapshot` / `get_products_snapshots`: fornece `InventoryItemSnapshot` com `ncm`, `cfop`, `cest`, `unit_measure`.
  - `FiscalConfigStatusContract.is_config_complete(db, unit_id) -> bool`: registrado no `service_registry` e consultado por `core/modules/service.py` na ativação de `fiscal`.
- **Criptografia, Armazenamento e Backup:**
  - `crypto.py` usa Fernet/AES-GCM com `FISCAL_ENCRYPTION_KEY` (validada no startup de `config.py` quando `app_env not in {"development", "test"}`), sem retornar nem logar segredos.
  - Upload de certificado A1 `.pfx`/`.p12` limitado a 5 MB com parse PKCS#12 real via `cryptography`.
  - XMLs e PDFs gravados exclusivamente com UUIDs do servidor em `STORAGE_DIR/fiscal/{unit_id}/{document_id}.{xml|pdf}` (validação `Path.resolve().is_relative_to()`), com backup compactado (`.tar.gz` + `.sha256`), retenção de 30 dias e restauração integrada ao volume `generated_files`.

---

## 6. Padrão de Autorização e Segurança

### 6.1 Autenticação e sessão longa
- **Access Token (JWT HS256):** vida curta (ex.: 15–30 minutos), contendo `sub` (`user_id`), `role` e `unit_id` (quando funcionário).
- **Refresh Token:** token aleatório de alta entropia, armazenado em hash SHA-256 na tabela `refresh_tokens`, com validade longa configurável (padrão 30 dias) para atender ao uso contínuo no celular.
- **Rotação e revogação:** ao usar `/api/v1/auth/refresh`, o token antigo é marcado com `revoked_at` e um novo par é emitido; reutilização de token já revogado invalida todas as sessões ativas do usuário por segurança. O `/api/v1/auth/logout` revoga o refresh token imediatamente.
- **Proteção contra força bruta:** após N falhas consecutivas configuráveis (padrão 5), `locked_until` é preenchido (padrão 15 minutos) e o login retorna `429 Too Many Requests`.

### 6.2 Tripla verificação no backend
Toda rota ligada a uma unidade e/ou módulo utiliza dependências FastAPI encadeadas:
1. **Autenticação (`get_current_user`):** valida JWT e confirma `user.is_active == true`. Falha → `401 Unauthorized`.
2. **Perfil e Unidade (`require_unit_access` / `require_owner`):**
   - `OWNER` acessa qualquer `unit_id` válido (`borracharia` ou `mecanica_motos`).
   - `EMPLOYEE` só acessa o seu próprio `user.unit_id`. Tentar acessar outro `unit_id` por URL, query ou corpo da requisição → `403 Forbidden`.
   - Rotas exclusivas de dono (`/users`, `PATCH .../modules/...`, futuramente `cash_register`, `reports`, configurações fiscais) rejeitam `EMPLOYEE` com `403 Forbidden`.
3. **Módulo ligado (`require_module_enabled(module_code)`):**
   - Consulta `unit_modules` para `(unit_id, module_code)`. Se `is_enabled == false`, responde **`403 Forbidden`** com `code: "MODULE_DISABLED"`.

### 6.3 Filtragem de dados por perfil (Schema Segregation)
- Funcionários **nunca** recebem campos de custo, margem, lucro, saldo de caixa, relatórios ou configurações administrativas.
- Em clientes (`clients`), o campo `credit_limit` e informações financeiras de fiado seguem as regras de perfil: rotas de gestão de usuários/módulos são bloqueadas para `EMPLOYEE`, e schemas de `ClientResponse` / futuros schemas de produtos/OS possuem variantes explícitas sem campos sensíveis quando o solicitante é `EMPLOYEE`.

### 6.4 Formato padronizado de erro da API
Todos os erros seguem o schema `ErrorResponse` do `docs/api/openapi.yaml`, com mensagens claras em português e sem vazar stack traces ou detalhes internos de SQL:
```json
{
  "code": "MODULE_HAS_ACTIVE_DEPENDENTS",
  "message": "Não é possível desligar Estoque porque há módulos ativos que dependem dele nesta unidade.",
  "field_errors": null
}
```
