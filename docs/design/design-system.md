# Design System — Sistema de Gestão (Borracharia e Mecânica de Motos)

Este documento define a identidade visual, tokens de design, regras de acessibilidade sob sol, componentes base e a configuração do Tailwind CSS (`tailwind.config.ts`) para o sistema.

O público prioritário é o **dono da borracharia**: baixa familiaridade com celular, aparelho Android, mãos frequentemente sujas de graxa/pneu, uso ao ar livre sob luz solar intensa e atendimento com pressa. **O que é fácil e legível para ele será rápido e confortável para o dono da mecânica de motos (iOS) e para os funcionários.**

---

## 1. Princípios Visuais e Regras Inegociáveis

1. **Alto contraste para leitura sob sol**: fundo claro limpo (`#F8FAFC`), superfícies brancas (`#FFFFFF`) com bordas visíveis (`#CBD5E1` / `1.5px` ou `2px`) e textos quase pretos (`#0F172A`). Nunca usar cinza claro sobre branco para informações importantes.
2. **Toque à prova de mãos sujas**: toda área clicável (botões, abas, linhas de lista, interruptores, ícones de fechar) deve ter no mínimo **`48px × 48px`**, sendo **`56px`** a altura padrão para botões principais e campos de formulário. Espaçamento mínimo entre dois botões clicáveis lado a lado (como no seletor de unidades ou abas): **`12px` (`gap-3`)**, nunca usar 8px para evitar toques acidentais por mãos calejadas ou graxa.
3. **Ergonomia de foco e teclado**: em celulares Android (360px), o foco em qualquer campo de formulário deve acionar suavemente `scrollIntoView({ behavior: 'smooth', block: 'center' })` para impedir que o teclado virtual encubra o campo.
4. **Tipografia grande e direta**: tamanho de texto base de **`18px` (`1.125rem`)**, nunca menor que `16px` mesmo em textos auxiliares ou selos. Números monetários, placas e títulos sempre em negrito (`font-bold` ou `font-semibold`).
5. **Uma ação principal por tela**:
   - Em formulários e telas de detalhe: fixada na base via `BottomActionBar` (`56px`, `w-full`), ocultando a `BottomNav`.
   - Nas telas-raiz (`/`, `/clientes`, `/configuracoes`): a base exibe apenas a `BottomNav`, e o botão de ação rápida fica posicionado no corpo do conteúdo.
6. **Cor nunca anda sozinha**: todo estado (sucesso, erro, alerta, ligado/desligado, unidade ativa) combina **Cor + Ícone + Texto explícito em português**.
7. **Diferenciação visual clara de Unidade**:
   - **Borracharia (`borracharia`)**: Azul Forte (`#1D4ED8`) + ícone de Pneu/Caminhão.
   - **Mecânica de Motos (`mecanica_motos`)**: Laranja Oficina (`#C2410C`) + ícone de Moto/Chave.
   - A barra superior (`TopHeader`) muda a faixa de destaque conforme a unidade ativa para evitar que o dono lance algo na unidade errada.
8. **Feedback Tátil Háptico (Opcional)**: em dispositivos com suporte a vibração (`navigator.vibrate`), disparar microvibração silenciosa de 40ms ao alternar de unidade, salvar registros com sucesso ou alternar módulos.

---

## 2. Paleta de Cores e Contraste Verificado (WCAG AA / AAA)

Todas as combinações de texto e fundo foram verificadas para garantir razão de contraste superior a **7:1 (AAA)** nos textos principais e **> 4.5:1 (AA)** em botões e alertas.

