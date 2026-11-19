# T-001 — Design System, Navegação e Fluxos do Núcleo (Fase 1)
- Responsável: ux
- Fase: 1
- Status: concluida
- Depende de: Nenhuma
- Revisão de segurança: não

## Descrição
Definir toda a base visual, tokens Tailwind, navegação e fluxos mobile-first da Fase 1 em `docs/design/`, priorizando o usuário com baixa familiaridade com celular (Android, uso sob sol, mãos sujas, áreas de toque >= 48 px, texto base >= 18 px, alto contraste, linguagem do dia a dia da oficina e máximo de 3 passos para tarefas comuns).

Entregáveis esperados:
1. `docs/design/design-system.md`: paleta com contraste verificado, tipografia, espaçamentos, especificação de componentes (botão, campo, lista, cartão, modal de confirmação, aviso/toast, navegação) com todos os estados (normal, pressionado, desabilitado, carregando, erro) e bloco de configuração Tailwind pronto para o Frontend copiar.
2. `docs/design/navegacao.md`: estrutura do menu, troca de unidade (Borracharia / Mecânica de Motos), tela inicial com atalhos dinâmicos e adaptação visual por perfil (`OWNER` vs `EMPLOYEE`) e por módulos ligados/desligados.
3. `docs/design/fluxos/nucleo-login-e-unidades.md`: fluxo de login, sessão longa, erro de credencial/bloqueio, seleção/troca de unidade e tela inicial.
4. `docs/design/fluxos/nucleo-clientes-e-veiculos.md`: fluxo de busca em destaque por placa ou nome, lista, cadastro/edição de cliente e veículo em até 3 passos, estados vazios e validações.
5. `docs/design/fluxos/nucleo-configuracoes-modulos-e-usuarios.md`: telas de "Configurações > Módulos" (liga/desliga por unidade, aviso claro ao tentar desligar módulo com dependentes ativos, bloqueio visual para `fiscal`) e gestão de usuários/funcionários (somente `OWNER`), incluindo tabela padronizada de `data-testid` da Fase 1 alinhada ao Frontend e Testes.

## Critérios de aceite
- Todos os 5 documentos listados existem em `docs/design/` seguindo `docs/06-ux-ui.md` e `docs/PROJETO.md`.
- Todos os textos de tela, botões, rótulos e mensagens de erro/sucesso estão em português do Brasil simples e objetivo (sem jargões técnicos).
- Esquemas de layout em texto simples incluem largura mobile (360 px), ação principal única na parte inferior quando aplicável e diferenciação explícita entre `OWNER` e `EMPLOYEE`.
- Inclui tabela de `data-testid` estáveis recomendados para todas as telas e ações da Fase 1.
- Valores monetários (ex.: limite de fiado do cliente) estão especificados em `R$` e datas em `dd/mm/aaaa`.

## Notas de entrega
Entregues os 5 documentos de especificação visual, navegação e fluxos da Fase 1 em `docs/design/`, alinhados com `docs/PROJETO.md`, `docs/ARQUITETURA.md`, `docs/coordenacao/DECISOES.md` e `docs/api/openapi.yaml`:

1. `docs/design/design-system.md`:
   - Paleta de cores de alto contraste (WCAG AA/AAA verificados para leitura sob sol), com identidade visual distinta por unidade (`borracharia` em azul `#1D4ED8` e `mecanica_motos` em laranja `#C2410C`).
   - Escala tipográfica com texto base de `18px` (`1.125rem`), tamanho mínimo absoluto de `16px` (`text-xs-safe`) e fonte monoespaçada para placas.
   - Áreas de toque mínimas de `48px` (`56px` para botões principais e inputs) e espaçamento anti-esbarrão para mãos sujas.
   - Especificação completa dos componentes (`Button`, `TextField`/`SearchInput`/`MoneyInput`/`PlateInput`/`PasswordInput`, `Card`/`ListItem`, `ModuleSwitchCard`, `ConfirmModal`, `AlertBanner`/`Toast`/`OfflineBanner`, `TopHeader`/`BottomNav`/`BottomActionBar`) com todos os estados (`normal`, `pressionado/foco`, `desabilitado`, `carregando` com bloqueio de duplo clique, `erro`).
   - Bloco completo de configuração `tailwind.config.ts` pronto para o Frontend copiar e padrões de formatação (`R$`, `dd/mm/aaaa`, placas e tipos de veículo).
