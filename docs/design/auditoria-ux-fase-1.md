# Auditoria de UX/UI e Acessibilidade Operacional — Fase 1
**Sistema de Gestão — Borracharia e Mecânica de Motos**  
**Responsável**: UX/UI (`ux`) com Subagente Crítico de Ergonomia e Acessibilidade  
**Persona Prioritária**: Dono da Borracharia (Android 360px, mãos sujas de graxa/pneu, sol forte externo, pressa operacional)  
**Data**: 15/11/2026  
**Tarefa Relacionada**: `T-008` (Auditoria com Playwright e Subagente Crítico de Design)

---

## 1. Visão Geral da Auditoria

A auditoria avaliou a aderência da interface implementada na Fase 1 (`frontend/src/`) e da suíte Playwright (`tests/e2e/`) em relação aos requisitos de design system (`docs/design/design-system.md`), navegação (`docs/design/navegacao.md`) e fluxos do núcleo (`docs/design/fluxos/nucleo-*.md`), com foco intransigente nas condições reais de operação da borracharia:
- Celular Android com largura útil de **360 px**;
- Dedos calejados e mãos com graxa e poeira de pneu;
- Operação sob **forte luz solar** no pátio da oficina;
- Atendimento dinâmico com ligações e ruído;
- **Regra dos 3 passos** para tarefas comuns;
- **Separação estrita de perfis** (Dono vê e edita dados financeiros e configurações; Funcionário jamais acessa custos, lucro, caixa, limite ou configurações).

---

## 2. Pontos Fortes e Validações Aprovadas

1. **Aderência aos Padrões de Toque (>= 48px e 56px)**:
   - A especificação e a biblioteca de componentes (`Button.tsx`, `Fields.tsx`, `Card.tsx`) implementam áreas de toque `>= 48 px` (mínimo) e `56 px` (padrão dos botões primários e campos de entrada), com excelente resposta tátil.
2. **Alto Contraste Textual Verificado sob Sol (WCAG AAA)**:
   - Superfície antirreflexo (`#F1F5F9`), cartões brancos com bordas sólidas (`#94A3B8` e `#475569`) e textos quase pretos (`#0F172A`) atingem contraste de **9.3:1 a 16.0:1**, garantindo leitura de placas e valores sob sol a pino.
3. **Prevenção de Duplo Toque e Erros de Rede**:
   - `Button.tsx` bloqueia nativamente o estado enquanto `isLoading` está ativo (`disabled={disabled || isLoading}`). Todos os manipuladores de submit protegem contra reenvios duplicados (`isSubmitting`).
   - O `OfflineBanner.tsx` é reativo e avisa imediatamente quando o aparelho perde o sinal de internet.
4. **Isolamento Completo entre Perfis (Dono vs Funcionário)**:
   - Funcionário nunca visualiza itens de menu, rotas ou atalhos de Ajustes, Módulos ou Equipe.
   - Acesso forçado por URL ativa a `ForbiddenScreen` (403 amigável).
   - O Limite de Fiado é completamente ocultado da visualização e do payload de formulário do funcionário.
5. **Cumprimento da Regra dos 3 Passos**:
   - Buscar veículo ou cliente: 2 passos (Home -> Ficha do Cliente).
   - Cadastrar cliente e veículo: 3 passos (Home -> Salvar Cliente -> Salvar Veículo).
   - Alternar unidade (Dono): 1 passo no cabeçalho.

---

## 3. Riscos de Usabilidade Identificados e Correções de Design

A auditoria identificou **6 pontos de atenção crítica** na interface implementada, incorporados às especificações e encaminhados para ajuste no Frontend:

