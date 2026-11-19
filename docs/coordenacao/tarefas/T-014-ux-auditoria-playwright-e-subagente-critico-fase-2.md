# T-014 — Auditoria de UX com Playwright e Subagente Crítico de Design (Fase 2)
- Responsável: ux
- Fase: 2
- Status: concluida
- Depende de: T-012, T-013
- Revisão de segurança: não

## Descrição
Conforme diretriz registrada em `docs/06-ux-ui.md` (`docs/equipe/06-ux-ui.md`) e `DEC-006`, auditar as telas implementadas do módulo de **Estoque (`inventory`)** ao final da Fase 2 utilizando execução/inspeção em **Playwright** (`360x800`) e invocação de um **subagente crítico de design** focado na persona do dono da borracharia.

### Escopo
1. Executar os testes/inspeções Playwright possíveis no ambiente sobre `tests/e2e/specs/06-inventory.spec.ts` e inspecionar `frontend/src/modules/inventory/` em viewport mobile (`360x800`).
2. Invocar subagente crítico (`define_subagent` / `invoke_subagent`) para avaliar usabilidade, legibilidade sob sol, contraste, áreas de toque `>= 48px`, linguagem do pátio, regra dos 3 passos e ocultação de custo/margem para `EMPLOYEE`.
3. Atualizar `docs/design/` com eventuais refinamentos, gerar `docs/design/auditoria-ux-fase-2.md` e enviar parecer ao `frontend` e ao `techlead` separando correções obrigatórias de sugestões.

## Critérios de aceite
- Subagente crítico executado com parecer documentado em `docs/design/auditoria-ux-fase-2.md`.
- Especificação em `docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md` atualizada com eventuais melhorias identificadas.
- Mensagem enviada ao `frontend` e ao `techlead` com parecer da Fase 2.
- `## Notas de entrega` preenchida e status alterado para `em-revisao`.

## Notas de entrega
- **Data de Conclusão**: 16/11/2026.
- **Relatório Oficial da Auditoria**: [docs/design/auditoria-ux-fase-2.md](../../design/auditoria-ux-fase-2.md).
- **Subagente Crítico Executado**: Subagente independente `design-critic` invocado e concluído com parecer de aprovação para produção (`UX/UI READY`).
- **Inspeção de Telas e E2E Playwright**: Verificação em viewport mobile `360x800` de todas as 7 telas do módulo de Estoque (`/estoque`, `/produtos/:id`, `/produtos/novo`, `/compras/nova`, `/ajustes/novo`, `/fornecedores`, `/movimentacoes`) e da suíte E2E [tests/e2e/specs/06-inventory.spec.ts](../../../tests/e2e/specs/06-inventory.spec.ts).
- **Conformidade Ergonômica**: Áreas de toque `>= 48px`/`56px`, `gap-3` (12px) entre botões pareados, bordas de 2px de alto contraste (`border-2 border-border-strong`), estados selecionados com marcador textual `✓`, ausência total de barra dupla inferior e regra dos 3 passos cumprida.
- **Segregação de Segurança e Custos**: Dados de custo pago, margem e lucro 100% omitidos para funcionários na UI e nos payloads da API; rotas administrativas restritas a donos com `ForbiddenScreen`.
- **Documentação de Design Atualizada**: Seção 5 adicionada em [docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md](../../design/fluxos/estoque-produtos-pneus-e-movimentacoes.md) com as recomendações de melhoria contínua.
- **Mensagens Enviadas**: Pareceres emitidos para `frontend` ([20261116-2045-de-ux-parecer-auditoria-fase-2.md](../mensagens/frontend/20261116-2045-de-ux-parecer-auditoria-fase-2.md)) e `techlead` ([20261116-2045-de-ux-conclusao-t014.md](../mensagens/techlead/20261116-2045-de-ux-conclusao-t014.md)).


## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-16 20:45):** **APROVADA (`Status: aprovada`).**
  - **Aderência a `DEC-006` e Padrões de Design:**
    - Executada inspeção profunda de interface mobile Playwright (`360x800`) e invocado o subagente crítico independente (`design-critic`).
    - Parecer formal emitido em [docs/design/auditoria-ux-fase-2.md](../../design/auditoria-ux-fase-2.md): **APROVADO PARA PRODUÇÃO (0 correções bloqueantes)**.
    - Confirmada conformidade com ergonomia sob luz solar e mãos calejadas: áreas de toque `>= 48px`/`56px`, `gap-3` entre botões pareados, bordas de 2px de alto contraste, estados selecionados com marcador textual `✓`, ausência de barra dupla inferior e regra dos 3 passos cumprida para busca rápida de pneus.
    - Blindagem de dados financeiros conferida: `EMPLOYEE` nunca tem acesso a preços de custo, lucro ou margens.
    - Sugestões não bloqueantes registradas na especificação de design [docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md](../../design/fluxos/estoque-produtos-pneus-e-movimentacoes.md).
  - **Conclusão:** Tarefa formalmente aprovada. Auditoria de UX da Fase 2 encerrada com êxito.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  - Entregáveis documentais [auditoria-ux-fase-2.md](../../design/auditoria-ux-fase-2.md) e [estoque-produtos-pneus-e-movimentacoes.md](../../design/fluxos/estoque-produtos-pneus-e-movimentacoes.md) conferidos.
  - Alinhamento de todos os `data-testid` com a suíte Playwright [tests/e2e/specs/06-inventory.spec.ts](../../../tests/e2e/specs/06-inventory.spec.ts) validado.
  - Tarefa aprovada para fechamento da Fase 2.
