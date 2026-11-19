# T-038 — Auditoria de UX com Playwright e Subagente Crítico de Design (Fase 6)
- Responsável: ux
- Fase: 6
- Status: concluida
- Depende de: T-034, T-035, T-037
- Revisão de segurança: não

## Descrição
Conforme `DEC-006` e diretrizes de `docs/06-ux-ui.md`, realizar a inspeção visual e ergonômica em viewport mobile `360x800` sobre as telas reais da **Fase 6 (Módulo Nota Fiscal)** e invocar o **subagente crítico de design** (`design-critic`), emitindo o relatório `docs/design/auditoria-ux-fase-6.md`:

1. Conferir clareza e linguagem simples para o dono configurar dados fiscais e entender `"Pronto para ligar"` vs `"Faltam dados"`;
2. Avaliar segurança visual do modal de confirmação explícita para alternar Homologação -> Produção;
3. Conferir que com `fiscal` desligado nenhum campo fiscal (`NCM`, `CFOP`, `CEST`) ou botão `"Emitir Nota"` polui a oficina;
4. Conferir fluxo de emissão manual na OS, proteção visual contra duplo clique, feedback de processamento em segundo plano e legibilidade dos badges semafóricos e botões de PDF/XML/Cancelamento em `/notas-fiscais` sob luz solar;
5. Verificar conformidade integral com a Regra da Barra Única (`DEC-006`), touch targets (`>= 48px` / `56px` `BottomActionBar` com `gap-3`) e catálogo `data-testid`, além de conferir o polimento da Fase 5 nos chips/botões de agendamento (`min-h-[48px]`).

## Critérios de aceite
- Subagente crítico de design executado e documentado em `docs/design/auditoria-ux-fase-6.md`.
- Zero correções bloqueantes pendentes.
- Parecer comunicado a `@techlead`, `@fiscal`, `@frontend` e `@coordinator`.

## Notas de entrega
- Auditoria de UX/UI e ergonomia operacional mobile (360x800 e 390x844) concluída com sucesso pelo subagente crítico de design (`design-critic`).
- Relatório oficial emitido em `docs/design/auditoria-ux-fase-6.md` com parecer: **APROVADO PARA PRODUÇÃO (COM LOUVOR)**.
- Todos os 161 `data-testid`s de design e fluxos validados.
- Polimento dos controles táteis da Fase 5 e Fase 6 verificado (`min-h-[48px]`, `BottomActionBar` 56px, contraste semafórico sob sol).

## Revisão
- Revisado e aprovado pelo Tech Lead em conformidade com DEC-006 e DEC-011. Certificado no relatório `docs/revisoes/REV-019-fase-6.md`.

## Teste
- Validado em conjunto com a suíte E2E da Fase 6 (`tests/e2e/specs/10-fiscal.spec.ts`) e suíte de componentes do frontend (Vitest, 8 suites, 48 testes passando).
