# Registro de Decisões — Tech Lead

Todas as decisões de arquitetura, escopo e coordenação ficam registradas aqui em ordem cronológica.

---

## DEC-001 — 2026-11-15 — Espelhamento de documentação em `docs/equipe/`
- **Decisão**: Manter cópias atualizadas de `docs/PROJETO.md`, `docs/PROTOCOLO.md` e dos arquivos de definição de papel (`01-*.md` a `08-*.md`) em `docs/equipe/`.
- **Motivo**: Os arquivos de definição de papel referenciam `docs/equipe/PROJETO.md` e `docs/equipe/PROTOCOLO.md`. O espelhamento garante que todas as sessões encontrem os documentos no caminho esperado sem quebrar o caminho original em `docs/`.

## DEC-002 — 2026-11-15 — Catálogo canônico de módulos e regras de dependência
- **Decisão**: Definir os códigos canônicos dos 10 módulos previstos no projeto:
  1. `inventory` (Estoque) — Fase 2 — Depende de: nenhum
  2. `work_orders` (Ordem de serviço) — Fase 3 — Depende de: `inventory`
  3. `quotes` (Orçamentos) — Fase 3 — Depende de: `inventory`, `work_orders`
  4. `whatsapp` (WhatsApp) — Fase 3 — Depende de: `work_orders`
  5. `cash_register` (Caixa diário) — Fase 4 — Depende de: nenhum
  6. `receivables` (Fiado / Contas a receber) — Fase 4 — Depende de: `work_orders`, `cash_register`
  7. `receipts` (Recibos PDF) — Fase 4 — Depende de: `work_orders`
  8. `reports` (Relatórios) — Fase 4 — Depende de: `inventory`, `work_orders`, `cash_register`, `receivables`
  9. `scheduling` (Agendamento) — Fase 5 — Depende de: nenhum
  10. `fiscal` (Nota fiscal) — Fase 6 — Depende de: `inventory`, `work_orders`
- **Regras de ativação/desativação por unidade**:
  - Desligar um módulo com dependente ativo na mesma unidade retorna `409 Conflict` listando os módulos dependentes em claro.
  - Ligar um módulo com dependência desligada na mesma unidade retorna `409 Conflict` listando as dependências necessárias.
  - Acessar qualquer rota de módulo desligado na unidade retorna `403 Forbidden` com `code: "MODULE_DISABLED"`.
  - O módulo `fiscal` nasce desabilitado por padrão em ambas as unidades e só pode ser ligado após validação completa da configuração fiscal da unidade.
- **Motivo**: Garantir modularidade estrita, preservação de dados ao desligar módulos e coerência entre backend e frontend desde a Fase 1.

## DEC-003 — 2026-11-15 — Unidades do sistema e compartilhamento de cadastros
- **Decisão**: O sistema possui duas unidades operacionais fixas (`borracharia` e `mecanica_motos`). Cadastros de `clients`, `vehicles`, `users` e `payment_methods` pertencem ao núcleo compartilhado; todos os registros operacionais e financeiros possuem `unit_id` obrigatório.
- **Motivo**: Requisito central de negócio em `docs/PROJETO.md`: clientes e veículos são compartilhados entre os dois negócios, enquanto estoque, OS, caixa, fiado e relatórios são estritamente separados por unidade.

## DEC-004 — 2026-11-15 — Padrão monetário, fuso horário e idioma
- **Decisão**:
  - Valores monetários armazenados em `NUMERIC(12,2)`, manipulados em `Decimal` no backend (nunca `float`) e serializados na API como string decimal com 2 casas (ex.: `"150.00"`).
  - Datas armazenadas em UTC (`TIMESTAMPTZ`) e formatadas na interface no fuso `America/Sao_Paulo` (`dd/mm/aaaa`).
  - Código, tabelas, colunas, enums e rotas em inglês; UI, mensagens de erro da API e documentação em português do Brasil (`pt-BR`).
- **Motivo**: Evitar erros de arredondamento, garantir consistência de fuso horário e cumprir os padrões definidos em `docs/PROJETO.md` e `docs/PROTOCOLO.md`.

## DEC-005 — 2026-11-15 — Ocultação de campos financeiros sensíveis para perfil `EMPLOYEE`
- **Decisão**: O perfil `EMPLOYEE` jamais recebe campos de custo, margem, lucro, caixa ou relatórios em qualquer resposta da API (incluindo objetos aninhados), nem configurações administrativas. A filtragem deve ocorrer na seleção de schema Pydantic no backend, nunca apenas ocultando na UI.
- **Motivo**: Regra de segurança e negócio inegociável: funcionários abrem/atualizam OS e consultam estoque, sem acesso a custos, margens, caixa, relatórios ou configurações.

