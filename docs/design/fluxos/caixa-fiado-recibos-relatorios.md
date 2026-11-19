# Fluxos de UX/UI: Caixa Diário, Fiado, Recibos e Relatórios — Fase 4

**Módulos**: `cash_register` (Caixa Diário), `receivables` (Fiado / Contas a Receber), `receipts` (Recibos) e `reports` (Relatórios Gerenciais)  
**Versão**: 1.0.0-phase4  
**Data**: 2026-11-17  
**Autor**: UX/UI Designer (`ux`)  
**Status**: Aprovado  
**Decisões Relacionadas**: [DEC-006](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md), [DEC-008](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md), [DEC-009](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md)  

---

## 1. Princípios Ergonômicos e Diretrizes de Pátio

1. **Persona de Referência no Pátio (Android 360x800)**:
   - Dono da Borracharia atendendo sob sol quente, mãos com graxa ou luvas grossas;
   - Agilidade no balcão: receber pagamento, registrar saída para marmita/peça ou dar troco em poucos segundos;
   - Linguagem clara de oficina: *"Troco Inicial"* (não *"Suprimento"*), *"Saída / Despesa"* (não *"Sangria"*), *"Recebi do Cliente"* (não *"Liquidar Título"*), *"Fiado"* (não *"Contas a Receber"*).
2. **Regra de Ouro (DEC-006) — Sem Barra Dupla Inferior**:
   - As telas-raiz dos módulos (`/caixa`, `/fiado`, `/relatorios`) exibem exclusivamente a barra de navegação global (`BottomNav`), sem botões fixos concorrentes sobrepostos na parte inferior (`showBottomNav={true}`).
   - As telas filhas e de fluxo pontual (`/caixa/abrir`, `/caixa/movimento`, `/caixa/fechar`, `/fiado/:id`, `/recibos/:id`) desativam a `BottomNav` (`showBottomNav={false}`) e usam exclusivamente a barra de ação fixa inferior de 56px (`BottomActionBar`).
3. **Regra dos 3 Passos (Ações Rápidas de Balcão)**:
   - **Receber Pagamento de Fiado**: Home (`/`) → Toque em Fiado (`/fiado`) → Toque no cliente devedor → Digitar valor e tocar em *"Confirmar Recebimento"* (3 toques).
   - **Lançar Saída/Despesa no Caixa**: Home (`/`) → Toque em Caixa (`/caixa`) → Toque em *"Lançar Saída"* → Digitar valor, motivo rápido e tocar em *"Confirmar Saída"* (3 toques).
4. **Fechamento Cego de Caixa**:
   - Na tela de fechamento, o sistema **não revela o saldo teórico esperado** antes da contagem do dinheiro físico, garantindo conferência honesta do operador.
5. **Segregação de Segurança (OWNER vs EMPLOYEE)**:
   - Módulos `cash_register` e `reports` são acessíveis **exclusivamente por `OWNER`**;
   - Funcionários (`EMPLOYEE`) recebem `403 Forbidden` / tela `ForbiddenScreen` caso tentem acessar `/caixa` ou `/relatorios`;
   - No Fiado (`receivables`), o funcionário pode registrar amortizações de clientes, mas **nunca pode alterar limites de crédito nem perdoar dívidas**.

---

## 2. Mapa de Rotas e Telas da Fase 4

```mermaid
flowchart TD
    Home["🏠 Início (/)"] --> Caixa["💵 Caixa Diário (/caixa) [OWNER]"]
    Home --> Fiado["📋 Fiado (/fiado)"]
    Home --> Relatorios["📊 Relatórios (/relatorios) [OWNER]"]

    Caixa --> CaixaAbrir["➕ Abrir Caixa (/caixa/abrir)"]
    Caixa --> CaixaMovimento["💸 Nova Movimentação (/caixa/movimentacoes/nova)"]
    Caixa --> CaixaFechar["🔒 Fechar Caixa (/caixa/fechar)"]

    Fiado --> FiadoCliente["👤 Conta do Cliente (/fiado/:clientId)"]
    FiadoCliente --> FiadoQuitar["💰 Amortizar / Quitar Dívida (Modal)"]
    FiadoCliente --> FiadoWhats["📲 Cobrança no WhatsApp (wa.me)"]
    FiadoCliente --> ReciboFiado["🧾 Emitir Recibo (/recibos/fiado/:paymentId)"]

    OS["🛠️ Ordem de Serviço (/ordens-servico/:id)"] --> ReciboOS["🧾 Emitir Recibo (/recibos/os/:id)"]
```

