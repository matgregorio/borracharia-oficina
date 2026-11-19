# Fluxo: Busca Rápida, Clientes e Veículos Compartilhados (`nucleo-clientes-e-veiculos.md`)

Este documento especifica o fluxo de busca por placa ou nome, listagem, visualização e cadastro/edição de **Clientes** e **Veículos**.

> **Regra de negócio central**: O cadastro de Clientes e Veículos pertence ao **Núcleo Compartilhado**. Um cliente ou veículo cadastrado na **Borracharia** aparece imediatamente na **Mecânica de Motos** (e vice-versa).

---

## 1. Contagem de Passos a Partir da Tela Inicial (Máximo 3 Passos)

### Fluxo A — Encontrar cliente ou veículo pela placa ou nome (2 passos)
1. **Passo 1**: Na Tela Inicial (`/`), digitar a placa (ex.: `ABC1D23`) ou nome (ex.: `Carlão`) no campo **Busca Rápida** e tocar em **`Buscar`** (ou tocar em `🚗 Clientes` na barra inferior).
2. **Passo 2**: Tocar no cartão do cliente ou veículo encontrado para abrir a **Ficha Completa do Cliente** com todos os veículos dele.

### Fluxo B — Cadastrar novo cliente e veículo (3 passos)
1. **Passo 1**: Na Tela Inicial (`/`), tocar no botão grande **`+ Cadastrar Novo Cliente`** (ou no botão fixo de rodapé).
2. **Passo 2**: Preencher **Nome** e **WhatsApp** e tocar em **`Salvar cliente`** → abre a ficha do cliente recém-criado já com destaque para adicionar o veículo.
3. **Passo 3**: Tocar em **`+ Adicionar veículo deste cliente`**, escolher o tipo (`Carro`, `Moto`, `Caminhão`, `Trator`), digitarPlaca/Marca/Modelo e tocar em **`Salvar veículo`**.

---

## 2. Passo a Passo de Telas e Layouts (`360px`)

### Tela 1 — Busca e Lista de Clientes e Veículos (`/clientes` e `/veiculos`)

A tela possui um campo de busca sempre fixo no topo e duas abas grandes (`48px` de altura) para alternar a visualização entre **Clientes** (`GET /api/v1/clients?q=...`) e **Placas / Veículos** (`GET /api/v1/vehicles?q=...`).

> **Importante**: A busca de Clientes (`GET /api/v1/clients?q=...`) também encontra o cliente se o usuário digitar a **placa do veículo**, o **apelido** ou o **telefone**!

#### Ordem de Prioridade dos Elementos
1. **Cabeçalho (`TopHeader`)** com a unidade ativa e indicação `"Cadastro compartilhado entre as 2 unidades"`.
2. **Campo de Busca em Destaque (`SearchInput`, `56px`)**:
   - Rótulo: `"Buscar por placa, nome, apelido ou WhatsApp"`
   - Botão `[Limpar]` dentro do campo quando houver texto.
3. **Abas de Visualização (`48px`)**:
   - `[ 👥 Clientes (24) ]` | `[ 🚗 Placas / Veículos (31) ]`
4. **Lista de Cartões Grandes** (clientes ou veículos).
5. **Barra de Ação Inferior (`BottomActionBar`)**:
   - Na aba Clientes: botão grande **`+ Cadastrar novo cliente`** (`56px`).
   - Na aba Veículos: botão grande **`+ Cadastrar novo veículo`** (`56px`).

