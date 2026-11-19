# Plano Técnico e Fiscal — Módulo `fiscal` (Fase 6)

Este documento consolida a especificação técnica, fiscal, de dados, contratos internos, provedores (`FiscalProvider`, `FakeFiscalProvider` e esqueleto do adaptador real), rotas REST, regras de segurança e lista de validação contábil para a implementação da **Fase 6 — Módulo de Nota Fiscal (`fiscal`)**.

> **Premissa crítica (`DEC-002` / `PROJETO.md` item 10):** O módulo nasce **implementado por completo, porém DESABILITADO por padrão** nas duas unidades (`borracharia` e `mecanica_motos`). Nenhuma regra tributária específica é presumida no código — alíquotas, códigos de serviço, NCM/CFOP/CEST, CSOSN/CST, séries e numerações são 100% configuráveis por unidade.

---

## 1. Dados Necessários por Tipo de Nota (NFS-e, NFC-e, NF-e)

Cada unidade operacional (`borracharia` e `mecanica_motos`) atua como um **emitente independente** configurado na tabela `fiscal_unit_configs`.

### 1.1 Emitente (Configuração por Unidade)

| Grupo | Campos obrigatórios para ativação | Campos opcionais / condicionais | Observações |
|---|---|---|---|
| **Identificação Jurídica** | `cnpj` (14 dígitos), `legal_name` (Razão Social), `tax_regime` (`SIMPLES_NACIONAL`, `SIMPLES_EXCESSO`, `LUCRO_PRESUMIDO`, `LUCRO_REAL`, `MEI`) | `trade_name` (Nome Fantasia), `cnae_main` | `cnpj` único por emitente (ou compartilhado se filiais, conforme contador). |
| **Inscrições** | `municipal_registration` (obrigatória se `nfse_enabled = true`); `state_registration` (obrigatória se `nfce_enabled = true` ou `nfe_enabled = true`) | — | Ao menos **um** tipo de documento (`nfse_enabled`, `nfce_enabled` ou `nfe_enabled`) deve estar ativo. |
| **Endereço Fiscal** | `cep` (8 dígitos), `street`, `address_number`, `neighborhood`, `city`, `city_ibge_code` (7 dígitos), `state` (UF 2 letras) | `complement`, `phone`, `email` | Obrigatório para XML de NFS-e, NFC-e e NF-e. |
| **Séries e Numeração** | `*_series` e `*_next_number` (`>= 1`) para cada tipo habilitado (`nfse`, `nfce`, `nfe`) | `default_service_code`, `default_iss_rate`, `default_cfop_product`, `default_csosn`, `default_ncm` | Numeração incrementada atomicamente sob lock transacional (`SELECT ... FOR UPDATE`). |
| **NFC-e (SEFAZ)** | `csc_id`, `csc_token` (criptografados) quando `nfce_enabled = true` e `provider_name != "fake"` (recomendado preencher sempre que habilitar NFC-e) | — | Necessário para geração do QR Code no DANFE NFC-e. |
| **Ambiente e Provedor** | `environment` (`HOMOLOGATION` padrão; `PRODUCTION` somente após confirmação explícita do `OWNER`), `provider_name` (`fake` padrão) | `provider_account_id`, `provider_api_key`, `provider_api_secret` (criptografados; obrigatórios quando `provider_name != "fake"`) | Nunca retorna segredos na API. |
| **Certificado Digital A1** | Upload `.pfx` / `.p12` + senha (armazenados criptografados em repouso) | `certificate_subject`, `certificate_expires_at` (metadados não sensíveis para alerta de vencimento) | Tamanho máximo 5 MB; validado no upload. |

### 1.2 Cliente / Tomador / Destinatário

O cadastro compartilhado de `clients` no núcleo mantém fluxo enxuto (`full_name`, `phone`, `cpf_cnpj`). Para não burocratizar o balcão, dados complementares exigidos pela NF-e podem ser informados/confirmados no modal de emissão e congelados em `recipient_snapshot_json`:

| Tipo de Nota | CPF/CNPJ do Cliente | Nome / Razão Social | Endereço Completo (CEP, logradouro, número, bairro, município/IBGE, UF) | Indicador IE (`indIEDest`) |
|---|---|---|---|---|
| **NFS-e** (Serviços) | Opcional para PF (ou obrigatório conforme município/valor); se informado, validar 11/14 dígitos | Obrigatório (`client.full_name`) | Recomendado/opcional (se município exigir quando houver CPF/CNPJ, informável no modal) | Não aplicável |
| **NFC-e** (Consumidor Final - Produtos) | Opcional ("Consumidor não identificado" até o limite estadual; se informado, apenas dígitos) | Opcional se anônimo; obrigatório se CPF/CNPJ informado | Não obrigatório | `9` (Não contribuinte) |
| **NF-e** (Modelo 55 - Produtos B2B/Frota) | **Obrigatório** (11 dígitos CPF ou 14 dígitos CNPJ válido) | **Obrigatório** | **Obrigatório** (CEP, logradouro, número, bairro, município, código IBGE, UF — informável no modal de emissão se não existir no cadastro base) | **Obrigatório** (`1`=Contribuinte com IE, `2`=Isento, `9`=Não contribuinte) |

