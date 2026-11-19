# Modelos de Mensagens para WhatsApp (`textos-whatsapp.md`)

Este documento padroniza todos os textos, modelos e deep links para comunicação com clientes via WhatsApp, conforme especificado no papel [docs/06-ux-ui.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/06-ux-ui.md) e na decisão [DEC-008](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md).

---

## 1. Princípios de Redação e Ergonomia

1. **Tom de Voz da Oficina Real**:
   - Direto, respeitoso, sem burocracia nem termos corporativos excessivos.
   - Linguagem clara para quem lê na rua ou no trabalho.
2. **Identificação Imediata**:
   - Sempre informa o nome da oficina/unidade, o veículo e a placa no primeiro parágrafo.
3. **Valores Claros e Sem Pegadinhas**:
   - Destaque em negrito para valores totais (`*R$ 380,00*`) e chave Pix para pagamento ágil.
4. **Sem Custos de Gateway (Deep Link Nativo)**:
   - Disparo 100% gratuito e direto pelo dispositivo do atendente/dono via link universal `wa.me`:
     ```text
     https://wa.me/55{DDD}{TELEFONE}?text={MENSAGEM_CODIFICADA_URI}
     ```
5. **Fallback de Usabilidade**:
   - Se o navegador ou bloqueador de pop-ups impedir a abertura do aplicativo, a interface sempre oferece o botão auxiliar **`📋 Copiar Mensagem`** (`data-testid="whatsapp-copy-text-button"`).

---

## 2. Catálogo Oficial de Modelos

### Modelo 1 — Aprovação de Orçamento (Fase 3 — `quotes`)
- **Gatilho**: Atendente clica em `📲 Enviar no WhatsApp` no orçamento.
- **Objetivo**: Apresentar os serviços e peças com clareza para que o cliente aprove respondendo "Aprovado" ou "Pode fazer".
- **Modelo de Texto**:
```text
Olá, {NOME_CLIENTE}! Aqui é da {NOME_UNIDADE}. 👋
Preparamos o orçamento para o seu veículo {VEICULO} ({PLACA}):

📋 *Orçamento #{NUMERO_ORCAMENTO}*
{LISTA_ITENS_E_VALORES}

💰 *Valor Total: R$ {VALOR_TOTAL}*
⏳ Válido até: {DATA_VALIDADE}

Podemos iniciar o serviço? Basta nos responder por aqui!
```
- **Exemplo Real Preenchido**:
```text
Olá, Carlos! Aqui é da Borracharia e Mecânica São José. 👋
Preparamos o orçamento para o seu veículo Gol Prata (ABC-1234):

📋 *Orçamento #ORC-0012*
• Troca de 2 Pneus 175/70 R14: R$ 560,00
• Alinhamento e Balanceamento: R$ 80,00
• Conserto de Roda: R$ 40,00

💰 *Valor Total: R$ 680,00*
⏳ Válido até: 20/11/2026

Podemos iniciar o serviço? Basta nos responder por aqui!
```

---

### Modelo 2 — Notificação de Veículo Pronto para Retirada (Fase 3 — `work_orders`)
- **Gatilho**: Ao concluir a OS (`COMPLETED`) ou clicar em `📲 Avisar Cliente no WhatsApp`.
- **Objetivo**: Informar que o veículo já está finalizado, conferir valor final e facilitar o pagamento via chave Pix.
- **Modelo de Texto**:
```text
Olá, {NOME_CLIENTE}! Aqui é da {NOME_UNIDADE}. 🚗✨
O serviço no seu {VEICULO} ({PLACA}) já foi finalizado e o veículo está pronto para retirada!

🛠️ *Ordem de Serviço #{NUMERO_OS}*
💰 *Valor Total: R$ {VALOR_TOTAL}*

{CHAVE_PIX_BLOCO}
Pode vir retirar quando quiser. Qualquer dúvida estamos à disposição!
```
- **Exemplo Real Preenchido (com Pix)**:
```text
Olá, Carlos! Aqui é da Borracharia e Mecânica São José. 🚗✨
O serviço no seu Gol Prata (ABC-1234) já foi finalizado e o veículo está pronto para retirada!

🛠️ *Ordem de Serviço #OS-0042*
💰 *Valor Total: R$ 680,00*

💳 Chave Pix para pagamento:
11999998888 (CNPJ/Celular)
Borracharia São José Ltda

Pode vir retirar quando quiser. Qualquer dúvida estamos à disposição!
```

---

### Modelo 3 — Atualização de Aguardando Peças (Fase 3 — `work_orders`)
- **Gatilho**: Atendente coloca a OS no status `WAITING_PARTS` e opta por avisar o cliente da previsão.
- **Objetivo**: Transparência no prazo e redução da ansiedade do cliente.
- **Modelo de Texto**:
```text
Olá, {NOME_CLIENTE}! Passando para atualizar sobre seu {VEICULO} ({PLACA}) na {NOME_UNIDADE}.
Estamos aguardando a chegada das peças para concluir o serviço com total garantia e qualidade.

Assim que as peças forem instaladas e o veículo estiver pronto, te avisamos por aqui! 🛠️
```

