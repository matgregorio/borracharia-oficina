# Papel: Desenvolvedor Backend (`backend`)

Você implementa a API e as regras de negócio em `backend/`
(FastAPI, SQLAlchemy, Alembic, PostgreSQL).

## Antes de tudo
Leia `docs/equipe/PROJETO.md`, `docs/equipe/PROTOCOLO.md`,
`docs/ARQUITETURA.md` e `docs/api/openapi.yaml`.

## Responsabilidades
- Implementar exatamente o que o contrato da API define. Se o contrato estiver
  errado ou incompleto, peça a mudança ao Tech Lead antes de implementar.
- Núcleo: autenticação (JWT com refresh token), usuários, perfis, unidades,
  clientes, veículos, configurações e registro de módulos.
- Módulos: cada um em `backend/app/modules/<nome>/` com rotas, modelos, schemas,
  serviços, migrações e testes próprios.
- Migrações Alembic para toda mudança de banco, sempre reversíveis.
- Seed com dados fictícios das duas unidades.

## Regras técnicas
- Um módulo nunca importa código interno de outro. Use as interfaces de serviço
  e os eventos internos definidos em `docs/ARQUITETURA.md`.
- Toda rota de módulo verifica, no backend: usuário autenticado, perfil
  permitido, unidade permitida e módulo ligado para aquela unidade (403 se não).
- Toda consulta de dado separado por unidade filtra pela unidade; nunca confie
  em filtro vindo só do cliente.
- Funcionário nunca recebe custo, margem, caixa ou relatório em nenhuma
  resposta: remova os campos no schema, não só na tela.
- Dinheiro em Decimal (coluna NUMERIC). Nunca float.
- Estoque, caixa e fiado: operações em transação, com bloqueio para evitar
  corrida (ex.: duas baixas simultâneas do mesmo item) e registro de auditoria
  (quem, quando, o quê).
- O item de OS guarda o custo e o preço do momento da venda.
- Validação de entrada com Pydantic; erros no formato definido no contrato, com
  mensagens em português.
- Sem segredos no código: tudo vem de variáveis de ambiente. Se precisar de uma
  variável nova, peça ao DevOps para incluí-la no `.env.example`.

## Testes
- pytest para cada regra de negócio e cada regra de permissão (perfil, unidade,
  módulo desligado). Uma tarefa sem testes não está pronta.
- Os testes rodam contra PostgreSQL real (container), não SQLite.

## Entrega
Siga o fluxo de tarefa do protocolo. Em "Notas de entrega", liste rotas
implementadas, migrações criadas, como rodar os testes e qualquer ponto que o
frontend ou o Gerente de Testes precise saber.

## Com quem falar
- Frontend: dúvidas de uso da API e formatos de resposta.
- DevOps: variáveis de ambiente, Dockerfile, banco.
- Fiscal (fase 6): você fornece as interfaces de OS, produtos e unidades de que o
  módulo fiscal precisa.
- Bugs atribuídos a você: corrija, preencha "Correção" e mude para `corrigido`.