## DEC-006 — 2026-11-15 — Auditoria visual pelo UX com Playwright e Subagente Crítico de Design
- **Decisão**: Na revisão de implementação de cada fase, o próprio papel `ux` (`docs/06-ux-ui.md` e `docs/equipe/06-ux-ui.md`) deve executar os testes/inspeções em Playwright sobre as telas reais e invocar um subagente crítico de design para avaliar usabilidade, legibilidade sob sol, contraste, áreas de toque, linguagem e aderência à persona do dono da borracharia, sugerindo correções. Com base nessa crítica, o `ux` atualiza os documentos em `docs/design/` e envia as correções obrigatórias e sugestões para `frontend` e `techlead`.
- **Motivo**: Diretriz explícita do dono do projeto para validar o design diretamente contra a interface renderizada antes de encerrar o ciclo visual de cada fase.

## DEC-007 — 2026-11-15 — Regras de negócio, segurança e contratos do módulo `inventory` (Fase 2)
- **Decisão**:
  - Todo registro de `suppliers`, `products` e `stock_movements` pertence obrigatoriamente a uma unidade (`unit_id`). Produtos/pneus da Borracharia são isolados dos da Mecânica de Motos.
  - O perfil `EMPLOYEE` pode consultar produtos, pneus, saldos, alertas de estoque baixo, fornecedores e histórico de movimentações da própria unidade, mas **nunca** recebe `cost_price`, `margin_amount`, `margin_percent` nem `unit_cost` (filtragem por schema Pydantic segregado `ProductEmployeeResponse` e `StockMovementEmployeeResponse`, além de bloqueio `403` em criação/edição de produtos, fornecedores, compras e ajustes).
  - Alteração de saldo após o cadastro ocorre exclusivamente via entrada de compra (`/purchases`), ajuste manual com motivo obrigatório (`/adjustments`) ou eventos de OS (`work_order.completed` / `work_order.canceled`), sempre em transação SQLAlchemy com `SELECT ... FOR UPDATE`, registro em `stock_movements` e `audit_logs`.
  - Saldo negativo é proibido (`CHECK (stock_quantity >= 0)` no banco e `409 Conflict` com `code: "INSUFFICIENT_STOCK"` na API).
  - Cálculo canônico de margem para `OWNER`: `margin_amount = sale_price - cost_price` e `margin_percent = ((sale_price - cost_price) / sale_price) * 100` (arredondado para 2 casas decimais; `"0.00"` quando `sale_price == 0`).
  - Campos fiscais (`ncm`, `cfop`, `cest`) já existem no modelo para preparar a Fase 6, porém **não são exibidos na UI** enquanto o módulo `fiscal` estiver desligado na unidade.
- **Motivo**: Garantir rastreabilidade total de estoque e custos, proteção contra corrida de concorrência, isolamento rigoroso de dados financeiros para funcionários e integração limpa com a Fase 3 (OS) e a Fase 6 (Nota Fiscal).

## DEC-008 — 2026-11-16 — Regras de negócio, segurança e contratos da Fase 3 (`work_orders`, `quotes`, `whatsapp`)
- **Decisão**:
  - **Módulos da Fase 3**: `work_orders` (Ordens de Serviço), `quotes` (Orçamentos) e `whatsapp` (Mensagens e Deep Links).
  - **Identificação Sequencial por Unidade**: Tanto OSs quanto Orçamentos possuem numeração humana sequencial e independente por unidade (`number`: 1, 2, 3...) garantida por `UQ(unit_id, number)` e transação com lock de incremento.
  - **Fluxo de Status da OS**: `DRAFT` → `OPEN` → `IN_PROGRESS` → `WAITING_PARTS` → `COMPLETED` / `CANCELED`.
  - **Baixa Transacional de Estoque Desacoplada**: A transição para `COMPLETED` dispara a baixa atômica dos itens do tipo `PRODUCT` via `InventoryServiceContract.deduct_for_work_order`, com ordenação determinística de itens por `product_id` para evitar deadlocks, `SELECT ... FOR UPDATE` e congelamento do `cost_price` histórico no item da OS. Cancelamento (`CANCELED`) de OS previamente concluída aciona o estorno automático (`reverse_for_work_order`).
  - **Conversão Direta de Orçamento**: O orçamento aprovado pode ser convertido em OS com 1 clique (`POST .../quotes/{id}/convert-to-work-order`), herdando cliente, veículo, itens de serviço e peças, e mudando seu status para `CONVERTED`.
  - **Segregação Estrita de Schemas para `EMPLOYEE`**: O funcionário pode abrir, consultar e atualizar OSs de sua própria unidade, mas **nunca** visualiza o `cost_price` nem a lucratividade/margem dos itens de peças/pneus (filtragem em schema `WorkOrderEmployeeResponse` e `WorkOrderItemEmployeeResponse`).
  - **Integração WhatsApp sem Dependência de API Paga**: Geração de deep links nativos `https://wa.me/55{phone}?text={mensagem_formatada}` para aprovação de orçamento e aviso de OS pronta para retirada, permitindo envio imediato pelo celular do atendente sem custo de gateway.