---

## 3. Especificação Detalhada de Fluxos

### 3.1 Módulo Caixa Diário (`cash_register`) — Exclusivo `OWNER`

#### Fluxo 1: Estado Sem Caixa Aberto (`/caixa`)
- Se a unidade não possui caixa aberto, a tela exibe cartão informativo de destaque:
  - Ícone: `🔒 Caixa Fechado nesta Unidade`
  - Descrição: *"Abra o caixa do dia informando o dinheiro inicial para troco."*
  - Botão Primário Largo (>= 48px): **`🔓 ABRIR CAIXA DO DIA`** (`data-testid="cash-open-button"`).

#### Fluxo 2: Abertura de Caixa (`/caixa/abrir`)
- **Tela limpa de 360px** com `showBottomNav={false}`;
- Campo de Moeda: **`Fundo de Troco Inicial (R$)`** (`data-testid="cash-initial-balance-input"`);
  - Teclado numérico, valores rápidos com chips táteis: `+ R$ 50`, `+ R$ 100`, `+ R$ 200`, `+ R$ 300`;
- Observações opcionais;
- Barra Inferior Fixa (56px): **`CONFIRMAR E ABRIR CAIXA`** (`data-testid="cash-open-submit-button"`).

#### Fluxo 3: Painel do Caixa Aberto (`/caixa`)
- **Cabeçalho Financeiro com Alto Contraste**:
  - Saldo Atual em Dinheiro no Caixa: `R$ 480,00` (texto em 28px font-black);
  - Chips de Resumo do Dia:
    - 🟢 Entradas: `R$ 620,00` (`data-testid="cash-total-inflows"`)
    - 🔴 Saídas: `R$ 140,00` (`data-testid="cash-total-outflows"`)
    - 💵 Fundo Inicial: `R$ 100,00`
- **Ações Rápidas no Topo do Fluxo (Grid 2 colunas, `gap-3`)**:
  - Botão `➕ Lançar Entrada` (`data-testid="cash-new-inflow-button"`)
  - Botão `➖ Lançar Saída / Despesa` (`data-testid="cash-new-outflow-button"`)
- **Extrato do Dia (`data-testid="cash-movements-list"`):**
  - Lista de movimentações com horário, tipo (`Entrada`/`Saída`), descrição, forma de pagamento (`Dinheiro`, `Pix`, `Cartão`) e valor;
- **Botão de Fechamento na Página:**
  - Botão Secundário de Perigo: **`🔒 FECHAR CAIXA DO DIA`** (`data-testid="cash-close-button"`).

#### Fluxo 4: Registro de Movimentação (`/caixa/movimentacoes/nova?type=INFLOW|OUTFLOW`)
- Tipo selecionável com 2 botões grandes:
  - `🟢 Entrada` (`data-testid="cash-movement-type-inflow"`)
  - `🔴 Saída / Despesa` (`data-testid="cash-movement-type-outflow"`)
- Campo de Valor (R$) com teclado numérico (`data-testid="cash-movement-amount-input"`);
- Forma de Pagamento (chips): `Dinheiro`, `Pix`, `Cartão Débito`, `Cartão Crédito`;
- Categoria / Motivo Rápido (chips de 1 toque):
  - Saídas: `Marmita / Almoço`, `Café / Água`, `Peça no Concorrente`, `Combustível`, `Vale Funcionário`, `Outro`;
  - Entradas: `Venda Balcão`, `Serviço Rápido Avulso`, `Aporte Troco`, `Outro`;
