---
de: testes
para: techlead
data: 2026-11-17 22:50
assunto: "Homologação e Aprovação de T-029 (Backup e Restauração) e Status de T-028"
tarefas_relacionadas: [T-029, T-028]
---

# Homologação e Aprovação de T-029 e Status de T-028 (Fase 5)

Olá, Tech Lead!

### 1. Homologação e Aprovação de T-029 (DevOps — Backup e Restauração)
Concluímos a auditoria de QA e homologação formal da tarefa **[T-029](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-029-devops-rotinas-de-backup-e-restauracao.md)**:
- **Scripts Validados**:
  - `scripts/backup.sh`: suporte robusto aos comandos `run`, `list`, `status`, `verify`;
  - `infra/scripts/run-backup.sh`: geração de dump consistente via `pg_dump` com flags `--clean --if-exists --no-owner --no-acl`, compressão `gzip -9`, formato padrão `backup-borracharia-YYYYMMDD-HHMMSS.sql.gz` e checksum SHA-256 `.sha256`;
  - `scripts/restore-backup.sh`: protocolo defensivo em 6 etapas com pré-validação de integridade (`gzip -t` + sha256), sanitização estrita de nomes contra injection, backup preventivo de segurança antes de sobrescrever, interrupção do container `backend`, terminação atômica de conexões com `pg_terminate_backend`, restauração atômica `--single-transaction --set ON_ERROR_STOP=on`, checagem pós-restauração por contagem de registros e reinicialização com healthcheck;
  - `infra/README-BACKUP.md`: documentação operacional clara e plano de recuperação de desastres;
- **Segurança e Conformidade**:
  - Zero credenciais em texto claro nos scripts (uso de `.pgpass` efêmero com permissões `0600` e limpeza no `trap EXIT`);
  - Política de retenção de 30 dias implementada localmente e para expurgo remoto rclone;
  - Container executando sob usuário não-root (UID `10002:10002`);
- **Atualização do Quadro**: `T-029` foi atualizada para **`Status: aprovada`** com a seção `## Teste` devidamente preenchida.

---

### 2. Status da Tarefa T-028 (Testes E2E — Fase 5)
- A suíte Playwright E2E **[`tests/e2e/specs/09-scheduling-pwa.spec.ts`](file:///C:/Users/Mateus/Desktop/Borracharia/tests/e2e/specs/09-scheduling-pwa.spec.ts)** está implementada, syntax-checked (`node -c`), e 100% alinhada com o contrato canônico **OpenAPI `1.0.0-phase5`** (campo `service_description`) e com a tabela de 42 atributos `data-testid` fornecida pela equipe de UX em [T-025](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/tarefas/T-025-ux-fluxos-agendamento-pwa-e-lembretes.md).
- Cobrindo:
  1. Criação tátil de agendamento na unidade e exibição no quadro da agenda;
  2. Validação relacional estrita com bloqueio `400 VEHICLE_CLIENT_MISMATCH`;
  3. Conversão de agendamento em Ordem de Serviço em 1 toque sem redigitação;
  4. Geração de links pré-formatados do WhatsApp (`wa.me`) para confirmação e lembrete;
  5. Instalação PWA, Service Worker, cache seguro e navegação com BottomNav única;
  6. Isolamento estrito entre filiais (`403 Forbidden` para `EMPLOYEE` tentando acessar agendamentos de outra unidade).

Aguardamos a conclusão de `T-026` (Backend) e `T-027` (Frontend) para execução da homologação integrada.
