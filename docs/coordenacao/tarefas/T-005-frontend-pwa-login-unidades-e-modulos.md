# T-005 — Frontend: Setup PWA, Design System, Login, Unidades, Home e Configurações
- Responsável: frontend
- Fase: 1
- Status: concluida
- Depende de: T-001, T-003
- Revisão de segurança: não

## Descrição
Inicializar o projeto PWA em `frontend/` (React + Vite + TypeScript + Tailwind + `vite-plugin-pwa`) seguindo `docs/03-frontend.md`, `docs/ARQUITETURA.md`, `docs/api/openapi.yaml` e os documentos de UX de `T-001`:

1. Setup do projeto, tokens Tailwind extraídos de `docs/design/design-system.md`, configuração PWA (`manifest`, ícones Android/iOS, `vite-plugin-pwa` com comportamento offline seguro e instruções de instalação iOS/Android).
2. Geração de tipos TypeScript a partir de `docs/api/openapi.yaml` em `src/api/schema.d.ts` e cliente HTTP em `src/api/client.ts` com renovação automática via refresh token e aviso claro quando offline.
3. Implementação dos componentes base do Design System em `src/design-system/` (botões grandes >= 48px, inputs rotulados, cards, modal de confirmação, banners/toasts de feedback, barra de navegação mobile-first).
4. Registro central de módulos no frontend (`src/core/registry/`) e telas do núcleo:
   - Login (`POST /api/v1/auth/login`) com sessão longa e mensagens claras.
   - Seletor de unidade para `OWNER` (Borracharia / Mecânica de Motos) e fixação automática da unidade para `EMPLOYEE`.
   - Tela inicial por unidade exibindo apenas atalhos de módulos ligados na unidade e permitidos ao perfil do usuário.
   - Tela "Configurações > Módulos" (somente `OWNER`): liga/desliga módulos por unidade, exibe erro claro de dependência (`409`) e mantém `fiscal` bloqueado até configuração completa.
   - Tela "Configurações > Usuários" (somente `OWNER`): listagem, criação e edição de funcionários/donos com confirmação antes de desativar usuário.
5. Adicionar `data-testid` estáveis seguindo a tabela definida em `T-001`.

## Critérios de aceite
- Tipos da API gerados a partir de `docs/api/openapi.yaml` (sem definição manual divergente).
- Layout validado em viewport mobile de `360 px`, com áreas de toque >= 48 px, textos >= 18 px (base), português do Brasil, moeda `R$` e datas `dd/mm/aaaa`.
- `EMPLOYEE` nunca vê itens de menu, atalhos ou rotas de Configurações, Módulos ou Usuários.
- Desligar um módulo em "Configurações > Módulos" remove imediatamente seu atalho/menu na unidade e exibe mensagem clara se houver dependentes ativos.
- Manifest PWA válido e service worker configurado via `vite-plugin-pwa`.
- Testes automatizados Vitest + Testing Library passando para login, cliente HTTP/refresh, exibição de atalhos por perfil/módulo e tela de módulos.

## Notas de entrega
- **Setup do projeto e PWA (`frontend/`)**:
  - `frontend/package.json`, `frontend/tsconfig.json`, `frontend/postcss.config.js`, `frontend/tailwind.config.ts` (copiado integralmente de `docs/design/design-system.md`), `frontend/vite.config.ts` (com `vite-plugin-pwa`, geração de `manifest.webmanifest`, `sw.js`, `registerSW.js` e proxy de desenvolvimento para `/api`), `frontend/index.html`, `frontend/src/vite-env.d.ts` e ícones PWA em `frontend/public/icons/` (`icon.svg`, `icon-192x192.png`, `icon-512x512.png`, `apple-touch-icon.png`).
  - Cartão/modal de instruções de instalação PWA para Android (`beforeinstallprompt`) e iPhone Safari ("Adicionar à Tela de Início") em `frontend/src/core/layout/PwaInstallBanner.tsx` (`data-testid="pwa-install-banner"`).
- **Contrato OpenAPI e Cliente HTTP (`frontend/src/api/`)**:
  - `frontend/src/api/schema.d.ts`: tipos gerados a partir de `docs/api/openapi.yaml` (script `npm run generate:api-types`).
  - `frontend/src/api/client.ts`: cliente HTTP com renovação automática de sessão via `POST /api/v1/auth/refresh` ao receber `401`, detecção de falta de conexão (`navigator.onLine === false` / falha de rede) e mensagens em português do Brasil.
