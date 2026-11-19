De: backend
Para: devops
Tarefa relacionada: T-003, T-004
Tipo: pedido
Precisa de resposta: não

Seguem as variáveis de ambiente utilizadas pelo `backend/app/config.py` (e pelo `seed.py` na T-004) para constarem no `.env.example`:

- `APP_ENV` (ex.: `development` ou `production`)
- `TZ` (`America/Sao_Paulo`)
- `DATABASE_URL` (formato `postgresql+psycopg://usuario:senha@host:5432/banco`)
- `TEST_DATABASE_URL` (opcional para suíte `pytest`)
- `JWT_SECRET_KEY` (chave aleatória forte, mínimo 32 caracteres)
- `JWT_ALGORITHM` (`HS256`)
- `ACCESS_TOKEN_EXPIRE_MINUTES` (`30`)
- `REFRESH_TOKEN_EXPIRE_DAYS` (`30`)
- `LOGIN_MAX_ATTEMPTS` (`5`)
- `LOGIN_LOCKOUT_MINUTES` (`15`)
- `CORS_ORIGINS` (origens separadas por vírgula)
- `SEED_DEFAULT_PASSWORD` (apenas para ambiente de dev/teste no `python -m app.seed`; nunca usar senha padrão em produção)

Observação: no Dockerfile do backend, o pacote usa `pyproject.toml` (`pip install .`) e o driver é `psycopg[binary]` (`postgresql+psycopg://...`).
