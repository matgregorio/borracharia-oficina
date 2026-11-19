# Arquitetura de Navegação e Tela Inicial (`navegacao.md`)

Este documento define a estrutura de navegação mobile-first (`360px`), o seletor de unidade ativa (`Borracharia` vs `Mecânica de Motos`), a tela inicial (`Home`) com atalhos dinâmicos e como a interface se adapta automaticamente ao perfil do usuário (`OWNER` vs `EMPLOYEE`) e aos módulos ligados ou desligados em cada unidade.

---

## 1. Estrutura da Tela Mobile (`360px`)

A tela do aplicativo é dividida em 3 zonas fixas para que o usuário nunca se perca:

1. **Cabeçalho Superior (`TopHeader`)**: identifica **em qual unidade** o usuário está trabalhando agora e permite voltar nas subtelas ou trocar de unidade (se for Dono).
2. **Área de Conteúdo Rolável (`MainContent`)**: exibe busca rápida, cartões grandes de atalho ou formulários enxutos.
3. **Zona Inferior ao Alcance do Polegar**:
   - **Nas telas principais e de listagem (Início `/`, Clientes `/clientes`, Estoque `/estoque`, Ordens de Serviço `/ordens-servico`, Orçamentos `/orcamentos`, Caixa `/caixa`, Fiado `/fiado`, Relatórios `/relatorios`, Agenda `/agendamentos`, Notas Fiscais `/notas-fiscais`, Ajustes `/configuracoes`)**: exibe **exclusivamente a Barra de Navegação Inferior (`BottomNav`)** com `showBottomNav={true}`. Nunca empilhar uma barra flutuante (`BottomActionBar`) sobre a `BottomNav` (para evitar consumir 25% da viewport vertical de 360px e prevenir toques acidentais na navegação com dedos sujos de graxa).
   - **Nos formulários e telas de detalhe/ação (`/clientes/novo`, `/veiculos/novo`, `/usuarios/novo`, `/clientes/:id`, `/ordens-servico/nova`, `/ordens-servico/:id`, `/orcamentos/novo`, `/orcamentos/:id`, `/caixa/abrir`, `/caixa/movimentacoes/nova`, `/caixa/fechar`, `/fiado/:clientId`, `/recibos/os/:id`, `/recibos/pagamentos/:id`, `/agendamentos/novo`, `/agendamentos/:id`, `/configuracoes/fiscal`, `/notas-fiscais/:id`)**: a `BottomNav` é **ocultada** (`showBottomNav={false}`) e a tela exibe a **Barra de Ação Principal (`BottomActionBar`)** com altura fixa de `56px` (com 1 botão largo ou botões pareados com `gap-3`) fixos na base para concluir a tarefa com o polegar.

---

## 2. Cabeçalho e Troca de Unidade (`Borracharia` ↔ `Mecânica de Motos`)

Como os dois negócios funcionam no mesmo terreno, **o erro mais perigoso seria o dono lançar um serviço ou consultar o estoque na unidade errada**. Por isso, a unidade ativa domina o topo da tela com cor, ícone e nome em letras maiúsculas.

### 2.1 Para o Perfil DONO (`OWNER`)
- O Dono tem acesso às duas unidades (`borracharia` e `mecanica_motos`).
- No topo de todas as telas principais há o **Seletor Rápido de Unidade** (`unit-switcher`), com duas abas grandes lado a lado (`48px` de altura cada) ou botão com troca em 1 toque:
  - Quando **Borracharia** está ativa: faixa superior azul (`#1D4ED8`), botão `[🛞 BORRACHARIA ✓]` selecionado em destaque e `[🏍️ MOTOS]` ao lado para trocar em **1 toque**.
  - Quando **Mecânica de Motos** está ativa: faixa superior laranja (`#C2410C`), botão `[🏍️ MECÂNICA MOTOS ✓]` selecionado em destaque e `[🛞 BORRACHARIA]` ao lado.
- **O que acontece ao trocar de unidade**:
  1. O sistema atualiza imediatamente o contexto da unidade (`activeUnitId`) e salva a escolha no aparelho (`localStorage`).
  2. Recarrega a lista de módulos ativos daquela unidade (`GET /api/v1/units/{unit_id}/modules`).
  3. Exibe um aviso rápido (`Toast`): `"✓ Unidade alterada para: Mecânica de Motos"`.
  4. Os atalhos da Tela Inicial e itens do menu se ajustam instantaneamente aos módulos ligados na nova unidade.
  5. Cadastros compartilhados (**Clientes** e **Veículos**) continuam visíveis igualmente nas duas unidades.

