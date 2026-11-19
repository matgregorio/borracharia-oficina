# Fluxo: Ordens de Serviço, Orçamentos e WhatsApp (`os-orcamentos-e-whatsapp.md`)

Este documento especifica a experiência de uso, layouts mobile-first (`360x800`), textos exatos, microcopy, estados visuais e tabela consolidada de atributos `data-testid` para os módulos da **Fase 3**:
1. **Ordens de Serviço (`work_orders`)** — Rota base `/ordens-servico`
2. **Orçamentos (`quotes`)** — Rota base `/orcamentos`
3. **WhatsApp (`whatsapp`)** — Disparos e deep links contextuais

---

## 1. Princípios de Design e Regras do Chão de Oficina

1. **Abertura em até 3 passos no celular:** O atendente ou borracheiro com pressa no pátio abre a OS em no máximo 3 toques/telas: selecionar veículo/cliente → relatar problema e checklist rápido → salvar.
2. **Checklist Visual de Entrada:** Combustível informado em chips gráficos (`Vazio`, `1/4`, `1/2`, `3/4`, `Cheio`), odômetro numérico e avarias prévias para proteger a oficina contra acusações de danos.
3. **Inclusão Ágil de Itens (Peças + Mão de Obra):** Busca rápida conectada ao catálogo de estoque da Fase 2 (`inventory`), exibindo saldo atual disponível e preço de venda, mais campo de mão de obra avulsa.
4. **Segregação Estrita Dono (`OWNER`) vs Funcionário (`EMPLOYEE`):**
   - **Dono:** Visualiza custo pago das peças, margem em `%` e lucro bruto em `R$` na OS e no orçamento.
   - **Funcionário:** Visualiza estritamente os preços de venda cobrados do cliente. Custos, margens e lucro permanecem **100% omitidos** da interface e dos schemas de API.
5. **Máquina de Estados Visual:** Cores e ícones de alto contraste para status (`ABERTA`, `EM ANDAMENTO`, `AGUARDANDO PEÇAS`, `CONCLUÍDA`, `CANCELADA`), com transição de 1 toque no topo da ficha.
6. **Conversão de Orçamento em 1 Toque:** Orçamento aprovado vira OS instantaneamente pelo botão `⚡ Converter em OS`, migrando todos os itens, cliente e veículo.
7. **WhatsApp Sem Fricção nem Custo:** Disparo direto via deep link `https://wa.me/55{phone}?text={mensagem_formatada}`, sem gateways caros e permitindo envio pelo WhatsApp do celular da oficina.
8. **Ergonomia do Pátio (Regras `T-008` e `DEC-006`):**
   - Áreas de toque de no mínimo 48px (56px para ações principais);
   - Espaçamento protetivo de `12px` (`gap-3`) entre botões pareados em 2 colunas;
   - Sem sobreposição de barras: telas-raiz (`/ordens-servico` e `/orcamentos`) usam exclusivamente `BottomNav`; formulários e detalhes usam `BottomActionBar` (`56px`) com a `BottomNav` oculta;
   - Marcador visual `✓` em todos os chips e estados selecionados;
   - Bordas reforçadas `border-2 border-border-strong` para leitura legível sob sol intenso.

---

## 2. Contagem de Passos a Partir da Tela Inicial

### Fluxo A — Abrir uma nova Ordem de Serviço (3 passos)
1. **Passo 1 (Home):** Tocar no atalho grande **`🛠️ Nova OS`** (ou na aba `Ordens de Serviço` da `BottomNav` e botão `+ Nova OS`).
2. **Passo 2 (Seleção e Checklist):** Localizar o veículo pela placa (ex.: `ABC-1D23`) ou cliente pelo nome, escolher o nível de combustível nos chips e relatar o serviço (ex.: *"Troca de 2 pneus dianteiros e alinhamento"*).
3. **Passo 3 (Salvar):** Tocar no botão fixo na base **`SALVAR E ABRIR OS`**. A OS é criada com número sequencial (ex.: `#0001`) e tela de detalhes aberta para adição de peças ou conclusão.

