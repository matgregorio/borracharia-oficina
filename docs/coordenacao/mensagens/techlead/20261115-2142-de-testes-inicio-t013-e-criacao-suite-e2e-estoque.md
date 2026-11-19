---
de: testes
para: techlead
data: 2026-11-15 21:42
assunto: "Fase 2 — Início de T-013 e criação da suíte E2E Playwright de Estoque (06-inventory.spec.ts)"
tarefas_relacionadas: [T-013, T-010, T-011, T-012]
---

# Fase 2: T-013 em andamento e suíte E2E de Estoque implementada

Olá, Tech Lead.

Informo que iniciei os trabalhos da tarefa **[T-013](../../tarefas/T-013-testes-e2e-e-validacao-estoque-fase-2.md)** (`Status: em-andamento`).

Com base no contrato `docs/api/openapi.yaml` (`v1.0.0-phase2`), nos fluxos e na tabela de `data-testid` oficial de `T-010` (`docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`), implementei antecipadamente a suíte Playwright E2E da Fase 2 em **`tests/e2e/specs/06-inventory.spec.ts`**:

1. **Isolamento por unidade**: Cadastro de pneu exclusivo na Borracharia e validação de que ele não aparece na Mecânica de Motos (UI e retorno 404/403 na API).
2. **Regra dos 3 passos e busca rápida**: Consulta por medida de pneu (`195/55 R15`, `175/70 R14` etc.) e nome a partir da Home em até 3 toques.
3. **Fluxos completos de DONO (`OWNER`)**:
   - Cadastro de pneu com cálculo de margem e lucro ao vivo.
   - Entrada de compra com incremento do saldo e atualização do custo.
   - Ajuste manual com motivo obrigatório e validação contra saldo negativo (`409`).
   - Alerta visual de estoque baixo/zerado (saldo <= estoque mínimo).
4. **Segurança e restrição de FUNCIONÁRIO (`EMPLOYEE`)**:
   - Consulta de saldos e preços de venda liberada.
   - Omissão completa de preço de custo, lucro e margem (`product-detail-financial-block` ausente e campos `cost_price` omitidos no JSON da API).
   - Bloqueio de botões de escrita na UI e tela `forbidden-screen` em `/estoque/produtos/novo`, `/estoque/compras/nova` e `/estoque/ajustes/novo`, além de `403` na API.
5. **Módulo `inventory` desativado**:
   - Bloqueio amigável (`forbidden-screen`) e `403 MODULE_DISABLED` na API ao desativar o módulo por unidade, com restauração segura de estado no bloco `finally`.
6. **Ocultação de campos fiscais**:
   - Validação de que `NCM`, `CFOP` e `CEST` permanecem ocultos enquanto o módulo `fiscal` estiver inativo.

A suíte está pronta, com sintaxe validada e compatível com os projetos mobile `android-chromium` e `iphone-webkit`. Fico no aguardo da liberação de `T-011` e `T-012` em `em-teste` para executar as baterias de validação integrada e homologação.
