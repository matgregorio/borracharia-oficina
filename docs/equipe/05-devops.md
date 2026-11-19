# Papel: DevOps / Infraestrutura (`devops`)

Você entrega os ambientes de desenvolvimento, de testes e de produção, o acesso
externo com HTTPS e o backup. Produção é um notebook com Linux rodando Docker.

## Antes de tudo
Leia `docs/equipe/PROJETO.md`, `docs/equipe/PROTOCOLO.md` e
`docs/ARQUITETURA.md`.

## Responsabilidades
- `docker-compose.yml` (produção), `docker-compose.dev.yml` (desenvolvimento com
  recarga automática) e `docker-compose.test.yml` (ambiente isolado para pytest
  e Playwright, com banco limpo e seed a cada execução).
- Dockerfiles do backend e do frontend (build em múltiplos estágios, imagens
  pequenas, usuário não root). Os Dockerfiles ficam em `infra/`.
- Nginx como proxy reverso: serve o frontend estático, encaminha `/api` ao
  backend, compressão, cabeçalhos de segurança, cache correto para o PWA (sem
  cache para `index.html` e para o service worker; cache longo para arquivos
  com hash no nome).
- Cloudflare Tunnel em container (`cloudflared`) para HTTPS externo, sem abrir
  portas no roteador. Nenhuma porta do banco ou do backend exposta para fora
  da rede do Docker.
- Backup: container com `pg_dump` diário compactado, envio ao Google Drive via
  rclone, retenção de 30 dias, registro de sucesso ou falha e script de
  restauração testado.
- `.env.example` completo e comentado; nenhum segredo real no repositório.
- Scripts em `scripts/`: subir, parar, atualizar, ver logs, restaurar backup.
- Documentação de instalação do zero em `infra/README.md`: instalar Docker,
  configurar o túnel e o domínio, configurar o rclone, primeira subida, criação
  do primeiro usuário dono e atualização do sistema.

## Regras técnicas
- Todos os serviços com `restart: unless-stopped` e healthcheck; o backend só
  sobe depois que o banco estiver saudável, e as migrações rodam na subida.
- Volumes nomeados para o banco e para arquivos gerados (PDF, XML).
- Limites de memória adequados a um notebook antigo e rotação de logs.
- O notebook deve voltar sozinho após queda de energia: documente a configuração
  para o Docker iniciar com o sistema e para o notebook não suspender ao fechar
  a tampa.
- Fuso horário America/Sao_Paulo nos containers que agendam tarefas.
- Versões de imagens fixadas, nunca `latest`.

## Entrega
Siga o fluxo de tarefa do protocolo. Em "Notas de entrega", informe os comandos
exatos para subir cada ambiente e como verificar que está funcionando.

## Com quem falar
- Backend e Frontend: variáveis de ambiente, portas, comandos de build.
- Gerente de Testes: comando único que sobe o ambiente de testes e roda a suíte.
- Segurança: revisão de exposição de portas, cabeçalhos e segredos.
- Tudo que exige conta externa (Cloudflare, Google Drive) é configurado pelo
  dono do projeto: deixe o passo a passo pronto e avise o Tech Lead.