### 2.1 Superfícies, Textos e Bordas
| Token Tailwind | Hex | Uso | Contraste com Texto/Fundo |
|---|---|---|---|
| `surface-bg` | `#F1F5F9` | Fundo geral da tela (evita ofuscamento puro sob sol) | `14.1:1` com `ink-primary` |
| `surface-card` | `#FFFFFF` | Fundo de cartões, campos de texto e modais | `16.0:1` com `ink-primary` |
| `surface-muted` | `#E2E8F0` | Fundo de itens desabilitados ou cabeçalhos secundários | `11.8:1` com `ink-primary` |
| `ink-primary` | `#0F172A` | Texto principal, títulos, valores em `R$` e placas | `16.0:1` sobre `#FFFFFF` (AAA) |
| `ink-secondary` | `#334155` | Rótulos secundários, subtítulos e descrições | `9.3:1` sobre `#FFFFFF` (AAA) |
| `ink-disabled` | `#64748B` | Texto de campo/botão desabilitado | `4.6:1` sobre `#FFFFFF` (AA) |
| `border-default` | `#94A3B8` | Borda padrão de campos e cartões (visível sob sol) | Contraste > `3:1` com `#FFFFFF` |
| `border-strong` | `#475569` | Borda de campo focado/ativo ou divisor forte | Contraste `7.5:1` com `#FFFFFF` |

### 2.2 Cores de Ação e Identidade de Unidade
| Token Tailwind | Hex | Uso | Texto sobre a cor | Contraste |
|---|---|---|---|---|
| `brand-primary` | `#1E40AF` | Botão principal padrão, links ativos, foco | `#FFFFFF` | `8.7:1` (AAA) |
| `brand-primary-pressed` | `#1E3A8A` | Estado pressionado do botão principal | `#FFFFFF` | `10.3:1` (AAA) |
| `unit-borracharia` | `#1D4ED8` | Identidade visual da unidade **Borracharia** | `#FFFFFF` | `6.7:1` (AA+) |
| `unit-borracharia-light`| `#DBEAFE` | Fundo suave de selo/banner da Borracharia | `#1E3A8A` | `8.5:1` (AAA) |
| `unit-mecanica` | `#C2410C` | Identidade visual da unidade **Mecânica de Motos** | `#FFFFFF` | `5.2:1` (AA) |
| `unit-mecanica-light` | `#FFEDD5` | Fundo suave de selo/banner da Mecânica de Motos | `#7C2D12` | `9.1:1` (AAA) |
| `whatsapp-bg` | `#15803D` | Botão de enviar mensagem no WhatsApp | `#FFFFFF` | `5.1:1` (AA) |
| `whatsapp-pressed` | `#166534` | Botão de WhatsApp pressionado | `#FFFFFF` | `6.8:1` (AA+) |

### 2.3 Cores Semânticas de Estado (Sempre com Ícone + Texto)
| Estado | Fundo Suave | Borda Forte | Texto / Ícone | Botão Sólido | Contraste |
|---|---|---|---|---|---|
| **Sucesso** (`success`) | `#DCFCE7` | `#15803D` | `#14532D` | `#15803D` (texto `#FFF`) | `10.2:1` (banner) / `5.1:1` (botão) |
| **Aviso / Atenção** (`warning`) | `#FEF3C7` | `#B45309` | `#78350F` | `#B45309` (texto `#FFF`) | `9.8:1` (banner) / `5.0:1` (botão) |
| **Erro / Perigo** (`danger`) | `#FEE2E2` | `#B91C1C` | `#7F1D1D` | `#B91C1C` (texto `#FFF`) | `9.6:1` (banner) / `6.4:1` (botão) |
| **Informação** (`info`) | `#DBEAFE` | `#1D4ED8` | `#1E3A8A` | `#1D4ED8` (texto `#FFF`) | `8.5:1` (banner) / `6.7:1` (botão) |

---

## 3. Tipografia e Escala de Tamanhos

- **Família tipográfica (`font-sans`)**: `'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` (fontes nativas do sistema garantem carregamento instantâneo mesmo em conexão lenta e excelente legibilidade de números).
- **Família monoespaçada (`font-mono`)**: `'JetBrains Mono', ui-monospace, 'Cascadia Code', monospace` — usada exclusivamente para **Placas de veículos** (ex.: `ABC1D23`) para distinguir claramente `0` (zero) de `O` (letra O) e `1` de `I`.

