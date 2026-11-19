# syntax=docker/dockerfile:1
# ==============================================================================
# Dockerfile do Frontend (React + Vite + TypeScript + Tailwind + PWA + Nginx)
# Multi-stage build, versões fixadas (sem latest), execução não root
# ==============================================================================

# ------------------------------------------------------------------------------
# Estágio 1: Instalação de dependências Node.js
# ------------------------------------------------------------------------------
FROM node:22.11.0-alpine3.20 AS deps

WORKDIR /app

COPY frontend/package*.json ./

RUN if [ -f package-lock.json ]; then \
        npm ci --no-audit --no-fund; \
    else \
        npm install --no-audit --no-fund; \
    fi

# ------------------------------------------------------------------------------
# Estágio 2: Ambiente de Desenvolvimento (Vite dev server com hot-reload)
# ------------------------------------------------------------------------------
FROM node:22.11.0-alpine3.20 AS dev

ENV TZ=America/Sao_Paulo

RUN apk add --no-cache tzdata && \
    mkdir -p /app && chown -R node:node /app

WORKDIR /app

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node frontend/ ./

USER node

EXPOSE 5173

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:5173/"]

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# ------------------------------------------------------------------------------
# Estágio 3: Builder estático do Frontend / PWA
# ------------------------------------------------------------------------------
FROM deps AS builder

WORKDIR /app

COPY frontend/ ./

ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

# ------------------------------------------------------------------------------
# Estágio 4: Servidor Nginx em Produção / Teste E2E (não root, porta 8080)
# ------------------------------------------------------------------------------
FROM nginx:1.27.2-alpine3.20 AS prod

ENV TZ=America/Sao_Paulo

RUN apk add --no-cache tzdata && \
    rm -f /etc/nginx/conf.d/default.conf && \
    mkdir -p /var/cache/nginx /var/log/nginx /usr/share/nginx/html && \
    chown -R nginx:nginx /var/cache/nginx /var/log/nginx /usr/share/nginx/html /etc/nginx

COPY --chown=nginx:nginx infra/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

USER nginx

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]