### 1.3 Produtos (`PRODUCT` -> NFC-e ou NF-e)

| Dado | Origem | Obrigatório para NFC-e / NF-e |
|---|---|---|
| `name`, `quantity`, `unit_price`, `total_price` | `work_order_items` (via `WorkOrderServiceContract`) | Sim |
| `product_id`, `unit_measure` (`UN`, `PC`, `LT`, `JG`, `PAR`) | `products` (via `InventoryServiceContract`) | Sim |
| `ncm` (8 dígitos numéricos) | `products.ncm` (ou fallback `fiscal_unit_configs.default_ncm` se configurado) | **Sim** (`FISCAL_ITEM_MISSING_TAX_DATA` se ausente) |
| `cfop` (4 dígitos, ex.: `5102`, `5405`) | `products.cfop` (ou fallback `fiscal_unit_configs.default_cfop_product` se configurado) | **Sim** (`FISCAL_ITEM_MISSING_TAX_DATA` se ausente) |
| `cest` (7 dígitos) | `products.cest` | Condicional (obrigatório quando produto sujeito a ICMS-ST, ex.: pneus/autopeças) |
| `origin` / `csosn` (ou `cst`) | Padrão da unidade (`default_csosn`, origem `"0"`) | Configurável pelo contador |

### 1.4 Serviços (`SERVICE` -> NFS-e)

| Dado | Origem | Obrigatório para NFS-e |
|---|---|---|
| `name`, `quantity`, `unit_price`, `total_price` | `work_order_items` (`item_type = 'SERVICE'`) | Sim |
| `service_code` (Código LC 116/2003 ou código municipal, ex.: `14.01`) | `work_order_items.service_code` (opcional), override no payload da emissão ou fallback `fiscal_unit_configs.default_service_code` | **Sim** (`FISCAL_ITEM_MISSING_TAX_DATA` se nenhum disponível) |
| `iss_rate` (Alíquota ISS %) | `fiscal_unit_configs.default_iss_rate` | Configurável (0.00% a 5.00% ou conforme regime) |

### 1.5 Regra de Separação de Itens na Emissão Manual

A emissão ocorre **exclusivamente por ação manual** na tela da OS (`WorkOrderDetailPage`). O usuário escolhe `doc_type` (`NFSE`, `NFCE` ou `NFE`):
- Se `doc_type == "NFSE"`: o serviço seleciona **somente** itens da OS com `item_type == "SERVICE"`. Se não houver nenhum item `SERVICE` (ou total elegível `<= 0` sem desconto que zere), rejeita com `422 FISCAL_NO_ELIGIBLE_ITEMS`.
- Se `doc_type in ("NFCE", "NFE")`: o serviço seleciona **somente** itens da OS com `item_type == "PRODUCT"`. Se não houver nenhum item `PRODUCT`, rejeita com `422 FISCAL_NO_ELIGIBLE_ITEMS`.
- O desconto da OS (`work_order.discount`) é rateado proporcionalmente quando a OS possui ambos os tipos (ou aplicado integralmente quando só há um tipo), garantindo que o total da nota nunca seja negativo e todo cálculo use `Decimal` com arredondamento `ROUND_HALF_UP` para 2 casas.
- Uma mesma OS com serviços e peças pode ter **uma NFS-e** (para os serviços) **e uma NFC-e ou NF-e** (para as peças/pneus), mantendo idempotência independente por `(unit_id, work_order_id, doc_type)`.

---

## 2. Desenho de `FiscalProvider`, `FakeFiscalProvider` e Adaptador Real

### 2.1 Interface `FiscalProvider` (`backend/app/modules/fiscal/providers/base.py`)

Interface abstrata (`Protocol` / `ABC`) desacoplada de SQLAlchemy e de HTTP específico de provedor:

```python
class FiscalProvider(Protocol):
    provider_name: str

    def emit(self, request: FiscalEmissionRequest) -> FiscalProviderResult: ...
    def check_status(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> FiscalProviderResult: ...
    def cancel(
        self,
        *,
        external_id: str,
        access_key: str | None,
        reason: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> FiscalProviderResult: ...
    def download_xml(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes: ...
    def download_pdf(
        self,
        *,
        external_id: str,
        doc_type: FiscalDocumentType,
        environment: FiscalEnvironment,
        issuer: FiscalIssuerData,
    ) -> bytes: ...
```

