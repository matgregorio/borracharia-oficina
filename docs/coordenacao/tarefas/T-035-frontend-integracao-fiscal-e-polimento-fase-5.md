# T-035 — Integração Frontend da Fase 6, Campos Fiscais Condicionais e Polimento Fase 5 — Fase 6
- Responsável: frontend
- Fase: 6
- Status: concluida
- Depende de: T-032, T-034 (para Onda 2; Onda 1 pode iniciar imediatamente)
- Revisão de segurança: sim

## Descrição
Executar o polimento pendente da Fase 5 e preparar/integrar o módulo `fiscal` no frontend PWA (sem editar `frontend/src/modules/fiscal/`):

1. **Onda 1 — Polimento Fase 5, Registro e Campos Condicionais em Estoque**:
   - Aplicar a melhoria contínua registrada em `docs/design/auditoria-ux-fase-5.md`: elevar `schedule-time-chip-*` e botões `schedule-date-prev/today/next` de `min-h-[44px]` para `min-h-[48px]`;
   - Alinhar `frontend/src/core/registry/index.ts`: corrigir `scheduling.dependsOn` para `[]` (em conformidade com `DEC-002` e `backend/app/core/modules/catalog.py`) e validar metadados do módulo `fiscal` (`dependsOn: ['inventory', 'work_orders']`, `route: '/notas-fiscais'`);
   - Preparar em `ProductFormPage.tsx` e `ProductDetailPage.tsx` a seção de campos fiscais (`ncm`, `cfop`, `cest`) exibida **somente quando `enabledModuleCodes.has('fiscal')` for verdadeiro** (oculta quando desligado).
2. **Onda 2 — Contrato OpenAPI, Botão na OS e Rotas Fiscais**:
   - Atualizar `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts` conforme `docs/api/openapi.yaml` `1.0.0-phase6`;
   - Em `WorkOrderDetailPage.tsx` (e modal de item de serviço para `service_code`), exibir o botão manual `"Emitir Nota"` e campos fiscais **somente quando `enabledModuleCodes.has('fiscal')`**, integrando ao fluxo exportado por `frontend/src/modules/fiscal/`;
   - Conectar em `App.tsx`, `SettingsHomePage.tsx` e `ModulesSettingsPage.tsx`:
     - Rota `/notas-fiscais` (e sub-rotas) protegida por `ModuleRouteGuard moduleCode="fiscal"`;
     - Rota `/configuracoes/fiscal` protegida estritamente por perfil `OWNER` (`ForbiddenScreen` para `EMPLOYEE`), acessível mesmo com módulo `fiscal` desligado para permitir configurar antes de ligar;
     - Mensagem clara e atalho (`module-fiscal-configure-shortcut`) para `/configuracoes/fiscal` quando `PATCH .../modules/fiscal` retornar `409 FISCAL_CONFIG_INCOMPLETE`;
   - Adicionar testes Vitest cobrindo visibilidade condicional (módulo ligado vs desligado), restrição `OWNER` em `/configuracoes/fiscal` e polimento de agendamento; validar `tsc --noEmit`, `vitest run` e `vite build`.

## Critérios de aceite
- Módulo `fiscal` desligado oculta 100% dos campos fiscais, botão `"Emitir Nota"` e atalho/menu de Notas Fiscais.
- Rota `/configuracoes/fiscal` bloqueada para `EMPLOYEE` e acessível para `OWNER` mesmo com `fiscal` desligado.
- Regra da Barra Única (`DEC-006`) respeitada em todas as novas integrações e rotas.
- `tsc --noEmit` (0 erros), `vitest run` (100% verde) e `vite build` passando.
- Revisão técnica e de segurança aprovadas.

## Notas de entrega
- **Onda 1 — Polimento Fase 5, Catálogo de Módulos e Campos Fiscais Condicionais em Estoque**:
  - `frontend/src/modules/scheduling/pages/NewSchedulePage.tsx` e `frontend/src/modules/scheduling/pages/SchedulesPage.tsx`: altura mínima de `schedule-time-chip-*` (`0800`, `0900`, `1000`, `1400`) e botões `schedule-date-prev`, `schedule-date-today`, `schedule-date-next` elevada de `min-h-[44px]` para `min-h-[48px]` conforme auditoria UX da Fase 5 (`docs/design/auditoria-ux-fase-5.md`).
  - `frontend/src/core/registry/index.ts`: corrigido `MODULE_CATALOG.scheduling.dependsOn` de `['work_orders']` para `[]` (alinhado 100% com `DEC-002` e `backend/app/core/modules/catalog.py`) e adicionado contrato de slot `registerWorkOrderFiscalSection` / `getWorkOrderFiscalSection` para integrar a seção fiscal na OS sem import direto entre `src/modules/work_orders` e `src/modules/fiscal`.
  - `frontend/src/modules/inventory/pages/ProductFormPage.tsx` e `frontend/src/modules/inventory/pages/ProductDetailPage.tsx`: adicionada seção de campos fiscais (`NCM`, `CFOP` com chips rápidos `5102` e `5405`, `CEST`) renderizada e enviada **somente quando `enabledModuleCodes.has('fiscal')` for verdadeiro** (ausente do DOM e preservando dados existentes no banco quando o módulo `fiscal` está desligado).