#### Esquema de Layout — Lista de Clientes (`360px`)
```text
+------------------------------------+
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] |
| Clientes e Veículos (Compartilhado)|
+------------------------------------+
| Buscar por placa, nome ou telefone |
| +--------------------------------+ |
| | 🔍 ABC1D23              [Limpar]| | <-- 56px altura
| +--------------------------------+ |
|                                    |
| [ 👥 Clientes ✓ ] [ 🚗 Veículos  ] | <-- Abas 48px altura
|                                    |
| +--------------------------------+ |
| | Carlos Eduardo Silva       [›] | | <-- 20px Bold
| | Apelido: Carlão da Combi       | |
| | 📱 (11) 98888-7777             | |
| | [🚗 2 veículos] [Fiado: R$ 300]| | <-- "Fiado: R$ 300" SÓ p/ DONO
| +--------------------------------+ |
|                                    |
| +--------------------------------+ |
| | Maria Aparecida Souza      [›] | |
| | 📱 (11) 97777-6666             | |
| | [🏍️ 1 veículo ] [Sem fiado    ]| | <-- FUNCIONÁRIO vê só "[1 veículo]"
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |   + Cadastrar novo cliente     | | <-- 56px, Azul (#1E40AF)
| +--------------------------------+ |
+------------------------------------+
|  🏠 Início | 🚗 Clientes | ⚙️ Ajustes|
+------------------------------------+
```

#### Esquema de Layout — Aba de Veículos (`360px`)
```text
+------------------------------------+
| [ 👥 Clientes   ] [ 🚗 Veículos ✓] |
|                                    |
| Filtrar tipo:                      |
| [Todos] [🚗Carro] [🏍️Moto] [🚛Cam.] | <-- Chips de 48px
|                                    |
| +--------------------------------+ |
| | [ ABC1D23 ]   🏍️ Moto      [›] | | <-- Placa em 22px Mono Bold
| | Honda CG 160 Titan (2022)      | |
| | Cor: Vermelha                  | |
| | 👤 Dono: Carlos Eduardo Silva  | |
| +--------------------------------+ |
| +--------------------------------+ |
| | [ XYZ9876 ]   🚜 Trator    [›] | |
| | Massey Ferguson 275            | |
| | Obs: Pneu traseiro 18.4-30     | |
| | 👤 Dono: Fazenda Boa Vista     | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |   + Cadastrar novo veículo     | | <-- 56px
| +--------------------------------+ |
+------------------------------------+
```

#### Estados Vazios (`EmptyState`) na Lista
1. **Nenhum resultado para a busca digitada** (`data-testid="clients-empty-search"`):
   ```text
   +------------------------------------+
   |        🔍 Não encontramos          |
   |          "JOSE9999"                |
   |                                    |
   | Confira se digitou certo ou        |
   | cadastre este cliente agora mesmo. |
   |                                    |
   | +--------------------------------+ |
   | |  + Cadastrar novo cliente      | | <-- 56px
   | +--------------------------------+ |
   | +--------------------------------+ |
   | |         Limpar busca           | | <-- 48px secundário
   | +--------------------------------+ |
   +------------------------------------+
   ```
2. **Nenhum cliente cadastrado ainda no sistema** (`data-testid="clients-empty-state"`):
   - Título: `"Nenhum cliente cadastrado ainda"`
   - Texto: `"Toque no botão abaixo para cadastrar o primeiro cliente da oficina."`

---

### Tela 2 — Ficha de Detalhes do Cliente (`/clientes/:id`)

Exibe todos os dados do cliente (`GET /api/v1/clients/{client_id}`) e a lista completa de veículos dele (`vehicles`).

#### Diferença Crítica por Perfil: DONO (`OWNER`) vs FUNCIONÁRIO (`EMPLOYEE`)
- **Visão do DONO (`OWNER`)**: vê o cartão **"Limite de Fiado Autorizado"** em `R$` (ex.: `R$ 300,00`, ou `R$ 0,00 — Sem fiado liberado`) e pode alterar esse valor ao editar o cliente.
- **Visão do FUNCIONÁRIO (`EMPLOYEE`)**: **NÃO vê** o bloco de limite de fiado na ficha nem no formulário de edição (o backend também oculta/restringe conforme `DEC-005`).

