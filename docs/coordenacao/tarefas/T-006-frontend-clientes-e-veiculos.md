# T-006 — Frontend: Busca Rápida, Clientes e Veículos Compartilhados (Fase 1)
- Responsável: frontend
- Fase: 1
- Status: concluida
- Depende de: T-001, T-004, T-005
- Revisão de segurança: não

## Descrição
Implementar as telas compartilhadas de Clientes e Veículos em `frontend/src/core/clients/` e `frontend/src/core/vehicles/`, seguindo rigorosamente os fluxos de `docs/design/fluxos/nucleo-clientes-e-veiculos.md` e o contrato `docs/api/openapi.yaml`.

Funcionalidades:
1. Campo de busca rápida em destaque na tela inicial/navegação principal para localizar clientes por nome/apelido/telefone ou veículos por placa em até 3 passos.
2. Listagem e tela de detalhes do Cliente exibindo seus veículos vinculados e atalho direto para cadastrar novo veículo.
3. Cadastro e edição de Cliente (nome, apelido, telefone, CPF/CNPJ opcional, observações, limite de fiado em `R$` visível/editável apenas para `OWNER`).
4. Cadastro e edição de Veículo (placa com formatação/teclado facilitado, tipo: Carro, Moto, Caminhão/Ônibus, Trator/Agrícola, marca, modelo, ano, cor, observações e vínculo com cliente).
5. Estados de carregando, vazio, erro em uma frase clara, prevenção de duplo envio no botão salvar e `data-testid` padronizados.

## Critérios de aceite
- Fluxo completo de buscar ou cadastrar cliente + veículo executável em até 3 passos a partir da tela inicial em viewport 360 px.
- Valores monetários (limite de fiado) exibidos em `R$` e datas em `dd/mm/aaaa`; `EMPLOYEE` não vê nem edita campo de limite financeiro restrito.
- Clientes e veículos criados em uma unidade aparecem imediatamente ao trocar para a outra unidade.
- Botões de salvar desabilitam durante envio evitando duplicidade em duplo toque.
- Testes Vitest + Testing Library cobrindo busca, validação de formulário, visibilidade por perfil e cadastro de cliente/veículo.

## Notas de entrega
- **Telas e Rotas Criadas (`frontend/src/core/clients/` e `frontend/src/core/vehicles/`)**:
  - `/clientes` e `/veiculos` (`ClientsAndVehiclesListPage.tsx`): busca rápida unificada no topo (`GET /api/v1/clients?q=...` e `GET /api/v1/vehicles?q=...`), abas grandes para alternar entre Clientes e Placas/Veículos, filtro por tipo de veículo (`ALL`, `CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`), estados de carregando, vazio (`clients-empty-state`, `clients-empty-search`) e erro.
  - `/clientes/:id` (`ClientDetailPage.tsx`): ficha completa do cliente com dados cadastrais, data formatada em `dd/mm/aaaa` (`America/Sao_Paulo`), bloco "Limite de Fiado (Só Dono)" em `R$` visível exclusivamente para `OWNER` (`client-detail-credit-limit`), listagem dos veículos vinculados e botão fixo no rodapé `"+ Adicionar veículo ao cliente"` (`client-add-vehicle-button`).
  - `/clientes/novo` e `/clientes/:id/editar` (`ClientFormPage.tsx`): formulário enxuto de cliente (Nome e WhatsApp obrigatórios; Apelido, CPF/CNPJ e Observações opcionais; campo `credit_limit` em `R$` com chips rápidos `0`, `100`, `200`, `300`, `500`, `1000` visível e enviado apenas para `OWNER`), com bloqueio de duplo clique no envio.
  - `/veiculos/novo` e `/veiculos/:id/editar` (`VehicleFormPage.tsx`): vínculo com cliente (pré-selecionado quando aberto a partir da ficha do cliente), botões grandes `2x2` para tipo de veículo (`CAR`, `MOTORCYCLE`, `TRUCK_BUS`, `TRACTOR_AGRI`), input de placa normalizado automaticamente (maiúsculas, sem traço/espaço), chips de sugestão de marcas por tipo de veículo e cores.
