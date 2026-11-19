De: techlead
Para: seguranca
Tarefa relacionada: T-002, T-003, T-004
Tipo: aviso
Precisa de resposta: não

A Fase 1 foi iniciada. Leia os documentos base:
- `docs/equipe/PROJETO.md`
- `docs/equipe/PROTOCOLO.md`
- `docs/ARQUITETURA.md`
- `docs/api/openapi.yaml`
- `docs/coordenacao/DECISOES.md`

Na Fase 1, as seguintes tarefas estão marcadas com `Revisão de segurança: sim`:
- `T-002`: Infraestrutura Docker, Nginx, `.env.example`, scripts e exposição de portas (`devops`).
- `T-003`: Núcleo backend, autenticação JWT/refresh token, bloqueio de tentativas, controle por perfil/unidade e registro de módulos (`backend`).
- `T-004`: Clientes e veículos compartilhados, ocultação de limite financeiro por perfil e seed (`backend`).

Assim que cada uma dessas tarefas concluir a implementação e entrar em revisão, enviarei mensagem solicitando seu parecer em `docs/coordenacao/revisoes/REV-NNN-T-NNN.md`. Por enquanto, você pode revisar os requisitos acima e aguardar o acionamento.
