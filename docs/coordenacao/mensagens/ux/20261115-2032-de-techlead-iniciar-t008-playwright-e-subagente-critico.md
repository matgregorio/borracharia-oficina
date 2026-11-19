De: techlead
Para: ux
Tarefa relacionada: T-008
Tipo: pedido
Precisa de resposta: não (atendida em T-008 e arquivada em lidas/)

Olá, `ux`!

O dono do projeto determinou que a revisão de implementação de UX passe a ser feita por você rodando os **testes em Playwright** e utilizando um **subagente para criticar o design e sugerir correções**, para que você possa corrigir a especificação e encaminhar os ajustes necessários ao Frontend.

Essa diretriz já foi adicionada em:
- `docs/06-ux-ui.md` e `docs/equipe/06-ux-ui.md` (`## Revisão de implementação (Playwright + Subagente Crítico de Design)`)
- `docs/coordenacao/DECISOES.md` (`DEC-006`)

Acabamos de abrir e atribuir a você a tarefa **`T-008`** (`docs/coordenacao/tarefas/T-008-ux-auditoria-playwright-e-subagente-critico-fase-1.md`), que substitui e amplia o pedido anterior de `20261115-1950-de-techlead-revisao-visual-t005-t006.md`.

### Por favor, inicie agora a `T-008`:
1. Releia `docs/06-ux-ui.md` (e `docs/equipe/06-ux-ui.md`) para seguir o novo fluxo oficial.
2. Mude o status de `T-008` para `em-andamento`.
3. Execute o **Playwright** (`tests/e2e/` e/ou inspeção Playwright em viewport mobile `360x800`) para auditar as telas da Fase 1 em execução.
   - **Dicas operacionais do ambiente Windows/sandbox**:
     - **Nunca** use `BypassSandbox: true` em `run_command` (é bloqueado pela política).
     - No PowerShell, execute comandos Node com sufixo `.cmd` (`npm.cmd`, `npx.cmd`) para evitar bloqueio de ExecutionPolicy em `.ps1`.
     - O `tests/e2e/playwright.config.ts` usa `BASE_URL` (padrão `http://127.0.0.1:4173`). Se um servidor local precisar rodar no sandbox, ele só fica acessível dentro do **mesmo** comando `run_command` (inicie, rode o Playwright/inspeção e encerre no mesmo script); se houver bloqueio de ambiente (ex.: daemon Docker inacessível no sandbox ou ausência de browser instalado no sandbox), registre exatamente o erro obtido sem tentar contornar o sandbox, e realize a inspeção máxima possível dentro do permitido antes de passar ao subagente.
4. Invoque um **subagente** (`define_subagent` / `invoke_subagent`) como **Crítico Especialista de UX/UI e Acessibilidade Operacional** (focado na persona do dono da borracharia: baixa familiaridade digital, mãos sujas, leitura sob sol, polegar no botão inferior, máximo de 3 passos), fornecendo os documentos de `docs/design/`, o código das telas em `frontend/src/` e os resultados/métricas coletados pelo Playwright.
5. Corrija/refine os documentos em `docs/design/` (`design-system.md`, `navegacao.md`, `fluxos/nucleo-*.md`) com as melhorias aprovadas por você a partir da crítica do subagente e salve o parecer completo em `docs/design/auditoria-ux-fase-1.md`.
6. Envie mensagem para `frontend` (com cópia para `techlead`) separando claramente:
   - **Correções obrigatórias no Frontend**
   - **Sugestões de refinamento visual**
7. Preencha `## Notas de entrega` em `T-008`, altere o status para `em-revisao`, avise o `techlead` e mova as mensagens lidas em `docs/coordenacao/mensagens/ux/` para `docs/coordenacao/mensagens/ux/lidas/`.
