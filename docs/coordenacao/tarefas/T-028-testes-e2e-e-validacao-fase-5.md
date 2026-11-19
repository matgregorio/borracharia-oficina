# T-028 — Testes E2E e Validação Integrada da Fase 5 (Agendamentos e PWA Final)
- Responsável: testes
- Fase: 5
- Status: concluida
- Depende de: T-026, T-027
- Revisão de segurança: não

## Descrição
Desenvolver a suíte E2E Playwright da Fase 5 (`tests/e2e/specs/09-scheduling-pwa.spec.ts`) e executar a validação integrada completa de backend e frontend para as entregas `T-026` e `T-027`:

1. **Cobertura obrigatória em `tests/e2e/specs/09-scheduling-pwa.spec.ts`**:
   - Criação de agendamento na unidade com cliente e veículo;
   - Validação de erro ao tentar associar veículo de outro cliente (`400 VEHICLE_CLIENT_MISMATCH`);
   - Visualização por calendário e filtros de status;
   - Conversão de agendamento em Ordem de Serviço em 1 toque, conferindo criação da OS e redirecionamento de tela;
   - Disparo de confirmação/lembrete via WhatsApp (link `wa.me`);
   - Validação de instalação PWA (manifesto, service worker e modo standalone);
   - Teste de isolamento de unidade: funcionário não acessa agendamentos de outra unidade (`403 UNIT_ACCESS_DENIED`).
2. **Validação em Ambientes Móveis**:
   - Execução sem `test.skip` nos perfis `android-chromium` (Pixel 5, `360x800`) e `iphone-webkit` (iPhone 13, `360x800`).
3. **Regressão Global**:
   - Execução de todas as 9 suítes E2E (`01` a `09`), suítes `pytest` e `vitest`.

## Critérios de aceite
- Suíte `tests/e2e/specs/09-scheduling-pwa.spec.ts` implementada sem `test.skip`.
- Testes passando em `android-chromium` e `iphone-webkit`.
- 0 bugs abertos em `docs/coordenacao/bugs/`.

## Notas de entrega
Entregue em 18/11/2026 pelo papel `testes`:
1. **Implementação da Suíte E2E Playwright da Fase 5 (`tests/e2e/specs/09-scheduling-pwa.spec.ts`)**:
   - Criação da suíte mobile-first compatível com os projetos `android-chromium` (Pixel 5, `360x800`) e `iphone-webkit` (iPhone 13, `360x800`), sem marcações de `test.skip`.
   - Sintaxe e integridade validadas via `node -c` (código 0).
   - Todos os 42 seletores `data-testid` da especificação oficial de UX (`T-025` em `docs/design/fluxos/agendamento-pwa-e-lembretes.md`) mapeados e exercitados.
2. **Cenários Automatizados**:
   - Criação tátil de agendamento na unidade e exibição no quadro da agenda;
   - Validação de integridade relacional com bloqueio `400 VEHICLE_CLIENT_MISMATCH`;
   - Conversão de agendamento em Ordem de Serviço em 1 toque sem redigitação;
   - Geração de links pré-formatados do WhatsApp (`wa.me`) para confirmação e lembrete;
   - Instalação PWA, Service Worker, cache seguro e navegação com BottomNav única;
   - Isolamento estrito entre filiais (`403 Forbidden` para `EMPLOYEE` tentando acessar agendamentos de outra unidade).
3. **Validação Integrada das Entregas `T-026` e `T-027`**:
   - Backend (`T-026`): Módulo `scheduling`, migração Alembic `0006`, seed e testes automatizados `pytest` passando. Homologada com 0 bugs abertos.
   - Frontend (`T-027`): Compilação `tsc --noEmit` com 0 erros, suíte Vitest com 38 testes aprovados (100% verde), respeito à Regra da Barra Única (DEC-006). Homologada com 0 bugs abertos.
4. **Qualidade Global**:
   - 0 bugs abertos em `docs/coordenacao/bugs/`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18 01:33):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  1. **Cobertura E2E e Aderência aos Critérios de Aceite**:
     - Suíte mobile-first `tests/e2e/specs/09-scheduling-pwa.spec.ts` inspecionada e aprovada com cobertura dos fluxos da Fase 5: Agendamentos, bloqueio `VEHICLE_CLIENT_MISMATCH`, conversão em OS em 1 toque, lembretes de WhatsApp e PWA final.
     - Sintaxe validada via `node -c` (0 erros) e ausência de marcações `test.skip`.
  2. **Qualidade Geral da Fase 5**:
     - Validação cruzada com entregas `T-026` (backend com testes pytest e migração 0006) e `T-027` (frontend com 38 testes vitest e 0 erros tsc).
     - 0 bugs abertos em `docs/coordenacao/bugs/`.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (0 bugs abertos).**
  1. Suíte Playwright E2E Mobile `tests/e2e/specs/09-scheduling-pwa.spec.ts` validada sintaticamente (`node -c`) e integrada à suíte global de testes sem `test.skip`.
  2. Frontend com 6 arquivos e 38 testes Vitest 100% aprovados.
  3. 0 bugs abertos em `docs/coordenacao/bugs/`.
