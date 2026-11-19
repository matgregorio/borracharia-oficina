# Fluxo: Login, Sessão Longa, Troca de Unidade e Tela Inicial (`nucleo-login-e-unidades.md`)

Este documento especifica o fluxo completo de entrada no sistema, manutenção da sessão longa no celular (`refresh_token`), seleção/alternância entre as unidades (**Borracharia** e **Mecânica de Motos**), tela inicial e saída segura (`logout`).

---

## 1. Visão Geral do Fluxo

1. **Usuário abre o app (`/`)**:
   - Se já possui sessão ativa válida (ou renovável via `POST /api/v1/auth/refresh`): entra direto na **Tela Inicial (`/`)** da sua unidade, **sem pedir senha novamente**.
   - Se não está logado ou o `refresh_token` expirou/foi revogado: redireciona para **`/login`**.
2. **Na tela de Login (`/login`)**:
   - Informa `Usuário` e `Senha` e toca em **`Entrar no sistema`**.
3. **Pós-login imediato**:
   - **Se for `EMPLOYEE` (Funcionário)**: entra direto na unidade vinculada a ele (`user.unit_id`).
   - **Se for `OWNER` (Dono)**: entra na última unidade selecionada no aparelho (ou **Borracharia** no primeiro acesso), com os botões de troca rápida (`[🛞 BORRACHARIA]` / `[🏍️ MOTOS]`) sempre visíveis no topo.

---

## 2. Passo a Passo de Telas e Layouts (`360px`)

### Tela 1 — Login (`/login`)

#### Ordem de Prioridade dos Elementos
1. **Identificação do Sistema**: ícone grande da oficina + título `"Oficina — Borracharia e Motos"` + subtítulo `"Digite seu usuário e senha para entrar"`.
2. **Banner de Alerta/Erro (`AlertBanner`)**: visível apenas quando houver erro de login, bloqueio temporário, falta de internet ou sessão encerrada.
3. **Campo `Usuário`**:
   - Rótulo: `"Seu usuário"`
   - Placeholder: `"Ex.: roberto ou marcos"`
   - Comportamento: converte automaticamente para minúsculas e remove espaços nas pontas (`trim().toLowerCase()`), teclado sem corretor automático (`autoCapitalize="none" autoCorrect="off"`).
4. **Campo `Senha`**:
   - Rótulo: `"Sua senha"`
   - Placeholder: `"Digite sua senha"`
   - Botão à direita dentro do campo (`48px × 48px`): `"Mostrar"` (alterna para `"Ocultar"`), essencial para o dono conferir o que digitou com as mãos grossas/sujas.
5. **Aviso de Sessão Longa**: texto tranquilo abaixo da senha: `"🔒 Seu acesso continua conectado neste celular por 30 dias."`
6. **Ação Principal (parte inferior)**: botão grande (`56px` de altura, largura total) **`"Entrar no sistema"`**.

#### Esquema de Layout — Tela de Login (`360px`)
```text
+------------------------------------+
|                                    |
|           🛞  🛠️  🏍️               |
|    Borracharia e Mecânica Motos    |
|   Digite seu usuário e sua senha   |
|                                    |
| [!] Usuário ou senha incorretos.   | <-- Só aparece se der erro
|     Confira os dados e tente       |
|     de novo.                       |
|                                    |
| Seu usuário                        |
| +--------------------------------+ |
| | roberto                        | | <-- 56px, letra 20px
| +--------------------------------+ |
|                                    |
| Sua senha                          |
| +--------------------------------+ |
| | ••••••••             [Mostrar] | | <-- Botão Mostrar >= 48px
| +--------------------------------+ |
|                                    |
| 🔒 Seu acesso fica salvo neste     |
|    celular por 30 dias.            |
|                                    |
| +--------------------------------+ |
| |       Entrar no sistema        | | <-- 56px, Azul (#1E40AF)
| +--------------------------------+ |
+------------------------------------+
```

