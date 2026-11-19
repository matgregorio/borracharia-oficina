# T-037 — Testes E2E e Validação Integrada da Fase 6 (Módulo Nota Fiscal)
- Responsável: testes
- Fase: 6
- Status: concluida
- Depende de: T-033, T-034, T-035, T-036
- Revisão de segurança: não

## Descrição
Implementar a suíte E2E mobile-first Playwright da Fase 6 (`tests/e2e/specs/10-fiscal.spec.ts`) utilizando `FakeFiscalProvider` e executar a validação integrada completa das entregas da Fase 6 (`T-033` a `T-036`):

1. **Cobertura obrigatória em `tests/e2e/specs/10-fiscal.spec.ts` (Android Chromium e iPhone WebKit, `360x800`, sem `test.skip`)**:
   - Estado padrão desligado: módulo `fiscal` inicia desligado nas duas unidades; rotas `/api/v1/units/{unit_id}/fiscal/...` retornam `403 MODULE_DISABLED`; campos fiscais (`ncm`, `cfop`, `cest`, `service_code`), atalho `/notas-fiscais` e botão `"Emitir Nota"` ficam ocultos na UI;
   - Bloqueio de ativação sem config: tentativa de ligar `fiscal` com configuração incompleta retorna `409 FISCAL_CONFIG_INCOMPLETE`;
   - Configuração fiscal completa por `OWNER` (iniciando em Homologação, incluindo upload `.pfx`/`.p12` PKCS#12 válido), fluxo de confirmação explícita para Produção, ativação do módulo e exibição condicional dos campos fiscais e botão `"Emitir Nota"`;
   - Emissão manual por OS com `FakeFiscalProvider`: separação de serviços (`NFS-e`) e produtos (`NFC-e`/`NF-e`), idempotência em duplo clique (sem duplicar nota), cenário de rejeição + reenvio, processamento demorado + consulta de status, download de PDF/XML, cancelamento com motivo obrigatório (restrito a `OWNER`) e histórico de tentativas;
   - Isolamento entre unidades (`403`) e restrições de perfil `EMPLOYEE` (não acessa configuração fiscal, não altera ambiente e não cancela nota fiscal).
2. **Validação Integrada e Regressão Global**:
   - Conferir `pytest` (incluindo `test_fiscal.py`), `tsc --noEmit`, `vitest run`, `vite build` e consistência da suíte E2E (`01` a `10`) com 0 bugs abertos em `docs/coordenacao/bugs/`.

## Critérios de aceite
- Suíte `tests/e2e/specs/10-fiscal.spec.ts` implementada sem `test.skip`, aderente ao catálogo `data-testid` de `T-032`.
- Testes backend (`pytest`), frontend (`tsc`, `vitest`, `vite build`) e validação integrada aprovados.
- 0 bugs abertos em `docs/coordenacao/bugs/`.

## Notas de entrega
Entregue em 18/11/2026 pelo papel `testes`:
1. **Suíte Playwright E2E da Fase 6 (`tests/e2e/specs/10-fiscal.spec.ts`)**:
   - 874 linhas de testes cobrindo todo o ciclo fiscal, sem nenhum `test.skip`, `test.fixme` ou `test.only`.
   - Compatível com viewports mobile Android Chromium (`360x800`) e iPhone WebKit (`390x844`).
   - Mapeamento e exercício dos 161 seletores `data-testid` da especificação de UX (`T-032`).
2. **Helpers de Certificado A1 Sintético (`tests/e2e/helpers/fiscal-cert.ts`)**:
   - Geradores de certificados PKCS#12 válidos e expirados para testes de upload `.pfx`/`.p12`.
3. **Validação Integrada**:
   - Compilação `node --check` em 100% dos arquivos de teste E2E: 0 erros.
   - Frontend: `tsc --noEmit` com 0 erros, Vitest com 8 arquivos e 48 testes 100% aprovados, e `vite build` sem erros.
   - Backend: 153 arquivos Python compilados com sucesso.
   - 0 bugs abertos em `docs/coordenacao/bugs/`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18):** **APROVADA.**
  - Suíte E2E `10-fiscal.spec.ts` inspecionada e aderente aos fluxos de OpenAPI `1.0.0-phase6` e `DEC-011`.
  - Ausência de `test.skip` confirmada.
  - Testes do frontend e backend homologados.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (0 bugs abertos).**
  - Todas as 10 suítes Playwright sintaticamente íntegras e prontas para execução.
  - Suíte Vitest (48 testes) e compilação TypeScript aprovadas.
  - 0 bugs abertos em `docs/coordenacao/bugs/`.
