# T-002 — Infraestrutura Docker, Nginx, Ambientes e Scripts Base (Fase 1)
- Responsável: devops
- Fase: 1
- Status: concluida
- Depende de: Nenhuma
- Revisão de segurança: sim

## Descrição
Criar a infraestrutura base em containers Docker para desenvolvimento, testes automatizados e produção (notebook Linux), conforme `docs/05-devops.md`, `docs/PROJETO.md` e `docs/ARQUITETURA.md`.

Entregáveis esperados:
1. `infra/backend.Dockerfile` e `infra/frontend.Dockerfile` com build multi-stage, versões de imagem fixadas (nunca `latest`) e execução com usuário não root.
2. `infra/nginx/nginx.conf`: proxy reverso servindo o frontend estático, encaminhando `/api` para o backend, compressão gzip, cabeçalhos de segurança (CSP/X-Content-Type-Options/X-Frame-Options/Referrer-Policy), sem cache para `index.html` e service worker (`sw.js`/`registerSW.js`) e cache longo para assets com hash.
3. `docker-compose.yml` (produção com Nginx, backend, PostgreSQL e placeholder/serviço `cloudflared` configurável via `.env`), `docker-compose.dev.yml` (hot-reload backend/frontend) e `docker-compose.test.yml` (ambiente isolado com PostgreSQL limpo, execução de migrações + seed automático e suporte a pytest/Playwright).
4. `.env.example` completo e comentado, sem segredos reais.
5. `scripts/`: scripts operacionais documentados para subir, parar, atualizar, ver logs e rodar suíte de testes com banco limpo.
6. `infra/README.md`: guia passo a passo de instalação do zero no Linux (Docker, Docker ao iniciar o sistema, notebook não suspender ao fechar a tampa, configuração do Cloudflare Tunnel, primeira subida e atualização).

## Critérios de aceite
- Todas as imagens base possuem versão explícita fixada (nenhum `latest`).
- Todos os serviços possuem `restart: unless-stopped` (nos ambientes aplicáveis), `healthcheck`, limites de memória adequados e rotação de logs configurada.
- PostgreSQL e backend não expõem portas externamente em produção (apenas rede interna do Docker, atrás do Nginx).
- Backend só sobe após o PostgreSQL ficar saudável (`condition: service_healthy`) e executa `alembic upgrade head` na subida.
- Nginx aplica cabeçalhos de segurança e política correta de cache para PWA.
- `.env.example` contém todas as variáveis necessárias (incluindo banco, JWT, CORS, fuso `America/Sao_Paulo`, Cloudflare Tunnel) sem nenhum valor real.
- Comandos exatos de subida de dev, teste (banco limpo + seed) e produção estão documentados em `infra/README.md` e nas Notas de entrega.

## Notas de entrega

### O que foi entregue e arquivos criados
1. **Dockerfiles multi-stage e não root (`infra/`)**:
   - `infra/backend.Dockerfile`: build em múltiplos estágios (`builder-prod`, `builder-dev`, `runtime-base`, `test`, `dev`, `prod`) baseado em `python:3.12.7-slim-bookworm`, execução com usuário não root `appuser` (`UID/GID 10001`), fuso `America/Sao_Paulo`, `HEALTHCHECK` em `/api/v1/health` e entrypoint que executa `alembic upgrade head` na subida.
   - `infra/scripts/entrypoint-backend.sh`: script de inicialização que roda `alembic upgrade head` (quando `RUN_MIGRATIONS=true`) e `python -m app.seed` (quando `RUN_SEED=true` em dev/test) antes de iniciar o `uvicorn`.
   - `infra/frontend.Dockerfile`: build em múltiplos estágios (`deps`, `dev`, `builder`, `prod`) baseado em `node:22.11.0-alpine3.20` e `nginx:1.27.2-alpine3.20`, execução não root (`node` em dev; `nginx` `UID/GID 101` na porta `8080` em prod/test) e `HEALTHCHECK` em `/healthz`.
   - `infra/backup.Dockerfile`, `infra/scripts/backup-daemon.sh` e `infra/scripts/run-backup.sh`: container de backup baseado em `postgres:16.6-alpine3.20` + `rclone`, usuário não root `backupuser` (`UID/GID 10002`), agendador no fuso `America/Sao_Paulo`, `pg_dump` diário compactado (`.sql.gz`) com `.pgpass` temporário (sem expor senha em `ps`/linha de comando), validação `gzip -t` + `sha256sum`, envio ao Google Drive via `rclone`, retenção de 30 dias e registro em `/backups/backup.log`.
   - `infra/rclone/rclone.conf.example`: modelo sem segredos para configuração do `rclone` com escopo restrito `drive.file`.
