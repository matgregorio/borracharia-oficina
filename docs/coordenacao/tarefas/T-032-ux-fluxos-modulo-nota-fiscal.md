# T-032 — Design dos Fluxos UX/UI do Módulo Nota Fiscal (`fiscal`) — Fase 6
- Responsável: ux
- Fase: 6
- Status: concluida
- Depende de: T-030
- Revisão de segurança: não

## Descrição
Mapear e documentar os fluxos visuais mobile-first (`360x800`) e ergonômicos para a **Fase 6 (Módulo Nota Fiscal)** em `docs/design/fluxos/fiscal-nota-fiscal.md`, além de atualizar `docs/design/navegacao.md`, seguindo rigorosamente `DEC-006`, `DEC-011` e a persona do dono da borracharia:

1. **Configurações > Nota Fiscal (`/configuracoes/fiscal`, exclusivo `OWNER`)**:
   - Formulário por unidade (emitente): CNPJ, razão social, inscrições estadual/municipal, regime tributário, série e numeração por tipo (`NFS-e`, `NFC-e`, `NF-e`), upload de certificado A1 (`.pfx`/`.p12`) + senha, credenciais do provedor;
   - Seletor de ambiente iniciando sempre em **Homologação**; mudança para **Produção** exige modal de confirmação explícita do dono com aviso claro de validade fiscal;
   - Indicador visual nítido de `"Pronto para ligar"` vs. `"Faltam dados"` com lista objetiva de pendências.
2. **Configurações > Módulos**:
   - Módulo `fiscal` nasce **desligado** nas duas unidades;
   - Tentativa de ligar com configuração incompleta exibe aviso claro e atalho direto para `/configuracoes/fiscal`.
3. **Emissão Manual na Ordem de Serviço (`WorkOrderDetailPage`)**:
   - Botão manual `"Emitir Nota"` exibido **somente** quando `fiscal` está ligado na unidade;
   - Escolha do tipo (`NFS-e` para serviços, `NFC-e`/`NF-e` para produtos) com separação clara dos itens de serviço e de produto;
   - Proteção visual contra duplo toque e feedback de processamento em segundo plano (sem travar a tela).
4. **Tela Notas Fiscais (`/notas-fiscais`)**:
   - Lista por unidade com badges semafóricos (ícone + texto) para `Processando`, `Autorizada`, `Rejeitada`, `Cancelada`;
   - Detalhe com botões grandes (`>= 48px`) para baixar PDF e XML, reenviar em caso de rejeição/erro, cancelar com motivo obrigatório e consultar histórico de tentativas e erros do provedor.
5. **Campos Fiscais Condicionais em Produtos e Serviços**:
   - `NCM`, `CFOP`, `CEST` (produtos) e código de serviço (serviços na OS) ficam ocultos quando `fiscal` está desligado e aparecem em seção própria apenas quando `fiscal` está ligado.
6. **Catálogo Oficial de Seletores `data-testid`**:
   - Tabela exaustiva e exata de seletores `data-testid` para `@fiscal`, `@frontend` e `@testes`.

## Critérios de aceite
- Especificação publicada em `docs/design/fluxos/fiscal-nota-fiscal.md` e navegação atualizada em `docs/design/navegacao.md`.
- Regra da Barra Única (`DEC-006`) e touch targets (`>= 48px`, `BottomActionBar` `56px` com `gap-3`) estritamente respeitados.
- Visibilidade condicional dos campos fiscais e do botão `"Emitir Nota"` claramente especificada.
- Catálogo completo de seletores `data-testid` documentado.
- Avisos enviados para `@techlead`, `@fiscal`, `@frontend` e `@testes`.

## Notas de entrega
Entregue em 18/11/2026 pelo papel `ux` (#15):
- Publicado `docs/design/fluxos/fiscal-nota-fiscal.md` e atualizado `docs/design/navegacao.md` para a Fase 6:
  - `/configuracoes/fiscal` (exclusiva `OWNER`, acessível com módulo desligado, indicador `"Pronto para ligar"` vs `"Faltam dados"`, upload `.pfx`/`.p12` sem expor segredos, confirmação explícita no modal `fiscal-prod-confirm-modal`);
  - `/configuracoes` (`settings-link-fiscal`) e `/configuracoes/modulos` (atalho `module-fiscal-configure-shortcut` em erro `409 FISCAL_CONFIG_INCOMPLETE`);
  - Campos fiscais condicionais (`product-form-fiscal-section`, `product-detail-fiscal-section`, `work-order-item-service-code-input`) ocultos do DOM quando `fiscal` está desligado;
  - Emissão manual na OS (`work-order-fiscal-section`, `work-order-emit-fiscal-button`, modal `fiscal-emit-modal` com separação `SERVICE`/`PRODUCT`, complemento opcional NF-e, trava de duplo toque e processamento em segundo plano);
  - `/notas-fiscais` (tela-raiz com `BottomNav` única `DEC-006`, badges semafóricos, PDF/XML, atualizar status, reenviar, cancelar com motivo >= 15 chars e histórico de tentativas);
  - Catálogo completo de 161 seletores `data-testid` na Seção 7.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-18):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  - Fluxos mobile-first `360x800`, Regra da Barra Única (`DEC-006`), touch targets >= 48px/56px, contraste sob sol, visibilidade condicional com `fiscal` desligado e catálogo de 161 `data-testid` 100% aderentes a `DEC-011` e `PLANO.md`.
  - Nota de alinhamento: conforme decisão registrada em `DEC-011` e `openapi.yaml` `1.0.0-phase6`, `POST .../fiscal/documents/{id}/cancel` é restrito a `OWNER`, devendo `fiscal-cancel-button` permanecer oculto para `EMPLOYEE` (previsto na linha 509 de `fiscal-nota-fiscal.md`).

## Teste
<!-- Preenchido pelo Gerente de Testes -->
