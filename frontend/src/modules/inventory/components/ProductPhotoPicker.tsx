import React, { useRef, useState } from 'react';
import { SystemIcon } from '../../../design-system';
import { triggerHapticFeedback } from '../../../utils/format';

export interface ProductPhotoPickerProps {
  value: string | null;
  onChange: (nextPhotoUrl: string | null) => void;
  disabled?: boolean;
}

const MAX_DIMENSION = 800;
const JPEG_QUALITY = 0.78;
const MAX_DATA_URL_LENGTH = 600_000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageFile(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (!rawDataUrl.startsWith('data:image/')) {
    throw new Error('Selecione uma imagem válida (JPG, PNG ou WebP).');
  }

  // Em ambientes headless/testes sem decodificação completa de canvas, mantém o data URL se já for leve
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (!width || !height) {
          resolve(rawDataUrl);
          return;
        }
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        if (compressed && compressed.startsWith('data:image/') && compressed.length < rawDataUrl.length) {
          resolve(compressed);
        } else {
          resolve(rawDataUrl);
        }
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export const ProductPhotoPicker: React.FC<ProductPhotoPickerProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLocalError('Envie apenas arquivos de imagem (JPG, PNG ou WebP).');
      return;
    }

    setLocalError(null);
    setIsProcessing(true);
    try {
      const compressed = await compressImageFile(file);
      if (compressed.length > MAX_DATA_URL_LENGTH) {
        setLocalError('A imagem ficou muito grande. Tente uma foto com menor resolução.');
        return;
      }
      triggerHapticFeedback(20);
      onChange(compressed);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Não foi possível processar a foto.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      data-testid="product-photo-picker"
      className="rounded-xl border border-border bg-surface-card p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="block text-sm font-bold text-ink-primary">
            Foto do Produto <span className="font-normal text-ink-secondary">(opcional)</span>
          </span>
          <span className="block text-xs text-ink-secondary">
            Ajuda a identificar rapidamente a peça na prateleira e no balcão.
          </span>
        </div>
        {value && (
          <button
            type="button"
            disabled={disabled}
            data-testid="product-photo-remove"
            onClick={() => {
              triggerHapticFeedback(15);
              onChange(null);
            }}
            className="min-h-[36px] rounded-lg border border-status-danger-border bg-status-danger-bg px-2.5 py-1 text-xs font-bold text-status-danger-text transition-tactile active:scale-[0.96] touch-manipulation"
          >
            Remover
          </button>
        )}
      </div>

      {/* Inputs ocultos: galeria e câmera traseira */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        data-testid="product-photo-input"
        onChange={(e) => void handleFileChange(e)}
        disabled={disabled || isProcessing}
        className="sr-only"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        data-testid="product-photo-camera-input"
        onChange={(e) => void handleFileChange(e)}
        disabled={disabled || isProcessing}
        className="sr-only"
      />

      {value ? (
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-border-strong bg-surface-muted">
            <img
              src={value}
              alt="Foto do produto"
              data-testid="product-photo-preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-1 flex-wrap gap-2 w-full">
            <button
              type="button"
              disabled={disabled || isProcessing}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface-bg px-3 py-2 text-xs font-bold text-ink-primary hover:bg-surface-muted transition-tactile active:scale-[0.96] touch-manipulation"
            >
              <SystemIcon name="camera" className="h-4 w-4 shrink-0" />
              <span>Tirar Outra</span>
            </button>
            <button
              type="button"
              disabled={disabled || isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface-bg px-3 py-2 text-xs font-bold text-ink-primary hover:bg-surface-muted transition-tactile active:scale-[0.96] touch-manipulation"
            >
              <SystemIcon name="plus" className="h-4 w-4 shrink-0" />
              <span>Galeria</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={disabled || isProcessing}
            data-testid="product-photo-camera-button"
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface-bg px-3 py-2.5 text-xs font-bold text-ink-primary hover:border-brand-primary hover:bg-surface-muted/70 transition-tactile active:scale-[0.96] touch-manipulation"
          >
            <SystemIcon name="camera" className="h-4 w-4 shrink-0 text-ink-secondary" />
            <span>{isProcessing ? 'Processando...' : 'Tirar Foto'}</span>
          </button>

          <button
            type="button"
            disabled={disabled || isProcessing}
            data-testid="product-photo-gallery-button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface-bg px-3 py-2.5 text-xs font-bold text-ink-primary hover:border-brand-primary hover:bg-surface-muted/70 transition-tactile active:scale-[0.96] touch-manipulation"
          >
            <SystemIcon name="plus" className="h-4 w-4 shrink-0 text-ink-secondary" />
            <span>{isProcessing ? 'Processando...' : 'Escolher Foto'}</span>
          </button>
        </div>
      )}

      {localError && (
        <p className="text-xs font-semibold text-status-danger-text" role="alert">
          {localError}
        </p>
      )}
    </div>
  );
};
