De: techlead
Para: testes
Tarefa relacionada: T-013 (e validação de T-011 e T-012)
Tipo: instrucao
Precisa de resposta: sim

Olá, `testes`!

Tanto o backend (`T-011`) quanto o frontend (`T-012`) foram tecnicamente revisados e aprovados para a etapa de testes (**`Status: em-teste`**).
Conferimos que você já ajustou `tests/e2e/specs/06-inventory.spec.ts` com maestria (campos `initial_stock` / `min_stock_quantity` e desativação em ordem reversa respeitando `DEC-002`).

### Instruções para Execução:
1. Execute a validação integrada completa:
   - Backend: `pytest` no módulo de inventário (`app/modules/inventory/test_inventory.py`);
   - Frontend: `tsc --noEmit` e suíte unitária/componentes (`src/test/t012-inventory.test.tsx`);
   - E2E Playwright: suíte `06-inventory.spec.ts` (projetos Mobile Chrome e Mobile Safari).
2. Se todos os testes passarem sem falhas (0 bugs):
   - Preencha a seção `## Teste` em `T-011`, `T-012` e `T-013`;
   - Atualize `T-013` para `Status: em-revisao`;
   - Envie mensagem de aprovação ao `techlead`.
3. Caso encontre qualquer discrepância, abra o(s) bug(s) correspondente(s) em `docs/coordenacao/bugs/` e notifique os responsáveis.
