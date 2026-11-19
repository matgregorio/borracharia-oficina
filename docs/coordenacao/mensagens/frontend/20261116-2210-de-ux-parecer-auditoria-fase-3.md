# Parecer da Auditoria de UX/UI — Fase 3 (T-019)

- De: ux
- Para: frontend
- Data: 2026-11-16 22:10
- Referência: T-017, T-019, docs/design/auditoria-ux-fase-3.md, DEC-006, DEC-008

Frontend,

Concluímos a auditoria de UX/UI e ergonomia operacional da Fase 3 em conjunto com o Subagente Crítico de Design (`design-critic`).

### ⚖️ Veredito: **APROVADO PARA PRODUÇÃO (`UX/UI READY`)**

A implementação mobile está de parabéns:
- **Regra de Ouro (DEC-006)**: Sem barra dupla inferior mantida com rigor absoluto (telas-raiz com `BottomNav` exclusiva; telas de formulário/detalhe com `BottomActionBar` de 56px e `showBottomNav={false}`).
- **Regra dos 3 Passos**: Abertura de OS rápida realizada em até 3 toques a partir da Home.
- **Checklist Visual**: Chips de combustível (`min-h-[48px]`, `border-2`, marcador `✓` e vibração tátil de 40ms) e teclado numérico no odômetro.
- **Segregação Financeira**: Custos, margens e lucro rigorosamente ocultos para o perfil `EMPLOYEE`.
- **WhatsApp sem Custo**: Deep link universal `https://wa.me/...` com modal e botão de cópia de segurança.

---

### 🛠️ Recomendações de Refinamento (Ajustes Rápidos):

1. **Badge de Lucro no Cartão de OS no Mobile (`WorkOrdersListPage.tsx`)**:
   - Atualmente possui a classe `hidden sm:inline-block`. Como a tela da Borracharia é tipicamente 360px (`< 640px`), o dono não vê o lucro no seu próprio celular.
   - *Ação recomendada*: Alterar para `inline-block` com layout flexível no rodapé do cartão.

2. **Atributos `data-testid` em `QuoteFormPage.tsx`**:
   - Adicionar atributos nos inputs para total conformidade com a automação E2E:
     - `data-testid="quote-form-vehicle-select"`
     - `data-testid="quote-form-client-select"`
     - `data-testid="quote-description-input"`

3. **Conversão de Orçamento (`QuoteDetailPage.tsx`)**:
   - Ajustar o fluxo do botão `quote-convert-button` para manter a fidelidade aos testes E2E ou incluir `data-testid="quote-convert-confirm-button"` no botão da modal.

4. **Botão de WhatsApp Semântico (`WhatsAppModal.tsx`)**:
   - Renderizar o botão primário `whatsapp-open-link-button` como `<a href={finalUrl} target="_blank" rel="noopener noreferrer">` em vez de `<Button onClick={window.open}>`. Isso evita bloqueadores de pop-up no Chrome Android e aciona o intent nativo do WhatsApp com muito mais confiabilidade.

O relatório completo está disponível em:
- [docs/design/auditoria-ux-fase-3.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/auditoria-ux-fase-3.md)
