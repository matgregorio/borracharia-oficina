# Projeto: Sistema de gestão para borracharia e mecânica de motos

Este arquivo é a especificação do produto. Todas as sessões devem lê-lo antes de
trabalhar. Só o Tech Lead pode alterá-lo, e apenas com aprovação do dono do
projeto (o humano que conduz as sessões).

## Contexto
Dois negócios familiares dividem o mesmo local: uma BORRACHARIA (atende carros,
motos, caminhões/ônibus e tratores/agrícolas) e uma MECÂNICA DE MOTOS. Hoje tudo
é controlado em caderno. Objetivo principal: controlar estoque e lucro.
O sistema é exclusivo para esses dois negócios (não é multiempresa/SaaS).

## Regras de negócio centrais
- Dois negócios ("unidades") no mesmo sistema. Caixa, estoque, ordens de serviço,
  fiado e relatórios são SEPARADOS por unidade.
- O cadastro de clientes e veículos é COMPARTILHADO entre as unidades.
- Os dois donos podem ver os dados e o financeiro de ambas as unidades.
- Perfis: DONO (acesso total) e FUNCIONÁRIO (vinculado a uma unidade; abre e
  atualiza ordens de serviço e consulta estoque, mas NÃO vê custos, margens,
  caixa, relatórios nem configurações).
- Formas de pagamento: Pix e fiado (cadastro extensível).

## Arquitetura modular (requisito crítico)
- O sistema é um núcleo + módulos independentes. Núcleo: autenticação, usuários,
  perfis, unidades, clientes, veículos e configurações.
- Cada módulo fica em sua própria pasta no backend (rotas, modelos, serviços,
  migrações e testes) e no frontend (telas, rotas e itens de menu), e se registra
  no núcleo por um registro central de módulos.
- Módulos não importam código uns dos outros diretamente: comunicam-se por
  interfaces de serviço e eventos internos (ex.: "OS finalizada" → o Estoque dá
  baixa, o Caixa lança a entrada). Cada módulo declara suas dependências.
- Tela "Configurações > Módulos" (só donos): liga/desliga cada módulo POR
  UNIDADE. A configuração fica no banco.
- Módulo desligado: some do menu e das telas daquela unidade, e a API responde
  403 nas rotas dele. Os dados são preservados e voltam ao religar.
- Não é possível desligar um módulo do qual outro módulo ativo dependa; o sistema
  avisa com clareza.
- Deve ser possível criar um módulo novo sem alterar os existentes.

## Módulos
1. Orçamentos: itens de serviço e de produto; converter em ordem de serviço.
2. Ordem de serviço (OS): status Orçamento → Aprovado → Em andamento → Pronto →
   Entregue/Pago (ou Cancelado); responsável; histórico por cliente e por placa;
   guardar o custo de cada item no momento da venda.
3. Estoque: produtos com preço de custo, preço de venda e margem; estoque mínimo
   com alerta; pneus com medida, marca e condição (novo/usado); fornecedores;
   entradas de compra; ajustes manuais com motivo; histórico de movimentações;
   baixa automática pelos itens da OS.
4. Caixa diário: entradas e saídas por unidade, despesas, fechamento do dia.
5. Fiado / contas a receber: data de vencimento, pagamentos parciais, limite por
   cliente (avisar ao ultrapassar, com liberação pelo dono), tela de atrasados.
6. Agendamento: agenda simples por unidade, com vínculo a cliente e veículo.
7. WhatsApp: em cada etapa (orçamento, aprovado, em andamento, pronto, cobrança
   de fiado), botão que abre o WhatsApp via link wa.me com mensagem pré-preenchida
   a partir de modelos editáveis. NÃO usar API de envio automático.
8. Recibos: PDF para qualquer OS ou pagamento.
9. Relatórios (só donos): faturamento, custo e lucro por período e por unidade;
   produtos e serviços mais vendidos; fiado em aberto; estoque baixo.
10. Nota fiscal: totalmente IMPLEMENTADO, porém DESABILITADO por padrão nas duas
    unidades.
    - Tipos: NFS-e (serviços), NFC-e (venda ao consumidor) e NF-e (produtos).
    - Emissão apenas MANUAL, pelo botão "Emitir nota" na OS; nunca automática.
      O usuário escolhe o tipo, e os itens da OS são separados em serviços e
      produtos.
    - Interface `FiscalProvider` com duas implementações: uma fake (padrão, para
      desenvolvimento e testes) e um adaptador real para um provedor de API
      fiscal, selecionado por configuração. O adaptador fica isolado para que
      trocar de provedor não afete o restante.
    - Configuração fiscal por unidade (cada uma é um emitente): CNPJ, inscrições,
      regime tributário, série e numeração, ambiente (homologação/produção),
      certificado A1 e credenciais do provedor, armazenados de forma criptografada.
    - Campos fiscais em produtos e serviços (NCM, CFOP, código de serviço etc.)
      visíveis apenas quando o módulo estiver ligado.
    - Consultar status, baixar PDF/XML, cancelar nota e guardar o histórico de
      tentativas e erros de cada emissão.
    - Só é possível ligar o módulo se a configuração fiscal da unidade estiver
      completa; começa sempre em homologação.

## Interface (requisito crítico)
- PWA instalável em Android e iOS (manifest, service worker, ícones, tela cheia).
- Mobile-first, em português do Brasil, valores em R$ e datas em dd/mm/aaaa.
- Um dos donos tem BAIXA familiaridade com celular (usa Android); o outro tem
  alta (usa iOS). Botões grandes, textos grandes, alto contraste, poucas opções
  por tela, fluxos de no máximo 3 passos para as tarefas comuns (nova OS, receber
  pagamento, lançar fiado), busca por placa ou nome em destaque, confirmação
  antes de ações destrutivas.
- Login com usuário e senha, sessão longa no aparelho; os donos gerenciam os
  funcionários.
- Tela inicial por unidade com atalhos apenas para os módulos ligados.

## Stack e infraestrutura
- Frontend: React + Vite + TypeScript + Tailwind, com vite-plugin-pwa.
- Backend: FastAPI + SQLAlchemy + Alembic, autenticação JWT com refresh token,
  autorização por perfil, unidade e módulo validada no backend.
- Banco: PostgreSQL.
- Deploy: Docker Compose em Linux (notebook usado como servidor), com Nginx como
  proxy reverso servindo o frontend e a API.
- Acesso externo com HTTPS via Cloudflare Tunnel (container cloudflared), sem
  abrir portas no roteador.
- Backup: container com pg_dump diário, compactado, enviado ao Google Drive via
  rclone, com retenção de 30 dias e script de restauração documentado.
- Todos os serviços com restart automático; segredos em arquivo .env (com
  .env.example); README com instalação passo a passo.

## Qualidade
- Valores monetários em Decimal, nunca float.
- Operações de estoque e de caixa em transações; registrar quem fez cada ação.
- Testes automatizados para estoque, fiado, caixa, permissões, liga/desliga de
  módulos e emissão fiscal com o provedor fake.
- Dados de exemplo (seed) com as duas unidades para demonstração.

## Fases
1. Infraestrutura, núcleo, autenticação e registro de módulos
2. Estoque
3. Orçamentos, OS e mensagens de WhatsApp
4. Caixa, fiado, recibos e relatórios
5. Agendamento, PWA final e backup
6. Nota fiscal (entregue desabilitada)

Uma fase só começa quando a anterior foi aprovada pelo dono do projeto.
