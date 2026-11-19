# Especificação de Fluxos de Agendamento, PWA Final e Lembretes WhatsApp (`agendamento-pwa-e-lembretes.md`)

- **Papel:** UX/UI Designer (`ux`)
- **Fase do Projeto:** Fase 5 (Agendamento, PWA Final e Rotinas de Backup)
- **Tarefas Relacionadas:** [T-025](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-025-ux-fluxos-agendamento-pwa-e-lembretes.md), T-026, T-027, T-028, T-029
- **Decisões Arquiteturais:** [DEC-002](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-002), [DEC-006](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-006), [DEC-008](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-008), [DEC-010](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-010)
- **Viewport de Referência:** Mobile Android `360x800` (dispositivo de chão de oficina)
- **Persona Central:** Dono da Borracharia (baixa familiaridade digital, mãos com graxa, sol forte, pressa no atendimento) e Mecânico/Funcionário (consulta de horários marcados do dia).

---

## 1. Visão Geral e Princípios Ergonômicos

O módulo **`scheduling` (Agendamento)** tem por objetivo organizar o fluxo de entrada de veículos no pátio e na rampa da oficina, evitando filas desordenadas e reduzindo o tempo de espera do cliente.

### Princípios de Design Aplicados:
1. **Regra de Ouro da Barra Única (`DEC-006` / `DEC-008`)**:
   - A tela-raiz `/agendamentos` exibe **exclusivamente a `BottomNav`** (`showBottomNav={true}`). Jamais colocar botões flutuantes fixos na base que concorram ou fiquem empilhados sobre a barra de navegação.
   - O formulário de novo agendamento (`/agendamentos/novo`) e telas de edição/detalhe **ocultam a `BottomNav`** (`showBottomNav={false}`) e exibem a **Barra de Ação Inferior (`BottomActionBar`)** com altura de 56px ao alcance do polegar.
2. **Espaçamento de Segurança (`gap-3` / 12px)**:
   - Todos os botões pareados (Cancelar vs Salvar, WhatsApp vs Abrir OS) possuem espaçamento físico mínimo de 12px para evitar cliques acidentais com mãos calejadas ou dedos com graxa.
3. **Conversão em OS em 1 Toque (`Regra dos 3 Passos`)**:
   - Quando o cliente chega à oficina no horário marcado, o operador toca diretamente no botão **`[⚡ Abrir Ordem de Serviço]`** no card do agendamento. O sistema cria a OS herdando cliente, veículo e serviço solicitado, atualiza o status do agendamento para `IN_ATTENDANCE` e abre a OS pronta para início do serviço.
4. **Legibilidade Máxima sob Sol Escaldante**:
   - Contraste semafórico reforçado com ícones e textos explicativos redundantes. Cores de status não são a única pista visual.
5. **Lembretes via WhatsApp sem Custo de Gateway**:
   - Disparo nativo via link `wa.me/55...` com modelos de texto humanizados e pré-preenchidos.

---

## 2. Mapa de Telas e Rotas do Módulo `scheduling`

| Rota | Descrição | Barra Exibida na Base | Perfil de Acesso |
| :--- | :--- | :--- | :--- |
| `/agendamentos` | Agenda diária / semanal tátil com lista de horários e cards | **Somente `BottomNav`** (`showBottomNav={true}`) | `OWNER` e `EMPLOYEE` |
| `/agendamentos/novo` | Formulário de agendamento de serviço com seleção de cliente/veículo | **Somente `BottomActionBar`** (56px) (`showBottomNav={false}`) | `OWNER` e `EMPLOYEE` |
| `/agendamentos/:id` | Edição e detalhamento do agendamento | **Somente `BottomActionBar`** (56px) (`showBottomNav={false}`) | `OWNER` e `EMPLOYEE` |

---

## 3. Especificação Detalhada das Telas

### 3.1 Tela Principal da Agenda (`/agendamentos`)

A tela de agendamentos permite que o operador veja num relance os serviços marcados para o dia de hoje, navegue rapidamente entre datas e tome ações instantâneas.

#### Estrutura Visual (Viewport `360x800`):
1. **Cabeçalho (`TopHeader`)**:
   - Título da tela: `"Agenda de Serviços"`.
   - Botão de voltar para a Home: `backTo="/"`.
2. **Ação Rápida de Topo**:
   - Botão largo de 48px: `[+ Agendar Horário]` (`schedule-new-button`), posicionado logo abaixo do cabeçalho.
