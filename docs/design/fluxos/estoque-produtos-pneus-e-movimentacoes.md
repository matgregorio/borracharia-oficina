# Fluxo: Módulo de Estoque — Produtos, Pneus e Movimentações (`estoque-produtos-pneus-e-movimentacoes.md`)

Este documento especifica a experiência de uso, layouts mobile-first (`360px`), textos exatos, estados e tabela padronizada de `data-testid` do módulo de **Estoque** (`inventory`), rota base `/estoque`.

> **Regras centrais do negócio**:
> 1. **Isolamento por unidade**: Estoque, produtos, fornecedores e movimentações da **Borracharia** são totalmente separados dos da **Mecânica de Motos**.
> 2. **Separação estrita de perfis**:
>    - **Dono (`OWNER`)**: acesso total. Vê preço de compra (custo), lucro em `R$`, margem `%`, cadastra/edita produtos e pneus, registra compras, faz ajustes manuais e cadastra fornecedores.
>    - **Funcionário (`EMPLOYEE`)**: consulta peças, pneus, medidas, localização, saldo atual, preço de venda e alertas de estoque baixo. **NUNCA vê custo, margem, lucro nem botões de alterar estoque ou cadastrar produtos.**
> 3. **Campos fiscais (`NCM`, `CFOP`, `CEST`)**: permanecem **ocultos na interface** nesta Fase 2 (só aparecerão na Fase 6 quando o módulo `fiscal` for ativado).
> 4. **Regras herdadas da Auditoria de UX (`T-008`)**:
>    - Tela-raiz `/estoque` exibe **apenas a `BottomNav`** na base (sem empilhamento com `BottomActionBar`).
>    - Telas de formulário e detalhe usam a `BottomActionBar` (`56px`) e **ocultam** a `BottomNav`.
>    - Espaçamento mínimo entre botões pareados em 2 colunas: **`12px` (`gap-3`)**.
>    - Chips de sugestão com alto contraste: borda `border-2 border-border-strong`, texto bold e destaque ativo com `✓`.

---

## 1. Contagem de Passos a Partir da Tela Inicial (Máximo 3 Passos)

### Fluxo A — Consultar estoque e preço de um pneu ou peça (2 passos)
1. **Passo 1**: Na Tela Inicial (`/`), tocar no atalho grande **`📦 Estoque`** (ou na aba `Estoque` da `BottomNav`).
2. **Passo 2**: Digitar a medida do pneu (ex.: `175/70` ou `90/90`) ou nome da peça (ex.: `câmara`, `óleo`) no campo de busca. O resultado mostra imediatamente o saldo em estoque, localização e preço de venda.

### Fluxo B — Dar entrada de compra de mercadoria (Dono — 3 passos)
1. **Passo 1**: Na tela de Estoque (`/estoque`), tocar no produto ou no botão **`+ Dar entrada de compra`**.
2. **Passo 2**: Informar quantidade que chegou (ex.: `10`), custo unitário pago (ex.: `R$ 95,00`) e tocar em **`Confirmar entrada`**.
3. **Passo 3**: O saldo é atualizado na hora com confirmação visual e vibração háptica.

### Fluxo C — Fazer acerto/ajuste de estoque por perda ou contagem (Dono — 3 passos)
1. **Passo 1**: Na ficha do produto (`/estoque/produtos/:id`), tocar em **`⚙️ Ajustar estoque`**.
2. **Passo 2**: Escolher se é Sobra (`+`) ou Perda/Quebra (`-`), digitar a quantidade e tocar em um chip de motivo (ex.: `[ Contagem física ]` ou `[ Pneu avariado ]`).
3. **Passo 3**: Tocar em **`Salvar ajuste de estoque`**.

---

## 2. Passo a Passo de Telas e Layouts (`360px`)

### Tela 1 — Painel Principal de Estoque (`/estoque`)

Tela-raiz do módulo. Exibe a busca rápida no topo, filtros em chips grandes, banner de aviso quando houver itens em falta e a lista de produtos/pneus.

#### Diferenças por Perfil
- **Dono (`OWNER`)**:
  - Vê resumo de custos e valores totais se desejar, selo de lucro em cada cartão e botões de atalho: **`+ Cadastrar Produto / Pneu`**, **`Entrada de Compra`**, **`Fornecedores`** e **`Histórico`**.
- **Funcionário (`EMPLOYEE`)**:
  - Vê apenas a busca, os filtros, o saldo, a localização na oficina e o preço de venda. **Nenhum valor de custo ou botão de alteração financeira é exibido.**

#### Ordem de Prioridade dos Elementos
1. **Cabeçalho (`TopHeader`)**: unidade ativa (`Borracharia` em azul ou `Mecânica de Motos` em laranja).
2. **Campo de Busca em Destaque (`SearchInput`, `56px`)**:
   - Rótulo: `"Buscar peça, pneu ou medida"`
   - Placeholder: `"Ex.: 175/70, Pirelli, câmara 18, óleo 10w30"`
