# Especificação de Fluxos do Módulo Nota Fiscal (`fiscal-nota-fiscal.md`)

- **Papel:** UX/UI Designer (`ux`)
- **Fase do Projeto:** Fase 6 (Módulo Nota Fiscal — `fiscal`)
- **Tarefas Relacionadas:** [T-032](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-032-ux-fluxos-modulo-nota-fiscal.md), `T-031`, `T-033`, `T-034`, `T-035`, `T-037`, `T-038`
- **Alinhamento Técnico:** [docs/fiscal/PLANO.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/fiscal/PLANO.md), [DEC-002](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-002), [DEC-005](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-005), [DEC-006](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/DECISOES.md#dec-006), `DEC-011`
- **Viewport de Referência:** Mobile Android `360x800` (dispositivo de chão de oficina) e iPhone `390x844`
- **Persona Central:** Dono da Borracharia (baixa familiaridade com celular, mãos com graxa, sol intenso, pressa no atendimento) e Dono da Mecânica de Motos / Funcionários (emissão manual e consulta de notas).

---

## 1. Visão Geral e Princípios Ergonômicos da Fase 6

O módulo **`fiscal` (Nota Fiscal)** nasce **100% implementado, porém DESLIGADO por padrão nas duas unidades** (`borracharia` e `mecanica_motos`). Enquanto estiver desligado, o restante do sistema funciona exatamente igual e nenhum campo fiscal ou botão de nota aparece para o operador.

### Regras Inegociáveis de Design e Segurança na Interface
1. **Alto Contraste Sob Sol e Tipografia Grande (`design-system.md`)**:
   - Texto base mínimo **`18px` (`text-base`)** em descrições, listas, resumos e mensagens.
   - Menor texto permitido em selos, dicas e auxiliares: **`16px` (`text-xs-safe`)** — **proibido** usar `text-xs`, `text-sm` ou fontes abaixo de `16px`.
   - Áreas de toque de no mínimo **`48px`** (`min-h-[48px]`) para botões secundários, filtros, chips e alternadores; **`56px`** (`min-h-[56px]`) para botões principais (`BottomActionBar`, modais) e campos de entrada.
   - Espaçamento protetivo mínimo de **`12px` (`gap-3`)** entre qualquer par de botões ou chips clicáveis.
2. **Regra da Barra Única (`DEC-006` / `DEC-008`)**:
   - Tela-raiz **`/notas-fiscais`**: exibe **exclusivamente a `BottomNav`** (`showBottomNav={true}`), sem `BottomActionBar` empilhada.
   - Telas de configuração e detalhe/subfluxo (**`/configuracoes/fiscal`** e **`/notas-fiscais/:id`**): ocultam a `BottomNav` (`showBottomNav={false}`) e utilizam a **`BottomActionBar`** de `56px` (ou botão de fechar/voltar) ao alcance do polegar.
3. **Linguagem Simples de Oficina (`pt-BR`)**:
   - Traduzir termos fiscais sem perder a exatidão:
     - *Homologação* → **"Homologação (Testes — sem valor fiscal)"**
     - *Produção* → **"Produção (Valendo na Receita/Prefeitura)"**
     - *NFS-e* → **"NFS-e (Serviços / Mão de obra)"**
     - *NFC-e* → **"NFC-e (Cupom ao Consumidor / Balcão)"**
     - *NF-e* → **"NF-e (Nota de Produto Completa)"**
   - Explicar em 1 frase simples abaixo dos campos fiscais (`NCM`, `CFOP`, `CEST`, `Código de Serviço`) o que são e lembrar de confirmar com o contador em caso de dúvida. Nunca presumir alíquotas ou regime tributário.
4. **Cor Nunca Anda Sozinha**:
   - Todos os badges de status (`Processando`, `Autorizada`, `Rejeitada`, `Cancelada`) e indicadores de prontidão (`Pronto para ligar` / `Faltam dados`) combinam **Cor de alto contraste + Ícone + Texto explícito**.
5. **Proteção Contra Erros Irreversíveis e Duplo Toque**:
   - **Ambiente começa SEMPRE em Homologação**: trocar para **Produção** exige um modal de confirmação explícita exclusivo do Dono (`OWNER`) com ciência clara do impacto legal/tributário.
   - **Emissão 100% Manual**: nunca emitir nota automaticamente ao concluir OS.
   - **Proteção contra duplo toque**: todo botão de emissão, reenvio, salvamento e cancelamento entra imediatamente em `isLoading` (`disabled = true`) no primeiro toque.
   - **Sem exposição de segredos**: certificado A1 (`.pfx`/`.p12`), senha do certificado, chaves/tokens do provedor e código CSC nunca retornam em texto claro pela API nem aparecem preenchidos na tela — exibir apenas selo `[🔒 Salvo com segurança]`.

---

## 2. Mapa de Telas, Rotas e Permissões

| Rota / Local | Descrição | Barra na Base | Quem Acessa | Quando Fica Visível |
|---|---|---|---|---|
| `/configuracoes` (`SettingsHomePage`) | Cartão `"🏛️ Nota Fiscal da Unidade"` | `BottomNav` (`showBottomNav={true}`) | **Somente `OWNER`** | **Sempre** para Dono (permite configurar antes de ligar o módulo) |
| `/configuracoes/modulos` (`ModulesSettingsPage`) | Cartão do módulo `fiscal` com validação de prontidão e atalho de configuração | `BottomNav` (`showBottomNav={true}`) | **Somente `OWNER`** | **Sempre** para Dono |
| `/configuracoes/fiscal` | Configuração fiscal por unidade (emitente, séries, A1, credenciais, ambiente) | `BottomActionBar` (`56px`, `showBottomNav={false}`) | **Somente `OWNER`** (`EMPLOYEE` recebe `403` `ForbiddenScreen`) | **Sempre** para Dono (mesmo com `fiscal` desligado) |
| `/ordens-servico/:id` (`WorkOrderDetailPage`) | Seção e botão manual **"Emitir Nota"** + modal de escolha de tipo e separação de itens | `BottomActionBar` existente (`showBottomNav={false}`) | `OWNER` e `EMPLOYEE` | **SOMENTE quando `fiscal` estiver LIGADO na unidade** |
| `/estoque/produtos/novo`, `/:id/editar`, `/:id` | Seção fiscal do produto (`NCM`, `CFOP`, `CEST`) | Formulário/Detalhe existente | `OWNER` (editar) / `OWNER` e `EMPLOYEE` (ver detalhe) | **SOMENTE quando `fiscal` estiver LIGADO na unidade** |
| Modal de item de OS (`work-order-item-modal`) | Campo opcional `"Código do Serviço (NFS-e)"` para item `SERVICE` | Modal | `OWNER` e `EMPLOYEE` | **SOMENTE quando `fiscal` estiver LIGADO na unidade** |
| `/notas-fiscais` | Lista de notas fiscais da unidade, filtros, PDF/XML, reenvio, cancelamento e histórico | **`BottomNav`** (`showBottomNav={true}`) | `OWNER` e `EMPLOYEE` | **SOMENTE quando `fiscal` estiver LIGADO na unidade** (`403` se desligado) |
| `/notas-fiscais/:id` (ou modal de detalhe/histórico) | Detalhe completo da nota, chave de acesso e histórico de tentativas/erros | `BottomActionBar` (`56px`, `showBottomNav={false}`) | `OWNER` e `EMPLOYEE` | **SOMENTE quando `fiscal` estiver LIGADO na unidade** |

---

## 3. Verificação da Regra dos "Máximo 3 Passos"

| Tarefa Comum | Passo 1 | Passo 2 | Passo 3 |
|---|---|---|---|
| **Emitir Nota Fiscal de uma OS** | Abrir a OS em `Ordens de Serviço` (ou logo após concluir) e tocar em **`"🏛️ Emitir Nota"`** | Escolher o tipo (**NFS-e**, **NFC-e** ou **NF-e**) conferindo os itens já separados | Tocar em **`"Emitir Nota Agora"`** *(concluído em 3 passos)* |
| **Baixar PDF ou XML de uma nota** | Tocar em **`"🏛️ Nota Fiscal"`** na Home (`/notas-fiscais`) | Tocar em **`"📄 Baixar PDF"`** ou **`"📋 Baixar XML"`** no cartão da nota | *(Concluído em 2 passos)* |
| **Configurar Nota Fiscal para ligar o módulo** | Em `Ajustes > Módulos`, tocar em **`"⚙️ Configurar Nota Fiscal agora"`** (ou via `Ajustes > Nota Fiscal`) | Preencher CNPJ, regime, endereço, séries, certificado A1 + senha e credenciais | Tocar em **`"Salvar Configuração Fiscal"`** *(concluído em 3 passos)* |

---

## 4. Especificação Detalhada das Telas e Fluxos

### 4.1 Ponto de Entrada em Ajustes (`/configuracoes`) e Módulos (`/configuracoes/modulos`)

#### A) Em `Ajustes (/configuracoes)` (`SettingsHomePage` — somente `OWNER`)
Adicionar um terceiro cartão grande (`min-h-[76px]`, mesma hierarquia visual de `Módulos da Unidade` e `Funcionários e Donos`), visível **mesmo com `fiscal` desligado**:
```text
+------------------------------------+
| 🏛️  Nota Fiscal da Unidade     [›] | <-- data-testid="settings-link-fiscal"
|     CNPJ, certificado A1, séries e |
|     ambiente de testes/produção    |
+------------------------------------+
```

#### B) Em `Ajustes > Módulos (/configuracoes/modulos)` (`ModulesSettingsPage` — somente `OWNER`)
1. O módulo `fiscal` (`Nota Fiscal`) aparece inicialmente como **`[○ DESLIGADO]`** nas duas unidades (`Borracharia` e `Mecânica de Motos`), com:
   - Selo `[🔒 Exige configuração fiscal]`
   - Linha de dependências: `Precisa de: Estoque, Ordens de Serviço`
2. **Tentativa de ligar `fiscal` com configuração incompleta (`409 FISCAL_CONFIG_INCOMPLETE`)**:
   - Ao tocar em `"Ligar módulo"` (`module-toggle-fiscal`), o backend valida a configuração da unidade e retorna `409` com lista/mensagem do que falta.
   - A tela exibe o banner de conflito (`module-conflict-banner`) com mensagem clara em português:
     > `"Não é possível ligar Nota Fiscal ainda. Preencha os dados fiscais e o certificado A1 desta unidade antes de ativar."`
   - Logo abaixo da mensagem (ou dentro do cartão do módulo `fiscal`), exibir o botão de atalho largo (`min-h-[48px]`):
     - **`[ ⚙️ Configurar Nota Fiscal agora ]`** (`data-testid="module-fiscal-configure-shortcut"`), que navega diretamente para `/configuracoes/fiscal` mantendo a unidade ativa!
3. **Tentativa de ligar `fiscal` com dependência desligada (`409 MODULE_DEPENDENCY_DISABLED`)**:
   - Se `Estoque` ou `Ordens de Serviço` estiver desligado na unidade, exibe o aviso padrão em `module-conflict-banner`:
     > `"Para ligar Nota Fiscal, ligue primeiro: Estoque, Ordens de Serviço."`
4. **Sucesso ao ligar (`200 OK`)**:
   - Toast verde: `✓ Módulo "Nota Fiscal" ligado na unidade <Nome da Unidade>.`
   - O cartão muda para `[● LIGADO]` e imediatamente passam a aparecer: atalho `🏛️ Nota Fiscal` na Home, botão `"Emitir Nota"` na OS e campos fiscais em Produtos/Serviços.

---

### 4.2 Tela: Configurações > Nota Fiscal (`/configuracoes/fiscal`) — Exclusiva `OWNER`

Esta tela permite configurar separadamente cada unidade (`Borracharia` e `Mecânica de Motos`), pois cada negócio atua como emitente próprio. Se um `EMPLOYEE` acessar esta URL, renderizar `ForbiddenScreen` (`reason="owner_only"`).

#### Layout Mobile (`360px` — `showBottomNav={false}`, `BottomActionBar` 56px)
```text
+------------------------------------+
| [← Voltar]  Configurar Nota Fiscal |
+------------------------------------+
| Configurar qual unidade?           |
| [🛞 BORRACHARIA ✓] [🏍️ MOTOS    ] | <-- 48px altura, gap-3
|                                    |
| +--------------------------------+ |
| | ⚠️ FALTAM DADOS PARA LIGAR     | | <-- Indicador de prontidão
| | Preencha para poder ativar:    | |     (ou ✓ PRONTO PARA LIGAR)
| | • CNPJ da unidade              | |
| | • Certificado digital A1       | |
| | • Senha do certificado         | |
| +--------------------------------+ |
|                                    |
| 1. DADOS DA EMPRESA (EMITENTE)     |
| CNPJ da unidade *                  |
| [ 00.000.000/0001-00             ] | <-- 56px, inputMode="numeric"
| Razão Social (Nome na Receita) *   |
| [ Borracharia Exemplo LTDA       ] |
| Nome Fantasia (opcional)           |
| [ Borracharia do Pátio           ] |
| Regime Tributário *                |
| [ Simples ✓ ] [ MEI ]              | <-- Chips 56px, gap-3
| [ Simples Exc.] [ Lucro Pres. ]    |
| [ Lucro Real ]                     |
| Inscrição Estadual (IE)            |
| [ 123456789012 ] [ Isento de IE ]  |
| Inscrição Municipal (IM)           |
| [ 98765432 ]                       |
| Endereço fiscal (CEP, Rua, Nº...)  |
| ...                                |
|                                    |
| 2. NOTAS EMITIDAS E NUMERAÇÃO      |
| [✓] Emitir NFS-e (Serviços)        |
| Série [ 1 ]   Próximo Nº [ 1 ]     |
| [✓] Emitir NFC-e (Consumidor)      |
| Série [ 1 ]   Próximo Nº [ 1 ]     |
| [ ] Emitir NF-e (Produtos)         |
| Série [ 1 ]   Próximo Nº [ 1 ]     |
| Padrões opcionais (NCM/CFOP/ISS)   |
|                                    |
| 3. CERTIFICADO DIGITAL A1 (.pfx)   |
| Status: [⚠️ Nenhum certificado]    |
| [ 📎 Escolher arquivo .pfx / .p12 ]| <-- 56px
| Senha do Certificado A1 *          |
| [ ••••••••          ] [ Mostrar ]  | <-- 56px + botão 48px
| [ 🔒 Enviar Certificado A1 ]       | <-- Envia p/ POST /config/certificate
|                                    |
| 4. PROVEDOR FISCAL E CREDENCIAIS   |
| Provedor ativo: Simulador (fake)   |
| ID da Conta / Chave / Segredo      |
| [ ••••••••••••      ] [ Mostrar ]  |
|                                    |
| 5. AMBIENTE DE EMISSÃO             |
| Começa sempre em Homologação!      |
| +---------------+ +--------------+ |
| | 🧪 Homologação| | 🏛️ Produção  | | <-- 64px, gap-3
| |   (Testes) ✓  | |   (Valendo)  | |     Produção abre modal!
| +---------------+ +--------------+ |
+------------------------------------+
| +--------------------------------+ |
| |    Salvar Configuração Fiscal  | | <-- BottomActionBar 56px
| +--------------------------------+ |
+------------------------------------+
```

#### Regras Detalhadas dos Blocos de `/configuracoes/fiscal`
1. **Seletor de Unidade no Topo (`fiscal-config-unit-switch-borracharia` / `fiscal-config-unit-switch-mecanica_motos`)**:
   - Alterna a unidade sendo configurada e recarrega a configuração daquela unidade (`GET /api/v1/units/{unit_id}/fiscal/config`).
   - Deixa explícito que Borracharia e Mecânica de Motos têm cadastros fiscais independentes.
2. **Indicador Visual de Prontidão (`fiscal-config-readiness-banner`)**:
   - **Estado Incompleto (`is_complete === false`)**:
     - Fundo âmbar `#FEF3C7`, borda `2px` `#B45309`, texto `#78350F`.
     - Selo: **`⚠️ Faltam dados`** (`fiscal-config-readiness-status`).
     - Checklist explícita (`fiscal-config-missing-list`) mostrando exatamente quais itens faltam a partir de `missing_fields` (ex.: `CNPJ`, `Razão Social`, `Regime Tributário`, `Inscrição Estadual (para NFC-e/NF-e)`, `Inscrição Municipal (para NFS-e)`, `Endereço completo com Código IBGE`, `Pelo menos 1 tipo de nota habilitado com Série e Próximo Número`, `Certificado A1`, `Senha do Certificado`, `Credenciais do Provedor` quando provedor real).
   - **Estado Completo (`is_complete === true`)**:
     - Fundo verde `#DCFCE7`, borda `2px` `#15803D`, texto `#14532D`.
     - Selo: **`✓ Pronto para ligar`** (`fiscal-config-readiness-status`).
     - Se o módulo `fiscal` ainda estiver desligado nesta unidade, exibe botão secundário de `48px`: **`"🧩 Ir para Módulos e Ligar"`** (`fiscal-config-go-modules-button`), levando para `/configuracoes/modulos`.
3. **Campos do Emitente (salvos via `PUT /api/v1/units/{unit_id}/fiscal/config`)**:
   - **CNPJ** (`fiscal-config-cnpj-input`): obrigatório, `inputMode="numeric"`, aceita e formata `00.000.000/0000-00` (envia apenas 14 dígitos).
   - **Razão Social** (`fiscal-config-legal-name-input`): obrigatório.
   - **Nome Fantasia** (`fiscal-config-trade-name-input`): opcional.
   - **Regime Tributário**: botões grandes em grade `2x2` / lista (`min-h-[56px]`, `gap-3`), com marcador `✓` no selecionado — **sem pré-selecionar resposta presumida do contador**:
     - `Simples Nacional` (`fiscal-config-regime-SIMPLES_NACIONAL`)
     - `MEI` (`fiscal-config-regime-MEI`)
     - `Simples (Excesso Sublimite)` (`fiscal-config-regime-SIMPLES_EXCESSO`)
     - `Lucro Presumido` (`fiscal-config-regime-LUCRO_PRESUMIDO`)
     - `Lucro Real` (`fiscal-config-regime-LUCRO_REAL`)
   - **Inscrição Estadual (IE)** (`fiscal-config-ie-input`) + botão/toggle **`"Isento de IE"`** (`fiscal-config-ie-exempt-toggle`, `min-h-[48px]`): quando marcado `Isento`, preenche/normaliza `"ISENTO"` ou desabilita edição manual conforme regra da SEFAZ. Obrigatória quando `NFC-e` ou `NF-e` estiver ativa.
   - **Inscrição Municipal (IM)** (`fiscal-config-im-input`): obrigatória quando `NFS-e` estiver habilitada.
   - **Endereço Fiscal do Emitente** (obrigatório para XML de NFS-e, NFC-e e NF-e):
     - `CEP` (`fiscal-config-cep-input`, `inputMode="numeric"`, 8 dígitos)
     - `Logradouro / Rua` (`fiscal-config-street-input`)
     - `Número` (`fiscal-config-number-input`)
     - `Complemento` (`fiscal-config-complement-input`, opcional)
     - `Bairro` (`fiscal-config-neighborhood-input`)
     - `Cidade` (`fiscal-config-city-input`)
     - `UF` (`fiscal-config-state-input`, 2 letras maiúsculas)
     - `Código IBGE do Município` (`fiscal-config-ibge-input`, 7 dígitos, `inputMode="numeric"`, dica `"7 dígitos — seu contador informa"`)
4. **Série, Numeração e Padrões Fiscais por Unidade**:
   - Bloco para cada um dos 3 tipos (`NFS-e`, `NFC-e`, `NF-e`), cada qual com botão grande (`min-h-[48px]`) para ativar/desativar na unidade (`[✓] Emitir NFS-e` / `[ ] Emitir NF-e`):
     - **NFS-e (Serviços)**: toggle `fiscal-config-nfse-enabled-toggle`, `Série` (`fiscal-config-nfse-series-input`), `Próximo Número` (`fiscal-config-nfse-next-number-input`).
     - **NFC-e (Cupom Consumidor)**: toggle `fiscal-config-nfce-enabled-toggle`, `Série` (`fiscal-config-nfce-series-input`), `Próximo Número` (`fiscal-config-nfce-next-number-input`), e campos opcionais/condicionais de CSC: `ID do CSC` (`fiscal-config-nfce-csc-id-input`) e `Código CSC` (`fiscal-config-nfce-csc-token-input`, `PasswordInput`, com selo `[🔒 CSC salvo]` quando `has_csc === true`).
     - **NF-e (Produtos Completa)**: toggle `fiscal-config-nfe-enabled-toggle`, `Série` (`fiscal-config-nfe-series-input`), `Próximo Número` (`fiscal-config-nfe-next-number-input`).
   - **Padrões Opcionais Configuráveis** (para não exigir digitação repetitiva na oficina quando definidos pelo contador):
     - `Código de Serviço Padrão (NFS-e)` (`fiscal-config-default-service-code-input`)
     - `Alíquota ISS Padrão (%)` (`fiscal-config-default-iss-rate-input`)
     - `NCM Padrão` (`fiscal-config-default-ncm-input`)
     - `CFOP Padrão para Produtos` (`fiscal-config-default-cfop-input`)
     - `CSOSN / CST Padrão` (`fiscal-config-default-csosn-input`)
5. **Certificado Digital A1 e Credenciais (Segurança Estrita)**:
   - **Status do Certificado** (`fiscal-config-cert-status`):
     - Se `has_certificate === true`: exibe caixa segura `[🔒 Certificado A1 salvo: <certificate_filename>]` (com titular `certificate_subject` e validade `certificate_expires_at` se disponíveis, **jamais** bytes do certificado).
     - Se `has_certificate === false`: `[⚠️ Nenhum certificado A1 enviado ainda]`.
   - **Upload do Arquivo** (`fiscal-config-cert-file-input` + botão visível `fiscal-config-cert-upload-button`, `min-h-[56px]`):
     - Aceita apenas `.pfx` e `.p12`, limite máximo explícito na dica (`"Arquivo .pfx ou .p12 de até 5 MB"`).
     - Se o usuário escolher extensão inválida ou arquivo vazio/maior que 5 MB, exibe erro imediato em 1 frase antes de enviar.
     - Após selecionar arquivo válido, mostra o nome do arquivo selecionado.
   - **Senha do Certificado A1** (`PasswordInput`, `fiscal-config-cert-password-input`, `toggleTestId="fiscal-config-cert-password-toggle"`):
     - Nunca vem preenchida do servidor. Se `has_certificate_password === true`, exibe selo `[🔒 Senha salva]` (`fiscal-config-cert-password-saved-badge`) e placeholder `"Digite para enviar ou trocar a senha"`.
   - **Botão de Envio do Certificado** (`fiscal-config-cert-submit-button`, `min-h-[48px]`):
     - Envia `multipart/form-data` para `POST /api/v1/units/{unit_id}/fiscal/config/certificate` (ou pode ser acionado automaticamente ao clicar em `"Salvar Configuração Fiscal"` caso um novo arquivo `.pfx`/`.p12` tenha sido selecionado e não enviado ainda!). Exibe Toast `"✓ Certificado A1 enviado e criptografado!"` e atualiza o indicador de prontidão na hora.
   - **Credenciais do Provedor Fiscal**:
     - Badge informativo do provedor configurado no servidor (`fiscal-config-provider-badge`, ex.: `"Provedor ativo: Simulador de Testes (fake)"`).
     - Campos (exibidos de forma limpa, usando `PasswordInput` nos segredos):
       - `ID da Conta no Provedor` (`fiscal-config-provider-account-input`, opcional)
       - `Chave / Token da API do Provedor` (`fiscal-config-provider-api-key-input`, `PasswordInput`, `toggleTestId="fiscal-config-provider-api-key-toggle"`)
       - `Segredo da API do Provedor` (`fiscal-config-provider-api-secret-input`, `PasswordInput`, `toggleTestId="fiscal-config-provider-api-secret-toggle"`)
       - Selo `[🔒 Credenciais do provedor salvas]` (`fiscal-config-provider-token-saved-badge`) quando `has_provider_credentials === true` (nunca retorna os valores reais!).
6. **Seletor de Ambiente: Homologação vs. Produção**:
   - **Padrão inicial obrigatório**: sempre **`HOMOLOGATION` (`Homologação — Testes`)** quando a unidade é criada ou antes de o dono confirmar mudança.
   - Selo de estado atual: `data-testid="fiscal-config-env-badge"`.
   - Dois cartões grandes lado a lado (`min-h-[64px]`, `gap-3`):
     - **`[ 🧪 Homologação (Testes) ]`** (`fiscal-config-env-HOMOLOGATION`) — subtítulo `"Para testar sem valor legal"`.
     - **`[ 🏛️ Produção (Valendo) ]`** (`fiscal-config-env-PRODUCTION`) — subtítulo `"Notas reais com validade fiscal"`.
   - **Modal de Confirmação Explícita Homologação → Produção (`fiscal-prod-confirm-modal`)**:
     - Se o ambiente atual for `HOMOLOGATION` e o Dono tocar em `Produção (Valendo)`, o estado NÃO muda diretamente; abre imediatamente o modal:
       - **Título**: `"Mudar para modo PRODUÇÃO (Nota Fiscal real)?"`
       - **Descrição**: `"Atenção: em PRODUÇÃO, toda nota emitida vale oficialmente na Prefeitura e na Receita Federal e gera imposto. Só mude depois que o contador conferir os dados e os testes em Homologação funcionarem."`
       - **Confirmação consciente (`min-h-[48px]`)**: checkbox grande clicável (`data-testid="fiscal-prod-confirm-checkbox"`):
         `"Confirmo que conferi os dados com o contador e quero ativar o modo PRODUÇÃO."`
       - **Ações empilhadas (`56px`, `gap-3`)**:
         1. Botão superior (`danger`): **`"Sim, ativar modo PRODUÇÃO"`** (`data-testid="fiscal-prod-confirm-button"`, habilitado somente quando o checkbox estiver marcado; ao confirmar envia `POST /api/v1/units/{unit_id}/fiscal/config/environment` com `environment: "PRODUCTION"`, `confirm_production: true`, `confirmation_phrase: "PRODUCAO"`).
         2. Botão inferior (`secondary`): **`"Continuar em Homologação (Testes)"`** (`data-testid="fiscal-prod-cancel-button"`).
     - Caso a configuração ainda esteja incompleta ao tentar ir para Produção, exibe o erro claro retornado pela API (`409 FISCAL_CONFIG_INCOMPLETE`) dentro do modal ou banner sem mudar o ambiente.
     - Ao confirmar com sucesso: Toast `"⚠️ Ambiente alterado para PRODUÇÃO na unidade <Unidade>."`.
     - Voltar de `PRODUCTION` → `HOMOLOGATION` é permitido ao `OWNER` imediatamente (via `POST .../environment`).
7. **Botão Principal na `BottomActionBar` (`56px`)**:
   - **`"Salvar Configuração Fiscal"`** (`data-testid="fiscal-config-submit-button"`, `loadingText="Salvando configuração..."`).

---

### 4.3 Campos Fiscais em Produtos e Serviços (Ocultos quando `fiscal` Desligado!)

#### Regra de Visibilidade Condicional
- Se `enabledModuleCodes.has('fiscal') === false` na unidade ativa:
  - **Nada fiscal aparece** em `ProductFormPage.tsx`, `ProductDetailPage.tsx` nem no modal de item da OS (`WorkOrderDetailPage.tsx`). O sistema permanece 100% limpo e idêntico às Fases 1–5.
- Se `enabledModuleCodes.has('fiscal') === true` na unidade ativa:
  - Os campos fiscais aparecem em seção própria bem identificada, com linguagem simples.

#### A) Cadastro/Edição de Produto (`ProductFormPage.tsx` — somente `OWNER`)
Logo abaixo do card `Controle de Quantidade`, quando `enabledModuleCodes.has('fiscal')` for `true`, exibir o cartão:
- Container: `data-testid="product-form-fiscal-section"`
- Título do cartão: **`"🏛️ Dados Fiscais para Nota Fiscal"`**
- Subtítulo explicativo (`16px` `text-xs-safe`): *"Preencha para poder emitir NFC-e ou NF-e desta peça/pneu. Se não souber, veja na nota de compra ou pergunte ao contador."*
- Campos (`56px`, `text-lg`):
  1. **NCM do produto** (`data-testid="product-form-ncm-input"`):
     - Rótulo: `"Código NCM"` (`optionalLabel="8 dígitos"`)
     - Placeholder: `"Ex.: 40111000"`
     - `inputMode="numeric"`, `maxLength={10}` (normalizado para dígitos).
     - Dica (`helperText`): `"Identifica o tipo da peça ou pneu para a Receita (ex.: 40111000 para pneu novo)."`
  2. **CFOP padrão** (`data-testid="product-form-cfop-input"`):
     - Rótulo: `"CFOP de venda"` (`optionalLabel="4 dígitos"`)
     - Placeholder: `"Ex.: 5102 ou 5405"`
     - `inputMode="numeric"`, `maxLength={4}`.
     - Chips rápidos opcionais (`min-h-[48px]`, `gap-3`):
       - `[ 5102 • Venda normal ]` (`product-form-cfop-chip-5102`)
       - `[ 5405 • Subst. Tributária ]` (`product-form-cfop-chip-5405`)
  3. **CEST** (`data-testid="product-form-cest-input"`):
     - Rótulo: `"Código CEST"` (`optionalLabel="opcional — 7 dígitos"`)
     - Placeholder: `"Ex.: 1600100"`
     - `inputMode="numeric"`, `maxLength={9}`.
     - Dica (`helperText`): `"Preencha apenas se o produto tiver Substituição Tributária (ST)."`

#### B) Detalhe do Produto (`ProductDetailPage.tsx` — `OWNER` e `EMPLOYEE`)
Quando `enabledModuleCodes.has('fiscal')` for `true`, exibir abaixo do bloco de preço/lucro o cartão:
- Container: `data-testid="product-detail-fiscal-section"`
- Título: **`"🏛️ Dados Fiscais (Nota Fiscal)"`**
- Grade limpa exibindo:
  - `NCM`: `product.ncm || 'Não informado'` (`data-testid="product-detail-ncm"`)
  - `CFOP`: `product.cfop || 'Não informado'` (`data-testid="product-detail-cfop"`)
  - `CEST`: `product.cest || 'Não informado'` (`data-testid="product-detail-cest"`)

#### C) Item de Serviço na OS (`WorkOrderDetailPage.tsx` — modal `work-order-item-modal`)
Quando `enabledModuleCodes.has('fiscal') === true` e `itemType === 'SERVICE'`:
- Exibir abaixo de `"Descrição do Serviço / Mão de Obra *"`:
  - Campo **`"Código do Serviço (NFS-e)"`** (`optionalLabel="opcional"`, `data-testid="work-order-item-service-code-input"`).
  - Placeholder: `"Ex.: 14.01 (Manutenção e conserto)"`
  - Dica (`helperText`): `"Código municipal usado na Nota Fiscal de Serviço. Consulte seu contador."`
- Na lista de itens da OS (`work-order-item-{id}`), se `it.service_code` estiver preenchido e `fiscal` estiver ligado, mostrar badge `16px`: `[Cód. Serviço: 14.01]`.

---

### 4.4 Botão Manual "Emitir Nota" na Ordem de Serviço (`WorkOrderDetailPage.tsx`)

#### Regras de Exibição e Barra Única
- **Visibilidade estrita**: o bloco fiscal da OS (`data-testid="work-order-fiscal-section"`) e o botão **`"🏛️ Emitir Nota"`** (`data-testid="work-order-emit-fiscal-button"`) só são renderizados quando **`enabledModuleCodes.has('fiscal')` for verdadeiro**.
- **Sem conflito com `BottomActionBar`**: a `WorkOrderDetailPage` já utiliza a `BottomActionBar` para `[📲 WhatsApp]` + `[✓ Concluir OS]` (ou `[← Voltar à Lista]`). Para evitar espremer 3 botões na barra ou empilhar barras duplas, a seção fiscal da OS fica em um **`Card` de destaque** logo abaixo do resumo financeiro / totais da OS, com botão largo de `56px` **`"🏛️ Emitir Nota"`** (`work-order-emit-fiscal-button`).
- **Estados do Botão "Emitir Nota" na OS**:
  - Se a OS estiver **`DRAFT`** (rascunho) ou **`CANCELED`** (cancelada): o botão fica desabilitado/oculto com aviso `"OS em rascunho ou cancelada não pode gerar nota fiscal."`.
  - Se a OS não tiver nenhum item lançado (`order.items.length === 0`): botão desabilitado com dica `"Adicione pelo menos um serviço ou peça antes de emitir a nota."`.
  - Se já existirem notas fiscais vinculadas a esta OS (`GET .../fiscal/documents?work_order_id={id}`): o próprio card exibe a lista resumida dessas notas (`data-testid="work-order-fiscal-list"`) com tipo, número, badge de status (`✅ Autorizada`, `⏳ Processando`, `❌ Rejeitada`, `🚫 Cancelada`) e atalho rápido para baixar PDF/XML ou ir para `/notas-fiscais`!

#### Esquema do Card na OS (quando `fiscal` ligado):
```text
+------------------------------------+
| 🏛️ NOTA FISCAL DESTA OS            |
| Ambiente: [🧪 Homologação (Testes)]|
|                                    |
| Notas já emitidas desta OS:        |
| • NFS-e #0001  [✅ Autorizada]     |
|   [📄 PDF]  [📋 XML]  [🔍 Ver]     |
|                                    |
| +--------------------------------+ |
| |       🏛️ Emitir Nota           | | <-- 56px, Primário
| +--------------------------------+ |
+------------------------------------+
```

#### Fluxo do Modal de Emissão Manual (`fiscal-emit-modal`)
Ao tocar em `"🏛️ Emitir Nota"`, abre o modal largo (`max-w-xl`, rolável no mobile):

1. **Aviso de Ambiente (no topo do modal)**:
   - Se `HOMOLOGATION`: faixa âmbar clara: `"🧪 Modo Testes (Homologação) — esta nota não tem valor fiscal real."`
   - Se `PRODUCTION`: faixa azul/verde: `"🏛️ Modo Produção — esta nota será enviada oficialmente."`

2. **Separação Clara dos Itens da OS** *(obrigatório)*:
   - Se a OS possuir itens dos dois tipos (`SERVICE` e `PRODUCT`), exibir `AlertBanner` informativo (`data-testid="fiscal-emit-mixed-alert"`):
     > `"Esta OS tem serviços e peças. Serviços saem na NFS-e e peças saem na NFC-e ou NF-e. Escolha qual nota emitir agora."`
   - **Bloco Serviços (`data-testid="fiscal-emit-services-group"`)**:
     - Cabeçalho: **`"🛠️ Serviços / Mão de Obra (vão para NFS-e)"`** + Subtotal em `R$`.
     - Lista cada item de serviço (nome, quantidade, valor e selo `Cód. Serviço`).
     - Se algum item de serviço estiver sem `service_code` e a unidade não tiver `default_service_code` preenchido, permite informar no campo opcional **`"Código de Serviço para esta NFS-e"`** (`data-testid="fiscal-emit-service-code-input"`).
     - Se não houver serviços na OS: `"Nenhum serviço lançado nesta OS."`
   - **Bloco Produtos/Peças (`data-testid="fiscal-emit-products-group"`)**:
     - Cabeçalho: **`"📦 Produtos / Peças / Pneus (vão para NFC-e ou NF-e)"`** + Subtotal em `R$`.
     - Lista cada item de produto (nome, quantidade, valor, e selo `NCM / CFOP` ou aviso se faltar NCM/CFOP).
     - Se não houver produtos na OS: `"Nenhuma peça ou pneu lançado nesta OS."`

3. **Escolha do Tipo de Nota pelo Usuário (3 cartões grandes `min-h-[64px]`, `gap-3`)**:
   - **`🛠️ NFS-e — Nota de Serviços`** (`data-testid="fiscal-emit-type-NFSE"`):
     - Desabilitado se não houver itens `SERVICE` na OS (motivo visível: `"Sem serviços na OS"`), se NFS-e não estiver habilitada na config da unidade, ou se já houver NFS-e `AUTHORIZED`/`PROCESSING`/`PENDING` para esta OS (mostra badge `data-testid="fiscal-emit-type-status-NFSE"` com `"✓ Já emitida (#0001)"` ou `"⏳ Em processamento"`).
   - **`🧾 NFC-e — Cupom ao Consumidor`** (`data-testid="fiscal-emit-type-NFCE"`):
     - Habilitado quando houver itens `PRODUCT` e NFC-e ativa na config. CPF/CNPJ do cliente é opcional. Se já houver NFC-e ativa, mostra `data-testid="fiscal-emit-type-status-NFCE"` e bloqueia duplicidade.
   - **`📦 NF-e — Nota de Produto Completa`** (`data-testid="fiscal-emit-type-NFE"`):
     - Habilitado quando houver itens `PRODUCT` e NF-e ativa na config. Exige CPF/CNPJ e endereço completo do destinatário. Se já houver NF-e ativa, mostra `data-testid="fiscal-emit-type-status-NFE"` e bloqueia duplicidade.

4. **Complemento Opcional de Destinatário (quando `NF-e` selecionada ou CPF na `NFC-e`/`NFS-e`)**:
   - Como o cadastro base de `clients` no núcleo só guarda `full_name`, `phone` e `cpf_cnpj`, ao escolher **`NF-e`** (ou tocar em `"Informar/corrigir CPF ou endereço na nota"`), exibir o bloco **`"Dados do Destinatário na Nota"`** (`data-testid="fiscal-emit-recipient-section"`):
     - `CPF / CNPJ do cliente` (`data-testid="fiscal-emit-recipient-cpfcnpj-input"`, pré-preenchido com `client.cpf_cnpj` se já existir)
     - Para `NF-e`: `Indicador IE` (`fiscal-emit-recipient-ie-indicator-select`: `Não contribuinte`, `Contribuinte ICMS`, `Isento`), `CEP` (`fiscal-emit-recipient-cep-input`), `Logradouro` (`fiscal-emit-recipient-street-input`), `Número` (`fiscal-emit-recipient-number-input`), `Bairro` (`fiscal-emit-recipient-neighborhood-input`), `Cidade` (`fiscal-emit-recipient-city-input`), `UF` (`fiscal-emit-recipient-state-input`) e `Código IBGE` (`fiscal-emit-recipient-ibge-input`).
     - Se faltar campo obrigatório para `NF-e`, mostra `AlertBanner` (`data-testid="fiscal-emit-validation-alert"`):
       > `"Para emitir NF-e, preencha o CPF/CNPJ e o endereço completo do cliente acima (ou escolha NFC-e para cupom simples)."`

5. **Ações do Modal (`gap-3`, botões `56px`) e Proteção Contra Duplo Toque**:
   - Botão Primário: **`"Emitir Nota Agora"`** (`data-testid="fiscal-emit-confirm-button"`):
     - Desabilitado se nenhum tipo válido selecionado, se já houver nota ativa para aquele tipo, ou durante envio.
     - No **primeiro toque**, entra imediatamente em estado `isLoading` (`disabled = true`, texto `"Enviando para emissão..."`), impedindo qualquer segundo toque acidental ou requisição duplicada!
     - O backend também aplica idempotência estrita (`X-Idempotency-Key` + constraint parcial `(unit_id, work_order_id, doc_type) WHERE status <> 'CANCELED'`).
   - Botão Secundário: **`"Cancelar"`** (`data-testid="fiscal-emit-cancel-button"`).

6. **Pós-Envio (Sem Travar a Tela!)**:
   - **Caso 1 — Autorizada imediatamente (`AUTHORIZED`)**:
     - Exibe painel verde de sucesso (`data-testid="fiscal-emit-result-banner"`):
       `✓ Nota Fiscal <TIPO> #0001 autorizada com sucesso!`
     - Botões de ação rápida (`min-h-[48px]`, `gap-3`):
       - `[ 📄 Baixar PDF ]` (`data-testid="fiscal-emit-result-pdf-button"`)
       - `[ 📋 Baixar XML ]` (`data-testid="fiscal-emit-result-xml-button"`)
       - `[ Ver em Notas Fiscais ]` (`data-testid="fiscal-emit-result-go-list-button"`)
   - **Caso 2 — Processamento Demorado (`PROCESSING` / `PENDING`)**:
     - **Nunca trava o celular com spinner bloqueante!** Atualiza o modal/painel para aviso claro (`data-testid="fiscal-emit-processing-banner"`):
       > `"⏳ Nota enviada e sendo processada em segundo plano pela Prefeitura/SEFAZ. Você pode fechar esta janela e continuar trabalhando normalmente."`
     - Faz polling não-bloqueante em segundo plano enquanto o painel estiver aberto e oferece botão `[ 🔄 Atualizar Status Agora ]` (`data-testid="fiscal-emit-refresh-status-button"`) + `[ Fechar e Continuar ]`.
   - **Caso 3 — Rejeitada / Erro (`REJECTED` / `ERROR`)**:
     - Exibe `AlertBanner` vermelho (`data-testid="fiscal-emit-error-banner"`):
       - Motivo claro retornado pelo provedor (ex.: *"Rejeitada: confira os dados fiscais ou documento do cliente e reenvie."*).
       - Frase de segurança: *"A OS, o estoque e o caixa NÃO foram alterados. Você pode corrigir o dado e reenviar na tela de Notas Fiscais."*

---

### 4.5 Tela: Notas Fiscais (`/notas-fiscais`) e Histórico de Tentativas

#### Estrutura da Tela Principal (`/notas-fiscais` — `showBottomNav={true}`)
- **`TopHeader`**: título `"Notas Fiscais"`, `backTo="/"`, mostrando a unidade ativa (`Borracharia` ou `Mecânica de Motos`).
- **Faixa de Ambiente + Atalho Config (`OWNER`)**:
  - Banner no topo (`data-testid="fiscal-env-banner"`):
    - Se `HOMOLOGATION`: `"🧪 Ambiente atual: Homologação (Testes — notas sem valor fiscal)"`
    - Se `PRODUCTION`: `"🏛️ Ambiente atual: Produção (Notas Fiscais oficiais)"`
  - Para `OWNER`, botão compacto `min-h-[48px]` ao lado/abaixo: **`"⚙️ Config. Fiscal"`** (`data-testid="fiscal-settings-shortcut"`), navegando para `/configuracoes/fiscal`. (`EMPLOYEE` **nunca** vê este botão).
- **Busca Rápida (`SearchInput`, `56px`)**:
  - `inputTestId="fiscal-search-input"`, `clearTestId="fiscal-search-clear"`
  - Placeholder: `"Nº da nota, OS, placa ou cliente..."`
- **Filtros de Status (`min-h-[48px]`, `gap-2` em linha rolável ou grade)**:
  - `Todas` (`fiscal-filter-status-ALL`)
  - `⏳ Processando` (`fiscal-filter-status-PROCESSING`)
  - `✅ Autorizadas` (`fiscal-filter-status-AUTHORIZED`)
  - `❌ Rejeitadas` (`fiscal-filter-status-REJECTED`)
  - `🚫 Canceladas` (`fiscal-filter-status-CANCELED`)
- **Filtros de Tipo (`min-h-[48px]`, `gap-2`)**:
  - `Todos os tipos` (`fiscal-filter-type-ALL`)
  - `NFS-e` (`fiscal-filter-type-NFSE`)
  - `NFC-e` (`fiscal-filter-type-NFCE`)
  - `NF-e` (`fiscal-filter-type-NFE`)
- **Lista de Cartões (`data-testid="fiscal-invoices-list"`)**:
  - Estado vazio (`data-testid="fiscal-empty-state"`):
    - Ícone `🏛️`
    - Título: *"Nenhuma nota fiscal emitida nesta unidade ainda"*
    - Texto: *"Para emitir uma nota, abra uma Ordem de Serviço e toque no botão 'Emitir Nota'."*
    - Botão (`56px`): **`"Ir para Ordens de Serviço"`**

#### Esquema Textual do Cartão de Nota Fiscal (`360px`)
Cada cartão tem `data-testid="fiscal-invoice-card"` e atributo `data-fiscal-id={doc.id}`:
```text
+--------------------------------------------------+
| NFS-e • Nº 000001 (Série 1)     [✅ Autorizada]  | <-- Tipo, número e badge semafórico
| [🧪 Homologação]                                 | <-- Se emitida em testes
+--------------------------------------------------+
| 👤 Carlos Eduardo Silva                          |
| 🛠️ OS #0042 • Placa: ABC1D23                     |
| 📅 18/11/2026 às 14:25     💰 R$ 120,00          | <-- 18px / 22px Bold
+--------------------------------------------------+
| [ 📄 Baixar PDF ]     [ 📋 Baixar XML ]          | <-- 48px, gap-3
| [ 🚫 Cancelar Nota ]  [ 📜 Ver Histórico ]       | <-- 48px, gap-3
+--------------------------------------------------+
```

#### Badges Semafóricos Obrigatórios (Cor + Ícone + Texto — Alto Contraste)
| Status Backend | Rótulo na Tela | Ícone | Cores Tailwind / Design System |
|---|---|---|---|
| `PENDING` / `PROCESSING` | `Processando` | `⏳` | Fundo `#DBEAFE` (`bg-status-info-bg`), borda `#1D4ED8` (`border-status-info-border`), texto `#1E3A8A` (`text-status-info-text`) |
| `AUTHORIZED` | `Autorizada` | `✅` | Fundo `#DCFCE7` (`bg-status-success-bg`), borda `#15803D` (`border-status-success-border`), texto `#14532D` (`text-status-success-text`) |
| `REJECTED` / `ERROR` | `Rejeitada` | `❌` | Fundo `#FEE2E2` (`bg-status-danger-bg`), borda `#B91C1C` (`border-status-danger-border`), texto `#7F1D1D` (`text-status-danger-text`) |
| `CANCELED` | `Cancelada` | `🚫` | Fundo `#E2E8F0` (`bg-surface-muted`), borda `#475569` (`border-strong`), texto `#334155` (`text-ink-secondary`) |

#### Ações no Cartão por Status (todos os botões `min-h-[48px]`, `gap-3`):
1. **Quando `AUTHORIZED` (Autorizada)**:
   - **`[ 📄 Baixar PDF ]`** (`data-testid="fiscal-download-pdf-button"`) — abre/baixa o DANFE/NFSe em PDF autenticado.
   - **`[ 📋 Baixar XML ]`** (`data-testid="fiscal-download-xml-button"`) — baixa o XML autorizado.
   - **`[ 🚫 Cancelar Nota ]`** (`data-testid="fiscal-cancel-button"`) — abre modal de cancelamento com motivo obrigatório.
   - **`[ 📜 Histórico ]`** (`data-testid="fiscal-history-button"`) — abre modal/detalhe com tentativas e chave de acesso.
2. **Quando `PROCESSING` ou `PENDING` (Processando)**:
   - Texto de apoio (`16px`): *"Aguardando resposta do provedor fiscal..."*
   - **`[ 🔄 Atualizar Status ]`** (`data-testid="fiscal-refresh-status-button"`) — consulta `POST .../refresh-status` e atualiza o cartão na hora.
   - **`[ 📜 Histórico ]`** (`data-testid="fiscal-history-button"`).
3. **Quando `REJECTED` ou `ERROR` (Rejeitada)**:
   - Caixa de erro destacada (`data-testid="fiscal-card-error"`) em vermelho claro `#FEE2E2` com borda `#B91C1C` exibindo `last_error_message` (ex.: *"Rejeitada pela SEFAZ/Prefeitura: confira os dados fiscais ou documento do cliente e reenvie."*).
   - **`[ 🔄 Reenviar Nota ]`** (`data-testid="fiscal-retry-button"`) — entra em `isLoading` ao tocar (proteção contra duplo toque) e chama `POST .../retry`.
   - **`[ 📜 Histórico ]`** (`data-testid="fiscal-history-button"`).
4. **Quando `CANCELED` (Cancelada)**:
   - Mostra `cancellation_reason` no cartão.
   - **`[ 📋 Baixar XML ]`** (`data-testid="fiscal-download-xml-button"`, quando disponível) e **`[ 📜 Histórico ]`** (`data-testid="fiscal-history-button"`).

#### Modal de Cancelamento com Motivo Obrigatório (`data-testid="fiscal-cancel-modal"`)
- **Título**: `"Cancelar Nota Fiscal #000001?"`
- **Aviso**: `"O cancelamento envia um pedido oficial para invalidar a nota fiscal e não pode ser desfeito. A Ordem de Serviço e o estoque não mudam."`
- **Chips rápidos para agilizar no celular (`min-h-[48px]`, `gap-2`)**:
  - `[ Erro nos itens da nota ]` (`fiscal-cancel-reason-chip-erro-itens`)
  - `[ Dados do cliente incorretos ]` (`fiscal-cancel-reason-chip-dados-cliente`)
  - `[ Serviço / venda cancelada ]` (`fiscal-cancel-reason-chip-servico-cancelado`)
- **Campo de Texto Obrigatório**:
  - Rótulo (`18px`): `"Motivo do cancelamento *"`
  - `<textarea>` (`data-testid="fiscal-cancel-reason-input"`), mínimo 15 caracteres (regra padrão fiscal). Se o usuário tentar confirmar com menos de 15 caracteres, exibe erro claro em `data-testid="fiscal-cancel-error-banner"`:
    > `"Escreva o motivo do cancelamento com pelo menos 15 letras (regra da Receita)."`
- **Botões empilhados (`56px`, `gap-3`)**:
  1. Em cima (`danger`): **`"Sim, cancelar Nota Fiscal"`** (`data-testid="fiscal-cancel-confirm-button"`, `isLoading` com `"Cancelando nota..."`)
  2. Embaixo (`secondary`): **`"Voltar sem cancelar"`** (`data-testid="fiscal-cancel-abort-button"`)

#### Modal / Tela de Histórico de Tentativas (`data-testid="fiscal-history-modal"`)
Pode ser exibido como modal largo ou sub-rota `/notas-fiscais/:id` (`showBottomNav={false}`):
- **Cabeçalho da Nota**: Tipo, Número, Série, Status, Ambiente (`Homologação` / `Produção`), Valor Total (`R$`), OS vinculada, **Chave de Acesso** (`data-testid="fiscal-history-access-key"`, fonte monoespaçada para conferência) e Protocolo.
- **Lista Cronológica de Tentativas (`data-testid="fiscal-history-attempts-list"`)**:
  - Cada item (`data-testid="fiscal-history-attempt-item"`) exibe:
    - Número da tentativa + Operação (`Emissão`, `Reenvio`, `Consulta de status`, `Cancelamento`)
    - Data e hora (`dd/mm/aaaa às HH:mm`)
    - Resultado (`Sucesso / Autorizada`, `Em processamento`, `Rejeitada`, `Erro`)
    - Código e mensagem sanitizada retornada pelo provedor (**sempre** omitindo tokens, chaves privadas ou payloads com segredos!).
- **Botão de fechar / voltar (`56px`)**: `data-testid="fiscal-history-close-button"`.

---

## 5. Matriz de Permissões (`OWNER` vs `EMPLOYEE`)

| Funcionalidade / Elemento | Dono (`OWNER`) | Funcionário (`EMPLOYEE`) |
|---|---|---|
| Acessar `/configuracoes` e `/configuracoes/modulos` | **Sim** | **Não** (`403 ForbiddenScreen`) |
| Acessar `/configuracoes/fiscal` (mesmo módulo desligado) | **Sim** | **Não** (`403 ForbiddenScreen`) |
| Editar CNPJ, certificado A1, credenciais, séries, padrões | **Sim** | **Não** (`403`) |
| Trocar ambiente Homologação ↔ Produção | **Sim** (com modal de confirmação) | **Não** (`403`) |
| Ver campos fiscais em Produto (`ProductFormPage` / `ProductDetailPage`) quando `fiscal` ligado | **Sim** (edita e vê) | **Apenas lê** em `ProductDetailPage` (sem custo/margem!) |
| Ver botão `"Emitir Nota"` na OS e campo `service_code` quando `fiscal` ligado | **Sim** | **Sim** (dentro da própria unidade) |
| Acessar `/notas-fiscais`, baixar PDF/XML, consultar status e reenviar na própria unidade | **Sim** (ambas unidades) | **Sim** (apenas própria unidade; atalho `⚙️ Config. Fiscal` oculto) |
| Cancelar nota autorizada (`POST .../cancel`) | **Sim** | **Conforme `openapi.yaml` (`DEC-011`)**: se restrito a `OWNER`, ocultar `fiscal-cancel-button` para `EMPLOYEE` |
| Acessar `/notas-fiscais` de outra unidade ou quando `fiscal` desligado | Isolamento por unidade | **Não** (`403 ForbiddenScreen`) |

---

## 6. Mensagens Exatas de Erro e Sucesso (`pt-BR`)

| Situação | Mensagem Exibida ao Usuário |
|---|---|
| Tentar ligar `fiscal` com config incompleta (`409 FISCAL_CONFIG_INCOMPLETE`) | `"Não é possível ligar Nota Fiscal ainda. Preencha os dados fiscais e o certificado desta unidade antes de ativar."` |
| Salvar config fiscal com sucesso (`200`) | `"✓ Configuração fiscal salva para <Unidade>!"` |
| Upload de arquivo diferente de `.pfx`/`.p12` | `"Envie um arquivo de certificado digital no formato .pfx ou .p12."` |
| Upload de arquivo maior que 5 MB | `"O arquivo do certificado é muito grande. Escolha um arquivo de até 5 MB."` |
| Certificado salvo com sucesso (`200`) | `"✓ Certificado A1 enviado e criptografado!"` |
| Confirmação de mudança para Produção (`200`) | `"⚠️ Ambiente alterado para PRODUÇÃO na unidade <Unidade>."` |
| Nota autorizada imediatamente (`201`/`200`) | `"✓ Nota Fiscal autorizada com sucesso!"` |
| Nota enviada para processamento em segundo plano (`201`/`202` `PROCESSING`) | `"⏳ Nota enviada! O processamento está acontecendo em segundo plano."` |
| Nota rejeitada pelo provedor (`REJECTED` / `ERROR`) | `"❌ A nota foi rejeitada: <motivo>. A OS, o estoque e o caixa não foram alterados."` |
| Tentativa duplicada / bloqueio de idempotência | `"Já existe uma nota deste tipo emitida ou em processamento para esta OS."` |
| Cancelamento sem motivo suficiente (`< 15` chars) | `"Escreva o motivo do cancelamento com pelo menos 15 letras (regra da Receita)."` |
| Nota cancelada com sucesso (`200`) | `"✓ Nota Fiscal cancelada."` |
| Acesso direto a `/notas-fiscais` com módulo desligado (`403`) | `ForbiddenScreen` (`reason="module_disabled"`, `moduleName="Nota Fiscal"`) |

---

## 7. Catálogo Completo e Exato de Seletores `data-testid` (Fase 6)

Este catálogo é o contrato estrito entre **`ux`**, **`fiscal`**, **`frontend`** e **`testes`** (Vitest + Playwright E2E `10-fiscal.spec.ts`).

### 7.1 Ajustes, Módulos e Home
| `data-testid` | Tela / Componente | Tipo | Descrição |
|---|---|---|---|
| `home-shortcut-fiscal` | `HomePage` (`/`) | Botão | Atalho `"🏛️ Nota Fiscal"` para `/notas-fiscais` (visível só se `fiscal` ligado) |
| `settings-link-fiscal` | `SettingsHomePage` (`/configuracoes`) | Botão | Cartão `"🏛️ Nota Fiscal da Unidade"` (sempre visível p/ `OWNER`) |
| `module-card-fiscal` | `ModulesSettingsPage` (`/configuracoes/modulos`) | Div | Cartão do módulo `fiscal` *(já existente via `ModuleSwitchCard`)* |
| `module-status-fiscal` | `ModulesSettingsPage` | Span | Selo `[● LIGADO]` / `[○ DESLIGADO]` *(já existente)* |
| `module-toggle-fiscal` | `ModulesSettingsPage` | Botão | Botão Ligar / Desligar módulo `fiscal` *(já existente)* |
| `module-fiscal-configure-shortcut` | `ModulesSettingsPage` | Botão | Atalho `"⚙️ Configurar Nota Fiscal agora"` ao falhar ativação por config incompleta |

### 7.2 Configuração Fiscal da Unidade (`/configuracoes/fiscal` — `OWNER`)
| `data-testid` | Elemento | Tipo | Descrição |
|---|---|---|---|
| `fiscal-config-unit-switch-borracharia` | Seletor de unidade | Botão | Seleciona Borracharia para configuração fiscal |
| `fiscal-config-unit-switch-mecanica_motos` | Seletor de unidade | Botão | Seleciona Mecânica de Motos para configuração fiscal |
| `fiscal-config-readiness-banner` | Banner de prontidão | Div | Caixa verde (`Pronto para ligar`) ou âmbar (`Faltam dados`) |
| `fiscal-config-readiness-status` | Selo de prontidão | Span | Texto exato `"Pronto para ligar"` ou `"Faltam dados"` |
| `fiscal-config-missing-list` | Lista de pendências | Ul | Lista dos dados que ainda faltam para poder ligar |
| `fiscal-config-go-modules-button` | Atalho p/ Módulos | Botão | Botão para ir ligar o módulo em `/configuracoes/modulos` quando pronto |
| `fiscal-config-error-banner` | Alerta de erro | Div | Banner de erro de validação ou API |
| `fiscal-config-cnpj-input` | Input CNPJ | Input | CNPJ da unidade emitente |
| `fiscal-config-legal-name-input` | Input Razão Social | Input | Razão social da unidade |
| `fiscal-config-trade-name-input` | Input Nome Fantasia | Input | Nome fantasia (opcional) |
| `fiscal-config-regime-SIMPLES_NACIONAL` | Chip Regime | Botão | Seleciona Simples Nacional |
| `fiscal-config-regime-SIMPLES_EXCESSO` | Chip Regime | Botão | Seleciona Simples Nacional (Excesso Sublimite) |
| `fiscal-config-regime-MEI` | Chip Regime | Botão | Seleciona MEI |
| `fiscal-config-regime-LUCRO_PRESUMIDO` | Chip Regime | Botão | Seleciona Lucro Presumido |
| `fiscal-config-regime-LUCRO_REAL` | Chip Regime | Botão | Seleciona Lucro Real |
| `fiscal-config-ie-input` | Input IE | Input | Inscrição Estadual |
| `fiscal-config-ie-exempt-toggle` | Botão Isento IE | Botão | Marca/desmarca isenção de Inscrição Estadual |
| `fiscal-config-im-input` | Input IM | Input | Inscrição Municipal (para NFS-e) |
| `fiscal-config-cep-input` | Input CEP | Input | CEP do emitente |
| `fiscal-config-street-input` | Input Logradouro | Input | Rua/Avenida do emitente |
| `fiscal-config-number-input` | Input Número | Input | Número do endereço |
| `fiscal-config-complement-input` | Input Complemento | Input | Complemento do endereço (opcional) |
| `fiscal-config-neighborhood-input` | Input Bairro | Input | Bairro do endereço |
| `fiscal-config-city-input` | Input Cidade | Input | Município do emitente |
| `fiscal-config-state-input` | Input UF | Input | Sigla do estado (2 letras) |
| `fiscal-config-ibge-input` | Input Código IBGE | Input | Código IBGE do município (7 dígitos) |
| `fiscal-config-nfse-enabled-toggle` | Toggle NFS-e | Botão | Habilita/desabilita emissão de NFS-e na unidade |
| `fiscal-config-nfse-series-input` | Input Série NFS-e | Input | Série da NFS-e |
| `fiscal-config-nfse-next-number-input` | Input Próx. Nº NFS-e | Input | Próximo número da NFS-e |
| `fiscal-config-nfce-enabled-toggle` | Toggle NFC-e | Botão | Habilita/desabilita emissão de NFC-e na unidade |
| `fiscal-config-nfce-series-input` | Input Série NFC-e | Input | Série da NFC-e |
| `fiscal-config-nfce-next-number-input` | Input Próx. Nº NFC-e | Input | Próximo número da NFC-e |
| `fiscal-config-nfce-csc-id-input` | Input ID CSC | Input | Identificador do CSC para NFC-e |
| `fiscal-config-nfce-csc-token-input` | Input Token CSC | Input | Código CSC secreto para NFC-e (`PasswordInput`) |
| `fiscal-config-nfe-enabled-toggle` | Toggle NF-e | Botão | Habilita/desabilita emissão de NF-e na unidade |
| `fiscal-config-nfe-series-input` | Input Série NF-e | Input | Série da NF-e |
| `fiscal-config-nfe-next-number-input` | Input Próx. Nº NF-e | Input | Próximo número da NF-e |
| `fiscal-config-default-service-code-input` | Input Cód. Serviço Padrão | Input | Código de serviço padrão NFS-e (opcional) |
| `fiscal-config-default-iss-rate-input` | Input Alíquota ISS | Input | Alíquota ISS padrão em % (opcional) |
| `fiscal-config-default-ncm-input` | Input NCM Padrão | Input | NCM padrão para produtos (opcional) |
| `fiscal-config-default-cfop-input` | Input CFOP Padrão | Input | CFOP padrão para produtos (opcional) |
| `fiscal-config-default-csosn-input` | Input CSOSN Padrão | Input | CSOSN/CST padrão (opcional) |
| `fiscal-config-cert-status` | Selo certificado | Div | Indica se há certificado A1 salvo ou pendente |
| `fiscal-config-cert-file-input` | Input arquivo `.pfx/.p12` | Input | `<input type="file" accept=".pfx,.p12">` |
| `fiscal-config-cert-upload-button` | Botão escolher arquivo | Botão | Aciona seleção do certificado A1 (`min-h-[56px]`) |
| `fiscal-config-cert-password-input` | Input senha A1 | Input | Senha do certificado A1 (`PasswordInput`) |
| `fiscal-config-cert-password-toggle` | Botão Mostrar/Ocultar | Botão | Alterna visibilidade da senha do certificado |
| `fiscal-config-cert-password-saved-badge` | Selo senha salva | Span | Indica `[🔒 Senha salva]` sem expor valor |
| `fiscal-config-cert-submit-button` | Botão enviar certificado | Botão | Envia `.pfx`/`.p12` + senha para `POST .../config/certificate` |
| `fiscal-config-provider-badge` | Selo do provedor | Div | Mostra qual provedor fiscal está configurado |
| `fiscal-config-provider-account-input` | Input ID Conta Provedor | Input | Identificador da conta no provedor (opcional) |
| `fiscal-config-provider-api-key-input` | Input Chave API | Input | Token/API Key do provedor (`PasswordInput`) |
| `fiscal-config-provider-api-key-toggle` | Botão Mostrar/Ocultar | Botão | Alterna visibilidade da API Key |
| `fiscal-config-provider-api-secret-input` | Input Segredo API | Input | API Secret do provedor (`PasswordInput`) |
| `fiscal-config-provider-api-secret-toggle` | Botão Mostrar/Ocultar | Botão | Alterna visibilidade do API Secret |
| `fiscal-config-provider-token-saved-badge` | Selo credencial salva | Span | Indica `[🔒 Credencial salva]` sem expor valor |
| `fiscal-config-env-HOMOLOGATION` | Botão Homologação | Botão | Seleciona ambiente de testes (padrão inicial) |
| `fiscal-config-env-PRODUCTION` | Botão Produção | Botão | Dispara modal de confirmação explícita para produção |
| `fiscal-config-env-badge` | Selo ambiente atual | Span | Mostra ambiente ativo atual na configuração |
| `fiscal-prod-confirm-modal` | Modal Produção | Div | Modal de confirmação explícita Homologação → Produção |
| `fiscal-prod-confirm-checkbox` | Checkbox Modal Produção | Input | Confirmação consciente do dono (`min-h-[48px]`) |
| `fiscal-prod-confirm-button` | Modal Produção | Botão | Confirma troca para Produção (`"Sim, ativar modo PRODUÇÃO"`) |
| `fiscal-prod-cancel-button` | Modal Produção | Botão | Cancela troca e mantém em Homologação |
| `fiscal-config-submit-button` | `BottomActionBar` (`56px`) | Botão | Salva a configuração fiscal da unidade |

### 7.3 Campos Fiscais em Produtos e Serviços (Somente com `fiscal` Ligado!)
| `data-testid` | Tela / Componente | Tipo | Descrição |
|---|---|---|---|
| `product-form-fiscal-section` | `ProductFormPage` | Div | Seção fiscal no cadastro/edição (ausente do DOM se `fiscal` desligado) |
| `product-form-ncm-input` | `ProductFormPage` | Input | Campo NCM do produto |
| `product-form-cfop-input` | `ProductFormPage` | Input | Campo CFOP padrão do produto |
| `product-form-cfop-chip-5102` | `ProductFormPage` | Botão | Chip rápido CFOP `5102` (Venda) |
| `product-form-cfop-chip-5405` | `ProductFormPage` | Botão | Chip rápido CFOP `5405` (Substituição Tributária) |
| `product-form-cest-input` | `ProductFormPage` | Input | Campo CEST do produto (opcional) |
| `product-detail-fiscal-section` | `ProductDetailPage` | Div | Bloco de visualização de dados fiscais (ausente se `fiscal` desligado) |
| `product-detail-ncm` | `ProductDetailPage` | Span | Valor do NCM exibido na ficha do produto |
| `product-detail-cfop` | `ProductDetailPage` | Span | Valor do CFOP exibido na ficha do produto |
| `product-detail-cest` | `ProductDetailPage` | Span | Valor do CEST exibido na ficha do produto |
| `work-order-item-service-code-input` | `WorkOrderDetailPage` (modal item) | Input | Campo Código de Serviço (NFS-e) quando `fiscal` ligado e `itemType === 'SERVICE'` |

### 7.4 Emissão Manual na OS (`WorkOrderDetailPage`)
| `data-testid` | Elemento | Tipo | Descrição |
|---|---|---|---|
| `work-order-fiscal-section` | Card Nota Fiscal na OS | Div | Visível **apenas** quando `fiscal` está ligado na unidade |
| `work-order-emit-fiscal-button` | Botão `"Emitir Nota"` | Botão | Abre modal de escolha e emissão manual (visível só com `fiscal` ligado) |
| `work-order-fiscal-list` | Lista na OS | Div | Notas já emitidas/processando vinculadas a esta OS |
| `work-order-fiscal-doc-card` | Card na OS | Div | Resumo de cada nota já emitida para esta OS (com `data-fiscal-id`) |
| `fiscal-emit-modal` | Modal de emissão | Div | Modal de escolha de tipo e conferência dos itens separados |
| `fiscal-emit-mixed-alert` | Alerta itens mistos | Div | Explica separação entre serviços (NFS-e) e peças (NFC-e/NF-e) |
| `fiscal-emit-services-group` | Bloco de serviços | Div | Lista separada dos itens `SERVICE` e subtotal |
| `fiscal-emit-products-group` | Bloco de produtos | Div | Lista separada dos itens `PRODUCT` e subtotal |
| `fiscal-emit-service-code-input` | Input Cód. Serviço modal | Input | Override opcional de código de serviço para NFS-e |
| `fiscal-emit-type-NFSE` | Cartão tipo NFS-e | Botão | Seleciona emissão de NFS-e (Serviços) |
| `fiscal-emit-type-NFCE` | Cartão tipo NFC-e | Botão | Seleciona emissão de NFC-e (Consumidor) |
| `fiscal-emit-type-NFE` | Cartão tipo NF-e | Botão | Seleciona emissão de NF-e (Produtos Completa) |
| `fiscal-emit-type-status-NFSE` | Status NFS-e no modal | Span | Indica se NFS-e já foi emitida/está em processamento ou sem itens |
| `fiscal-emit-type-status-NFCE` | Status NFC-e no modal | Span | Indica se NFC-e já foi emitida/está em processamento ou sem itens |
| `fiscal-emit-type-status-NFE` | Status NF-e no modal | Span | Indica se NF-e já foi emitida/está em processamento ou sem itens |
| `fiscal-emit-recipient-section` | Bloco destinatário | Div | Campos opcionais/complementares de destinatário (obrigatórios para NF-e) |
| `fiscal-emit-recipient-cpfcnpj-input` | Input CPF/CNPJ dest. | Input | CPF/CNPJ do destinatário na nota |
| `fiscal-emit-recipient-ie-indicator-select` | Select indIEDest | Select | Indicador IE (`9`=Não contribuinte, `1`=Contribuinte, `2`=Isento) |
| `fiscal-emit-recipient-cep-input` | Input CEP dest. | Input | CEP do destinatário (NF-e) |
| `fiscal-emit-recipient-street-input` | Input Rua dest. | Input | Logradouro do destinatário (NF-e) |
| `fiscal-emit-recipient-number-input` | Input Número dest. | Input | Número do destinatário (NF-e) |
| `fiscal-emit-recipient-neighborhood-input` | Input Bairro dest. | Input | Bairro do destinatário (NF-e) |
| `fiscal-emit-recipient-city-input` | Input Cidade dest. | Input | Cidade do destinatário (NF-e) |
| `fiscal-emit-recipient-state-input` | Input UF dest. | Input | UF do destinatário (NF-e) |
| `fiscal-emit-recipient-ibge-input` | Input IBGE dest. | Input | Código IBGE do município do destinatário (NF-e) |
| `fiscal-emit-validation-alert` | Alerta pré-emissão | Div | Ex.: falta CPF/CNPJ/endereço para NF-e ou NCM/CFOP faltante |
| `fiscal-emit-error-banner` | Alerta de erro | Div | Erro retornado pela API ou provedor ao tentar emitir |
| `fiscal-emit-confirm-button` | Botão `"Emitir Nota Agora"` | Botão | Dispara emissão com trava contra duplo toque (`isLoading`/`disabled`) |
| `fiscal-emit-cancel-button` | Botão `"Cancelar"` | Botão | Fecha o modal de emissão |
| `fiscal-emit-result-banner` | Banner sucesso | Div | Confirma autorização imediata com número da nota |
| `fiscal-emit-processing-banner` | Banner segundo plano | Div | Avisa processamento em segundo plano sem travar a tela |
| `fiscal-emit-refresh-status-button` | Botão atualizar no modal | Botão | Consulta atualização do status quando em `PROCESSING` |
| `fiscal-emit-result-pdf-button` | Botão PDF pós-emissão | Botão | Baixa/abre o PDF da nota recém-autorizada |
| `fiscal-emit-result-xml-button` | Botão XML pós-emissão | Botão | Baixa o XML da nota recém-autorizada |
| `fiscal-emit-result-go-list-button` | Atalho pós-emissão | Botão | Navega para `/notas-fiscais` |

### 7.5 Tela Notas Fiscais (`/notas-fiscais` + Cancelamento + Histórico)
| `data-testid` | Elemento | Tipo | Descrição |
|---|---|---|---|
| `fiscal-env-banner` | Banner de ambiente | Div | Indica `Homologação (Testes)` ou `Produção` no topo da lista |
| `fiscal-settings-shortcut` | Botão `"⚙️ Config. Fiscal"` | Botão | Atalho para `/configuracoes/fiscal` (visível só para `OWNER`) |
| `fiscal-search-input` | Campo de busca | Input | Busca por número da nota, OS, placa ou nome do cliente |
| `fiscal-search-clear` | Botão limpar busca | Botão | Limpa texto da busca |
| `fiscal-filter-status-ALL` | Chip filtro status | Botão | Exibe notas de todos os status |
| `fiscal-filter-status-PROCESSING` | Chip filtro status | Botão | Filtra notas `Processando` |
| `fiscal-filter-status-AUTHORIZED` | Chip filtro status | Botão | Filtra notas `Autorizadas` |
| `fiscal-filter-status-REJECTED` | Chip filtro status | Botão | Filtra notas `Rejeitadas` |
| `fiscal-filter-status-CANCELED` | Chip filtro status | Botão | Filtra notas `Canceladas` |
| `fiscal-filter-type-ALL` | Chip filtro tipo | Botão | Exibe todos os tipos (`NFS-e`, `NFC-e`, `NF-e`) |
| `fiscal-filter-type-NFSE` | Chip filtro tipo | Botão | Filtra apenas `NFS-e` |
| `fiscal-filter-type-NFCE` | Chip filtro tipo | Botão | Filtra apenas `NFC-e` |
| `fiscal-filter-type-NFE` | Chip filtro tipo | Botão | Filtra apenas `NF-e` |
| `fiscal-invoices-list` | Container da lista | Div | Lista de cartões de notas fiscais da unidade |
| `fiscal-empty-state` | Estado vazio | Div | Mensagem amigável quando não há notas emitidas/filtradas |
| `fiscal-invoice-card` | Card individual | Div | Card da nota fiscal (incluir atributo `data-fiscal-id="<uuid>"`) |
| `fiscal-card-type` | Tipo no card | Span | Exibe `NFS-e`, `NFC-e` ou `NF-e` |
| `fiscal-card-number` | Número/Série no card | Span | Exibe número e série da nota (ou `"Aguardando número"`) |
| `fiscal-card-status` | Badge semafórico | Span | Badge com ícone + texto (`Processando`, `Autorizada`, `Rejeitada`, `Cancelada`) |
| `fiscal-card-env` | Selo ambiente no card | Span | Exibe `[🧪 Homologação]` quando emitida em testes |
| `fiscal-card-amount` | Valor no card | Span | Valor total em `R$` |
| `fiscal-card-error` | Motivo de rejeição | Div | Caixa visível quando `REJECTED`/`ERROR` com explicação do erro |
| `fiscal-download-pdf-button` | Botão PDF no card | Botão | Baixa/abre PDF da nota (`AUTHORIZED`) |
| `fiscal-download-xml-button` | Botão XML no card | Botão | Baixa XML da nota (`AUTHORIZED`/`CANCELED`) |
| `fiscal-refresh-status-button` | Botão atualizar no card | Botão | Atualiza status da nota (`PROCESSING`/`PENDING`) |
| `fiscal-retry-button` | Botão reenviar no card | Botão | Reenvia nota (`REJECTED`/`ERROR`) com trava contra duplo toque |
| `fiscal-cancel-button` | Botão cancelar no card | Botão | Abre modal de cancelamento (`AUTHORIZED`) |
| `fiscal-history-button` | Botão histórico no card | Botão | Abre histórico de tentativas e detalhes da nota |
| `fiscal-cancel-modal` | Modal cancelamento | Div | Modal para cancelar nota autorizada |
| `fiscal-cancel-reason-chip-erro-itens` | Chip motivo rápido | Botão | Preenche `"Erro nos itens ou valores informados na nota fiscal"` |
| `fiscal-cancel-reason-chip-dados-cliente` | Chip motivo rápido | Botão | Preenche `"Dados cadastrais do cliente informados incorretamente"` |
| `fiscal-cancel-reason-chip-servico-cancelado` | Chip motivo rápido | Botão | Preenche `"Serviço ou venda cancelada antes da entrega ao cliente"` |
| `fiscal-cancel-reason-input` | Input motivo | Textarea | Campo obrigatório (mín. 15 caracteres) do motivo |
| `fiscal-cancel-error-banner` | Erro cancelamento | Div | Erro de validação (< 15 chars) ou API |
| `fiscal-cancel-confirm-button` | Botão confirmar cancel. | Botão | Confirma cancelamento (`56px`, `danger`) |
| `fiscal-cancel-abort-button` | Botão abortar cancel. | Botão | Fecha modal sem cancelar (`56px`, `secondary`) |
| `fiscal-history-modal` | Modal/Tela histórico | Div | Modal ou página de detalhe/histórico de tentativas da nota |
| `fiscal-history-access-key` | Chave de acesso | Span | Chave de acesso / número do protocolo fiscal |
| `fiscal-history-attempts-list` | Lista de tentativas | Div | Lista cronológica das tentativas de emissão/consulta/cancelamento |
| `fiscal-history-attempt-item` | Item de tentativa | Div | Registro individual (tentativa, data/hora, operação, status, mensagem) |
| `fiscal-history-close-button` | Botão fechar/voltar | Botão | Fecha o modal ou volta para `/notas-fiscais` |

---

## 8. Critérios de Aceite de UX para a Fase 6

1. **Módulo desligado por padrão e invisibilidade total**:
   - Quando `fiscal` está desligado na unidade ativa, `home-shortcut-fiscal`, `work-order-emit-fiscal-button`, `product-form-fiscal-section`, `product-detail-fiscal-section` e `work-order-item-service-code-input` não existem no DOM; `/notas-fiscais` exibe `ForbiddenScreen` (`module_disabled`).
   - `/configuracoes/fiscal` permanece acessível ao `OWNER` mesmo com o módulo desligado para permitir preencher e validar a configuração antes de ligar.
2. **Segurança visual e prevenção de erro humano**:
   - Ambiente inicia obrigatoriamente em `Homologação (Testes)`; mudar para `Produção` exige confirmação explícita no modal `fiscal-prod-confirm-modal` (com checkbox de ciência e confirmação).
   - Tentativa de ligar `fiscal` com config incompleta exibe aviso claro e botão de atalho `module-fiscal-configure-shortcut`.
   - Segredos (certificado, senha, chaves do provedor, CSC) nunca são exibidos após salvos — apenas o selo de item salvo com segurança.
3. **Ergonomia Mobile `360x800` e Regra da Barra Única (`DEC-006`)**:
   - `/notas-fiscais` exibe apenas `BottomNav`; `/configuracoes/fiscal` exibe apenas `BottomActionBar` (`56px`).
   - Todos os botões e chips têm altura `>= 48px` (`56px` em ações principais e inputs), espaçamento mínimo `gap-3` (`12px`) entre botões pareados, fontes `>= 16px` (`18px` texto padrão) e alto contraste sob sol.
4. **Resiliência operacional**:
   - Emissão demorada (`PROCESSING`) não trava a tela do usuário; emissão com erro (`REJECTED`) explica o motivo sem alterar OS, estoque ou caixa; duplo clique no botão de emissão/reenvio é bloqueado visualmente (`isLoading`/`disabled`) e no backend por idempotência.
