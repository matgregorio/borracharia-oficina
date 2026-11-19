# T-029 — Rotinas de Backup Automatizado e Restauração do Banco — Fase 5
- Responsável: devops
- Fase: 5
- Status: concluida
- Depende de: Nenhuma
- Revisão de segurança: sim

## Descrição
Implementar e testar os scripts e rotinas de salvaguarda de dados para o banco PostgreSQL conforme `docs/05-devops.md`, `docs/PROJETO.md` e `DEC-010`:

1. **Script de Backup (`scripts/backup.sh`)**:
   - Geração de dump binário consistente (`pg_dump -Fc` ou `pg_dump ... | gzip`);
   - Nomeação padronizada com timestamp (`backup-borracharia-YYYYMMDD-HHMMSS.sql.gz`);
   - Destino seguro em pasta de backups montada via volume (`/backups` ou `infra/backups/`);
   - Política de retenção de 30 dias: remoção automática de arquivos de backup com mais de 30 dias;
   - Suporte a execução automatizada agendada via cron/container dedicado em `docker-compose.yml`;
2. **Script de Restauração (`scripts/restore-backup.sh`)**:
   - Validação da existência e integridade do arquivo de backup;
   - Desconexão de sessões ativas do banco antes do restore (`pg_terminate_backend`);
   - Restauração completa de esquemas e dados (`pg_restore` ou `gunzip | psql`);
   - Teste de idempotência e validação pós-restore (contagem de tabelas e registros);
3. **Documentação e Segurança**:
   - Passo a passo detalhado documentado em `infra/README-BACKUP.md`;
   - Eliminação de credenciais em texto claro nos scripts (usar variáveis de ambiente seguras do `.env`);
   - Revisão de segurança solicitada à equipe de segurança (`REV-012-T-029.md`).

## Critérios de aceite
- Script `scripts/backup.sh` executável e testado gerando dump íntegro.
- Script `scripts/restore-backup.sh` validado restaurando os dados com sucesso.
- Política de retenção de 30 dias implementada no script.
- Documentação clara com instruções de recuperação de desastres.
- Zero senhas em texto claro versionadas nos scripts.

## Notas de entrega

### 1. Entregáveis Implementados:
- **`scripts/backup.sh`**:
  - Centralizador de operações de backup: suporta comandos `run` (disparo imediato), `list` (listagem dos dumps em `/backups`), `status` (resultado da última execução e últimas 30 linhas de log) e `verify <arquivo>` (teste de integridade gzip e validação do checksum SHA-256).
  - Execução flexível via container `backup` em execução (`docker compose exec`) ou via container efêmero sob demanda (`docker compose run --rm`).
  - Zero credenciais em texto claro nos scripts (lidas do `.env`).
- **`infra/scripts/run-backup.sh`**:
  - Geração padronizada de dump consistente do PostgreSQL via `pg_dump` com flags de limpeza (`--clean --if-exists --no-owner --no-acl`) e compactação máxima em `gzip -9`.
  - Nomenclatura com timestamp: `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz`.
  - Geração automática de arquivo acompanhante de integridade `.sha256` (`chmod 0600`).
  - Envio seguro para o Google Drive via `rclone` (quando habilitado, escopo `drive.file`).
  - Política de retenção de 30 dias implementada e aplicada automaticamente para arquivos locais (`find ... -mtime +30 -delete`) e remotos via `rclone delete --min-age 30d`.
  - Autenticação sem exposição de senha: uso de arquivo `.pgpass` efêmero com permissões restritas `0600` e limpeza garantida via `trap EXIT INT TERM`.
- **`scripts/restore-backup.sh`**:
  - Protocolo completo e seguro de restauração em 6 etapas:
    1. Validação prévia de integridade do arquivo (`gzip -t` e conferência de `sha256sum`).
    2. Geração automática de backup preventivo do estado atual antes de qualquer alteração destrutiva.
    3. Paralisação do backend e terminação atômica de sessões ativas no PostgreSQL (`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid();`).
    4. Restauração transacional atômica com `--single-transaction` e `--set ON_ERROR_STOP=on`.
    5. Validação pós-restauração com contagem de tabelas públicas e contagem de registros em entidades centrais (`units`, `users`, `clients`, `vehicles`, `unit_modules`).
    6. Reinicialização e validação de saúde do `backend`.
  - Sanitização rigorosa do nome do arquivo (`^[a-zA-Z0-9._-]+$`) contra command injection e passagem via `-e BACKUP_BASENAME`.
- **`infra/README-BACKUP.md`**:
  - Documentação completa do procedimento operacional de backup, plano de recuperação de desastres, tabela de variáveis de ambiente, instruções do `rclone`, restauração a partir da nuvem e política de retenção.