3. **Filtros Rápidos em Chips Grandes (`border-2 border-border-strong`, altura mínima `48px`, `gap-3`)**:
   - `[ Todos (48) ✓ ]`
   - `[ 🛞 Pneus (32) ]`
   - `[ ⚠️ Estoque baixo (3) ]` (com destaque amarelo se houver itens críticos)
4. **Banner de Alerta de Estoque Baixo (`AlertBanner`)**:
   - Aparece no topo da lista se houver produtos no limite mínimo ou zerados. Exemplo:
     > `"⚠️ Atenção: 3 itens estão no fim ou zerados nesta unidade. Confira a lista."`
5. **Botões de Ação Rápida no Corpo da Página (Somente `OWNER`)**:
   - Botão largo primário: **`+ CADASTRAR PRODUTO / PNEU`** (`56px`).
   - Grade pareada com `gap-3`: **`[ 📥 Entrada de compra ]`** e **`[ 🚚 Fornecedores ]`** (`48px`).
6. **Lista de Produtos e Pneus (`Card` com borda forte)**:
   - Cartões com tamanho mínimo de toque, indicando se é pneu (com medida e condição `Novo` ou `Usado/Remold`), saldo em destaque grande e preço.

#### Esquema de Layout — Tela de Estoque (`360px` — Visão DONO)
```text
+------------------------------------+
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] |
| Estoque — Peças e Pneus            |
+------------------------------------+
| Buscar peça, pneu ou medida        |
| +--------------------------------+ |
| | 🔍 175/70               [Limpar]| | <-- 56px altura
| +--------------------------------+ |
|                                    |
| [ Todos ✓ ] [ 🛞 Pneus ] [ ⚠️ Baixo(3) ] <-- Chips 48px, gap-3
|                                    |
| [!] 3 itens com estoque baixo      | <-- Alerta se houver itens no fim
|                                    |
| +--------------------------------+ |
| |  + CADASTRAR PRODUTO / PNEU    | | <-- 56px, Ação no corpo (SÓ DONO)
| +--------------------------------+ |
|                                    |
| +---------------+ +--------------+ |
| | 📥 Entrada de | | 🚚           | | <-- 48px, gap-3 (SÓ DONO)
| |    Compra     | | Fornecedores | |
| +---------------+ +--------------+ |
|                                    |
| ITENS EM ESTOQUE (12)              |
|                                    |
| +--------------------------------+ |
| | 🛞 PNEU 175/70 R14         [›] | | <-- Medida em destaque 20px Bold
| | Pirelli Cinturato P1 • NOVO    | |
| | Saldo: 8 un  (Mínimo: 4)       | |
| | Venda: R$ 380,00               | | <-- Preço de venda
| | Custo: R$ 260,00 (Lucro 31%)   | | <-- SÓ DONO VÊ
| | 📍 Prateleira A-02             | |
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | 🛞 PNEU 90/90-18           [›] | |
| | Levorin Matrix • NOVO          | |
| | [⚠️ ESTOQUE BAIXO: 1 un]       | | <-- Selo amarelo/vermelho
| | Venda: R$ 190,00               | |
| | Custo: R$ 130,00 (Lucro 31%)   | | <-- SÓ DONO VÊ
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | ⚙️ Válvula de Bico Sem Câmara [›] |
| | Saldo: 45 un • Venda: R$ 15,00 | |
| +--------------------------------+ |
+------------------------------------+
| 🏠 Início | 🚗 Clientes | 📦 Estoque✓ | ⚙️ Ajustes | <-- BottomNav
+------------------------------------+
```

#### Esquema de Layout — Tela de Estoque (`360px` — Visão FUNCIONÁRIO)
```text
+------------------------------------+
| 🛞 UNIDADE: BORRACHARIA    [Sair]  |
| Consulta de Estoque                |
+------------------------------------+
| Buscar peça, pneu ou medida        |
| +--------------------------------+ |
| | 🔍 175/70               [Limpar]| |
| +--------------------------------+ |
|                                    |
| [ Todos ✓ ] [ 🛞 Pneus ] [ ⚠️ Baixo ] |
|                                    |
| ITENS DISPONÍVEIS                  |
|                                    |
| +--------------------------------+ |
| | 🛞 PNEU 175/70 R14         [›] | |
| | Pirelli Cinturato P1 • NOVO    | |
| | Saldo disponível: 8 unidades   | | <-- Saldo claro
| | Preço: R$ 380,00               | | <-- Venda
| | 📍 Local: Prateleira A-02      | |
| +--------------------------------+ |
| (SEM CUSTO, SEM MARGEM, SEM BOTÕES)|
+------------------------------------+
|      🏠 Início    |   📦 Estoque✓  |
+------------------------------------+
```

---

### Tela 2 — Ficha de Detalhe do Produto / Pneu (`/estoque/produtos/:id`)