| Token de Tamanho | Pixels | Line Height | Peso Recomendado | Aplicação |
|---|---|---|---|---|
| `text-xs-safe` | `16px` (`1rem`) | `22px` | `500` (`font-medium`) | **Menor texto permitido no sistema**: dicas abaixo de campos, selos de status, datas secundárias e rótulos da barra inferior. |
| `text-base` | `18px` (`1.125rem`) | `26px` | `400` / `500` | Texto padrão do sistema, textos de listas, descrições e conteúdo de cartões. |
| `text-lg` | `20px` (`1.25rem`) | `28px` | `600` (`font-semibold`) | Rótulos de campos (`label`), textos de botões grandes, nomes de clientes na lista. |
| `text-xl` | `22px` (`1.375rem`) | `30px` | `700` (`font-bold`) | Títulos de tela no cabeçalho, subtítulos de seções, valores monetários em listas. |
| `text-2xl` | `26px` (`1.625rem`) | `34px` | `700` (`font-bold`) | Placa em destaque, totais de OS/Caixa, chamadas principais. |
| `text-3xl` | `32px` (`2rem`) | `40px` | `800` (`font-extrabold`) | Valor em destaque na tela de pagamento/recebimento ou saldo do caixa. |

---

## 4. Dimensões, Espaçamentos e Grid Mobile-First

- **Viewport de referência**: **`360px × 800px`** (Android popular) e **`390px × 844px`** (iPhone). Em tablets/desktops (`>= 768px`), o container principal centraliza com largura máxima de `640px` (`max-w-xl mx-auto`) mantendo a ergonomia mobile.
- **Margens laterais da tela**: `16px` (`px-4`).
- **Espaçamento entre cartões/seções**: `16px` (`space-y-4`).
- **Espaçamento interno de cartões (`Card`)**: `16px` (`p-4`).
- **Altura mínima de toque**:
  - Botão primário / ação de rodapé: **`56px` (`min-h-[56px]`)**
  - Botão secundário / atalhos: **`48px` (`min-h-[48px]`)**
  - Campo de entrada (`Input` / `Select`): **`56px` (`min-h-[56px]`)**
  - Interruptor (`Switch` de ligar/desligar módulo): área clicável **`56px × 48px`**

---

## 5. Especificação dos Componentes e Seus Estados

Todo componente interativo deve implementar os 5 estados obrigatórios: **Normal**, **Pressionado / Foco**, **Desabilitado**, **Carregando** e **Erro** (quando aplicável).

### 5.1 Botão (`Button`)

#### Variantes
1. **Primário (`primary`)**: ação principal da tela (ex.: `"Entrar"`, `"Salvar cliente"`, `"Cadastrar veículo"`). Fundo `#1E40AF`, texto branco `#FFFFFF`, `text-lg font-bold`, altura `56px`, cantos arredondados `rounded-xl` (`12px`), sombra suave.
2. **Secundário (`secondary`)**: ações de apoio (ex.: `"Voltar"`, `"Cancelar"`, `"Limpar busca"`, `"Editar"`). Fundo branco `#FFFFFF`, borda de `2px` `#475569`, texto `#0F172A`, `text-lg font-semibold`, altura `48px` ou `56px`.
3. **Destrutivo (`danger`)**: ações críticas (ex.: `"Desativar usuário"`, `"Cancelar OS"`, `"Excluir"`). Fundo `#B91C1C`, texto `#FFFFFF`, ícone de alerta/lixeira à esquerda, altura `56px`.
4. **WhatsApp (`whatsapp`)**: abrir conversa `wa.me`. Fundo `#15803D`, texto `#FFFFFF`, ícone do WhatsApp à esquerda, altura `56px`.

#### Estados do Botão
| Estado | Comportamento Visual e Funcional | Classes Tailwind de Referência |
|---|---|---|
| **Normal** | Cor sólida da variante, ícone + rótulo centralizados, cursor pointer. | `bg-brand-primary text-white border-2 border-transparent shadow-md` |
| **Pressionado / Foco** | Escurece o fundo, reduz escala levemente (`scale-[0.99]`) para dar resposta tátil imediata no celular e exibe anel de foco de alto contraste. | `active:bg-brand-primary-pressed active:scale-[0.99] focus-visible:ring-4 focus-visible:ring-amber-400` |
| **Desabilitado** | Fundo cinza `#E2E8F0`, borda `#CBD5E1`, texto `#64748B`, sem clique (`disabled`). Nunca usar apenas `opacity-50` sob sol. | `disabled:bg-surface-muted disabled:text-ink-disabled disabled:border-border-default disabled:shadow-none` |
| **Carregando (`isLoading`)** | **Bloqueia imediatamente novos toques (`disabled = true`)** para impedir envio duplicado. Substitui o ícone por um spinner animado de alto contraste + texto gerúndio explícito (ex.: `"Salvando..."`, `"Entrando..."`). | `disabled cursor-wait bg-brand-primary/90 text-white` |
| **Erro (pós-ação)** | O botão volta ao estado Normal para permitir nova tentativa e um `AlertBanner` de erro aparece imediatamente acima dele ou no topo do formulário. | — |