### 2.2 Para o Perfil FUNCIONÁRIO (`EMPLOYEE`)
- O Funcionário é vinculado a **uma única unidade** (`user.unit_id`).
- Ele **não vê botão de trocar unidade**. O cabeçalho mostra apenas o selo fixo da unidade dele (ex.: `[🛞 UNIDADE: BORRACHARIA]`) e o botão `"Sair"`.
- Se tentar acessar URL ou rota de outra unidade, o frontend redireciona para a unidade dele e o backend bloqueia com `403 Forbidden`.

```text
Cabeçalho para DONO (360px):
+------------------------------------+
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] | <-- Toque único (48px altura)
| Olá, Roberto (Dono)        [Sair]  |
+------------------------------------+

Cabeçalho para FUNCIONÁRIO (360px):
+------------------------------------+
| 🛞 UNIDADE: BORRACHARIA    [Sair]  | <-- Fixo, sem troca de unidade
| Olá, Marcos (Funcionário)          |
+------------------------------------+
```

---

## 3. Barra de Navegação Inferior (`BottomNav`)

Exibida nas telas-raiz para acesso imediato com o polegar (`altura: 68px`, cada aba com área mínima `>= 72px × 56px`).

### 3.1 Abas para o DONO (`OWNER`)
| Ordem | Ícone + Rótulo | Rota | Quando aparece |
|---|---|---|---|
| 1 | `🏠 Início` | `/` | Sempre (núcleo) |
| 2 | `🚗 Clientes` | `/clientes` | Sempre (núcleo — inclui busca e veículos) |
| 3 | `📦 Estoque` | `/estoque` | Só se o módulo `inventory` estiver **Ligado** na unidade ativa |
| 4 | `⚙️ Ajustes` | `/configuracoes` | Sempre para `OWNER` (Módulos, Funcionários e Perfil) |

> Se o módulo `inventory` estiver **Desligado** na unidade ativa, a barra inferior do Dono exibe apenas 3 abas largas (`🏠 Início`, `🚗 Clientes`, `⚙️ Ajustes`), distribuídas igualmente.

### 3.2 Abas para o FUNCIONÁRIO (`EMPLOYEE`)
| Ordem | Ícone + Rótulo | Rota | Quando aparece |
|---|---|---|---|
| 1 | `🏠 Início` | `/` | Sempre (núcleo) |
| 2 | `🚗 Clientes` | `/clientes` | Sempre (núcleo — inclui busca e veículos) |
| 3 | `📦 Estoque` | `/estoque` | Só se o módulo `inventory` estiver **Ligado** na unidade ativa |

> **Regra estrita de segurança e UX**: O Funcionário **NUNCA** vê a aba `⚙️ Ajustes` (`Configurações`), nem atalhos de `Caixa`, `Relatórios`, `Módulos` ou `Usuários`.

---

## 4. Tela Inicial (`Home` — `/`)

A Tela Inicial é o painel de trabalho rápido na oficina. Foi desenhada para cumprir a regra: **qualquer tarefa comum em no máximo 3 passos a partir daqui**.

### Prioridade de elementos na Tela Inicial (de cima para baixo):
1. **Cabeçalho da Unidade Ativa (`TopHeader`)**: mostra claramente se está na `Borracharia` ou na `Mecânica de Motos`.
2. **Bloco de Busca Rápida em Destaque (Placa ou Cliente)**:
   - Cartão branco com borda forte logo no topo da tela.
   - Campo grande (`56px`): `"Digite a placa ou nome do cliente"` + botão `"Buscar"`.
   - Permite achar qualquer veículo ou cliente em **1 passo** a partir da Home.
3. **Grade de Atalhos da Unidade (Cartões grandes em 2 colunas ou lista larga, altura mínima `84px` cada)**:
   - Mostra **somente** os atalhos do núcleo + os módulos que estão **LIGADOS** na unidade atual e **permitidos ao perfil**.
4. **Botão Principal de Rodapé**:
   - Quando `work_orders` estiver implementado e ligado (Fase 3+): **`[ + NOVA ORDEM DE SERVIÇO ]`**.
   - Na Fase 1 (ou quando `work_orders` estiver desligado): **`[ + CADASTRAR CLIENTE OU VEÍCULO ]`**.