3. **Barra Seletora de Data Tátil (`schedule-date-nav`)**:
   - Linha com 3 botões rápidos (`min-h-[44px]`):
     - `[Ontem]` (`schedule-date-prev`)
     - `[Hoje ✓]` (`schedule-date-today`) — selecionado por padrão com cor de marca.
     - `[Amanhã]` (`schedule-date-next`)
   - Campo seletor de data (`schedule-date-picker-input`) para escolher qualquer dia futuro no calendário nativo.
4. **Filtros Rápidos de Status (`schedule-status-filter-tabs`)**:
   - Chips deslizantes horizontais:
     - `[Todos ({total})]` (`schedule-filter-all`)
     - `[📅 Marcados]` (`schedule-filter-scheduled` — inclui `SCHEDULED` e `CONFIRMED`)
     - `[🛠️ No Pátio]` (`schedule-filter-in-attendance` — status `IN_ATTENDANCE`)
     - `[✓ Concluídos]` (`schedule-filter-completed` — status `COMPLETED`)
5. **Lista de Agendamentos do Dia (`schedule-list`)**:
   - Quando vazia: exibe cartão ilustrado com mensagem amigável:
     - Ícone: `📅`
     - Título: *"Nenhum agendamento para este dia"*
     - Subtítulo: *"O pátio está livre. Toque no botão acima para marcar um novo horário."*
   - Quando preenchida: exibe os cards ordenados cronologicamente pelo horário de início (`start_time`).

#### Esquema Textual do Card de Agendamento (`schedule-card-{id}`):
```text
+--------------------------------------------------+
| ⏰ 09:00 - 10:00        [🟢 CONFIRMADO]          | <-- Badge de status
+--------------------------------------------------+
| 🚗 Gol 1.6 Prata (Placa: ABC-1D23)               | <-- Veículo e placa
| 👤 Carlos Silva  |  📞 (11) 98765-4321            |
| 🛠️ Troca de 2 pneus dianteiros + balanceamento   | <-- Serviço solicitado
+--------------------------------------------------+
| [⚡ Abrir OS]    [📲 WhatsApp]    [✏️ Detalhes]   | <-- Grid com gap-3
+--------------------------------------------------+
```

#### Badges Semafóricos de Status:
| Código do Status | Rótulo no Card | Ícone e Cor | Significado Operacional |
| :--- | :--- | :--- | :--- |
| `SCHEDULED` | `Marcado` | 🔵 Azul suave (`bg-blue-50 text-blue-700 border-blue-300`) | Horário reservado pelo cliente. |
| `CONFIRMED` | `Confirmado` | 🟢 Verde claro (`bg-emerald-50 text-emerald-700 border-emerald-300`) | Cliente confirmou presença via WhatsApp. |
| `IN_ATTENDANCE` | `No Pátio / Em Atendimento` | 🟡 Âmbar/Amarelo (`bg-amber-50 text-amber-800 border-amber-300`) | Veículo já deu entrada e virou OS. |
| `COMPLETED` | `Finalizado` | 🟢 Verde escuro (`bg-teal-50 text-teal-800 border-teal-300`) | Serviço da OS concluído e entregue. |
| `CANCELED` | `Cancelado` | ⚪ Cinza (`bg-gray-100 text-gray-700 border-gray-300`) | Agendamento desmarcado com antecedência. |
| `NO_SHOW` | `Não Compareceu` | 🔴 Vermelho (`bg-rose-50 text-rose-700 border-rose-300`) | Cliente faltou ao horário marcado. |

---

### 3.2 Formulário de Novo Agendamento (`/agendamentos/novo`)

Permite agendar um atendimento em menos de 1 minuto, com validação relacional e digitação mínima.

#### Campos do Formulário:
1. **Busca e Seleção de Cliente (`schedule-client-select`)**:
   - Campo com busca instantânea por nome, telefone ou CPF.
   - Lista suspensa com itens largos de 48px.
   - Atalho inline: `[+ Novo Cliente]` caso o cliente ainda não possua cadastro no sistema compartilhado.
2. **Seleção de Veículo (`schedule-vehicle-select`)**:
   - Apresenta exclusivamente os veículos vinculados ao cliente selecionado.
   - Validação relacional: se o operador tentar vincular um veículo que não pertença àquele cliente, o sistema emite alerta imediato (`VEHICLE_CLIENT_MISMATCH`).
   - Opção de agendamento sem veículo imediato (ex.: cliente trará a roda avulsa na mão).