### Fluxo B — Concluir uma OS e avisar o cliente no WhatsApp (2 passos)
1. **Passo 1:** Na tela da OS (`/ordens-servico/:id`), tocar no botão **`✓ Concluir Serviço`**. O sistema dá baixa atômica no estoque das peças utilizadas.
2. **Passo 2:** Na tela de sucesso, tocar no botão verde **`📲 Avisar no WhatsApp`**. Abre o WhatsApp do cliente com mensagem polida informando que o veículo está pronto.

### Fluxo C — Elaborar Orçamento e Converter em OS (3 passos)
1. **Passo 1:** Acessar `/orcamentos/novo`, escolher cliente/veículo e adicionar os serviços e peças previstos.
2. **Passo 2:** Enviar orçamento ao cliente com o botão `📲 Enviar no WhatsApp`.
3. **Passo 3:** Com o aceite do cliente, tocar no botão **`⚡ Converter em OS`**. O orçamento muda para `CONVERTIDO` e a OS nasce aberta com todos os itens prontos para execução.

---

## 3. Especificação Detalhada das Telas

### 3.1 Tela Principal de Ordens de Serviço (`/ordens-servico`)
- **Tipo de Tela:** Raiz de módulo (`showBottomNav={true}`, sem barra dupla).
- **Cabeçalho:** Título `"Ordens de Serviço"`, badge da unidade ativa e contador de OSs em andamento.
- **Campo de Busca:** `SearchInput` com altura de 56px (`data-testid="work-orders-search-input"`), permitindo busca por placa, nome do cliente ou número da OS.
- **Filtros Rápidos em Chips (`gap-3`, altura 48px):**
  - `Todas (X)` `[data-testid="work-orders-filter-ALL"]`
  - `🟡 Na Fila (X)` `[data-testid="work-orders-filter-OPEN"]`
  - `🔵 Em Serviço (X)` `[data-testid="work-orders-filter-IN_PROGRESS"]`
  - `🟠 Aguardando Peça (X)` `[data-testid="work-orders-filter-WAITING_PARTS"]`
  - `🟢 Prontas / Concluídas (X)` `[data-testid="work-orders-filter-COMPLETED"]`
- **Ação Primária:** Botão largo `+ NOVA ORDEM DE SERVIÇO` (56px, `data-testid="work-orders-new-button"`).
- **Atalho de Orçamentos:** Botão secundário `📋 Orçamentos` (`data-testid="work-orders-quotes-shortcut"`).
- **Lista de Cartões de OS (`data-testid="work-orders-list"`):**
  - Cada cartão (`data-testid="work-order-card"`) possui:
    - Topo: Número sequencial em destaque `#0042` (`text-xl font-black`), placa do veículo em caixa com borda grossa (ex.: `[ ABC-1D23 ]`) e badge do status atual;
    - Meio: Nome do cliente, descrição resumida do serviço solicitado e técnico responsável;
    - Rodapé: Tempo decorrido desde a abertura (ex.: `Há 45 min`) e valor total cobrado em destaque (`R$ 380,00` em `text-xl font-black`);
    - Visão OWNER: Dono visualiza badge discreta com lucro previsto da OS (ex.: `Lucro: R$ 140,00`). Funcionário **nunca** visualiza esse dado.

### 3.2 Cadastro / Abertura de OS (`/ordens-servico/nova`)
- **Tipo de Tela:** Formulário (`showBottomNav={false}`, `bottomAction` fixo de 56px).
- **Bloco 1 — Veículo e Cliente:**
  - Campo com autocomplete ou seleção por placa/nome com atalho `+ Cadastrar Novo Veículo/Cliente` se não encontrado.
- **Bloco 2 — Checklist de Entrada Rápido:**
  - **Nível de Combustível (5 chips horizontais, 48px, `gap-2`):**
    - `Reserva` (`data-testid="checklist-fuel-EMPTY"`)
    - `1/4` (`data-testid="checklist-fuel-ONE_QUARTER"`)
    - `1/2` (`data-testid="checklist-fuel-HALF"`)
    - `3/4` (`data-testid="checklist-fuel-THREE_QUARTERS"`)
    - `Cheio` (`data-testid="checklist-fuel-FULL"`)
  - **Quilometragem / Horímetro:** Campo numérico largo (`data-testid="checklist-odometer-input"`).
  - **Relato do Cliente:** Campo de texto (`data-testid="work-order-description-input"`) com atalhos rápidos ("Furo no pneu", "Alinhamento e Balanceamento", "Troca de óleo", "Barulho na suspensão").
  - **Avarias Prévias / Pertences:** Campo opcional (`data-testid="checklist-notes-input"`) para resguardar a oficina.