Mostra o produto completo, medidas, estoque atual com indicador visual (Normal, Baixo ou Zerado), histórico resumido de movimentações e, para o Dono, ações operacionais.

#### Visão Exclusiva do Dono (`OWNER`)
- Bloco financeiro: **Preço de compra (custo)**, **Preço de venda**, **Lucro unitário em R$** e **Margem %**.
- Botões de ação no corpo:
  - `[ 📥 Dar entrada de compra ]` (adiciona saldo por nota/compra)
  - `[ ⚙️ Ajustar estoque ]` (acerto manual por contagem ou perda)
  - `[ ✏️ Editar produto ]` (altera preços, mínimo, nome, medida)
  - `[ 📋 Ver histórico de movimentações ]`

#### Visão do Funcionário (`EMPLOYEE`)
- Vê apenas: Nome, Medida do Pneu, Condição (`Novo` / `Usado`), Saldo atual, Estoque mínimo, Preço de venda e Localização física.
- Não há botões de compra, ajuste ou edição.

#### Esquema de Layout — Detalhe do Produto (`360px` — Dono)
```text
+------------------------------------+
| [← Voltar]   Ficha do Produto      |
+------------------------------------+
| Pneu 175/70 R14 Pirelli P1         | <-- 22px Bold
| Categoria: 🛞 Pneu • Condição: NOVO|
| Medida: 175/70 R14 • Marca: Pirelli|
| SKU / Código: PNEU-175-70-14       |
| 📍 Localização: Prateleira A-02    |
|                                    |
| +--------------------------------+ |
| | SALDO ATUAL EM ESTOQUE         | |
| | 8 unidades                     | | <-- 26px Bold
| | Estoque mínimo de alerta: 4 un | |
| | [● Situação: Normal]           | |
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | 💰 VALORES E LUCRO (Só Dono)   | |
| | Preço de venda:  R$ 380,00     | |
| | Preço de compra: R$ 260,00     | |
| | Lucro por unidade: R$ 120,00   | |
| | Margem de lucro:   31,58%      | |
| +--------------------------------+ |
|                                    |
| AÇÕES DE ESTOQUE                   |
| +--------------------------------+ |
| | 📥 Dar entrada de compra       | | <-- 56px Primário
| +--------------------------------+ |
| +---------------+ +--------------+ |
| | ⚙️ Ajustar    | | ✏️ Editar    | | <-- 48px, gap-3
| |    Estoque    | |    Cadastro  | |
| +---------------+ +--------------+ |
|                                    |
| ÚLTIMAS MOVIMENTAÇÕES (3)          |
| +--------------------------------+ |
| | 📥 +10 un (Compra NF 1234)     | |
| | 14/11/2026 • Por: Roberto Dono | |
| +--------------------------------+ |
| +--------------------------------+ |
| | 🛠️ -2 un (OS 1042 - Placa ABC) | |
| | 12/11/2026 • Por: João         | |
| +--------------------------------+ |
+------------------------------------+
| (BottomNav oculta nesta tela)      |
+------------------------------------+
```

---

### Tela 3 — Cadastro e Edição de Produto ou Pneu (`/estoque/produtos/novo` e `/estoque/produtos/:id/editar`)

Apenas o Dono (`OWNER`) acessa. Se um funcionário tentar acessar, recebe a `ForbiddenScreen` (403).

#### Ordem de Prioridade dos Campos
1. **É Pneu ou Peça/Outro? (Seletor Grande de Categoria — botões de `56px`, `gap-3`)**:
   - `[ 🛞 Pneu ]` (`TIRE` — abre campos dedicados de pneu)
   - `[ ⚙️ Peça ]` (`PART`)
   - `[ 🛢️ Óleo / Fluido ]` (`FLUID`)
   - `[ 💡 Acessório ]` (`ACCESSORY`)
   - `[ 📦 Outro ]` (`OTHER`)
2. **Campos Específicos quando Pneu (`is_tire = true`)**:
   - **Condição do Pneu (2 botões grandes, `gap-3`)**:
     - `[ Pneu Novo ✓ ]` (`NEW`)
     - `[ Pneu Usado / Remold ]` (`USED`)
   - **Medida do Pneu** *(obrigatório)*:
     - Rótulo: `"Medida do pneu"`
     - Placeholder: `"Ex.: 175/70 R14 ou 90/90-18"`
     - **Chips de Medidas Populares em 1 Toque (`border-2 border-border-strong`, `48px`)**:
       - *Se Borracharia*: `[ 175/70 R14 ]` `[ 195/55 R15 ]` `[ 205/55 R16 ]` `[ 295/80 R22.5 ]` `[ 275/80 R22.5 ]`
       - *Se Mecânica de Motos*: `[ 90/90-18 ]` `[ 80/100-18 ]` `[ 2.75-18 ]` `[ 100/90-18 ]` `[ 110/70-17 ]`
   - **Marca do Pneu** *(opcional)*:
     - Placeholder: `"Ex.: Pirelli, Michelin, Levorin, Maggion, Vipal"`
     - Chips de marca rápida: `[ Pirelli ]` `[ Michelin ]` `[ Levorin ]` `[ Goodyear ]`
   - **Modelo / Desenho** *(opcional)*:
     - Placeholder: `"Ex.: Cinturato P1, City Dragon, Scorpion"`
