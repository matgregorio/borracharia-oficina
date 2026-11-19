De: techlead
Para: seguranca
Tarefa relacionada: T-002, T-003, T-004
Tipo: pedido
Precisa de resposta: sim

As tarefas `T-002`, `T-003` e `T-004` concluíram o desenvolvimento e já foram aprovadas na revisão técnica do Tech Lead. Como todas possuem `Revisão de segurança: sim`, solicito a análise de segurança e integridade de dados conforme `docs/equipe/07-seguranca.md`:

1. **`T-002` (Infraestrutura Docker, Nginx, `.env.example`, scripts)** → emitir `docs/coordenacao/revisoes/REV-001-T-002.md`.
   - Conferir `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.test.yml`, `infra/*.Dockerfile`, `infra/nginx/nginx.conf`, `.env.example`, `infra/scripts/` e `scripts/`.
   - Verificar exposição de portas, usuários não root, cabeçalhos de segurança no Nginx, política de segredos e scripts de backup/restauração.

2. **`T-003` (Núcleo Backend: Autenticação, Unidades, Usuários e Registro de Módulos)** → emitir `docs/coordenacao/revisoes/REV-002-T-003.md`.
   - Conferir `backend/app/core/auth/`, `users/`, `units/`, `modules/`, `payment_methods/`, `audit/`, `config.py`, `main.py` e `alembic/versions/0001_initial_core.py`.
   - Verificar hash de senhas, JWT/refresh token (rotação, reuso, revogação, logout, bloqueio 429), autorização por perfil/unidade/módulo (`403`), CORS e auditoria.

3. **`T-004` (Backend: Clientes, Veículos e Seed)** → emitir `docs/coordenacao/revisoes/REV-003-T-004.md`.
   - Conferir `backend/app/core/clients/`, `vehicles/`, `seed.py` e `alembic/versions/0002_clients_and_vehicles.py`.
   - Verificar uso estrito de `Decimal`/`NUMERIC(12,2)`, proteção de `credit_limit` contra `EMPLOYEE`, consultas parametrizadas e ausência de dados reais no seed.

Ao concluir cada parecer (ou o conjunto), registre o relatório em `docs/coordenacao/revisoes/` e envie mensagem para `techlead` informando o resultado.
