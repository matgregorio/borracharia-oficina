import React, { useEffect, useRef, useState } from 'react';
import { BottomSheetModal, Button } from '../../../design-system';
import { triggerHapticFeedback } from '../../../utils/format';

export interface WhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  phone: string;
  clientName: string;
  messageText: string;
  whatsappUrl?: string;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  isOpen,
  onClose,
  phone,
  clientName,
  messageText,
  whatsappUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Sanitiza telefone e constrói link caso não fornecido
  const cleanPhone = phone.replace(/\D/g, '');
  const finalUrl =
    whatsappUrl ||
    `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(messageText)}`;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(messageText);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = messageText;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      triggerHapticFeedback(40);
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignora caso o navegador bloqueie área de transferência
    }
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="whatsapp-modal-title"
      testId="whatsapp-send-modal"
      className="max-h-[90vh] max-h-[90dvh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto space-y-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
        <h2 id="whatsapp-modal-title" className="text-xl font-bold text-ink-primary">
          Enviar no WhatsApp
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar modal WhatsApp"
          className="min-h-[48px] min-w-[48px] -mr-2 flex items-center justify-center rounded-xl text-ink-secondary text-2xl font-bold hover:text-ink-primary transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
        >
          ✕
        </button>
      </div>

      <div>
        <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
          Destinatário
        </span>
        <p className="text-lg font-bold text-ink-primary">
          {clientName} {phone ? `• ${phone}` : ''}
        </p>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
          Prévia da Mensagem (pode copiar ou abrir direto):
        </span>
        <div
          data-testid="whatsapp-message-preview"
          className="rounded-xl border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/15 p-3.5 text-base font-medium text-ink-primary whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto"
        >
          {messageText}
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <a
          href={finalUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => triggerHapticFeedback(40)}
          data-testid="whatsapp-open-link-button"
          className="inline-flex items-center justify-center gap-2.5 rounded-xl transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent min-h-[56px] px-5 py-3 text-lg w-full bg-whatsapp text-white border border-transparent shadow-md font-bold active:bg-whatsapp-pressed active:scale-[0.96] text-center"
        >
          Abrir no WhatsApp do Celular
        </a>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            data-testid="whatsapp-copy-text-button"
            onClick={() => void handleCopy()}
          >
            {copied ? '✓ Copiado!' : 'Copiar Texto'}
          </Button>

          <Button
            type="button"
            variant="secondary"
            data-testid="whatsapp-modal-close-button"
            onClick={onClose}
          >
            Fechar
          </Button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
