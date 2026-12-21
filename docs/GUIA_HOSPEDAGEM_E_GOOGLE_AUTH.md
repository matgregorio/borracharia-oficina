# Guia Completo — Gestão de Usuários e Hospedagem 100% Gratuita (Neon + Google OAuth + Render + Vercel)

Este guia cobre duas necessidades essenciais do sistema **Borracharia e Mecânica de Motos**:

1. **Parte 1:** Como cadastrar, desativar, reativar e gerenciar **novos Donos e Funcionários** depois que o sistema estiver no ar.
2. **Parte 2:** Como colocar todo o sistema em produção **sem gastar nada (R$ 0/mês)** usando **Neon** (ou **Supabase**) + **Google Cloud OAuth** + **Render** + **Vercel**.

---

## Parte 1 — Como Cadastrar Novos Usuários (Donos e Funcionários) Posteriormente

O sistema utiliza login exclusivamente com **Conta Google** (`AUTH_GOOGLE_ONLY=true`), mas **apenas e-mails pré-autorizados** conseguem entrar. Nenhuma pessoa desconhecida consegue criar conta ou acessar os dados da oficina.

### 1.1. Cadastrar novo Dono ou Funcionário pelo próprio aplicativo

Qualquer usuário com perfil **Dono** pode liberar acesso em menos de 30 segundos, direto pelo celular ou computador:

1. Faça login no aplicativo com sua conta Google de **Dono**.
2. No menu principal (ou barra inferior no celular), acesse **Ajustes**.
3. Abra a seção **Equipe e Acessos**.
4. Toque no botão **`+ Cadastrar funcionário ou dono`**.
5. Preencha os campos do formulário:
   - **Nome completo:** nome como aparecerá nas OS, recibos e movimentações de caixa (ex.: `João da Silva`).
   - **E-mail Google:** endereço Gmail ou Google Workspace que a pessoa usa no celular/computador (ex.: `joao.oficina@gmail.com`). *Confira a ortografia antes de salvar.*
   - **Perfil:**
     - **Dono (`OWNER`):** acesso total às duas unidades (**Borracharia** e **Mecânica de Motos**), relatórios financeiros, lucros, ajustes e gestão da equipe.
     - **Funcionário (`EMPLOYEE`):** acesso operacional focado no dia a dia da oficina (OS, clientes, placas, estoque, caixa e agendamentos), restrito à unidade escolhida.
   - **Unidade:** selecione **`Borracharia`** ou **`Mecânica de Motos`** (obrigatório para funcionários; donos enxergam todas as unidades).
6. Clique em **Salvar**.

**Pronto!** A pessoa já pode abrir o link do aplicativo no celular, tocar em **Entrar com Google**, escolher o e-mail cadastrado e começar a usar imediatamente — sem precisar criar nem decorar senha.

---

### 1.2. Como desativar ou reativar um funcionário instantaneamente

Se um funcionário sair da oficina, trocar de celular ou precisar ter o acesso suspenso:

1. Acesse **Ajustes → Equipe e Acessos**.
2. Localize o usuário na lista.
3. Clique em **Desativar** (ou alterne o interruptor de status para inativo).
   - O acesso é **revogado imediatamente**: o usuário não consegue mais entrar nem continuar usando sessões abertas.
   - Todo o histórico anterior (OS criadas, recebimentos e registros de caixa) permanece preservado intacto para auditoria.
4. Caso a pessoa volte a trabalhar na oficina, basta clicar em **Reativar** na mesma tela para restaurar o acesso na hora.

---

### 1.3. Emergência: adicionar ou recuperar um Dono via variável `INITIAL_OWNER_EMAILS`

Se em algum momento você perder o acesso à sua conta Google ou precisar promover outro sócio como Dono diretamente pelo servidor (sem depender de login no app):

1. Acesse o painel do **Render** (`https://dashboard.render.com`) e abra o serviço **`borracharia-api`**.
2. No menu lateral, clique em **Environment**.
3. Localize a variável **`INITIAL_OWNER_EMAILS`**.
4. Adicione o novo e-mail Google separado por vírgula (sem espaços), por exemplo:
   ```text
   mateusgregorio178@gmail.com,outro.dono@gmail.com
   ```
