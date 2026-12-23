import React, { useRef, useState } from 'react';
import { SystemIcon } from '../../../design-system';
import { triggerHapticFeedback } from '../../../utils/format';

export interface DamagePhotosPickerProps {
  value: string[];
  onChange: (nextPhotos: string[]) => void;
  maxPhotos?: number;
  disabled?: boolean;
}

const MAX_DIMENSION = 800;
const JPEG_QUALITY = 0.76;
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

export const DamagePhotosPicker: React.FC<DamagePhotosPickerProps> = ({
  value,
  onChange,
  maxPhotos = 4,
  disabled = false,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const canAddMore = value.length < maxPhotos;

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setLocalError(null);
    setIsProcessing(true);
    try {
      const next = [...value];
      for (const file of files) {
        if (next.length >= maxPhotos) break;
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressImageFile(file);
        if (compressed.length <= MAX_DATA_URL_LENGTH) {
          next.push(compressed);
        }
      }
      triggerHapticFeedback(20);
      onChange(next);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Falha ao processar foto.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div data-testid="checklist-damage-photos-picker" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
          Fotos de Entrada / Avarias ({value.length}/{maxPhotos})
        </span>
        <span className="text-[11px] text-ink-secondary">Opcional</span>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        data-testid="checklist-damage-camera-input"
        onChange={(e) => void handleFiles(e)}
        disabled={disabled || isProcessing || !canAddMore}
        className="sr-only"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        data-testid="checklist-damage-gallery-input"
        onChange={(e) => void handleFiles(e)}
        disabled={disabled || isProcessing || !canAddMore}
        className="sr-only"
      />

      {value.length > 0 && (
        <div
          data-testid="checklist-damage-photos-grid"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
        >
          {value.map((photo, idx) => (
            <div
              key={`damage-${idx}`}
              className="relative aspect-square overflow-hidden rounded-xl border border-border-strong bg-surface-muted"
            >
              <img
                src={photo}
                alt={`Foto de entrada ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remover foto ${idx + 1}`}
                data-testid={`checklist-damage-photo-remove-${idx}`}
                onClick={() => {
                  triggerHapticFeedback(15);
                  onChange(value.filter((_, i) => i !== idx));
                }}
                className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/80 text-white text-sm font-bold shadow-sm hover:bg-rose-600 transition-colors"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {canAddMore && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={disabled || isProcessing}
            data-testid="checklist-damage-camera-button"
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong bg-surface-bg px-3 py-2 text-xs font-bold text-ink-primary hover:border-brand-primary transition-tactile active:scale-[0.96] touch-manipulation"
          >
            <SystemIcon name="camera" className="h-4 w-4 text-ink-secondary shrink-0" />
            <span>{isProcessing ? 'Salvando...' : 'Foto da Câmera'}</span>
          </button>

          <button
            type="button"
            disabled={disabled || isProcessing}
            data-testid="checklist-damage-gallery-button"
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong bg-surface-bg px-3 py-2 text-xs font-bold text-ink-primary hover:border-brand-primary transition-tactile active:scale-[0.96] touch-manipulation"
          >
            <SystemIcon name="plus" className="h-4 w-4 text-ink-secondary shrink-0" />
            <span>{isProcessing ? 'Salvando...' : 'Escolher Foto'}</span>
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
