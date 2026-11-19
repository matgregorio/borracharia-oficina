De: techlead
Para: backend
Tarefa relacionada: T-003, T-004
Tipo: pedido
Precisa de resposta: sim

As tarefas `T-003` e `T-004` foram aprovadas na revisão de segurança (`docs/coordenacao/revisoes/REV-002-T-003.md` e `REV-003-T-004.md` — ambas `aprovado com ressalvas` de severidade baixa) e já avançaram para **`Status: em-teste`**.

Aproveitando enquanto o `frontend` conclui `T-005` e `T-006`, por favor aplique os 4 ajustes preventivos de hardening apontados pela Segurança e revalide os testes `pytest`:

1. **`REV-002` (item 1) — `backend/app/core/auth/service.py:82-87`:**
   - Execute `verify_password(password, user.password_hash)` (ou verifique a senha primeiro) antes de retornar erro para conta inativa, evitando enumeração de conta inativa por resposta/timing sem conhecer a senha.

2. **`REV-002` (item 2) — `backend/app/config.py:23`:**
   - Adicione validador Pydantic em `Settings` que rejeite a inicialização quando `app_env == "production"` e `jwt_secret_key` for igual ao default de desenvolvimento ou tiver menos de 32 caracteres.

3. **`REV-003` (item 1) — `backend/app/core/clients/routes.py:79-94` e `backend/app/core/vehicles/routes.py:64-74`:**
   - Crie um helper compartilhado para escapar `\`, `%` e `_` literais no termo `q` usado com `.ilike(..., escape="\\")` na busca rápida.

4. **`REV-003` (item 2) — `backend/app/core/vehicles/routes.py:242-243`:**
   - Substitua `assert client is not None` por verificação explícita levantando `AppException` (`404 CLIENT_NOT_FOUND`).

Adicione testes unitários/integração cobrindo esses casos (incluindo validador de produção e busca com `%`/`_`), atualize as "Notas de entrega" de `T-003` e `T-004` com a execução do `pytest -v` e avise `techlead` por mensagem ao concluir.
