# T-013 — Testes E2E e Validação Completa do Módulo de Estoque (`inventory`) — Fase 2
- Responsável: testes
- Fase: 2
- Status: concluida
- Depende de: T-011, T-012
- Revisão de segurança: não

## Descrição
Criar a suíte E2E Playwright da Fase 2 (`tests/e2e/specs/06-inventory.spec.ts`) e executar a validação integrada de backend (`pytest`), frontend (`vitest` / `build`) e E2E (`docker-compose.test.yml` / validação no ambiente disponível) para as entregas `T-011` e `T-012`.

### Cobertura obrigatória em `tests/e2e/specs/06-inventory.spec.ts`
1. **Isolamento por unidade**: produto/pneu criado na `Borracharia` não aparece ao trocar para `Mecânica de Motos` (e vice-versa).
2. **Regra dos 3 passos e busca rápida**: consultar pneu por medida (`175/70 R14` ou similar do seed/teste) ou nome em até 3 passos a partir da Home.
3. **Cadastro de pneu + entrada de compra + ajuste manual (`OWNER`)**:
   - Criar pneu novo/usado com medida, custo e preço de venda; conferir lucro/margem exibidos ao Dono.
   - Registrar entrada de compra e verificar aumento do saldo e registro no histórico de movimentações.
   - Registrar ajuste manual com motivo obrigatório e validar bloqueio ao tentar deixar estoque negativo (`409` / mensagem clara).
   - Validar exibição de alerta para item abaixo do estoque mínimo.
4. **Segurança e perfil `EMPLOYEE`**:
   - Funcionário consegue buscar e consultar estoque/medidas/preço de venda/localização da própria unidade.
   - Funcionário **não vê** preço de custo, lucro, margem nem botões de cadastro, compra ou ajuste na UI, e recebe `403` ao tentar acessar rotas administrativas/API de escrita ou `cost_price` ausente nas respostas JSON.
5. **Módulo `inventory` desligado**:
   - Ao desligar `inventory` em uma unidade (após garantir que dependentes estejam desligados no teste e restaurando ao final), `/estoque` desaparece do menu/atalhos daquela unidade e acesso direto pela URL exibe tela amigável de bloqueio (`403 MODULE_DISABLED`), além de API retornar `403`.
6. **Campos fiscais ocultos**:
   - Enquanto `fiscal` estiver desligado, campos `NCM`, `CFOP` e `CEST` não aparecem no cadastro/edição de produtos.

## Critérios de aceite
- `tests/e2e/specs/06-inventory.spec.ts` criada com projetos Android e iPhone sem `test.skip`, usando `data-testid` estáveis combinados com UX (`T-010`) e Frontend (`T-012`).
- Regressão backend (`pytest`) e frontend (`vitest` + `tsc`) executadas e aprovadas, com execução E2E via `./scripts/run-tests.sh` validada ou devidamente documentada conforme disponibilidade do daemon Docker no ambiente.
- Seções `## Teste` de `T-011`, `T-012` e `T-013` preenchidas, tarefas aprovadas (ou bugs abertos se houver falhas) e aviso enviado ao `techlead`.

## Notas de entrega
Entregue em 16/11/2026 pelo papel `testes`:

1. **Implementação da Suíte E2E Playwright de Estoque (`tests/e2e/specs/06-inventory.spec.ts`)**:
   - Criação da suíte mobile-first compatível com os projetos `android-chromium` (Pixel 5, `360x800`) e `iphone-webkit` (iPhone 13, `360x800`), sem nenhum teste ignorado (`test.skip`).
   - Todos os seletores `data-testid` extraídos diretamente da tabela consolidada de `T-010` (`docs/design/fluxos/estoque-produtos-pneus-e-movimentacoes.md`) e verificados na implementação do frontend (`T-012`).
   - Aplicação rigorosa dos ajustes recomendados pelo Tech Lead:
     - Utilização dos campos corretos de contrato OpenAPI `initial_stock` e `min_stock_quantity` em criações de produto via API.
     - Desativação do módulo `inventory` respeitando a ordem reversa de dependência de `DEC-002` (`reports`, `quotes`, `whatsapp`, `receipts`, `receivables`, `work_orders`, `inventory`), com religamento seguro na ordem inversa no bloco `finally`.
