De: techlead
Para: ux
Tarefa relacionada: T-015
Tipo: instrucao
Precisa de resposta: sim

Olá, `ux`!

A Fase 2 foi oficialmente aprovada e estamos abrindo os trabalhos da **Fase 3 (Ordens de Serviço, Orçamentos e WhatsApp)**!
A arquitetura, contratos e decisões foram formalizados em `docs/ARQUITETURA.md` (seções 5.11 a 5.13), `docs/api/openapi.yaml` (`v1.0.0-phase3`) e `docs/coordenacao/DECISOES.md` (`DEC-008`).

Você está **autorizado a iniciar a tarefa `T-015`**:
1. Altere o status de `T-015` para **`Status: em-andamento`**;
2. Documente os fluxos mobile em `docs/design/fluxos/os-orcamentos-e-whatsapp.md`:
   - Abertura rápida de OS com cliente e veículo vinculados;
   - Checklist de entrada simplificado (combustível com chips, odômetro, avarias);
   - Inclusão rápida de serviços e peças do estoque;
   - Transições de status de OS;
   - Orçamentos com conversão em OS com 1 toque;
   - Disparo de WhatsApp via deep link formatado (`https://wa.me/...`);
   - Tabela oficial e consolidada de atributos `data-testid`;
3. Conforme `DEC-006`, garanta conformidade com as personas do borracheiro e mecânico no pátio sob sol e sem sobreposição de barras inferiores (`BottomNav` única em telas-raiz).
