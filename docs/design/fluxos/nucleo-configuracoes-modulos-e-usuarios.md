# Fluxo: Configurações de Módulos por Unidade e Gestão de Usuários (`nucleo-configuracoes-modulos-e-usuarios.md`)

Este documento especifica as telas administrativas do Núcleo (**exclusivas para o perfil `OWNER` / Dono**):
1. **Menu de Ajustes (`/configuracoes`)**
2. **Módulos da Unidade (`/configuracoes/modulos`)** — ligar e desligar cada módulo separadamente para a **Borracharia** e para a **Mecânica de Motos**.
3. **Equipe e Acessos (`/configuracoes/usuarios`)** — cadastrar funcionários e donos, trocar senha e ativar/desativar acesso.
4. **Tabela Consolidada de `data-testid` da Fase 1** (padrão oficial entre UX, Frontend e Testes E2E).

---

## 1. Regra de Acesso por Perfil (`OWNER` vs `EMPLOYEE`)

- **Dono (`OWNER`)**: vê a aba `⚙️ Ajustes` na barra inferior (`BottomNav`) e o atalho na Tela Inicial. Pode configurar módulos de qualquer uma das duas unidades e gerenciar todos os usuários.
- **Funcionário (`EMPLOYEE`)**:
  - **Não vê** a aba `⚙️ Ajustes` nem qualquer botão para Módulos ou Usuários.
  - Se digitar manualmente `/configuracoes`, `/configuracoes/modulos` ou `/configuracoes/usuarios` no navegador, exibe a **Tela de Acesso Restrito (`403`)**:

```text
+------------------------------------+
| [🔒] Área exclusiva dos donos      |
|                                    |
| Apenas os donos da oficina podem   |
| alterar módulos e funcionários.    |
|                                    |
| +--------------------------------+ |
| |      Voltar para o Início      | | <-- 56px (data-testid="forbidden-back-home")
| +--------------------------------+ |
+------------------------------------+
```

---

## 2. Tela 1 — Menu Principal de Ajustes (`/configuracoes`)

Ponto de entrada simples com cartões grandes (`72px` de altura) para o dono escolher o que deseja configurar:

```text
+------------------------------------+
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] |
| Ajustes do Sistema                 |
+------------------------------------+
| O que você quer configurar?        |
|                                    |
| +--------------------------------+ |
| | 🧩  Módulos da Unidade     [›] | | <-- data-testid="settings-link-modules"
| |     Ligar ou desligar funções  | |
| |     na Borracharia ou Motos    | |
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | 👥  Funcionários e Donos   [›] | | <-- data-testid="settings-link-users"
| |     Criar login, trocar senha  | |
| |     ou desativar acesso        | |
| +--------------------------------+ |
+------------------------------------+
|  🏠 Início | 🚗 Clientes | ⚙️ Ajustes|
+------------------------------------+
```

---

## 3. Tela 2 — Ligar e Desligar Módulos por Unidade (`/configuracoes/modulos`)

Consome `GET /api/v1/units/{unit_id}/modules` e atualiza via `PATCH /api/v1/units/{unit_id}/modules/{module_code}`.

### Ordem de Prioridade dos Elementos
1. **Seletor da Unidade em Destaque no Topo**:
   - Mostra claramente **qual unidade está sendo alterada agora**: `[ 🛞 BORRACHARIA ✓ ]` ou `[ 🏍️ MECÂNICA DE MOTOS ]`.
   - Faixa informativa logo abaixo:
     > `"ℹ️ Você está ligando/desligando funções apenas para: BORRACHARIA. Desligar um módulo esconde ele do menu, mas não apaga nenhum dado salvo."`
2. **Banner de Erro de Dependência (`AlertBanner` — quando houver `409 Conflict`)**:
   - Aparece em destaque se o dono tentar desligar um módulo do qual outro módulo ativo dependa, ou ligar um módulo cuja dependência esteja desligada.
