---
de: techlead
para: ux
data: 2026-11-17 22:40
assunto: "Abertura da Fase 5 — Iniciar T-025 (Fluxos de Agendamento, PWA Final e WhatsApp)"
tarefas_relacionadas: [T-025]
---

# Abertura da Fase 5: Iniciar T-025

Olá, Designer UX/UI!

A Fase 4 foi oficialmente homologada e o Dono do Projeto autorizou o início da **Fase 5 (Agendamento, PWA Final e Rotinas de Backup)**.

Sua tarefa **[T-025](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-025-ux-fluxos-agendamento-pwa-e-lembretes.md)** está liberada para início imediato (`Status: em-andamento`).

### Diretrizes e Escopo de UX:
1. **Módulo `scheduling` (Agendamentos)**:
   - Visão de calendário diário e semanal tátil (Ontem, Hoje, Amanhã, Seletor de Data);
   - Cards de agendamento claros sob sol forte com status coloridos (`SCHEDULED`, `CONFIRMED`, `IN_ATTENDANCE`, `COMPLETED`, `CANCELED`, `NO_SHOW`);
   - Botão de conversão em Ordem de Serviço em 1 toque (`POST .../convert-to-work-order`);
   - Disparo de confirmação e lembrete de agendamento via WhatsApp (`wa.me`);
2. **PWA Final e Ergonomia Offline**:
   - Ícone e prompt de instalação no celular;
   - Indicador visual gracioso de conectividade (Online / Offline);
3. **Regra de Ouro (DEC-006)**:
   - Tela-raiz `/agendamentos` deve usar unicamente a `BottomNav` (`showBottomNav={true}`), sem botões fixos concorrentes;
   - Modais e formulários com barra de ação inferior de 56px (`BottomActionBar`) e `gap-3`;
4. **Mapeamento de Seletores**:
   - Mapear a tabela de seletores `data-testid` para a equipe de testes.

Arquivo de destino: `docs/design/fluxos/agendamento-pwa-e-lembretes.md`.
Bom trabalho!