- **Onda 2 — Contrato OpenAPI `1.0.0-phase6`, Emissão Manual na OS e Rotas Fiscais**:
  - `frontend/src/api/schema.d.ts` e `frontend/src/api/client.ts`: atualizados com `WorkOrderItemEmployeeResponse.service_code` / `WorkOrderItemCreateRequest.service_code`, todos os paths/schemas/operações fiscais de `docs/api/openapi.yaml` (`1.0.0-phase6`), suporte a `FormData` (`multipart/form-data`) em `performAuthorizedFetch`, `apiRequestBlob` para downloads de XML/PDF e métodos `apiClient.*Fiscal*`.
  - `frontend/src/modules/work_orders/pages/WorkOrderDetailPage.tsx`: integrado o campo condicional `service_code` (`work-order-item-service-code-input`) no modal de item de serviço e a seção de emissão manual de nota fiscal (`WorkOrderFiscalSection` via slot do `core/registry`, exibindo `work-order-fiscal-section` e `work-order-emit-fiscal-button`), ambos renderizados **somente quando `enabledModuleCodes.has('fiscal')`**.
  - `frontend/src/App.tsx`, `frontend/src/core/settings/SettingsHomePage.tsx` e `frontend/src/core/settings/ModulesSettingsPage.tsx`:
    - Rota `/configuracoes/fiscal` (`FiscalConfigPage`) conectada sob `ProtectedRoute` com restrição estrita a `OWNER` (`ForbiddenScreen` para `EMPLOYEE`) e acessível mesmo com o módulo `fiscal` desligado;
    - Rotas `/notas-fiscais` e `/notas-fiscais/:id` (`FiscalDocumentsPage`) conectadas sob `ModuleRouteGuard moduleCode="fiscal"` (`ForbiddenScreen` `module_disabled` quando desligado);
    - Cartão `settings-link-fiscal` adicionado em `/configuracoes` (`SettingsHomePage`);
    - Atalho `module-fiscal-configure-shortcut` (`"⚙️ Configurar Nota Fiscal agora"`) exibido em `/configuracoes/modulos` (`ModulesSettingsPage`) ao receber `409 FISCAL_CONFIG_INCOMPLETE`.
- **Novos `data-testid` adicionados/integrados**:
  - Estoque: `product-form-fiscal-section`, `product-form-ncm-input`, `product-form-cfop-input`, `product-form-cfop-chip-5102`, `product-form-cfop-chip-5405`, `product-form-cest-input`, `product-detail-fiscal-section`, `product-detail-ncm`, `product-detail-cfop`, `product-detail-cest`.
  - OS: `work-order-item-service-code-input`, `work-order-fiscal-section`, `work-order-emit-fiscal-button`.
  - Ajustes e Módulos: `settings-link-fiscal`, `module-fiscal-configure-shortcut`.
- **Testes e Validação**:
  - Novos testes Vitest adicionados em `frontend/src/test/t005-core.test.tsx`, `frontend/src/test/t012-inventory.test.tsx`, `frontend/src/test/t027-scheduling.test.tsx` e na nova suíte dedicada `frontend/src/test/t035-fiscal-integration.test.tsx`.
  - `node ./node_modules/typescript/bin/tsc --noEmit`: **0 erros**.
  - `node ./node_modules/vitest/vitest.mjs run`: **8 suítes / 48 testes passando (100% verde)**.
  - `node ./node_modules/vite/bin/vite.js build`: **build de produção + PWA service worker concluído com sucesso (0 erros)**.

## Revisão
- **Revisão de Segurança (Segurança — 2026-11-18):** **APROVADA ([REV-018-T-035.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-018-T-035.md)).**
  - Desacoplamento modular estrito verificado via slot `registerWorkOrderFiscalSection` em `core/registry/index.ts`, sem imports diretos entre `work_orders` e `fiscal`.
  - Campos fiscais condicionais em `ProductFormPage`, `ProductDetailPage` e `WorkOrderDetailPage` 100% ausentes do DOM quando `fiscal` está desabilitado na unidade.
  - Guarda de rota `/notas-fiscais` sob `ModuleRouteGuard moduleCode="fiscal"` e proteção de `/configuracoes/fiscal` exclusiva para `OWNER` com `ForbiddenScreen`.
  - Zero XSS e tipagem consistente sem segredos em claro.

- **Revisão Técnica (Tech Lead — 2026-11-18):** **APROVADA.**
  - Tipos e cliente HTTP integrados à OpenAPI `1.0.0-phase6` com suporte a `multipart/form-data` e downloads seguros de blob.
  - Compilação `tsc --noEmit` executada com 0 erros.
  - Build de produção e geração do service worker PWA concluídos com sucesso (0 erros).

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-18):** **APROVADA (0 bugs abertos).**
  - 8 suítes / 48 testes Vitest 100% aprovados, incluindo a suíte dedicada `t035-fiscal-integration.test.tsx`.
  - Polimento da Fase 5 validado com controles de agendamento em `min-h-[48px]`.
  - 0 bugs abertos em `docs/coordenacao/bugs/`.