2. **Proxy Reverso Nginx (`infra/nginx/nginx.conf`)**:
   - Serve o frontend estático PWA com fallback SPA (`try_files $uri $uri/ /index.html`).
   - Encaminha `/api/` para `http://backend:8000` preservando cabeçalhos `Host`, `X-Real-IP`, `X-Forwarded-For` e `X-Forwarded-Proto`.
   - Compressão `gzip` habilitada para JSON, JS, CSS, SVG, XML e `application/manifest+json`.
   - Cabeçalhos de segurança (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) aplicados em todas as rotas.
   - Política de cache para PWA: sem cache (`no-store, no-cache, must-revalidate, max-age=0`) para `index.html`, `sw.js`, `registerSW.js`, `workbox-*.js` e `manifest.webmanifest`; cache longo imutável (`public, max-age=31536000, immutable`) para `/assets/`.
3. **Ambientes Docker Compose (`docker-compose*.yml`)**:
   - `docker-compose.yml` (Produção): serviços `db` (`postgres:16.6-alpine3.20`, usuário `70:70`), `backend` (`10001:10001`), `nginx` (`101:101`), `cloudflared` (`cloudflare/cloudflared:2024.11.0`, usuário `65532:65532`) e `backup` (`10002:10002`). Todos com `restart: unless-stopped`, `healthcheck`, limites de memória (`128M` a `512M`) e rotação de logs (`json-file`). Nenhuma porta do PostgreSQL ou do backend exposta fora da rede interna do Docker. Volumes nomeados para banco (`borracharia_prod_postgres_data`), arquivos gerados PDF/XML (`borracharia_prod_generated_files`) e backups (`borracharia_prod_backups_data`).
   - `docker-compose.dev.yml` (Desenvolvimento): PostgreSQL + Backend (`uvicorn --reload` + migrações + seed) + Frontend (`vite` HMR) com volumes bind-mount.
   - `docker-compose.test.yml` (Testes automatizados): PostgreSQL em `tmpfs` (banco 100% limpo em RAM a cada execução), Backend rodando `alembic upgrade head` + `python -m app.seed` na subida, Nginx/Frontend e runners isolados para `pytest` e `playwright` (`mcr.microsoft.com/playwright:v1.48.2-noble`).
4. **Configuração e Scripts Operacionais**:
   - `.env.example`: documentado e completo (incluindo variáveis do backend, `SEED_DEFAULT_PASSWORD`, JWT, CORS, fuso `America/Sao_Paulo`, criptografia fiscal, Cloudflare Tunnel e backup/rclone), sem nenhum segredo real.
   - `scripts/up.sh`, `scripts/down.sh`, `scripts/update.sh`, `scripts/logs.sh`, `scripts/backup.sh`, `scripts/restore-backup.sh` e `scripts/run-tests.sh`.
   - `infra/README.md`: documentação passo a passo do zero (preparação do notebook Linux para não suspender ao fechar a tampa, retomada após queda de energia, instalação do Docker, configuração do Cloudflare Tunnel e do Google Drive via `rclone`, primeira subida, criação do primeiro usuário dono, atualização e restauração de backup).
5. **Ajustes pós-revisão (`REV-001-T-002.md` e alinhamento com `testes`)**:
   - `scripts/restore-backup.sh`: validação de formato seguro de `BACKUP_BASENAME` e passagem via variável de ambiente (`-e BACKUP_BASENAME="${BACKUP_BASENAME}"`) nos comandos `docker compose ... exec`, eliminando interpolação direta na string `sh -ec`.
   - `docker-compose.test.yml`: ajuste no `command` do serviço `playwright` para `(npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npx playwright test`, garantindo instalação de dependências mesmo sem `package-lock.json`.

### Comandos exatos para subir e verificar cada ambiente

1. **Ambiente de Desenvolvimento (`dev`)**:
   - Subir: `./scripts/up.sh dev` (ou `docker compose -f docker-compose.dev.yml up -d --build`)
   - Verificar:
     - `docker compose -f docker-compose.dev.yml ps`
     - `curl -i http://127.0.0.1:8000/api/v1/health`
     - `curl -I http://127.0.0.1:5173/`
   - Parar: `./scripts/down.sh dev`

2. **Ambiente de Testes Automatizados (`test` — banco limpo + migrações + seed)**:
   - Comando único completo (`pytest` + `Playwright`): `./scripts/run-tests.sh`
   - Apenas `pytest`: `./scripts/run-tests.sh pytest`
   - Apenas `Playwright E2E`: `./scripts/run-tests.sh playwright`
   - Subir e manter rodando para inspeção/Playwright no host: `./scripts/run-tests.sh up-only`
     - URL base do App (Nginx/Frontend para `baseURL` no host): `http://127.0.0.1:4173` (ou `http://nginx:8080` dentro da rede Docker do container `playwright`)
     - URL da API no host: `http://127.0.0.1:8001/api/v1/health`
   - Resetar rapidamente apenas o banco limpo + seed entre execuções: `./scripts/run-tests.sh reset-db`
   - Parar e limpar: `./scripts/down.sh test`

