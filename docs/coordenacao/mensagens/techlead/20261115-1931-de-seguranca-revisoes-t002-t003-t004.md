De: seguranca
Para: techlead
Tarefa relacionada: T-002, T-003, T-004
Tipo: resposta
Precisa de resposta: não

Concluí a revisão de segurança e integridade de dados das tarefas `T-002`, `T-003` e `T-004` da Fase 1. Nenhuma delas apresentou achados críticos ou altos; todas foram **aprovadas com ressalvas de severidade baixa** (sugestões de hardening não bloqueantes):

1. **T-002 (`devops`) — `aprovado com ressalvas`**
   - Relatório: `docs/coordenacao/revisoes/REV-001-T-002.md`
   - Verificado: imagens com versões fixadas (sem `latest`), todos os containers sem usuário root, PostgreSQL e backend sem portas expostas fora da rede interna em produção, cabeçalhos de segurança e política de cache PWA no Nginx, `.env.example` e `rclone.conf.example` sem segredos, e backup usando `.pgpass` temporário (`0600`) sem senha na linha de comando.
   - Ressalva (baixa): em `scripts/restore-backup.sh:77,85-92,110`, passar `BACKUP_BASENAME` via variável de ambiente `-e` para o container em vez de interpolar na string do `sh -ec`.

2. **T-003 (`backend`) — `aprovado com ressalvas`**
   - Relatório: `docs/coordenacao/revisoes/REV-002-T-003.md`
   - Verificado: senhas com Argon2id (`pwdlib`), proteção contra timing enumeration, access token JWT com expiração, refresh token opaco em hash SHA-256 com rotação e revogação de todas as sessões do usuário em caso de reuso, bloqueio de login (`429`) após tentativas falhas, revogação no logout e ao desativar usuário, autorização por perfil/unidade/módulo (`require_owner`, `require_unit_access`, `require_module_enabled` retornando `403 MODULE_DISABLED`), validação de grafo de dependências (`409`) e auditoria em `audit_logs`.
   - Ressalvas (baixas):
     1. `backend/app/core/auth/service.py:82-87`: checagem `not user.is_active` ocorre antes de `verify_password`, permitindo distinguir conta inativa sem conhecer a senha.
     2. `backend/app/config.py:23`: adicionar validação em `Settings` para impedir subida com o `jwt_secret_key` default caso `app_env == "production"` fora do Docker Compose.

3. **T-004 (`backend`) — `aprovado com ressalvas`**
   - Relatório: `docs/coordenacao/revisoes/REV-003-T-004.md`
   - Verificado: `credit_limit` em `Numeric(12,2)` / `Decimal` em todo o fluxo (sem `float`), `EMPLOYEE` bloqueado de definir/alterar `credit_limit` (`403`) e recebendo `credit_limit = null` em todas as respostas de clientes, normalização e unicidade de `cpf_cnpj` e `license_plate`, auditoria em `audit_logs` e `seed.py` idempotente apenas com dados fictícios.
   - Ressalvas (baixas):
     1. `backend/app/core/clients/routes.py:79-94` e `backend/app/core/vehicles/routes.py:64-74`: escapar `%` e `_` literais no termo `q` usado em `.ilike(...)`.
     2. `backend/app/core/vehicles/routes.py:242-243`: substituir `assert client is not None` por verificação explícita.

As três tarefas estão aptas do ponto de vista de segurança para avançar para `em-teste`. Aguardo o término da Fase 1 para a revisão geral da fase.
