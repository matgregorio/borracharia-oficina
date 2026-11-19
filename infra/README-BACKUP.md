# Procedimentos Operacionais de Backup e Recuperação de Desastres (`infra/README-BACKUP.md`)

Este documento estabelece as diretrizes técnicas, rotinas automatizadas, procedimentos de restauração e salvaguarda de dados para o banco de dados PostgreSQL e para os arquivos fiscais autorizados (XMLs e PDFs) do sistema de gestão da **Borracharia e Mecânica de Motos**, em conformidade com as diretrizes de `docs/05-devops.md`, `docs/08-especialista-fiscal.md`, `docs/PROJETO.md`, `DEC-010` e `DEC-011`.

---

## 1. Visão Geral e Arquitetura

O sistema adota uma política de salvaguarda de dados multicamadas projetada para garantir zero perda de dados (incluindo registros fiscais e XMLs autorizados exigidos legalmente) em caso de falha de hardware, corrupção ou erro operacional no servidor (notebook Linux dedicado):

| Componente | Especificação |
|---|---|
| **Dump do Banco (PostgreSQL)** | `pg_dump` consistente com limpeza prévia (`--clean --if-exists --no-owner --no-acl`) compactado com `gzip -9` |
| **Arquivos Fiscais (XML/PDF)** | Compactação do diretório `/app/storage/fiscal` (volume `borracharia_prod_generated_files` montado em `:ro` no container `backup`) via `tar -czf` quando o diretório existir |
| **Padrão de Nomenclatura** | Banco: `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz` <br> Fiscal: `backup-borracharia-fiscal-YYYYMMDD-HHMMSS.tar.gz` |
| **Checksum de Integridade** | Arquivo acompanhante `.sha256` gerado imediatamente para cada artefato (`.sql.gz` e `.tar.gz`) |
| **Volume de Destino (Backups)** | Volume Docker gerenciado `borracharia_prod_backups_data` montado em `/backups` |
| **Volume de Origem (Fiscais)** | Volume Docker gerenciado `borracharia_prod_generated_files` montado em `/app/storage` (`rw` no `backend` UID `10001`, `:ro` no `backup` UID `10002`) |
| **Destino em Nuvem** | Google Drive via `rclone` (escopo restrito `drive.file`) |
| **Política de Retenção** | 30 dias com expurgo automático local e remoto (aplicado tanto ao `.sql.gz`/`.sha256` quanto ao `-fiscal-*.tar.gz`/`.sha256`) |
| **Agendamento** | Diário às **03:00** no fuso horário oficial **`America/Sao_Paulo`** |
| **Credenciais e Chaves** | Zero senhas em linha de comando; autenticação via arquivo `.pgpass` efêmero (`0600`). Certificados A1 e credenciais fiscais ficam criptografados no banco com `FISCAL_ENCRYPTION_KEY` (armazenada fora do banco, no `.env`). |

> **Atenção crítica de Recuperação de Desastres (`FISCAL_ENCRYPTION_KEY`):** Os certificados digitais A1 (`.pfx`/`.p12`), senhas e credenciais de provedor fiscal são gravados criptografados em repouso no PostgreSQL usando `FISCAL_ENCRYPTION_KEY`. Os XMLs/PDFs autorizados ficam em `/app/storage/fiscal`. Em caso de perda total do notebook e restauração em um novo servidor, restaure também o valor original de `FISCAL_ENCRYPTION_KEY` no `.env` (guardado em cofre seguro fora do repositório); caso uma nova chave seja gerada, será necessário reenviar o certificado A1 e as credenciais na tela **Configurações > Nota Fiscal**.

---

## 2. Variáveis de Configuração no `.env`

Todas as variáveis operacionais são lidas do arquivo `.env` (nunca versionado com valores reais):

```dotenv
# Fuso horário do container de backup
TZ=America/Sao_Paulo

# Armazenamento persistente de recibos e XMLs/PDFs fiscais (Fase 6)
STORAGE_DIR=/app/storage
FISCAL_PROVIDER=fake
# Chave simétrica Fernet (32 bytes em base64 url-safe) — NUNCA versionar valor real
# Gere com: openssl rand -base64 32 | tr '+/' '-_'
FISCAL_ENCRYPTION_KEY=<PREENCHER_COM_OPENSSL_RAND_BASE64_32>

# Horário de execução diária (formato 24h)
BACKUP_SCHEDULE_TIME=03:00

# Retenção em dias (padrão: 30)
BACKUP_RETENTION_DAYS=30

# Executar backup imediatamente ao subir o container (true|false)
BACKUP_ON_STARTUP=false

# Habilitar envio ao Google Drive via rclone
BACKUP_RCLONE_ENABLED=false
RCLONE_REMOTE_NAME=gdrive
RCLONE_REMOTE_PATH=borracharia-backups
RCLONE_CONFIG_DIR=./infra/rclone
```

---

## 3. Comandos Operacionais de Backup (`scripts/backup.sh`)

O script `scripts/backup.sh` centraliza a operação do serviço de backup:

### 3.1 Disparar backup imediato
Gera uma cópia de segurança sob demanda do PostgreSQL (e dos XMLs/PDFs fiscais de `/app/storage/fiscal`, quando existentes) com validação e geração de checksums SHA-256:
```bash
./scripts/backup.sh run
# ou simplesmente:
./scripts/backup.sh
```

### 3.2 Listar backups existentes
Exibe todos os arquivos de dump, arquivos fiscais compactados e respectivos checksums armazenados no volume `/backups`:
```bash
./scripts/backup.sh list
```

### 3.3 Consultar status e logs
Exibe o resultado da última execução e as últimas linhas do arquivo de log operacional (`/backups/backup.log`):
```bash
./scripts/backup.sh status
```