3. **Nome do Produto** *(obrigatório)*:
   - Se for Pneu, é sugerido automaticamente: `"Pneu " + Medida + " " + Marca + " (" + Condição + ")"`.
   - Pode ser editado livremente.
4. **Preço de Venda (R$)** *(obrigatório)*:
   - Campo monetário com teclado numérico.
5. **Preço de Compra / Custo (R$)** *(obrigatório)*:
   - Campo monetário com teclado numérico.
   - **Cálculo automático ao vivo de Lucro e Margem**:
     - Ao digitar o custo e a venda, a tela mostra um cartão verde suave:
       `"Lucro: R$ 120,00 • Margem: 31,58%"`
6. **Estoque Inicial e Estoque Mínimo**:
   - **Estoque inicial** (apenas no cadastro novo; na edição é somente leitura, pois alterações de saldo ocorrem via compra ou ajuste):
     - Rótulo: `"Quantidade inicial em estoque"` | Teclado: `numeric`
   - **Estoque mínimo para alerta**:
     - Rótulo: `"Avisar quando o estoque chegar a:"` | Sugestão padrão: `2` ou `4`
7. **Localização Física na Oficina (Opcional)**:
   - Placeholder: `"Ex.: Prateleira A, Galpão fundos, Pilha 2"`
8. **Fornecedor Padrão (Opcional)**:
   - Dropdown simples para escolher da lista de fornecedores da unidade.
9. **Código SKU / Código de Barras (Opcional)**:
   - Placeholder: `"Ex.: PNEU-175-70-14"`
10. **Botão Principal na `BottomActionBar` (`56px`)**:
    - No cadastro: **`"Salvar produto no estoque"`** (Carregando: `"Salvando produto..."`).
    - Na edição: **`"Salvar alterações"`** (Carregando: `"Salvando..."`).

#### Esquema de Layout — Novo Pneu no Estoque (`360px`)
```text
+------------------------------------+
| [← Voltar]   Novo Produto / Pneu   |
+------------------------------------+
| Qual é o tipo de item? *           |
| +---------------+ +--------------+ |
| | 🛞 Pneu ✓     | | ⚙️ Peça      | | <-- 56px, gap-3
| +---------------+ +--------------+ |
| [ 🛢️ Óleo ] [ 💡 Acessório ] [ Outro ]|
|                                    |
| Condição do pneu: *                |
| +---------------+ +--------------+ |
| | Pneu Novo ✓   | | Pneu Usado   | | <-- 48px, gap-3
| +---------------+ +--------------+ |
|                                    |
| Medida do pneu *                   |
| +--------------------------------+ |
| | 175/70 R14                     | | <-- 56px
| +--------------------------------+ |
| Toque rápido na medida:            |
| [ 175/70 R14 ✓] [ 195/55 R15 ]     | <-- Chips 48px, borda forte
| [ 205/55 R16 ]  [ 295/80 R22.5 ]   |
|                                    |
| Marca do pneu (opcional)           |
| +--------------------------------+ |
| | Pirelli                        | |
| +--------------------------------+ |
|                                    |
| Nome do produto no sistema *       |
| +--------------------------------+ |
| | Pneu 175/70 R14 Pirelli (Novo) | |
| +--------------------------------+ |
|                                    |
| Preço de venda (R$) *              |
| +--------------------------------+ |
| | R$  380,00                     | | <-- 56px, teclado numérico
| +--------------------------------+ |
|                                    |
| Preço de compra / custo (R$) *     |
| +--------------------------------+ |
| | R$  260,00                     | | <-- 56px, teclado numérico
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | [✓] Lucro: R$ 120,00 (31,58%)  | | <-- Cálculo ao vivo
| +--------------------------------+ |
|                                    |
| Quantidade inicial em estoque *    |
| +--------------------------------+ |
| | 8                              | |
| +--------------------------------+ |
|                                    |
| Avisar quando estoque chegar a: *  |
| +--------------------------------+ |
| | 4                              | |
| +--------------------------------+ |
|                                    |
| Localização física (opcional)      |
| +--------------------------------+ |
| | Prateleira A-02                | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |   Salvar produto no estoque    | | <-- 56px BottomActionBar
| +--------------------------------+ |
+------------------------------------+
```

---

### Tela 4 — Entrada de Compra no Estoque (`/estoque/compras/nova`)

Usada quando chegam pneus ou peças do fornecedor.

#### Ordem de Prioridade dos Campos
1. **Produto / Pneu que chegou** *(obrigatório)*:
   - Se veio da ficha do produto: cartão fixo `"📦 Pneu 175/70 R14 Pirelli"`.
   - Se abriu avulso: busca rápida para selecionar o produto na lista.