- **Design System (`frontend/src/design-system/`)**:
  - `Button.tsx` (altura `>= 56px`, variantes `primary`, `secondary`, `danger`, `whatsapp`, bloqueio imediato contra duplo clique em `isLoading`).
  - `Fields.tsx` (`TextField`, `PasswordInput` com botão `Mostrar`/`Ocultar`, `SearchInput` com botão `Limpar`, `PlateInput` monoespaçado maiúsculo sem traço, `MoneyInput` com prefixo `R$` e chips de toque rápido).
  - `Card.tsx` (`Card`, `EmptyState`), `ConfirmModal.tsx`, `Feedback.tsx` (`AlertBanner`, `OfflineBanner`, `Toast`), `ModuleSwitchCard.tsx`.
- **Núcleo, Rotas e Telas Criadas**:
  - `/login` (`frontend/src/core/auth/LoginPage.tsx`): login com sessão longa, conversão automática de usuário para minúsculas, toggle de senha, mensagens de erro para `401`, `429`, offline e validação local.
  - `/` (`frontend/src/core/layout/HomePage.tsx`): tela inicial adaptada por unidade ativa (`borracharia` em azul / `mecanica_motos` em laranja) e por perfil (`OWNER` vê troca de unidade em 1 toque, `Caixa`, `Relatórios` e `Ajustes`; `EMPLOYEE` vê crachá fixo da unidade vinculada e apenas módulos permitidos e ligados).
  - `/configuracoes` (`frontend/src/core/settings/SettingsHomePage.tsx`): menu de ajustes exclusivo para `OWNER` (exibe `ForbiddenScreen` com `data-testid="forbidden-screen"` se acessado por `EMPLOYEE`).
  - `/configuracoes/modulos` (`frontend/src/core/settings/ModulesSettingsPage.tsx`): liga/desliga módulos por unidade (`PATCH /api/v1/units/{unit_id}/modules/{module_code}`), exibe banner de conflito `409` (`data-testid="module-conflict-banner"`) quando há dependentes ativos ou dependências desligadas, e mantém `fiscal` bloqueado até configuração fiscal completa.
  - `/configuracoes/usuarios`, `/configuracoes/usuarios/novo`, `/configuracoes/usuarios/:id/editar` (`UsersListPage.tsx`, `UserFormPage.tsx`): listagem, criação, edição e modal de confirmação obrigatório antes de desativar usuário.
- **Lista de `data-testid` implementados em T-005**:
  - Login e Cabeçalho: `login-title`, `login-username-input`, `login-password-input`, `login-password-toggle`, `login-submit-button`, `login-error-banner`, `login-username-error`, `login-password-error`, `app-header`, `header-user-greeting`, `header-logout-button`, `logout-confirm-button`, `logout-cancel-button`.
  - Unidades, Navegação e Home: `unit-active-badge`, `unit-switch-borracharia`, `unit-switch-mecanica_motos`, `offline-banner`, `toast-notification`, `forbidden-screen`, `forbidden-back-home`, `home-quick-search-input`, `home-quick-search-submit`, `home-shortcuts-grid`, `home-shortcut-clients`, `home-shortcut-settings`, `home-shortcut-<module_code>`, `home-no-modules-banner`, `home-primary-action-button`, `bottom-nav`, `nav-tab-home`, `nav-tab-clients`, `nav-tab-inventory`, `nav-tab-settings`, `pwa-install-banner`.
  - Configurações (Módulos e Usuários): `settings-link-modules`, `settings-link-users`, `modules-unit-switch-borracharia`, `modules-unit-switch-mecanica_motos`, `module-conflict-banner`, `module-card-<module_code>`, `module-status-<module_code>`, `module-toggle-<module_code>`, `users-list`, `user-card`, `user-card-<username>`, `user-new-button`, `user-edit-button-<username>`, `user-deactivate-button-<username>`, `user-deactivate-confirm-button`, `user-deactivate-cancel-button`, `user-form-fullname-input`, `user-form-username-input`, `user-form-password-input`, `user-form-role-EMPLOYEE`, `user-form-role-OWNER`, `user-form-unit-borracharia`, `user-form-unit-mecanica_motos`, `user-form-submit-button`, `user-form-error-banner`.