DTOs principais (`dataclasses(frozen=True)`):
- `FiscalIssuerData`: dados públicos do emitente + credenciais e bytes/senha do certificado A1 descriptografados **apenas em memória** durante a chamada, todos os campos secretos anotados com `field(repr=False)` (nunca serializados em `repr`, logs ou banco).
- `FiscalRecipientData`: `full_name`, `cpf_cnpj`, endereço opcional, `ie_indicator`.
- `FiscalItemData`: `item_type`, `description`, `quantity`, `unit_price: Decimal`, `total_price: Decimal`, `unit_measure`, `ncm`, `cfop`, `cest`, `service_code`.
- `FiscalEmissionRequest`: `document_id`, `idempotency_key`, `doc_type`, `environment`, `series`, `number`, `issued_at`, `issuer`, `recipient`, `items`, `discount_amount: Decimal`, `total_amount: Decimal`, `work_order_id`, `work_order_number`, `simulation_mode: str | None`.
- `FiscalProviderResult`: `status` (`PROCESSING` | `AUTHORIZED` | `REJECTED` | `CANCELED` | `ERROR`), `external_id`, `access_key`, `protocol_number`, `nf_number`, `series`, `xml_content: bytes | None`, `pdf_content: bytes | None`, `error_code`, `error_message`, `raw_response_safe: dict[str, Any]`, `authorized_at`.

### 2.2 `FakeFiscalProvider` (`backend/app/modules/fiscal/providers/fake.py`)

Implementação padrão (`FISCAL_PROVIDER=fake`) determinística e sem rede externa, cobrindo os 4 cenários obrigatórios:

1. **Autorização imediata (padrão):**
   - Retorna `AUTHORIZED`, `external_id` determinístico (`fake-{doc_type.lower()}-{document_id}`), `access_key` determinística de 44 dígitos (para NF-e/NFC-e) ou código verificador (para NFS-e), `protocol_number`, XML UTF-8 válido (`<NFe>` / `<NFCe>` / `<NFSe>`) e PDF válido (`%PDF-1.4` com resumo legível da nota simulada).
2. **Rejeição determinística:**
   - Acionada quando `simulation_mode == "REJECT"`, quando a descrição do serviço/item contém `[SIMULAR_REJEICAO]`, ou quando `recipient.cpf_cnpj` é `"00000000000"` / `"99999999999999"`.
   - Retorna `REJECTED` com `error_code="SEFAZ_SIMULATED_REJECTION"` e mensagem clara em português (ex.: `"Rejeição simulada pela SEFAZ/Prefeitura: confira os dados fiscais ou documento do cliente e reenvie."`).
   - Ao corrigir ou acionar `retry` sem condição de rejeição, autoriza normalmente.
3. **Processamento demorado (assíncrono sem travar a tela):**
   - Acionada quando `simulation_mode == "ASYNC_DELAY"` ou quando a descrição contém `[SIMULAR_DEMORA]`.
   - `emit()` retorna **imediatamente** `PROCESSING` com `external_id` (sem `sleep` na requisição HTTP).
   - Na consulta de status (`check_status()`), o `FakeFiscalProvider` rastreia o `external_id` e transiciona deterministicamente de `PROCESSING` para `AUTHORIZED` após a contagem configurada de consultas (padrão: `1` consulta, permitindo validar em `pytest` tanto o estado intermediário `PROCESSING` logo após `emit` quanto a autorização na consulta via `POST .../refresh-status`, enquanto na UI um polling não-bloqueante atualiza o status automaticamente!).
4. **Cancelamento determinístico:**
   - `cancel()` valida motivo (`>= 15` caracteres), rejeita se documento simulado contiver marcador `[SIMULAR_ERRO_CANCELAMENTO]` (retornando `ERROR`), caso contrário retorna `CANCELED`, gera XML de evento de cancelamento e atualiza o status para `CANCELED`.

> **Segurança do modo simulação:** O campo `simulation_mode` e marcadores de simulação são processados **exclusivamente** pelo `FakeFiscalProvider` quando `provider_name == "fake"` e ignorados caso um provedor real esteja ativo.

### 2.3 Esqueleto do Adaptador Real (`backend/app/modules/fiscal/providers/real_adapter.py`)

