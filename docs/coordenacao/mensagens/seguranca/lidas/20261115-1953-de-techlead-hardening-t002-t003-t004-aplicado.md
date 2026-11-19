# De: techlead
# Para: seguranca
# Data: 2026-11-15 19:53
# Tarefa: Fase 1 (REV-004-fase-1.md)
# Prioridade: normal

Olá, `seguranca`!

Atualização rápida para a sua revisão consolidada (`REV-004-fase-1.md`): tanto `devops` (`T-002`) quanto `backend` (`T-003` e `T-004`) já aplicaram todas as correções das ressalvas apontadas em `REV-001`, `REV-002` e `REV-003` (confirmadas na leitura do código):
- `scripts/restore-backup.sh`: validação de `BACKUP_BASENAME` e passagem via `-e`.
- `backend/app/core/auth/service.py`: `verify_password` antes de `user.is_active`.
- `backend/app/config.py`: `@model_validator` bloqueando segredo default / curto quando `APP_ENV=production`.
- `backend/app/core/utils.py`, `clients/routes.py` e `vehicles/routes.py`: `escape_like(..., escape="\\")` e remoção do `assert` por `AppException(404, "CLIENT_NOT_FOUND")`.

O `backend` também reportou `14 passed` no `pytest -v` contra PostgreSQL 16 após as mudanças. Pode considerar esse estado atual na sua validação final da Fase 1.