#### Esquema de Layout — Ficha do Cliente (`360px`)
```text
+------------------------------------+
| [← Voltar]   Ficha do Cliente      |
+------------------------------------+
| Carlos Eduardo Silva               | <-- 22px Bold
| Apelido: Carlão da Combi           |
| 📱 WhatsApp: (11) 98888-7777       |
| 📄 CPF/CNPJ: 123.456.789-00        |
| 📝 Obs: Cliente antigo, paga dia 5 |
| Cadastrado em: 15/11/2026          |
|                                    |
| +--------------------------------+ |
| | 💰 Limite de Fiado (Só Dono)   | | <-- BLOCO EXCLUSIVO DO DONO
| |    R$ 300,00                   | |
| +--------------------------------+ |
|                                    |
| [ ✏️ Editar dados do cliente ]     | <-- Botão secundário 48px
|                                    |
| ---------------------------------- |
| VEÍCULOS DESTE CLIENTE (2)         |
|                                    |
| +--------------------------------+ |
| | [ ABC1D23 ]  🏍️ Moto  [Editar] | |
| | Honda CG 160 Titan • 2022      | |
| | Cor: Vermelha                  | |
| +--------------------------------+ |
| +--------------------------------+ |
| | [ FGH4J56 ]  🚗 Carro [Editar] | |
| | VW Saveiro • 2019 • Branca     | |
| | Obs: Pneu 205/60 R15           | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| | + Adicionar veículo ao cliente | | <-- Ação principal no rodapé (56px)
| +--------------------------------+ |
+------------------------------------+
```

---

### Tela 3 — Cadastro e Edição de Cliente (`/clientes/novo` e `/clientes/:id/editar`)

Formulário pensado para **digitação mínima**: apenas **Nome** e **Telefone/WhatsApp** são obrigatórios!

#### Ordem de Prioridade dos Campos
1. **Nome completo do cliente** *(obrigatório)*:
   - Rótulo: `"Nome do cliente"`
   - Placeholder: `"Ex.: Carlos Eduardo Silva"`
2. **Telefone / WhatsApp** *(obrigatório)*:
   - Rótulo: `"Telefone / WhatsApp (com DDD)"`
   - Placeholder: `"Ex.: (11) 98888-7777"`
   - Teclado: `type="tel" inputMode="tel"` (abre teclado numérico grande de telefone).
3. **Apelido ou nome conhecido** *(opcional)*:
   - Rótulo: `"Apelido ou empresa (opcional)"`
   - Placeholder: `"Ex.: Carlão da Combi, Fazenda São José"`
4. **Limite de Fiado em R$** *(SOMENTE PARA `OWNER` — invisível para `EMPLOYEE`)*:
   - Rótulo: `"Limite de fiado permitido (R$)"`
   - Prefixo fixo: `"R$"` | Valor inicial: `"0,00"`
   - Teclado: `inputMode="decimal"`
   - **Botões rápidos de valor (`48px` de altura)** logo abaixo do campo para preencher com 1 toque sem digitar:
     - `[ R$ 0 (Sem fiado) ]` `[ R$ 100 ]` `[ R$ 200 ]` `[ R$ 500 ]` `[ R$ 1.000 ]`
5. **CPF ou CNPJ** *(opcional)*:
   - Rótulo: `"CPF ou CNPJ (opcional)"`
   - Placeholder: `"Somente números"`
   - Teclado: `inputMode="numeric"`
6. **Observações** *(opcional)*:
   - Rótulo: `"Observações (opcional)"`
   - Placeholder: `"Ex.: Paga todo dia 10, recado com a esposa"`
7. **Status Ativo/Inativo** *(apenas na tela de Edição)*:
   - Interruptor claro: `"Cliente ativo no sistema"`.
8. **Botão Principal Fixo no Rodapé (`56px`)**:
   - No cadastro: **`"Salvar cliente"`** (Carregando: `"Salvando cliente..."` — bloqueia duplo toque).
   - Na edição: **`"Salvar alterações"`** (Carregando: `"Salvando..."`).

