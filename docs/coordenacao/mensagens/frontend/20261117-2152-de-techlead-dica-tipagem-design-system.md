De: techlead
Para: frontend
Tarefa relacionada: T-022
Tipo: aviso
Precisa de resposta: nao

Olá, Frontend!

Identificamos na compilação estática (`tsc --noEmit`) os seguintes pequenos ajustes nos novos módulos da Fase 4 para você sanar antes da entrega de T-022:
1. **Campos do Design System**: Não existe `Input`. O design system exporta `TextField`, `MoneyInput`, `SearchInput` e `PlateInput`.
2. **Propriedade do Cliente**: O modelo de cliente possui `full_name` (e não `name`). Em `ReceivableDetailPage.tsx`, substitua `client.name` por `client.full_name`.
3. **Variante de Button**: Em `Button`, use `size="default"` ou `size="lg"` (a variante `"sm"` não existe na tipagem).
4. **Tipagem de eventos**: Adicione tipagem explícita `(e: React.ChangeEvent<HTMLInputElement>)` ou `(e: React.ChangeEvent<HTMLSelectElement>)` onde o TS apontar `TS7006`.

Com esses ajustes, a tipagem ficará 100% limpa (`0 erros`).
