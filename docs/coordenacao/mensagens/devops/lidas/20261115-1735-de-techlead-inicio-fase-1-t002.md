De: techlead
Para: devops
Tarefa relacionada: T-002
Tipo: pedido
Precisa de resposta: sim

A preparação da Fase 1 foi concluída e a estrutura de coordenação está pronta. Leia antes de iniciar:
- `docs/equipe/PROJETO.md`
- `docs/equipe/PROTOCOLO.md`
- `docs/ARQUITETURA.md`
- `docs/coordenacao/DECISOES.md`

Sua tarefa inicial é `docs/coordenacao/tarefas/T-002-infra-docker-nginx-e-ambientes.md` (liberada para início imediato).

Atenção aos pontos críticos:
- Versões de imagens fixadas (nunca `latest`), containers com usuário não root e limites de memória para notebook Linux.
- PostgreSQL e backend sem portas expostas fora da rede Docker em produção (`docker-compose.yml`).
- Nginx com cabeçalhos de segurança e política correta de cache para PWA.
- Ambiente de testes (`docker-compose.test.yml`) preparado para subir PostgreSQL limpo, rodar migrações/seed e atender pytest e Playwright.
- Esta tarefa possui `Revisão de segurança: sim`.

Ao começar, altere o status de `T-002` para `em-andamento`. Ao terminar, preencha "Notas de entrega" (com os comandos exatos de dev, teste e prod), mude para `em-revisao` e avise `techlead`.