Como o dono do projeto ainda não definiu qual provedor pago de API fiscal será contratado junto ao contador, o adaptador real é entregue isolado em arquivo/pacote próprio (`backend/app/modules/fiscal/providers/real_adapter.py`):
- Implementa `FiscalProvider` (`RealFiscalProviderAdapter`) com `provider_name = "real_gateway"`.
- Documentação completa das responsabilidades do adaptador quando o provedor for escolhido (ex.: Focus NFe, Nuvem Fiscal, PlugNotas, Webmania):
  - Mapeamento `FiscalEmissionRequest` -> payload REST do provedor;
  - Autenticação usando `provider_credentials_encrypted` descriptografado somente no escopo da chamada;
  - Envio de certificado A1 ou referência de empresa cadastrada no provedor;
  - Timeout explícito (`connect=5s, read=20s`), retries idempotentes com `Idempotency-Key`, sanitização de logs/erros (jamais registrar `Authorization` ou senha do certificado);
  - Levantamento de exceção controlada `AppException(501, "FISCAL_REAL_PROVIDER_NOT_CONFIGURED", "Provedor fiscal real ainda não configurado. Selecione e contrate o provedor fiscal com seu contador antes de alternar de 'fake'.")` enquanto não houver provedor contratado.

---

## 3. Modelo de Dados (`fiscal_unit_configs`, `fiscal_documents`, `fiscal_attempts`)

Todas as tabelas usam `UUID` como PK, `TIMESTAMPTZ` (UTC) e `NUMERIC(12,2)` / `Decimal` para valores monetários.

### 3.1 `fiscal_unit_configs`
- **PK / FK:** `id` (`UUID`), `unit_id` (`UUID`, FK `units.id`, `UNIQUE`, `NOT NULL`)
- **Emitente:** `cnpj` (`VARCHAR(14)`), `legal_name` (`VARCHAR(200)`), `trade_name` (`VARCHAR(200)`), `state_registration` (`VARCHAR(30)`), `municipal_registration` (`VARCHAR(30)`), `cnae_main` (`VARCHAR(20)`), `tax_regime` (`VARCHAR(30)`)
- **Endereço:** `cep` (`VARCHAR(10)`), `street` (`VARCHAR(200)`), `address_number` (`VARCHAR(20)`), `complement` (`VARCHAR(100)`), `neighborhood` (`VARCHAR(100)`), `city` (`VARCHAR(100)`), `city_ibge_code` (`VARCHAR(10)`), `state` (`VARCHAR(2)`), `phone` (`VARCHAR(30)`), `email` (`VARCHAR(150)`)
- **Ambiente / Provedor / NFC-e:** `environment` (`VARCHAR(20)`, NOT NULL, DEFAULT `'HOMOLOGATION'`), `production_confirmed_at` (`TIMESTAMPTZ`), `production_confirmed_by` (`UUID` FK `users.id`), `provider_name` (`VARCHAR(40)`, NOT NULL, DEFAULT `'fake'`), `provider_account_id` (`VARCHAR(120)`), `provider_credentials_encrypted` (`TEXT` — Fernet JSON), `csc_id` (`VARCHAR(20)`), `csc_token_encrypted` (`TEXT` — Fernet, nunca retornado na API; exposto apenas `has_csc: bool`)
- **Certificado A1 (em repouso criptografado):** `certificate_pfx_encrypted` (`BYTEA`), `certificate_password_encrypted` (`TEXT`), `certificate_filename` (`VARCHAR(255)`), `certificate_subject` (`VARCHAR(255)`), `certificate_expires_at` (`TIMESTAMPTZ`), `certificate_uploaded_at` (`TIMESTAMPTZ`)
- **Séries, Numeração e Padrões:**
  - `nfse_enabled` (`BOOLEAN` DEFAULT `false`), `nfse_series` (`VARCHAR(10)` DEFAULT `'1'`), `nfse_next_number` (`INTEGER` DEFAULT `1`, `CHECK >= 1`)
  - `nfce_enabled` (`BOOLEAN` DEFAULT `false`), `nfce_series` (`VARCHAR(10)` DEFAULT `'1'`), `nfce_next_number` (`INTEGER` DEFAULT `1`, `CHECK >= 1`)
  - `nfe_enabled` (`BOOLEAN` DEFAULT `false`), `nfe_series` (`VARCHAR(10)` DEFAULT `'1'`), `nfe_next_number` (`INTEGER` DEFAULT `1`, `CHECK >= 1`)
  - `default_service_code` (`VARCHAR(20)`), `default_iss_rate` (`NUMERIC(5,2)`), `default_ncm` (`VARCHAR(10)`), `default_cfop_product` (`VARCHAR(10)`), `default_csosn` (`VARCHAR(10)`)
- **Auditoria:** `updated_by` (`UUID` FK `users.id`), `created_at` (`TIMESTAMPTZ`), `updated_at` (`TIMESTAMPTZ`)

