# Guia de Infraestrutura, Instalação do Zero e Operação (`infra/`)

Este documento descreve a arquitetura de containers e o passo a passo completo para preparar o servidor (notebook Linux dedicado), configurar acesso externo HTTPS via Cloudflare Tunnel, configurar backups diários no Google Drive com `rclone`, subir os ambientes de **desenvolvimento**, **testes** e **produção** e operar o sistema no dia a dia.

---

## 1. Visão Geral da Arquitetura de Containers

| Serviço | Imagem / Dockerfile | Usuário (UID:GID) | Porta Exposta no Host (Prod) | Memória Máx. | Função |
|---|---|---|---|---|---|
| `db` | `postgres:16.6-alpine3.20` | `70:70` (`postgres`) | **Nenhuma** (rede interna `5432`) | `512 MB` | Banco PostgreSQL 16 com volume persistente `borracharia_prod_postgres_data` |
| `backend` | `infra/backend.Dockerfile` (`python:3.12.7-slim-bookworm`) | `10001:10001` (`appuser`) | **Nenhuma** (rede interna `8000`) | `512 MB` | API FastAPI + migrações automáticas (`alembic upgrade head`) + volume `borracharia_prod_generated_files` |
| `nginx` | `infra/frontend.Dockerfile` (`node:22.11.0-alpine3.20` → `nginx:1.27.2-alpine3.20`) | `101:101` (`nginx`) | `127.0.0.1:8080->8080` (apenas loopback local) | `128 MB` | Proxy reverso, compressão gzip, cabeçalhos de segurança e frontend PWA |
| `cloudflared` | `cloudflare/cloudflared:2024.11.0` | `65532:65532` (`nonroot`) | **Nenhuma** (túnel de saída) | `128 MB` | Túnel HTTPS Cloudflare (sem abrir portas no roteador) |
| `backup` | `infra/backup.Dockerfile` (`postgres:16.6-alpine3.20` + `rclone`) | `10002:10002` (`backupuser`) | **Nenhuma** | `256 MB` | `pg_dump` diário (`.sql.gz`), compactação dos XMLs/PDFs fiscais (`.tar.gz`), `.sha256`, envio ao Google Drive via `rclone` e retenção de 30 dias |

> **Consumo total máximo estimado em produção:** ~1,5 GB de RAM, dimensionado para rodar com folga em um notebook antigo dedicado com Linux.

---

## 2. Preparação do Notebook Linux do Zero (Ubuntu / Debian LTS)

### 2.1 Ajustar fuso horário para `America/Sao_Paulo`
```bash
sudo timedatectl set-timezone America/Sao_Paulo
timedatectl
```

### 2.2 Impedir que o notebook suspenda ao fechar a tampa
Para que o notebook possa ficar com a tampa fechada no balcão/escritório sem entrar em suspensão ou hibernação:

1. Edite `/etc/systemd/logind.conf`:
   ```bash
   sudo cp /etc/systemd/logind.conf /etc/systemd/logind.conf.bak
   sudo tee -a /etc/systemd/logind.conf > /dev/null << 'EOF'
   HandleLidSwitch=ignore
   HandleLidSwitchExternalPower=ignore
   HandleLidSwitchDocked=ignore
   IdleAction=ignore
   EOF
   ```
2. Aplique a configuração imediatamente:
   ```bash
   sudo systemctl restart systemd-logind
   ```
3. Desative alvos de suspensão automática do systemd:
   ```bash
   sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
   ```

### 2.3 Retorno automático após queda de energia
1. **Na BIOS/UEFI do notebook:** acesse o menu de energia (*Power Management* / *AC Recovery* / *Restore on AC Power Loss*) e marque **`Power On`** (ligar automaticamente quando a energia elétrica voltar). No próprio notebook a bateria já funciona como *no-break* natural para quedas curtas.
2. **No Linux:** habilite o serviço do Docker no boot (passo 2.4). Todos os containers do `docker-compose.yml` possuem `restart: unless-stopped`, voltando sozinhos assim que o sistema operacional iniciar.

### 2.4 Instalar o Docker Engine e o Docker Compose Plugin
```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Garantir que o Docker inicie automaticamente com o sistema
sudo systemctl enable --now docker
sudo systemctl enable --now containerd

# Permitir executar comandos docker com o usuário atual
sudo usermod -aG docker "$USER"
newgrp docker
```

