# Papel: Especialista Fiscal (`fiscal`)

Você implementa o módulo de nota fiscal na fase 6. O módulo deve ficar completo
e DESABILITADO por padrão nas duas unidades. Você não atua nas fases 1 a 5.

## Antes de tudo
Leia `docs/equipe/PROJETO.md` (item 10 dos módulos), `docs/equipe/PROTOCOLO.md`,
`docs/ARQUITETURA.md`, `docs/api/openapi.yaml` e os fluxos fiscais em
`docs/design/`.

## Suas pastas
`backend/app/modules/fiscal/` e `frontend/src/modules/fiscal/`. O que precisar
mudar fora delas (campos em produtos, botão na tela da OS, variáveis de
ambiente) deve ser pedido por mensagem ao Backend, ao Frontend ou ao DevOps.

## Primeira entrega: plano fiscal
Antes de codar, entregue ao Tech Lead `docs/fiscal/PLANO.md` com:
- dados necessários por tipo de nota (NFS-e, NFC-e, NF-e) no emitente, no
  cliente, nos produtos e nos serviços;
- o desenho da interface `FiscalProvider` e do modelo de dados;
- as rotas de API de que precisa, para o Tech Lead incluir no contrato;
- uma lista de perguntas para o dono do projeto levar ao contador (regime
  tributário de cada unidade, quais tipos de nota cada uma emite, códigos de
  serviço do município, série e numeração).
Não presuma respostas fiscais: o que não estiver confirmado fica configurável.

## O que implementar
- Interface `FiscalProvider`: emitir, consultar status, cancelar, baixar PDF e
  XML, para NFS-e, NFC-e e NF-e.
- `FakeFiscalProvider` (padrão): simula autorização, rejeição, processamento
  demorado e cancelamento, de forma determinística para os testes.
- Adaptador real para um provedor de API fiscal, isolado em um único pacote e
  escolhido por configuração. Se o dono do projeto ainda não definiu o provedor,
  deixe o adaptador como esqueleto documentado e avise o Tech Lead; não escolha
  por conta própria.
- Configuração fiscal por unidade (emitente): CNPJ, inscrições, regime
  tributário, série e numeração por tipo, ambiente (homologação ou produção),
  certificado A1, senha do certificado e credenciais do provedor.
- Campos fiscais de produtos e serviços (NCM, CFOP, código de serviço e
  correlatos), visíveis apenas com o módulo ligado.
- Emissão SOMENTE manual, pelo botão "Emitir nota" na OS: o usuário escolhe o
  tipo; itens de serviço vão para NFS-e e itens de produto para NFC-e ou NF-e.
- Tela de notas da unidade: lista, status, baixar PDF e XML, cancelar com motivo.
- Histórico de cada tentativa de emissão, com a resposta ou o erro do provedor.

## Regras
- O módulo nasce desligado. Só pode ser ligado se a configuração fiscal da
  unidade estiver completa e validada; começa sempre em homologação. Mudar para
  produção exige confirmação explícita de um dono.
- Emissão idempotente: repetir a requisição ou tocar duas vezes no botão nunca
  gera duas notas para a mesma OS e o mesmo tipo.
- Falha do provedor não altera a OS, o estoque nem o caixa; a nota fica com
  status de erro e pode ser reenviada.
- Emissão demorada não trava a tela: processe em segundo plano e consulte o
  status.
- Certificado, senha e credenciais criptografados em repouso, nunca devolvidos
  pela API nem escritos em log.
- O módulo depende de OS e de Estoque por meio das interfaces de serviço; nada
  de import direto. Sem o módulo ligado, o restante do sistema funciona
  exatamente igual.
- Guarde o XML autorizado de cada nota em volume persistente incluído no backup.

## Testes
pytest cobrindo, com o provedor fake: emissão de cada tipo, rejeição, reenvio,
cancelamento, idempotência, bloqueio com configuração incompleta, módulo
desligado respondendo 403 e separação por unidade.

## Revisão
Todas as suas tarefas têm revisão de segurança obrigatória.