#### Textos Exatos da Tela de Login
| Elemento | Texto Exato (`pt-BR`) | `data-testid` |
|---|---|---|
| Título da tela | `Borracharia e Mecânica Motos` | `login-title` |
| Rótulo Usuário | `Seu usuário` | — |
| Input Usuário | *(valor digitado)* | `login-username-input` |
| Rótulo Senha | `Sua senha` | — |
| Input Senha | *(valor digitado)* | `login-password-input` |
| Botão Mostrar/Ocultar senha | `Mostrar` / `Ocultar` | `login-password-toggle` |
| Botão Principal (Normal) | `Entrar no sistema` | `login-submit-button` |
| Botão Principal (Carregando) | `Entrando...` *(desabilitado)* | `login-submit-button` |
| Banner de Erro Geral | *(ver tabela de erros abaixo)* | `login-error-banner` |

#### Mensagens de Erro na Tela de Login (1 frase: o que houve + o que fazer)
| Situação / Código da API | Mensagem Exata Exibida no `login-error-banner` ou Campo |
|---|---|
| Campo usuário vazio (validação local) | `Digite seu nome de usuário para entrar.` (`data-testid="login-username-error"`) |
| Campo senha vazio (validação local) | `Digite sua senha para entrar.` (`data-testid="login-password-error"`) |
| Credenciais inválidas ou usuário inativo (`401`) | `Usuário ou senha incorretos. Confira o que digitou ou fale com o dono.` |
| Conta bloqueada por excesso de tentativas (`429`) | `Muitas tentativas seguidas. Aguarde 15 minutos antes de tentar entrar de novo.` |
| Sem conexão com a internet (`Offline`) | `Sem internet no celular. Conecte no Wi-Fi ou ligue os dados móveis para entrar.` |
| Servidor indisponível (`500` / `503`) | `O sistema está indisponível agora. Aguarde alguns segundos e tente de novo.` |
| Sessão expirada após 30 dias ou revogada | `Seu tempo de acesso terminou. Digite sua senha para entrar de novo.` |

---

### Tela 2 — Tela Inicial e Troca de Unidade (`/`)

Logo após o login, o sistema carrega `GET /api/v1/units` e `GET /api/v1/units/{unit_id}/modules`.

#### Diferenças por Perfil: DONO (`OWNER`) vs FUNCIONÁRIO (`EMPLOYEE`)

| Recurso na Tela Inicial | Visão do DONO (`OWNER`) | Visão do FUNCIONÁRIO (`EMPLOYEE`) |
|---|---|---|
| **Seletor de Unidade no Topo** | Vê os dois botões grandes: **`Borracharia`** (`unit-switch-borracharia`) e **`Mecânica de Motos`** (`unit-switch-mecanica_motos`). Troca em 1 toque. | **Não vê seletor de troca.** Vê apenas o crachá fixo da unidade dele (`unit-active-badge`), ex.: `UNIDADE: BORRACHARIA`. |
| **Atalho `Caixa do Dia` (`cash_register`)** | Visível se o módulo estiver ligado na unidade. | **Nunca vê** (mesmo que o módulo esteja ligado). |
| **Atalho `Relatórios e Lucro` (`reports`)** | Visível se o módulo estiver ligado na unidade. | **Nunca vê** (mesmo que o módulo esteja ligado). |
| **Atalho e Aba `Ajustes` (`Configurações`)** | Visível sempre (`Módulos` e `Funcionários`). | **Nunca vê**. |
| **Atalhos Operacionais (`Estoque`, `OS`, `Orçamentos`, `Fiado`, `Agenda`)** | Visíveis se ligados na unidade ativa. | Visíveis se ligados na unidade dele. |

#### Esquema de Layout — Troca de Unidade pelo Dono (`360px`)
```text
Estado A: Dono operando na BORRACHARIA (Topo Azul #1D4ED8)
+------------------------------------+
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] | <-- Toque em [🏍️ MOTOS]
| Olá, Roberto (Dono)        [Sair]  |
+------------------------------------+
                 │
                 ▼ (1 toque — sem recarregar a página inteira)
Estado B: Dono operando na MECÂNICA DE MOTOS (Topo Laranja #C2410C)
+------------------------------------+
| [🛞 BORRACHARIA  ] [🏍️ MOTOS   ✓] |
| Olá, Roberto (Dono)        [Sair]  |
+------------------------------------+
| [✓] Você agora está na unidade:    | <-- Toast de 3 segundos
|     Mecânica de Motos              |
+------------------------------------+
```