- **Botão Fixo na Base:**
  - `SALVAR E ABRIR ORDEM DE SERVIÇO` (56px, `data-testid="work-order-form-submit-button"`).

### 3.3 Detalhes e Gestão da OS (`/ordens-servico/:id`)
- **Tipo de Tela:** Ficha de Execução (`showBottomNav={false}`, `bottomAction` contextual).
- **Cabeçalho:** Número `#0042`, Placa `ABC-1D23`, Modelo do Veículo, Nome do Cliente com atalho de discagem telefônica direta.
- **Seletor Rápido de Status (Máquina de Estados):**
  - Barra de transição direta com botões grandes de 48px:
    - `▶️ Iniciar Serviço` (Muda para `IN_PROGRESS`)
    - `⏸️ Aguardar Peças` (Muda para `WAITING_PARTS`)
    - `✓ Concluir OS` (Muda para `COMPLETED` com baixa de estoque)
    - `🚫 Cancelar OS` (Muda para `CANCELED` com estorno de estoque se já concluída)
- **Tabela de Itens da OS (`data-testid="work-order-items-list"`):**
  - Agrupada em:
    1. **Mão de Obra e Serviços:** Nome do serviço, valor unitário, quantidade e total cobrado.
    2. **Peças e Pneus do Estoque:** Nome do produto/pneu, medida, quantidade e preço de venda.
    3. **Visão Exclusiva do Dono (`OWNER`):** Coluna extra exibindo custo de compra e margem de lucro de cada item, além do resumo geral da OS:
       - Total de Serviços: `R$ 120,00`
       - Total de Peças: `R$ 260,00`
       - Custo Total das Peças: `R$ 150,00` *(só Dono)*
       - Lucro Bruto da OS: `R$ 230,00` *(só Dono)*
       - Valor Cobrado do Cliente: **`R$ 380,00`** *(todos)*
- **Ações Rápidas na Ficha:**
  - Botão `+ Adicionar Serviço / Peça` (`data-testid="work-order-add-item-button"`);
  - Botão `📲 WhatsApp do Cliente` (`data-testid="work-order-whatsapp-button"`);
  - Botão `✏️ Editar Checklist` (`data-testid="work-order-edit-checklist-button"`).

### 3.4 Módulo de Orçamentos (`/orcamentos` e `/orcamentos/novo`)
- **Tela `/orcamentos`:**
  - Lista de orçamentos com numeração sequencial (ex.: `ORC-0012`), cliente, veículo, validade e valor.
  - Filtros: `Todos`, `Rascunho`, `Aberto`, `Aprovado`, `Convertido`.
- **Tela de Ficha do Orçamento (`/orcamentos/:id`):**
  - Itens detalhados com subtotal de serviços e peças.
  - Botão de Destaque: **`⚡ CONVERTER EM OS`** (`data-testid="quote-convert-button"`), que aciona o backend e redireciona direto para a OS aberta.
  - Botão de Disparo: **`📲 Enviar Orçamento no WhatsApp`** (`data-testid="quote-whatsapp-button"`).

### 3.5 Integração com WhatsApp e Modelos de Mensagem
Modal ou ação direta que abre o link `https://wa.me/55{DDD}{TELEFONE}?text={MENSAGEM}`:

#### Modelo A — Aprovação de Orçamento:
```text
Olá, {NOME_CLIENTE}! Aqui é da {NOME_UNIDADE}.
Preparamos o orçamento para o seu veículo {VEICULO} ({PLACA}):

📋 *Orçamento #{NUMERO_ORCAMENTO}*
{ITENS_E_VALORES}

💰 *Valor Total: R$ {VALOR_TOTAL}*
Válido até: {VALIDADE}

Podemos aprovar para iniciar o serviço? Basta nos responder por aqui!
```

