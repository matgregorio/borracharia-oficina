# T-036 — Variáveis Fiscais, Persistência e Backup/Restauração de XMLs Autorizados — Fase 6
- Responsável: devops
- Fase: 6
- Status: concluida
- Depende de: T-029
- Revisão de segurança: sim

## Descrição
Adequar a infraestrutura Docker Compose, variáveis de ambiente e scripts de backup/restauração para suportar com segurança os segredos fiscais e a salvaguarda dos XMLs autorizados da Fase 6:

1. **Consistência de Variáveis Fiscais (`docker-compose*.yml` e `.env.example`)**:
   - Auditar e alinhar `FISCAL_ENCRYPTION_KEY`, `FISCAL_PROVIDER` (padrão `fake`) e `STORAGE_DIR=/app/storage` em `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.test.yml` e `.env.example`;
   - Garantir que `docker-compose.yml` repasse `FISCAL_PROVIDER` além de `FISCAL_ENCRYPTION_KEY` e `STORAGE_DIR`, e que `docker-compose.test.yml` configure chave efêmera de teste + `FISCAL_PROVIDER=fake`, sem segredos reais versionados.
2. **Inclusão dos XMLs Fiscais no Backup e Restauração**:
   - Montar o volume persistente `generated_files:/app/storage:ro` no serviço `backup` em `docker-compose.yml` mantendo usuário não-root;
   - Atualizar `infra/scripts/run-backup.sh` para gerar arquivo compactado (`.tar.gz` + `.sha256`) dos XMLs/PDFs fiscais armazenados em `${STORAGE_DIR}/fiscal` quando existir, aplicando a mesma retenção de 30 dias e envio opcional via `rclone`;
   - Atualizar `scripts/restore-backup.sh` e `scripts/backup.sh` para suportar verificação e restauração do pacote de XMLs fiscais quando disponível, preservando proteção contra path traversal / command injection e `.pgpass` efêmero.
3. **Documentação Operacional**:
   - Atualizar `infra/README.md` e `infra/README-BACKUP.md` documentando geração segura da `FISCAL_ENCRYPTION_KEY`, configuração do `FISCAL_PROVIDER` e procedimento completo de backup e restauração dos XMLs fiscais.

## Critérios de aceite
- Variáveis `FISCAL_ENCRYPTION_KEY`, `FISCAL_PROVIDER` e `STORAGE_DIR` consistentes em todos os arquivos Compose e `.env.example`.
- XMLs fiscais persistidos no volume `generated_files` incluídos no backup com checksum SHA-256, retenção de 30 dias e procedimento de restauração testável/documentado.
- Zero credenciais ou chaves reais versionadas; scripts protegidos contra path traversal e command injection.
- Revisão de segurança obrigatória aprovada.

## Notas de entrega
Entregue em 18/11/2026 por `devops` (#19):
- `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.test.yml` e `.env.example` atualizados com `FISCAL_ENCRYPTION_KEY`, `FISCAL_PROVIDER` (`fake` padrão em dev/teste) e `STORAGE_DIR=/app/storage`; montagem `generated_files:/app/storage:ro` no serviço `backup`.
- `infra/scripts/run-backup.sh`, `scripts/backup.sh`, `scripts/restore-backup.sh` e `infra/backup.Dockerfile` atualizados para backup/verificação/restauração atômica dos XMLs/PDFs fiscais (`.tar.gz` + `.sha256`, retenção 30 dias, proteção anti-tar-slip via Python `tarfile`).
- `infra/README.md` e `infra/README-BACKUP.md` documentados.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18):** **APROVADA PARA VALIDAÇÃO (`Status: em-teste`).**
  - Variáveis `FISCAL_ENCRYPTION_KEY`, `FISCAL_PROVIDER` e `STORAGE_DIR` consistentes em `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.test.yml` e `.env.example` (com falha rápida em produção e chave efêmera exclusiva para dev/teste).
  - Volume `generated_files:/app/storage:ro` conectado ao serviço `backup` (`UID 10002`), compactação e checagem SHA-256 + `tar -tzf` em `run-backup.sh`, retenção de 30 dias e restauração atômica com proteção anti-tar-slip em `restore-backup.sh`.
  - Documentação atualizada em `infra/README.md` e `infra/README-BACKUP.md`.
- **Revisão de Segurança (Segurança — 2026-11-18):** **APROVADA (`REV-015-T-036.md`, #21).**
  - Zero segredos versionados, proteção de credenciais via `.pgpass` `0600`, sanitização estrita de argumentos e dupla barreira anti-path-traversal / anti-tar-slip.
  - Nota repassada à Onda 2 (`@fiscal`/`@backend`): gravar XMLs/PDFs em `/app/storage/fiscal` com `0755`/`0644` para leitura `:ro` pelo `backup` (`UID 10002`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (`Status: aprovada`, 0 bugs abertos).**
  1. **Consistência de Variáveis Fiscais e Chaves Fernet**:
     - Conferidos `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.test.yml` e `.env.example`: `STORAGE_DIR=/app/storage` e `FISCAL_PROVIDER` consistentes em todos os ambientes (`fake` padrão em dev/teste).
     - `docker-compose.yml` exige `${FISCAL_ENCRYPTION_KEY:?...}` em produção sem fallback inseguro; chaves efêmeras de `docker-compose.dev.yml` e `docker-compose.test.yml` verificadas programaticamente via Node (44 chars base64 url-safe, 32 bytes decodificados). Zero segredos reais versionados.
  2. **Backup e Restauração de XMLs/PDFs Fiscais**:
     - Verificado `docker-compose.yml` (`generated_files:/app/storage:ro` no serviço `backup` `10002:10002`), `infra/backup.Dockerfile` (`/app/storage` `10001:10001` `0755`), `infra/scripts/run-backup.sh` (compactação `backup-borracharia-fiscal-YYYYMMDD-HHMMSS.tar.gz` + `.sha256`, checagem `gzip -t` + `tar -tzf`, envio `rclone` e retenção de 30 dias), `scripts/backup.sh` (`verify` com regex `^[a-zA-Z0-9._-]+$`, `-e FILE_BASENAME` e checagem `.tar.gz`), e `scripts/restore-backup.sh` (`--fiscal-file`, `--fiscal-only`, `--skip-fiscal`, autodetecção por timestamp e dupla barreira anti-tar-slip/path-traversal via `awk` + Python `tarfile` em container `backend` `UID 10001` com troca atômica e rollback).
     - Quebra de linha `LF` (`CRLF: false`) validada em `infra/scripts/run-backup.sh`, `infra/scripts/backup-daemon.sh`, `scripts/backup.sh`, `scripts/restore-backup.sh`, `scripts/run-tests.sh` e `infra/backup.Dockerfile`.
  3. **Documentação e Escopo de Execução**:
     - Documentação completa conferida em `infra/README.md` e `infra/README-BACKUP.md`.
     - *Limite de ambiente local*: daemon Docker inativo neste host Windows (`//./pipe/docker_engine` indisponível), portanto execução viva de containers `backup`/`restore-backup.sh` deverá ser rodada em host com Docker ativo na etapa de integração/produção.
     - **0 bugs abertos** em `docs/coordenacao/bugs/`.
