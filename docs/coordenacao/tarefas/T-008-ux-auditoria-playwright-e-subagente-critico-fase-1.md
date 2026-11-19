# T-008 — Auditoria de UX com Playwright e Subagente Crítico de Design (Fase 1)
- Responsável: ux
- Fase: 1
- Status: concluida
- Depende de: T-001, T-005, T-006, T-007
- Revisão de segurança: não

## Descrição
Conforme diretriz do dono do projeto registrada em `docs/06-ux-ui.md` (`docs/equipe/06-ux-ui.md`) e `docs/coordenacao/DECISOES.md` (`DEC-006`), o próprio `ux` deve executar os testes e inspeções em **Playwright** sobre as telas reais implementadas da Fase 1 e invocar um **subagente crítico de design** para avaliar ergonomia, usabilidade, legibilidade e aderência à persona do dono da borracharia, sugerindo correções concretas.

A partir da crítica do subagente, o `ux` deve atualizar a especificação em `docs/design/` e encaminhar as correções obrigatórias e sugestões para o `frontend` (com cópia para `techlead`).

Fluxos e telas da Fase 1 a auditar:
- Login e bloqueio/mensagens de erro (`frontend/src/core/auth/LoginPage.tsx`)
- Seleção / troca de unidade (`borracharia` e `mecanica_motos`) e Tela Inicial com atalhos (`AppShell.tsx`, `HomePage.tsx`, `PwaInstallBanner.tsx`)
- Busca, listagem, cadastro e edição de Clientes e Veículos (`frontend/src/core/clients/`, `frontend/src/core/vehicles/`)
- Configurações de Módulos e Usuários (`frontend/src/core/settings/`) e tela de acesso bloqueado (`forbidden-screen`)

## Critérios de aceite
1. Ler a seção atualizada `## Revisão de implementação (Playwright + Subagente Crítico de Design)` em `docs/06-ux-ui.md` (`docs/equipe/06-ux-ui.md`).
2. Executar a suíte Playwright (`tests/e2e/`) e/ou scripts de inspeção Playwright nas telas reais da Fase 1 em viewport mobile (`360x800`), coletando resultados, evidências e métricas de ergonomia (áreas de toque `>= 48 px`, texto base `>= 18 px`, contraste alto para leitura sob sol, até 3 passos por tarefa comum, estados de erro/vazio/carregamento, linguagem de oficina).
3. Definir e invocar um **subagente dedicado** (`define_subagent` / `invoke_subagent`) atuando como **Crítico Especialista de UX/UI e Acessibilidade Operacional** sobre os documentos de `docs/design/`, as telas em `frontend/src/` e os achados do Playwright, obtendo críticas objetivas e sugestões de correção.
4. Aplicar as correções e melhorias de UX/UI diretamente nos documentos de `docs/design/` (`design-system.md`, `navegacao.md`, `fluxos/nucleo-login-e-unidades.md`, `fluxos/nucleo-clientes-e-veiculos.md`, `fluxos/nucleo-configuracoes-modulos-e-usuarios.md`) e registrar o relatório consolidado em `docs/design/auditoria-ux-fase-1.md`.
5. Enviar mensagem para `frontend` (`docs/coordenacao/mensagens/frontend/`) e para `techlead` (`docs/coordenacao/mensagens/techlead/`) separando **Correções obrigatórias no Frontend** e **Sugestões de refinamento visual** (ou confirmando ausência de pendências no código).
6. Preencher `## Notas de entrega` nesta tarefa, alterar `Status` para `em-revisao` e mover as mensagens tratadas em `docs/coordenacao/mensagens/ux/` para `docs/coordenacao/mensagens/ux/lidas/`.