- Descrição livre;
- Barra Inferior Fixa: **`SALVAR MOVIMENTAÇÃO`** (`data-testid="cash-movement-submit-button"`).

#### Fluxo 5: Fechamento Cego de Caixa (`/caixa/fechar`)
- **Conferência Cega**:
  - A tela orienta: *"Conte o dinheiro físico que está na gaveta e digite abaixo:"*
  - Campo numérico: **`Dinheiro Contado na Gaveta (R$) *`** (`data-testid="cash-closing-cash-input"`);
  - Campos opcionais para conferência: `Total em Pix (R$)`, `Total em Cartões (R$)`;
  - Observações do fechamento (`data-testid="cash-closing-notes-input"`);
- Barra Inferior Fixa: **`CONFERIR E ENCERRAR CAIXA`** (`data-testid="cash-close-submit-button"`);
- **Modal de Resultado pós-contagem**:
  - Exibe o balanço apurado:
    - Saldo Esperado no Sistema vs Saldo Físico Contado;
    - Indicador de **Diferença**: `✓ Sem diferença (Exato)` ou `⚠️ Quebra: - R$ 10,00` ou `🟢 Sobra: + R$ 5,00`;
  - Botão final: **`OK, Concluir Fechamento`** (`data-testid="cash-close-confirm-button"`).

---

### 3.2 Módulo Fiado e Contas a Receber (`receivables`)

#### Fluxo 1: Painel Geral do Fiado (`/fiado`)
- **Resumo Financeiro no Topo**:
  - Card Vermelho/Amarelo: **Total a Receber na Unidade** (`data-testid="receivables-total-debt"`);
  - Badge de Alerta: **X Clientes em Atraso** (`data-testid="receivables-overdue-count"`);
- **Busca e Filtros Rápidos (`gap-3`)**:
  - Campo de busca por nome de cliente ou telefone (`data-testid="receivables-search-input"`);
  - Abas/Chips: `Todos`, `🔴 Em Atraso`, `🟡 A Vencer`, `🟢 Quitados`;
- **Lista de Devedores (`data-testid="receivables-clients-list"`):**
  - Cartão por cliente com:
    - Nome do Cliente e Telefone;
    - Saldo Devedor em destaque (ex.: `R$ 240,00`);
    - Data do vencimento mais antigo (em vermelho se vencido);
    - Barra visual de limite de crédito (`R$ 240 de R$ 500 limite`);
    - Atalho `📲 Cobrar no WhatsApp` (`data-testid="receivable-whatsapp-shortcut-{clientId}"`);
    - Toque no cartão abre o extrato detalhado do cliente (`/fiado/:clientId`).

#### Fluxo 2: Extrato e Gestão da Conta do Cliente (`/fiado/:clientId`)
- **Ficha do Cliente**:
  - Nome completo, telefone clicável para ligação e WhatsApp;
  - Limite de crédito atual com indicador de uso percentual;
  - Saldo Total Devedor em destaque: **`R$ 380,00`** (`data-testid="client-total-debt-amount"`);
- **Lista de Títulos/Serviços em Aberto:**
  - Cada registro mostra: Data, OS de origem (ex.: `#OS-0042` clicável), veículo/placa, valor original, valor já pago e saldo devedor restante;
- **Ações na Barra Fixa Inferior (`BottomActionBar` de 56px, `gap-3`):**
  - Botão Secundário: **`📲 Cobrar no WhatsApp`** (`data-testid="client-debt-whatsapp-button"`)
  - Botão Primário: **`💰 RECEBER PAGAMENTO`** (`data-testid="client-debt-pay-button"`)

#### Fluxo 3: Modal de Recebimento / Amortização de Fiado
- Acionado pelo botão `client-debt-pay-button`:
- Opção de Quitação:
  - Chip: `✓ Pagar Valor Total (R$ 380,00)` (`data-testid="debt-pay-full-chip"`)
  - Chip: `Outro Valor (Pagamento Parcial)` (`data-testid="debt-pay-partial-chip"`)