2. **Quantidade que entrou** *(obrigatório)*:
   - Rótulo: `"Quantas unidades chegaram? *"`
   - Campo numérico grande (`56px`).
   - Botões de quantidade rápida: `[ +5 ]` `[ +10 ]` `[ +20 ]` `[ +50 ]`.
3. **Custo Unitário Pago nesta compra (R$)** *(obrigatório)*:
   - Rótulo: `"Custo pago por cada unidade (R$) *"`
   - Campo monetário (`56px`). Já vem pré-preenchido com o custo atual de cadastro do item para agilizar.
4. **Atualizar Preço de Custo no Cadastro?**:
   - Interruptor claro com texto explicativo:
     `"[✓] Atualizar o custo do produto no cadastro para o novo valor"`
5. **Fornecedor** *(opcional)*:
   - Dropdown para selecionar o fornecedor da compra ou botão `"+ Novo Fornecedor"`.
6. **Número da Nota ou Recibo de Compra** *(opcional)*:
   - Placeholder: `"Ex.: NF 15420 ou Recibo do Zé"`
7. **Botão Principal na `BottomActionBar` (`56px`)**:
   - **`"Confirmar entrada de compra"`** (Carregando: `"Salvando compra..."`).

#### Esquema de Layout — Entrada de Compra (`360px`)
```text
+------------------------------------+
| [← Voltar]   Entrada de Compra     |
+------------------------------------+
| 📦 Produto selecionado:            |
| Pneu 175/70 R14 Pirelli Cinturato  |
| Saldo atual: 8 unidades            |
|                                    |
| Quantas unidades chegaram? *       |
| +--------------------------------+ |
| | 10                             | | <-- 56px numérico
| +--------------------------------+ |
| Toque rápido:                      |
| [ +5 ] [ +10 ✓] [ +20 ] [ +50 ]    | <-- Chips 48px
|                                    |
| Custo unitário nesta compra (R$) * |
| +--------------------------------+ |
| | R$  260,00                     | | <-- 56px
| +--------------------------------+ |
| Total da compra: R$ 2.600,00       |
|                                    |
| [✓] Atualizar preço de custo do    |
|     cadastro para este novo valor  |
|                                    |
| Fornecedor (opcional)              |
| +--------------------------------+ |
| | Distribuidora Paulista Pneus v | |
| +--------------------------------+ |
|                                    |
| Número da Nota ou Recibo (opcional)|
| +--------------------------------+ |
| | NF 84521                       | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |   Confirmar entrada de compra  | | <-- 56px BottomActionBar
| +--------------------------------+ |
+------------------------------------+
```

---

### Tela 5 — Acerto / Ajuste Manual de Estoque (`/estoque/ajustes/novo`)

Usado pelo Dono para corrigir divergências físicas, perdas, quebras, pneus rasgados ou sobras encontradas na contagem.

#### Ordem de Prioridade dos Campos
1. **Produto a ajustar** *(obrigatório)*:
   - Cartão com nome, medida e saldo atual registrado no sistema (ex.: `Saldo atual: 8 unidades`).
2. **Tipo de Ajuste (3 botões grandes, `gap-3`)**:
   - **`[ ➕ Sobra / Entrada ]`**: adiciona quantidade ao saldo atual.
   - **`[ ➖ Perda / Saída ]`**: retira quantidade do saldo atual (não permite saldo final menor que zero).
   - **`[ 🔢 Contagem Exata ]`**: define o novo saldo exato conferido na prateleira.
3. **Quantidade a alterar / Novo saldo** *(obrigatório)*:
   - Campo numérico (`56px`).
   - Mostra o resultado em tempo real:
     `"Saldo anterior: 8 un ➔ Novo saldo: 6 un (-2 un)"`
4. **Motivo do Ajuste (Obrigatório por auditoria)**:
   - Rótulo: `"Por que o estoque está sendo alterado? *"`
   - **Chips de Motivos do Dia a Dia em 1 Toque (`border-2 border-border-strong`, `48px`, `gap-3`)**:
     - `[ Contagem física / Conferência ]`
     - `[ Pneu avariado / rasgado ]`
     - `[ Uso interno na oficina ]`
     - `[ Peça quebrada / defeito ]`
     - `[ Devolução de cliente ]`
   - Campo de texto para complemento ou motivo personalizado.
5. **Botão Principal na `BottomActionBar` (`56px`)**:
   - **`"Salvar ajuste de estoque"`** (Carregando: `"Salvando ajuste..."`).