3. **Lista dos 10 Módulos em Cartões Grandes (`ModuleSwitchCard`)**:
   - Cada cartão mostra:
     - **Ícone + Nome amigável do módulo** (`20px Bold`).
     - **Selo de Status**: `[● LIGADO]` (verde `#DCFCE7` / `#14532D`) ou `[○ DESLIGADO]` (cinza `#E2E8F0` / `#334155`).
     - **Descrição curta do dia a dia** (`18px`).
     - **Informação de dependência / visibilidade**:
       - Se `owner_only === true` (`cash_register`, `reports`): selo `"🔒 Visível só para Donos"`.
       - Se `depends_on` não vazio: texto `"Precisa de: Estoque, Ordens de Serviço"`.
       - Se `active_dependents` não vazio: aviso preventivo `"Usado por: Ordens de Serviço, Orçamentos"`.
     - **Botão de Ação Largo (`48px` de altura)**:
       - Quando `is_enabled === true`: botão secundário `"Desligar módulo"`.
       - Quando `is_enabled === false`: botão primário `"Ligar módulo"`.

### Esquema de Layout — Configurações > Módulos (`360px`)
```text
+------------------------------------+
| [← Voltar]   Módulos da Unidade    |
+------------------------------------+
| Configurar módulos de qual unidade?|
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] | <-- 48px altura
|                                    |
| ℹ️ Desligar esconde do menu desta   |
| unidade, mas guarda todos os dados.|
|                                    |
| [!] Não é possível desligar        | <-- Banner de erro 409
|     Estoque porque Ordens de       |     (quando ocorre conflito)
|     Serviço e Orçamentos dependem  |
|     dele e estão ativos aqui.      |
|                                    |
| +--------------------------------+ |
| | 📦 Estoque        [● LIGADO]   | |
| | Controle de peças, pneus e     | |
| | alertas de estoque baixo.      | |
| | Usado por: OS, Orçamentos      | |
| | +----------------------------+ | |
| | |      Desligar módulo       | | | <-- 48px altura
| | +----------------------------+ | |
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | 🛠️ Ordens de Serviço [● LIGADO]| |
| | Abertura e acompanhamento de   | |
| | serviços até a entrega.        | |
| | Precisa de: Estoque            | |
| | +----------------------------+ | |
| | |      Desligar módulo       | | |
| | +----------------------------+ | |
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | 🏛️ Nota Fiscal   [○ DESLIGADO] | | <-- Sempre DESLIGADO por padrão
| | Emissão manual de NFS-e,       | |     nas duas unidades
| | NFC-e e NF-e na OS.            | |
| | [🔒 Exige configuração fiscal] | |
| | +----------------------------+ | |
| | |        Ligar módulo        | | |
| | +----------------------------+ | |
| +--------------------------------+ |
+------------------------------------+
```

### Textos e Regras dos 10 Módulos na Tela
| `module_code` | Nome na Tela | Descrição Curta na Tela | Estado Inicial Padrão |
|---|---|---|---|
| `inventory` | `Estoque` | `Controle de peças, pneus, preços e alertas de estoque mínimo.` | Ligado |
| `work_orders` | `Ordens de Serviço` | `Abertura, andamento e conclusão de serviços por placa e cliente.` | Ligado |
| `quotes` | `Orçamentos` | `Orçamentos rápidos que viram ordem de serviço com 1 toque.` | Ligado |
| `whatsapp` | `Avisar no WhatsApp` | `Botão para mandar orçamento, aviso de pronto e cobrança no WhatsApp.` | Ligado |
| `cash_register` | `Caixa Diário` | `Entradas, saídas, despesas e fechamento do dia. (Só Donos)` | Ligado |
| `receivables` | `Fiado (A Receber)` | `Controle de clientes devendo, vencimentos e pagamentos parciais.` | Ligado |
| `receipts` | `Recibos em PDF` | `Geração de comprovante em PDF para ordens de serviço e pagamentos.` | Ligado |
| `reports` | `Relatórios e Lucro` | `Faturamento, custos, lucro e itens mais vendidos. (Só Donos)` | Ligado |
| `scheduling` | `Agenda` | `Marcação de horários de atendimento por cliente e veículo.` | Ligado |
| `fiscal` | `Nota Fiscal` | `Emissão manual de nota fiscal (NFS-e, NFC-e, NF-e). Requer certificado e dados fiscais.` | **Desligado** |