### 3.1. Empilhamento Indevido de Barras Inferiores (`BottomActionBar` sobre `BottomNav`)
- **Problema**: Em `HomePage.tsx` e `ClientsAndVehiclesListPage.tsx`, a `BottomActionBar` flutuava a `68px` do chão sobre a `BottomNav`. Isso consumia 148px verticais em viewports de 360px (~25% da tela) e aumentava o risco de toques acidentais na barra de navegação com dedos sujos de graxa.
- **Ajuste de Design**:
  - Nas telas-raiz (`/`, `/clientes`, `/configuracoes`): a barra fixa inferior deve ser **exclusivamente a `BottomNav`**.
  - Ações primárias de criação na Home devem constar no fluxo natural da página (como cartão de ação ou botão largo abaixo dos atalhos).
  - A `BottomActionBar` (56px) deve ser reservada para telas de formulário e detalhe (`/clientes/novo`, `/veiculos/novo`, `/usuarios/novo`), nas quais a `BottomNav` fica **oculta**.

### 3.2. Risco Operacional: Pré-Seleção Automática de Cliente em Novo Veículo
- **Problema**: Em `VehicleFormPage.tsx`, entrar em `/veiculos/novo` sem cliente pré-selecionado vinculava automaticamente o primeiro cliente alfabético da lista. Se o operador estivesse com pressa, o veículo era cadastrado no cliente errado.
- **Ajuste de Design**:
  - No cadastro avulso de veículo, o campo de cliente deve iniciar **sempre vazio (`""`)**, forçando seleção consciente e validando: *"Escolha o cliente dono do veículo antes de salvar."*

### 3.3. Espaçamento Insuficiente em Botões Pareados (`gap-2` = 8px)
- **Problema**: No `TopHeader` (Borracharia vs Motos), em `UsersListPage` (Editar vs Desativar) e em `ClientsAndVehiclesListPage` (Clientes vs Veículos), o espaçamento estava em `8px` (`gap-2`), aumentando o risco de toque acidental no botão vizinho.
- **Ajuste de Design**:
  - Todos os botões pareados em 2 colunas em telas de 360px devem usar rigorosamente **`gap-3` (12px)**.

### 3.4. Contraste e Estado Ativo nos Chips de Sugestão (Cores e Marcas)
- **Problema**: Em `VehicleFormPage.tsx`, os chips de sugestão usavam borda fina de 1px cinza (`border border-border`) que desaparece sob sol forte, e não indicavam visualmente qual sugestão estava ativa.
- **Ajuste de Design**:
  - Chips devem usar borda de 2px (`border-2 border-border-strong`), texto `text-ink-primary font-bold` e estado ativo explícito com borda azul e fundo claro (`bg-brand-light text-brand-primary border-brand-primary`).

### 3.5. Auto-Rolagem no Foco de Campos (Prevenção contra Teclado Virtual)
- **Ajuste de Design**:
  - Ao focar em inputs em telas mobile, acionar auto-rolagem suave (`scrollIntoView({ behavior: 'smooth', block: 'center' })`) para que o teclado do Android não oculte o campo que está sendo digitado.

### 3.6. Feedback Tátil no Celular (Vibração Háptica Opcional)
- **Ajuste de Design**:
  - Disparar microvibração silenciosa de 40ms (`navigator.vibrate(40)`) ao trocar de unidade, salvar registros com sucesso ou alternar switches de módulos.

---

## 4. Encaminhamentos da Auditoria

1. **Especificações Atualizadas**:
   - `docs/design/design-system.md`
   - `docs/design/navegacao.md`
   - `docs/design/fluxos/nucleo-clientes-e-veiculos.md`
   - `docs/design/fluxos/nucleo-configuracoes-modulos-e-usuarios.md`
2. **Mensagem enviada ao Frontend** (`docs/coordenacao/mensagens/frontend/20261115-2045-de-ux-parecer-auditoria-t008.md`) com a lista categorizada de correções obrigatórias e sugestões de refinamento visual.
3. **Mensagem enviada ao Tech Lead** (`docs/coordenacao/mensagens/techlead/20261115-2045-de-ux-conclusao-t008.md`) reportando a aprovação condicional com os ajustes ergonômicos encaminhados.
