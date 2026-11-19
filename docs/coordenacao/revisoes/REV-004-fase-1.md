# REV-004 — Consolidada da Fase 1 (T-001 a T-007)
- Resultado: aprovado

## Achados
Nenhum achado pendente. Todas as ressalvas de severidade baixa apontadas nas revisões individuais (`REV-001-T-002.md`, `REV-002-T-003.md` e `REV-003-T-004.md`) foram corrigidas pelas equipes responsáveis e reverificadas no código-fonte.

## Reverificação das Ressalvas Anteriores (`REV-001`, `REV-002`, `REV-003`)
1. **`REV-001` (`T-002` — Infraestrutura e Backup):**
   - `scripts/restore-backup.sh:54-57,78,88,107`: Adicionada validação estrita por regex (`^[a-zA-Z0-9._-]+$`) em `BACKUP_BASENAME` e passagem via variável de ambiente `-e BACKUP_BASENAME="${BACKUP_BASENAME}"` para o container `backup`, eliminando interpolação direta em `sh -ec`. Status: **Resolvido e Aprovado**.
2. **`REV-002` (`T-003` — Autenticação, Autorização e Módulos):**
   - `backend/app/core/auth/service.py:82-116`: `verify_password(password, user.password_hash)` movido para antes da verificação `if not user.is_active:`, eliminando enumeração e diferença de tempo de resposta em contas inativas.
   - `backend/app/config.py:36-46`: Adicionado `@model_validator(mode="after")` `validate_production_secrets` rejeitando chave `JWT_SECRET_KEY` default ou com menos de 32 caracteres quando `app_env == "production"`. Status: **Resolvido e Aprovado**.
3. **`REV-003` (`T-004` — Clientes e Veículos Backend):**
   - `backend/app/core/utils.py:1-3`, `backend/app/core/clients/routes.py:80-95` e `backend/app/core/vehicles/routes.py:65-74`: Criada e aplicada a função `escape_like` com `escape="\\"` em todas as buscas `.ilike(...)`.
   - `backend/app/core/vehicles/routes.py:243-249`: Substituído `assert client is not None` por exceção tratada `AppException(status_code=404, code="CLIENT_NOT_FOUND", ...)`. Status: **Resolvido e Aprovado**.

## Verificado sem problemas na Fase 1

### 1. Segurança do Frontend e PWA (`T-005` e `T-006`)
- **Gestão de sessão, rotação de tokens e logout (`frontend/src/api/client.ts` e `frontend/src/core/auth/AuthContext.tsx`):**
  - Deduplicação de chamadas concorrentes de renovação de token (`refreshPromise` em `client.ts:62-97`), evitando condições de corrida que disparariam o detector de reuso de refresh token no backend.
  - Em caso de falha na renovação (`401`), `clearStoredTokens()` remove imediatamente `access_token`, `refresh_token` e `user` do `localStorage` e notifica o `AuthContext`.
  - No logout (`AuthContext.tsx:92-108`), o cliente chama `POST /api/v1/auth/logout` enviando o `refresh_token` para revogação server-side no banco e limpa o armazenamento local no bloco `finally`.
- **Segregação de perfil (`OWNER` vs `EMPLOYEE`), unidades e módulos na UI (`UnitContext.tsx`, `AppShell.tsx`, `ClientsAndVehiclesListPage.tsx`, `ClientDetailPage.tsx`, `ClientFormPage.tsx`):**
  - `EMPLOYEE` fica travado na sua `user.unit_id` (`UnitContext.tsx:78-84`), não vê o seletor de troca de unidade (`AppShell.tsx:86`), não vê a aba/atalho de `Ajustes` nem módulos `ownerOnly` (`cash_register`, `reports`).
  - Acesso direto por URL a `/configuracoes*`, a módulos `ownerOnly` ou a módulos desligados na unidade ativa renderiza a tela de bloqueio `ForbiddenScreen` (`data-testid="forbidden-screen"` em `AppShell.tsx:53-55`, `App.tsx:22-56`), em defesa em profundidade com os guardas HTTP `403` do backend.
  - O campo financeiro `credit_limit` (limite de fiado) nunca é exibido nem enviado no payload por `EMPLOYEE` (`ClientsAndVehiclesListPage.tsx:167`, `ClientDetailPage.tsx:148`, `ClientFormPage.tsx:66,115,244`).
- **Prevenção de XSS, injeção e vazamento de dados no cliente:**
  - Nenhum uso de `dangerouslySetInnerHTML`, `eval` ou `innerHTML` em todo o código React (`frontend/src/`).
  - Geração de links de WhatsApp utiliza `encodeURIComponent(message)` e sanitização de dígitos do telefone (`frontend/src/utils/format.ts:118-122`).
  - Valores monetários são convertidos e formatados sem aritmética binária imprecisa (`toApiDecimalString` em `frontend/src/utils/format.ts:44-63`), trafegando como string decimal `^\d+\.\d{2}$`.
  - Nenhum segredo, chave privada ou token fixo presente no código ou bundle do frontend; dependências fixadas em `frontend/package.json`.
- **Configuração de cache do Service Worker / PWA (`frontend/vite.config.ts`):**
  - `navigateFallbackDenylist: [/^\/api\//, /^\/healthz/]` (`vite.config.ts:48`) garante que o Service Worker nunca intercepte nem sirva respostas em cache para endpoints da API ou healthcheck.

### 2. Cobertura de Testes E2E de Segurança (`T-007` — `tests/e2e/`)
- `tests/e2e/specs/01-auth-session.spec.ts`: Valida login por perfil, rejeição `401` com mensagem clara sem enumeração de usuário, revogação efetiva do `refresh_token` na API após logout (`POST /auth/refresh` retornando `401`) e bloqueio temporário por força bruta (`429 Too Many Requests`).
- `tests/e2e/specs/02-units-permissions.spec.ts`: Valida tanto na UI (`forbidden-screen`) quanto diretamente na API (`403 Forbidden`) que `EMPLOYEE` não acessa outra unidade, não lista/cria usuários, não altera módulos, não recebe módulos `owner_only` ou desligados e não vê nem define `credit_limit`.
- `tests/e2e/specs/03-modules-registry.spec.ts`: Valida que `fiscal` inicia desligado nas duas unidades e não ativa sem configuração completa (`409`), que dependências entre módulos são impostas (`409`) e que desligar um módulo bloqueia o acesso à rota.
- `tests/e2e/specs/05-pwa.spec.ts`: Valida que `sw.js` não recebe cabeçalho `immutable`, prevenindo retenção de versão antiga no cliente.
