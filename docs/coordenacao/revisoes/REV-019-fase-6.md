# REV-019 — Consolidada da Fase 6 (T-031 a T-038 — Módulo Nota Fiscal `fiscal` e Backup de XMLs)
- Resultado: aprovado

## Achados
Nenhum achado impeditivo ou vulnerabilidade pendente. Todas as tarefas com revisão de segurança obrigatória da **Fase 6 (Módulo de Nota Fiscal `fiscal` — entregue completo e desabilitado por padrão nas duas unidades)** foram auditadas individualmente e consolidadas neste relatório:
- **`T-031` (`REV-014-T-031.md`):** Plano Técnico e Fiscal (`docs/fiscal/PLANO.md`) — **Aprovado** (6 recomendações shift-left incorporadas).
- **`T-036` (`REV-015-T-036.md`):** Variáveis Fiscais, Persistência e Backup/Restauração de XMLs Autorizados — **Aprovado**.
- **`T-033` (`REV-016-T-033.md`):** Preparação de Núcleo, Contratos, Migração `0007_fiscal.py` e Integração Backend — **Aprovado**.
- **`T-034` (`REV-017-T-034.md`):** Implementação Backend e Frontend do Módulo `fiscal` — **Aprovado** (6 correções de código verificadas na reverificação).
- **`T-035` (`REV-018-T-035.md`):** Integração Frontend, Campos Fiscais Condicionais e Polimento — **Aprovado**.

---

## Certificação Consolidada de Segurança e Integridade da Fase 6

### 1. Criptografia em Repouso e Gestão de Segredos (`FISCAL_ENCRYPTION_KEY`)
- **Chave fora do banco e validação fail-fast (`backend/app/config.py:36-63`, `docker-compose.yml:79-81`, `.env.example:69-79`):**
  - `validate_production_secrets` rejeita inicialização fora de `{"development", "test"}` caso `FISCAL_ENCRYPTION_KEY` esteja ausente, tenha menos de 32 caracteres, baixa entropia (`< 8` caracteres distintos) ou contenha placeholders (`<PREENCHER`, `CHANGE-IN-PRODUCTION`, `DEV-ONLY`, `TEST-ONLY`).
  - `docker-compose.yml:79` exige `${FISCAL_ENCRYPTION_KEY:?Defina FISCAL_ENCRYPTION_KEY no arquivo .env}`, enquanto `docker-compose.dev.yml:78` e `docker-compose.test.yml:81,168` usam chaves Fernet efêmeras de 32 bytes exclusivas de dev/teste.
- **Fernet (`AES-128-CBC + HMAC-SHA256`) em repouso (`backend/app/modules/fiscal/crypto.py:45-149`, `models.py:88-96`, `service.py:334-353,411-412`):**
  - Certificado A1 (`certificate_pfx_encrypted` `BYTEA`), senha do certificado (`certificate_password_encrypted` `TEXT`), credenciais de API (`provider_credentials_encrypted` `TEXT`) e token CSC (`csc_token_encrypted` `TEXT`) são criptografados antes da gravação no PostgreSQL.
  - Em `PUT /api/v1/units/{unit_id}/fiscal/config` (`service.py:334-353`), campos secretos omitidos ou nulos preservam o valor criptografado existente.

### 2. Upload de Certificado A1 (`.pfx`/`.p12`) e Prevenção de Path Traversal
- **Validação criptográfica real PKCS#12 (`backend/app/modules/fiscal/routes.py:93-112`, `crypto.py:151-250`):**
  - Leitura limitada a `MAX_CERTIFICATE_SIZE_BYTES + 1` (`5 MB + 1 byte`) antes do processamento em memória (`routes.py:102`), prevenindo exaustão de RAM.
  - Extensão restrita a `.pfx`/`.p12`, sanitização de `certificate_filename` (`os.path.basename` + regex `[^A-Za-z0-9._-]+`, nunca salvo em disco com nome do usuário) e parse PKCS#12 real via `pkcs12.load_key_and_certificates` com a senha informada (`crypto.py:201-217`), extraindo `certificate_subject` e `certificate_expires_at` diretamente do X.509 e rejeitando certificados vencidos ou inválidos com `422 FISCAL_INVALID_CERTIFICATE`.
- **Armazenamento seguro de XML e PDF (`backend/app/modules/fiscal/storage.py:29-107`, `routes.py:301-346`):**
  - Arquivos gravados exclusivamente por UUIDs do servidor em `STORAGE_DIR/fiscal/{unit_id}/{document_id}.{xml|pdf}` com escrita atômica (`.tmp` + `os.replace`), permissões `0755`/`0644` e verificação `is_relative_to(fiscal_base)`.
  - Respostas de download incluem `Content-Disposition: attachment` com nome gerado pelo servidor e `X-Content-Type-Options: nosniff`.