#### Esquema de Layout — Novo Cliente (`360px`)
```text
+------------------------------------+
| [← Voltar]   Novo Cliente          |
+------------------------------------+
| Cadastro válido para a Borracharia |
| e para a Mecânica de Motos.        |
|                                    |
| Nome do cliente *                  |
| +--------------------------------+ |
| | Carlos Eduardo Silva           | | <-- 56px
| +--------------------------------+ |
|                                    |
| Telefone / WhatsApp (com DDD) *    |
| +--------------------------------+ |
| | (11) 98888-7777                | | <-- 56px, teclado numérico tel
| +--------------------------------+ |
|                                    |
| Apelido ou empresa (opcional)      |
| +--------------------------------+ |
| | Carlão da Combi                | |
| +--------------------------------+ |
|                                    |
| Limite de fiado (R$) [Só Dono]     | <-- Oculto para FUNCIONÁRIO
| +--------------------------------+ |
| | R$  300,00                     | | <-- 56px, teclado numérico
| +--------------------------------+ |
| Toque rápido:                      |
| [ R$ 0 ] [ R$ 100 ] [ R$ 300 ]     | <-- Botões 48px
|                                    |
| CPF ou CNPJ (opcional)             |
| +--------------------------------+ |
| | 123.456.789-00                 | |
| +--------------------------------+ |
|                                    |
| Observações (opcional)             |
| +--------------------------------+ |
| | Cliente antigo                 | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |         Salvar cliente         | | <-- 56px, bloqueia duplo clique
| +--------------------------------+ |
+------------------------------------+
```

---

### Tela 4 — Cadastro e Edição de Veículo (`/veiculos/novo` e `/veiculos/:id/editar`)

Pode ser aberta direto da Ficha do Cliente (`/clientes/:id` → já traz o `client_id` e o nome do cliente selecionado no topo) ou pela aba de Veículos (`/veiculos` → permite escolher o cliente na busca rápida).

#### Ordem de Prioridade dos Campos
1. **Cliente dono do veículo** *(obrigatório)*:
   - Se veio da ficha do cliente: mostra cartão fixo `"👤 Cliente: Carlos Eduardo Silva"` com botão `"Trocar"`.
   - Se abriu avulso (`/veiculos/novo`): campo de seleção/busca que **inicia sempre vazio (`clientId = ""`)**. **É estritamente proibido pré-selecionar o primeiro cliente alfabético da lista**, para evitar que o borracheiro na pressa associe o veículo à conta errada. Caso submetido sem seleção, valida com erro claro: `"Escolha o cliente dono do veículo antes de salvar."`.
2. **Tipo de Veículo** *(obrigatório — grade 2x2 de botões grandes de `64px` de altura com ícone + texto, zero digitação)*:
   - `[ 🚗 Carro ]` (`CAR`)
   - `[ 🏍️ Moto ]` (`MOTORCYCLE`) — já vem pré-selecionado se a unidade ativa for `Mecânica de Motos`!
   - `[ 🚛 Caminhão / Ônibus ]` (`TRUCK_BUS`)
   - `[ 🚜 Trator / Agrícola ]` (`TRACTOR_AGRI`)
3. **Placa do Veículo** *(obrigatório)*:
   - Rótulo: `"Placa do veículo"`
   - Placeholder: `"Ex.: ABC1D23 ou ABC1234"`
   - Comportamento: letras grandes monoespaçadas (`24px`), converte automaticamente para maiúsculas e retira hífen/espaço antes de validar e enviar.
4. **Marca** *(obrigatório)*:
   - Rótulo: `"Marca"`
   - Placeholder: `"Ex.: Honda, Volkswagen, Pirelli..."`
   - **Chips de preenchimento em 1 toque (`44px–48px`)** abaixo do campo que mudam conforme o Tipo de Veículo escolhido:
     - Se `Moto`: `[ Honda ]` `[ Yamaha ]` `[ Suzuki ]` `[ Haojue ]` `[ Shineray ]`
     - Se `Carro`: `[ VW ]` `[ Fiat ]` `[ Chevrolet ]` `[ Ford ]` `[ Toyota ]` `[ Hyundai ]`
     - Se `Caminhão / Ônibus`: `[ Mercedes-Benz ]` `[ Volksw. Caminhões ]` `[ Scania ]` `[ Volvo ]` `[ Iveco ]`
     - Se `Trator / Agrícola`: `[ Massey Ferguson ]` `[ Valtra ]` `[ John Deere ]` `[ New Holland ]`
