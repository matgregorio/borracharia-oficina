import React, { useEffect, useRef, useState } from 'react';
import { BottomSheetModal, Button, SystemIcon } from '../../../design-system';
import { triggerHapticFeedback } from '../../../utils/format';

export interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
  title?: string;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onDetected,
  title = 'Ler Código de Barras / QR',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'active' | 'unsupported' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Aponte a câmera para o código de barras da embalagem.'
  );
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setManualCode('');
      return;
    }

    let cancelled = false;

    const stopCamera = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    const startScanner = async () => {
      const hasMedia = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
      const DetectorCtor = window.BarcodeDetector;

      if (!hasMedia || !DetectorCtor) {
        setCameraStatus('unsupported');
        setStatusMessage(
          'Leitor automático por câmera indisponível neste navegador. Digite ou use leitor USB/Bluetooth abaixo.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraStatus('active');
        setStatusMessage('Aponte a câmera para o código de barras da caixa ou etiqueta...');

        const detector = new DetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
        });

        let lastCheck = 0;
        const scanFrame = async (ts: number) => {
          if (cancelled) return;
          if (ts - lastCheck >= 220 && videoRef.current && videoRef.current.readyState >= 2) {
            lastCheck = ts;
            try {
              const codes = await detector.detect(videoRef.current);
              const found = codes.find((c) => c.rawValue && c.rawValue.trim().length > 0);
              if (found?.rawValue) {
                triggerHapticFeedback(40);
                stopCamera();
                onDetected(found.rawValue.trim());
                onClose();
                return;
              }
            } catch {
              // Ignora frame inválido
            }
          }
          rafRef.current = window.requestAnimationFrame((nextTs) => {
            void scanFrame(nextTs);
          });
        };

        rafRef.current = window.requestAnimationFrame((nextTs) => {
          void scanFrame(nextTs);
        });
      } catch {
        if (!cancelled) {
          setCameraStatus('error');
          setStatusMessage(
            'Não foi possível acessar a câmera. Verifique a permissão ou digite o código abaixo.'
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, onDetected, onClose]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    triggerHapticFeedback(25);
    onDetected(cleaned);
    onClose();
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      testId="barcode-scanner-modal"
    >
      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-xl border border-border-strong bg-zinc-950 aspect-[16/10] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
          />
          {cameraStatus === 'active' ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
            />
          ) : (
            <div className="p-4 text-center space-y-2 text-zinc-300">
              <SystemIcon name="camera" className="h-8 w-8 mx-auto text-zinc-400" />
              <p className="text-xs leading-relaxed">{statusMessage}</p>
            </div>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-2.5">
          <label
            htmlFor="barcode-manual-input"
            className="block text-xs font-semibold text-ink-secondary"
          >
            Ou digite / leia com leitor USB:
          </label>
          <div className="flex gap-2">
            <input
              id="barcode-manual-input"
              type="text"
              data-testid="barcode-manual-input"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ex.: 7891234567890"
              className="flex-1 min-h-[48px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-mono text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
            <Button
              type="submit"
              variant="primary"
              data-testid="barcode-manual-submit"
              disabled={!manualCode.trim()}
            >
              Usar
            </Button>
          </div>
        </form>

        <Button type="button" variant="secondary" fullWidth onClick={onClose}>
          Fechar
        </Button>
      </div>
    </BottomSheetModal>
  );
};
