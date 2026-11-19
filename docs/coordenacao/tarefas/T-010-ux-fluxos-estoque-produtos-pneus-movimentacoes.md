# T-010 — Fluxos de UX/UI do Módulo de Estoque (`inventory`) — Fase 2
- Responsável: ux
- Fase: 2
- Status: concluida
- Depende de: T-008
- Revisão de segurança: não

## Descrição
Especificar todas as telas e fluxos mobile-first (`360px` Android e iOS) do módulo de **Estoque** (`inventory`, rota base `/estoque`) em `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`, alinhado com `docs/PROJETO.md`, `docs/ARQUITETURA.md`, `docs/api/openapi.yaml` (v1.0.0-phase2) e com as regras consolidadas da auditoria da Fase 1 (`docs/design/design-system.md`, `docs/design/navegacao.md`, `docs/design/auditoria-ux-fase-1.md`).

Regras obrigatórias herdadas da Fase 1 (`T-008`):
- **Sem barra dupla**: telas-raiz com `BottomNav` (`/estoque`) nunca empilham `BottomActionBar` sobre a `BottomNav`; ações primárias ficam no fluxo da página. Formulários e subtelas usam `BottomActionBar` (`56px`) ocultando a `BottomNav`.
- **Espaçamento `gap-3` (`12px`)** em todos os botões pareados em 2 colunas (abas/filtros/ações).
- **Chips com alto contraste (`border-2 border-border-strong`)** e estado selecionado explícito + `✓` (ex.: medidas rápidas de pneu `175/70 R14`, `195/55 R15`, `90/90-18`, `2.75-18`, `295/80 R22.5`, condição `Novo`/`Usado`, categorias).
- **Regra dos 3 passos**: consultar estoque e preços (1 toque na Home → digitar medida ou nome → ver quantidade e preço).
- **Linguagem da oficina**: `"Estoque"`, `"Pneu novo"`, `"Pneu usado / remold"`, `"Medida"`, `"Entrada de compra"`, `"Acerto / Ajuste de estoque"`, `"Aviso de estoque baixo"`, `"Preço de compra (custo)"`, `"Preço de venda"`, `"Lucro"`.
- **Separação estrita `OWNER` vs `EMPLOYEE`**:
  - `OWNER` vê custo, lucro em `R$`, margem `%`, botões de cadastrar/editar produto, dar entrada de compra, fazer ajuste manual e cadastrar fornecedor.
  - `EMPLOYEE` vê somente consulta, medida/condição, localização, preço de venda, saldo e alerta de estoque baixo — **nunca** vê custo, lucro, margem nem botões administrativos.
- **Campos fiscais (`NCM`, `CFOP`, `CEST`)**: permanecem **ocultos** nesta Fase 2 (só aparecem na Fase 6 quando o módulo `fiscal` estiver ligado).

Telas a especificar com esquemas de layout `360px`, textos exatos, estados vazios/erro/sucesso e tabela padronizada de `data-testid`:
1. **Tela Principal de Estoque (`/estoque`)**: busca em destaque por medida/nome/SKU, chips de filtro (`Todos`, `Pneus`, `Estoque baixo`), banner de alerta quando houver itens no mínimo/zerados, lista de cartões de produtos/pneus e (somente `OWNER`) acesso rápido a Fornecedores, Histórico e `+ Cadastrar Produto / Pneu`.
2. **Detalhe do Produto / Pneu (`/estoque/produtos/:id`)**: ficha com saldo atual, estoque mínimo, localização, dados de pneu (se aplicável), preço de venda, (somente `OWNER`) custo/lucro/margem e botões de ação (`Dar entrada de compra`, `Ajustar estoque`, `Editar cadastro`, `Ver histórico`) + últimas movimentações.
3. **Cadastro e Edição de Produto / Pneu (`/estoque/produtos/novo` e `/estoque/produtos/:id/editar`)** (`OWNER`): seletor grande de categoria (`Pneu`, `Peça`, `Acessório`, `Óleo/Fluido`, `Outro`); quando `Pneu`, exibe chips de medida rápida, marca, modelo e condição (`Novo` / `Usado`); campos de custo e venda com cálculo ao vivo de lucro/margem; estoque inicial (só na criação) e estoque mínimo de alerta.
4. **Entrada de Compra (`/estoque/compras/nova`)** (`OWNER`): escolher produto (ou pré-selecionado), quantidade que entrou (`>= 1`), custo unitário pago, opção `"Atualizar preço de custo do cadastro"`, fornecedor e número da nota/recibo.
5. **Ajuste Manual de Estoque (`/estoque/ajustes/novo`)** (`OWNER`): escolher modo (`+ Entrada / Sobra`, `- Saída / Perda / Quebra` ou definir contagem exata), informar motivo obrigatório (chips sugeridos: `"Contagem física"`, `"Uso interno na oficina"`, `"Pneu avariado"`, `"Devolução"`) e validação clara contra saldo negativo.
6. **Fornecedores (`/estoque/fornecedores`)** e **Histórico de Movimentações (`/estoque/movimentacoes`)**.

