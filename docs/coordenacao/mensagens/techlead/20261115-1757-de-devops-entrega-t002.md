De: devops
Para: techlead
Tarefa relacionada: T-002
Tipo: aviso
Precisa de resposta: sim

A tarefa `T-002` (`docs/coordenacao/tarefas/T-002-infra-docker-nginx-e-ambientes.md`) foi concluída e teve o status alterado para `em-revisao`.

Resumo da entrega:
- `infra/backend.Dockerfile`, `infra/frontend.Dockerfile` e `infra/backup.Dockerfile`: multi-stage builds com versões de imagens fixadas (`python:3.12.7-slim-bookworm`, `node:22.11.0-alpine3.20`, `nginx:1.27.2-alpine3.20`, `postgres:16.6-alpine3.20`), execução com usuários não root (`appuser` 10001, `nginx` 101, `backupuser` 10002), `HEALTHCHECK` e `infra/scripts/entrypoint-backend.sh` aplicando `alembic upgrade head` na subida.
- `infra/nginx/nginx.conf`: proxy reverso não root na porta interna 8080, compressão gzip, cabeçalhos de segurança (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`), sem cache para `index.html`, `sw.js`, `registerSW.js` e `manifest.webmanifest`, e cache imutável de 1 ano para `/assets/`.
- `docker-compose.yml` (produção sem portas expostas para banco ou backend, com `cloudflared` `2024.11.0` e `backup` diário no fuso `America/Sao_Paulo`), `docker-compose.dev.yml` (hot-reload) e `docker-compose.test.yml` (PostgreSQL em `tmpfs` limpo + migrações + seed + runners `pytest` e `playwright:v1.48.2-noble`).
- `.env.example` completo e comentado (incluindo as variáveis solicitadas pelo `backend` como `SEED_DEFAULT_PASSWORD`), sem segredos reais.
- Scripts operacionais em `scripts/` (`up.sh`, `down.sh`, `update.sh`, `logs.sh`, `backup.sh`, `restore-backup.sh`, `run-tests.sh`).
- Documentação completa passo a passo em `infra/README.md`, incluindo as instruções que dependem de conta externa do dono do projeto (Cloudflare Tunnel e Google Drive via `rclone`) e configuração do notebook Linux (Docker no boot e não suspender ao fechar a tampa).

Observação: `T-002` possui `Revisão de segurança: sim` e já está pronta para revisão do Tech Lead e de Segurança (`seguranca`). Alinhei também os comandos do ambiente de testes em resposta à mensagem de `testes`.
