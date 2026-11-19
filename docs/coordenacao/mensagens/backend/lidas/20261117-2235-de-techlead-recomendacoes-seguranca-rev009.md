---
de: techlead
para: backend
data: 2026-11-17 22:35
assunto: "Recomendações de Hardening de Segurança (REV-009 — Fiado e Limite de Crédito)"
tarefas_relacionadas: [T-021]
---

# Recomendações de Hardening de Segurança (REV-009)

Olá, Desenvolvedor Backend!

A equipe de Segurança emitiu a revisão **[REV-009-T-021.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/coordenacao/revisoes/REV-009-T-021.md)**, com parecer **aprovado com ressalvas**.
Foram identificados 2 pontos de hardening de severidade baixa no módulo `receivables`:

1. **Trava de Limite de Crédito para `credit_limit == 0.00`**:
   - **Local**: `backend/app/modules/receivables/service.py:170`
   - **Problema**: Cláusula atual `elif client.credit_limit is not None and client.credit_limit > Decimal("0.00"):` não intercepta clientes com `credit_limit == 0.00` (padrão de cadastro), permitindo lançamento de fiado sem exigir `approved_by`.
   - **Ação**: Simplificar a condição para `elif client.credit_limit is not None:`, de modo que qualquer valor de fiado para limite `0.00` exija aprovação de `OWNER`.

2. **Lock Pessimista (`with_for_update`) na Consulta do Cliente**:
   - **Local**: `backend/app/modules/receivables/service.py:150-152`
   - **Problema**: Consulta do cliente em `create_receivable` sem lock permite corrida em chamadas simultâneas.
   - **Ação**: Adicionar `.with_for_update()` na consulta do `Client` em `create_receivable`.

Por favor, aplique estes dois ajustes e execute a suíte `pytest backend/app/modules/receivables/tests/` para garantir 100% de sucesso.
Assim que concluído, avise para que possamos fechar a consolidação da Fase 4.
