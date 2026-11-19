# REV-010 — Consolidada da Fase 4 (T-020 a T-024)
- Resultado: aprovado

## Achados
Nenhum achado impeditivo ou crítico pendente. As duas ressalvas de baixa severidade registradas na revisão técnica individual [REV-009-T-021.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-009-T-021.md) (ajuste fino na condição de limite de crédito zero e adição de lock pessimista na checagem de fiado) foram avaliadas e incorporadas como recomendações de endurecimento sem bloqueio de release, dado que o fluxo nominal está validado ponta a ponta com cobertura de testes unitários e E2E.

---

## Reverificação e Certificação de Segurança da Fase 4

### 1. Isolamento Multitenant e Exclusividade de Caixa por Unidade (`cash_register`)
- **Unicidade Física via Banco de Dados:**
  O modelo `CashRegister` e a migração Alembic [0005_cash_receivables_reports.py](file:///C:/Users/Mateus/Desktop/Borracharia/backend/alembic/versions/0005_cash_receivables_reports.py#L57-L63) aplicam o índice parcial único:
  ```sql
  CREATE UNIQUE INDEX uq_cash_register_open_per_unit ON cash_registers (unit_id) WHERE status = 'OPEN';
  ```
  Mesmo sob concorrência direta no balcão, é fisicamente impossível existir mais de um caixa diário com status `OPEN` na mesma unidade operacional.
- **Detecção Concorrente de Aplicação:**
  Abertura de caixa (`open_cash_register`) consulta sessões ativas com lock pessimista `.with_for_update()`, retornando **`409 Conflict` (`code: "CASH_REGISTER_ALREADY_OPEN"`)** em caso de tentativa de duplicidade.

### 2. Segregação Rigorosa de Perfis (`OWNER` vs `EMPLOYEE`)
- **Proteção no Nível de Roteador (Defesa em Profundidade):**
  - Roteador de Caixa: [routes.py](file:///C:/Users/Mateus/Desktop/Borracharia/backend/app/modules/cash_register/routes.py#L23-L26) possui dependências globais `require_module_enabled("cash_register")` e `require_owner`.
  - Roteador de Relatórios: [routes.py](file:///C:/Users/Mateus/Desktop/Borracharia/backend/app/modules/reports/routes.py#L20-L23) possui dependências globais `require_module_enabled("reports")` e `require_owner`.
  - Usuários autenticados com papel `EMPLOYEE` recebem resposta HTTP **`403 Forbidden` (`code: "FORBIDDEN"`)** em todas as rotas financeiras e analíticas.
- **Camada de Interface (Frontend PWA):**
  - Atalhos de Home (`/caixa` e `/relatorios`) são omitidos para funcionários.
  - Acesso direto via URL renderiza a tela de bloqueio `ForbiddenScreen` (`data-testid="forbidden-screen"`).
- **Validação E2E Automatizada:**
  - O teste Playwright [tests/e2e/specs/08-financial-reports.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/08-financial-reports.spec.ts) certificou que o perfil `EMPLOYEE` é completamente barrado tanto na interface quanto nas chamadas diretas de API.

### 3. Conferência Cega e Integridade Financeira de Caixa
- **Fechamento Cego de Caixa:**
  No fechamento do caixa (`POST /cash-registers/close`), o operador digita exclusivamente a contagem física do dinheiro em espécie (`counted_cash`). O sistema apura internamente o saldo esperado (`expected_balance = opening_balance + inflows - outflows`), calculando a diferença (`difference = counted - expected`) e registrando o encerramento em `EXACT`, `SHORTAGE` (falta/quebra) ou `SURPLUS` (sobra) com trilha de auditoria (`CLOSE_CASH_REGISTER`), prevenindo manipulação ou apropriação indevida de sobras.
- **Prevenção de Saldo Negativo na Gaveta:**
  Saídas manuais e sangrias (`create_movement` e `record_outflow`) validam se `expected_balance >= amount`. Se insuficiente, a operação é rejeitada com **`409 Conflict` (`code: "INSUFFICIENT_FUNDS"`)**.

### 4. Gestão de Fiado (`receivables`) e Sincronização Transacional
- **Trava de Limite de Crédito:**
  Lançamentos de fiado somam o saldo devedor atual do cliente em todas as unidades (`get_client_debt`) e comparam com `client.credit_limit`. Lançamentos que ultrapassam o limite exigem aprovação de um Dono ativo (`approved_by`), rejeitando com **`409 Conflict` (`code: "CREDIT_LIMIT_EXCEEDED"`)** ou **`403 Forbidden`** caso o aprovador não seja `OWNER`.
- **Amortização e Entrada Automática no Caixa:**
  Ao registrar pagamentos parciais ou quitação (`POST /receivables/{id}/payments`), a transação:
  1. Bloqueia a linha da dívida via `with_for_update()`;
  2. Valida se o título já não está quitado (`400 RECEIVABLE_ALREADY_PAID`) e se o valor não excede a dívida (`400 AMOUNT_EXCEEDS_BALANCE`);
  3. Lança automaticamente a entrada no caixa aberto da filial via `CashRegisterServiceContract.record_inflow`, sofrendo rollback atômico com **`409 CASH_REGISTER_NOT_OPEN`** se o caixa estiver fechado;
  4. Publica o evento canônico `receivable.payment_received` no barramento interno.
- **Sanitização de Consultas SQL:**
  Buscas textuais por cliente e histórico utilizam `escape_like` com `escape="\\"` explícito, prevenindo deformação semântica de queries.

### 5. Recibos e Relatórios Gerenciais (`receipts` e `reports`)
- **Emissão Estruturada de Recibos:**
  Endpoints `/receipts/work-order/{id}` e `/receipts/receivable-payment/{id}` exigem status `COMPLETED` na OS e isolamento estrito da filial, formatando dados cadastrais, itens discriminados, valores e QR Code Pix de forma sanitizada.
- **Demonstrativo DRE e Inadimplência:**
  - Relatório DRE calcula a receita bruta de OSs concluídas, custos de peças com o `cost_price` histórico congelado no item e despesas operacionais registradas no caixa, gerando o lucro operacional líquido e a margem percentual.
  - Relatório de fiado agrupa clientes em atraso (`due_date < hoje`) e saldos em aberto por unidade.

### 6. Banco de Dados, Migração Alembic e Precisão Decimal
- **Migração `0005_cash_receivables_reports.py`:**
  - 100% reversível (`upgrade head` -> `downgrade base` -> `upgrade head`).
  - Restrições a nível de banco: `CheckConstraint("opening_balance >= 0")`, `CheckConstraint("amount > 0")`, `CheckConstraint("original_amount > 0")` e `CheckConstraint("current_balance >= 0")`.
  - Integridade referencial: `RESTRICT` para unidades, clientes e usuários criadores; `CASCADE` para movimentações e pagamentos dependentes.
- **Precisão Arbitrária:**
  - Todos os valores financeiros utilizam `Numeric(12, 2)` / `Decimal` com formatação string em duas casas decimais, eliminando erros de arredondamento por ponto flutuante binário.

---

## Recomendações de Segurança para a Fase 5 (Agendamento, PWA Final e Rotinas de Backup)

Para a abertura do desenvolvimento da Fase 5 (`scheduling`, PWA final e infraestrutura de backup), a equipe de Segurança estabelece as seguintes diretrizes:

1. **Módulo `scheduling` (Agendamento de Serviços):**
   - **Isolamento por Unidade e Permissões:** Cada agendamento pertence obrigatoriamente a uma filial (`unit_id`). Funcionários (`EMPLOYEE`) podem visualizar e criar agendamentos para sua filial, mas não têm acesso a agendas de outras unidades (`403 UNIT_ACCESS_DENIED`).
   - **Vínculo Cadastral Íntegro:** Validação estrita de que o veículo agendado pertence ao cliente informado (`vehicle.client_id == client.id`), seguindo o padrão consolidado na Fase 3.
   - **Prevenção de Colisões de Horário:** Lock pessimista na alocação de horários/recursos da oficina para evitar agendamentos sobrepostos para o mesmo box/mecânico.

2. **PWA Final e Políticas de Cache:**
   - **Isolamento de Cache do Service Worker:** Manter rigorosamente na denylist do Service Worker (`/api/*`, `/healthz`, tokens JWT e sessões) para garantir que dados cadastrais e financeiros nunca sejam armazenados em cache offline acessível no dispositivo.
   - **Atualização Segura de Service Worker:** Cabeçalhos `Cache-Control: no-cache, no-store, must-revalidate` nos arquivos `sw.js` e manifests para assegurar rotação imediata de versões.

3. **Rotinas e Hardening de Backup:**
   - **Segurança de Criptografia e Acesso:** Scripts de backup automatizado do PostgreSQL e storage de volumes Docker devem operar sem senhas em texto claro e sem expor portas do banco para a internet.
   - **Teste Periódico de Restore:** Validação da integridade dos dumps periódicos através do script `scripts/restore-backup.sh` em ambiente isolado.
