# Sistema de Gestão — Borracharia e Mecânica de Motos

Sistema web (PWA mobile-first) de gestão para dois negócios familiares operando no mesmo local:
- **Borracharia** (carros, motos, caminhões/ônibus e tratores/agrícolas)
- **Mecânica de Motos**

## Principais características
- **Separação operacional por unidade:** caixa, estoque, ordens de serviço, orçamentos, fiado, agendamentos, relatórios e notas fiscais são isolados por unidade.
- **Cadastros compartilhados:** clientes e veículos são compartilhados entre ambas as unidades.
- **Arquitetura modular (Núcleo + Módulos):** cada módulo é independente e pode ser ligado/desligado por unidade na tela *Configurações > Módulos* (respeitando dependências e preservando os dados).
- **Perfis de acesso:** `OWNER` (donos com acesso total às duas unidades) e `EMPLOYEE` (funcionários vinculados a uma unidade, sem acesso a custos, margens, caixa, relatórios ou configurações).
- **Stack:** React + Vite + TypeScript + Tailwind + `vite-plugin-pwa` (frontend), FastAPI + SQLAlchemy + Alembic (backend), PostgreSQL, Docker Compose, Nginx, Cloudflare Tunnel e backup automático com `pg_dump` + `rclone`.

## Estrutura do repositório
```text
docs/
  PROJETO.md                  # Especificação do produto
  PROTOCOLO.md                # Regras de coordenação da equipe
  ARQUITETURA.md              # Arquitetura, pastas, módulos, banco e segurança
  api/openapi.yaml            # Contrato oficial da API (fonte da verdade)
  design/                     # Design system, navegação e fluxos UX/UI
  fiscal/                     # Plano técnico e questionário fiscal para o contador
  coordenacao/                # Tarefas, bugs, revisões, decisões e mensagens
backend/                      # API FastAPI + SQLAlchemy + Alembic + pytest
frontend/                     # PWA React + TypeScript + Tailwind + Vitest
infra/                        # Dockerfiles, Nginx e guia de instalação
scripts/                      # Scripts operacionais (subir, parar, atualizar, logs, restore)
tests/e2e/                    # Suíte Playwright mobile-first (Android e iOS)
```

## Documentação de referência
- [Especificação do Produto](docs/PROJETO.md)
- [Protocolo da Equipe](docs/PROTOCOLO.md)
- [Arquitetura do Sistema](docs/ARQUITETURA.md)
- [Contrato da API (OpenAPI)](docs/api/openapi.yaml)
- [Registro de Decisões](docs/coordenacao/DECISOES.md)

## Fases do projeto
1. **Fase 1 (concluída e aprovada):** Infraestrutura, núcleo, autenticação, unidades, clientes, veículos e registro de módulos
2. **Fase 2 (concluída e aprovada):** Estoque
3. **Fase 3 (concluída e aprovada):** Orçamentos, Ordens de Serviço e WhatsApp (`wa.me`)
4. **Fase 4 (concluída e aprovada):** Caixa diário, Fiado / Contas a receber, Recibos PDF e Relatórios
5. **Fase 5 (concluída e aprovada — `REV-013`):** Agendamento, PWA final e Backup
6. **Fase 6 (em andamento):** Nota fiscal (`fiscal` — NFS-e, NFC-e, NF-e — entregue completo e desabilitado por padrão nas duas unidades)