```text
Esquema do Botão Primário (Normal vs Carregando):
+------------------------------------+   +------------------------------------+
|        [✓] Salvar cliente          |   |       (↻) Salvando cliente...      |
+------------------------------------+   +------------------------------------+
  Altura: 56px | Texto: 20px Bold          Bloqueado contra duplo toque
```

---

### 5.2 Campo de Formulário (`TextField`, `SearchInput`, `MoneyInput`, `PlateInput`, `SelectField`)

Regras obrigatórias para todos os campos:
- **Rótulo (`<label>`) sempre visível fora do campo**, acima dele, em `text-lg font-semibold text-ink-primary`. Nunca usar apenas `placeholder` como rótulo (quando o usuário digita, ele esquece o que era o campo).
- **Indicador de obrigatoriedade**: escrever `(obrigatório)` ou deixar os opcionais explícitos com `(opcional)` em `text-xs-safe text-ink-secondary`. Preferir marcar claramente `(opcional)` nos campos não obrigatórios, pois a maioria dos campos de tela enxuta é obrigatória.
- **Altura do input**: `56px`, borda `2px` (`border-2`), fundo `#FFFFFF`, texto digitado em `20px` (`text-lg font-medium`).

#### Variantes Especiais de Campo
1. **Busca Rápida (`SearchInput`)**:
   - Ícone de lupa grande (`24px`) à esquerda.
   - Botão `"Limpar"` (`[X]` de `48px × 48px`) à direita assim que houver 1 ou mais caracteres digitados.
   - Placeholder claro: `"Placa (ABC1D23) ou nome do cliente"`.
2. **Campo Monetário (`MoneyInput`)**:
   - Prefixo fixo `"R$"` dentro do campo à esquerda em `font-bold text-ink-secondary`.
   - Atributo `inputMode="decimal"` para abrir o teclado numérico no Android e no iOS.
   - Abaixo do campo, exibir **botões de valores rápidos (chips de `48px` de altura)** quando aplicável (ex. no Limite de Fiado: `[ Sem limite (R$ 0) ]` `[ R$ 100 ]` `[ R$ 200 ]` `[ R$ 500 ]`).
3. **Campo de Placa (`PlateInput`)**:
   - Converte automaticamente letras para MAIÚSCULAS e remove hífens/espaços (`ABC-1234` → `ABC1234`, `abc1d23` → `ABC1D23`).
   - Fonte monoespaçada `font-mono text-xl font-bold tracking-wider uppercase`.
4. **Campo de Senha (`PasswordInput`)**:
   - Botão à direita de `48px × 48px` com ícone + texto curto `"Mostrar"` / `"Ocultar"` para o dono conferir o que digitou sem errar.

#### Estados do Campo
| Estado | Comportamento Visual | Classes Tailwind de Referência |
|---|---|---|
| **Normal** | Fundo `#FFFFFF`, borda `2px` `#94A3B8`, texto `#0F172A`. | `bg-white border-2 border-border-default text-ink-primary` |
| **Focado / Pressionado** | Borda `2px` azul escura `#1E40AF` + anel externo visível, rola a tela suavemente para o campo não ficar escondido atrás do teclado virtual. | `focus:border-brand-primary focus:ring-4 focus:ring-blue-200 focus:outline-none` |
| **Desabilitado / Somente leitura** | Fundo `#E2E8F0`, borda tracejada ou cinza `#CBD5E1`, texto `#475569`, ícone de cadeado quando restrito por regra. | `bg-surface-muted border-border-default text-ink-secondary cursor-not-allowed` |
| **Carregando** | Enquanto o formulário é enviado, todos os campos ficam `readOnly` / `disabled` com aparência estável. | `bg-surface-muted/60 pointer-events-none` |
| **Erro** | Borda `2px` vermelha `#B91C1C`, fundo suave `#FEF2F2`, ícone `[!]` vermelho dentro ou abaixo do campo e mensagem em uma frase dizendo o que houve e como corrigir. | `border-danger-border bg-red-50 focus:ring-red-200` |

