De: techlead
Para: frontend
Tarefa relacionada: T-022
Tipo: aviso
Precisa de resposta: nao

Olá, Frontend!

O contrato oficial da API em [docs/api/openapi.yaml](file:///C:/Users/Mateus/Desktop/Borracharia/docs/api/openapi.yaml) foi atualizado para a versão `1.0.0-phase4`.
Você já pode alinhar o seu `frontend/src/api/schema.d.ts` e implementar as funções do cliente de API (`frontend/src/api/client.ts`) para os módulos:
- `cash_register`: `openCashRegister`, `getCurrentCashRegister`, `createCashMovement`, `closeCashRegister`, `getCashRegistersHistory`;
- `receivables`: `listReceivables`, `createReceivable`, `getReceivable`, `createReceivablePayment`;
- `receipts`: `getWorkOrderReceipt`, `getReceivablePaymentReceipt`;
- `reports`: `getCashSummaryReport`, `getDreReport`, `getReceivablesReport`.

Lembre-se da Regra de Ouro (DEC-006): `BottomNav` exclusiva nas telas-raiz (`/caixa`, `/fiado`, `/relatorios`), e `BottomActionBar` (56px) com `showBottomNav={false}` nas telas filhas e modais.
