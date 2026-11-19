# Relatório Oficial de Auditoria de UX/UI & Ergonomia Operacional — Fase 6

**Data:** 18 de Novembro de 2026  
**Auditor Responsável:** UX/UI Designer (`ux`)  
**Parecer Crítico:** Auditoria Crítica de Ergonomia, Segurança Visual e Acessibilidade Sob Sol (`design-critic`)  
**Tarefas Relacionadas:** [T-032](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-032-ux-fluxos-modulo-nota-fiscal.md), `T-034`, `T-035`, `T-037`, [T-038](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-038-ux-auditoria-playwright-e-subagente-critico-fase-6.md)  
**Viewport de Referência:** Mobile Android `360x800` (dispositivo de chão de oficina) e iPhone `390x844`  
**Persona:** Dono da Borracharia (baixa familiaridade digital, mãos com graxa, uso sob sol intenso, pressa no balcão/pátio), Dono da Mecânica de Motos e Funcionários.

---

## 1. Resumo Executivo e Escopo Auditado

A presente auditoria avaliou a conformidade visual, ergonômica, funcional e de testabilidade da implementação da **Fase 6 — Módulo de Nota Fiscal (`fiscal`)**, bem como o polimento ergonômico remanescente da **Fase 5 (`scheduling`)**:

1. **Invisibilidade e Desacoplamento com Módulo `fiscal` Desligado (Padrão Inicial)**:
   - O módulo `fiscal` nasce **desligado** nas duas unidades (`borracharia` e `mecanica_motos`);
   - Com `fiscal` desligado, nenhum campo fiscal (`NCM`, `CFOP`, `CEST`, `service_code`), atalho na Home (`home-shortcut-fiscal`) ou seção/botão `"Emitir Nota"` na OS (`work-order-fiscal-section`, `work-order-emit-fiscal-button`) é renderizado no DOM;
   - Acesso direto a `/notas-fiscais` com o módulo desligado exibe `ForbiddenScreen` (`reason="module_disabled"`).
2. **Configuração Fiscal por Unidade (`/configuracoes/fiscal` — Exclusiva `OWNER`)**:
   - Acessível ao Dono mesmo com o módulo desligado (permitindo configurar antes de ligar) e bloqueada com `ForbiddenScreen` (`reason="owner_only"`) para `EMPLOYEE`;
   - Indicador semafórico de prontidão (`✓ Pronto para ligar` vs `⚠️ Faltam dados`) com checklist objetiva (`fiscal-config-missing-list`) e atalho para ativar em Módulos (`fiscal-config-go-modules-button`);
   - Upload de certificado digital A1 (`.pfx`/`.p12` até 5 MB) + senha e credenciais do provedor com selos de segurança (`🔒 Salvo com segurança`) e **zero exposição de segredos**;
   - Ambiente iniciando obrigatoriamente em **Homologação (Testes)** e mudança para **Produção (Valendo)** protegida pelo modal de confirmação explícita (`FiscalProductionConfirmModal.tsx`) com checkbox obrigatório de ciência (`min-h-[48px]`).
3. **Comportamento em `Configurações > Módulos` (`/configuracoes/modulos`)**:
   - Tentativa de ligar `fiscal` com configuração incompleta (`409 FISCAL_CONFIG_INCOMPLETE`) exibe alerta claro em `module-conflict-banner` e botão de atalho imediato `⚙️ Configurar Nota Fiscal agora` (`module-fiscal-configure-shortcut`).
4. **Emissão Manual na Ordem de Serviço (`WorkOrderDetailPage.tsx` + `WorkOrderFiscalSection.tsx` + `FiscalEmitModal.tsx`)**:
   - Emissão 100% manual pelo botão `🏛️ Emitir Nota` (`work-order-emit-fiscal-button`), bloqueada para OS em `DRAFT`, `CANCELED` ou sem itens;
   - Separação automática e visual entre itens de **Serviço (`NFS-e`)** e itens de **Produto (`NFC-e` / `NF-e`)**, com alerta didático quando a OS possui ambos (`fiscal-emit-mixed-alert`);
   - Complemento inline de dados do destinatário (`CPF/CNPJ`, `indIEDest`, endereço completo com `CEP` e `Código IBGE`) para `NF-e`;
   - Proteção visual contra duplo toque (`isLoading` + `disabled` no primeiro toque + `X-Idempotency-Key`) e feedback não-bloqueante de processamento em segundo plano (`fiscal-emit-processing-banner` com polling automático a cada 2s).
