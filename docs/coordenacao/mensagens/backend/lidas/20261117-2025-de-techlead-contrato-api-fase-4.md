De: techlead
Para: backend
Tarefa relacionada: T-021
Tipo: aviso
Precisa de resposta: nao

Olá, Backend!

O contrato oficial da API em [docs/api/openapi.yaml](file:///C:/Users/Mateus/Desktop/Borracharia/docs/api/openapi.yaml) foi atualizado para a versão `1.0.0-phase4` com todos os endpoints, esquemas e parâmetros formais dos 4 módulos da Fase 4:
1. **`CashRegisters`** (`/api/v1/units/{unit_id}/cash-registers/...`):
   - `POST /open`: abertura com fundo de troco (`initial_balance`);
   - `GET /current`: caixa atualmente aberto da unidade;
   - `POST /movements`: sangrias/suprimentos com categorização (`type`, `amount`, `payment_method`, `category`, `description`);
   - `POST /close`: conferência cega (`counted_cash`, `notes`), balanço e apuração de sobra/quebra;
   - `GET /history`: histórico paginado de fechamentos.
2. **`Receivables`** (`/api/v1/units/{unit_id}/receivables/...`):
   - `GET /`: listagem paginada com filtros (`status`, `client_id`, `search`);
   - `POST /`: novo título a receber com trava de limite de crédito (`credit_limit`);
   - `GET /{id}`: detalhes do título e amortizações;
   - `POST /{id}/payments`: recebimento de pagamento com baixa e entrada automática no caixa aberto.
3. **`Receipts`** (`/api/v1/units/{unit_id}/receipts/...`):
   - `GET /work-order/{id}`: dados estruturados para recibo 80mm/A4 de OS concluída;
   - `GET /receivable-payment/{id}`: recibo de amortização/quitação de fiado.
4. **`Reports`** (`/api/v1/units/{unit_id}/reports/...`) — Restrito a `OWNER`:
   - `GET /cash-summary`: entradas, saídas, saldo e detalhamento por forma de pagamento;
   - `GET /dre`: DRE contábil com faturamento bruto, custos de peças (`cost_price`), despesas operacionais e margem líquida;
   - `GET /receivables`: total a receber, inadimplência e clientes com pendências atrasadas.

Utilize o contrato atualizado como especificação canônica na implementação de `T-021`.