- **Lista de `data-testid` implementados em T-006**:
  - Busca e Listagem: `clients-search-input`, `clients-search-clear`, `tab-view-clients`, `tab-view-vehicles`, `clients-list`, `client-card`, `client-card-<client_id>`, `clients-empty-state`, `clients-empty-search`, `client-new-button`, `vehicles-list`, `vehicle-card`, `vehicle-card-<license_plate>`, `vehicle-filter-type-ALL`, `vehicle-filter-type-CAR`, `vehicle-filter-type-MOTORCYCLE`, `vehicle-filter-type-TRUCK_BUS`, `vehicle-filter-type-TRACTOR_AGRI`, `vehicle-new-button`.
  - Ficha e Formulário de Cliente: `client-detail-name`, `client-detail-credit-limit`, `client-edit-button`, `client-add-vehicle-button`, `client-form-fullname-input`, `client-form-phone-input`, `client-form-nickname-input`, `client-form-credit-limit-input`, `client-credit-chip-0`, `client-credit-chip-100`, `client-credit-chip-200`, `client-credit-chip-300`, `client-credit-chip-500`, `client-credit-chip-1000`, `client-form-cpfcnpj-input`, `client-form-notes-input`, `client-form-submit-button`, `client-form-error-banner`.
  - Formulário de Veículo: `vehicle-form-client-select`, `vehicle-type-option-CAR`, `vehicle-type-option-MOTORCYCLE`, `vehicle-type-option-TRUCK_BUS`, `vehicle-type-option-TRACTOR_AGRI`, `vehicle-form-plate-input`, `vehicle-form-brand-input`, `vehicle-form-model-input`, `vehicle-form-year-input`, `vehicle-form-color-input`, `vehicle-form-notes-input`, `vehicle-form-submit-button`, `vehicle-form-error-banner`.
- **Testes e Build verificados**:
  - `npm run test` (Vitest + Testing Library): 2 suítes / 6 testes passando (`src/test/t005-core.test.tsx` e `src/test/t006-clients-vehicles.test.tsx`).
  - `npm run build` (`tsc -b && vite build`): compilação TypeScript estrita e bundle PWA gerados sem erros.

## Revisão
- **Revisão Técnica (Tech Lead — 2026-11-15):** **APROVADA** para avanço a `em-teste`.
  - Verificado `frontend/src/core/clients/ClientsAndVehiclesListPage.tsx` (busca unificada por placa/nome/apelido/telefone, abas Clientes e Veículos, filtro por `VehicleType`, ocultação de `credit_limit` para `EMPLOYEE`, formatação `R$` e estados vazios com CTA claro) e cobertura de testes em `frontend/src/test/t006-clients-vehicles.test.tsx` (ocultação de `credit_limit` para `EMPLOYEE`, formatação `dd/mm/aaaa` e `R$`, normalização de placa e fluxo de cadastro).
  - Avançada para `Status: em-teste` para validação visual (`ux`) e E2E (`testes`).
- **Revisão de Segurança Consolidada (`seguranca` — 2026-11-15): APROVADO** — Relatório em `docs/coordenacao/revisoes/REV-004-fase-1.md` (ocultação de `credit_limit` para `EMPLOYEE`, formatação decimal segura, links WhatsApp codificados e ausência de XSS validados sem achados).

## Teste
- **Resultado: APROVADA** (`testes` — 2026-11-15)
- **O que foi testado e verificado:**
  1. **Execução da suíte automatizada Vitest + Testing Library:** `frontend/src/test/t006-clients-vehicles.test.tsx` (2/2 testes aprovados em `1735ms`), cobrindo listagem compartilhada, formatação de moeda em `R$` (`formatCurrencyBRL`) e data em `dd/mm/aaaa` (`formatDateBR`), ocultação de `credit_limit` na lista/ficha/formulário para `EMPLOYEE`, cadastro de cliente e veículo com normalização automática de placa (`normalizeLicensePlate`) e bloqueio contra duplo envio (`isSubmitting`).
  2. **Sincronia de `data-testid` e fluxo de até 3 passos:** conferidos todos os seletores em `ClientsAndVehiclesListPage.tsx`, `ClientDetailPage.tsx`, `ClientFormPage.tsx` e `VehicleFormPage.tsx` (`clients-search-input`, `clients-search-clear`, `tab-view-clients`, `tab-view-vehicles`, `clients-list`, `client-card`, `clients-empty-state`, `client-new-button`, `client-detail-name`, `client-detail-credit-limit`, `client-edit-button`, `client-add-vehicle-button`, `client-form-*-input`, `client-form-submit-button`, `client-form-error-banner`, `vehicles-list`, `vehicle-card`, `vehicle-filter-type-*`, `vehicle-new-button`, `vehicle-type-option-*`, `vehicle-form-*-input`, `vehicle-form-submit-button`, `vehicle-form-error-banner`).
- **Cobertura automatizada:** `frontend/src/test/t006-clients-vehicles.test.tsx` (Vitest) e `tests/e2e/specs/04-clients-vehicles.spec.ts` (Playwright Mobile Android + iPhone).
- **Bugs abertos:** Nenhum.