#### Esquema de Layout — Ajuste de Estoque (`360px`)
```text
+------------------------------------+
| [← Voltar]   Acerto de Estoque     |
+------------------------------------+
| 📦 Produto:                        |
| Pneu 175/70 R14 Pirelli Cinturato  |
| Saldo registrado agora: 8 un       |
|                                    |
| Qual é o tipo de acerto? *         |
| +---------------+ +--------------+ |
| | ➖ Saída /    | | ➕ Sobra /   | | <-- 56px, gap-3
| |    Perda ✓    | |    Entrada   | |
| +---------------+ +--------------+ |
| [ 🔢 Definir contagem física exata ]|
|                                    |
| Quantas unidades saíram/perderam? *|
| +--------------------------------+ |
| | 2                              | | <-- 56px numérico
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | Saldo anterior: 8 unidades       |
| | Novo saldo será: 6 unidades      | <-- Variação explicada
| +--------------------------------+ |
|                                    |
| Por que o estoque mudou? *         |
| [ Pneu avariado / rasgado ✓ ]      | <-- Chips 48px, borda forte
| [ Contagem física ] [ Uso interno ]|
|                                    |
| Detalhes do motivo (opcional)      |
| +--------------------------------+ |
| | Rasgou durante montagem        | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |     Salvar ajuste de estoque   | | <-- 56px BottomActionBar
| +--------------------------------+ |
+------------------------------------+
```

---

### Tela 6 — Fornecedores da Unidade (`/estoque/fornecedores`)

Lista e cadastro dos distribuidores e parceiros de compra daquela unidade.

- **Lista de Fornecedores (`/estoque/fornecedores`)**:
  - Busca por nome, telefone ou CNPJ.
  - Cartões com nome do fornecedor, telefone com botão de chamar no WhatsApp (`whatsapp-bg`, `48px`), CPF/CNPJ e botão de editar.
  - Botão largo de ação no topo ou rodapé: **`+ Cadastrar Fornecedor`**.
- **Cadastro de Fornecedor (`/estoque/fornecedores/novo`)**:
  - Nome / Razão Social *(obrigatório)*.
  - Telefone / WhatsApp *(opcional)*.
  - CPF ou CNPJ *(opcional)*.
  - Observações (prazo de entrega, dia de visita do vendedor) *(opcional)*.
  - Botão de rodapé: **`"Salvar fornecedor"`**.

---

### Tela 7 — Histórico de Movimentações (`/estoque/movimentacoes`)

Extrato auditável de tudo o que entrou e saiu do estoque daquela unidade.

- **Filtros rápidos (`gap-3`)**:
  - `[ Todas ]` `[ 📥 Compras ]` `[ 🛠️ Saídas por OS ]` `[ ⚙️ Ajustes manuais ]`
- **Cada cartão do histórico mostra**:
  - Data e hora (`dd/mm/aaaa às HH:mm`).
  - Tipo de movimentação com ícone e badge:
    - `📥 Entrada de compra` (verde)
    - `🛠️ Saída por Ordem de Serviço` (azul)
    - `⚙️ Ajuste manual (Perda ou Sobra)` (laranja/cinza)
    - `↩️ Estorno de OS cancelada` (verde suave)
  - Variação de saldo: `+10 un` ou `-2 un` em negrito grande (`20px`).
  - Saldo resultante: `"Saldo após: 18 un (antes era 8 un)"`.
  - Motivo / Referência: `"NF 84521"`, `"OS #1042 - Placa ABC1D23"` ou `"Pneu avariado na montagem"`.
  - Quem fez: `"Registrado por: Roberto Dono"`.
  - Para o Dono: mostra o custo unitário da movimentação (`unit_cost`). Oculto para o Funcionário.

---

## 3. Mensagens Exatas de Sucesso e de Erro (`pt-BR`)

### Mensagens de Sucesso (`Toast` verde de 4 segundos)
- Ao cadastrar produto: `"✓ Produto cadastrado no estoque com sucesso!"`
- Ao atualizar produto: `"✓ Dados do produto atualizados!"`
- Ao registrar compra: `"✓ Entrada de compra registrada! Novo saldo: X unidades."`
- Ao registrar ajuste: `"✓ Estoque ajustado com sucesso! Novo saldo: X unidades."`
- Ao cadastrar fornecedor: `"✓ Fornecedor cadastrado com sucesso!"`

### Mensagens de Erro (1 frase: o que houve + o que fazer)
| Situação / Código da API | Mensagem Exata na Interface |
|---|---|
| Nome do produto vazio ou curto | `Digite o nome do produto (pelo menos 2 letras).` |
| Preço de venda zerado ou inválido | `Informe um preço de venda maior que zero.` |
| Preço de custo inválido | `Informe um preço de compra válido em reais.` |
| Medida de pneu vazia (quando categoria é Pneu) | `Digite ou escolha a medida do pneu para salvar.` |
| SKU já cadastrado nesta unidade (`409`) | `Este código SKU já está em uso por outro produto nesta unidade.` |
| Quantidade de compra menor que 1 | `A quantidade de compra deve ser de pelo menos 1 unidade.` |
| Saldo insuficiente no ajuste / OS (`409` `INSUFFICIENT_STOCK`) | `Estoque insuficiente. Não é possível retirar mais unidades do que o saldo atual.` |
| Motivo do ajuste não preenchido | `Escolha ou digite o motivo da alteração de estoque para salvar.` |
| Módulo estoque desligado na unidade (`403`) | `O módulo de Estoque está desligado nesta unidade no momento.` |
| Funcionário tentando alterar estoque ou custos (`403`) | `Apenas os donos da oficina podem alterar preços, custos e saldo de estoque.` |