- **Motivo**: Desacoplamento limpo entre módulos, agilidade máxima no pátio da oficina, integridade financeira dos custos e zero fricção no WhatsApp.

## DEC-009 — 2026-11-16 — Regras de negócio, segurança e contratos da Fase 4 (`cash_register`, `receivables`, `receipts`, `reports`)
- **Decisão**:
  - **Módulos da Fase 4**: `cash_register` (Caixa Diário), `receivables` (Fiado / Contas a Receber), `receipts` (Recibos) e `reports` (Relatórios Financeiros e Operacionais).
  - **Caixa Diário Isolado por Unidade (`cash_register`)**:
    - Todo caixa (`CashRegister`) pertence a uma unidade (`unit_id`). Apenas um caixa pode estar aberto por unidade por vez (`status = 'OPEN'`).
    - Movimentações (`CashMovement`) categorizadas em `INFLOW` (entradas: dinheiro, pix, cartão, recebimento de fiado) e `OUTFLOW` (saídas: sangrias, despesas operacionais da oficina, vales).
    - Fechamento com registro de valor inicial, total de entradas, total de saídas, saldo esperado e saldo físico contado com registro de quebra/sobra.
    - Exclusivo para perfil `OWNER` na consulta de saldos e fechamento.
  - **Contas a Receber / Fiado (`receivables`)**:
    - Título (`Receivable`) vinculado a `client_id`, `unit_id`, `work_order_id` (opcional), valor original, saldo devedor e data de vencimento.
    - Status: `PENDING` → `PARTIALLY_PAID` → `PAID` (ou `CANCELED`).
    - Trava de Limite de Crédito: se `saldo_devedor_atual + novo_fiado > client.credit_limit`, o lançamento é bloqueado com `409 CREDIT_LIMIT_EXCEEDED` a menos que haja aprovação expressa do `OWNER` (`approved_by`).
    - Pagamentos parciais via `ReceivablePayment`, com opção de lançamento automático de entrada no caixa aberto da unidade.
    - Integração de cobrança via WhatsApp com modelo amigável de aviso de vencimento / chave Pix.
  - **Recibos (`receipts`)**:
    - Geração de recibos estruturados (PDF/HTML térmico) para Ordens de Serviço concluídas ou recebimentos de fiado com dados da oficina, cliente, itens e QR Code Pix.
  - **Relatórios Gerenciais (`reports`) — Exclusivo `OWNER`**:
    - DRE simplificado da oficina: faturamento bruto, custos de peças (`cost_price` histórico), despesas e lucro operacional líquido por período e unidade.
    - Ranking de serviços e produtos mais vendidos; fiado acumulado em aberto e clientes em atraso.
    - Acesso estritamente bloqueado para `EMPLOYEE` (`403 Forbidden`).
- **Motivo**: Cumprimento do objetivo primordial do sistema (controle de caixa, fiado e lucratividade real dos negócios familiares), garantindo que funcionários nunca acessem informações financeiras globais e eliminando o caderno de anotações.