2. `docs/design/navegacao.md`:
   - Estrutura mobile-first (`360px`) com `TopHeader`, seletor de unidade em 1 toque para `OWNER` e unidade fixa para `EMPLOYEE`.
   - `BottomNav` e Tela Inicial (`Home`) com busca rápida por placa/nome em destaque, grade dinâmica de atalhos e ação principal única no rodapé.
   - Matriz dos 10 módulos canônicos (`DEC-002`) detalhando visibilidade por perfil (`OWNER` vs `EMPLOYEE`), comportamento quando desligados e tela de bloqueio amigável (`403`).
   - Verificação da regra de no máximo 3 passos para tarefas comuns e instruções de instalação PWA (Android e iOS Safari).
3. `docs/design/fluxos/nucleo-login-e-unidades.md`:
   - Passo a passo de Login (`/login`) com sessão longa (30 dias), botão mostrar/ocultar senha, mensagens de erro em uma frase (`401`, `429`, offline, sessão expirada), troca rápida de unidade, variações da Home (`OWNER` vs `EMPLOYEE`) e modal de confirmação de saída (`logout`).
4. `docs/design/fluxos/nucleo-clientes-e-veiculos.md`:
   - Fluxo em até 3 passos para buscar por placa/nome ou cadastrar cliente e veículo compartilhados entre as unidades.
   - Layouts em `360px` para lista unificada (abas Clientes e Veículos), estados vazios, ficha do cliente (com `credit_limit` em `R$` visível/editável apenas para `OWNER`), formulário de cliente com chips de sugestão de limite de fiado e formulário de veículo com botões grandes de tipo (`CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`) e sugestões de marcas.
5. `docs/design/fluxos/nucleo-configuracoes-modulos-e-usuarios.md`:
   - Fluxos exclusivos de `OWNER` (e tela de bloqueio `403` para `EMPLOYEE`): menu Ajustes, tela "Módulos da Unidade" (liga/desliga por unidade, tratamento claro do erro `409 Conflict` para dependentes ativos/dependências desligadas e bloqueio visual do módulo `fiscal` desabilitado por padrão) e tela "Funcionários e Donos" (lista, cadastro, edição e modal de confirmação para desativar acesso).
   - Tabela consolidada de todos os `data-testid` da Fase 1 para sincronização entre Frontend (`T-005`, `T-006`) e Gerente de Testes (`T-007`).

Como verificar:
- Conferir os arquivos em `docs/design/design-system.md`, `docs/design/navegacao.md` e `docs/design/fluxos/*.md` contra os critérios de aceite de `T-001`.

## Revisão
**Revisão Técnica (Tech Lead — 2026-11-15): APROVADA.**
- Todos os 5 entregáveis em `docs/design/` existem e atendem 100% aos critérios de aceite:
  - Alto contraste WCAG AA/AAA verificado, tipografia base `18px` (mínimo `16px`), áreas de toque >= `48px` (`56px` em ações principais e campos) e espaçamentos mobile-first (`360px`).
  - Paleta distinta por unidade (`borracharia` azul `#1D4ED8` / `mecanica_motos` laranja `#C2410C`), bloco `tailwind.config.ts` completo e todos os estados dos componentes especificados.
  - Fluxos completos em `pt-BR` simples, moeda em `R$`, datas em `dd/mm/aaaa`, tarefas comuns em até 3 passos e separação explícita entre `OWNER` e `EMPLOYEE`.
  - Tabela consolidada de `data-testid` da Fase 1 alinhada para `T-005`, `T-006` e `T-007`.
- Nenhum arquivo alterado fora de `docs/design/`.

## Teste
Especificação documental de UX/UI sem código de aplicação. A verificação E2E dos fluxos, acessibilidade de layout mobile e `data-testid` ocorrerá sobre a implementação nas tarefas `T-005`, `T-006` e `T-007`.