---

## 4. Tabela Consolidada Oficial de `data-testid` — Módulo Estoque (`inventory`)

Esta tabela alinha estritamente os seletores para a implementação do Frontend (`T-012`) e a validação do Gerente de Testes (`T-013`).

### 4.1 Painel Principal de Estoque (`/estoque`)
| Elemento / Ação | `data-testid` |
|---|---|
| Campo de busca no estoque | `inventory-search-input` |
| Botão limpar busca no estoque | `inventory-search-clear` |
| Chip de filtro "Todos" | `inventory-filter-all` |
| Chip de filtro "Pneus" | `inventory-filter-tires` |
| Chip de filtro "Estoque baixo" | `inventory-filter-low-stock` |
| Banner de alerta de estoque baixo/zerado | `inventory-low-stock-alert-banner` |
| Botão "+ Cadastrar Produto / Pneu" (Dono) | `inventory-product-new-button` |
| Botão "Entrada de Compra" rápida (Dono) | `inventory-purchase-new-shortcut` |
| Botão "Fornecedores" (Dono) | `inventory-suppliers-shortcut` |
| Botão "Histórico de Movimentações" | `inventory-movements-shortcut` |
| Container da lista de produtos | `inventory-products-list` |
| Cartão individual de produto na lista | `inventory-product-card` (adicionar `data-product-id="<uuid>"`) |
| Cartão por ID específico | `inventory-product-card-<id>` |
| Selo de saldo atual no cartão | `inventory-card-stock-<id>` |
| Preço de venda no cartão | `inventory-card-sale-price-<id>` |
| Preço de custo e lucro no cartão (Dono) | `inventory-card-cost-margin-<id>` |
| Estado vazio da lista de estoque | `inventory-empty-state` |

### 4.2 Detalhe do Produto (`/estoque/produtos/:id`)
| Elemento / Ação | `data-testid` |
|---|---|
| Nome do produto no título | `product-detail-name` |
| Medida do pneu no detalhe | `product-detail-tire-measure` |
| Condição do pneu (`Novo` / `Usado`) | `product-detail-tire-condition` |
| Saldo atual em destaque | `product-detail-stock-quantity` |
| Estoque mínimo no detalhe | `product-detail-min-stock` |
| Localização física na oficina | `product-detail-location` |
| Preço de venda unitário | `product-detail-sale-price` |
| Bloco financeiro de custo e lucro (Dono) | `product-detail-financial-block` |
| Preço de custo unitário (Dono) | `product-detail-cost-price` |
| Lucro em R$ (Dono) | `product-detail-margin-amount` |
| Margem de lucro em % (Dono) | `product-detail-margin-percent` |
| Botão "Dar entrada de compra" no detalhe | `product-detail-purchase-button` |
| Botão "Ajustar estoque" no detalhe | `product-detail-adjust-button` |
| Botão "Editar cadastro" no detalhe | `product-detail-edit-button` |
| Botão "Ver histórico deste produto" | `product-detail-history-button` |
| Lista de movimentações recentes no detalhe | `product-detail-movements-list` |

### 4.3 Cadastro e Edição de Produto (`/estoque/produtos/novo` e `/editar`)
| Elemento / Ação | `data-testid` |
|---|---|
| Botão de categoria Pneu | `product-category-option-TIRE` |
| Botão de categoria Peça | `product-category-option-PART` |
| Botão de categoria Óleo/Fluido | `product-category-option-FLUID` |
| Botão de categoria Acessório | `product-category-option-ACCESSORY` |
| Botão de categoria Outro | `product-category-option-OTHER` |
| Botão condição Pneu Novo | `tire-condition-option-NEW` |
| Botão condição Pneu Usado/Remold | `tire-condition-option-USED` |
| Input Medida do Pneu | `product-form-tire-measure-input` |
| Chip de medida rápida de pneu | `tire-measure-chip-<medida>` *(ex.: `tire-measure-chip-175-70-r14`, `tire-measure-chip-90-90-18`)* |
| Input Marca do Pneu | `product-form-tire-brand-input` |
| Input Modelo do Pneu | `product-form-tire-model-input` |
| Input Nome do Produto | `product-form-name-input` |
| Input Código SKU | `product-form-sku-input` |
| Input Preço de Venda (R$) | `product-form-sale-price-input` |
| Input Preço de Custo (R$) | `product-form-cost-price-input` |
| Bloco de lucro/margem calculado ao vivo | `product-form-live-margin-preview` |
| Input Quantidade Inicial de Estoque | `product-form-initial-stock-input` |
| Input Estoque Mínimo para Alerta | `product-form-min-stock-input` |
| Input Localização Física | `product-form-location-input` |
| Select Fornecedor Padrão | `product-form-supplier-select` |
| Botão Salvar Produto / Alterações | `product-form-submit-button` |
| Banner de erro no formulário de produto | `product-form-error-banner` |