#### Estado Vazio dos Módulos na Tela Inicial
Se o Dono desligar todos os módulos opcionais de uma unidade (restam sempre os cadastros do núcleo: **Clientes e Veículos** e **Ajustes**):
- Os cartões de **Busca Rápida**, **Clientes e Veículos** e **Cadastrar Novo Cliente** continuam funcionando normalmente.
- Abaixo deles, aparece um aviso tranquilo (`data-testid="home-no-modules-banner"`):
  - **Para o Dono**: `"Os módulos extras (Estoque, OS, Caixa) estão desligados nesta unidade. Toque em 'Ajustes > Módulos' se quiser ligá-los."`
  - **Para o Funcionário**: `"Apenas a consulta de Clientes e Veículos está ativa nesta unidade no momento."`

---

### Tela 3 — Confirmação de Saída (`Logout`)

Para evitar que o dono da borracharia toque em `"Sair"` por esbarrão com a mão suja e depois não lembre a senha na correria:
- Ao tocar no botão **`[Sair]`** (`header-logout-button`) no cabeçalho, abre o **Modal de Confirmação (`ConfirmModal`)**:

```text
+------------------------------------+
| [?] Quer mesmo sair do sistema?    |
|                                    |
| Para entrar de novo, você vai      |
| precisar digitar seu usuário       |
| e sua senha.                       |
|                                    |
| +--------------------------------+ |
| |      Sim, sair do sistema      | | <-- 56px, Vermelho (#B91C1C)
| +--------------------------------+ |
| +--------------------------------+ |
| |     Continuar conectado        | | <-- 56px, Branco c/ borda
| +--------------------------------+ |
+------------------------------------+
```

- Ao confirmar em **`"Sim, sair do sistema"`** (`logout-confirm-button`):
  1. Chama `POST /api/v1/auth/logout` enviando o `refresh_token`.
  2. Limpa os tokens locais do navegador.
  3. Redireciona para `/login` exibindo o aviso: `"✓ Você saiu do sistema com segurança."`

---

## 3. Tabela de `data-testid` deste Fluxo

| Componente / Elemento | `data-testid` |
|---|---|
| Campo de usuário no login | `login-username-input` |
| Campo de senha no login | `login-password-input` |
| Botão Mostrar/Ocultar senha | `login-password-toggle` |
| Botão Entrar no sistema | `login-submit-button` |
| Banner de erro de login (`401`, `429`, rede) | `login-error-banner` |
| Erro de campo usuário vazio | `login-username-error` |
| Erro de campo senha vazio | `login-password-error` |
| Cabeçalho principal do app | `app-header` |
| Crachá/indicador do nome da unidade ativa | `unit-active-badge` |
| Botão seletor da unidade Borracharia (`OWNER`) | `unit-switch-borracharia` |
| Botão seletor da unidade Mecânica de Motos (`OWNER`) | `unit-switch-mecanica_motos` |
| Saudação com nome e perfil do usuário logado | `header-user-greeting` |
| Botão Sair no cabeçalho | `header-logout-button` |
| Botão confirmar saída no modal | `logout-confirm-button` |
| Botão cancelar saída no modal | `logout-cancel-button` |
| Campo de busca rápida na Home | `home-quick-search-input` |
| Botão de buscar na Home | `home-quick-search-submit` |
| Grade de atalhos da Home | `home-shortcuts-grid` |
| Cartão de atalho de cada módulo na Home | `home-shortcut-<module_code>` *(ex.: `home-shortcut-inventory`, `home-shortcut-work_orders`, `home-shortcut-cash_register`, `home-shortcut-reports`)* |
| Cartão de atalho de Clientes e Veículos na Home | `home-shortcut-clients` |
| Cartão de atalho de Configurações na Home (`OWNER`) | `home-shortcut-settings` |
| Botão principal fixo no rodapé da Home | `home-primary-action-button` |
| Barra de navegação inferior (`BottomNav`) | `bottom-nav` |
| Aba Início na barra inferior | `nav-tab-home` |
| Aba Clientes na barra inferior | `nav-tab-clients` |
| Aba Estoque na barra inferior | `nav-tab-inventory` |
| Aba Ajustes/Configurações na barra inferior (`OWNER`) | `nav-tab-settings` |
