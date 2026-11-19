import React, { useState } from 'react';
import { Button } from '../../../design-system';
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

  if (!isOpen) return null;

  // Sanitiza telefone e constrói link caso não fornecido
  const cleanPhone = phone.replace(/\D/g, '');
  const finalUrl =
    whatsappUrl ||
    `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(messageText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      triggerHapticFeedback(40);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div
        data-testid="whatsapp-send-modal"
        className="w-full max-w-md rounded-2xl bg-surface-card p-5 space-y-4 shadow-xl border-2 border-border"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h2 className="text-xl font-black text-ink-primary">
            📲 Enviar no WhatsApp
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-secondary text-2xl font-bold p-1 hover:text-ink-primary"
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
          <label className="block text-xs-safe font-bold uppercase text-ink-secondary">
            Prévia da Mensagem (pode copiar ou abrir direto):
          </label>
          <div
            data-testid="whatsapp-message-preview"
            className="rounded-xl border-2 border-emerald-300 bg-emerald-50/70 p-3.5 text-base font-medium text-ink-primary whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto"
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
            className="inline-flex items-center justify-center gap-2.5 rounded-xl transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 min-h-[56px] px-5 py-3 text-lg w-full bg-brand-primary text-white border-2 border-transparent shadow-md font-bold active:bg-brand-primary-pressed active:scale-[0.99] text-center"
          >
            📲 Abrir no WhatsApp do Celular
          </a>

          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="secondary"
              data-testid="whatsapp-copy-text-button"
              onClick={() => void handleCopy()}
            >
              {copied ? '✓ Copiado!' : '📋 Copiar Texto'}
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
      </div>
    </div>
  );
};