### Esquema da Tela Inicial — Visão DONO (`360px`)
```text
+------------------------------------+
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] |
| Olá, Roberto (Dono)        [Sair]  |
+------------------------------------+
| BUSCA RÁPIDA (PLACA OU CLIENTE)    |
| +--------------------------------+ |
| | 🔍 Placa (ABC1D23) ou nome...  | | <-- 56px altura
| +--------------------------------+ |
|                                    |
| ATALHOS — BORRACHARIA              |
| +---------------+ +--------------+ |
| | 🚗            | | 👥           | |
| | Clientes e    | | Cadastrar    | |
| | Veículos      | | Novo Cliente | |
| +---------------+ +--------------+ |
| +---------------+ +--------------+ |
| | 📦            | | 🛠️           | | <-- Só aparecem se o
| | Estoque       | | Ordens de    | |     módulo estiver
| |               | | Serviço (OS) | |     LIGADO na unidade
| +---------------+ +--------------+ |
| +---------------+ +--------------+ |
| | 💵            | | 📒           | |
| | Caixa do Dia  | | Fiado /      | | <-- "Caixa" e "Relatórios"
| | (Só Dono)     | | Receber      | |     NUNCA aparecem p/
| +---------------+ +--------------+ |     Funcionário
| +---------------+ +--------------+ |
| | 📊            | | ⚙️           | |
| | Relatórios    | | Ligar/Desl.  | |
| | e Lucro       | | Módulos      | |
| +---------------+ +--------------+ |
|                                    |
| +--------------------------------+ |
| |  + CADASTRAR CLIENTE / VEÍCULO | | <-- Ação principal no corpo da tela (56px)
| +--------------------------------+ |
+------------------------------------+
|  🏠 Início | 🚗 Clientes | ⚙️ Ajustes| <-- Barra inferior exclusiva (BottomNav)
+------------------------------------+
```

### Esquema da Tela Inicial — Visão FUNCIONÁRIO (`360px`)
```text
+------------------------------------+
| 🛞 UNIDADE: BORRACHARIA    [Sair]  |
| Olá, Marcos (Funcionário)          |
+------------------------------------+
| BUSCA RÁPIDA (PLACA OU CLIENTE)    |
| +--------------------------------+ |
| | 🔍 Placa (ABC1D23) ou nome...  | |
| +--------------------------------+ |
|                                    |
| ATALHOS DO SEU TURNO               |
| +--------------------------------+ |
| | 🚗  Clientes e Veículos    [›] | | <-- 64px altura
| |     Buscar placa ou cadastrar  | |
| +--------------------------------+ |
| +--------------------------------+ |
| | 🛠️  Ordens de Serviço (OS) [›] | | <-- Só se work_orders ligado
| |     Abrir ou atualizar serviço | |
| +--------------------------------+ |
| +--------------------------------+ |
| | 📦  Consultar Estoque      [›] | | <-- Só se inventory ligado
| |     Ver peças, pneus e preços  | |     (Sem custo e sem margem)
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| |  + CADASTRAR CLIENTE / VEÍCULO | | <-- Ação principal no corpo da tela (56px)
| +--------------------------------+ |
+------------------------------------+
|     🏠 Início    |   🚗 Clientes   | <-- Barra inferior exclusiva (BottomNav)
+------------------------------------+
```

---

## 5. Adaptação Dinâmica por Módulo Ligado / Desligado

O frontend consulta `GET /api/v1/units/{unit_id}/modules` ao carregar a unidade e após qualquer alteração em `Configurações > Módulos`.

### Tabela de Módulos, Rótulos na Interface e Comportamento quando Desligado