### 4.4 Entrada de Compra (`/estoque/compras/nova`)
| Elemento / Ação | `data-testid` |
|---|---|
| Seletor / Identificação do produto da compra | `purchase-form-product-select` |
| Input Quantidade de Compra | `purchase-form-quantity-input` |
| Chips de quantidade rápida (+5, +10, +20, +50) | `purchase-qty-chip-<N>` *(ex.: `purchase-qty-chip-10`)* |
| Input Custo Unitário Pago | `purchase-form-unit-cost-input` |
| Total da compra calculado | `purchase-form-total-cost-preview` |
| Switch/Checkbox Atualizar Preço de Custo no Cadastro | `purchase-form-update-cost-toggle` |
| Select Fornecedor da Compra | `purchase-form-supplier-select` |
| Input Número da Nota / Recibo | `purchase-form-invoice-input` |
| Input Observações da Compra | `purchase-form-notes-input` |
| Botão Confirmar Entrada de Compra | `purchase-form-submit-button` |
| Banner de erro na entrada de compra | `purchase-form-error-banner` |

### 4.5 Acerto / Ajuste Manual de Estoque (`/estoque/ajustes/novo`)
| Elemento / Ação | `data-testid` |
|---|---|
| Seletor / Identificação do produto a ajustar | `adjustment-form-product-select` |
| Botão modo "Saída / Perda" | `adjustment-mode-subtraction` |
| Botão modo "Sobra / Entrada" | `adjustment-mode-addition` |
| Botão modo "Definir Contagem Exata" | `adjustment-mode-exact-count` |
| Input Quantidade / Novo Saldo | `adjustment-form-quantity-input` |
| Prévia do novo saldo resultante | `adjustment-form-new-balance-preview` |
| Chips de motivo sugerido | `adjustment-reason-chip-<slug>` *(ex.: `adjustment-reason-chip-physical-count`, `adjustment-reason-chip-damaged-tire`, `adjustment-reason-chip-internal-use`)* |
| Input Texto do Motivo | `adjustment-form-reason-input` |
| Botão Salvar Ajuste de Estoque | `adjustment-form-submit-button` |
| Banner de erro no ajuste de estoque | `adjustment-form-error-banner` |

### 4.6 Fornecedores e Histórico (`/estoque/fornecedores` e `/estoque/movimentacoes`)
| Elemento / Ação | `data-testid` |
|---|---|
| Botão "+ Cadastrar Fornecedor" | `supplier-new-button` |
| Input Nome do Fornecedor | `supplier-form-name-input` |
| Input Telefone / WhatsApp do Fornecedor | `supplier-form-phone-input` |
| Input CPF/CNPJ do Fornecedor | `supplier-form-cpfcnpj-input` |
| Input Observações do Fornecedor | `supplier-form-notes-input` |
| Botão Salvar Fornecedor | `supplier-form-submit-button` |
| Lista de fornecedores | `suppliers-list` |
| Cartão de fornecedor | `supplier-card-<id>` |
| Filtro de tipo de movimentação | `movements-filter-type-<TYPE>` *(ex.: `ALL`, `PURCHASE_ENTRY`, `WORK_ORDER_OUT`, `MANUAL_ADJUSTMENT`)* |
| Lista de histórico de movimentações | `stock-movements-list` |
| Cartão individual de movimentação | `stock-movement-card-<id>` |

---

## 5. Parecer e Refinamentos da Auditoria de UX (Fase 2 — T-014)

A auditoria ergonômica com Playwright e subagente crítico (`design-critic`) homologou a conformidade das telas em 16 de Novembro de 2026 ([auditoria-ux-fase-2.md](../auditoria-ux-fase-2.md)).

### Diretrizes de Evolução Contínua Incorporadas ao Design:
1. **Acessibilidade nos Cartões de Produto**: Todos os cartões clicáveis na listagem de estoque adotam semântica de botão interativo (`role="button"`, `tabIndex={0}`) e suporte aos atalhos de teclado `Enter` e `Espaço`.
2. **Espaçamento de Chips de Quantidade de Compra**: Em viewports ultracompactos (360px), a grade de chips rápidos de compra organiza-se em 2 colunas com `gap-3` (12px), assegurando largura generosa para dedos calejados ou com graxa.
3. **Paginação com Botão Explícito**: Catálogos com mais de 100 itens cadastrados utilizam botão de 56px de altura ("Carregar mais produtos") para evitar consumo involuntário de dados móveis no pátio.
4. **Sinalização Visual Reforçada no Detalhe**: Produtos com estoque baixo ou zerado exibem selo visual destacado (`⚠️ ESTOQUE CRÍTICO` ou `🚫 ZERADO`) ao lado do saldo, visível mesmo sob luz solar extrema.

