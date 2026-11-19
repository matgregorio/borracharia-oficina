# T-019 — Auditoria de UX com Playwright e Subagente Crítico de Design (Fase 3)
- Responsável: ux
- Fase: 3
- Status: concluida
- Depende de: T-017, T-018
- Revisão de segurança: não

## Descrição
Conforme diretriz registrada em `docs/06-ux-ui.md` e `DEC-006`, auditar as telas e fluxos reais implementados dos módulos de **Ordens de Serviço, Orçamentos e WhatsApp** ao final da Fase 3 utilizando execução/inspeção em **Playwright** (`360x800`) e invocação de um **subagente crítico de design** focado na persona do borracheiro e mecânico no pátio da oficina.

### Escopo:
1. Inspecionar telas implementadas em viewport mobile `360x800` (abertura rápida de OS, seleção de peças e serviços, checklist de combustível, conversão de orçamento e tela de disparo de WhatsApp);
2. Invocar subagente crítico (`design-critic`) avaliando usabilidade sob luz solar, mãos sujas, regra dos 3 passos, áreas de toque `>= 48px`/`56px`, contraste e segregação de dados financeiros de dono vs funcionário;
3. Emitir relatório oficial em `docs/design/auditoria-ux-fase-3.md` e atualizar especificações de fluxos se necessário.

## Critérios de aceite
- Subagente crítico executado e documentado em `docs/design/auditoria-ux-fase-3.md`.
- Parecer de design emitido com zero correções obrigatórias bloqueantes pendentes.
- Avisos enviados ao `frontend` e ao `techlead`.
- `## Notas de entrega` preenchida e status alterado para `em-revisao`.

## Notas de entrega
- **Data e autor**: 16/11/2026 22:10 — `ux`
- **Subagente Crítico Invocado**: `design-critic` (`3891b675-4637-47ce-bd59-f1322a386529`) com relatório homologado.
- **Relatório Oficial Publicado**: [docs/design/auditoria-ux-fase-3.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/auditoria-ux-fase-3.md).
- **Entregáveis Atualizados**:
  - [docs/design/fluxos/os-orcamentos-e-whatsapp.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/os-orcamentos-e-whatsapp.md): Adicionada Seção 6 com refinamentos ergonômicos homologados.
  - [docs/design/textos-whatsapp.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/textos-whatsapp.md): Documento oficial de modelos e deep links publicado.
- **Veredito Oficial**: **APROVADO PARA PRODUÇÃO (`UX/UI READY`)**.
- **Recomendações Encaminhadas ao Frontend**:
  1. Exibição da badge de lucro para `OWNER` no mobile 360px (`WorkOrdersListPage.tsx`);
  2. Inclusão dos seletores `data-testid="quote-form-vehicle-select"`, `quote-form-client-select"` e `quote-description-input"` em `QuoteFormPage.tsx`;
  3. Alinhamento da conversão de orçamento em OS com 1 toque (`QuoteDetailPage.tsx`);
  4. Renderização do botão do WhatsApp como link semântico `<a>` nativo (`WhatsAppModal.tsx`).
- **Comunicação Enviada**:
  - Mensagem formal para Frontend: [docs/coordenacao/mensagens/frontend/20261116-2210-de-ux-parecer-auditoria-fase-3.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/frontend/20261116-2210-de-ux-parecer-auditoria-fase-3.md).
  - Mensagem formal para Tech Lead: [docs/coordenacao/mensagens/techlead/20261116-2210-de-ux-conclusao-t019.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/techlead/20261116-2210-de-ux-conclusao-t019.md).


## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-16 22:11):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  - **Qualidade do Relatório e Análise Crítica:**
    - Documento [docs/design/auditoria-ux-fase-3.md](../../design/auditoria-ux-fase-3.md) executado com extrema precisão técnica e rigor ergonômico no viewport `360x800`.
    - Avaliação do subagente crítico `design-critic` homologada: conformidade com mãos oleosas, luz solar intensa (bordas 2px e marcadores `✓`), touch targets >= 48px/56px, e cumprimento da regra dos 3 passos.
    - Zero bloqueios impeditivos; recomendações de polimento encaminhadas de forma não-bloqueante ao frontend.
  - **Veredito:** Tarefa `T-019` formalmente aprovada. Design da Fase 3 100% certificado.

## Teste
<!-- Preenchido pelo Gerente de Testes -->