### 3.2 `fiscal_documents`
- **PK / FKs:** `id` (`UUID`), `unit_id` (`UUID` FK `units.id`, NOT NULL, INDEX), `work_order_id` (`UUID` FK `work_orders.id`, NOT NULL, INDEX)
- **Identificação fiscal:** `doc_type` (`VARCHAR(10)` NOT NULL: `NFSE`, `NFCE`, `NFE`), `environment` (`VARCHAR(20)` NOT NULL), `status` (`VARCHAR(20)` NOT NULL, INDEX: `PENDING`, `PROCESSING`, `AUTHORIZED`, `REJECTED`, `CANCELED`, `ERROR`), `idempotency_key` (`VARCHAR(120)` NOT NULL, UNIQUE), `series` (`VARCHAR(10)` NOT NULL), `number` (`INTEGER` NULL)
- **Provedor:** `provider_name` (`VARCHAR(40)` NOT NULL), `external_id` (`VARCHAR(120)` NULL, INDEX), `access_key` (`VARCHAR(60)` NULL, INDEX), `protocol_number` (`VARCHAR(60)` NULL)
- **Valores (`NUMERIC(12,2)` / `Decimal`):** `total_services`, `total_products`, `discount_amount`, `total_amount` (`CHECK >= 0`)
- **Snapshots e Armazenamento:**
  - `items_snapshot_json` (`JSONB` NOT NULL)
  - `recipient_snapshot_json` (`JSONB` NOT NULL)
  - `xml_storage_path` (`VARCHAR(500)` NULL) — caminho relativo seguro `fiscal/{unit_id}/{doc_id}.xml` abaixo de `STORAGE_DIR`
  - `pdf_storage_path` (`VARCHAR(500)` NULL) — caminho relativo seguro `fiscal/{unit_id}/{doc_id}.pdf` abaixo de `STORAGE_DIR`
- **Erros / Cancelamento / Timestamps:** `last_error_code`, `last_error_message`, `cancellation_reason`, `issued_at`, `authorized_at`, `canceled_at`, `created_by` (`UUID` FK `users.id`), `canceled_by` (`UUID` FK `users.id`), `created_at`, `updated_at`
- **Constraint de Idempotência:**
  - Índice único parcial `uq_fiscal_documents_active_wo_type` em `(unit_id, work_order_id, doc_type) WHERE status <> 'CANCELED'` — garante que dupla requisição ou duplo clique **nunca** gera duas notas ativas para a mesma OS e mesmo tipo, ao mesmo tempo em que preserva o histórico caso uma nota autorizada seja cancelada e outra precise ser emitida depois.

### 3.3 `fiscal_attempts`
- **PK / FKs:** `id` (`UUID`), `fiscal_document_id` (`UUID` FK `fiscal_documents.id` ON DELETE CASCADE, NOT NULL, INDEX), `unit_id` (`UUID` FK `units.id`, NOT NULL, INDEX)
- **Dados da tentativa:** `attempt_number` (`INTEGER` NOT NULL), `operation` (`VARCHAR(20)` NOT NULL: `EMIT`, `RETRY`, `STATUS_CHECK`, `CANCEL`), `provider_name` (`VARCHAR(40)` NOT NULL), `status` (`VARCHAR(20)` NOT NULL: `SUCCESS`, `PROCESSING`, `REJECTED`, `ERROR`), `http_status` (`INTEGER` NULL), `provider_code` (`VARCHAR(60)` NULL), `provider_message` (`TEXT` NULL), `response_summary_json` (`JSONB` NOT NULL DEFAULT `'{}'`), `actor_user_id` (`UUID` FK `users.id` NOT NULL), `created_at` (`TIMESTAMPTZ` NOT NULL, INDEX)

---

## 4. Segurança e Criptografia em Repouso

1. **Chave fora do banco (`FISCAL_ENCRYPTION_KEY`):**
   - `crypto.py` utiliza `cryptography.fernet.Fernet` (AES-128-CBC + HMAC-SHA256) a partir de `FISCAL_ENCRYPTION_KEY` (validada no startup em `config.py` sempre que `app_env.strip().lower() not in {"development", "test"}`: não vazia, sem placeholders `<PREENCHER...>`, com chave Fernet base64 válida de 44 chars ou 32+ bytes / 64 hex chars de entropia, falhando com `ValueError` se inválida). Em `test` automatizado sem `.env`, permite chave efêmera apenas em memória (ou chave explícita em `docker-compose.test.yml`).