### 3. Zero Exposição de Segredos e de Custos (`EMPLOYEE` vs `OWNER`)
- **Schemas e memória (`backend/app/modules/fiscal/schemas.py:40-90,261-350`, `providers/base.py:15-47`, `service.py:376-391,420-433,1039-1060`):**
  - `FiscalUnitConfigResponse` (mesmo para `OWNER`) retorna apenas flags booleanas (`has_provider_credentials`, `has_csc`, `has_certificate`, `has_certificate_password`) e metadados públicos do certificado.
  - `FiscalIssuerData` anota todos os segredos em memória com `field(repr=False)` (`providers/base.py:42-46`).
  - `audit_logs` e `fiscal_attempts` registram apenas resumos sanitizados (`_sanitize_error_message`), sem tokens, senhas ou chaves.
- **Segregação de custos (`backend/app/core/contracts/work_orders.py:24-71`, `work_orders/service.py:982-1031`, `fiscal/service.py:759-819`):**
  - `WorkOrderFiscalSnapshot`, `WorkOrderFiscalItemSnapshot` e `items_snapshot_json` excluem integralmente `cost_price`, `total_cost`, `total_profit` e `margin_percent`, garantindo que `EMPLOYEE` nunca receba dados de custo/margem ao consultar notas fiscais.

### 4. Tripla Proteção, RBAC, Módulo Desligado por Padrão e Confirmação de Produção
- **Módulo desligado por padrão (`backend/app/core/modules/catalog.py:97-105`, `seed.py:76-90`, `frontend/src/App.tsx:89-114,589-607`, `ProductFormPage.tsx:39,186-192,556-636`, `ProductDetailPage.tsx:26,307-354`, `WorkOrderDetailPage.tsx:38,147-150,488-492,584-586,685-698`):**
  - `fiscal` nasce com `is_enabled = False` nas duas unidades; rotas operacionais respondem `403 MODULE_DISABLED` (`routes.py:156,186,208,238,262,286,308,332`), e a UI remove do DOM os campos fiscais (`ncm`, `cfop`, `cest`, `service_code`), o botão `"Emitir Nota"` e a rota `/notas-fiscais`.
- **Ativação condicionada e RBAC (`backend/app/core/modules/service.py:65-81,150-160`, `fiscal/routes.py:51-136,276-299`, `fiscal/service.py:438-506`):**
  - Rotas `/fiscal/config*` exigem `require_unit_access` + `require_owner` (sem `require_module_enabled`), permitindo ao `OWNER` configurar a unidade antes de ligar o módulo.
  - Ligar `fiscal` sem configuração completa retorna `409 FISCAL_CONFIG_INCOMPLETE`.
  - Alternar para `PRODUCTION` ocorre exclusivamente via `POST .../fiscal/config/environment` (`OWNER`), exigindo `confirm_production=true`, `confirmation_phrase="PRODUCAO"`, configuração completa, certificado válido e bloqueando `provider_name == "fake"` fora de `development`/`test` (`409 FISCAL_REAL_PROVIDER_REQUIRED`).
  - Cancelamento de nota autorizada (`POST .../fiscal/documents/{id}/cancel`) é estrito a `OWNER` (`require_owner`, motivo `>= 15` caracteres validado com `422 FISCAL_INVALID_CANCEL_REASON` e trilha em `audit_logs`), com botão `fiscal-cancel-button` oculto para `EMPLOYEE` em `FiscalDocumentsPage.tsx:505`.

### 5. Idempotência, Concorrência e Isolamento de Falhas
- **Emissão manual idempotente e locks curtos (`backend/alembic/versions/0007_fiscal.py:277-295`, `fiscal/service.py:79-95,1100-1371,1373-1760`):**
  - Índice único parcial `uq_fiscal_documents_active_wo_type` em `(unit_id, work_order_id, doc_type) WHERE status <> 'CANCELED'` + `X-Idempotency-Key` escopado por SHA-256 de `(unit_id, work_order_id, doc_type, key)` + `SELECT ... FOR UPDATE` curto em `fiscal_unit_configs` (com descriptografia prévia antes de alocar numeração) e `.with_for_update()` em `retry_document`, `refresh_status` e `cancel_document`.
  - Valores monetários e rateio proporcional de desconto calculados estritamente em `Decimal` (`NUMERIC(12,2)`, `ROUND_HALF_UP`).
  - Falha ou rejeição do provedor registra o estado em `fiscal_documents` e `fiscal_attempts` sem jamais alterar a Ordem de Serviço, o estoque, o caixa ou o fiado.

### 6. Backup e Restauração dos XMLs Fiscais (`infra/scripts/run-backup.sh`, `scripts/backup.sh`, `scripts/restore-backup.sh`)
- O container `backup` (`UID 10002`) monta `generated_files:/app/storage:ro` sem receber `FISCAL_ENCRYPTION_KEY` ou `JWT_SECRET_KEY`, compacta `/app/storage/fiscal` em `backup-borracharia-fiscal-YYYYMMDD-HHMMSS.tar.gz` + `.sha256` (`0600`) com retenção de 30 dias, e `scripts/restore-backup.sh` aplica dupla validação anti-tar-slip/path-traversal em staging com troca atômica e rollback.

---

## Conclusão da Certificação
A **Fase 6 (Módulo de Nota Fiscal `fiscal`) está oficialmente CERTIFICADA E APROVADA** pela Revisão de Segurança e Dados (`seguranca`).
