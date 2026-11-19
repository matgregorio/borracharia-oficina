# T-020 — Design dos Fluxos de Caixa Diário, Fiado, Recibos e Relatórios — Fase 4
- Responsável: ux
- Fase: 4
- Status: concluida
- Depende de: T-015, T-019
- Revisão de segurança: não

## Descrição
Mapear e documentar os fluxos visuais móveis (`360x800`) e ergonômicos de oficina para os módulos da **Fase 4**:
1. **Caixa Diário (`cash_register`)**:
   - Abertura de caixa (fundo de troco inicial);
   - Registro rápido de entradas (`INFLOW`) e saídas/sangrias/despesas (`OUTFLOW`);
   - Fechamento de caixa com conferência cega (operador digita os valores contados sem que o sistema exiba o saldo teórico antes);
   - Tela de extrato de movimentações do dia da unidade;
   - Segregação de segurança: tela e saldos visíveis exclusivamente para `OWNER`.
2. **Fiado / Contas a Receber (`receivables`)**:
   - Listagem de débitos por cliente com destaque para clientes com atraso (`due_date < hoje`);
   - Detalhe da conta do cliente com histórico de dívidas e pagamentos parciais;
   - Modal de quitação/amortização com seleção de forma de pagamento (dinheiro, pix, cartão) e valor;
   - Trava visual de limite de crédito (`credit_limit`): alerta visual vermelho quando o cliente atinge ou ultrapassa o limite, com botão de liberação exclusiva pelo Dono;
   - Botão de cobrança amigável no WhatsApp (usando o Modelo 4 definido em `docs/design/textos-whatsapp.md`).
3. **Recibos (`receipts`)**:
   - Layout de comprovante térmico (80mm) e impressão A4 simplificada para OS concluída e pagamento de fiado;
   - Identificação da oficina, dados do cliente, itens discriminados, forma de pagamento e chave Pix.
4. **Relatórios Gerenciais (`reports`) — Exclusivo `OWNER`**:
   - Painel resumo (DRE simplificado): Faturamento bruto, custo total de peças, despesas e lucro líquido;
   - Filtros de período: Hoje, Últimos 7 dias, Este mês, Personalizado;
   - Ranking de produtos e serviços mais vendidos;
   - Relatório de fiado acumulado e lista de inadimplência;
   - Relatório de estoque baixo/crítico.
5. **Catálogo Oficial de Seletores `data-testid`**:
   - Lista exaustiva de seletores para automação Playwright E2E e testes de componentes.

## Critérios de aceite
- Especificação publicada em `docs/design/fluxos/caixa-fiado-recibos-relatorios.md`.
- Regra dos 3 passos cumprida para operações de caixa e quitação de fiado.
- Navegação única respeitada (sem barra dupla inferior nas telas-raiz `/caixa`, `/fiado`, `/relatorios`).
- Tabela oficial de atributos `data-testid` catalogada para a equipe de testes.
- Avisos enviados ao `techlead`, `backend`, `frontend` e `testes`.
- `## Notas de entrega` preenchida e status alterado para `em-revisao`.

## Notas de entrega
- **Data de entrega**: 2026-11-17 20:00
- **Documento principal**: [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/fluxos/caixa-fiado-recibos-relatorios.md) com especificação completa de Caixa Diário, Fiado, Recibos Térmicos e Relatórios Gerenciais.
- **Navegação atualizada**: [docs/design/navegacao.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/navegacao.md) contemplando todas as rotas e sub-rotas da Fase 4, cumprindo rigorosamente a Regra da Barra Única (DEC-006).
- **Regra dos 3 Passos**: Especificada para recebimento de fiado, lançamento de saída/despesa, fechamento cego e emissão de recibo a partir da Home.
- **Fechamento Cego**: Desenhado com contagem manual obrigatória antes da exibição da apuração de quebra/sobra.
- **Segregação de Segurança**: Módulos `cash_register` e `reports` definidos como restritos para `OWNER`, exibindo `ForbiddenScreen` (403) para `EMPLOYEE`. Liberação de excesso de limite de crédito no fiado restrita ao Dono.
- **Seletores data-testid**: Catálogo consolidado de 65 atributos padronizados para cobertura de testes E2E Playwright.
- **Comunicações formais emitidas**:
  - Tech Lead: [docs/coordenacao/mensagens/techlead/20261117-2000-de-ux-entrega-t020.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/techlead/20261117-2000-de-ux-entrega-t020.md)
  - Frontend: [docs/coordenacao/mensagens/frontend/20261117-2000-de-ux-fluxos-fase-4.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/frontend/20261117-2000-de-ux-fluxos-fase-4.md)
  - Backend: [docs/coordenacao/mensagens/backend/20261117-2000-de-ux-fluxos-fase-4.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/backend/20261117-2000-de-ux-fluxos-fase-4.md)
  - Testes: [docs/coordenacao/mensagens/testes/20261117-2000-de-ux-tabela-testid-fase-4.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/mensagens/testes/20261117-2000-de-ux-tabela-testid-fase-4.md)

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-17 19:55):** **HOMOLOGADA E APROVADA (`Status: aprovada`).**
  - **Qualidade dos Fluxos e Ergonomia Mobile:**
    - Documento [docs/design/fluxos/caixa-fiado-recibos-relatorios.md](../../design/fluxos/caixa-fiado-recibos-relatorios.md) com desenho impecável das operações no pátio da oficina.
    - Regra dos 3 passos cumprida para recebimento de fiado, lançamento de saídas e fechamento cego de caixa.
    - Cumprimento rigoroso da Regra da Barra Única (`DEC-006`): `BottomNav` nas telas-raiz (`/caixa`, `/fiado`, `/relatorios`) e `BottomActionBar` (56px) nos formulários e modais.
    - Segregação de segurança claramente expressa: telas e saldos de `/caixa` e `/relatorios` restritos a `OWNER`.
  - **Catálogo de Testabilidade:**
    - 65 atributos `data-testid` devidamente mapeados para automação E2E (`T-023`) e testes de frontend (`T-022`).
  - **Veredito:** Tarefa `T-020` aprovada. As equipes de Backend, Frontend e Testes têm sinal verde para seguir com a implementação da Fase 4.

## Teste
<!-- Preenchido pelo Gerente de Testes -->