2. **Zero vazamento de segredos e segregação `cost_price`:**
   - `certificate_pfx_encrypted`, `certificate_password_encrypted`, `provider_credentials_encrypted` e `csc_token_encrypted` **jamais** constam em nenhum schema Pydantic de resposta (nem no de `OWNER`), nunca aparecem em mensagens de erro, `audit_logs.details`, `fiscal_attempts.response_summary_json` ou `repr` de `FiscalIssuerData`.
   - `OWNER` recebe apenas indicadores booleanos (`has_certificate`, `has_certificate_password`, `has_provider_credentials`, `has_csc`) e metadados públicos (`certificate_filename`, `certificate_subject`, `certificate_expires_at`).
   - `WorkOrderFiscalSnapshot` e `items_snapshot_json` **excluem totalmente** `cost_price` e margens (pois `GET /fiscal/documents` é acessível a `EMPLOYEE`).
3. **Validação criptográfica do certificado A1 e prevenção de Path Traversal:**
   - Leitura em streaming limitada a `5 MB + 1 byte` antes de carregar em RAM (`422 FISCAL_INVALID_CERTIFICATE` se exceder 5 MB ou vazio); extensão estrita `.pfx`/`.p12` e sanitização de `certificate_filename` (`os.path.basename` + whitelist).
   - Parse PKCS#12 real em memória via `cryptography.hazmat.primitives.serialization.pkcs12.load_key_and_certificates` com a senha informada (rejeitando arquivo corrompido ou senha incorreta com `422 FISCAL_INVALID_CERTIFICATE`), extraindo `certificate_subject` e `certificate_expires_at` diretamente do X.509 e bloqueando ativação/produção com certificado expirado.
   - O conteúdo binário é criptografado e gravado no banco (`BYTEA`), **nunca** gravado no filesystem com nome enviado pelo usuário.
   - XML e PDF salvos em `STORAGE_DIR/fiscal/{unit_id}/{document_id}.{xml|pdf}` usando exclusivamente UUIDs gerados pelo servidor, validando `Path.resolve().is_relative_to(base_dir.resolve())` antes de qualquer leitura ou escrita.
4. **Locks curtos, idempotência e isolamento de falhas:**
   - Emissão adquire `SELECT ... FOR UPDATE` em `fiscal_unit_configs` apenas para verificar documento ativo em `(unit_id, work_order_id, doc_type)` e reservar numeração/registro `PENDING`, tratando possível `IntegrityError` residual de forma idempotente; chamadas HTTP externas a provedores reais executam fora de lock prolongado (ou em sessão curta de status).
   - Falhas do provedor (`REJECTED`, `ERROR`, timeout) **nunca** alteram o status da OS (`DRAFT` e `CANCELED` são bloqueados para emissão), não mexem no estoque nem lançam/estornam caixa/fiado; persistem apenas o estado em `fiscal_documents` e o registro sanitizado em `fiscal_attempts`.
5. **Tripla proteção + acesso à configuração:**
   - Endpoints operacionais (`/fiscal/documents...`, `/fiscal/work-orders/.../emit`): `get_current_user` + `require_unit_access` + `require_module_enabled("fiscal")` (`403 MODULE_DISABLED` quando desligado).
   - Endpoints de configuração (`/fiscal/config...`): `require_owner` + `require_unit_access` (sem `require_module_enabled`, para permitir configurar antes de ligar o módulo em `Configurações > Módulos`!).
   - `PUT /fiscal/config` exclui `environment` do payload e preserva segredos omitidos/`null`; `POST /fiscal/config/environment` bloqueia transição para `PRODUCTION` caso `provider_name == "fake"` quando `APP_ENV=production`.

---

## 5. Rotas REST e Códigos de Erro para `openapi.yaml` (`1.0.0-phase6`)