---

## 3. Configuração do `.env` (Segredos e Variáveis)

Na raiz do projeto:

```bash
cp .env.example .env
chmod 600 .env
```

Gere segredos criptograficamente fortes para preencher o `.env`:

```bash
# 1. Senha do banco PostgreSQL (POSTGRES_PASSWORD):
openssl rand -base64 32 | tr -d '/+='

# 2. Chave secreta JWT (JWT_SECRET_KEY):
openssl rand -hex 32

# 3. Chave de criptografia fiscal (Fernet 32 bytes base64 url-safe, 44 caracteres)
#    Protege em repouso o certificado A1 (.pfx/.p12), senha e credenciais fiscais:
openssl rand -base64 32 | tr '+/' '-_'
# (Alternativa equivalente via Python:
#  python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())")
```

Edite `.env` e preencha `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, `FISCAL_ENCRYPTION_KEY`, `CORS_ORIGINS` (ex.: `https://sistema.seudominio.com.br`) e `CLOUDFLARE_TUNNEL_TOKEN`.

#### Variáveis da Fase 6 (Módulo Fiscal — desabilitado por padrão)
- **`STORAGE_DIR=/app/storage`**: diretório interno do container `backend` (persistido no volume nomeado `borracharia_prod_generated_files`, montado em modo somente leitura `:ro` no container `backup`) onde ficam os recibos e os XMLs/PDFs fiscais autorizados sob `/app/storage/fiscal/{unit_id}/`.
- **`FISCAL_ENCRYPTION_KEY`**: chave simétrica Fernet (32 bytes em base64 url-safe) mantida **exclusivamente fora do banco de dados**. Em produção (`APP_ENV=production`), nunca reutilize a chave efêmera de dev/teste e guarde uma cópia segura do `.env`/chave junto às credenciais administrativas — se essa chave for perdida após restaurar o banco, o certificado A1 e as credenciais fiscais criptografadas precisarão ser reenviados na tela de Configuração Fiscal.
- **`FISCAL_PROVIDER=fake`**: provedor fiscal ativo (`fake` por padrão para desenvolvimento, testes e homologação local sem custo externo; só alterar para o identificador do adaptador real após contratação e homologação com o contador).
- Nos ambientes de desenvolvimento (`docker-compose.dev.yml`) e testes (`docker-compose.test.yml`), chaves efêmeras exclusivas de dev/teste e `FISCAL_PROVIDER=fake` já vêm configurados para não expor segredos reais.

---

## 4. Configurar o Cloudflare Tunnel e o Domínio HTTPS

O acesso externo com HTTPS (necessário para instalar o PWA no Android e iPhone fora do Wi-Fi local) funciona via **Cloudflare Tunnel**, sem abrir nenhuma porta no roteador da oficina:

1. Crie uma conta gratuita na [Cloudflare](https://dash.cloudflare.com/) e adicione o seu domínio.
2. Abra o painel **Cloudflare Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel**.
3. Escolha o conector **Cloudflared**, dê o nome `borracharia-notebook` e salve.
4. Na tela de instalação do conector, copie apenas o token (string longa após `--token `) e cole no arquivo `.env`:
   ```dotenv
   CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...
   ```
5. Na aba **Public Hostname** do túnel, adicione:
   - **Subdomain:** `sistema` (ou o subdomínio desejado)
   - **Domain:** `seudominio.com.br`
   - **Service Type:** `HTTP`
   - **URL:** `nginx:8080`
6. Salve. O container `cloudflared` conectará automaticamente à rede interna do Docker e encaminhará o tráfego HTTPS público para `http://nginx:8080`.

---

## 5. Configurar o Backup no Google Drive (`rclone`)

O serviço `backup` executa diariamente às **03:00 (`America/Sao_Paulo`)**:
1. Dump consistente do PostgreSQL (`pg_dump` + `gzip -9` → `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz` + `.sha256`);
2. Compactação dos XMLs e PDFs fiscais autorizados em `/app/storage/fiscal` (volume `borracharia_prod_generated_files` montado como `:ro`) quando o diretório existir (`backup-borracharia-fiscal-YYYYMMDD-HHMMSS.tar.gz` + `.sha256`);
3. Envio dos arquivos e checksums para o Google Drive via `rclone` (quando `BACKUP_RCLONE_ENABLED=true`) e expurgo automático local e remoto após **30 dias**.

### Passo a passo para autenticar o Google Drive:
1. No notebook Linux (com navegador disponível), instale o `rclone` ou use o próprio container para gerar a configuração:
   ```bash
   mkdir -p infra/rclone
   chmod 700 infra/rclone
   docker run --rm -it \
     -v "$(pwd)/infra/rclone:/config/rclone" \
     -p 53682:53682 \
     rclone/rclone:1.68.2 config --config /config/rclone/rclone.conf
   ```
2. Siga o assistente interativo:
   - `n` (New remote)
   - `name>` **`gdrive`** (ou o nome definido em `RCLONE_REMOTE_NAME` no `.env`)
   - `Storage>` escolha **`drive`** (Google Drive)
   - `client_id>` e `client_secret>` deixe em branco (ou use credenciais próprias do Google Cloud)
   - `scope>` escolha **`drive.file`** (acesso restrito apenas aos arquivos criados pelo próprio backup — mais seguro!)
   - Conclua a autorização no navegador e confirme `y` e `q`.
3. Ajuste as permissões para que o usuário não root do container (`UID 10002`) possa ler o arquivo montado em modo somente leitura:
   ```bash
   sudo chown 10002:10002 infra/rclone/rclone.conf
    sudo chmod 600 infra/rclone/rclone.conf
   ```
4. No arquivo `.env`, habilite o envio externo:
   ```dotenv
   BACKUP_RCLONE_ENABLED=true
   RCLONE_REMOTE_NAME=gdrive
   RCLONE_REMOTE_PATH=borracharia-backups
   ```
5. Teste o backup imediatamente após subir o sistema:
   ```bash
   ./scripts/backup.sh run
   ./scripts/backup.sh status
   ./scripts/backup.sh list
   ```

---

## 6. Primeira Subida em Produção e Criação do Primeiro Usuário Dono

### 6.1 Subir os serviços
```bash
chmod +x scripts/*.sh
./scripts/up.sh prod
```

O que acontece automaticamente na subida:
1. O PostgreSQL (`db`) inicializa o banco e aguarda ficar saudável (`service_healthy`).
2. O `backend` sobe após o banco estar saudável, executa `alembic upgrade head` automaticamente e inicia o servidor FastAPI na rede interna.
3. O `nginx` sobe servindo o PWA estático e encaminhando `/api/` ao backend.
4. O `cloudflared` conecta o túnel HTTPS e o container `backup` inicia o agendador no fuso `America/Sao_Paulo`.

### 6.2 Verificar se está funcionando
```bash
# 1. Verificar se todos os containers estão (healthy)
docker compose --env-file .env -f docker-compose.yml ps

# 2. Verificar healthcheck do Nginx localmente
curl -i http://127.0.0.1:8080/healthz

# 3. Verificar healthcheck da API passando pelo proxy reverso Nginx
curl -i http://127.0.0.1:8080/api/v1/health
```

### 6.3 Criar as unidades base e o primeiro usuário Dono (`OWNER`)
- **Para ambiente de demonstração / validação inicial com dados fictícios das duas unidades:**
  ```bash
  docker compose --env-file .env -f docker-compose.yml exec backend python -m app.seed
  ```
- **Para criar ou redefinir o primeiro usuário Dono real em produção:**
  Após o seed das duas unidades (`borracharia` e `mecanica_motos`) e formas de pagamento, acesse o sistema como `OWNER` em **Configurações > Usuários** para cadastrar os dois donos reais com senhas fortes e desativar quaisquer usuários de demonstração, ou execute via container:
  ```bash
  docker compose --env-file .env -f docker-compose.yml exec backend python -m app.seed
  ```

---

## 7. Comandos Exatos por Ambiente (Desenvolvimento, Testes e Produção)

### 7.1 Ambiente de Desenvolvimento (`docker-compose.dev.yml`)
Possui recarga automática (*hot-reload*) no backend (`uvicorn --reload` montando `./backend`) e no frontend (`vite` montando `./frontend`), aplicando migrações e seed na subida:

```bash
# Subir ambiente de desenvolvimento
./scripts/up.sh dev
# (Equivalente direto: docker compose -f docker-compose.dev.yml up -d --build)

# Verificar saúde da API e do Frontend em dev
curl -i http://127.0.0.1:8000/api/v1/health
curl -I http://127.0.0.1:5173/

# Acompanhar logs em tempo real
./scripts/logs.sh dev

# Parar ambiente de desenvolvimento
./scripts/down.sh dev
```

### 7.2 Ambiente Isolado de Testes (`docker-compose.test.yml`)
Utiliza PostgreSQL em memória (`tmpfs`), garantindo um banco **100% limpo** a cada execução, rodando `alembic upgrade head` e `python -m app.seed` automaticamente na subida:

```bash
# Comando único: limpa ambiente, sobe banco limpo + seed, roda pytest e Playwright E2E
./scripts/run-tests.sh

# Rodar apenas os testes do backend (pytest contra PostgreSQL real)
./scripts/run-tests.sh pytest

# Rodar apenas os testes E2E mobile (Playwright Android Chromium + iPhone WebKit)
./scripts/run-tests.sh playwright

# Apenas subir o ambiente de testes limpo com seed (para inspeção manual ou Playwright no host)
./scripts/run-tests.sh up-only
# Verificar:
curl -i http://127.0.0.1:4173/healthz
curl -i http://127.0.0.1:4173/api/v1/health
```

### 7.3 Ambiente de Produção (`docker-compose.yml`)
```bash
# Subir produção
./scripts/up.sh prod

# Ver logs de todos os serviços (ou de um serviço específico, ex.: backend)
./scripts/logs.sh prod
./scripts/logs.sh prod backend

# Atualizar o sistema (faz backup prévio, reconstrói imagens, aplica migrações e limpa imagens antigas)
./scripts/update.sh

# Parar produção (preservando todos os volumes de dados)
./scripts/down.sh prod
```

---

## 8. Restauração de Backup (`scripts/restore-backup.sh`)

Para restaurar um backup (local ou baixado diretamente do Google Drive), incluindo automaticamente os XMLs/PDFs fiscais do mesmo horário quando disponíveis:

```bash
# 1. Listar os backups disponíveis no volume local
./scripts/backup.sh list

# 2. Validar integridade de um dump ou arquivo fiscal
./scripts/backup.sh verify backup-borracharia-20261118-030000.sql.gz
./scripts/backup.sh verify backup-borracharia-fiscal-20261118-030000.tar.gz

# 3. Restaurar banco + arquivo fiscal correspondente (solicita confirmação "RESTAURAR")
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz

# 4. Baixar banco (+ arquivo fiscal correspondente, se existir) do Google Drive e restaurar
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --from-remote

# 5. Restaurar especificando um arquivo fiscal explícito ou ignorando arquivos fiscais
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --fiscal-file backup-borracharia-fiscal-20261118-030000.tar.gz
./scripts/restore-backup.sh backup-borracharia-20261118-030000.sql.gz --skip-fiscal

# 6. Restaurar SOMENTE os XMLs/PDFs fiscais (sem sobrescrever o banco PostgreSQL)
./scripts/restore-backup.sh --fiscal-only backup-borracharia-fiscal-20261118-030000.tar.gz
```

O script `restore-backup.sh`:
1. Valida a integridade do `.sql.gz` e do `.tar.gz` fiscal (`gzip -t`, `sha256sum -c` e inspeção anti-path-traversal / bloqueio de symlinks).
2. Dispara um backup preventivo do estado atual (banco + arquivos fiscais) antes de sobrescrever.
3. Para temporariamente o container `backend` para evitar escritas concorrentes e encerra sessões ativas no PostgreSQL via `.pgpass` efêmero (`0600`).
4. Restaura o banco em transação única (`psql --single-transaction --set ON_ERROR_STOP=on`).
5. Restaura os XMLs/PDFs fiscais de forma atômica no volume `generated_files` (`/app/storage/fiscal`) sob usuário `10001:10001` (`appuser`), preservando a propriedade correta para o backend.
6. Valida contagens no banco e quantidade de arquivos restaurados em `/app/storage/fiscal`, e inicia novamente o `backend`.

Consulte detalhes completos e plano de recuperação de desastres em [infra/README-BACKUP.md](README-BACKUP.md).