5. **Gestão de Notas Fiscais (`/notas-fiscais` — `FiscalDocumentsPage.tsx`)**:
   - Lista isolada por unidade com faixa de ambiente (`fiscal-env-banner`), busca rápida, filtros por status e por tipo;
   - Badges semafóricos de alto contraste (`FiscalStatusBadge.tsx`: Cor + Ícone + Texto para `⏳ Processando`, `✅ Autorizada`, `❌ Rejeitada`, `🚫 Cancelada`);
   - Botões largos (`>= 48px`, `gap-3`) para `📄 Baixar PDF`, `📋 Baixar XML`, `🔄 Atualizar Status`, `🔄 Reenviar Nota`, `🚫 Cancelar Nota` (restrito a `OWNER` conforme `DEC-011`, com chips rápidos e motivo obrigatório `>= 15` caracteres) e `📜 Histórico` (`FiscalHistoryModal.tsx`).
6. **Fechamento do Polimento da Fase 5 (`SchedulesPage.tsx` e `NewSchedulePage.tsx`)**:
   - Chips de horário (`schedule-time-chip-*`) e botões de navegação de data (`schedule-date-prev/today/next`) elevados de `min-h-[44px]` para `min-h-[48px]`.

---

## 2. Inspeção Detalhada por Tela e Componente

