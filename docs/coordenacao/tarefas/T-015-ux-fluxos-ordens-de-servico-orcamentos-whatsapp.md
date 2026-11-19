# T-015 — Design dos Fluxos de Ordens de Serviço, Orçamentos e WhatsApp — Fase 3
- Responsável: ux
- Fase: 3
- Status: concluida
- Depende de: T-010 (Design System e padrões ergonômicos estabelecidos)
- Revisão de segurança: não

## Descrição
Mapear e documentar os fluxos visuais e ergonômicos mobile (`360x800`) para os módulos da **Fase 3**:
1. **Ordens de Serviço (`work_orders`)**:
   - Abertura rápida de OS vinculada a Cliente e Veículo (com atalho para cadastrar cliente/veículo direto se não existir);
   - Checklist de entrada visual simplificado (nível de combustível com chips visuais rápidos, odômetro, relato do cliente e avarias prévias);
   - Inclusão ágil de itens: serviços (mão de obra) e peças/pneus do estoque com busca rápida;
   - Transição clara de status (`ABERTA` → `EM ANDAMENTO` → `AGUARDANDO PEÇAS` → `CONCLUÍDA` / `CANCELADA`);
   - Segregação de visão: Dono vê custos e lucratividade da OS; Funcionário vê apenas valores cobrados do cliente;
   - Regra de navegação única (sem barra dupla inferior nas telas-raiz).
2. **Orçamentos (`quotes`)**:
   - Elaboração ágil de orçamento com itens de serviços e peças;
   - Conversão em OS em 1 toque (`Converter em OS`);
   - Envio para WhatsApp do cliente com 1 toque.
3. **WhatsApp (`whatsapp`)**:
   - Modal/ações de disparo com deep link `https://wa.me/55...` formatado com texto limpo e educado (aprovação de orçamento e aviso de OS pronta para retirada com chave PIX opcional).
4. **Tabela de Seletores E2E Padronizados**:
   - Catálogo exaustivo de atributos `data-testid` para todos os botões, campos, status, cards e ações das telas.

## Critérios de aceite
- Especificação publicada em `docs/design/fluxos/os-orcamentos-e-whatsapp.md`.
- Tabela oficial de `data-testid` contendo todos os seletores necessários para as suítes automatizadas de frontend e E2E.
- Padrões ergonômicos do pátio preservados: áreas de toque `>= 48px`/`56px`, `gap-3` (12px) entre botões pareados, bordas de 2px sob sol intenso e marcador `✓` nos estados selecionados.
- Notificação enviada ao `techlead`, `backend`, `frontend` e `testes`.
- `## Notas de entrega` preenchida e status alterado para `em-revisao`.

## Notas de entrega
- **Data de Conclusão**: 16/11/2026.
- **Especificação de Design Entregue**: [docs/design/fluxos/os-orcamentos-e-whatsapp.md](../../design/fluxos/os-orcamentos-e-whatsapp.md).
- **Módulos Cobertos**:
  - `work_orders`: listagem `/ordens-servico`, abertura em 3 passos `/ordens-servico/nova`, checklist de entrada com 5 chips de combustível, odômetro e avarias, inclusão de serviços e peças integradas ao estoque da Fase 2, máquina de estados visual e baixa atômica na conclusão.
  - `quotes`: listagem `/orcamentos`, criação `/orcamentos/novo`, ficha com conversão em 1 toque (`⚡ Converter em OS`) e envio direto para WhatsApp.
  - `whatsapp`: modelos de mensagens polidas e geração de deep links nativos `https://wa.me/55...` com chave PIX opcional.
- **Segregação de Segurança e Custos**: Dados de custo pago, margem e lucratividade visíveis exclusivamente para `OWNER`, permanecendo 100% omitidos da interface e dos schemas de API para `EMPLOYEE`.
- **Navegação e Ergonomia**: Atualizado [docs/design/navegacao.md](../../design/navegacao.md); ausência total de barra dupla (`BottomNav` exclusiva nas telas-raiz; formulários usam `BottomActionBar` de 56px), áreas de toque `>= 48px`/`56px`, `gap-3` (12px) entre botões pareados, bordas de alto contraste de 2px e marcadores visuais `✓`.
- **Tabela de Seletores E2E**: Publicada no documento com mais de 50 seletores `data-testid` cobrindo todos os fluxos de automação.
- **Mensagens Enviadas**: Notificações formais encaminhadas para `techlead` ([20261116-2100-de-ux-entrega-t015.md](../mensagens/techlead/20261116-2100-de-ux-entrega-t015.md)), `frontend` ([20261116-2100-de-ux-fluxos-t015-fase-3.md](../mensagens/frontend/20261116-2100-de-ux-fluxos-t015-fase-3.md)), `backend` ([20261116-2100-de-ux-fluxos-t015-fase-3.md](../mensagens/backend/20261116-2100-de-ux-fluxos-t015-fase-3.md)) e `testes` ([20261116-2100-de-ux-tabela-testid-fase-3.md](../mensagens/testes/20261116-2100-de-ux-tabela-testid-fase-3.md)).


## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-16 21:00):** **APROVADA (`Status: aprovada`).**
  - **Qualidade dos Fluxos e Ergonomia Mobile:**
    - Documento [docs/design/fluxos/os-orcamentos-e-whatsapp.md](../../design/fluxos/os-orcamentos-e-whatsapp.md) perfeitamente alinhado às diretrizes de `docs/06-ux-ui.md`, `DEC-006` e `DEC-008`.
    - Regra dos 3 passos cumprida para abertura de OS e conversão de orçamento a partir da Home.
    - Checklist de entrada simplificado em chips visuais rápidos para nível de combustível (`Vazio`, `1/4`, `1/2`, `3/4`, `Cheio`), odômetro e avarias prévias.
    - Preservada a regra ergonômica de ausência de barra dupla (telas-raiz com `BottomNav` exclusiva; telas filhas com `BottomActionBar`).
    - Catálogo consolidado de mais de 50 seletores `data-testid` fornecido para as suítes de testes de frontend e E2E.
    - Matriz de segurança visual Dono vs Funcionário rigorosamente definida.
  - **Encaminhamento:** Tarefa aprovada. Especificações liberadas como referência oficial para implementação do `backend` (`T-016`), `frontend` (`T-017`) e `testes` (`T-018`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  - Catálogo de `data-testid` e fluxos de navegação conferidos e integrados ao planejamento da suíte E2E da Fase 3.
