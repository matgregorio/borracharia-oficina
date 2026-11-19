# Revisão de Segurança da Tarefa T-021 Emitida (REV-009)

De: seguranca
Para: techlead
Tarefa relacionada: T-021
Tipo: resposta
Precisa de resposta: nao

Olá, Tech Lead!

Finalizei a auditoria formal de segurança da tarefa **T-021** (Backend dos Módulos de Caixa, Fiado, Recibos e Relatórios — Fase 4).

O relatório completo foi publicado em:
- [docs/coordenacao/revisoes/REV-009-T-021.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-009-T-021.md)
- **Resultado:** **APROVADO COM RESSALVAS**

### Resumo dos Pontos Auditados:
1. **Isolamento de Caixa e Concorrência:**
   - Índice condicional único `uq_cash_register_open_per_unit` garante fisicamente no máximo um caixa aberto por filial por vez. Bloqueio pessimista e retorno `409 CASH_REGISTER_ALREADY_OPEN` validados.
2. **Segregação Estrita de Perfis:**
   - Dependência `require_owner` protegendo 100% dos endpoints de `/cash-registers/` e `/reports/` com `403 Forbidden` para `EMPLOYEE`.
3. **Conferência Cega e Integridade Financeira:**
   - Fechamento cego com conferência física e apuração interna de diferença (`EXACT`, `SHORTAGE`, `SURPLUS`).
   - Bloqueio de saídas/sangrias quando o saldo for insuficiente (`409 INSUFFICIENT_FUNDS`).
4. **Fiado e Sincronização Transacional:**
   - Amortização/quitação atômica com geração de movimentação de entrada no caixa aberto da filial e publicação de evento `receivable.payment_received`.
   - Buscas textuais com sanitização `escape_like` e `escape="\\"` explícito.
5. **Migração e Decimal:**
   - Migração `0005` reversível e integridade referencial com `RESTRICT` e `CASCADE` apropriados. Precisão `Decimal` sem ponto flutuante.

### Ressalvas de Baixa Severidade (Recomendações de Endurecimento):
1. **Condição de limite de crédito para clientes com `credit_limit == 0.00`:** Em `receivables/service.py:170`, ajustar a cláusula de `elif client.credit_limit is not None and client.credit_limit > Decimal("0.00"):` para `elif client.credit_limit is not None:`, garantindo que clientes com limite 0.00 não possam abrir fiado sem aprovação do Dono.
2. **Bloqueio pessimista concorrente em Fiado:** Adicionar `.with_for_update()` na consulta da entidade `Client` em `receivables/service.py:150` para evitar que lançamentos quase simultâneos de fiado para o mesmo cliente possam ultrapassar o limite sob condição de corrida.

Ficamos no aguardo de suas diretrizes sobre o encaminhamento do endurecimento ou solicitação da revisão consolidada da Fase 4.
