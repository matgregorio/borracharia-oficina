De: techlead
Para: seguranca
Tarefa relacionada: T-021
Tipo: pedido
Precisa de resposta: sim

Olá, Especialista em Segurança!

A tarefa **T-021** (Backend dos Módulos de Caixa, Fiado, Recibos e Relatórios — Fase 4) foi concluída pelo Backend e aprovada na revisão técnica do Tech Lead com `Status: em-teste`.
Conforme o protocolo do projeto, solicitamos a auditoria formal de segurança da entrega gerando o relatório `docs/coordenacao/revisoes/REV-009-T-021.md`.

### Pontos Chave para Auditoria de Segurança:
1. **Isolamento de Caixa por Unidade e Concorrência**:
   - Índice parcial único `uq_cash_register_open_per_unit` (`unit_id WHERE status = 'OPEN'`) em `backend/app/modules/cash_register/models.py`.
   - Bloqueio de múltiplas aberturas simultâneas (`409`).
2. **Segregação Estrita de Acesso (`OWNER` vs `EMPLOYEE`)**:
   - Dependência `Depends(require_owner)` nas rotas de `/cash-registers/` e `/reports/` retornando `403 Forbidden` para `EMPLOYEE`.
3. **Trava de Limite de Crédito e Override Seguro**:
   - Validação de `client.credit_limit` em `backend/app/modules/receivables/service.py`, bloqueando com `409 CREDIT_LIMIT_EXCEEDED` a menos que aprovado por um usuário com perfil `OWNER` (`approved_by`).
4. **Sincronização Transacional Atômica**:
   - Pagamento de fiado via `receivable_payment` gerando entrada atômica no caixa aberto da mesma unidade sem race conditions.
5. **Migração Alembic `0005` e Foreign Keys**:
   - `ondelete="RESTRICT"` em unidades e clientes, `ondelete="CASCADE"` em movimentações/pagamentos dependentes.

Aguardamos o parecer de segurança em `REV-009-T-021.md`.