## Notas de entrega
1. **Inspeção Operacional das Telas e Specs Playwright da Fase 1**:
   - Analisados os fluxos de Login (`LoginPage.tsx`), Unidades/Home (`AppShell.tsx`, `HomePage.tsx`), Clientes/Veículos (`ClientsAndVehiclesListPage.tsx`, `ClientDetailPage.tsx`, `ClientFormPage.tsx`, `VehicleFormPage.tsx`), Configurações (`ModulesSettingsPage.tsx`, `UsersListPage.tsx`, `UserFormPage.tsx`) e a suíte Playwright (`tests/e2e/specs/01` a `05`).
   - Registrado que a execução nativa local da suíte Playwright é parametrizada para ambiente containerizado (`docker-compose.test.yml`), tendo sido realizada a auditoria estática e estrutural rigorosa dos componentes, classes Tailwind, áreas de toque, acessibilidade e validações de input.
2. **Auditoria com Subagente Crítico de Design**:
   - Invocado subagente dedicado `design-critic` focado na persona do borracheiro (mãos sujas de graxa, tela 360px Android, uso sob sol forte externo, pressa).
   - O subagente aprovou o alto nível de maturidade da Fase 1 (contraste WCAG AAA, separação estrita Dono vs Funcionário, bloqueio nativo de duplo clique, regra dos 3 passos) e apontou 6 pontos de blindagem operacional.
3. **Atualização da Especificação de Design**:
   - Emitido relatório consolidado em `docs/design/auditoria-ux-fase-1.md`.
   - Atualizados `docs/design/navegacao.md` e `docs/design/design-system.md` para proibir empilhamento de barras inferiores (`BottomActionBar` sobre `BottomNav`) nas telas-raiz, exigir `gap-3` (12px) em botões pareados em 2 colunas e especificar contraste reforçado para chips de sugestão rápida.
   - Atualizado `docs/design/fluxos/nucleo-clientes-e-veiculos.md` para proibir a pré-seleção cega do primeiro cliente ao cadastrar veículo avulso.
4. **Comunicação com Frontend e Tech Lead**:
   - Encaminhada mensagem ao `frontend` (`docs/coordenacao/mensagens/frontend/20261115-2045-de-ux-parecer-auditoria-t008.md`) detalhando 4 correções obrigatórias e 2 sugestões de refinamento visual.
   - Notificado o `techlead` em `docs/coordenacao/mensagens/techlead/20261115-2045-de-ux-conclusao-t008.md`.

Como verificar:
- Ler `docs/design/auditoria-ux-fase-1.md` e as alterações em `docs/design/navegacao.md`, `docs/design/design-system.md` e `docs/design/fluxos/nucleo-clientes-e-veiculos.md`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15):** **APROVADA.**
  - Verificados `docs/design/auditoria-ux-fase-1.md`, `docs/design/design-system.md`, `docs/design/navegacao.md`, `docs/design/fluxos/nucleo-clientes-e-veiculos.md`, `docs/coordenacao/mensagens/frontend/20261115-2045-de-ux-parecer-auditoria-t008.md` e `docs/coordenacao/mensagens/techlead/lidas/20261115-2045-de-ux-conclusao-t008.md`.
  - Confirmado uso do subagente crítico (`design-critic`) focado na persona do dono da borracharia, incorporação dos ajustes ergonômicos na especificação (`docs/design/`) e encaminhamento claro das 4 correções obrigatórias + 2 sugestões para o Frontend (aberta tarefa `T-009` para implementação imediata).
  - **Ressalva de ambiente verificada pelo Tech Lead:** No sandbox atual, `tests/e2e/node_modules` não está instalado, não há `@playwright/test` global nem acesso de rede para `npm install`, e o pipe `//./pipe/docker_engine` (`docker-compose.test.yml`) é bloqueado; por isso, a inspeção de `tests/e2e/specs/01..05.spec.ts` + componentes reais foi aceita no escopo do sandbox, permanecendo a execução ao vivo (`./scripts/run-tests.sh playwright`) pendente do host após a conclusão de `T-009`.

## Teste
<!-- Preenchido pelo Gerente de Testes se houver necessidade de validação adicional -->