- Campo de Valor Recebido (`data-testid="debt-payment-amount-input"`):
  - Preenche automático com o total ou aceita digitação parcial (ex.: `R$ 100,00`);
  - Calcula o novo saldo devedor na hora: *"Novo saldo devedor será R$ 280,00"*;
- Forma de Pagamento (chips táteis >= 48px):
  - `💵 Dinheiro` (`data-testid="debt-payment-method-CASH"`)
  - `⚡ Pix` (`data-testid="debt-payment-method-PIX"`)
  - `💳 Cartão Débito` (`data-testid="debt-payment-method-DEBIT_CARD"`)
  - `💳 Cartão Crédito` (`data-testid="debt-payment-method-CREDIT_CARD"`)
- Checkbox marcado por padrão: `☑ Lançar automaticamente no Caixa do Dia`;
- Botão Largo: **`CONFIRMAR RECEBIMENTO`** (`data-testid="debt-payment-submit-button"`);
- **Pós-Recebimento**:
  - Exibe tela de sucesso com resumo e atalho: **`🧾 Imprimir / Ver Recibo`** (`data-testid="debt-payment-receipt-button"`).

#### Fluxo 4: Trava Visual e Liberação de Limite de Crédito
- Ao lançar uma OS ou venda a prazo no valor que ultrapasse `client.credit_limit`:
  - O sistema exibe Banner de Alerta Vermelho:
    ```text
    ⚠️ LIMITE DE CRÉDITO EXCEDIDO
    Limite do cliente: R$ 300,00 | Dívida atual + Novo serviço: R$ 450,00 (Excede em R$ 150,00)
    ```
  - Se operador for `EMPLOYEE`: Botão de finalizar fiado fica desabilitado com a mensagem *"Consulte o dono para liberar este fiado"*;
  - Se operador for `OWNER`: Exibe botão especial: **`🔓 Liberar Exceção e Confirmar Fiado`** (`data-testid="credit-limit-override-button"`).

---

### 3.3 Módulo de Recibos e Comprovantes (`receipts`)

#### Layout Térmico Otimizado (80mm / Tela Mobile)
- Rota: `/recibos/os/:id` e `/recibos/pagamentos/:paymentId`;
- Visual projetado com tipografia monoespaçada limpa e alto contraste preto e branco:
```text
==================================================
        BORRACHARIA E MECÂNICA SÃO JOSÉ          
   Rua das Oficinas, 120 - Tel: (11) 99999-8888  
==================================================
COMPROVANTE DE PAGAMENTO / RECIBO #REC-0142
Data/Hora: 17/11/2026 15:42
Cliente: Carlos Alberto (Gol Prata - ABC-1234)
--------------------------------------------------
ITENS DO SERVIÇO:
1x Conserto de Pneu Traseiro Dir.     R$  40,00
1x Bico Válvula Premium               R$  15,00
--------------------------------------------------
Subtotal:                             R$  55,00
Desconto:                             R$   0,00
TOTAL PAGO:                           R$  55,00
Forma de Pagamento:                   PIX
--------------------------------------------------
Chave Pix da Oficina: 11999998888
Obrigado pela preferência! Volte sempre!
==================================================
```
- **Ações Rápidas na Barra Fixa Inferior:**
  - Botão Primário: **`🖨️ Imprimir Recibo`** (`data-testid="receipt-print-button"`) — aciona `window.print()` estilizado para cupom térmico e PDF;
  - Botão Secundário: **`📲 Enviar no WhatsApp`** (`data-testid="receipt-whatsapp-button"`).

---

### 3.4 Módulo de Relatórios Gerenciais (`reports`) — Exclusivo `OWNER`

- Rota: `/relatorios`;
- **Filtro de Período Rápido no Topo (Chips de 48px):**
  - `Hoje` (`data-testid="reports-period-today"`)
  - `Últimos 7 dias` (`data-testid="reports-period-week"`)
  - `Este Mês` (`data-testid="reports-period-month"`)
  - `Personalizado` (`data-testid="reports-period-custom"`)