#### Modelo B — Veículo Pronto para Retirada:
```text
Olá, {NOME_CLIENTE}! Aqui é da {NOME_UNIDADE}.
Seu veículo {VEICULO} ({PLACA}) já está pronto! 🚗✨

🛠️ *Ordem de Serviço #{NUMERO_OS} Concluída*
💰 *Valor Total: R$ {VALOR_TOTAL}*

{CHAVE_PIX_OPCIONAL}
Pode vir retirar quando quiser. Ficamos à disposição!
```

---

## 4. Tabela Oficial Consolidada de Atributos `data-testid` da Fase 3

Esta tabela é o contrato estrito entre UX, Frontend e Testes Automatizados (Playwright/Vitest):

### 4.1 Listagem de Ordens de Serviço (`/ordens-servico`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Campo de busca de OS | `work-orders-search-input` |
| Botão limpar busca | `work-orders-search-clear` |
| Filtro "Todas" | `work-orders-filter-ALL` |
| Filtro "Na Fila / Abertas" | `work-orders-filter-OPEN` |
| Filtro "Em Andamento / Serviço" | `work-orders-filter-IN_PROGRESS` |
| Filtro "Aguardando Peças" | `work-orders-filter-WAITING_PARTS` |
| Filtro "Concluídas" | `work-orders-filter-COMPLETED` |
| Botão "+ Nova Ordem de Serviço" | `work-orders-new-button` |
| Atalho "Orçamentos" | `work-orders-quotes-shortcut` |
| Container da lista de OS | `work-orders-list` |
| Cartão individual de OS | `work-order-card` |
| Cartão por ID | `work-order-card-{id}` |
| Número da OS no cartão | `work-order-card-number-{id}` |
| Placa do veículo no cartão | `work-order-card-plate-{id}` |
| Badge de status no cartão | `work-order-card-status-{id}` |
| Valor total no cartão | `work-order-card-total-{id}` |
| Lucro previsto (somente OWNER) | `work-order-card-profit-{id}` |
| Estado vazio da lista | `work-orders-empty-state` |

### 4.2 Abertura de Nova OS (`/ordens-servico/nova`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Seletor de Cliente | `work-order-form-client-select` |
| Seletor de Veículo | `work-order-form-vehicle-select` |
| Atalho criar cliente inline | `work-order-form-create-client-shortcut` |
| Atalho criar veículo inline | `work-order-form-create-vehicle-shortcut` |
| Chip combustível "Reserva/Vazio" | `checklist-fuel-EMPTY` |
| Chip combustível "1/4" | `checklist-fuel-ONE_QUARTER` |
| Chip combustível "1/2" | `checklist-fuel-HALF` |
| Chip combustível "3/4" | `checklist-fuel-THREE_QUARTERS` |
| Chip combustível "Cheio" | `checklist-fuel-FULL` |
| Input de Odômetro (KM) | `checklist-odometer-input` |
| Input de Relato / Descrição | `work-order-description-input` |
| Input de Avarias / Notas Checklist | `checklist-notes-input` |
| Botão Salvar e Abrir OS | `work-order-form-submit-button` |
| Banner de erro no formulário | `work-order-form-error-banner` |

### 4.3 Ficha e Gestão da OS (`/ordens-servico/:id`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Número da OS na ficha | `work-order-detail-number` |
| Placa do veículo | `work-order-detail-plate` |
| Nome do cliente | `work-order-detail-client` |
| Badge do status atual | `work-order-detail-status-badge` |
| Botão transição "Em Andamento" | `work-order-status-in-progress-button` |
| Botão transição "Aguardar Peças" | `work-order-status-waiting-parts-button` |
| Botão transição "Concluir OS" | `work-order-status-complete-button` |
| Botão transição "Cancelar OS" | `work-order-status-cancel-button` |
| Container de itens da OS | `work-order-items-list` |
| Item individual da OS | `work-order-item-{id}` |
| Botão adicionar item | `work-order-add-item-button` |
| Modal / Form adicionar item | `work-order-item-modal` |
| Tipo de item (Serviço) | `work-order-item-type-SERVICE` |
| Tipo de item (Produto/Peça) | `work-order-item-type-PRODUCT` |
| Seletor / Busca de produto do estoque | `work-order-item-product-select` |
| Input nome do serviço avulso | `work-order-item-name-input` |
| Input quantidade do item | `work-order-item-quantity-input` |
| Input preço unitário cobrado | `work-order-item-unit-price-input` |
| Botão confirmar item | `work-order-item-submit-button` |
| Botão remover item | `work-order-item-remove-button-{id}` |
| Subtotal de serviços | `work-order-subtotal-services` |
| Subtotal de peças | `work-order-subtotal-products` |
| Input de desconto em R$ | `work-order-discount-input` |
| Valor total cobrado | `work-order-total-amount` |
| Bloco financeiro (Custo e Margem — OWNER) | `work-order-financial-block` |
| Custo total das peças (OWNER) | `work-order-cost-total` |
| Lucro total da OS (OWNER) | `work-order-profit-amount` |
| Botão Disparo WhatsApp | `work-order-whatsapp-button` |

