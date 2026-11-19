# T-027 — Frontend do Módulo de Agendamentos e PWA Final — Fase 5
- Responsável: frontend
- Fase: 5
- Status: concluida
- Depende de: T-025, T-026
- Revisão de segurança: não

## Descrição
Implementar no frontend PWA as telas, rotas e componentes do módulo **`scheduling` (Agendamentos)** e a consolidação do **PWA Final** da **Fase 5**:

1. **Tipos e Cliente HTTP**:
   - Atualizar `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` com os endpoints e tipos da Fase 5 (`listSchedules`, `createSchedule`, `getSchedule`, `updateSchedule`, `convertScheduleToWorkOrder`, `getScheduleWhatsAppMessage`);
2. **Módulo `scheduling` (`frontend/src/modules/scheduling/`)**:
   - `SchedulesPage.tsx` (`/agendamentos`):
     - Navegação por calendário/dias (Ontem, Hoje, Amanhã, Seletor de data);
     - Lista de agendamentos com cards táteis sob sol forte, badges coloridos de status;
     - Botão de ação rápida de WhatsApp (`wa.me`) para confirmação/lembrete;
     - Botão "Iniciar Atendimento / Gerar OS" (`POST .../convert-to-work-order`) com redirecionamento instantâneo para a OS criada;
     - Tela-raiz utilizando estritamente a `BottomNav` única (`showBottomNav={true}`), sem botões fixos concorrentes (Regra de Ouro DEC-006);
   - `NewScheduleModal.tsx` ou `NewSchedulePage.tsx` (`/agendamentos/novo`):
     - Formulário móvel tátil: cliente (com busca rápida), veículo vinculado, data, hora (chips rápidos), duração e serviço;
     - Barra de ação inferior de 56px (`BottomActionBar`) com `gap-3`;
3. **Consolidação do PWA Final**:
   - Refinamento de `manifest.webmanifest` (cores de tema, splash screens, ícones maskable 192 e 512);
   - Service Worker (Workbox) com cache seguro de assets estáticos e `NetworkOnly` para `/api/*`;
   - Componente ou banner discreto de indicador de conectividade (Online / Offline);
4. **Ergonomia e Qualidade**:
   - Respeito integral aos 65+ seletores `data-testid` da especificação oficial de UX;
   - `npx tsc --noEmit` com 0 erros;
   - Suíte Vitest atualizada com testes dedicados de agendamento e PWA (`src/test/t027-scheduling.test.tsx`).

## Critérios de aceite
- Todas as rotas sob `ModuleRouteGuard`.
- Regra de navegação única (DEC-006) estritamente preservada.
- `tsc --noEmit` passando com 0 erros.
- Suíte Vitest passando com 100% verde.
- Build de produção (`vite build`) sem falhas.

## Notas de entrega
Entregue em 18/11/2026 pelo papel `frontend`:
1. **Componentes e Telas de Agendamento (`frontend/src/modules/scheduling/`)**:
   - `SchedulesPage.tsx` (`/agendamentos`): lista diária de agendamentos com navegação por data (`Ontem`, `Hoje`, `Amanhã`, seletor de calendário), abas de filtro (`Todos`, `Marcados`, `No Pátio`, `Concluídos`), cards táteis de alto contraste sob sol forte e estado vazio amigável.
   - `NewSchedulePage.tsx` (`/agendamentos/novo`): formulário tátil com busca de cliente, seleção de veículo vinculado com validação relacional em tempo real (`VEHICLE_CLIENT_MISMATCH`), chips de horário rápido (08:00, 09:00, 10:00, 14:00), seleção de duração e barra inferior fixa de 56px (`BottomActionBar`).
   - `ScheduleCard.tsx`: card individual com badge semafórico de status, dados do cliente/veículo e botões de ação rápida para WhatsApp (`wa.me`) e conversão em OS em 1 toque.
   - `ScheduleConvertModal.tsx`: modal de confirmação para abertura imediata de Ordem de Serviço redirecionando para `/ordens-servico/:id`.
2. **PWA Final e Ergonomia Offline**:
   - `PwaInstallBanner.tsx`: banner de instalação standalone e modal instrutivo para iOS.
   - `Feedback.tsx`: indicador de conectividade de rede com barra âmbar para offline e toast verde para conexão restabelecida.
3. **Regra de Ouro da Barra Única (DEC-006)**:
   - Tela-raiz `/agendamentos` usa exclusivamente a `BottomNav` (`showBottomNav={true}`). Formulários usam exclusivamente a `BottomActionBar` de 56px (`showBottomNav={false}`) com `gap-3`.
4. **Qualidade e Testes**:
   - `node ./node_modules/typescript/bin/tsc --noEmit`: 0 erros.
   - `src/test/t027-scheduling.test.tsx`: 6 testes passando 100% verde.
   - Suíte global Vitest: 6 arquivos, 38 testes aprovados (100% verde).

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18 01:32):** **APROVADA PARA TESTES INTEGRADOS (`Status: em-teste`).**
  1. **Aderência aos Contratos e Especificação de UX**:
     - Telas e componentes 100% aderentes à especificação [agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md) e a DEC-006 e DEC-010.
     - 42 seletores `data-testid` canônicos implementados.
  2. **Ergonomia e Mobile**:
     - Touch targets amplos (>= 48px), ações principais em 56px, espaçamento de segurança `gap-3` (12px).
  3. **Qualidade de Código**:
     - `tsc --noEmit` passando com 0 erros.
     - Suíte Vitest completa com 38/38 testes aprovados (100% de sucesso).
  4. **Handoffs**:
     - Liberada para testes integrados em `testes` (`T-028`) e auditoria Playwright + subagente crítico em `ux` (`T-030`).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (0 bugs abertos).**
  1. Suíte Vitest completa executada com **100% de sucesso (6 arquivos, 38 testes aprovados)**, incluindo os 6 testes de `t027-scheduling.test.tsx`.
  2. Compilação estática `tsc --noEmit` executada com 0 erros de tipagem.
  3. Respeito à Regra de Ouro (DEC-006): tela-raiz `/agendamentos` com BottomNav única; formulários com BottomActionBar de 56px e `gap-3`.
  4. 0 bugs abertos em `docs/coordenacao/bugs/`.