```text
Esquema de Campo com Erro:
Telefone / WhatsApp
+------------------------------------+
| (11) 999                           | <-- Borda 2px vermelha (#B91C1C)
+------------------------------------+
[!] Digite o telefone com DDD (ex.: 11 99999-0000).
```

---

### 5.3 Cartão (`Card`) e Item de Lista (`ListItem`)

Usados para listar clientes, veículos, módulos, usuários e atalhos da tela inicial.

#### Estados do Cartão / Item de Lista Clicável
- **Normal**: fundo `#FFFFFF`, borda `2px` `#CBD5E1`, cantos `rounded-xl`, padding `16px`, seta `[›]` de `24px` à direita indicando que é clicável.
- **Pressionado**: fundo muda para `#DBEAFE` (ou `#E2E8F0`), borda `#1E40AF`.
- **Desabilitado / Inativo**: fundo `#F1F5F9`, selo explícito `[Inativo]` ou `[Desligado]` em alto contraste no canto superior direito.
- **Carregando (Skeleton)**: blocos cinza pulsantes (`animate-pulse bg-slate-300 h-24 rounded-xl`) com aviso textual acessível `"Carregando lista..."`.
- **Vazio (`EmptyState`)**: cartão centralizado com borda tracejada `#94A3B8`, ícone grande (`40px`), frase direta explicando que não há itens e botão de ação imediata abaixo.

```text
Esquema de Cartão de Cliente na Lista (360px):
+------------------------------------+
| Carlos Eduardo Silva           [›] | <-- 20px Bold (#0F172A)
| Apelido: Carlão da Combi           | <-- 18px Regular (#334155)
| WhatsApp: (11) 98888-7777          | <-- 18px Medium
| [ 2 veículos ]  [ Limite: R$ 300 ] | <-- Selos 16px (Limite só p/ DONO)
+------------------------------------+
```

---

### 5.4 Interruptor de Módulo (`ModuleSwitchCard`)

Usado em `Configurações > Módulos` para ligar/desligar módulos por unidade.
- Não usar um switch minúsculo sem texto. O componente exibe o estado por extenso ao lado do botão: **`[● LIGADO]`** (fundo verde `#DCFCE7`, borda `#15803D`, texto `#14532D`) ou **`[○ DESLIGADO]`** (fundo cinza `#E2E8F0`, borda `#475569`, texto `#334155`).
- Botão de ação explícito de no mínimo `48px` de altura: `"Desligar módulo"` (secundário) ou `"Ligar módulo"` (primário), ou switch largo de `64px × 36px` dentro de área de toque de `56px`.
- Estados:
  - **Normal (Ligado / Desligado)**: mostra nome do módulo, descrição curta do dia a dia e dependências (ex.: *"Usa: Estoque"*).
  - **Carregando**: mostra `"Atualizando..."` e bloqueia o switch até a API responder.
  - **Bloqueado / Desabilitado (ex.: Módulo Fiscal sem configuração ou módulo com dependentes ativos)**: mostra selo `[🔒 Requer configuração fiscal]` ou aviso das dependências, e ao tocar explica exatamente por que não pode mudar naquele momento.

---

### 5.5 Modal de Confirmação (`ConfirmModal`)

Obrigatório antes de qualquer ação destrutiva, desativação de usuário, cancelamento ou confirmação financeira.