5. **Modelo** *(obrigatório)*:
   - Rótulo: `"Modelo"`
   - Placeholder: `"Ex.: CG 160 Titan, Gol, Strada, MF 275"`
6. **Ano** *(opcional, teclado numérico 4 dígitos)* e **Cor** *(opcional, com chips `[ Prata ]` `[Preto]` `[Branco]` `[Vermelho]`)*:
   - Lado a lado para economizar rolagem.
7. **Observações do Veículo** *(opcional)*:
   - Rótulo: `"Observações / Medida do pneu (opcional)"`
   - Placeholder: `"Ex.: Pneu 175/70 R14, parafuso antifurto no porta-luvas"`
8. **Botão Principal Fixo no Rodapé (`56px`)**:
   - **`"Salvar veículo"`** (Carregando: `"Salvando veículo..."`).

#### Esquema de Layout — Novo Veículo (`360px`)
```text
+------------------------------------+
| [← Voltar]   Novo Veículo          |
+------------------------------------+
| 👤 Cliente: Carlos Eduardo Silva   |
|                                    |
| Qual é o tipo de veículo? *        |
| +---------------+ +--------------+ |
| | 🚗            | | 🏍️ ✓         | | <-- Botões 64px altura
| | Carro         | | Moto         | |     Borda azul + fundo claro
| +---------------+ +--------------+ |     no selecionado
| +---------------+ +--------------+ |
| | 🚛            | | 🚜           | |
| | Caminhão /    | | Trator /     | |
| | Ônibus        | | Agrícola     | |
| +---------------+ +--------------+ |
|                                    |
| Placa do veículo *                 |
| +--------------------------------+ |
| | ABC1D23                        | | <-- 56px, fonte Mono 24px Bold
| +--------------------------------+ |
|                                    |
| Marca *                            |
| +--------------------------------+ |
| | Honda                          | |
| +--------------------------------+ |
| Toque rápido:                      |
| [ Honda ] [ Yamaha ] [ Suzuki ]    | <-- Chips 48px
|                                    |
| Modelo *                           |
| +--------------------------------+ |
| | CG 160 Titan                   | |
| +--------------------------------+ |
|                                    |
| Ano (opcional)   | Cor (opcional)  |
| +--------------+ | +-------------+ |
| | 2022         | | | Vermelha    | |
| +--------------+ | +-------------+ |
|                                    |
| Observações / Medida de pneu (opc) |
| +--------------------------------+ |
| | Pneu traseiro 100/80-18        | |
| +--------------------------------+ |
+------------------------------------+
| +--------------------------------+ |
| |         Salvar veículo         | | <-- 56px, bloqueia duplo toque
| +--------------------------------+ |
+------------------------------------+
```

---

## 3. Mensagens Exatas de Sucesso e de Erro

### Mensagens de Sucesso (`Toast` verde no topo)
- Ao criar cliente: `"✓ Cliente cadastrado com sucesso!"`
- Ao atualizar cliente: `"✓ Dados do cliente atualizados!"`
- Ao criar veículo: `"✓ Veículo placa ABC1D23 cadastrado!"`
- Ao atualizar veículo: `"✓ Dados do veículo atualizados!"`

