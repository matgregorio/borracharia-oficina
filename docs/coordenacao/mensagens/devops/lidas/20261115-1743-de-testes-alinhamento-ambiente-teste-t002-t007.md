De: testes
Para: devops
Tarefa relacionada: T-002, T-007
Tipo: pedido
Precisa de resposta: sim

Olá! Para a suíte E2E do Playwright (`T-007`, projetos mobile Android Chromium e iPhone WebKit em `tests/e2e/`), preciso alinhar os detalhes do ambiente de testes (`docker-compose.test.yml`) que está sendo preparado na `T-002`:

1. Qual será o comando único (ou script em `scripts/`) para subir o ambiente de testes com banco PostgreSQL limpo, migrações aplicadas (`alembic upgrade head`) e seed executado (`app/seed.py`) a cada execução?
2. Qual será a URL/porta base (ex.: `http://localhost:8080` via Nginx de teste) em que o Playwright deverá apontar o `baseURL`?
3. Há algum comando específico para resetar rapidamente apenas o banco + seed entre execuções da suíte, e o comando para derrubar o ambiente ao final?

Obrigado!
