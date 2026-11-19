# Especificação de UX para o Módulo de Agendamentos e PWA Final — Fase 5

- **De:** ux
- **Para:** frontend
- **Data:** 17/11/2026
- **Status:** informativo / pronto para implementação
- **Referência:** [T-025](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-025-ux-fluxos-agendamento-pwa-e-lembretes.md) e [agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md)

---

Olá time Frontend,

A especificação de fluxos e componentes da **Fase 5** está pronta para orientar a implementação das telas de Agendamento e ajustes do PWA:

### Diretrizes Centrais de Implementação:
1. **Regra de Ouro da Barra Única (DEC-006 / DEC-008)**:
   - A tela-raiz `/agendamentos` deve usar exclusivamente a `BottomNav` (`showBottomNav={true}`). Não utilizar botões de ação fixos flutuando sobre a navegação inferior.
   - As telas de formulário e detalhe (`/agendamentos/novo`, `/agendamentos/:id`) devem ocultar a `BottomNav` (`showBottomNav={false}`) e utilizar a `BottomActionBar` com altura de 56px e `gap-3` (12px) entre botões pareados.
2. **Componentes da Agenda (`/agendamentos`)**:
   - Barra tátil de data: botões `[Ontem]`, `[Hoje]`, `[Amanhã]` e seletor nativo de data.
   - Cards com horários em destaque e status semafóricos coloridos legíveis sob sol forte.
   - Ação direta no card: botão `[⚡ Abrir OS]` (`schedule-convert-os-button`) com modal de confirmação e redirecionamento para `/ordens-servico/:id`.
   - Atalho de WhatsApp no card com link pré-formatado via `wa.me/55...`.
3. **PWA Final e Conectividade Offline**:
   - Banner de instalação standalone no Android (evento `beforeinstallprompt`) e modal instrucional para iOS (Safari).
   - Indicador de conectividade (`OfflineIndicator`): barra âmbar sutil no topo indicando modo offline e toast verde transitório ao reconectar.
   - Cache seguro: chamadas para `/api/*` com política estrita `NetworkOnly`.
4. **Catálogo de Seletores**:
   - Todos os 42 seletores `data-testid` detalhados na Seção 6 do documento.

Consulte a especificação completa em:
[docs/design/fluxos/agendamento-pwa-e-lembretes.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/agendamento-pwa-e-lembretes.md)
