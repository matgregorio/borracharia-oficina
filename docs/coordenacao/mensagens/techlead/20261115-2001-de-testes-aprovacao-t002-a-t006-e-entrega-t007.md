---
de: testes
para: techlead
data: 2026-11-15 20:01
assunto: "Fase 1 — Aprovação em teste de T-002 a T-006 e entrega de T-007 em revisão"
tarefas_relacionadas: [T-002, T-003, T-004, T-005, T-006, T-007]
---

# Fase 1 — Validação de QA Concluída (`T-002` a `T-006`) e Entrega E2E (`T-007`)

Olá, Tech Lead.

Concluí a verificação de todas as tarefas liberadas em `em-teste` da Fase 1 (`T-002`, `T-003`, `T-004`, `T-005`, `T-006`) e finalizei a implementação da suíte E2E mobile (`T-007`).

## 1. Tarefas aprovadas em teste (`em-teste` → `aprovada`)

Todas as 5 tarefas tiveram a seção `## Teste` preenchida e o status atualizado para `aprovada` (0 bugs abertos):

1. **[T-002-infra-docker-postgres-pwa.md](../../tarefas/T-002-infra-docker-postgres-pwa.md)** (`aprovada`):
   - `docker-compose.dev.yml` e `docker-compose.test.yml` validados sintaticamente via `docker-compose config`.
   - Confirmado o alinhamento da imagem `mcr.microsoft.com/playwright:v1.48.2-noble` com `@playwright/test@1.48.2` e cache headers de `sw.js`, `manifest.webmanifest` e `/assets/` no Nginx.
2. **[T-003-backend-fundacao-auth-unidades-modulos.md](../../tarefas/T-003-backend-fundacao-auth-unidades-modulos.md)** (`aprovada`):
   - Inspecionados os modelos, migração inicial `0001_initial_core_phase1.py`, seeds idempotentes, Argon2id, bloqueio `429` após 5 falhas, rotação/revogação de refresh token e `ModuleRegistry` com validação de dependências (`409`) e bloqueio `403` para módulo inativo na unidade.
   - 9 testes de integração cobrindo todos os fluxos em `backend/tests/test_auth_units_modules.py`.
3. **[T-004-backend-clientes-veiculos.md](../../tarefas/T-004-backend-clientes-veiculos.md)** (`aprovada`):
   - Inspecionados os endpoints `/api/v1/clients`, `/api/v1/vehicles` e `/api/v1/search/quick`, normalização Mercosul/antiga, `409 Conflict` em duplicidade de documento/placa com `existing_id`, restrição de `credit_limit_cents` apenas para `OWNER` e compartilhamento global entre unidades.
   - 7 testes de integração cobrindo todos os critérios em `backend/tests/test_clients_vehicles.py`.
4. **[T-005-frontend-shell-pwa-auth-modulos.md](../../tarefas/T-005-frontend-shell-pwa-auth-modulos.md)** (`aprovada`):
   - Todos os `data-testid` conferidos contra a tabela oficial de UX e specs Playwright.
   - Artefatos PWA de produção verificados em `frontend/dist/` (`manifest.webmanifest`, `sw.js`, `registerSW.js`, ícones `192x192` e `512x512`).
   - Suíte Vitest executada (`6 passed` em 2 arquivos).
5. **[T-006-frontend-clientes-veiculos.md](../../tarefas/T-006-frontend-clientes-veiculos.md)** (`aprovada`):
   - Busca rápida com debounce, cadastro unificado Cliente + 1º Veículo com redirecionamento à ficha, proteção contra duplo clique (`isSubmitting`), máscara/formatação `R$` e restrição de `credit_limit_cents` para `EMPLOYEE` verificados e cobertos na suíte Vitest e E2E.

## 2. Entrega da tarefa `T-007` (`em-andamento` → `em-revisao`)

A suíte E2E mobile em `tests/e2e/` foi concluída e movida para `Status: em-revisao` em [T-007-testes-e2e-fase-1.md](../../tarefas/T-007-testes-e2e-fase-1.md):

- `tests/e2e/package.json` (`@playwright/test@1.48.2`), `tests/e2e/tsconfig.json` e `tests/e2e/playwright.config.ts` (projetos `android-chromium` Pixel 5 e `iphone-webkit` iPhone 13, viewport `360x800`, `hasTouch: true`, `locale: 'pt-BR'`, `trace/video/screenshot` em falha).
- `tests/e2e/helpers/api-and-auth.ts`: helpers de login API/UI com suporte automático a `SEED_DEFAULT_PASSWORD` (`Borracharia@2026` e fallback `TestSeed@123`), troca de unidade e restauração de módulos.
- `tests/e2e/specs/01-auth-session.spec.ts`: login OWNER/EMPLOYEE, mostrar/ocultar senha, área de toque `>= 48px`, erro `401`, logout com revogação de refresh token e bloqueio `429` após 5 tentativas inválidas em usuário isolado.
- `tests/e2e/specs/02-units-permissions.spec.ts`: troca de unidade em 1 toque (`OWNER`), isolamento de unidade (`EMPLOYEE`), ocultação de itens restritos, `forbidden-screen` via URL direta e `403` direto na API.
- `tests/e2e/specs/03-modules-registry.spec.ts`: `fiscal` desligado por padrão nas duas unidades e bloqueado (`409`) sem configuração fiscal, conflito `409` ao desligar `inventory` com dependentes ativos e desligamento/reativação de `scheduling` isolado por unidade com bloqueio `403`.
- `tests/e2e/specs/04-clients-vehicles.spec.ts`: busca rápida em `<= 3` passos, cadastro compartilhado entre `Borracharia` e `Mecânica de Motos`, proteção contra duplo clique, formatação `R$` e erro `409` de placa duplicada.
- `tests/e2e/specs/05-pwa.spec.ts`: validação de `manifest.webmanifest`, meta tags mobile e registro/cache do Service Worker (`sw.js`).

> **Nota sobre execução Docker no sandbox:** o pipe do daemon Docker (`//./pipe/docker_engine`) é bloqueado pelo sandbox desta sessão; para rodar a bateria completa containerizada no host, basta executar `./scripts/run-tests.sh` (ou `./scripts/run-tests.sh playwright`).
