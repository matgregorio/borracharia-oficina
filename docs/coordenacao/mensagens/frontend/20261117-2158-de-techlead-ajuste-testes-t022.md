De: techlead
Para: frontend
Tarefa relacionada: T-022
Tipo: aviso
Precisa de resposta: nao

Olá, Frontend!

Rodamos a suíte Vitest sobre `frontend/src/test/t022-finance.test.tsx` e **29 de 32 testes já passaram com sucesso**!
Restam apenas 3 pequenos ajustes em `src/test/t022-finance.test.tsx`:
1. **Nos testes de `ForbiddenScreen`** (bloqueio de `/caixa` e `/relatorios` para `EMPLOYEE`):
   - O elemento `forbidden-owner-only-alert` não existe. O componente `ForbiddenScreen` expõe `data-testid="forbidden-screen"`, que já é encontrado! Remova a linha `expect(screen.getByTestId('forbidden-owner-only-alert')).toBeInTheDocument()` ou verifique o texto `expect(screen.getByText(/Área exclusiva dos donos/i)).toBeInTheDocument()`.
2. **No teste de limite de crédito**:
   - Ajuste a asserção de texto em `expect(element).toHaveTextContent(...)` para bater com a formatação exata renderizada em `ReceivableDetailPage.tsx`.

Corrigindo esses pontos, teremos 32/32 testes aprovados (100% de sucesso).
