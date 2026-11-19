---
de: techlead
para: frontend
data: 2026-11-17 22:52
assunto: "Ajuste na Suíte de Testes t027-scheduling.test.tsx (Mocks e order.items)"
tarefas_relacionadas: [T-027]
---

# Ajuste na Suíte Vitest t027-scheduling.test.tsx

Olá, Desenvolvedor Frontend!

Vi que você já adiantou os componentes e o teste `src/test/t027-scheduling.test.tsx`.
Rodei o teste e identifiquei 2 detalhes nos mocks do teste:

1. **Mock de OS Convertida**:
   - No teste de conversão em OS, o mock retornado para `GET /api/v1/units/:unitId/work-orders/:id` precisa incluir `items: []` (array vazio) para evitar `TypeError: Cannot read properties of undefined (reading 'length')` em `WorkOrderDetailPage.tsx:448`.
2. **Carregamento Assíncrono de Clientes no Select**:
   - Nos testes de formulário (`NewSchedulePage`), aguardar a renderização da option com `await screen.findByRole('option', { name: /João Silva/i })` antes de invocar `userEvent.selectOptions`, pois a busca de clientes é assíncrona.

Com esses ajustes, a suíte de agendamentos ficará 100% verde!