3. **Data do Agendamento (`schedule-date-input`)**:
   - Seletor de data (`min-h-[48px]`), pré-preenchido com a data selecionada na tela principal.
4. **Horário de Início (`schedule-time-input`)**:
   - Grade de chips rápidos de 48px para escolha em 1 toque:
     - `[ 08:00 ]` `[ 09:00 ]` `[ 10:00 ]` `[ 11:00 ]`
     - `[ 13:30 ]` `[ 14:30 ]` `[ 15:30 ]` `[ 16:30 ]`
   - Campo de horário livre para horários específicos (ex.: 08:45).
5. **Duração Estimada (`schedule-duration-select`)**:
   - Chips rápidos de duração:
     - `[ 30 min ]` (conserto simples de pneu, calibragem)
     - `[ 1 hora ]` (troca de 2 pneus, alinhamento)
     - `[ 2 horas ]` (revisão geral, troca de 4 pneus ou suspensão)
6. **Descrição do Serviço / Queixa do Cliente (`schedule-service-description-input`)**:
   - Campo de texto amplo (`min-h-[80px]`): *"Descreva o que o cliente solicitou (ex: Pneu furado esvaziando, barulho na roda dianteira...)"*.
7. **Observações Internas da Oficina (`schedule-notes-input`)**:
   - Campo opcional: *"Avisar caso precise de peça encomendada, cliente quer pagar no Pix, etc."*.
8. **Barra de Ação Inferior (`BottomActionBar`)**:
   - `showBottomNav={false}`.
   - Botão Secundário (48px): `[ Cancelar ]` (`schedule-form-cancel-button`).
   - Botão Primário (56px, cor da marca): `[ Salvar Agendamento ]` (`schedule-form-submit-button`).
   - Espaçamento `gap-3` (12px) entre os botões.

---

### 3.3 Fluxo de Conversão em Ordem de Serviço em 1 Toque

Quando o veículo chega ao pátio da oficina, o operador não precisa redigitar nada.

```mermaid
flowchart TD
    A["Cliente chega no pátio da oficina"] --> B["Operador localiza o card na Agenda (/agendamentos)"]
    B --> C["Toque no botão '⚡ Abrir Ordem de Serviço' (schedule-convert-os-button)"]
    C --> D["Modal de Confirmação Rápida (schedule-convert-confirm-modal)"]
    D --> E["POST /api/v1/units/{unit_id}/schedules/{id}/convert-to-work-order"]
    E --> F["Sistema cria OS com status OPEN herdando Cliente, Veículo e Serviço"]
    F --> G["Agendamento atualiza status para IN_ATTENDANCE e vincula work_order_id"]
    G --> H["Redirecionamento automático para a tela da OS (/ordens-servico/:id)"]
```

#### Modal de Confirmação de Conversão (`schedule-convert-confirm-modal`):
- **Título**: `"Dar Entrada no Veículo e Abrir OS?"`
- **Conteúdo**:
  - *"Cliente: Carlos Silva"*
  - *"Veículo: Gol 1.6 Prata (ABC-1D23)"*
  - *"Serviço: Troca de 2 pneus dianteiros"*
- **Ações Pareadas (`gap-3`)**:
  - `[ Voltar ]` (`schedule-convert-modal-cancel`)
  - `[ ⚡ Confirmar e Iniciar OS ]` (`schedule-convert-modal-confirm`) — área de toque 56px.

---

## 4. Experiência do PWA Final e Modo Offline

Para assegurar confiabilidade no chão de oficina mesmo com oscilações de sinal Wi-Fi ou dados móveis fracos:

### 4.1 Prompt e Banner de Instalação do PWA
1. **No Android (Google Chrome)**:
   - O aplicativo monitora o evento `beforeinstallprompt`.
   - Na tela inicial (`Home`), se o aplicativo estiver sendo executado em aba comum do navegador (e não em tela cheia standalone), exibe um cartão de destaque (`pwa-install-banner`):
     - Ícone: `📲`
     - Título: *"Instale o Sistema na Tela do Celular"*
     - Descrição: *"Acesso rápido em 1 toque, tela cheia e mais rápido para a oficina."*
     - Botão de ação (56px): `[ Instalar Aplicativo ]` (`pwa-install-button`).
   - Quando o usuário instala, o banner desaparece automaticamente (`display-mode: standalone`).
