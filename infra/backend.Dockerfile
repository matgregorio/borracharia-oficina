# syntax=docker/dockerfile:1
# ==============================================================================
# Dockerfile do Backend (FastAPI + SQLAlchemy + Alembic + PostgreSQL)
# Multi-stage build, versões fixadas (sem latest), execução não root (appuser)
# ==============================================================================

# ------------------------------------------------------------------------------
# Estágio 1: Builder de produção (dependências fixadas)
# ------------------------------------------------------------------------------
FROM python:3.12.7-slim-bookworm AS builder-prod

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

RUN pip install --upgrade pip==24.3.1 setuptools==75.6.0 wheel==0.45.0

COPY backend/pyproject.toml ./
RUN mkdir -p app && touch app/__init__.py && \
    pip install .

# ------------------------------------------------------------------------------
# Estágio 2: Builder de desenvolvimento e testes (inclui pytest e httpx)
# ------------------------------------------------------------------------------
FROM builder-prod AS builder-dev

RUN pip install ".[dev]"

# ------------------------------------------------------------------------------
# Estágio 3: Runtime base não root
# ------------------------------------------------------------------------------
FROM python:3.12.7-slim-bookworm AS runtime-base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TZ=America/Sao_Paulo \
    PATH="/opt/venv/bin:$PATH"

RUN apt-get update && \
    apt-get install -y --no-install-recommends tzdata ca-certificates && \
    ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone && \
    rm -rf /var/lib/apt/lists/* && \
    groupadd --gid 10001 appuser && \
    useradd --uid 10001 --gid 10001 --create-home --shell /usr/sbin/nologin appuser && \
    mkdir -p /app /app/storage && \
    chown -R appuser:appuser /app

COPY --chown=appuser:appuser infra/scripts/entrypoint-backend.sh /usr/local/bin/entrypoint-backend.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint-backend.sh && chmod 0755 /usr/local/bin/entrypoint-backend.sh

WORKDIR /app

# ------------------------------------------------------------------------------
# Estágio 4: Imagem de Desenvolvimento / Testes (com ferramentas de teste)
# ------------------------------------------------------------------------------
FROM runtime-base AS test

COPY --from=builder-dev --chown=appuser:appuser /opt/venv /opt/venv
COPY --chown=appuser:appuser backend/ /app/

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=3)"]

ENTRYPOINT ["/usr/local/bin/entrypoint-backend.sh"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

# Alias para desenvolvimento com recarga automática
FROM test AS dev
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

# ------------------------------------------------------------------------------
# Estágio 5: Imagem final de Produção (enxuta, sem dependências de teste)
# Compatível com Docker Compose local e PaaS gratuitos (Render, Koyeb, Railway):
# - Respeita variável dinâmica PORT (padrão 8000)
# - Entrypoint executa `alembic upgrade head` (RUN_MIGRATIONS=true) e
#   `python -m app.seed` (RUN_SEED=true) antes de iniciar o Uvicorn
# ------------------------------------------------------------------------------
FROM runtime-base AS prod

ENV PORT=8000

COPY --from=builder-prod --chown=appuser:appuser /opt/venv /opt/venv
COPY --chown=appuser:appuser backend/ /app/

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD ["python", "-c", "import os, urllib.request; port = os.environ.get('PORT', '8000'); urllib.request.urlopen(f'http://127.0.0.1:{port}/api/v1/health', timeout=3)"]

ENTRYPOINT ["/usr/local/bin/entrypoint-backend.sh"]
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips=*"]
