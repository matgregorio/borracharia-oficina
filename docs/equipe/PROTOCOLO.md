# Protocolo da equipe

Regras comuns a todas as sessões. Leia antes do arquivo do seu papel. Em caso de
conflito entre este protocolo e o arquivo do papel, vale este protocolo.

## Papéis e pastas
Cada sessão só cria e edita arquivos dentro das suas pastas. Para mudar algo
fora delas, envie uma mensagem ao dono da pasta.

| Papel (id)            | Pastas que pode editar                                   |
|-----------------------|----------------------------------------------------------|
| Tech Lead (`techlead`)| `docs/` (exceto subpastas de outros papéis), `README.md` |
| Backend (`backend`)   | `backend/`                                               |
| Frontend (`frontend`) | `frontend/`                                              |
| Testes (`testes`)     | `tests/e2e/`, `docs/coordenacao/bugs/`                   |
| DevOps (`devops`)     | `infra/`, `docker-compose*.yml`, `.env.example`, `scripts/` |
| UX/UI (`ux`)          | `docs/design/`                                           |
| Segurança (`seguranca`)| `docs/coordenacao/revisoes/` (somente leitura no código) |
| Fiscal (`fiscal`)     | `backend/app/modules/fiscal/`, `frontend/src/modules/fiscal/` (só na fase 6) |

Exceções válidas para todos: criar mensagens na caixa de entrada de outro papel
e atualizar o status e as notas de entrega das próprias tarefas.

## Git
- SOMENTE o Tech Lead executa comandos git que alteram o repositório (add,
  commit, branch, merge, reset, checkout, stash, push).
- As demais sessões podem usar apenas `git status`, `git diff` e `git log`.
- Nenhum código é commitado sem passar pelo fluxo de tarefa abaixo.

## Tarefas
- Local: `docs/coordenacao/tarefas/T-NNN-descricao-curta.md` (um arquivo por tarefa).
- Só o Tech Lead cria tarefas e define responsável, dependências e critérios de
  aceite. Quem identificar trabalho necessário pede uma tarefa por mensagem.
- Ninguém trabalha sem tarefa atribuída.

Modelo:

```
# T-NNN — Título
- Responsável: <id do papel>
- Fase: <1 a 6>
- Status: a-fazer | em-andamento | em-revisao | em-teste | aprovada | concluida | bloqueada
- Depende de: T-XXX, T-YYY
- Revisão de segurança: sim | não

## Descrição
## Critérios de aceite
## Notas de entrega   (preenchido pelo responsável: o que mudou, arquivos, como testar)
## Revisão            (preenchido pelo Tech Lead e, se houver, pela Segurança)
## Teste              (preenchido pelo Gerente de Testes)
```

Fluxo de status:
1. `a-fazer` → o responsável muda para `em-andamento` ao começar.
2. Ao terminar, preenche "Notas de entrega", muda para `em-revisao` e avisa o
   Tech Lead por mensagem.
3. O Tech Lead revisa. Se a tarefa pede revisão de segurança, aciona a Segurança.
   Reprovou: volta para `em-andamento` com o motivo em "Revisão".
4. Aprovada na revisão: `em-teste`, e o Tech Lead avisa o Gerente de Testes.
5. Testes passaram: `aprovada`. Falharam: o Gerente de Testes abre bug(s) e a
   tarefa volta para `em-andamento`.
6. O Tech Lead faz o commit e muda para `concluida`.
7. `bloqueada`: use quando depender de outra pessoa; explique o motivo na tarefa
   e avise o Tech Lead.

## Mensagens entre sessões
- Local: `docs/coordenacao/mensagens/<id-do-destinatario>/`
- Um arquivo por mensagem: `AAAAMMDD-HHMM-de-<id-do-remetente>-<assunto>.md`
- Depois de tratar a mensagem, o destinatário a move para a subpasta `lidas/`.
- Leia sua caixa de entrada ao iniciar a sessão, antes de começar cada tarefa e
  logo depois de cada entrega.

Modelo:

```
De: <id>
Para: <id>
Tarefa relacionada: T-NNN (se houver)
Tipo: pergunta | pedido | aviso | resposta
Precisa de resposta: sim | não

<texto objetivo, com caminhos de arquivo e exemplos quando ajudar>
```

## Bugs
- Local: `docs/coordenacao/bugs/BUG-NNN-descricao-curta.md`
- Abertos pelo Gerente de Testes (outros papéis pedem a ele por mensagem).

Modelo:

```
# BUG-NNN — Título
- Tarefa de origem: T-NNN
- Responsável pela correção: <id>
- Severidade: bloqueante | alta | média | baixa
- Status: aberto | em-correcao | corrigido | verificado | rejeitado

## Passos para reproduzir
## Resultado esperado
## Resultado obtido
## Evidências   (teste Playwright, captura de tela, trace, trecho de log)
## Correção     (preenchido por quem corrigiu)
```

Só o Gerente de Testes marca um bug como `verificado`, após rodar o teste de novo.

## Contrato da API
- `docs/api/openapi.yaml` é a fonte da verdade entre backend e frontend.
- Só o Tech Lead o edita. Mudanças são pedidas por mensagem, com justificativa.
- O backend implementa exatamente o contrato; o frontend consome exatamente o
  contrato. Divergência entre código e contrato é bug.

## Decisões
- `docs/coordenacao/DECISOES.md`, mantido pelo Tech Lead: data, decisão, motivo.
- Antes de perguntar algo, verifique se já não foi decidido ali.

## Dúvidas e limites
- Dúvida técnica entre áreas: mensagem direta ao papel envolvido, com cópia da
  conclusão para o Tech Lead quando afetar contrato, dados ou prazo.
- Dúvida de negócio ou requisito ambíguo: pergunte ao Tech Lead. Só ele consulta
  o dono do projeto (o humano). Não invente requisitos.
- Não adicione funcionalidades, bibliotecas ou refatorações fora da tarefa. Se
  achar necessário, proponha ao Tech Lead.
- Sem tarefa e sem mensagens pendentes: informe que está ocioso e aguarde.

## Definição de pronto
Uma tarefa só é `concluida` quando: atende a todos os critérios de aceite; tem
testes automatizados da sua área passando; respeita o contrato da API e as
regras de módulo; não deixou segredos, dados reais ou código morto; foi revisada
pelo Tech Lead; passou nos testes do Gerente de Testes; e foi commitada.

## Padrões gerais
- Código, nomes de tabelas e de rotas em inglês; textos da interface, mensagens
  ao usuário e documentação em português do Brasil.
- Dinheiro em Decimal; datas armazenadas em UTC e exibidas no fuso
  America/Sao_Paulo.
- Nunca usar dados reais de clientes em testes, seeds ou exemplos.