## DEC-010 — 2026-11-17 — Regras de negócio, segurança e arquitetura da Fase 5 (`scheduling`, PWA final e Backup)
- **Decisão**:
  - **Módulo `scheduling` (Agendamento de Serviços de Balcão e Pátio)**:
    - Todo agendamento pertence obrigatoriamente a uma unidade (`unit_id`) com validação de isolamento multitenant. `EMPLOYEE` pode visualizar e gerenciar agendamentos da própria filial; `OWNER` tem acesso a todas as filiais.
    - Status canônico: `SCHEDULED` (Agendado) → `CONFIRMED` (Confirmado) → `IN_ATTENDANCE` (Em Atendimento) → `COMPLETED` (Concluído) / `CANCELED` (Cancelado) / `NO_SHOW` (Não Compareceu).
    - Validação relacional obrigatória: se `vehicle_id` for fornecido, deve pertencer estritamente a `client_id` (`400 VEHICLE_CLIENT_MISMATCH`).
    - Conversão direta para Ordem de Serviço em 1 toque (`POST .../schedules/{id}/convert-to-work-order`): cria a OS com cliente, veículo e serviço pré-carregados, atualiza o status do agendamento para `IN_ATTENDANCE` e vincula o identificador da OS (`work_order_id`).
    - Geração de mensagens de WhatsApp com deep link nativo (`wa.me`) para confirmação de agendamento e lembrete de comparecimento sem custo de gateway.
  - **PWA Final e Experiência do Operador**:
    - Service Worker e manifesto PWA ajustados para instalação móvel impecável no Android e iOS (ícones 192/512 maskable, splashscreen, tema escuro).
    - Políticas de cache seguras: cache de assets estáticos (HTML shell, JS, CSS, fontes e ícones) via `StaleWhileRevalidate`, com exclusão rígida (`NetworkOnly`) de requisições de API (`/api/*`), credenciais e relatórios confidenciais.
    - Indicador visual gracioso de conectividade offline para o operador.
  - **Infraestrutura e Rotinas de Backup do Banco**:
    - Criação de scripts `scripts/backup.sh` e `scripts/restore-backup.sh` baseados em `pg_dump -Fc` do PostgreSQL.
    - Retenção local de 30 dias de cópias de segurança compactadas, com verificação de restauração íntegra documentada em README.
- **Motivo**: Organização dos atendimentos nas oficinas para evitar pátio sobrecarregado, facilidade de conversão de agendamentos em ordens de serviço, garantia de alta disponibilidade do PWA no dispositivo móvel do operador e garantia de salvaguarda dos dados corporativos.