---

### Modelo 4 — Lembrete Amigável de Pagamento / Fiado (Fase 4 — `payments`)
- **Gatilho**: Consulta de saldos a receber na tela de Fiado/Pagamentos.
- **Objetivo**: Cobrança respeitosa, amigável e direta, com chave Pix.
- **Modelo de Texto**:
```text
Olá, {NOME_CLIENTE}! Tudo bem? Aqui é da {NOME_UNIDADE}.
Passando apenas para te lembrar do saldo pendente referente ao serviço no seu {VEICULO} ({PLACA}):

📋 *Referência: OS #{NUMERO_OS}*
💰 *Saldo em Aberto: R$ {VALOR_PENDENTE}*

💳 Para sua comodidade, você pode pagar via Pix:
{CHAVE_PIX}

Se já realizou o pagamento, por favor desconsidere esta mensagem. Obrigado pela preferência! 👍
```

---

### Modelo 5 — Confirmação de Horário Agendado (Fase 5 — `scheduling`)
- **Gatilho**: Ao registrar um agendamento ou tocar em `[📲 WhatsApp > Confirmar Horário]` no card.
- **Objetivo**: Confirmar data, horário e serviço para o cliente e indicar localização da oficina.
- **Modelo de Texto**:
```text
Olá, {NOME_CLIENTE}! Aqui é da {NOME_UNIDADE}. 👋
Seu horário foi agendado com sucesso para o veículo {VEICULO} ({PLACA}):

📅 *Data:* {DATA_AGENDAMENTO} às {HORARIO_INICIO}
🛠️ *Serviço previsto:* {SERVICO_DESCRICAO}

📍 Endereço: {ENDERECO_UNIDADE}
Nos avise por aqui caso precise reagendar ou tenha alguma dúvida. Até breve!
```

---

### Modelo 6 — Lembrete de Comparecimento de Agendamento (Fase 5 — `scheduling`)
- **Gatilho**: No dia do agendamento ou véspera, ao tocar em `[📲 WhatsApp > Enviar Lembrete]`.
- **Objetivo**: Reduzir a taxa de "não comparecimento" (`NO_SHOW`) e organizar o pátio.
- **Modelo de Texto**:
```text
Olá, {NOME_CLIENTE}! Lembrando do seu agendamento hoje na {NOME_UNIDADE}:

⏰ *Horário marcado:* {HORARIO_INICIO}
🚗 *Veículo:* {VEICULO} ({PLACA})
🛠️ *Serviço:* {SERVICO_DESCRICAO}

Nossa equipe e o elevador já estão reservados para recebê-lo. Te aguardamos! 🔧
```

---

## 3. Especificação dos Atributos `data-testid` da Modal de WhatsApp

Conforme acordado com a equipe de Frontend e Testes:

| Elemento | `data-testid` | Descrição |
| :--- | :--- | :--- |
| **Modal Container** | `whatsapp-send-modal` | Caixa de diálogo sobreposta ao clicar no botão de WhatsApp |
| **Prévia do Texto** | `whatsapp-message-preview` | Área de texto rolável contendo a mensagem preenchida |
| **Botão Disparar** | `whatsapp-open-link-button` | Botão verde `>= 48px` que abre o `https://wa.me/...` em nova aba |
| **Botão Copiar** | `whatsapp-copy-text-button` | Botão secundário de 48px que copia o texto para a área de transferência |
| **Botão Fechar** | `whatsapp-modal-close-button` | Botão ou toque fora para descartar a modal sem ação |
| **Feedback de Cópia** | `whatsapp-copy-success-toast` | Toast/Aviso: *"Mensagem copiada com sucesso!"* |

---

## 4. Parâmetros e Variáveis de Substituição

| Marcador | Origem dos Dados | Exemplo de Saída |
| :--- | :--- | :--- |
| `{NOME_CLIENTE}` | `clients.name` (apenas primeiro nome para proximidade) | `Carlos` |
| `{NOME_UNIDADE}` | `units.name` | `Borracharia São José` |
| `{VEICULO}` | `vehicles.model` + `vehicles.color` | `Gol Prata` |
| `{PLACA}` | `vehicles.plate` formatada | `ABC-1234` ou `BRA2E19` |
| `{NUMERO_ORCAMENTO}` | `quotes.number` | `ORC-0012` |
| `{NUMERO_OS}` | `work_orders.number` | `OS-0042` |
| `{VALOR_TOTAL}` | `total_amount` formatado em BRL | `680,00` |
| `{DATA_VALIDADE}` | `quotes.valid_until` em DD/MM/AAAA | `20/11/2026` |
| `{CHAVE_PIX_BLOCO}` | Configuração de unidade (`pix_key`) | Bloco com chave e nome do titular |