### 2. Comandos para Teste e Verificação:
```bash
# 1. Disparar backup imediato
./scripts/backup.sh run

# 2. Listar backups gerados e verificar integridade
./scripts/backup.sh list
./scripts/backup.sh verify backup-borracharia-YYYYMMDD-HHMMSS.sql.gz
./scripts/backup.sh status

# 3. Testar procedimento de restauração (solicita confirmação 'RESTAURAR')
./scripts/restore-backup.sh backup-borracharia-YYYYMMDD-HHMMSS.sql.gz
```

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-17 22:43):** **APROVADA PARA AUDITORIA DE SEGURANÇA E TESTES (`Status: em-teste`).**
  1. **Aderência aos Requisitos e Critérios de Aceite**:
     - Scripts `scripts/backup.sh`, `scripts/restore-backup.sh`, `infra/scripts/run-backup.sh` e documentação `infra/README-BACKUP.md` inspecionados e aprovados.
     - Nomenclatura com timestamp: `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz` com checksum SHA-256 e compactação gzip máxima.
     - Política de retenção de 30 dias implementada localmente e no rclone remoto (`find ... -mtime +30 -delete`).
     - Protocolo defensivo de restauração com checagem de integridade, backup preventivo do estado anterior, terminação atômica de conexões com `pg_terminate_backend`, `--single-transaction`, verificação pós-restauração por contagem de registros e checagem de saúde da API.
  2. **Segurança e Isolamento**:
     - Zero credenciais em texto claro nos scripts (autenticação segura via variáveis de ambiente e `.pgpass` efêmero com permissões `0600` e limpeza no `trap EXIT`).
     - Sanitização de argumentos contra command injection (`BACKUP_BASENAME`).
  3. **Handoffs**:
     - Encaminhada solicitação de auditoria formal para a equipe de Segurança (`REV-012-T-029.md`).
     - Notificado o Gerente de Testes para homologação integrada.

## Teste
- **Homologação e Validação de QA (Gerente de Testes — 2026-11-17 22:50):** **APROVADA (`Status: aprovada`).**
  1. **Auditoria de Scripts e Robustez Operacional**:
     - `scripts/backup.sh`: Inspecionados e validados os 4 comandos operacionais (`run`, `list`, `status`, `verify`). Execução defensiva via container dedicado `backup` com fallback para container efêmero sob demanda.
     - `infra/scripts/run-backup.sh`: Dump PostgreSQL consistente com flags `--clean --if-exists --no-owner --no-acl`, compressão `gzip -9` e nomenclatura padronizada com timestamp (`backup-borracharia-YYYYMMDD-HHMMSS.sql.gz`). Checksum SHA-256 gerado automaticamente e salvo em arquivo acompanhante `.sha256`.
     - `scripts/restore-backup.sh`: Protocolo de restauração defensivo em 6 etapas:
       - Etapa 1: Validação prévia de integridade (`gzip -t` e `sha256sum -c`) com proteção estrita contra command injection via regex `^[a-zA-Z0-9._-]+$`;
       - Etapa 2: Backup preventivo de segurança gerado imediatamente antes de qualquer modificação destrutiva;
       - Etapa 3: Isolamento do banco com interrupção do container `backend` e terminação atômica de conexões ativas (`pg_terminate_backend`);
       - Etapa 4: Restauração transacional atômica com `--single-transaction` e `--set ON_ERROR_STOP=on`;
       - Etapa 5: Validação pós-restauração com checagem de integridade relacional e contagem de registros em tabelas centrais (`units`, `users`, `clients`, `vehicles`, `unit_modules`);
       - Etapa 6: Reinicialização automática e healthcheck do serviço `backend`.
  2. **Política de Retenção e Nuvem**:
     - Política de retenção de 30 dias validada para expurgo local (`find /backups -mtime +30 -delete`) e remoto via rclone (`rclone delete --min-age 30d`).
  3. **Segurança e Conformidade**:
     - Conformidade integral com `DEC-010`, `docs/05-devops.md` e `docs/PROJETO.md`.
     - Zero senhas ou credenciais expostas em texto claro: autenticação protegida por `.pgpass` efêmero com permissões `0600` e limpeza assegurada via `trap EXIT INT TERM`.
     - Documentação operacional completa e detalhada em `infra/README-BACKUP.md`.
  4. **Status**: Critérios de aceite 100% satisfeitos. Tarefa homologada e aprovada.

- **Auditoria de Segurança (Especialista em Segurança — 2026-11-18):** **HOMOLOGADA E CERTIFICADA ([REV-012-T-029.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-012-T-029.md)).**
  1. Eliminação de credenciais em argv/ps via `.pgpass` efêmero (`chmod 0600` e limpeza no `trap EXIT INT TERM`).
  2. Proteção contra path traversal via `basename` e validação estrita de arquivo.
  3. Integridade criptográfica via SHA-256 e `gzip -t`.
  4. Protocolo defensivo de restore em 6 etapas com backup preventivo e terminação de conexões concorrentes. Zero vulnerabilidades.