### Mensagens Exatas de Erro e Sucesso em Módulos
| Situação | Mensagem Exata Exibida (`Toast` ou `AlertBanner`) |
|---|---|
| Sucesso ao ligar módulo | `✓ Módulo "<Nome>" ligado na unidade <Nome da Unidade>.` |
| Sucesso ao desligar módulo | `✓ Módulo "<Nome>" desligado na unidade <Nome da Unidade>. Seus dados continuam salvos.` |
| Erro `409` ao desligar módulo com dependentes ativos (`MODULE_HAS_ACTIVE_DEPENDENTS`) | Exibe a mensagem retornada pela API no `module-conflict-banner`, ex.: `Não é possível desligar Estoque porque Ordens de Serviço, Orçamentos e Relatórios dependem dele e estão ativos nesta unidade. Desligue esses módulos primeiro.` |
| Erro `409` ao ligar módulo com dependência desligada (`MODULE_DEPENDENCY_DISABLED`) | `Para ligar <Nome>, ligue primeiro: <Lista de dependências>.` |
| Erro `409` ao tentar ligar `fiscal` sem configuração fiscal completa | `Não é possível ligar Nota Fiscal ainda. Preencha primeiro os dados fiscais e o certificado da unidade.` |

---

## 4. Tela 3 — Gestão de Funcionários e Donos (`/configuracoes/usuarios`)

Consome `GET /api/v1/users`, `POST /api/v1/users` e `PATCH /api/v1/users/{user_id}`.

### 4.1 Lista de Usuários (`/configuracoes/usuarios`)
- Mostra todos os usuários cadastrados (donos e funcionários).
- Cada cartão mostra:
  - **Nome completo** (`full_name`) + **Login** (`@username`).
  - **Selo de Perfil**: `[👑 Dono — Acesso Total]` ou `[🔧 Funcionário — Borracharia]` / `[🔧 Funcionário — Mecânica de Motos]`.
  - **Selo de Status**: `[● Ativo]` (verde) ou `[○ Desativado]` (cinza/vermelho).
  - Botões no cartão (`48px`): **`[ ✏️ Editar / Senha ]`** e, se estiver ativo, **`[ 🚫 Desativar ]`** (ou **`[ ✓ Reativar ]`** se estiver inativo).
- Rodapé fixo (`56px`): botão **`"+ Cadastrar funcionário ou dono"`**.

```text
+------------------------------------+
| [← Voltar]   Equipe e Acessos      |
+------------------------------------+
| Gerencie quem pode entrar no       |
| sistema em cada unidade.           |
|                                    |
| +--------------------------------+ |
| | Roberto Silva      [● Ativo]   | |
| | Login: roberto                 | |
| | [👑 Dono — Acesso às 2 unid.]  | |
| | [ ✏️ Editar / Trocar senha ]   | |
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | Marcos Oliveira    [● Ativo]   | |
| | Login: marcos                  | |
| | [🔧 Funcionário — Borracharia] | |
| | +-------------+ +------------+ | |
| | | ✏️ Editar   | | 🚫 Desativ.| | | <-- Botões 48px
| | +-------------+ +------------+ | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| | + Cadastrar funcionário / dono | | <-- 56px
| +--------------------------------+ |
+------------------------------------+
```

### 4.2 Formulário de Novo / Editar Usuário (`/configuracoes/usuarios/novo` e `/configuracoes/usuarios/:id/editar`)

#### Ordem de Prioridade dos Campos
1. **Nome completo**:
   - Rótulo: `"Nome completo"` | Placeholder: `"Ex.: Marcos Oliveira"`