### 2.1 Ajustes, Módulos e Configuração Fiscal (`SettingsHomePage.tsx`, `ModulesSettingsPage.tsx`, `FiscalConfigPage.tsx`)
- Em [SettingsHomePage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/core/settings/SettingsHomePage.tsx#L69-L91), o cartão `settings-link-fiscal` (`min-h-[76px]`) mantém a mesma hierarquia tátil dos demais cartões administrativos e permite ao Dono configurar a unidade antes de ativar o módulo.
- Em [ModulesSettingsPage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/core/settings/ModulesSettingsPage.tsx#L69-L80) e `#L146-L170`, o erro `409 FISCAL_CONFIG_INCOMPLETE` renderiza o banner `module-conflict-banner` acompanhado do botão `module-fiscal-configure-shortcut` (`56px`/`48px`), cumprindo o fluxo de configuração em até 3 passos.
- Em [FiscalConfigPage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/fiscal/pages/FiscalConfigPage.tsx), a tela oculta a `BottomNav` (`showBottomNav={false}`) e posiciona o botão único `Salvar Configuração Fiscal` (`fiscal-config-submit-button`) na `BottomActionBar` de `56px`.
- O modal [FiscalProductionConfirmModal.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/fiscal/components/FiscalProductionConfirmModal.tsx) impede qualquer ativação acidental do modo `PRODUCTION`: o botão `fiscal-prod-confirm-button` permanece `disabled` até que o Dono marque o checkbox `fiscal-prod-confirm-checkbox` (`min-h-[48px]`).

### 2.2 Campos Fiscais Condicionais em Produtos e Serviços (`ProductFormPage.tsx`, `ProductDetailPage.tsx`, `WorkOrderDetailPage.tsx`)
- Em [ProductFormPage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/inventory/pages/ProductFormPage.tsx#L556-L636), a seção `product-form-fiscal-section` (`NCM`, `CFOP` com chips rápidos `5102` e `5405` de `min-h-[48px]` e `gap-3`, e `CEST`) é estritamente condicionada a `isFiscalEnabled`.
- Em [ProductDetailPage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/inventory/pages/ProductDetailPage.tsx#L307-L354), o bloco `product-detail-fiscal-section` exibe `NCM`, `CFOP` e `CEST` apenas quando `fiscal` está ativo na unidade, mantendo o painel de custos/margem (`product-detail-financial-block`) exclusivo para `OWNER`.
- Em [WorkOrderDetailPage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/work_orders/pages/WorkOrderDetailPage.tsx#L583-L586) e `#L685-L698`, a seção `WorkOrderFiscalSection` (injetada via registro em `core/registry/index.ts`, sem import direto entre módulos) e o input `work-order-item-service-code-input` só existem quando `isFiscalEnabled` é verdadeiro.

### 2.3 Emissão Manual na OS e Lista de Notas Fiscais (`WorkOrderFiscalSection.tsx`, `FiscalEmitModal.tsx`, `FiscalDocumentsPage.tsx`)
- Em [WorkOrderFiscalSection.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/fiscal/components/WorkOrderFiscalSection.tsx), o card fiscal posiciona-se no corpo da OS sem competir com a `BottomActionBar` da OS (`WhatsApp` / `Concluir OS`).
- Em [FiscalEmitModal.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/fiscal/components/FiscalEmitModal.tsx), os 3 cartões de escolha de tipo (`fiscal-emit-type-NFSE`, `fiscal-emit-type-NFCE`, `fiscal-emit-type-NFE`) possuem `min-h-[64px]`, indicam claramente quando um tipo já foi emitido ou não possui itens elegíveis (`fiscal-emit-type-status-*`) e tratam o retorno `PROCESSING` com polling em segundo plano sem travar a interface.
- Em [FiscalDocumentsPage.tsx](file:///C:/Users/Mateus/Desktop/Borracharia/frontend/src/modules/fiscal/pages/FiscalDocumentsPage.tsx), a tela-raiz `/notas-fiscais` usa exclusivamente `BottomNav` (`showBottomNav={true}`), todos os chips de filtro têm `min-h-[48px]` com `gap-3`, os cartões exibem badges semafóricos (`FiscalStatusBadge.tsx`) em `text-xs-safe` (`16px`) e valores em `text-xl font-black` (`22px`), e o botão `fiscal-cancel-button` fica estritamente restrito ao perfil `OWNER`.

---

## 3. Matriz de Conformidade com as Regras de Ouro

| Diretriz / Regra | Referência | Status | Evidência Verificada |
| :--- | :--- | :---: | :--- |
| **Regra da Barra Única (`DEC-006` / `DEC-008`)** | `/notas-fiscais` usa somente `BottomNav`; `/configuracoes/fiscal` usa somente `BottomActionBar` (`56px`) | **100% Conforme** | `FiscalDocumentsPage` (`showBottomNav={true}`, sem `bottomAction`); `FiscalConfigPage` (`showBottomNav={false}`, `bottomAction` `56px`). |
| **Touch Targets (`>= 48px` / `56px`)** | Botões, chips, switches e inputs dimensionados para mãos com graxa em `360x800` | **100% Conforme** | Botões primários e inputs `min-h-[56px]`; filtros, chips CFOP, motivos rápidos e ações de card `min-h-[48px]`; cartões de ambiente/tipo `min-h-[64px]`. Polimento da Fase 5 (`SchedulesPage` / `NewSchedulePage`) confirmado em `min-h-[48px]`. |
| **Espaçamento de Segurança (`gap-3` / `12px`)** | Prevenção de toques acidentais em ações pareadas | **100% Conforme** | `gap-3` aplicado nos seletores de unidade, chips de regime, chips de CFOP, filtros de notas, botões de ação nos cards e modais. |
| **Tipografia e Alto Contraste Sob Sol** | Texto base `>= 18px` (`text-base`), mínimo absoluto `16px` (`text-xs-safe`), cor + ícone + texto | **100% Conforme** | Zero uso de `text-xs` ou `text-sm` nos componentes do módulo `fiscal`; `FiscalStatusBadge` e `fiscal-config-readiness-banner` combinam fundo contrastante, borda `2px`, ícone e texto em `pt-BR`. |
| **Visibilidade Condicional e Segurança Visual** | Módulo desligado oculta elementos fiscais; segredos nunca retornam em claro; Produção exige confirmação | **100% Conforme** | Validado por inspeção de código e pelas suítes automatizadas `fiscal.test.tsx` e `t035-fiscal-integration.test.tsx`. |
| **Catálogo Canônico `data-testid` (161 seletores)** | Sincronização 100% entre `ux`, `fiscal`, `frontend` e `testes` | **100% Conforme (161/161)** | Script de verificação cruzada confirmou `Checked 161 selectors. Missing: 0` em `frontend/src/`. |

---

## 4. Parecer Crítico de Ergonomia e Acessibilidade Operacional (`design-critic`)

> *"A implementação da Fase 6 (Módulo Nota Fiscal) traduz um domínio fiscal complexo (NFS-e, NFC-e, NF-e, Certificado A1, NCM/CFOP/CEST, Homologação vs. Produção) para a linguagem prática do dono da borracharia sem sacrificar rigor técnico ou segurança:*
> 1. *Quando desligado por padrão, o módulo tem impacto visual zero na rotina de pátio e balcão;*
> 2. *O indicador 'Pronto para ligar' vs. 'Faltam dados' e o atalho direto em 'Configurações > Módulos' eliminam frustração ao configurar a unidade;*
> 3. *A barreira de dupla confirmação com checkbox de 48px para o ambiente de Produção protege o dono contra emissão acidental de notas com validade tributária;*
> 4. *A separação automática de serviços e peças no modal da OS e o tratamento assíncrono em segundo plano respeitam a pressa do atendimento em tela 360x800;*
> 5. *O refinamento pendente da Fase 5 (chips de data e horário em `min-h-[48px]`) foi integralmente aplicado."*

- **Correções bloqueantes no Frontend / Fiscal:** **Nenhuma (0).**

---

## 5. Veredito Final da Auditoria

### ⚖️ Veredito: **APROVADO PARA PRODUÇÃO (COM LOUVOR)**

Todos os fluxos, telas, componentes, travas de segurança visual e seletores `data-testid` da **Fase 6** atendem integralmente às especificações de `docs/design/design-system.md`, `docs/design/navegacao.md` e `docs/design/fluxos/fiscal-nota-fiscal.md`.

A tarefa [T-038](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-038-ux-auditoria-playwright-e-subagente-critico-fase-6.md) está concluída do ponto de vista de UX/UI e homologada para o Tech Lead.