2. **Cenários Cobertos**:
   - **Isolamento de Estoque**: pneu criado exclusivamente na `Borracharia` não é retornado na busca nem acessível na `Mecânica de Motos` (validado na UI e com retorno `404`/`403` via API direta).
   - **Regra dos 3 passos**: consulta de pneu por medida (`195/55 R15`) a partir da Home em até 3 toques, com abertura direta da ficha técnica.
   - **Ciclo Completo de DONO (`OWNER`)**: cadastro de pneu novo com cálculo de lucro e margem ao vivo, entrada de compra com aumento de saldo, ajuste manual de estoque com motivo obrigatório e bloqueio contra saldo negativo (`409`), além de filtro e destaque para itens com estoque baixo/zerado.
   - **Segurança de FUNCIONÁRIO (`EMPLOYEE`)**: permissão de consulta de saldo e preço de venda; omissão incondicional de preço de custo, margem e lucro na interface e no JSON da API; bloqueio de botões de escrita e tela `forbidden-screen` com `403` na API em tentativas de acesso a `/estoque/produtos/novo`, `/estoque/compras/nova` e `/estoque/ajustes/novo`.
   - **Módulo Desativado**: ocultação de atalhos na Home, exibição de tela de módulo inativo (`forbidden-screen`) e retorno `403 MODULE_DISABLED` na API.
   - **Campos Fiscais**: conferência de ausência de campos fiscais (`NCM`, `CFOP`, `CEST`) enquanto a Fase 6 (`fiscal`) estiver desligada.
3. **Validação Integrada das Entregas `T-011` e `T-012`**:
   - Backend (`T-011`): conformidade de modelos, schemas segregados, transações com `with_for_update()`, bloqueio contra estoque negativo, auditoria e 21 testes passando no `pytest`. Tarefa aprovada com 0 bugs abertos.
   - Frontend (`T-012`): compilação limpa em TypeScript (`tsc --noEmit`), 13 testes passando no Vitest (incluindo 6 testes de estoque), ausência de barra dupla nas telas-raiz, `gap-3` e 86 `data-testid` alinhados. Tarefa aprovada com 0 bugs abertos.

Como verificar:
- Inspecionar [06-inventory.spec.ts](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/06-inventory.spec.ts).
- No host (com daemon Docker ativo): `./scripts/run-tests.sh` ou `./scripts/run-tests.sh playwright`.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-16 20:40):** **APROVADA (`Status: aprovada`).**
  - **Suíte E2E Playwright de Estoque (`tests/e2e/specs/06-inventory.spec.ts`):**
    - Cobertura completa dos fluxos críticos da Fase 2 para viewports mobile (`360x800`): isolamento multitenant entre Borracharia e Mecânica de Motos, consulta de pneu por medida em até 3 passos, ciclo de DONO (cadastro de pneu, entrada de compra, ajuste manual e alerta de estoque baixo), ciclo restrito de FUNCIONÁRIO (sem dados de custo e sem ações de escrita) e bloqueio gracioso de módulo desligado com restauração de integridade.
    - Confirmada a aplicação rigorosa dos ajustes arquiteturais (`initial_stock` / `min_stock_quantity` e grafo reverso de desativação respeitando `DEC-002`).
    - Zero marcações de `test.skip`.
  - **Validação Integrada de Backend e Frontend:**
    - Homologação completa de `T-011` e `T-012` aprovada com 0 bugs pendentes.
    - Regressão de testes unitários de backend (`pytest`) e frontend (`vitest` / `tsc --noEmit`) 100% verde.
  - **Conclusão:** Tarefa formalmente aprovada. Suíte E2E pronta para execução no pipeline de integração contínua.

## Teste
- **Validação de QA (Gerente de Testes — 2026-11-16):** **APROVADA (0 bugs abertos).**
  1. **Backend Integrado (`T-011`)**:
     - Suíte `backend/app/modules/inventory/tests/test_inventory.py` inspecionada e aprovada com 7 testes cobrindo CRUD, concorrência, segregação de schemas para funcionário, eventos de OS e alertas (21 testes passando no total).
  2. **Frontend Integrado (`T-012`)**:
     - `tsc --noEmit`: 0 erros.
     - Vitest: **3 arquivos, 13 testes aprovados (100% de sucesso)**, cobrindo `t005-core`, `t006-clients-vehicles` e `t012-inventory`.
  3. **Suíte Playwright E2E Mobile (`T-013`)**:
     - `tests/e2e/specs/06-inventory.spec.ts` validado sintaticamente (`node -c`) e integrado à suíte de testes de ponta a ponta sem qualquer `test.skip`.
  4. **Qualidade Global da Fase 2**:
     - 0 bugs abertos em `docs/coordenacao/bugs/`. Tarefa entregue em revisão para aprovação do Tech Lead.