2. **Usuário para login** *(somente na criação; na edição fica somente leitura)*:
   - Rótulo: `"Usuário para entrar no sistema (sem espaços)"` | Placeholder: `"Ex.: marcos"`
   - Converte automaticamente para letras minúsculas sem espaços.
3. **Tipo de Acesso (Perfil — 2 botões grandes de `64px`)**:
   - **`[ 🔧 Funcionário ]`** (`EMPLOYEE` — selecionado por padrão ao criar novo usuário por segurança!)
     - Subtítulo dentro do botão: `"Abre OS e consulta estoque. Não vê lucro, custos nem caixa."`
   - **`[ 👑 Dono ]`** (`OWNER`)
     - Subtítulo dentro do botão: `"Acesso total às duas unidades, caixa, lucro e ajustes."`
4. **Qual unidade ele trabalha?** *(obrigatório e visível quando Perfil = `Funcionário`)*:
   - 2 botões grandes (`56px`):
     - **`[ 🛞 Borracharia ]`**
     - **`[ 🏍️ Mecânica de Motos ]`**
   - *(Quando Perfil = `Dono`, exibe aviso: `"Donos têm acesso automático às duas unidades."`)*
5. **Senha de acesso** *(obrigatória na criação, mín. 6 caracteres; opcional na edição: `"Nova senha (deixe em branco para não mudar)"`)*:
   - Campo com botão `"Mostrar"` / `"Ocultar"` (`48px`).
6. **Botão Principal no Rodapé (`56px`)**:
   - **`"Salvar usuário"`** (Carregando: `"Salvando usuário..."`).

### 4.3 Confirmação Obrigatória para Desativar Usuário (`ConfirmModal`)
Ao tocar em **`[ 🚫 Desativar ]`** em um funcionário/usuário ativo, abre o modal de confirmação antes de enviar `PATCH /api/v1/users/{id}` com `{ "is_active": false }`:
- Título: `"Desativar o acesso de <Nome>?"`
- Texto: `"Ele será desconectado imediatamente e não poderá mais entrar no sistema até ser reativado."`
- Botão confirmar (`danger`, `56px`): `"Sim, desativar acesso"` (`user-deactivate-confirm-button`)
- Botão cancelar (`secondary`, `56px`): `"Voltar sem alterar"` (`user-deactivate-cancel-button`)

### Mensagens de Erro e Sucesso em Usuários
| Situação | Mensagem Exata |
|---|---|
| Usuário criado (`201`) | `✓ Acesso criado para <Nome>!` |
| Usuário atualizado (`200`) | `✓ Dados de <Nome> atualizados!` |
| Usuário desativado (`200`) | `✓ O acesso de <Nome> foi desativado.` |
| Login já existe (`409`) | `Este nome de usuário já está em uso. Escolha outro (ex.: marcos2).` |
| Funcionário sem unidade selecionada (`400`) | `Escolha em qual unidade este funcionário trabalha (Borracharia ou Mecânica de Motos).` |
| Senha curta (`< 6` caracteres) | `A senha precisa ter pelo menos 6 letras ou números.` |

---

## 5. Tabela Consolidada Oficial de `data-testid` — Fase 1 Completa

Esta tabela consolida **todos os `data-testid` obrigatórios da Fase 1** para sincronização exata entre o Frontend (`T-005`, `T-006`) e a suíte Playwright do Gerente de Testes (`T-007`).

### 5.1 Autenticação e Sessão (`/login` e Cabeçalho)
| `data-testid` | Elemento |
|---|---|
| `login-title` | Título principal da tela de login |
| `login-username-input` | Input de nome de usuário |
| `login-password-input` | Input de senha |
| `login-password-toggle` | Botão Mostrar/Ocultar senha |
| `login-submit-button` | Botão principal "Entrar no sistema" |
| `login-error-banner` | Banner de erro da API (`401`, `429`, falha de conexão) |
| `login-username-error` | Mensagem de validação do campo usuário |
| `login-password-error` | Mensagem de validação do campo senha |
| `app-header` | Cabeçalho superior autenticado |
| `header-user-greeting` | Saudação com nome e perfil do usuário |
| `header-logout-button` | Botão "Sair" no cabeçalho |
| `logout-confirm-button` | Botão "Sim, sair do sistema" no modal de confirmação |
| `logout-cancel-button` | Botão "Continuar conectado" no modal |