### 3.4 Validar integridade de um arquivo de backup
Testa a descompactação do arquivo `.sql.gz` ou `.tar.gz` (incluindo estrutura `tar` para backups fiscais) e confere o hash SHA-256:
```bash
./scripts/backup.sh verify backup-borracharia-20261118-030000.sql.gz
./scripts/backup.sh verify backup-borracharia-fiscal-20261118-030000.tar.gz
```

---

## 4. Procedimento de Restauração e Recuperação de Desastres (`scripts/restore-backup.sh`)

A restauração de dados é uma operação crítica e destrutiva que substitui a base ativa (e, quando aplicável, `/app/storage/fiscal`) pelo conteúdo do backup. O script `scripts/restore-backup.sh` executa um protocolo seguro em 7 passos:

### 4.1 Passos automáticos executados pelo script de restauração:
1. **Validação Prévia de Integridade e Segurança**: Checagem dos arquivos com `gzip -t`, verificação dos hashes `.sha256` e inspeção prévia do `.tar.gz` fiscal contra *path traversal* (rejeita caminhos absolutos, `..`, symlinks, hardlinks e dispositivos). Nomes de arquivos são sanitizados contra *command injection*.
2. **Backup Preventivo de Salvaguarda**: O estado atual do banco e de `/app/storage/fiscal` é salvo automaticamente via `run-backup.sh` antes de qualquer alteração destrutiva.
3. **Isolamento de Conexões e Escritas**:
   - O container da API (`backend`) é temporariamente paralisado para evitar novas escritas no banco e no volume `generated_files`.
   - Conexões abertas no PostgreSQL são terminadas via `pg_terminate_backend`.
4. **Restauração Transacional Atômica do Banco**:
   - A base é restaurada em transação única (`--single-transaction` com `--set ON_ERROR_STOP=on`). Em caso de falha, ocorre rollback automático.
5. **Restauração Atômica dos XMLs/PDFs Fiscais (`/app/storage/fiscal`)**:
   - Quando existe um arquivo fiscal correspondente (`backup-borracharia-fiscal-YYYYMMDD-HHMMSS.tar.gz`), ou informado explicitamente via `--fiscal-file` / `--fiscal-only`, o conteúdo é validado membro a membro em Python (`tarfile`), extraído em diretório temporário de *staging* sob o usuário `10001:10001` (`appuser`) com permissões `0755`/`0644` e trocado atomicamente em `/app/storage/fiscal` (com rollback automático em caso de erro).
6. **Validação Pós-Restauração**:
   - Execução de queries de contagem no PostgreSQL (`information_schema.tables`, `units`, `users`, `clients`, `vehicles`, `unit_modules`) e contagem de arquivos em `/app/storage/fiscal`.
7. **Reinicialização do Backend**:
   - O serviço `backend` é iniciado e volta a responder normalmente.

### 4.2 Executando a restauração a partir de arquivo local:
```bash
# Restaura banco + arquivo fiscal correspondente do mesmo timestamp (se existir)
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz
```
*O script solicitará a digitação de `RESTAURAR` para confirmação antes de prosseguir.*

Opções adicionais úteis:
```bash
# Execução não interativa
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --yes

# Especificar um arquivo fiscal diferente ou pular a restauração fiscal
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --fiscal-file backup-borracharia-fiscal-20261118-030000.tar.gz
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --skip-fiscal

# Restaurar SOMENTE os XMLs/PDFs fiscais (sem alterar o PostgreSQL)
./scripts/restore-backup.sh --fiscal-only backup-borracharia-fiscal-20261118-030000.tar.gz
```

### 4.3 Executando a restauração a partir de arquivo no Google Drive:
Caso o servidor tenha sido reinstalado do zero e os backups estejam apenas na nuvem (baixa o `.sql.gz` e, se disponível no mesmo timestamp remoto, o `-fiscal-*.tar.gz`):
```bash
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --from-remote
```

---

## 5. Segurança e Proteção de Dados

1. **Usuário não root e Montagem Somente Leitura (`:ro`)**: O container `backup` executa sob a identidade não privilegiada `backupuser` (UID `10002`) e monta `generated_files:/app/storage:ro`, não podendo modificar nem apagar XMLs fiscais originais em produção. Na restauração fiscal, a extração ocorre em processo efêmero isolado com UID `10001` (`appuser`) para preservar exatamente o dono esperado pelo `backend`.
2. **Zero Senhas em Texto Claro**: A senha de banco nunca é passada como argumento de comando nem exposta na tabela de processos (`ps`). O script utiliza arquivo `.pgpass` efêmero com permissão `0600` e limpeza garantida via `trap EXIT INT TERM`.
3. **Proteção contra Path Traversal, Tar-Slip e Command Injection**: Nomes de arquivos passam por `basename` e regex estrita `^[a-zA-Z0-9._-]+$`, são passados via variáveis de ambiente (`-e`), e arquivos `.tar.gz` fiscais são validados antes e durante a extração para bloquear caminhos absolutos, `..`, symlinks, hardlinks e dispositivos especiais.
4. **Permissões Restritas nos Artefatos de Backup**: Diretório `/backups` com `0700` e artefatos `.sql.gz`, `.tar.gz` e `.sha256` com `0600`.
5. **Escopo Restrito do Google Drive**: O `rclone` é configurado com escopo `drive.file`, garantindo que o container só tenha acesso aos arquivos criados por ele mesmo, sem acesso a outros arquivos pessoais do dono da oficina.
6. **Isolamento de Rede**: O container `db` não possui portas expostas no host em produção, comunicando-se exclusivamente pela rede interna `borracharia_prod_net`.