5. Clique em **Save Changes** (o Render reinicia o serviço automaticamente).
6. Assim que o serviço voltar a ficar **Live**, o e-mail incluído já poderá clicar em **Entrar com Google** com permissão total de **Dono**.

---

## Parte 2 — Passo a Passo da Hospedagem 100% Gratuita

### Visão geral da arquitetura gratuita

| Camada | Provedor Gratuito | Função |
| --- | --- | --- |
| **Banco de Dados** | **Neon** (ou **Supabase**) | PostgreSQL gerenciado na nuvem com SSL |
| **Autenticação** | **Google Cloud OAuth 2.0** | Login seguro com conta Google (sem senhas) |
| **Backend API** | **Render** (`render.yaml`) | FastAPI + SQLAlchemy + Alembic em container Docker |
| **Frontend PWA** | **Vercel** (`frontend/vercel.json`) | Interface React/Vite instalável em iPhone e Android |

> **Pré-requisito:** suba este repositório para sua conta no **GitHub** (pode ser repositório **privado**, tanto o Render quanto a Vercel aceitam repositórios privados gratuitamente).

---

### Passo 1 — Criar o banco PostgreSQL gratuito (Neon ou Supabase)

#### Opção A (Recomendada): Neon (`neon.tech`)

1. Acesse [https://neon.tech](https://neon.tech) e crie uma conta gratuita (pode entrar com GitHub ou Google).
2. Clique em **Create a project**:
   - **Project name:** `borracharia-prod`
   - **Postgres version:** `16` (ou mais recente)
   - **Region:** escolha `AWS São Paulo (sa-east-1)` se disponível, ou `AWS US East (us-east-1)`.
3. Após criar o projeto, clique em **Connect** e copie a **Connection String** (aba **Direct** ou **Pooled**). Ela terá um formato parecido com:
   ```text
   postgresql://neondb_owner:SUA_SENHA@ep-exemplo-123456.us-east-1.aws.neon.tech/neondb?sslmode=require
   ```

#### Opção B (Alternativa): Supabase (`supabase.com`)

1. Acesse [https://supabase.com](https://supabase.com) e crie um projeto gratuito (região **South America — São Paulo**).
2. Clique em **Connect** (topo da tela) → aba **ORMs / Direct Connection** → selecione **Session Pooler** (importante: o plano gratuito do Render usa IPv4, e o *Session Pooler* do Supabase garante compatibilidade IPv4).
3. Copie a URI PostgreSQL e substitua `[YOUR-PASSWORD]` pela senha definida ao criar o projeto.

#### Formatação obrigatória da `DATABASE_URL`

O backend usa **SQLAlchemy 2 + driver `psycopg` (v3)**. Por isso, **troque o início** da URL de `postgresql://` (ou `postgres://`) para **`postgresql+psycopg://`** e garanta `?sslmode=require` no final:

```text
# ANTES (como o Neon/Supabase entrega):
postgresql://usuario:senha@ep-exemplo.aws.neon.tech/neondb?sslmode=require

# DEPOIS (formato exato para colar no Render):
postgresql+psycopg://usuario:senha@ep-exemplo.aws.neon.tech/neondb?sslmode=require
```

> **Dica:** se o Neon incluir `&channel_binding=require` no final da URL, você pode manter apenas `?sslmode=require` caso encontre erro de conexão. Guarde essa string formatada para o **Passo 3**.

---

### Passo 2 — Criar a credencial OAuth 2.0 Web Client no Google Cloud Console

1. Acesse [https://console.cloud.google.com](https://console.cloud.google.com) com sua conta Google.
2. No seletor de projetos no topo, clique em **Novo Projeto** (ex.: `Borracharia Oficina`) e selecione o projeto criado.
3. Configure a **Tela de Consentimento OAuth**:
   - No menu lateral, acesse **APIs e serviços → Tela de permissão OAuth** (ou **Google Auth Platform → Branding / Audience**).
   - Em **Tipo de usuário (Audience)**, selecione **Externo (External)** — isso permite login com qualquer conta `@gmail.com`.
   - Preencha:
     - **Nome do app:** `Oficina Borracharia`
     - **E-mail de suporte ao usuário:** `mateusgregorio178@gmail.com`
     - **E-mail do desenvolvedor:** `mateusgregorio178@gmail.com`
   - Salve as etapas. Em **Audience / Status de publicação**, clique em **Publicar aplicativo (Publish App)** para sair do modo de teste (para login básico de nome + e-mail, o Google não exige verificação demorada, e a segurança de quem acessa fica controlada pela whitelist de e-mails do próprio sistema).
4. Crie o **ID do cliente OAuth**:
   - No menu lateral, vá em **APIs e serviços → Credenciais** (ou **Google Auth Platform → Clients**).
   - Clique em **`+ Criar credenciais` → `ID do cliente OAuth`**.
   - **Tipo de aplicativo:** `Aplicativo da Web` (*Web application*).
   - **Nome:** `Oficina Borracharia PWA`.
   - Em **Origens JavaScript autorizadas (`Authorized JavaScript origins`)**, adicione:
     - A URL futura do seu app na Vercel (ex.: `https://borracharia-app.vercel.app`) — **sem barra `/` no final**! *(Se ainda não souber o nome exato da URL da Vercel, você pode cadastrar `http://localhost:5173` agora e adicionar a URL da Vercel assim que concluir o Passo 4.)*
   - *Obs.: não é obrigatório preencher URIs de redirecionamento, pois o app usa Google Identity Services (popup/One Tap).*
   - Clique em **Criar**.
5. Copie o **ID do cliente** exibido no modal, no formato:
   ```text
   123456789012-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com
   ```
   Guarde esse valor — você usará o **mesmo** Client ID no **Render** (`GOOGLE_CLIENT_ID`) e na **Vercel** (`VITE_GOOGLE_CLIENT_ID`).

---

### Passo 3 — Subir o Backend no Render (Blueprint gratuito via `render.yaml`)

Este repositório já inclui o arquivo **`render.yaml`** pronto na raiz e o **`infra/backend.Dockerfile`** preparado para porta dinâmica (`$PORT`), migrações Alembic e seed automático.

1. Acesse [https://dashboard.render.com](https://dashboard.render.com) e faça login com sua conta **GitHub**.
2. Clique em **`New +`** → **`Blueprint`**.
3. Selecione o repositório GitHub do projeto e clique em **Connect**.
4. O Render lerá automaticamente o arquivo `render.yaml` e mostrará o serviço **`borracharia-api`** no plano **Free**, já configurado com:
   - `APP_ENV=production`
   - `AUTH_GOOGLE_ONLY=true`
   - `RUN_MIGRATIONS=true`
   - `RUN_SEED=true`
   - `INITIAL_OWNER_EMAILS=mateusgregorio178@gmail.com`
   - `TZ=America/Sao_Paulo`
   - `JWT_SECRET_KEY` e `FISCAL_ENCRYPTION_KEY` **geradas automaticamente** com segurança.
5. Preencha apenas as **3 variáveis solicitadas** (`sync: false`):

   | Variável | Valor a preencher |
   | --- | --- |
   | `DATABASE_URL` | Connection string do Passo 1 começando com `postgresql+psycopg://...` |
   | `GOOGLE_CLIENT_ID` | ID do cliente OAuth do Passo 2 (`...apps.googleusercontent.com`) |
   | `CORS_ORIGINS` | URL do Frontend na Vercel, ex.: `https://borracharia-app.vercel.app` (**sem `/` no final**). Se ainda não criou na Vercel, coloque `https://temporario.vercel.app` e atualize ao final do Passo 4. |

6. Clique em **Apply** (ou **Deploy Blueprint**) e aguarde o build da imagem Docker (leva ~3 a 5 minutos na primeira vez).
7. Quando o status ficar **Live**, copie a URL pública gerada pelo Render (ex.: `https://borracharia-api.onrender.com`) e teste no navegador:
   ```text
   https://SUA-API.onrender.com/api/v1/health
   ```
   A resposta deve ser:
   ```json
   {"status":"ok","database":"connected"}
   ```

> **Sobre o plano gratuito do Render:** após 15 minutos sem nenhum acesso, o servidor entra em modo econômico (*sleep*) e leva cerca de 30–50 segundos para acordar na primeira requisição do dia. Durante o expediente ativo da oficina, ele permanece acordado e rápido.

---

### Passo 4 — Subir o Frontend PWA na Vercel e testar o primeiro login

O arquivo **`frontend/vercel.json`** já está configurado com rewrite SPA para React Router, cache correto do PWA e o cabeçalho obrigatório `Cross-Origin-Opener-Policy: same-origin-allow-popups` (necessário para o popup do Google funcionar sem bloqueio).

1. Acesse [https://vercel.com](https://vercel.com) e faça login com sua conta **GitHub**.
2. Clique em **`Add New...` → `Project`** e importe o repositório do projeto.
3. Em **Configure Project**, atenção máxima ao campo **Root Directory**:
   - Clique em **Edit** ao lado de **Root Directory** e selecione **`frontend`**.
   - O **Framework Preset** será detectado automaticamente como **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
4. Expanda a seção **Environment Variables** e cadastre as **3 variáveis** abaixo:

   | Variável | Valor |
   | --- | --- |
   | `VITE_API_BASE_URL` | `https://SUA-API.onrender.com/api/v1` *(URL do Render do Passo 3 + `/api/v1`, sem barra final)* |
   | `VITE_GOOGLE_CLIENT_ID` | Mesmo Client ID do Passo 2 (`...apps.googleusercontent.com`) |
   | `VITE_GOOGLE_ONLY` | `true` |

5. Clique em **Deploy** e aguarde cerca de 1 minuto.
6. Copie a URL final gerada pela Vercel (ex.: `https://borracharia-app.vercel.app`) e **sincronize essa URL exata (sem `/` no final)** nos dois painéis anteriores:
   - **No Google Cloud Console** → Credenciais → seu Web Client → **Authorized JavaScript origins** → adicione `https://SEU-APP.vercel.app` → **Salvar**. *(Pode levar 1–5 minutos para o Google propagar a origem.)*
   - **No Render** → `borracharia-api` → **Environment** → atualize **`CORS_ORIGINS`** para `https://SEU-APP.vercel.app` → **Save Changes**.

#### Testando o primeiro login e instalando no celular (PWA)

1. Abra `https://SEU-APP.vercel.app` no navegador.
2. Clique em **Entrar com Google** e selecione a conta **`mateusgregorio178@gmail.com`**.
3. O sistema autentica o token Google no backend, reconhece o e-mail configurado em `INITIAL_OWNER_EMAILS` e abre o painel completo de **Dono** com as unidades **Borracharia** e **Mecânica de Motos**.
4. **Instale como aplicativo no celular:**
   - **iPhone (Safari):** toque no ícone de **Compartilhar** (quadrado com seta para cima) → **Adicionar à Tela de Início** → **Adicionar**.
   - **Android (Chrome):** toque no menu **⋮** → **Instalar aplicativo** (ou **Adicionar à tela inicial**).

---

## Solução Rápida de Problemas (Troubleshooting)

| Sintoma | Causa provável | Como resolver |
| --- | --- | --- |
| Erro `origin_mismatch` ou botão Google não abre | URL da Vercel não está cadastrada em `Authorized JavaScript origins` ou tem `/` no final | No Google Cloud Console, adicione exatamente `https://seu-app.vercel.app` (sem barra final) e aguarde até 5 minutos. |
| Erro de **CORS** no navegador ao tentar logar | `CORS_ORIGINS` no Render diferente da URL da Vercel | No Render → **Environment**, deixe `CORS_ORIGINS=https://seu-app.vercel.app` (sem `/` no final) e salve. |
| Backend falha ao subir no Render com erro de driver PostgreSQL | `DATABASE_URL` usando `postgresql://` ou `postgres://` em vez de `postgresql+psycopg://` | Troque o prefixo para `postgresql+psycopg://` e mantenha `?sslmode=require`. |
| Popup do Google fecha ou falha com aviso `COOP` no console | `Root Directory` na Vercel não apontou para `frontend` (não leu `frontend/vercel.json`) | Na Vercel → **Settings → General → Root Directory**, configure `frontend` e faça Redeploy. |
| Primeira requisição demora ~40 segundos | Plano gratuito do Render saindo de *sleep* após 15 min ocioso | Comportamento normal do plano Free; aguarde alguns segundos e tente novamente. |
| Mensagem de e-mail não autorizado ao fazer login | O e-mail Google ainda não foi cadastrado na equipe | Peça a um Dono para cadastrar em **Ajustes → Equipe e Acessos → + Cadastrar funcionário ou dono** (ou use `INITIAL_OWNER_EMAILS` em caso de emergência). |