2. **No iOS (Safari)**:
   - Se o navegador for Safari iOS e não estiver em standalone, o botão exibe o modal explicativo com os 2 passos do sistema operacional:
     - Passso 1: *"Toque no ícone Compartilhar [⬆️] na barra inferior do Safari."*
     - Passo 2: *"Role e toque em 'Adicionar à Tela de Início' [➕]."*

### 4.2 Indicador Visual Gracioso de Conectividade (`OfflineIndicator`)
- Quando a conexão de internet cai no pátio ou galpão:
  - Uma barra sutil de alerta âmbar (`bg-amber-500 text-white font-bold text-xs py-2 px-3 text-center shadow-md`) surge fixada logo abaixo do cabeçalho (`offline-indicator-banner`):
    - `⚠️ Você está sem internet. O sistema continuará exibindo as telas carregadas.`
- Quando a conexão é restabelecida:
  - A barra se transforma em um toast verde transitório (`bg-emerald-600 text-white`) por 3 segundos:
    - `✓ Conexão com a internet restabelecida.`

### 4.3 Política de Armazenamento e Cache Seguro (DEC-010):
- **Cache Local de Assets (`StaleWhileRevalidate`)**: HTML Shell, ícones SVG, scripts bundle JS, CSS compilado e fontes monoespaçadas.
- **Rede Estrita (`NetworkOnly`)**: Todas as chamadas para `/api/*` (especialmente relatórios de lucro, fechamentos de caixa, credenciais e dados cadastrais) **nunca** são cacheadas em disco desprotegido, garantindo confidencialidade absoluta.

---

## 5. Modelos Oficiais de Lembretes no WhatsApp (`scheduling`)

Os modelos a seguir seguem as diretrizes de [textos-whatsapp.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/textos-whatsapp.md) e são disparados via deep link nativo `https://wa.me/55...`.

### Modelo 5.1 — Confirmação Imediata do Agendamento
- **Gatilho**: Ao salvar o agendamento ou tocar em `[📲 WhatsApp > Confirmar Horário]` no card.
- **Texto**:
```text
Olá, {NOME_CLIENTE}! Aqui é da {NOME_UNIDADE}. 👋
Seu horário foi agendado com sucesso para o veículo {VEICULO} ({PLACA}):

📅 *Data:* {DATA_AGENDAMENTO} às {HORARIO_INICIO}
🛠️ *Serviço previsto:* {SERVICO_DESCRICAO}

📍 Endereço: {ENDERECO_UNIDADE}
Nos avise por aqui caso precise reagendar ou tenha alguma dúvida. Até breve!
```

### Modelo 5.2 — Lembrete de Comparecimento (Véspera ou Dia do Serviço)
- **Gatilho**: No dia do agendamento, ao tocar em `[📲 WhatsApp > Enviar Lembrete]`.
- **Texto**:
```text
Olá, {NOME_CLIENTE}! Lembrando do seu agendamento hoje na {NOME_UNIDADE}:

⏰ *Horário marcado:* {HORARIO_INICIO}
🚗 *Veículo:* {VEICULO} ({PLACA})
🛠️ *Serviço:* {SERVICO_DESCRICAO}

Nossa equipe e o elevador já estão reservados para recebê-lo. Te aguardamos! 🔧
```

---

## 6. Catálogo Canônico de Seletores `data-testid` (Fase 5)

Este catálogo define os seletores para o contrato de testes Vitest e suíte Playwright E2E (`tests/e2e/specs/09-scheduling-pwa.spec.ts`).