- **Painel DRE da Oficina (Cards Grandes com Alto Contraste):**
  1. **Faturamento Bruto**: `R$ 14.850,00` (`data-testid="report-gross-revenue"`)
  2. **Custo de Peças e Pneus**: `- R$ 6.200,00` (`data-testid="report-cost-parts"`)
  3. **Despesas Operacionais do Caixa**: `- R$ 1.150,00` (`data-testid="report-expenses-total"`)
  4. **Lucro Líquido Real**: **`🟢 R$ 7.500,00`** (`data-testid="report-net-profit"`, destaque em verde esmeralda com fonte 32px font-black)
  5. Margem Operacional: `50.5%`
- **Seções Complementares em Acordeão/Cards:**
  - **Top 5 Serviços Mais Realizados**: Pneu conserto, montagem/balanceamento, troca de câmara;
  - **Top 5 Peças Mais Vendidas**: Pneus 175/70 R14, câmaras de ar, bicos;
  - **Raio-X do Fiado**: Total em aberto na praça (`R$ 3.420,00`) e lista dos 5 maiores devedores com link direto para cobrança;
  - **Alertas de Estoque Crítico**: Produtos abaixo do estoque mínimo.

---

## 4. Tabela Oficial Consolidada de Atributos `data-testid` da Fase 4

### 4.1 Caixa Diário (`/caixa`, `/caixa/abrir`, `/caixa/movimentacoes/nova`, `/caixa/fechar`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Botão abrir caixa (quando fechado) | `cash-open-button` |
| Input de fundo de troco inicial | `cash-initial-balance-input` |
| Chip de troco rápido (+50, +100, +200) | `cash-quick-balance-{amount}` |
| Botão submeter abertura de caixa | `cash-open-submit-button` |
| Saldo atual em dinheiro no caixa | `cash-current-balance` |
| Total de entradas do dia | `cash-total-inflows` |
| Total de saídas do dia | `cash-total-outflows` |
| Botão "+ Lançar Entrada" | `cash-new-inflow-button` |
| Botão "- Lançar Saída / Despesa" | `cash-new-outflow-button` |
| Botão "Fechar Caixa" | `cash-close-button` |
| Lista de movimentações do caixa | `cash-movements-list` |
| Item individual de movimentação | `cash-movement-item-{id}` |
| Tipo Entrada na tela de movimento | `cash-movement-type-inflow` |
| Tipo Saída na tela de movimento | `cash-movement-type-outflow` |
| Input de valor da movimentação | `cash-movement-amount-input` |
| Seletor de forma de pagamento | `cash-payment-method-select` |
| Input de descrição da movimentação | `cash-movement-description-input` |
| Botão submeter movimentação | `cash-movement-submit-button` |
| Input dinheiro contado no fechamento | `cash-closing-cash-input` |
| Input notas do fechamento | `cash-closing-notes-input` |
| Botão submeter conferência fechamento | `cash-close-submit-button` |
| Modal de resumo e diferença fechamento | `cash-close-summary-modal` |
| Indicador de diferença (quebra/sobra) | `cash-close-difference-badge` |
| Botão confirmar encerramento definitivo | `cash-close-confirm-button` |

