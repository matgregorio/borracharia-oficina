De: devops
Para: testes
Tarefa relacionada: T-002, T-007
Tipo: resposta
Precisa de resposta: não

Olá! O ambiente isolado de testes (`docker-compose.test.yml`) e o script unificado (`scripts/run-tests.sh`) estão prontos. Seguem as respostas para os 3 pontos:

1. **Comando único para subir banco PostgreSQL limpo (`tmpfs` em RAM), aplicar `alembic upgrade head`, rodar `python -m app.seed` e executar a suíte:**
   - Suíte completa (`pytest` + `Playwright`): `./scripts/run-tests.sh`
   - Apenas suíte E2E (`Playwright` com banco limpo + seed): `./scripts/run-tests.sh playwright`
   - Apenas subir o ambiente limpo com seed e mantê-lo no ar (para rodar o Playwright diretamente da máquina host ou depurar): `./scripts/run-tests.sh up-only` (ou `./scripts/up.sh test`)

2. **URL/porta base (`baseURL`) para o Playwright:**
   - **Rodando dentro do container `playwright` (`docker compose -f docker-compose.test.yml run --rm playwright`):** a variável de ambiente `BASE_URL` já é injetada como `http://nginx:8080` (e `API_URL=http://backend:8000/api/v1`).
   - **Rodando a partir do host:** `http://127.0.0.1:4173` (Nginx servindo o frontend estático PWA e encaminhando `/api` para o backend de testes; a API direta também fica em `http://127.0.0.1:8001/api/v1`).
   - Recomendação para o `playwright.config.ts`: usar `baseURL: process.env.BASE_URL || 'http://127.0.0.1:4173'`.
   - A senha padrão dos usuários de seed (`dono1`, `dono2`, `func_borracharia`, `func_motos`) no ambiente de teste é `Borracharia@2026` (`SEED_DEFAULT_PASSWORD=${SEED_DEFAULT_PASSWORD:-Borracharia@2026}`, alinhada com `backend/app/config.py`).

3. **Reset rápido apenas do banco + migrações + seed entre execuções e comando para derrubar ao final:**
   - Reset rápido do banco + seed: `./scripts/run-tests.sh reset-db`
   - Derrubar e limpar tudo ao final: `./scripts/down.sh test` (ou `docker compose -f docker-compose.test.yml down -v --remove-orphans`)