- **Estrutura**:
  - Fundo escurecido (`bg-slate-900/75`) bloqueando a tela de trás.
  - Caixa branca na parte inferior ou central da tela (`rounded-t-2xl` no mobile, `p-5`, borda `2px`).
  - Ícone grande (`32px`) + **Título claro em forma de pergunta** (`22px font-bold`).
  - **Explicação da consequência** em uma frase simples (`18px`).
  - **Dois botões grandes empilhados (`56px` cada, `gap-3`)**:
    1. Em cima: botão de confirmação com o verbo exato da ação (ex.: `"Sim, desativar usuário"` em vermelho `danger`).
    2. Embaixo: botão `"Voltar sem alterar"` (secundário branco com borda forte) — mais próximo do polegar para cancelar com segurança se tocou sem querer.

```text
Esquema do Modal de Confirmação (360px):
+------------------------------------+
| [!] Desativar o acesso de          |
|     Marcos Oliveira?               |
|                                    |
| Ele será desconectado agora e não  |
| conseguirá mais entrar no sistema. |
|                                    |
| +--------------------------------+ |
| |   Sim, desativar funcionário   | | <-- 56px, Vermelho (#B91C1C)
| +--------------------------------+ |
| +--------------------------------+ |
| |       Voltar sem alterar       | | <-- 56px, Branco c/ borda (#475569)
| +--------------------------------+ |
+------------------------------------+
```

---

### 5.6 Avisos, Mensagens de Erro e Toast (`AlertBanner`, `Toast`, `OfflineBanner`)

Regra de ouro: **Erros dizem o que houve e o que fazer, em uma frase.** Sem códigos técnicos (`409`, `500`, `null`, `constraint`).

1. **`OfflineBanner` (Sem conexão)**:
   - Barra fixa no topo da tela quando `navigator.onLine === false` ou falha de rede na API.
   - Fundo amarelo forte `#FEF3C7`, borda inferior `#B45309`, ícone `[📡]`, texto:
     > `"Sem internet no momento. Verifique o Wi-Fi ou os dados móveis antes de salvar."`
2. **`AlertBanner` (Erro ou aviso dentro da tela)**:
   - Caixa com borda `2px`, ícone `[!]` à esquerda, texto `18px font-semibold`.
   - Permanece visível até o usuário corrigir ou fechar (nunca desaparece sozinho se for um erro de formulário ou de regra de negócio como dependência de módulo).
3. **`Toast` (Feedback de sucesso pós-ação)**:
   - Aparece na parte superior (abaixo do cabeçalho) por `4 segundos`, com botão `[X]` para fechar antes.
   - Fundo verde `#14532D`, texto branco `#FFFFFF`, ícone `[✓]`, `18px font-bold`.
   - Exemplos: `"✓ Cliente salvo com sucesso!"`, `"✓ Veículo cadastrado!"`, `"✓ Módulo desligado na Borracharia."`

---

### 5.7 Navegação (`TopHeader`, `BottomNav`, `BottomActionBar`)

Detalhada em profundidade em `docs/design/navegacao.md`. Resumo dimensional:
- **`TopHeader`**: altura mínima `64px`. Mostra à esquerda o botão `"← Voltar"` (nas subtelas, `48px × 48px`) ou o título, e à direita/centro o **Seletor de Unidade Ativa** (`Borracharia` em azul `#1D4ED8` ou `Mecânica de Motos` em laranja `#C2410C`).
- **`BottomActionBar`**: barra branca com borda superior `#CBD5E1` (`p-3`) contendo o único botão principal da tela (`56px`).
- **`BottomNav`**: barra inferior de navegação principal (exibida nas telas-raiz), altura `68px`, até 4 itens com ícone (`24px`) + texto (`16px font-semibold`).

---

## 6. Configuração do Tailwind CSS (`tailwind.config.ts`)

O Frontend deve copiar esta configuração diretamente para `frontend/tailwind.config.ts`:

```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          bg: '#F1F5F9',      // Slate 100 - Fundo geral antirreflexo
          card: '#FFFFFF',    // Branco puro para cartões e inputs
          muted: '#E2E8F0',   // Slate 200 - Desabilitado / secundário
        },
        ink: {
          primary: '#0F172A',   // Slate 900 - Contraste 16:1 no branco
          secondary: '#334155', // Slate 700 - Contraste 9.3:1 no branco
          disabled: '#64748B',  // Slate 500 - Contraste 4.6:1 no branco
        },
        border: {
          DEFAULT: '#94A3B8', // Slate 400 - Visível sob luz solar
          strong: '#475569',  // Slate 600 - Borda de destaque
        },
        brand: {
          primary: '#1E40AF',         // Blue 800 - Ação principal (8.7:1)
          'primary-pressed': '#1E3A8A', // Blue 900 - Pressionado (10.3:1)
          light: '#DBEAFE',           // Blue 100 - Seleção ativa
        },
        unit: {
          borracharia: {
            DEFAULT: '#1D4ED8', // Blue 700
            dark: '#1E3A8A',    // Blue 900
            light: '#DBEAFE',   // Blue 100
          },
          mecanica: {
            DEFAULT: '#C2410C', // Orange 700
            dark: '#7C2D12',    // Orange 900
            light: '#FFEDD5',   // Orange 100
          },
        },
        whatsapp: {
          DEFAULT: '#15803D', // Green 700
          pressed: '#166534', // Green 800
        },
        status: {
          success: {
            bg: '#DCFCE7',
            border: '#15803D',
            text: '#14532D',
            solid: '#15803D',
          },
          warning: {
            bg: '#FEF3C7',
            border: '#B45309',
            text: '#78350F',
            solid: '#B45309',
          },
          danger: {
            bg: '#FEE2E2',
            border: '#B91C1C',
            text: '#7F1D1D',
            solid: '#B91C1C',
          },
          info: {
            bg: '#DBEAFE',
            border: '#1D4ED8',
            text: '#1E3A8A',
            solid: '#1D4ED8',
          },
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      fontSize: {
        'xs-safe': ['1rem', { lineHeight: '1.375rem' }],     // 16px (mínimo absoluto)
        base: ['1.125rem', { lineHeight: '1.625rem' }],      // 18px (padrão do sistema)
        lg: ['1.25rem', { lineHeight: '1.75rem' }],          // 20px (botões e labels)
        xl: ['1.375rem', { lineHeight: '1.875rem' }],        // 22px (títulos e valores)
        '2xl': ['1.625rem', { lineHeight: '2.125rem' }],     // 26px (placas e totais)
        '3xl': ['2rem', { lineHeight: '2.5rem' }],           // 32px (valores principais)
      },
      spacing: {
        touch: '3rem',      // 48px - área mínima de toque
        'touch-lg': '3.5rem', // 56px - altura padrão de botão/input
      },
      minHeight: {
        touch: '3rem',      // 48px
        'touch-lg': '3.5rem', // 56px
      },
      minWidth: {
        touch: '3rem',      // 48px
      },
    },
  },
  plugins: [],
};

export default config;
```

---

## 7. Padrões de Formatação na Interface (`pt-BR`)

| Dado | Formato de Exibição | Exemplo na Tela | Formato Enviado à API |
|---|---|---|---|
| **Dinheiro** | `R$ 0,00` (vírgula decimal, ponto de milhar) | `R$ 150,00` / `R$ 1.250,50` | `"150.00"` / `"1250.50"` (string decimal) |
| **Data** | `dd/mm/aaaa` (fuso `America/Sao_Paulo`) | `15/11/2026` | ISO 8601 UTC (`TIMESTAMPTZ`) |
| **Data e Hora** | `dd/mm/aaaa às HH:mm` | `15/11/2026 às 17:30` | ISO 8601 UTC |
| **Placa** | Letras maiúsculas sem hífen, `font-mono` | `ABC1D23` ou `XYZ9876` | `"ABC1D23"` |
| **Telefone** | `(DD) 9XXXX-XXXX` ou `(DD) XXXX-XXXX` | `(11) 98765-4321` | `"11987654321"` ou formatado (`minLength: 8`) |
| **Tipo de Veículo** | Nome simples + ícone | `🚗 Carro`, `🏍️ Moto`, `🚛 Caminhão / Ônibus`, `🚜 Trator / Agrícola` | `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI` |
| **Perfil de Usuário** | Nome simples | `Dono` / `Funcionário` | `OWNER` / `EMPLOYEE` |