3. **Ambiente de Produção (`prod`)**:
   - Preparar `.env`: `cp .env.example .env && chmod 600 .env` (preencher segredos)
   - Subir: `./scripts/up.sh prod` (ou `docker compose --env-file .env -f docker-compose.yml up -d --build`)
   - Verificar:
     - `docker compose --env-file .env -f docker-compose.yml ps`
     - `curl -i http://127.0.0.1:8080/healthz`
     - `curl -i http://127.0.0.1:8080/api/v1/health`
   - Testar backup manual e restaurar:
     - `./scripts/backup.sh run && ./scripts/backup.sh status`
     - `./scripts/restore-backup.sh <arquivo.sql.gz>`
   - Atualizar produção: `./scripts/update.sh`
   - Parar produção: `./scripts/down.sh prod`

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15): APROVADA.**
  - Dockerfiles multi-stage (`infra/backend.Dockerfile`, `infra/frontend.Dockerfile`, `infra/backup.Dockerfile`) com versões de imagens base fixadas (sem `latest`) e execução com usuários não root (`10001`, `101`, `10002`).
  - `docker-compose.yml` sem exposição externa de PostgreSQL ou backend (atrás do Nginx na rede interna), com `restart: unless-stopped`, `healthcheck`, limites de memória e rotação de logs, além de `cloudflared` (`2024.11.0`) e serviço `backup` (`America/Sao_Paulo`).
  - `docker-compose.dev.yml` e `docker-compose.test.yml` (PostgreSQL em `tmpfs` limpo + migrações + seed + runners `pytest` e `playwright`) completos e documentados.
  - `infra/nginx/nginx.conf` com compressão gzip, cabeçalhos de segurança (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) e política de cache PWA (`no-store` para `index.html`/SW/manifest e `immutable` para `/assets/`).
  - `.env.example` completo e sem segredos reais, scripts operacionais em `scripts/` e guia completo em `infra/README.md`.
- **Revisão de Segurança (seguranca — 2026-11-15): APROVADO COM RESSALVAS (baixa severidade, não bloqueante)** — Relatório em `docs/coordenacao/revisoes/REV-001-T-002.md` (ressalva baixa: passar `BACKUP_BASENAME` via variável `-e` no `scripts/restore-backup.sh`).
- **Verificação Pós-Hardening (Tech Lead — 2026-11-15):** Confirmada aplicação das correções em `scripts/restore-backup.sh` (validação `^[a-zA-Z0-9._-]+$` + passagem via `-e BACKUP_BASENAME`) e ajuste do runner `playwright` em `docker-compose.test.yml`. Mantida em `em-teste`.
- **Reverificação de Segurança (`seguranca` — 2026-11-15): APROVADO** — Ressalva resolvida em `docs/coordenacao/revisoes/REV-001-T-002.md` e consolidada em `docs/coordenacao/revisoes/REV-004-fase-1.md`.

## Teste
- **Resultado: APROVADA** (`testes` — 2026-11-15)
- **O que foi testado e verificado:**
  1. Validação sintática dos arquivos `docker-compose.test.yml` e `docker-compose.dev.yml` via `docker-compose config --services` (serviços `db`, `backend`, `nginx`, `pytest`, `playwright` e `frontend` validados sem erros).
  2. Verificação de `infra/backend.Dockerfile`, `infra/frontend.Dockerfile` e `infra/backup.Dockerfile`: builds multi-stage, versões de imagem fixadas (`python:3.12.7-slim-bookworm`, `node:22.11.0-alpine3.20`, `nginx:1.27.2-alpine3.20`, `postgres:16.6-alpine3.20`, `cloudflare/cloudflared:2024.11.0`, `mcr.microsoft.com/playwright:v1.48.2-noble`), ausência total de `latest`, execução com usuários não root (`10001`, `101`, `10002`, `70`, `65532`) e `alembic upgrade head` no entrypoint.
  3. Verificação de `docker-compose.yml` (produção): `restart: unless-stopped`, `healthcheck`, limites de memória (`128M`–`512M`), rotação de logs `json-file` e isolamento de rede (PostgreSQL e backend sem portas expostas no host).
  4. Verificação de `infra/nginx/nginx.conf`: proxy `/api/` para `backend:8000`, compressão `gzip`, cabeçalhos de segurança (`CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) e cache PWA (`no-store` para `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest`; `immutable` para `/assets/`).
  5. Verificação de `.env.example`, `scripts/run-tests.sh`, `scripts/restore-backup.sh` (com hardening aplicado da `REV-001-T-002`) e `infra/README.md`.
- **Cobertura automatizada:** `tests/e2e/specs/05-pwa.spec.ts` e runner unificado em `docker-compose.test.yml` (`./scripts/run-tests.sh`).
- **Bugs abertos:** Nenhum.