### 5.1 Rotas de Configuração (Exclusivo `OWNER` — disponíveis com módulo desligado)

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/api/v1/units/{unit_id}/fiscal/config` | Consulta configuração fiscal da unidade, indicador `is_complete` e `missing_fields` (sem segredos). |
| `PUT` | `/api/v1/units/{unit_id}/fiscal/config` | Salva/atualiza dados do emitente, endereço, séries/numeração, tipos habilitados, padrões e credenciais/CSC (sem campo `environment`; segredos omitidos/`null` preservam valor salvo). |
| `POST` | `/api/v1/units/{unit_id}/fiscal/config/certificate` | Upload `multipart/form-data` do certificado A1 (`.pfx`/`.p12`, máx. 5 MB) + senha, com parse PKCS#12 real via `cryptography`. |
| `POST` | `/api/v1/units/{unit_id}/fiscal/config/environment` | Alterna `HOMOLOGATION` ↔ `PRODUCTION`. Mudar para `PRODUCTION` exige `confirm_production=true`, `confirmation_phrase="PRODUCAO"`, configuração completa (certificado válido) e bloqueia `provider_name=="fake"` em `APP_ENV=production`. |

### 5.2 Rotas Operacionais (Requer `require_module_enabled("fiscal")` — `403 MODULE_DISABLED` se desligado)

| Método | Caminho | Perfis | Descrição |
|---|---|---|---|
| `GET` | `/api/v1/units/{unit_id}/fiscal/documents` | `OWNER`, `EMPLOYEE` | Lista paginada de notas da unidade (filtros: `status`, `doc_type`, `work_order_id`, `q`, `page`, `page_size`). |
| `GET` | `/api/v1/units/{unit_id}/fiscal/documents/{id}` | `OWNER`, `EMPLOYEE` | Detalhe completo da nota, snapshot dos itens e histórico de `attempts`. |
| `POST` | `/api/v1/units/{unit_id}/fiscal/work-orders/{work_order_id}/emit` | `OWNER`, `EMPLOYEE` | Emissão manual e idempotente para OS elegível (bloqueia `DRAFT` e `CANCELED`; `doc_type`: `NFSE` \| `NFCE` \| `NFE`, `recipient_override` opcional, `service_code_override` opcional). |
| `POST` | `/api/v1/units/{unit_id}/fiscal/documents/{id}/retry` | `OWNER`, `EMPLOYEE` | Reenvia nota com status `REJECTED` ou `ERROR`. |
| `POST` | `/api/v1/units/{unit_id}/fiscal/documents/{id}/refresh-status` | `OWNER`, `EMPLOYEE` | Consulta status no provedor (especialmente para notas `PROCESSING`), atualiza status e salva XML/PDF ao autorizar. |
| `POST` | `/api/v1/units/{unit_id}/fiscal/documents/{id}/cancel` | `OWNER` (recomendado; confirmar no `openapi.yaml`) | Cancela nota `AUTHORIZED` exigindo `reason` (`min_length=15`) com registro em `audit_logs`. |
| `GET` | `/api/v1/units/{unit_id}/fiscal/documents/{id}/xml` | `OWNER`, `EMPLOYEE` | Download do XML autorizado (`application/xml`). |
| `GET` | `/api/v1/units/{unit_id}/fiscal/documents/{id}/pdf` | `OWNER`, `EMPLOYEE` | Download do PDF/DANFE (`application/pdf`). |

### 5.3 Catálogo de Códigos de Erro (`ErrorResponse`)

- `MODULE_DISABLED` (`403`): Módulo Nota Fiscal desligado nesta unidade.
- `FISCAL_CONFIG_INCOMPLETE` (`409`): Configuração fiscal incompleta (impede ligar módulo ou mudar para produção).
- `FISCAL_TYPE_DISABLED` (`409`): O tipo de nota escolhido (`NFSE`/`NFCE`/`NFE`) não está habilitado na configuração da unidade.
- `FISCAL_WORK_ORDER_NOT_ELIGIBLE` (`409`): Ordem de Serviço inexistente na unidade, cancelada ou sem valor válido.
- `FISCAL_NO_ELIGIBLE_ITEMS` (`422`): A OS não possui itens de serviço (para NFS-e) ou itens de produto (para NFC-e/NF-e).
- `FISCAL_ITEM_MISSING_TAX_DATA` (`422`): Produto sem NCM/CFOP ou serviço sem código de serviço configurado.
- `FISCAL_RECIPIENT_INCOMPLETE` (`422`): Destinatário sem CPF/CNPJ ou endereço completo exigido para NF-e.
- `FISCAL_INVALID_CERTIFICATE` (`422`): Certificado `.pfx`/`.p12` inválido, vazio, maior que 5 MB ou senha incorreta.
- `FISCAL_PRODUCTION_CONFIRMATION_REQUIRED` (`422`): Confirmação explícita obrigatória para ativar ambiente de produção.
- `FISCAL_DOCUMENT_NOT_FOUND` (`404`): Nota fiscal não encontrada nesta unidade.
- `FISCAL_DOCUMENT_NOT_RETRYABLE` (`409`): Somente notas com status `REJECTED` ou `ERROR` podem ser reenviadas.
- `FISCAL_DOCUMENT_CANNOT_CANCEL` (`409`): Somente notas `AUTHORIZED` podem ser canceladas.
- `FISCAL_FILE_NOT_AVAILABLE` (`404`): XML ou PDF ainda não disponível para esta nota.

---

## 6. Pedidos de Contratos, Hooks e Variáveis Entre Papéis

1. **`@techlead`:** Publicar `DEC-011`, atualizar `docs/ARQUITETURA.md` (Seção 5.22) e `docs/api/openapi.yaml` (`1.0.0-phase6`) com os endpoints e schemas da Seção 5.
2. **`@ux`:** Especificar em `docs/design/fluxos/fiscal-nota-fiscal.md` a tela `Configurações > Nota Fiscal` (exclusiva OWNER, com status de completude e confirmação explícita Homologação -> Produção), atalho em `Configurações > Módulos` quando `FISCAL_CONFIG_INCOMPLETE`, botão/modal `"Emitir Nota"` na OS (com suporte a complemento de endereço/CPF na NF-e se necessário), tela `/notas-fiscais` (status, PDF/XML, reenviar, cancelar com motivo, histórico de tentativas) e catálogo exato de `data-testid`.
3. **`@backend`:**
   - `backend/app/config.py`: `fiscal_encryption_key`, `fiscal_provider`, `storage_dir`.
   - `backend/pyproject.toml`: `cryptography` e `python-multipart` (versões fixadas compatíveis).
   - `backend/app/core/contracts/inventory.py` + `inventory/service.py`: adicionar `cest: str | None` em `InventoryItemSnapshot`.
   - `backend/app/core/contracts/work_orders.py` + `work_orders/service.py` + `models.py`/`schemas.py`: `WorkOrderFiscalSnapshot`, `WorkOrderFiscalItemSnapshot`, `get_fiscal_snapshot(db, unit_id, work_order_id)` e campo opcional `service_code: str | None` em `WorkOrderItem`.
   - `backend/app/core/contracts/fiscal.py` + `core/modules/service.py`: contrato `FiscalConfigStatusContract` (`is_config_complete(db, unit_id) -> bool`) no `service_registry` para validar ativação do módulo `fiscal` contra `fiscal_unit_configs`.
4. **`@devops`:** Garantir `FISCAL_ENCRYPTION_KEY`, `FISCAL_PROVIDER=fake` e `STORAGE_DIR=/app/storage` nos arquivos Compose/`.env.example`, além do backup/restauração do diretório `/app/storage/fiscal`.
5. **`@seguranca`:** Validar desenho criptográfico, ausência de vazamento de segredos, upload de certificado, prevenção de path traversal e proteção de idempotência/transações.

---

## 7. Perguntas Objetivas para o Dono Levar ao Contador

*(Não presumir nenhuma resposta tributária no sistema; preencher na configuração da unidade após retorno contábil)*

1. **CNPJ e Regime por Unidade:** A Borracharia e a Mecânica de Motos possuem CNPJs distintos ou operam no mesmo CNPJ? Qual o regime tributário de cada uma (MEI, Simples Nacional, Lucro Presumido ou Lucro Real)?
2. **Tipos de Nota por Unidade:** Quais documentos cada unidade é obrigada (ou deseja) emitir: **NFS-e** (mão de obra), **NFC-e** (venda ao consumidor no balcão) e/ou **NF-e** (faturamento para empresas, frotas, caminhões/tratores)?
3. **Inscrições e Credenciamento:** Quais são a Inscrição Estadual (IE) e a Inscrição Municipal (IM) de cada unidade? Ambas já estão credenciadas na SEFAZ estadual (para NF-e/NFC-e) e na Prefeitura (para NFS-e)?
4. **Séries e Numeração Inicial:** Qual a série e o próximo número oficial a utilizar para NFS-e (RPS), NFC-e e NF-e sem colidir com notas já emitidas anteriormente?
5. **Código de Serviço e ISS (NFS-e):** Qual código da lista de serviços (LC 116/2003 e código municipal) deve ser usado para serviços de borracharia (remendo, vulcanização, montagem, balanceamento) e para serviços de mecânica de motos? Qual a alíquota de ISS aplicável e se há retenção ou anexo específico do Simples?
6. **NCM, CEST e CFOP dos Produtos:** Para pneus novos, pneus usados/remold, câmaras de ar, bicos/válvulas, óleos lubrificantes e peças de moto, quais os **NCMs**, **CESTs** (itens com ICMS-ST) e **CFOPs** corretos (ex.: `5102` vs `5405`)?
7. **Regras de Tributação (CSOSN / CST / PIS / COFINS):** Qual o CSOSN (Simples Nacional, ex.: `102` vs `500`) ou CST ICMS e os códigos CST de PIS/COFINS aplicáveis? Há regra especial para venda de pneus usados/remold no estado?
8. **Token CSC da NFC-e:** Caso emita NFC-e, qual é o **ID do CSC** e o **Código CSC** gerados no portal da SEFAZ estadual para geração do QR Code?
9. **Certificado Digital A1:** O certificado digital modelo **A1** (`.pfx`/`.p12`, validade 1 ano) já foi emitido em nome de cada CNPJ emitente e sua senha está disponível?
10. **Provedor de API Fiscal:** Qual empresa integradora de API fiscal (ex.: Focus NFe, Nuvem Fiscal, PlugNotas, Webmania etc.) o contador recomenda contratar para produção e homologação?