| `module_code` | Rótulo na Tela (Linguagem da Oficina) | Ícone | Rota Principal | Quem vê quando Ligado | O que acontece quando **DESLIGADO** na unidade |
|---|---|---|---|---|---|
| *(Núcleo)* | **Clientes e Veículos** | `🚗` | `/clientes`, `/veiculos` | `OWNER` e `EMPLOYEE` | Nunca desliga (faz parte do núcleo compartilhado). |
| *(Núcleo)* | **Configurações (Módulos e Equipe)** | `⚙️` | `/configuracoes` | **Somente `OWNER`** | Nunca aparece para `EMPLOYEE`. |
| `inventory` | **Estoque** | `📦` | `/estoque` | `OWNER` (completo) e `EMPLOYEE` (sem custo/margem) | Some da `BottomNav` e da `Home`. Acesso à URL `/estoque` exibe tela amigável de módulo desligado (`403`). |
| `work_orders` | **Ordens de Serviço (OS)** | `🛠️` | `/ordens-servico` | `OWNER` e `EMPLOYEE` | Some dos atalhos da `Home` e oculta histórico/botão de criar OS na ficha do cliente. |
| `quotes` | **Orçamentos** | `📝` | `/orcamentos` | `OWNER` e `EMPLOYEE` | Some dos atalhos da `Home` e oculta opção de novo orçamento. |
| `whatsapp` | **Avisar no WhatsApp** | `💬` | *(Botões dentro de OS/Orçamento/Fiado)* + `/configuracoes/whatsapp` | `OWNER` e `EMPLOYEE` | Esconde todos os botões verdes `"Enviar no WhatsApp"` nas telas de OS, Orçamento e Fiado daquela unidade. |
| `cash_register`| **Caixa do Dia** | `💵` | `/caixa` (Sub-rotas: `/caixa/abrir`, `/caixa/movimentacoes/nova`, `/caixa/fechar`) | **Somente `OWNER`** | Some da `Home` do Dono naquela unidade. Acesso direto por funcionário ou com módulo desligado resulta em `ForbiddenScreen` (`403`). |
| `receivables` | **Fiado (A Receber)** | `📒` | `/fiado` (Sub-rota: `/fiado/:clientId`) | `OWNER` e `EMPLOYEE` (lançar/receber; alteração de limite exclusiva `OWNER`) | Some da `Home` e desabilita a opção de cobrar em Fiado nas OS daquela unidade. |
| `receipts` | **Recibos Térmicos / PDF** | `🧾` | `/recibos/os/:id`, `/recibos/pagamentos/:paymentId` | `OWNER` e `EMPLOYEE` | Esconde os botões de emissão/impressão de recibo nas OS e pagamentos daquela unidade. |
| `reports` | **Relatórios e DRE** | `📊` | `/relatorios` | **Somente `OWNER`** | Some da `Home` do Dono. Acesso direto por funcionário ou com módulo desligado resulta em `ForbiddenScreen` (`403`). |
| `scheduling` | **Agenda de Serviços** | `📅` | `/agendamentos` (Sub-rotas: `/agendamentos/novo`, `/agendamentos/:id`) | `OWNER` e `EMPLOYEE` | Some da `Home` e da navegação daquela unidade. Acesso direto com módulo desligado resulta em `ForbiddenScreen` (`403`). |
| `fiscal` | **Nota Fiscal** | `🏛️` | `/notas-fiscais` (e `/configuracoes/fiscal` exclusivo `OWNER`) + botão `"Emitir Nota"` na OS | `OWNER` e `EMPLOYEE` (configuração e troca p/ Produção só `OWNER`) | **Desligado por padrão nas duas unidades.** Enquanto desligado: some da `Home`, bloqueia `/notas-fiscais` com `ForbiddenScreen` (`403`), esconde botão `"Emitir Nota"` na OS e **esconde campos fiscais (`NCM`, `CFOP`, `CEST`, código de serviço)** de produtos e serviços. `/configuracoes/fiscal` continua acessível ao `OWNER` mesmo desligado para configurar antes de ligar. |

### 5.1 Tela de Bloqueio quando uma Rota Desligada ou Restrita é Acessada por URL Direta

Se um usuário abrir um link salvo no navegador para um módulo desligado naquela unidade (ou se um funcionário digitar `/configuracoes`), o sistema exibe um cartão claro com botão para voltar ao início:

```text
+------------------------------------+
| [!] Esta função não está ativa     |
|                                    |
| O módulo "Agenda" está desligado   |
| na unidade Borracharia no momento. |
|                                    |
| Seus dados estão guardados. O dono |
| pode ligar em Ajustes > Módulos.   |
|                                    |
| +--------------------------------+ |
| |      Voltar para o Início      | | <-- 56px
| +--------------------------------+ |
+------------------------------------+
```

---

## 6. Verificação da Regra dos "Máximo 3 Passos"