### 4.2 Fiado / Contas a Receber (`/fiado`, `/fiado/:clientId`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Total geral a receber na unidade | `receivables-total-debt` |
| Contador de clientes em atraso | `receivables-overdue-count` |
| Campo de busca de clientes no fiado | `receivables-search-input` |
| Filtro "Todos os Devedores" | `receivables-filter-ALL` |
| Filtro "Em Atraso / Vencidos" | `receivables-filter-OVERDUE` |
| Filtro "A Vencer" | `receivables-filter-UPCOMING` |
| Lista de clientes com fiado | `receivables-clients-list` |
| Cartão do cliente no fiado | `receivable-client-card-{id}` |
| Atalho rápido WhatsApp no cartão | `receivable-whatsapp-shortcut-{id}` |
| Ficha total devedor do cliente | `client-total-debt-amount` |
| Indicador de limite de crédito | `client-credit-limit-bar` |
| Banner de alerta de limite estourado | `client-credit-limit-exceeded-alert` |
| Botão do Dono para liberar excesso | `credit-limit-override-button` |
| Botão "Cobrar no WhatsApp" na ficha | `client-debt-whatsapp-button` |
| Botão "Receber Pagamento / Quitar" | `client-debt-pay-button` |
| Modal de amortização/recebimento | `debt-payment-modal` |
| Opção Pagar Total | `debt-pay-full-chip` |
| Opção Pagamento Parcial | `debt-pay-partial-chip` |
| Input de valor recebido | `debt-payment-amount-input` |
| Forma Dinheiro | `debt-payment-method-CASH` |
| Forma Pix | `debt-payment-method-PIX` |
| Forma Débito | `debt-payment-method-DEBIT_CARD` |
| Forma Crédito | `debt-payment-method-CREDIT_CARD` |
| Checkbox integrar ao Caixa | `debt-payment-sync-cash-checkbox` |
| Botão confirmar recebimento | `debt-payment-submit-button` |
| Botão atalho para recibo emitido | `debt-payment-receipt-button` |

### 4.3 Recibos (`/recibos/os/:id`, `/recibos/pagamentos/:id`)
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Container do comprovante térmico | `receipt-container` |
| Número do recibo | `receipt-number` |
| Dados do cliente no recibo | `receipt-client-info` |
| Itens do serviço no recibo | `receipt-items-list` |
| Valor total do recibo | `receipt-total-amount` |
| Forma de pagamento no recibo | `receipt-payment-method` |
| Botão imprimir comprovante | `receipt-print-button` |
| Botão enviar recibo no WhatsApp | `receipt-whatsapp-button` |

### 4.4 Relatórios Gerenciais (`/relatorios`) — Exclusivo `OWNER`
| Elemento / Ação | Atributo `data-testid` |
| :--- | :--- |
| Filtro de período "Hoje" | `reports-period-today` |
| Filtro de período "Últimos 7 dias" | `reports-period-week` |
| Filtro de período "Este Mês" | `reports-period-month` |
| Filtro "Personalizado" | `reports-period-custom` |
| Indicador Faturamento Bruto | `report-gross-revenue` |
| Indicador Custo Total de Peças | `report-cost-parts` |
| Indicador Despesas Operacionais | `report-expenses-total` |
| Indicador Lucro Líquido Real | `report-net-profit` |
| Indicador Margem Operacional % | `report-margin-percent` |
| Lista de serviços mais vendidos | `report-top-services-list` |
| Lista de produtos mais vendidos | `report-top-products-list` |
| Resumo de fiado em aberto | `report-debt-summary` |
| Lista de inadimplentes no relatório | `report-overdue-clients-list` |

---

## 5. Matriz de Permissões de Interface (OWNER vs EMPLOYEE)

| Tela / Funcionalidade | Dono (`OWNER`) | Funcionário (`EMPLOYEE`) |
| :--- | :---: | :---: |
| Acessar Caixa Diário (`/caixa`) | **Permitido** | **Bloqueado (`403 ForbiddenScreen`)** |
| Abrir e Fechar Caixa | **Permitido** | **Bloqueado** |
| Consultar Saldos e Totais de Caixa | **Permitido** | **Bloqueado** |
| Acessar Fiado (`/fiado`) | **Permitido** | **Permitido** |
| Receber Pagamento de Fiado | **Permitido** | **Permitido** |
| Liberar Fiado acima do Limite | **Permitido** | **Bloqueado (exige senha/dono)** |
| Disparar Cobrança WhatsApp | **Permitido** | **Permitido** |
| Emitir e Imprimir Recibos | **Permitido** | **Permitido** |
| Acessar Relatórios DRE (`/relatorios`) | **Permitido** | **Bloqueado (`403 ForbiddenScreen`)** |
| Ver Lucro Líquido e Margens | **Permitido** | **Bloqueado** |