## Critérios de aceite
- Arquivo `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` criado e completo, seguindo o mesmo padrão visual e nível de detalhe dos fluxos da Fase 1.
- Tabela padronizada de `data-testid` incluída cobrindo todas as telas e ações do módulo `inventory` para alinhamento imediato com `frontend` e `testes`.
- Diferenciação explícita de telas e campos entre `OWNER` e `EMPLOYEE` (zero custo/margem para funcionário) e ocultação explícita de campos fiscais enquanto `fiscal` estiver desligado.
- Respeito integral às regras de `T-008` (`gap-3`, sem empilhamento de `BottomActionBar` sobre `BottomNav`, `border-2` em chips, `>= 48px` de toque, `>= 18px` base).
- `## Notas de entrega` preenchida, status alterado para `em-revisao`, mensagem enviada ao `techlead` e mensagens lidas arquivadas.

## Notas de entrega
Entregue em 15/11/2026 pelo papel `ux`:

1. **Especificação Completa de Telas e Fluxos de Estoque (`docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`)**:
   - `/estoque`: Painel principal com busca por medida/nome/SKU, chips de filtro com alto contraste (`border-2 border-border-strong`), banner de alerta para itens zerados/críticos e atalhos rápidos (`+ Cadastrar Produto / Pneu`, `Entrada de compra`, `Fornecedores`, `Histórico`). A base exibe exclusivamente a `BottomNav` (sem barra dupla flutuante).
   - `/estoque/produtos/:id`: Ficha detalhada do produto com saldo, localização física, especificação de pneu (medida/marca/modelo/condição) e últimas movimentações. Separação explícita: bloco financeiro (custo, lucro em R$ e margem %) e botões operacionais visíveis exclusivamente para `OWNER`.
   - `/estoque/produtos/novo` e `/estoque/produtos/:id/editar`: Seletor de categorias em botões grandes (`56px`, `gap-3`), bloco dedicado de pneu com condição (`Novo`/`Usado`) e chips de medidas populares para Borracharia (`175/70 R14`, `195/55 R15`, `295/80 R22.5` etc.) e Mecânica de Motos (`90/90-18`, `2.75-18` etc.). Cálculo de lucro e margem ao vivo durante a digitação. Campos fiscais (`NCM`, `CFOP`, `CEST`) permanecem ocultos nesta fase.
   - `/estoque/compras/nova`: Entrada de compra com quantidade, custo unitário pago, opção de atualizar o custo de cadastro, vínculo a fornecedor e número da nota/recibo.
   - `/estoque/ajustes/novo`: Acerto manual de estoque com escolha de modo (Sobra `+`, Perda `-`, ou Contagem Exata), prévia clara do saldo anterior e novo saldo, e chips de motivos obrigatórios do dia a dia da oficina (`Contagem física`, `Pneu avariado/rasgado`, `Uso interno`, `Peça com defeito`).
   - `/estoque/fornecedores`: Lista e cadastro rápido de distribuidores da unidade com botão de contato via WhatsApp.
   - `/estoque/movimentacoes`: Histórico auditável de entradas, saídas por OS e ajustes manuais, com custos visíveis apenas para `OWNER`.
2. **Tabela Consolidada de `data-testid`**:
   - Definidos mais de 60 seletores padronizados cobrindo busca, filtros, cartões, formulários, chips e ações do módulo para alinhamento entre Frontend (`T-012`) e Testes E2E (`T-013`).
3. **Ergonomia e Acessibilidade**:
   - Cumprimento rigoroso das regras de `T-008`: `gap-3` (12px) em botões pareados, áreas de toque `>= 48px` (56px para ações principais e inputs), tipografia base `>= 18px`, `BottomActionBar` reservada a formulários e subtelas, e microcopy em linguagem de oficina.

Como verificar:
- Ler `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15):** **APROVADA.**
  - Verificado `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` (652 linhas): cobre as 7 telas em viewport `360px` (`/estoque`, `/estoque/produtos/:id`, `/estoque/produtos/novo` e `/:id/editar`, `/estoque/compras/nova`, `/estoque/ajustes/novo`, `/estoque/fornecedores` e `/estoque/movimentacoes`), fluxo máximo de 3 passos, linguagem de oficina, ocultação estrita de custo/lucro/margem/botões para `EMPLOYEE`, campos fiscais (`NCM`, `CFOP`, `CEST`) ocultos nesta fase e adesão integral às regras da auditoria `T-008` (sem barra dupla sobre `BottomNav`, `gap-3` em botões pareados, chips com `border-2 border-border-strong` e destaque `✓`).
  - Conferida a tabela oficial com 60+ `data-testid` padronizados para alinhamento direto com `T-012` (`frontend`) e `T-013` (`testes`). Liberado o início imediato de `T-012` para o Frontend em paralelo ao Backend (`T-011`).

## Teste
<!-- Preenchido pelo Gerente de Testes -->