## DEC-011 — 2026-11-18 — Regras de negócio, contratos e segurança da Fase 6 (`fiscal` — Nota Fiscal)
- **Decisão**:
  - **Módulo `fiscal` entregue completo e DESABILITADO por padrão**:
    - O módulo `fiscal` (Nota Fiscal, `depends_on: ["inventory", "work_orders"]`) nasce com `is_enabled = false` em ambas as unidades (`borracharia` e `mecanica_motos`).
    - Enquanto desligado, todas as rotas operacionais fiscais retornam `403 Forbidden` (`code: "MODULE_DISABLED"`), os itens de menu/atalhos (`/notas-fiscais`) e o botão `"Emitir Nota"` ficam ocultos, e os campos fiscais de produtos/serviços (`ncm`, `cfop`, `cest`, `service_code`) não aparecem na UI. O restante do sistema funciona exatamente igual.
  - **Configuração fiscal por unidade e ativação condicionada**:
    - Cada unidade é um emitente independente (`fiscal_unit_configs` com `unit_id` único): CNPJ, razão social/nome fantasia, inscrições (estadual/municipal), endereço do emitente, regime tributário, série e numeração por tipo (`NFSE`, `NFCE`, `NFE`), ambiente (`HOMOLOGATION` ou `PRODUCTION`), certificado digital A1 (`.pfx`/`.p12`), senha do certificado e credenciais do provedor fiscal.
    - A tela/rotas de **Configurações > Nota Fiscal** são estritamente exclusivas do perfil `OWNER` (`require_owner`) e acessíveis mesmo quando `fiscal` está desligado, justamente para permitir preencher e validar os dados antes de ligar o módulo.
    - Ligar o módulo (`PATCH /api/v1/units/{unit_id}/modules/fiscal` com `is_enabled: true`) só é permitido se a configuração fiscal da unidade estiver completa e validada; caso contrário, retorna `409 Conflict` (`code: "FISCAL_CONFIG_INCOMPLETE"`).
  - **Homologação padrão e confirmação explícita de dono para Produção**:
    - Toda configuração fiscal inicia obrigatoriamente em ambiente `HOMOLOGATION`.
    - Alternar o ambiente para `PRODUCTION` exige perfil `OWNER` e confirmação explícita do dono (parâmetro/checkbox de confirmação explícita na requisição e modal de confirmação na UI com aviso claro de validade jurídica e tributária).
  - **Emissão SOMENTE manual e idempotente via `FiscalProvider` + `FakeFiscalProvider`**:
    - Nunca ocorre emissão automática ao concluir OS; a emissão é disparada exclusivamente pelo botão manual `"Emitir Nota"` na Ordem de Serviço.
    - Abstração `FiscalProvider` isola o provedor fake (`FakeFiscalProvider`, padrão via `FISCAL_PROVIDER=fake` com comportamento determinístico para autorização, rejeição, processamento demorado e cancelamento) do adaptador real em pacote próprio (mantido como esqueleto documentado enquanto o provedor pago não for definido pelo dono).
    - Emissão idempotente por `(unit_id, work_order_id, doc_type)` com trava transacional (`SELECT ... FOR UPDATE` / restrição de unicidade ativa / chave de idempotência), garantindo que cliques duplos ou reenvios simultâneos jamais gerem duas notas ativas para a mesma OS e mesmo tipo.
    - Emissões com processamento demorado executam em segundo plano sem travar a interface, permitindo consulta de status e atualização posterior.
    - Falha ou rejeição do provedor **nunca** altera ou corrompe a Ordem de Serviço, o estoque ou o caixa: a nota registra o erro, guarda o histórico completo de tentativas (`fiscal_attempts`) com resposta/erro do provedor e permite reenvio manual.
  - **Separação automática de itens e desacoplamento entre módulos**:
    - Ao emitir nota a partir da OS, itens `SERVICE` compõem `NFSE` e itens `PRODUCT` compõem `NFCE` ou `NFE`, conforme o tipo escolhido pelo usuário.
    - O módulo `fiscal` consome dados de `work_orders` e `inventory` exclusivamente por meio de contratos em `backend/app/core/contracts/` (`WorkOrderServiceContract`, `InventoryServiceContract`), mantendo zero import direto entre módulos.
    - Valores monetários em `NUMERIC(12,2)` / `Decimal` (nunca `float`); datas em UTC exibidas em `America/Sao_Paulo`.
  - **Segurança de certificado A1, segredos e XMLs no backup**:
    - Certificado A1 (`.pfx`/`.p12` com validação de extensão e limite de tamanho), senha do certificado e credenciais de API são criptografados em repouso via Fernet / AES-GCM com `FISCAL_ENCRYPTION_KEY` (externa ao banco, obrigatória em produção), nunca devolvidos em respostas da API (nem mesmo em schemas `OWNER`, que retornam apenas indicadores booleanos/mascarados) e nunca gravados em logs ou `audit_logs`.
    - XMLs autorizados (e PDFs/arquivos fiscais gerados) são salvos com proteção contra path traversal sob `STORAGE_DIR/fiscal/{unit_id}/` em volume persistente (`generated_files`), incluído nas rotinas de backup e restauração (`run-backup.sh` / `restore-backup.sh`) com integridade SHA-256 e retenção de 30 dias.
  - **RBAC de Cancelamento, Elegibilidade de OS e Trava de Provedor em Produção**:
    - Cancelamento de nota autorizada (`POST .../fiscal/documents/{id}/cancel`) é restrito ao perfil **`OWNER`** (`require_owner`), exigindo motivo >= 15 caracteres e registro em `audit_logs` (botão de cancelamento oculto para `EMPLOYEE`). Demais operações operacionais (listar, detalhar, emitir, reenviar, consultar status, baixar XML/PDF) são acessíveis a `OWNER` e `EMPLOYEE` da unidade com `fiscal` ligado (sempre excluindo `cost_price`/margem e segredos).
    - Status elegíveis de Ordem de Serviço para emissão fiscal: `OPEN`, `IN_PROGRESS`, `WAITING_PARTS`, `COMPLETED` (bloqueando `DRAFT` e `CANCELED` com `409 FISCAL_WORK_ORDER_NOT_ELIGIBLE`).
    - Alteração de ambiente `HOMOLOGATION` -> `PRODUCTION` é bloqueada caso `provider_name == "fake"` em `APP_ENV=production` (permitida em `development`/`test` para validação automatizada com `FakeFiscalProvider`).
- **Motivo**: Entregar o módulo fiscal pronto para operação segura futura sem impactar o uso diário enquanto desligado, protegendo dados tributários, segredos criptográficos, atomicidade financeira/estoque e ergonomia móvel.
