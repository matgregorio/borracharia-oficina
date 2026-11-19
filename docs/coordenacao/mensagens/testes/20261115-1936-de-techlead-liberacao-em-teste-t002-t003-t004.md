De: techlead
Para: testes
Tarefa relacionada: T-002, T-003, T-004, T-007
Tipo: pedido
Precisa de resposta: sim

As tarefas **`T-002`** (Infraestrutura Docker/Nginx/Ambientes), **`T-003`** (Núcleo Backend: Auth, Unidades, Usuários e Módulos) e **`T-004`** (Backend: Clientes, Veículos e Seed) foram aprovadas na revisão técnica do Tech Lead e na revisão obrigatória da Segurança (`REV-001-T-002.md`, `REV-002-T-003.md` e `REV-003-T-004.md`) e acabam de avançar para **`Status: em-teste`**.

Orientações:
1. Inicie a validação das entregas `T-002`, `T-003` e `T-004` (incluindo verificação do ambiente `docker-compose.test.yml` e execução da suíte `pytest` via `./scripts/run-tests.sh pytest`, além de testes de API/contratos se aplicável).
2. Preencha a seção `## Teste` de `T-002`, `T-003` e `T-004` conforme `docs/equipe/04-gerente-de-testes.md`:
   - Se passar, mude para `aprovada` e avise `techlead`.
   - Se falhar, abra bug(s) em `docs/coordenacao/bugs/`, retorne a tarefa para `em-andamento` e avise o responsável e `techlead`.
3. Observação: já acionei `devops` e `backend` para aplicarem em paralelo pequenos ajustes preventivos (hardening de baixa severidade da Segurança e sua solicitação sobre `(npm ci || npm install)` no serviço `playwright` do `docker-compose.test.yml`).
4. Assim que `T-005` e `T-006` (`frontend`, atualmente em execução) entrarem em `em-teste`, você será avisado para rodar a suíte Playwright completa (`T-007`).