### 5.2 Unidades, Navegação, Banners Globais e Home (`/`)
| `data-testid` | Elemento |
|---|---|
| `unit-active-badge` | Indicador textual da unidade ativa (para `OWNER` e `EMPLOYEE`) |
| `unit-switch-borracharia` | Botão de alternar para unidade `borracharia` (só `OWNER`) |
| `unit-switch-mecanica_motos` | Botão de alternar para unidade `mecanica_motos` (só `OWNER`) |
| `offline-banner` | Banner global de aviso quando sem conexão |
| `toast-notification` | Notificação flutuante de sucesso/aviso |
| `forbidden-screen` | Container da tela de acesso negado / módulo desligado (`403`) |
| `forbidden-back-home` | Botão "Voltar para o Início" na tela de bloqueio |
| `home-quick-search-input` | Campo de busca rápida por placa ou nome na Home |
| `home-quick-search-submit` | Botão de acionar a busca rápida na Home |
| `home-shortcuts-grid` | Container dos cartões de atalho na Home |
| `home-shortcut-clients` | Atalho para Clientes e Veículos na Home |
| `home-shortcut-settings` | Atalho para Ajustes/Módulos na Home (só `OWNER`) |
| `home-shortcut-<module_code>` | Atalho dinâmico de cada módulo ligado (ex.: `home-shortcut-inventory`, `home-shortcut-work_orders`, `home-shortcut-quotes`, `home-shortcut-whatsapp`, `home-shortcut-cash_register`, `home-shortcut-receivables`, `home-shortcut-receipts`, `home-shortcut-reports`, `home-shortcut-scheduling`, `home-shortcut-fiscal`) |
| `home-primary-action-button` | Botão principal fixo no rodapé da Home |
| `bottom-nav` | Barra de navegação inferior |
| `nav-tab-home` | Aba Início |
| `nav-tab-clients` | Aba Clientes |
| `nav-tab-inventory` | Aba Estoque (quando `inventory` está ligado) |
| `nav-tab-settings` | Aba Ajustes (só `OWNER`) |
| `pwa-install-banner` | Cartão/botão de instruções para instalar o PWA |