### 4.4 Orçamentos (`/orcamentos`, `/orcamentos/novo`, `/orcamentos/:id`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Campo de busca de orçamentos | `quotes-search-input` |
| Filtros de status de orçamento | `quotes-filter-{STATUS}` |
| Botão "+ Novo Orçamento" | `quotes-new-button` |
| Cartão de orçamento | `quote-card-{id}` |
| Botão Salvar Orçamento | `quote-form-submit-button` |
| Botão Converter em OS (1 toque) | `quote-convert-button` |
| Botão Enviar WhatsApp Orçamento | `quote-whatsapp-button` |
| Status do orçamento na ficha | `quote-detail-status-badge` |

### 4.5 WhatsApp e Modais Contextuais
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Modal de envio WhatsApp | `whatsapp-send-modal` |
| Prévia do texto da mensagem | `whatsapp-message-preview` |
| Botão Abrir WhatsApp nativo | `whatsapp-open-link-button` |
| Botão Copiar texto | `whatsapp-copy-text-button` |
| Botão Fechar modal | `whatsapp-modal-close-button` |

---

## 5. Matriz de Permissão Visual (OWNER vs EMPLOYEE)

| Tela / Componente | Dono (`OWNER`) | Funcionário (`EMPLOYEE`) |
| :--- | :---: | :---: |
| Listagem de OS (`/ordens-servico`) | Acesso total com lucro no card | Acesso liberado (sem exibição de lucro) |
| Abertura e Edição de OS | Acesso liberado | Acesso liberado |
| Bloco de Custo e Margem (`work-order-financial-block`) | **Visível** | **Oculto (não renderizado)** |
| Custo Unitário das Peças (`cost_price`) | **Visível** | **Oculto e ausente no JSON da API** |
| Adicionar/Remover Itens de OS | Acesso liberado | Acesso liberado |
| Concluir e Cancelar OS | Acesso liberado | Acesso liberado |
| Orçamentos (`/orcamentos`) | Acesso total com margens | Acesso total (sem custos/margens) |
| Disparar WhatsApp | Acesso liberado | Acesso liberado |

---

## 6. Refinamentos Ergonômicos Homologados na Auditoria de UX (T-019)

A partir da auditoria oficial de UX/UI com Playwright e o Subagente Crítico de Design (`docs/design/auditoria-ux-fase-3.md`), ficam consolidadas as seguintes diretrizes ergonômicas para a interface:
1. **Exibição do Lucro no Mobile 360px (`WorkOrdersListPage.tsx`)**: A badge de lucro para o Dono (`OWNER`) deve ser renderizada visível no smartphone de 360px (sem ocultação por `sm:hidden`), adaptando o layout do rodapé do cartão.
2. **Contrato Estrito de Testabilidade (`QuoteFormPage.tsx`)**: O formulário de novo orçamento deve conter explicitamente `data-testid="quote-form-vehicle-select"`, `quote-form-client-select` e `quote-description-input`.
3. **Conversão Direta com 1 Toque (`quote-convert-button`)**: A conversão de orçamento em OS deve executar diretamente ou através de confirmação com `data-testid="quote-convert-confirm-button"`.
4. **Link Nativo no WhatsApp (`WhatsAppModal.tsx`)**: O botão de abertura do WhatsApp deve ser renderizado como elemento semântico `<a>` com atributo `href="https://wa.me/55..."`, garantindo o disparo nativo no Android Chrome sem bloqueios de pop-up.

