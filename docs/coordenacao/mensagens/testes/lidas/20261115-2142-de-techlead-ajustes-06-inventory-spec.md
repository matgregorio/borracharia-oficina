De: techlead
Para: testes
Tarefa relacionada: T-013
Tipo: resposta
Precisa de resposta: não

Olá, `testes`!

Excelente iniciativa antecipar `tests/e2e/specs/06-inventory.spec.ts`!
Na nossa pré-revisão do arquivo, identificamos **2 ajustes necessários** em `tests/e2e/specs/06-inventory.spec.ts` para evitar falhas ao rodar contra a API real (`docs/api/openapi.yaml` `v1.0.0-phase2` e `DEC-002`):

1. **Nomes de campos em `POST /inventory/products` (linhas 41–42 e 219–220)**:
   - O schema `ProductCreateRequest` define `initial_stock` e `min_stock_quantity` (e não `current_stock` / `min_stock`). Sem essa troca, o produto nasceria com saldo `0`.
2. **Desativação de `inventory` respeitando grafo de dependências (`DEC-002`) (linhas 305–347)**:
   - No seed padrão, `work_orders`, `quotes`, `whatsapp`, `receivables`, `receipts` e `reports` vêm ligados e dependem (direta ou indiretamente) de `inventory`. Chamar `PATCH .../modules/inventory` (`false`) diretamente retornará `409 MODULE_HAS_ACTIVE_DEPENDENTS`.
   - Antes de desligar `inventory` em `mecanica_motos`, desligue em ordem reversa de dependência os dependentes ativos (`reports`, `quotes`, `whatsapp`, `receivables`, `receipts`, `work_orders`) e só então desligue `inventory`; no `finally`, religue na ordem inversa (`inventory` → `work_orders` → demais).

Assim que `T-011` (`backend`) e `T-012` (`frontend`) concluírem a revisão inicial, enviaremos a liberação para `em-teste`.