### 5.3 Clientes e Veículos Compartilhados (`/clientes` e `/veiculos`)
| `data-testid` | Elemento |
|---|---|
| `clients-search-input` | Campo de busca por placa, nome, apelido, telefone ou CPF/CNPJ |
| `clients-search-clear` | Botão de limpar o texto da busca |
| `tab-view-clients` | Aba para ver lista de Clientes |
| `tab-view-vehicles` | Aba para ver lista de Veículos |
| `clients-list` | Container da lista de clientes |
| `client-card` | Cartão de cliente na lista (adicionar também `data-client-id="<uuid>"`) |
| `clients-empty-state` | Estado vazio quando não há clientes ou resultados |
| `client-new-button` | Botão "+ Cadastrar novo cliente" |
| `client-detail-name` | Nome do cliente na ficha de detalhes |
| `client-detail-credit-limit` | Valor do limite de fiado na ficha (visível apenas para `OWNER`) |
| `client-edit-button` | Botão "Editar dados do cliente" |
| `client-add-vehicle-button` | Botão "+ Adicionar veículo ao cliente" |
| `client-form-fullname-input` | Input Nome do cliente |
| `client-form-phone-input` | Input Telefone / WhatsApp |
| `client-form-nickname-input` | Input Apelido |
| `client-form-credit-limit-input` | Input Limite de fiado em `R$` (apenas `OWNER`) |
| `client-form-cpfcnpj-input` | Input CPF ou CNPJ |
| `client-form-notes-input` | Input Observações do cliente |
| `client-form-submit-button` | Botão "Salvar cliente" / "Salvar alterações" |
| `client-form-error-banner` | Banner de erro de validação/API no formulário de cliente |
| `vehicles-list` | Container da lista de veículos |
| `vehicle-card` | Cartão de veículo na lista (adicionar também `data-plate="<PLACA>"`) |
| `vehicle-filter-type-<TYPE>` | Chip de filtro por tipo (`ALL`, `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`) |
| `vehicle-new-button` | Botão "+ Cadastrar novo veículo" |
| `vehicle-form-client-select` | Seletor de cliente vinculado no formulário de veículo |
| `vehicle-type-option-CAR` | Botão de seleção do tipo Carro |
| `vehicle-type-option-MOTORCYCLE` | Botão de seleção do tipo Moto |
| `vehicle-type-option-TRUCK_BUS` | Botão de seleção do tipo Caminhão / Ônibus |
| `vehicle-type-option-TRACTOR_AGRI` | Botão de seleção do tipo Trator / Agrícola |
| `vehicle-form-plate-input` | Input Placa do veículo |
| `vehicle-form-brand-input` | Input Marca do veículo |
| `vehicle-form-model-input` | Input Modelo do veículo |
| `vehicle-form-year-input` | Input Ano do veículo |
| `vehicle-form-color-input` | Input Cor do veículo |
| `vehicle-form-notes-input` | Input Observações do veículo |
| `vehicle-form-submit-button` | Botão "Salvar veículo" |
| `vehicle-form-error-banner` | Banner de erro de validação/API no formulário de veículo |

### 5.4 Configurações: Módulos e Usuários (`/configuracoes/*` — Somente `OWNER`)
| `data-testid` | Elemento |
|---|---|
| `settings-link-modules` | Cartão de acesso para "Módulos da Unidade" |
| `settings-link-users` | Cartão de acesso para "Funcionários e Donos" |
| `modules-unit-switch-borracharia` | Aba/botão para configurar módulos da Borracharia |
| `modules-unit-switch-mecanica_motos` | Aba/botão para configurar módulos da Mecânica de Motos |
| `module-conflict-banner` | Banner de erro quando há conflito de dependência (`409`) |
| `module-card-<module_code>` | Cartão do módulo na lista (ex.: `module-card-inventory`, `module-card-fiscal`) |
| `module-status-<module_code>` | Selo de estado (`Ligado` / `Desligado`) do módulo |
| `module-toggle-<module_code>` | Botão/interruptor para ligar ou desligar o módulo (ex.: `module-toggle-inventory`, `module-toggle-work_orders`, `module-toggle-fiscal`) |
| `users-list` | Container da lista de usuários |
| `user-card-<username>` | Cartão de usuário na lista (e atributo genérico `data-testid="user-card"`) |
| `user-new-button` | Botão "+ Cadastrar funcionário ou dono" |
| `user-edit-button-<username>` | Botão editar usuário |
| `user-deactivate-button-<username>` | Botão desativar/reativar usuário |
| `user-deactivate-confirm-button` | Botão confirmar desativação no modal |
| `user-deactivate-cancel-button` | Botão cancelar desativação no modal |
| `user-form-fullname-input` | Input Nome completo do usuário |
| `user-form-username-input` | Input Login (`username`) |
| `user-form-password-input` | Input Senha |
| `user-form-role-EMPLOYEE` | Botão escolher perfil Funcionário |
| `user-form-role-OWNER` | Botão escolher perfil Dono |
| `user-form-unit-borracharia` | Botão vincular funcionário à Borracharia |
| `user-form-unit-mecanica_motos` | Botão vincular funcionário à Mecânica de Motos |
| `user-form-submit-button` | Botão "Salvar usuário" |
| `user-form-error-banner` | Banner de erro no formulário de usuário |
