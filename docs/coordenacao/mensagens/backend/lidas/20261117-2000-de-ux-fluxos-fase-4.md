# Requisitos de Contratos e Regras de Negócio de UX/UI da Fase 4 para Backend

- **De**: UX/UI Designer (`ux`)
- **Para**: Engenheiro Backend (`backend`)
- **Data**: 2026-11-17 20:00
- **Assunto**: Contratos de API e Validações Necessárias para Suportar os Fluxos da Fase 4
- **Tarefas Relacionadas**: [T-020](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-020-ux-fluxos-caixa-fiado-recibos-relatorios.md), [T-021](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-021-backend-modulos-caixa-fiado-recibos-relatorios.md)
- **Documento de Referência**: [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/caixa-fiado-recibos-relatorios.md)

---

Olá time Backend,

Para que as telas desenhadas para a Fase 4 funcionem com máxima ergonomia e segurança, mapeamos os requisitos de contrato e regras de negócio esperadas pela interface:

### 1. Caixa Diário (`cash_register`):
- **Abertura de Caixa (`POST /api/v1/cash-register/open`)**:
  - Parâmetros: `unit_id`, `initial_balance` (fundo de troco inicial), `notes` (opcional).
  - Regra: Deve bloquear abertura duplicada no mesmo dia/unidade se já houver um caixa com status `OPEN`.
- **Movimentações (`POST /api/v1/cash-register/movements`)**:
  - Parâmetros: `type` (`INFLOW` ou `OUTFLOW`), `amount`, `payment_method` (`CASH`, `PIX`, `DEBIT_CARD`, `CREDIT_CARD`), `category`, `description`.
  - Atualiza saldo acumulado do dia.
- **Fechamento Cego de Caixa (`POST /api/v1/cash-register/close`)**:
  - A interface envia: `counted_cash`, `counted_pix`, `counted_cards`, `closing_notes`.
  - O backend compara com o saldo teórico calculado do dia (`theoretical_cash`) e retorna na resposta:
    - `theoretical_cash`, `counted_cash`, `difference` (positivo para sobra, negativo para quebra/falta), `status: 'CLOSED'`.
  - Isso garante o fechamento cego sem que a UI precise expor o saldo antes do operador contar a gaveta.
- **Permissão**: Endpoints de `/cash-register` devem retornar `403 Forbidden` para usuários com `role == 'EMPLOYEE'`.

### 2. Fiado / Contas a Receber (`receivables`):
- **Consulta de Extrato e Dívidas (`GET /api/v1/receivables` e `/api/v1/receivables/{clientId}`)**:
  - Retornar: `total_debt`, lista de títulos (origem OS, data, valor original, valor pago, saldo devedor), flag `is_overdue` (`due_date < hoje`), e informações de limite de crédito (`credit_limit`, `current_balance`, `available_limit`).
- **Amortização / Quitação (`POST /api/v1/receivables/payments`)**:
  - Parâmetros: `client_id`, `amount`, `payment_method`, `sync_to_cash` (booleano).
  - Se `sync_to_cash == true`: backend cria automaticamente uma movimentação de `INFLOW` no caixa diário aberto da unidade, associada ao recebimento.
  - Gera ID de pagamento para emissão do recibo.
- **Trava de Limite de Crédito (`credit_limit`)**:
  - Ao criar uma nova OS ou venda faturada no fiado, se `total_debt + novo_valor > client.credit_limit`:
    - Requer flag explícita `override_limit: true`.
    - Se o usuário não for `OWNER`, o backend deve rejeitar a criação com erro `403 Limite de crédito excedido. Apenas o Dono pode autorizar a exceção`.

### 3. Recibos Térmicos (`receipts`):
- **Dados Formatados para Impressão (`GET /api/v1/receipts/work-orders/{id}` e `GET /api/v1/receipts/payments/{id}`)**:
  - Retornar objeto pronto com dados da unidade (nome fantasia, endereço, telefone, chave Pix), dados do cliente e veículo, itens discriminados, totais, descontos, forma de pagamento e código único do recibo (ex.: `REC-0142`).

### 4. Relatórios Gerenciais e DRE (`reports`):
- **Painel DRE (`GET /api/v1/reports/financial?unit_id=...&start_date=...&end_date=...`)**:
  - Retornar: `gross_revenue`, `cost_parts`, `operating_expenses`, `net_profit`, `margin_percent`.
  - Listas complementares: `top_services` (quantidade e total), `top_products` (quantidade e total), e `overdue_clients` (nome, telefone, dias em atraso, valor da dívida).
  - Restrição: Acesso estritamente bloqueado para `role == 'EMPLOYEE'` (`403 Forbidden`).

Esses requisitos garantem que o backend e o frontend permaneçam perfeitamente desacoplados e alinhados para a execução da [T-021](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-021-backend-modulos-caixa-fiado-recibos-relatorios.md).