| Tarefa Comum | Passo 1 (a partir da Home) | Passo 2 | Passo 3 |
|---|---|---|---|
| **Buscar veículo por placa ou cliente por nome** | Digitar placa/nome na **Busca Rápida** da Home e tocar em `"Buscar"` | Tocar no cliente/veículo encontrado na lista | Ver ficha completa com veículos e ações |
| **Cadastrar novo cliente** | Tocar em `"+ Cadastrar Novo Cliente"` na Home | Preencher Nome e WhatsApp e tocar em `"Salvar cliente"` | Cliente salvo (já abre a ficha pronta para adicionar veículo) |
| **Trocar de unidade (Dono)** | Tocar em `[🏍️ MOTOS]` no topo da tela | *(Concluído em 1 passo)* | — |
| **Ligar/desligar um módulo (Dono)** | Tocar em `"⚙️ Ligar/Desl. Módulos"` na Home (ou aba `Ajustes`) | Tocar no botão `"Ligar"` / `"Desligar"` do módulo desejado | *(Concluído em 2 passos)* |
| **Abrir Nova OS (Fase 3)** | Tocar em `"+ Nova Ordem de Serviço"` na Home | Escolher veículo/cliente (por placa), checklist de combustível e relato | Tocar em `"Salvar e Abrir OS"` (concluído em 3 passos) |
| **Converter Orçamento em OS (Fase 3)** | Tocar em `"📋 Orçamentos"` na Home | Abrir o orçamento aprovado | Tocar em `"⚡ Converter em OS"` (concluído em 3 passos) |
| **Avisar cliente no WhatsApp (Fase 3)** | Tocar na OS concluída | Tocar em `"📲 Avisar no WhatsApp"` | WhatsApp abre com mensagem formatada pronta para envio (concluído em 2 passos) |
| **Receber pagamento de fiado (Fase 4)** | Tocar em `"📒 Fiado"` na Home | Tocar no cliente devedor na lista | Tocar em `"Confirmar Recebimento"` no modal (concluído em 3 passos) |
| **Lançar saída / despesa no caixa (Fase 4)** | Tocar em `"💵 Caixa"` na Home | Tocar em `"Lançar Saída"` | Preencher valor/motivo e tocar em `"Confirmar Saída"` (concluído em 3 passos) |
| **Conferir e fechar caixa diário (Fase 4)** | Tocar em `"💵 Caixa"` na Home | Tocar em `"Fechar Caixa"` | Digitar dinheiro contado (conferência cega) e confirmar (concluído em 3 passos) |
| **Emitir recibo térmico de OS (Fase 4)** | Tocar na OS finalizada | Tocar em `"🧾 Ver Recibo"` | Tocar em `"🖨️ Imprimir Recibo"` (concluído em 3 passos) |
| **Consultar estoque (Fase 2)** | Tocar em `"📦 Estoque"` na Home ou barra inferior | Digitar medida do pneu ou nome da peça | Ver quantidade e preço na lista |
| **Agendar e abrir OS em 1 toque (Fase 5)** | Tocar em `"📅 Agenda"` na Home | Escolher cliente/veículo e horário (`+ Agendar`) ou localizar card | Tocar em `"⚡ Abrir OS"` no card do cliente |
| **Emitir Nota Fiscal de uma OS (Fase 6)** | Abrir a OS e tocar em `"🏛️ Emitir Nota"` *(só com `fiscal` ligado)* | Conferir itens separados (Serviço/Produto) e escolher **NFS-e**, **NFC-e** ou **NF-e** | Tocar em `"Emitir Nota Agora"` *(concluído em 3 passos)* |
| **Baixar PDF ou XML de Nota (Fase 6)** | Tocar em `"🏛️ Nota Fiscal"` na Home (`/notas-fiscais`) | Tocar em `"📄 Baixar PDF"` ou `"📋 Baixar XML"` no cartão | *(Concluído em 2 passos)* |
| **Configurar Nota Fiscal da unidade (Fase 6 — Dono)** | Em `Ajustes > Nota Fiscal` (ou atalho de `Módulos`) | Preencher CNPJ, regime, séries, certificado A1 + senha e credenciais | Tocar em `"Salvar Configuração Fiscal"` *(concluído em 3 passos)* |

---

## 7. Instalação do Aplicativo (PWA no Android e iOS)

Para facilitar o uso de quem tem pouca familiaridade com celular, na tela inicial (quando o app ainda está rodando na aba comum do navegador e não instalado na tela cheia) aparece um cartão discreto no final da página com botão `"📲 Instalar aplicativo no celular"`:

- **No Android (Chrome)**: ao tocar no botão, dispara o prompt nativo `beforeinstallprompt` do navegador. Se já instalado, o cartão desaparece automaticamente (`display-mode: standalone`).
- **No iPhone (Safari iOS)**: ao tocar no botão, abre um modal simples em 2 passos com ícones grandes:
  1. `"1. Toque no botão Compartilhar [⬆️] na barra do Safari lá embaixo."`
  2. `"2. Role para baixo e toque em 'Adicionar à Tela de Início' [➕]."`
