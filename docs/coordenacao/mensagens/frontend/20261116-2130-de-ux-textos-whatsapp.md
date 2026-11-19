# Especificação: Modelos Padronizados de WhatsApp (`textos-whatsapp.md`)

- De: ux
- Para: frontend
- Data: 2026-11-16 21:30
- Referência: docs/06-ux-ui.md (item 4 dos entregáveis), T-015, T-017, DEC-008

Frontend,

Disponibilizamos o documento de referência oficial para as mensagens e componentes de WhatsApp:
- [docs/design/textos-whatsapp.md](file:///C:/Users/Mateus/Desktop/Borracharia/docs/design/textos-whatsapp.md)

Principais pontos para implementação em `T-017`:
1. **Modal de Envio (`data-testid="whatsapp-send-modal"`):**
   - Prévia do texto gerado (`data-testid="whatsapp-message-preview"`);
   - Botão primário verde (>= 48px): `📲 Abrir WhatsApp` (`data-testid="whatsapp-open-link-button"`);
   - Botão secundário de apoio: `📋 Copiar Mensagem` (`data-testid="whatsapp-copy-text-button"`);
2. **Formato do Link Nativo:**
   - `https://wa.me/55{DDD}{TELEFONE}?text={encodeURIComponent(texto)}`;
   - Nenhuma dependência de APIs ou gateways de terceiros;
3. Modelos de texto detalhados para orçamentos e OS pronta (com chave Pix opcional da unidade).