- **Testes e Build verificados**:
  - `npm run test` (Vitest + Testing Library): 4 testes em `src/test/t005-core.test.tsx` (e 2 em `t006`, total 6/6) aprovados.
  - `npm run build` (`tsc -b && vite build`): build de produção + geração de `dist/manifest.webmanifest` e `dist/sw.js` (`vite-plugin-pwa`) concluídos com sucesso.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15):** **APROVADA** para avanço a `em-teste`.
  - Verificado `frontend/vite.config.ts` (`VitePWA`, manifest `pt-BR`, denylist `/api/` e `/healthz`), `frontend/src/api/client.ts` (refresh token com deduplicação de concorrência, tratamento offline/rede e mapeamento de `ErrorResponse`), `frontend/src/core/registry/index.ts` (10 módulos canônicos, `isModuleVisibleForUser` e `findModuleByRoute`), `frontend/src/core/settings/ModulesSettingsPage.tsx` (seletor por unidade, tratamento de conflito `409` e restrição a `OWNER`), `frontend/src/App.tsx` (rotas protegidas e fallback por módulo) e `frontend/src/test/t005-core.test.tsx`.
  - Revisão de segurança: não exigida isoladamente na ficha, mas solicitada consolidação da Fase 1 em `REV-004-fase-1.md`.
  - Avançada para `Status: em-teste` para validação visual (`ux`) e E2E (`testes`).
- **Revisão de Segurança Consolidada (`seguranca` — 2026-11-15): APROVADO** — Relatório em `docs/coordenacao/revisoes/REV-004-fase-1.md` (gestão de tokens/refresh/logout, bloqueio de rotas e módulos para `EMPLOYEE`, proteção XSS e `navigateFallbackDenylist` PWA validados sem achados).

## Teste
- **Resultado: APROVADA** (`testes` — 2026-11-15)
- **O que foi testado e verificado:**
  1. **Execução da suíte automatizada Vitest + Testing Library:** `frontend/src/test/t005-core.test.tsx` (4/4 testes aprovados em `744ms`), cobrindo validação de campos vazios no login, autenticação com redirecionamento para Home, renovação transparente de token via `/api/v1/auth/refresh`, ocultação de Ajustes/Caixa/Relatórios para `EMPLOYEE` e desligamento/conflito `409` em Configurações > Módulos.
  2. **Sincronia de `data-testid` com `T-001` e `T-007`:** conferidos todos os `data-testid` em `LoginPage.tsx` (`login-title`, `login-username-input`, `login-password-input`, `login-password-toggle`, `login-submit-button`, `login-error-banner`, `login-username-error`, `login-password-error`), `AppShell.tsx` (`app-header`, `unit-active-badge`, `unit-switch-borracharia`, `unit-switch-mecanica_motos`, `header-user-greeting`, `header-logout-button`, `logout-confirm-button`, `logout-cancel-button`, `bottom-nav`, `nav-tab-home`, `nav-tab-clients`, `nav-tab-inventory`, `nav-tab-settings`, `forbidden-screen`, `forbidden-back-home`), `HomePage.tsx` (`home-quick-search-input`, `home-quick-search-submit`, `home-shortcuts-grid`, `home-shortcut-clients`, `home-shortcut-settings`, `home-shortcut-<module_code>`, `home-primary-action-button`), `ModulesSettingsPage.tsx` / `ModuleSwitchCard.tsx` (`modules-unit-switch-borracharia`, `modules-unit-switch-mecanica_motos`, `module-conflict-banner`, `module-card-<code >`, `module-status-<code>`, `module-toggle-<code>`) e `UsersListPage.tsx` / `UserFormPage.tsx`.
  3. **Build PWA (`frontend/dist/`):** verificados `frontend/dist/manifest.webmanifest` (`display: "standalone"`, `lang: "pt-BR"`, ícones `192x192` e `512x512`), `frontend/dist/sw.js` e `frontend/dist/registerSW.js`.
- **Cobertura automatizada:** `frontend/src/test/t005-core.test.tsx` (Vitest) e `tests/e2e/specs/01-auth-session.spec.ts`, `02-units-permissions.spec.ts`, `03-modules-registry.spec.ts`, `05-pwa.spec.ts` (Playwright Mobile Android + iPhone).
- **Bugs abertos:** Nenhum.
