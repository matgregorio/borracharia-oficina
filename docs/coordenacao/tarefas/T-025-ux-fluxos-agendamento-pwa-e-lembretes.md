# T-025 — Design dos Fluxos de Agendamento, PWA Final e Lembretes WhatsApp — Fase 5
- Responsável: ux
- Fase: 5
- Status: concluida
- Depende de: T-020, T-024
- Revisão de segurança: não

## Descrição
Mapear e documentar os fluxos visuais móveis (`360x800`) e ergonômicos de oficina para o módulo **`scheduling` (Agendamentos)**, o **PWA Final** e os **Lembretes via WhatsApp** da **Fase 5**:

1. **Módulo `scheduling` (Agendamentos)**:
   - **Visão Calendário Diário / Semanal Tátil**:
     - Visualização por dia com seleção rápida de data (ontem, hoje, amanhã e seletor de data);
     - Grade ou lista de horários com cards de agendamento claros sob luz solar forte;
     - Badges de status: `SCHEDULED` (Azul), `CONFIRMED` (Verde suave), `IN_ATTENDANCE` (Amarelo/Âmbar), `COMPLETED` (Verde esmeralda), `CANCELED` (Cinza), `NO_SHOW` (Vermelho);
   - **Novo Agendamento**:
     - Busca rápida de cliente existente ou cadastro simplificado;
     - Seleção do veículo do cliente (com validação relacional `VEHICLE_CLIENT_MISMATCH`);
     - Seleção de data, horário (chips rápidos: 08:00, 09:00, 10:00, etc.) e duração estimada;
     - Descrição do serviço solicitado e observações;
   - **Ações Rápidas no Card de Agendamento**:
     - Conversão em Ordem de Serviço em 1 toque (`POST .../convert-to-work-order`);
     - Disparo de confirmação e lembrete de agendamento via WhatsApp (`wa.me`);
     - Alteração de status com toques amplos (>= 48px);
2. **PWA Final e Ergonomia Offline**:
   - Ícone de instalação e banner / prompt de instalação standalone no Android e iOS;
   - Indicador visual não intrusivo de status de rede (Online / Offline);
   - Respeito à **Regra de Ouro da Barra Única (DEC-006)**: `/agendamentos` como tela-raiz utilizando unicamente a `BottomNav`, sem botões flutuantes concorrentes; formulários e modais com `BottomActionBar` de 56px e `gap-3`;
3. **Catálogo Oficial de Seletores `data-testid`**:
   - Tabela detalhada de seletores para automação Playwright E2E (`09-scheduling-pwa.spec.ts`) e testes Vitest.

## Critérios de aceite
- Especificação publicada em `docs/design/fluxos/agendamento-pwa-e-lembretes.md`.
- Regra de ouro da barra única (DEC-006) estritamente respeitada.
- Touch targets mínimos de 48px (56px para ações principais).
- Tabela oficial de seletores `data-testid` documentada.
- Notificações enviadas ao `techlead`, `backend`, `frontend` e `testes`.
- `## Notas de entrega` preenchida e status alterado para `em-revisao`.

## Notas de entrega
Entregue em 17/11/2026 pelo papel `ux`:
1. **Especificação Oficial Publicada**:
   - Documento completo em [docs/design/fluxos/agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md).
2. **Módulo `scheduling` (Agendamentos)**:
   - Agenda tátil diária (`Ontem`, `Hoje`, `Amanhã` e seletor nativo de data) com cards de horários de alto contraste sob sol forte.
   - Status semafóricos detalhados (`SCHEDULED`, `CONFIRMED`, `IN_ATTENDANCE`, `COMPLETED`, `CANCELED`, `NO_SHOW`).
   - Fluxo de conversão em Ordem de Serviço em 1 toque (`POST .../convert-to-work-order`) com modal de confirmação e redirecionamento instantâneo.
   - Validação relacional estrita de veículo pertencente ao cliente (`VEHICLE_CLIENT_MISMATCH`).
3. **PWA Final e Ergonomia Offline**:
   - Banner de instalação standalone para Android e modal explicativo ilustrado para iOS (Safari).
   - Indicador visual gracioso de rede offline (barra âmbar no topo) e retorno online com toast verde.
   - Política de cache seguro: assets estáticos em cache local; chamadas de API (`/api/*`) em `NetworkOnly` (DEC-010).
4. **Regra da Barra Única (DEC-006 / DEC-008)**:
   - Tela-raiz `/agendamentos` utiliza exclusivamente a `BottomNav` (`showBottomNav={true}`).
   - Telas de formulário e detalhe (`/agendamentos/novo`, `/agendamentos/:id`) utilizam exclusivamente a `BottomActionBar` (56px) com `showBottomNav={false}` e `gap-3` (12px).
5. **Catálogo Oficial de Seletores `data-testid`**:
   - 42 seletores mapeados e disponibilizados para as suítes de teste Vitest e Playwright E2E (`09-scheduling-pwa.spec.ts`).
6. **Atualizações de Suporte**:
   - [docs/design/navegacao.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/navegacao.md) atualizado com a rota `/agendamentos`.
   - [docs/design/textos-whatsapp.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/textos-whatsapp.md) atualizado com Modelos 5 (Confirmação) e 6 (Lembrete).
7. **Notificações**:
   - Mensagens de coordenação enviadas para `techlead`, `backend`, `frontend` e `testes`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-17 22:42):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  1. **Aderência aos Contratos e Decisões de Arquitetura**:
     - Especificação oficial [docs/design/fluxos/agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md) 100% aderente a DEC-006, DEC-010 e OpenAPI `1.0.0-phase5`.
     - Fluxo de agendamentos com visão diária/semanal em cartões táteis de alto contraste, status semafóricos, e conversão em OS em 1 toque (`POST .../convert-to-work-order`).
     - Lembretes via WhatsApp com modelos pré-formatados sem dependência de gateway pago.
     - PWA com prompt nativo para Android/iOS e detecção visual clara de conectividade online/offline.
  2. **Regra de Ouro da Barra Única (DEC-006)**:
     - Tela `/agendamentos` preserva unicamente a `BottomNav` (`showBottomNav={true}`). Formulários utilizam estritamente `BottomActionBar` de 56px com espaçamento de segurança `gap-3`.
  3. **Catálogo Canônico de Seletores**:
     - 42 seletores `data-testid` catalogados para as suítes de testes Vitest e Playwright E2E (`09-scheduling-pwa.spec.ts`).
  4. **Handoffs**:
     - Desbloqueada e liberada a tarefa **T-026** para o `backend`.
     - Notificados `frontend` e `testes` para preparação de `T-027` e `T-028`.

## Teste
<!-- Preenchido pelo Gerente de Testes -->
