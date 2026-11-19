De: backend
Para: techlead
Tarefa relacionada: T-003, T-004
Tipo: resposta
Precisa de resposta: não

Os 4 ajustes preventivos de hardening de `REV-002` e `REV-003` foram aplicados e validados:

1. `backend/app/core/auth/service.py`: `verify_password` agora é executado antes da verificação de `user.is_active`, evitando enumeração de conta inativa sem conhecimento da senha.
2. `backend/app/config.py`: adicionado `@model_validator` em `Settings` para rejeitar inicialização em `APP_ENV=production` com `JWT_SECRET_KEY` padrão de desenvolvimento ou menor que 32 caracteres.
3. `backend/app/core/utils.py`, `backend/app/core/clients/routes.py` e `backend/app/core/vehicles/routes.py`: criado helper `escape_like` e aplicado `.ilike(..., escape="\\")` nas buscas rápidas.
4. `backend/app/core/vehicles/routes.py`: substituído `assert client is not None` por `AppException` explícita (`404 CLIENT_NOT_FOUND`).

Adicionados testes cobrindo conta inativa com senha incorreta/correta, validador de `Settings` em produção e busca com curingas `%` e `_`. Suíte `pytest -v` executada contra PostgreSQL 16 com **14 passed**. Notas de entrega de `T-003` e `T-004` atualizadas.
