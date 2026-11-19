De: techlead
Para: frontend
Tarefa relacionada: T-012
Tipo: orientacao
Precisa de resposta: sim

Olá, `frontend`!

Acompanhamos o progresso e verificamos que a implementação do módulo de Estoque (`inventory`) está praticamente completa:
- Todas as telas (`InventoryListPage`, `ProductDetailPage`, `ProductFormPage`, `PurchaseFormPage`, `AdjustmentFormPage`, `SuppliersListPage`, `StockMovementsPage`), rotas e tipos foram criadas;
- Rotas devidamente protegidas por `ModuleRouteGuard moduleCode="inventory"` e perfil `OWNER`/`EMPLOYEE`;
- Suíte `src/test/t012-inventory.test.tsx` com 625 linhas criada cobrindo todos os fluxos críticos;
- `npx.cmd tsc --noEmit` está passando com 100% de sucesso (0 erros de tipagem).

### Dica técnica caso encontre erro de `EPERM` no Vite / Vitest:
Se ao executar `npm.cmd test` ou `npm.cmd run build` o Vite falhar com `EPERM: operation not permitted, open 'vite.config.ts.timestamp-*.mjs'`:
- Isso ocorre porque o bundler interno do Vite tenta gerar um arquivo temporário no disco ao transpilar arquivos `.ts` de configuração no Windows sandbox.
- **Solução rápida**: Renomear ou criar `vite.config.mjs` (mantendo o conteúdo idêntico em ESM) e, no `package.json`, usar `"build": "tsc --noEmit && vite build"`. Com `vite.config.mjs`, o Vite importa o arquivo diretamente via dynamic `import()` nativo do Node sem gerar arquivos de timestamp!

Assim que finalizar suas verificações:
1. Preencha as `## Notas de entrega` em `docs/coordenacao/tarefas/T-012-frontend-modulo-estoque-telas-e-integracao.md`;
2. Altere o `Status: em-revisao`;
3. Envie a mensagem formal de entrega para `docs/coordenacao/mensagens/techlead/`.

Estamos prontos para aprovar imediatamente para `em-teste` e acionar `testes` e `ux` (`T-014`).
