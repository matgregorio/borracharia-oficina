# T-031 — Plano Técnico Fiscal, Modelo de Dados e Questionário para Contador — Fase 6
- Responsável: fiscal
- Fase: 6
- Status: concluida
- Depende de: Nenhuma (Fase 5 aprovada em REV-013)
- Revisão de segurança: sim

## Descrição
Elaborar o documento técnico `docs/fiscal/PLANO.md` antes da implementação do código do módulo `fiscal`, definindo todos os requisitos de dados, arquitetura de provedor, segurança criptográfica, rotas REST e dúvidas tributárias a validar com o contador:

1. **Dados obrigatórios por tipo de nota (`NFSE`, `NFCE`, `NFE`)**:
   - Emitente (unidade: CNPJ, razão social, nome fantasia, IE/IM, endereço fiscal, regime tributário, série e numeração inicial por tipo);
   - Destinatário/cliente (CPF/CNPJ, nome/razão social, endereço quando exigido por NF-e/NFS-e);
   - Produtos (`ncm`, `cfop`, `cest`, unidade de medida) e serviços (`service_code` municipal / NBS / LC 116).
2. **Desenho de `FiscalProvider`, `FakeFiscalProvider` e Adaptador Real**:
   - Interface abstrata (`emit`, `get_status`, `cancel`, `download_pdf`, `download_xml`);
   - `FakeFiscalProvider` determinístico cobrindo autorização imediata, rejeição fiscal, processamento demorado (assíncrono) e cancelamento;
   - Esqueleto documentado do adaptador real isolado em pacote próprio (sem escolher provedor pago unilateralmente).
3. **Modelo de Dados e Segurança**:
   - Tabelas `fiscal_unit_configs`, `fiscal_documents`, `fiscal_attempts` com valores em `NUMERIC(12,2)` / `Decimal`;
   - Armazenamento criptografado em repouso de certificado A1 (`.pfx`/`.p12`), senha e credenciais do provedor (Fernet/AES-GCM via `FISCAL_ENCRYPTION_KEY`), nunca devolvidos pela API nem logados;
   - Chave de idempotência e proteção contra emissão duplicada em `(unit_id, work_order_id, doc_type)`.
4. **Contrato REST e Códigos de Erro**:
   - Rotas necessárias de configuração fiscal, upload de certificado, alteração de ambiente, emissão manual por OS, listagem/detalhe, consulta de status, download de PDF/XML, reenvio, cancelamento e histórico de tentativas para consolidação no `docs/api/openapi.yaml` (`1.0.0-phase6`).
5. **Questionário Objetivo para o Contador**:
   - Lista de perguntas práticas para o dono levar ao contador (regime tributário de cada unidade, tipos de nota aplicáveis, município/código de serviço, séries e numerações atuais, regras de CFOP/CSOSN/CST), sem presumir respostas fiscais no código.

## Critérios de aceite
- Documento `docs/fiscal/PLANO.md` publicado com todas as 5 seções completas.
- Alinhado a `DEC-011`, `docs/PROJETO.md` (item 10) e `docs/08-especialista-fiscal.md`.
- Sem presunção de parâmetros tributários fixos (tudo configurável por unidade).
- Tech Lead, UX, Backend, DevOps e Segurança notificados com resumo e pedidos exatos de contrato/hooks/env.

## Notas de entrega
- Publicado `docs/fiscal/PLANO.md` com as 5 seções completas:
  1. Dados obrigatórios e condicionais por tipo de documento (`NFSE`, `NFCE`, `NFE`) no emitente, cliente/destinatário, produtos e serviços, mais regra de separação manual `SERVICE` -> NFS-e e `PRODUCT` -> NFC-e/NF-e.
  2. Desenho de `FiscalProvider`, `FakeFiscalProvider` determinístico (autorização, rejeição, processamento demorado via consulta/polling não-bloqueante, cancelamento) e esqueleto isolado em `providers/real_adapter.py`.
  3. Modelo de dados (`fiscal_unit_configs`, `fiscal_documents`, `fiscal_attempts`) com `NUMERIC(12,2)`/`Decimal`, índice parcial ativo em `(unit_id, work_order_id, doc_type)`, criptografia em repouso (`FISCAL_ENCRYPTION_KEY`) e zero exposição de segredos.
  4. Rotas REST (configuração `OWNER` acessível com módulo desligado + operacionais protegidas por `require_module_enabled("fiscal")`) e catálogo de erros `ErrorResponse`.
  5. Lista objetiva com 10 perguntas para o dono levar ao contador sem presumir respostas fiscais.
- Pedidos de contratos/hooks/env postados no board para `@techlead`, `@ux`, `@backend`, `@devops` e `@seguranca` (#11).
- Atualizado `docs/fiscal/PLANO.md` incorporando integralmente os 6 pontos da revisão shift-left `REV-014-T-031.md` (`csc_id`/`csc_token_encrypted`, parse PKCS#12 real no upload A1, `PUT /config` sem `environment` preservando segredos, validação de `FISCAL_ENCRYPTION_KEY`, bloqueio de OS `DRAFT`/`CANCELED`, locks curtos e zero `cost_price`).

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  - Plano técnico `docs/fiscal/PLANO.md` completo, desacoplado via `core/contracts/`, sem presunção de parâmetros fiscais e com questionário objetivo para o contador.
  - Consolidadas em `DEC-011`, `docs/ARQUITETURA.md` (Seção 5.22) e `docs/api/openapi.yaml` (`1.0.0-phase6`) as definições de RBAC (cancelamento estrito a `OWNER`) e elegibilidade de OS (bloqueio de `DRAFT` e `CANCELED`).
- **Revisão de Segurança (Segurança — 2026-11-18):** **APROVADA (`REV-014-T-031.md`).**
  - Todos os 6 requisitos shift-left (colunas `csc_id`/`csc_token_encrypted`, parse PKCS#12 real em memória com limite de 5 MB, remoção de `environment` do `PUT /config`, validação estrita de `FISCAL_ENCRYPTION_KEY`, locks curtos sem `cost_price` em snapshots e bloqueio de `fake` -> `PRODUCTION` em `APP_ENV=production`) incorporados e verificados.

## Teste
<!-- Não aplicável para entrega documental; validação funcional prevista em T-034 e T-037 -->