| Seletor `data-testid` | Componente / Elemento | Tipo | Descrição |
| :--- | :--- | :---: | :--- |
| `schedule-new-button` | Tela `/agendamentos` | Botão | Abre o formulário de novo agendamento |
| `schedule-date-prev` | Navegação de data | Botão | Volta a visualização para o dia anterior |
| `schedule-date-today` | Navegação de data | Botão | Fixa a visualização na data de hoje |
| `schedule-date-next` | Navegação de data | Botão | Avança a visualização para o próximo dia |
| `schedule-date-picker-input` | Navegação de data | Input | Seletor nativo de calendário |
| `schedule-filter-all` | Filtro de status | Aba/Chip | Exibe todos os agendamentos da data |
| `schedule-filter-scheduled` | Filtro de status | Aba/Chip | Filtra agendamentos marcados/confirmados |
| `schedule-filter-in-attendance` | Filtro de status | Aba/Chip | Filtra agendamentos em atendimento |
| `schedule-filter-completed` | Filtro de status | Aba/Chip | Filtra agendamentos concluídos |
| `schedule-list` | Container da lista | Div | Lista que agrupa os cards de agendamento |
| `schedule-empty-state` | Estado vazio | Div | Mensagem e ilustração quando não há horários |
| `schedule-card` | Card individual | Div | Card com dados do horário agendado |
| `schedule-card-time` | Card individual | Span | Horário do atendimento (ex: 09:00 - 10:00) |
| `schedule-card-status` | Card individual | Span/Badge | Badge com o status colorido do agendamento |
| `schedule-card-client` | Card individual | Span | Nome e telefone do cliente |
| `schedule-card-vehicle` | Card individual | Span | Placa e modelo do veículo |
| `schedule-card-service` | Card individual | P | Descrição do serviço solicitado |
| `schedule-convert-os-button` | Card individual | Botão | Dispara o fluxo de conversão em Ordem de Serviço |
| `schedule-whatsapp-button` | Card individual | Botão | Abre link nativo wa.me com lembrete formatado |
| `schedule-edit-button` | Card individual | Botão | Abre a tela de edição do agendamento |
| `schedule-convert-confirm-modal` | Modal | Div | Modal de confirmação da conversão em OS |
| `schedule-convert-modal-cancel` | Modal | Botão | Cancela o modal de conversão |
| `schedule-convert-modal-confirm` | Modal | Botão | Confirma a abertura imediata da OS |
| `schedule-client-select` | Formulário `/agendamentos/novo` | Select/Input | Campo de busca/seleção de cliente |
| `schedule-vehicle-select` | Formulário `/agendamentos/novo` | Select | Seleção de veículo vinculado ao cliente |
| `schedule-date-input` | Formulário `/agendamentos/novo` | Input | Data marcada para o atendimento |
| `schedule-time-input` | Formulário `/agendamentos/novo` | Input | Horário marcado de início |
| `schedule-time-chip-0800` | Formulário `/agendamentos/novo` | Botão | Chip rápido de horário 08:00 |
| `schedule-time-chip-0900` | Formulário `/agendamentos/novo` | Botão | Chip rápido de horário 09:00 |
| `schedule-time-chip-1000` | Formulário `/agendamentos/novo` | Botão | Chip rápido de horário 10:00 |
| `schedule-time-chip-1400` | Formulário `/agendamentos/novo` | Botão | Chip rápido de horário 14:00 |
| `schedule-duration-select` | Formulário `/agendamentos/novo` | Select | Duração estimada (30 min, 1h, 2h) |
| `schedule-service-description-input` | Formulário `/agendamentos/novo` | Textarea | Descrição do serviço solicitado |
| `schedule-notes-input` | Formulário `/agendamentos/novo` | Textarea | Observações operacionais da oficina |
| `schedule-form-cancel-button` | Barra de ação (56px) | Botão | Cancela e retorna à agenda |
| `schedule-form-submit-button` | Barra de ação (56px) | Botão | Salva o novo agendamento |
| `schedule-mismatch-alert` | Alerta de validação | Div | Alerta se veículo não pertencer ao cliente |
| `pwa-install-banner` | Banner Home PWA | Div | Cartão para instalação standalone no celular |
| `pwa-install-button` | Banner Home PWA | Botão | Dispara o prompt nativo de instalação |
| `pwa-ios-instructions-modal` | Modal PWA iOS | Div | Instruções de instalação para iPhone (Safari) |
| `offline-indicator-banner` | Alerta de conectividade | Div | Barra âmbar indicando desconexão de internet |
| `online-restored-toast` | Alerta de conectividade | Div | Toast verde indicando conexão restabelecida |

---

## 7. Critérios de Aceite para a Fase 5 (UX)

1. **Aderência Ergonômica Mobile `360x800`**:
   - Zero sobreposição de barras inferiores: a tela `/agendamentos` usa apenas `BottomNav`, enquanto formulários usam apenas `BottomActionBar` (56px).
   - Espaçamento de segurança `gap-3` (12px) respeitado em todos os pares de botões.
   - Touch targets mínimos de 48px para botões secundários e 56px para botões principais.
2. **Conversão de OS Ágil**:
   - Conversão do agendamento em OS executada em 1 único toque a partir do card.
3. **Resiliência e Identificação de Conectividade**:
   - Indicação visual imediata de estado offline sem travar a navegação do operador.
4. **Catálogo de Testes**:
   - Todos os 42 seletores acima mapeados e disponibilizados para Frontend, Backend e Testes.