### Mensagens de Erro (1 frase: o que houve + o que fazer)
| Situação / Código da API | Mensagem Exata na Interface |
|---|---|
| Nome do cliente vazio (`400` / local) | `Digite o nome do cliente (pelo menos 2 letras).` |
| Telefone do cliente vazio ou curto (`400` / local) | `Digite o telefone ou WhatsApp com DDD (pelo menos 8 números).` |
| CPF/CNPJ já cadastrado em outro cliente (`409`) | `Já existe um cliente cadastrado com este CPF ou CNPJ. Busque pelo número na lista.` |
| Funcionário tentando enviar `credit_limit` (`403`) | `Apenas os donos podem definir ou mudar o limite de fiado.` |
| Placa vazia ou com menos de 7 caracteres (`400` / local) | `Digite os 7 caracteres da placa sem traço (ex.: ABC1D23 ou ABC1234).` |
| Placa já cadastrada no sistema (`409`) | `A placa ABC1D23 já está cadastrada no sistema. Busque a placa na tela de clientes.` |
| Marca ou Modelo do veículo vazios (`400` / local) | `Preencha a marca e o modelo do veículo para salvar.` |
| Ano inválido (`< 1930` ou `> 2100`) | `Digite um ano válido com 4 números (ex.: 2018).` |

---

## 4. Tabela de `data-testid` de Clientes e Veículos

| Elemento / Ação | `data-testid` |
|---|---|
| Campo de busca unificada na tela de Clientes/Veículos | `clients-search-input` |
| Botão limpar busca | `clients-search-clear` |
| Aba "Clientes" | `tab-view-clients` |
| Aba "Placas / Veículos" | `tab-view-vehicles` |
| Lista de cartões de clientes | `clients-list` |
| Cartão individual de cliente na lista | `client-card-<client_id>` (e atributo genérico `data-testid="client-card"`) |
| Estado vazio (nenhum cliente / busca sem resultado) | `clients-empty-state` |
| Botão "+ Cadastrar novo cliente" | `client-new-button` |
| Nome do cliente na ficha de detalhes | `client-detail-name` |
| Bloco de limite de fiado na ficha (`OWNER` apenas) | `client-detail-credit-limit` |
| Botão "Editar dados do cliente" | `client-edit-button` |
| Botão "+ Adicionar veículo ao cliente" na ficha | `client-add-vehicle-button` |
| Campo Nome no formulário de cliente | `client-form-fullname-input` |
| Campo Telefone/WhatsApp no formulário de cliente | `client-form-phone-input` |
| Campo Apelido no formulário de cliente | `client-form-nickname-input` |
| Campo Limite de Fiado (`R$`) no formulário (`OWNER`) | `client-form-credit-limit-input` |
| Chips de sugestão de limite de fiado (`0`, `100`, `200`, `500`) | `client-credit-chip-<valor>` *(ex.: `client-credit-chip-300`)* |
| Campo CPF/CNPJ no formulário de cliente | `client-form-cpfcnpj-input` |
| Campo Observações no formulário de cliente | `client-form-notes-input` |
| Botão Salvar no formulário de cliente | `client-form-submit-button` |
| Banner de erro no formulário de cliente | `client-form-error-banner` |
| Lista de cartões de veículos | `vehicles-list` |
| Cartão individual de veículo | `vehicle-card-<license_plate>` (e genérico `data-testid="vehicle-card"`) |
| Filtro por tipo de veículo na lista | `vehicle-filter-type-<TYPE>` *(ex.: `ALL`, `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`)* |
| Botão "+ Cadastrar novo veículo" | `vehicle-new-button` |
| Seletor de cliente no formulário de veículo | `vehicle-form-client-select` |
| Botões de tipo de veículo no formulário | `vehicle-type-option-CAR`, `vehicle-type-option-MOTORCYCLE`, `vehicle-type-option-TRUCK_BUS`, `vehicle-type-option-TRACTOR_AGRI` |
| Campo Placa no formulário de veículo | `vehicle-form-plate-input` |
| Campo Marca no formulário de veículo | `vehicle-form-brand-input` |
| Campo Modelo no formulário de veículo | `vehicle-form-model-input` |
| Campo Ano no formulário de veículo | `vehicle-form-year-input` |
| Campo Cor no formulário de veículo | `vehicle-form-color-input` |
| Campo Observações no formulário de veículo | `vehicle-form-notes-input` |
| Botão Salvar no formulário de veículo | `vehicle-form-submit-button` |
| Banner de erro no formulário de veículo | `vehicle-form-error-banner` |
