import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  apiClient,
  ApiError,
  type AiActionType,
  type AiChatHistoryMessage,
  type AiExecutedItem,
  type AiProposedAction,
} from '../../api/client';
import { BottomSheetModal, Button, SystemIcon, type IconName } from '../../design-system';
import { formatCurrencyBRL, triggerHapticFeedback } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { useUnit } from '../units/UnitContext';
import { useAiFormFillController } from './AiFormFillContext';
import { resolveAiScreenContext, type AiScreenContext } from './screenContext';

export interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  autoStartRecording?: boolean;
  onAutoStartHandled?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isAudio?: boolean;
  hasImage?: boolean;
  imagePreviewName?: string;
  transcript?: string | null;
  actions?: AiProposedAction[];
  actionsState?: 'pending' | 'executing' | 'executed' | 'discarded';
  executedItems?: AiExecutedItem[];
  executionSummary?: string;
  executionErrors?: string[];
  formFill?: Record<string, unknown> | null;
  formFillScreenId?: string | null;
  formFillApplied?: boolean;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      0?: { transcript?: string };
      isFinal?: boolean;
    };
  };
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const ACTION_META: Record<
  AiActionType,
  { title: string; badge: string; icon: IconName; accentClass: string }
> = {
  CREATE_SCHEDULE: {
    title: 'Agendamento',
    badge: 'Agenda',
    icon: 'scheduling',
    accentClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-500/30',
  },
  CREATE_CLIENT: {
    title: 'Cliente',
    badge: 'Cadastro',
    icon: 'user-plus',
    accentClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-500/30',
  },
  CREATE_VEHICLE: {
    title: 'Veículo',
    badge: 'Frota',
    icon: 'motorcycle',
    accentClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-500/30',
  },
  CREATE_WORK_ORDER: {
    title: 'Ordem de Serviço',
    badge: 'OS',
    icon: 'work_orders',
    accentClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-500/30',
  },
  CREATE_QUOTE: {
    title: 'Orçamento',
    badge: 'Cotação',
    icon: 'quotes',
    accentClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-200 dark:border-violet-500/30',
  },
  CREATE_CASH_MOVEMENT: {
    title: 'Caixa',
    badge: 'Financeiro',
    icon: 'cash_register',
    accentClass:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-500/30',
  },
};

const HIDDEN_DATA_KEYS = new Set(['client_id', 'vehicle_id', 'unit_id', 'product_id']);

const FIELD_LABELS: Record<string, string> = {
  client_name: 'Cliente',
  full_name: 'Nome completo',
  nickname: 'Apelido',
  phone: 'WhatsApp',
  cpf_cnpj: 'CPF/CNPJ',
  credit_limit: 'Limite de fiado',
  license_plate: 'Placa',
  vehicle_plate: 'Placa',
  brand: 'Marca',
  model: 'Modelo',
  vehicle_model: 'Veículo',
  vehicle_type: 'Tipo de veículo',
  year: 'Ano',
  color: 'Cor',
  scheduled_date: 'Data',
  scheduled_time: 'Horário',
  estimated_duration_minutes: 'Duração',
  service_description: 'Serviço',
  description: 'Descrição',
  fuel_level: 'Combustível',
  odometer: 'Quilometragem',
  amount: 'Valor',
  estimated_amount: 'Valor estimado',
  discount: 'Desconto',
  type: 'Movimento',
  movement_type: 'Movimento',
  payment_method: 'Pagamento',
  category: 'Categoria',
  valid_until: 'Validade',
  items: 'Itens',
  notes: 'Observações',
  internal_notes: 'Notas internas',
  name: 'Produto',
  sku: 'SKU',
  is_tire: 'É pneu',
  tire_measure: 'Medida do pneu',
  tire_brand: 'Marca do pneu',
  tire_model: 'Modelo do pneu',
  tire_condition: 'Condição do pneu',
  cost_price: 'Preço de custo',
  sale_price: 'Preço de venda',
  stock_quantity: 'Estoque',
  min_stock_quantity: 'Estoque mínimo',
  location: 'Localização',
};

const ENUM_LABELS: Record<string, string> = {
  MOTORCYCLE: 'Moto',
  CAR: 'Carro',
  TRUCK_BUS: 'Caminhão / Ônibus',
  TRACTOR_AGRI: 'Trator / Agrícola',
  UTILITY: 'Utilitário',
  INFLOW: 'Entrada',
  OUTFLOW: 'Saída',
  CASH: 'Dinheiro',
  PIX: 'Pix',
  DEBIT_CARD: 'Cartão de Débito',
  CREDIT_CARD: 'Cartão de Crédito',
  FIADO: 'Fiado',
  SERVICE_PAYMENT: 'Recebimento de Serviço',
  COUNTER_SALE: 'Venda Balcão',
  EXPENSE: 'Despesa',
  WITHDRAWAL: 'Sangria',
  SUPPLY: 'Suprimento',
  OTHER: 'Outros',
  EMPTY: 'Reserva / Vazio',
  ONE_QUARTER: '1/4 de tanque',
  HALF: '1/2 tanque',
  THREE_QUARTERS: '3/4 de tanque',
  FULL: 'Tanque cheio',
  TIRE: 'Pneu',
  PART: 'Peça',
  FLUID: 'Fluido / Óleo',
  ACCESSORY: 'Acessório',
  NEW: 'Novo',
  USED: 'Usado / Meia-vida',
};

const CURRENCY_KEYS = new Set([
  'amount',
  'estimated_amount',
  'credit_limit',
  'discount',
  'cost_price',
  'sale_price',
]);

function formatFieldValue(key: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (key === 'items' && Array.isArray(value)) {
    const formattedItems = value
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const rec = item as Record<string, unknown>;
        const name = typeof rec.name === 'string' ? rec.name : 'Item';
        const qty = Number(rec.quantity ?? 1);
        const price = Number(rec.unit_price ?? 0);
        const priceLabel =
          Number.isFinite(price) && price > 0 ? ` (${formatCurrencyBRL(price)})` : '';
        return qty > 1 ? `${qty}x ${name}${priceLabel}` : `${name}${priceLabel}`;
      })
      .filter(Boolean);
    return formattedItems.length > 0 ? formattedItems.join(', ') : null;
  }

  if ((key === 'scheduled_date' || key === 'valid_until') && typeof value === 'string') {
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    return value;
  }

  if (CURRENCY_KEYS.has(key) && (typeof value === 'number' || typeof value === 'string')) {
    const num = Number(value);
    if (Number.isFinite(num)) return formatCurrencyBRL(num);
  }

  if (key === 'estimated_duration_minutes') {
    return `${value} min`;
  }

  if (key === 'odometer') {
    const num = Number(value);
    return Number.isFinite(num) ? `${num.toLocaleString('pt-BR')} km` : String(value);
  }

  if (typeof value === 'boolean') {
    return value ? 'Sim' : 'Não';
  }

  if (typeof value === 'string') {
    const upper = value.toUpperCase();
    if (ENUM_LABELS[upper]) return ENUM_LABELS[upper];
    return value;
  }

  if (typeof value === 'number') {
    return String(value);
  }

  return null;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getPreferredAudioMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: 'audio/webm', ext: 'webm' };
  }
  const isAppleTouch =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent) &&
    /Safari/i.test(navigator.userAgent) &&
    !/Chrome|CriOS|Android/i.test(navigator.userAgent);

  const candidates: { mimeType: string; ext: string }[] = isAppleTouch
    ? [
        { mimeType: 'audio/mp4', ext: 'm4a' },
        { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
        { mimeType: 'audio/webm', ext: 'webm' },
      ]
    : [
        { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
        { mimeType: 'audio/webm', ext: 'webm' },
        { mimeType: 'audio/mp4', ext: 'm4a' },
      ];

  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
        return candidate;
      }
    } catch {
      // ignore and try next
    }
  }

  return { mimeType: '', ext: isAppleTouch ? 'm4a' : 'webm' };
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function nextMessageId(): string {
  return `ai-msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  isOpen,
  onClose,
  autoStartRecording = false,
  onAutoStartHandled,
}) => {
  const { showToast } = useAuth();
  const { activeUnit } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();
  const formFillController = useAiFormFillController();

  const unitSlug = activeUnit?.slug || 'borracharia';
  const isBorracharia = unitSlug === 'borracharia';
  const unitName = activeUnit?.name || (isBorracharia ? 'Borracharia' : 'Mecânica de Motos');

  const screenContext = useMemo<AiScreenContext>(
    () => resolveAiScreenContext(location.pathname, activeUnit?.slug),
    [location.pathname, activeUnit?.slug]
  );

  const screenFieldLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const field of screenContext.fields) {
      map[field.name] = field.label;
    }
    return map;
  }, [screenContext.fields]);

  const quickSuggestions = screenContext.quick_suggestions;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Camera / Photo attachment states
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Audio recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const liveTranscriptRef = useRef<string>('');
  const recordingCancelRef = useRef<boolean>(false);
  const autoStartTriggeredRef = useRef<boolean>(false);
  const selectedPhotoRef = useRef<File | null>(null);
  selectedPhotoRef.current = selectedPhoto;

  const audioFormatRef = useRef<{ mimeType: string; ext: string }>({
    mimeType: 'audio/webm',
    ext: 'webm',
  });

  const clearSelectedPhoto = useCallback(() => {
    setSelectedPhoto(null);
    setPhotoPreviewUrl((prev) => {
      if (prev) {
        try {
          URL.revokeObjectURL(prev);
        } catch {
          // ignore
        }
      }
      return null;
    });
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  }, []);

  const stopAllMediaResources = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onresult = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.onend = null;
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    if (!isOpen) {
      autoStartTriggeredRef.current = false;
      recordingCancelRef.current = true;
      stopAllMediaResources();
      setIsRecording(false);
      setRecordingSeconds(0);
      setLiveTranscript('');
      liveTranscriptRef.current = '';
      setErrorMessage(null);
      clearSelectedPhoto();
    }
  }, [isOpen, stopAllMediaResources, clearSelectedPhoto]);

  useEffect(() => {
    return () => {
      recordingCancelRef.current = true;
      stopAllMediaResources();
    };
  }, [stopAllMediaResources]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        try {
          URL.revokeObjectURL(photoPreviewUrl);
        } catch {
          // ignore
        }
      }
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    if (
      isOpen &&
      messages.length > 0 &&
      typeof messagesEndRef.current?.scrollIntoView === 'function'
    ) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [isOpen, messages, isSending]);

  const buildHistory = useCallback(
    (currentMessages: ChatMessage[]): AiChatHistoryMessage[] =>
      currentMessages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      })),
    []
  );

  const sendInterpretRequest = useCallback(
    async (params: {
      text?: string;
      audio?: Blob;
      audioFilename?: string;
      image?: File | Blob | null;
      displayLabel?: string;
    }) => {
      if (!activeUnit?.id) {
        setErrorMessage('Selecione uma unidade ativa antes de usar o assistente.');
        return;
      }

      const trimmedText = params.text?.trim() || '';
      const attachedImage = params.image ?? null;
      if (!trimmedText && !params.audio && !attachedImage) return;

      const effectiveText =
        trimmedText || (attachedImage && !params.audio ? 'Ler imagem e preencher os campos' : '');

      setErrorMessage(null);
      setIsSending(true);

      const userMsg: ChatMessage = {
        id: nextMessageId(),
        role: 'user',
        content:
          params.displayLabel ||
          trimmedText ||
          (attachedImage
            ? 'Foto anexada para leitura e preenchimento'
            : 'Áudio enviado para interpretação'),
        isAudio: Boolean(params.audio),
        hasImage: Boolean(attachedImage),
        imagePreviewName:
          attachedImage instanceof File && attachedImage.name ? attachedImage.name : undefined,
      };

      const historySnapshot = buildHistory(messages);
      setMessages((prev) => [...prev, userMsg]);

      try {
        const response = await apiClient.aiInterpret(activeUnit.id, {
          text: effectiveText || undefined,
          audio: params.audio,
          audioFilename: params.audioFilename,
          image: attachedImage || undefined,
          imageFilename:
            attachedImage instanceof File && attachedImage.name
              ? attachedImage.name
              : attachedImage
              ? 'foto-oficina.jpg'
              : undefined,
          history: historySnapshot,
          screen_context: {
            screen_id: screenContext.screen_id,
            screen_type: screenContext.screen_type,
            title: screenContext.title,
            screen_title: screenContext.title,
            route_pattern: screenContext.route_pattern,
            route: location.pathname,
            instructions: screenContext.instructions,
            allowed_actions: screenContext.allowed_actions,
            fields: screenContext.fields,
          },
        });

        const proposedActions = Array.isArray(response.actions) ? response.actions : [];
        const hasFormFill = Boolean(
          response.form_fill &&
            typeof response.form_fill === 'object' &&
            Object.keys(response.form_fill).length > 0
        );

        const assistantMsg: ChatMessage = {
          id: nextMessageId(),
          role: 'assistant',
          content: response.assistant_message || 'Interpretação concluída.',
          transcript: params.audio ? response.transcript : null,
          actions: proposedActions,
          actionsState: proposedActions.length > 0 ? 'pending' : undefined,
          formFill: hasFormFill ? response.form_fill : null,
          formFillScreenId: response.screen_id || screenContext.screen_id,
          formFillApplied: false,
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : err instanceof Error && err.message
            ? err.message
            : 'Não foi possível interpretar sua solicitação agora. Tente novamente.';
        setErrorMessage(msg);
      } finally {
        setIsSending(false);
      }
    },
    [activeUnit?.id, buildHistory, location.pathname, messages, screenContext]
  );

  const handleSubmitText = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    const photoToSend = selectedPhoto;
    if ((!trimmed && !photoToSend) || isSending || isRecording) return;

    triggerHapticFeedback(15);
    setInputText('');
    clearSelectedPhoto();
    await sendInterpretRequest({
      text: trimmed || undefined,
      image: photoToSend,
    });
  };

  const handleSuggestionClick = async (suggestion: string) => {
    if (isSending || isRecording) return;
    triggerHapticFeedback(15);
    setInputText('');
    const photoToSend = selectedPhoto;
    clearSelectedPhoto();
    await sendInterpretRequest({ text: suggestion, image: photoToSend });
  };

  const handlePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    triggerHapticFeedback(15);

    setPhotoPreviewUrl((prev) => {
      if (prev) {
        try {
          URL.revokeObjectURL(prev);
        } catch {
          // ignore
        }
      }
      try {
        return URL.createObjectURL(file);
      } catch {
        return null;
      }
    });
    setSelectedPhoto(file);
  };

  const handleStartRecording = useCallback(async () => {
    if (isSending || isRecording) return;
    setErrorMessage(null);
    triggerHapticFeedback(20);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setErrorMessage(
        'Gravação de áudio indisponível neste navegador. Você pode digitar o comando normalmente.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordingCancelRef.current = false;
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';
      setLiveTranscript('');
      setRecordingSeconds(0);

      const preferred = getPreferredAudioMime();
      audioFormatRef.current = preferred;

      if (typeof MediaRecorder !== 'undefined') {
        const recorder = preferred.mimeType
          ? new MediaRecorder(stream, { mimeType: preferred.mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const wasCancelled = recordingCancelRef.current;
          const chunks = audioChunksRef.current;
          const capturedTranscript = liveTranscriptRef.current.trim();
          const fmt = audioFormatRef.current;
          const photoToSend = selectedPhotoRef.current;

          stopAllMediaResources();
          setIsRecording(false);
          setRecordingSeconds(0);
          setLiveTranscript('');
          liveTranscriptRef.current = '';

          if (wasCancelled) return;

          if (photoToSend) {
            clearSelectedPhoto();
          }

          const blobType = fmt.mimeType || chunks[0]?.type || 'audio/webm';
          const audioBlob = new Blob(chunks, { type: blobType });
          const filename = `comando-ia.${fmt.ext}`;

          void sendInterpretRequest({
            audio: audioBlob.size > 0 ? audioBlob : undefined,
            audioFilename: filename,
            image: photoToSend,
            text: capturedTranscript || undefined,
            displayLabel: capturedTranscript
              ? `Áudio: "${capturedTranscript}"`
              : 'Áudio enviado para interpretação',
          });
        };

        mediaRecorderRef.current = recorder;
        recorder.start(250);
      }

      // Live browser SpeechRecognition in parallel as auxiliary transcript (pt-BR)
      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          recognition.lang = 'pt-BR';
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (event) => {
            const parts: string[] = [];
            for (let i = 0; i < event.results.length; i += 1) {
              const transcript = event.results[i]?.[0]?.transcript;
              if (transcript) parts.push(transcript.trim());
            }
            const combined = parts.join(' ').trim();
            liveTranscriptRef.current = combined;
            setLiveTranscript(combined);
          };
          recognition.onerror = () => {
            // Silent fallback — MediaRecorder still captures audio
          };
          recognition.start();
          speechRecRef.current = recognition;
        } catch {
          // SpeechRecognition optional
        }
      }

      setIsRecording(true);
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopAllMediaResources();
      setIsRecording(false);
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      const isNoDevice =
        err instanceof DOMException &&
        (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError');

      if (isDenied) {
        setErrorMessage(
          'Permissão do microfone negada. Libere o acesso ao microfone nas configurações do navegador ou digite sua mensagem.'
        );
      } else if (isNoDevice) {
        setErrorMessage(
          'Nenhum microfone encontrado neste aparelho. Você pode enviar sua solicitação por texto.'
        );
      } else {
        setErrorMessage(
          'Não foi possível iniciar a gravação de áudio. Tente novamente ou digite sua solicitação.'
        );
      }
    }
  }, [clearSelectedPhoto, isRecording, isSending, sendInterpretRequest, stopAllMediaResources]);

  // Auto-início de gravação para o atalho 1-toque do microfone flutuante
  useEffect(() => {
    if (isOpen && autoStartRecording && !autoStartTriggeredRef.current) {
      autoStartTriggeredRef.current = true;
      onAutoStartHandled?.();
      void handleStartRecording();
    }
  }, [autoStartRecording, handleStartRecording, isOpen, onAutoStartHandled]);

  const handleCancelRecording = () => {
    triggerHapticFeedback(15);
    recordingCancelRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        stopAllMediaResources();
        setIsRecording(false);
      }
    } else {
      stopAllMediaResources();
      setIsRecording(false);
      setRecordingSeconds(0);
      setLiveTranscript('');
      liveTranscriptRef.current = '';
    }
  };

  const handleStopAndSendRecording = () => {
    triggerHapticFeedback(25);
    recordingCancelRef.current = false;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        const capturedTranscript = liveTranscriptRef.current.trim();
        const photoToSend = selectedPhotoRef.current;
        stopAllMediaResources();
        setIsRecording(false);
        if (photoToSend) clearSelectedPhoto();
        if (capturedTranscript || photoToSend) {
          void sendInterpretRequest({ text: capturedTranscript || undefined, image: photoToSend });
        }
      }
      return;
    }

    // Fallback when MediaRecorder wasn't supported but SpeechRecognition captured text
    const capturedTranscript = liveTranscriptRef.current.trim();
    const photoToSend = selectedPhotoRef.current;
    stopAllMediaResources();
    setIsRecording(false);
    setRecordingSeconds(0);
    setLiveTranscript('');
    liveTranscriptRef.current = '';
    if (photoToSend) clearSelectedPhoto();
    if (capturedTranscript || photoToSend) {
      void sendInterpretRequest({
        text: capturedTranscript || undefined,
        image: photoToSend,
        displayLabel: capturedTranscript
          ? `Áudio: "${capturedTranscript}"`
          : 'Foto anexada para leitura',
      });
    } else {
      setErrorMessage(
        'Não foi possível capturar áudio ou fala. Tente novamente ou digite o comando.'
      );
    }
  };

  const handleApplyFormFill = (
    messageId: string,
    targetScreenId: string,
    values: Record<string, unknown>
  ) => {
    const effectiveScreenId = formFillController.hasActiveForm(targetScreenId)
      ? targetScreenId
      : screenContext.screen_id;

    const result = formFillController.applyFormFill(effectiveScreenId, values);
    if (!result.applied) {
      setErrorMessage(
        'Não foi possível aplicar o preenchimento nesta tela. Verifique se o formulário está aberto.'
      );
      return;
    }

    triggerHapticFeedback(25);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, formFillApplied: true } : m))
    );
    showToast(
      `✓ ${result.fieldCount} ${
        result.fieldCount === 1 ? 'campo preenchido' : 'campos preenchidos'
      } automaticamente!`
    );
    onClose();
  };

  const handleConfirmActions = async (messageId: string, actions: AiProposedAction[]) => {
    if (!activeUnit?.id || actions.length === 0) return;
    triggerHapticFeedback(25);
    setErrorMessage(null);

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, actionsState: 'executing' } : m))
    );

    try {
      const result = await apiClient.aiExecute(activeUnit.id, actions);
      const executedItems = Array.isArray(result.created) ? result.created : [];

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                actionsState: 'executed',
                executedItems,
                executionSummary: result.assistant_message || 'Cadastro concluído com sucesso.',
              }
            : m
        )
      );

      if (executedItems.length > 0) {
        showToast(`✓ ${result.assistant_message || 'Ações da IA executadas com sucesso!'}`);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error && err.message
          ? err.message
          : 'Erro ao cadastrar os itens sugeridos. Tente novamente.';
      setErrorMessage(msg);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, actionsState: 'pending' } : m))
      );
    }
  };

  const handleDiscardActions = (messageId: string) => {
    triggerHapticFeedback(15);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, actionsState: 'discarded' } : m))
    );
  };

  const handleOpenCreatedRoute = (route: string) => {
    triggerHapticFeedback(20);
    onClose();
    navigate(route);
  };

  const screenContextBadgeLabel = useMemo(() => {
    if (screenContext.screen_type === 'free') {
      return 'Modo Livre • Tela Inicial (qualquer cadastro)';
    }
    if (screenContext.screen_type === 'form') {
      return `Auto-preenchimento ativo • ${screenContext.title}`;
    }
    return `Contexto • ${screenContext.title}`;
  }, [screenContext.screen_type, screenContext.title]);

  const screenContextBadgeClasses =
    screenContext.screen_type === 'form'
      ? 'border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-200'
      : screenContext.screen_type === 'free'
      ? 'border-violet-300/80 bg-violet-50 text-violet-800 dark:border-violet-500/35 dark:bg-violet-950/50 dark:text-violet-200'
      : 'border-border bg-surface-card text-ink-secondary';

  const unitAccentPill = isBorracharia
    ? 'border-unit-borracharia/30 bg-unit-borracharia-light text-unit-borracharia-dark dark:border-blue-500/35 dark:bg-blue-950/50 dark:text-blue-200'
    : 'border-unit-mecanica/30 bg-unit-mecanica-light text-unit-mecanica-dark dark:border-amber-500/35 dark:bg-amber-950/50 dark:text-amber-200';

  const unitAccentDot = isBorracharia
    ? 'bg-unit-borracharia dark:bg-blue-400'
    : 'bg-unit-mecanica dark:bg-amber-400';

  const unitPrimaryBtn = isBorracharia
    ? 'bg-unit-borracharia hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white border-unit-borracharia dark:border-blue-500'
    : 'bg-unit-mecanica hover:bg-amber-700 dark:bg-amber-600 dark:hover:bg-amber-500 text-white border-unit-mecanica dark:border-amber-500';

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      title="Assistente IA da Oficina"
      testId="ai-assistant-modal"
      className="max-h-[90vh] max-h-[90dvh] flex flex-col !p-4 sm:!p-5"
    >
      <div className="flex flex-col gap-3 min-h-0 flex-1">
        {/* Cabeçalho contextual da unidade + tela atual */}
        <div className="rounded-xl border border-border bg-surface-muted/60 px-3 py-2.5 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                data-testid="ai-unit-badge"
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${unitAccentPill}`}
              >
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${unitAccentDot}`} />
                <SystemIcon
                  name={isBorracharia ? 'tire' : 'motorcycle'}
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span>{unitName}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar assistente IA"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-card text-ink-secondary hover:text-ink-primary active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <SystemIcon name="close" className="h-4 w-4" />
            </button>
          </div>

          <div
            data-testid="ai-screen-context-badge"
            className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold leading-tight ${screenContextBadgeClasses}`}
          >
            <SystemIcon
              name={screenContext.screen_type === 'form' ? 'zap' : 'sparkles'}
              className="h-3 w-3 shrink-0"
            />
            <span className="truncate">{screenContextBadgeLabel}</span>
          </div>

          <p className="text-xs text-ink-secondary leading-relaxed">
            {screenContext.subtitle}
          </p>
        </div>

        {/* Área de conversa e sugestões */}
        <div
          data-testid="ai-messages-container"
          className="flex-1 min-h-[170px] max-h-[44vh] overflow-y-auto space-y-3 pr-0.5"
        >
          {messages.length === 0 && (
            <div className="space-y-2.5 py-1">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
                <SystemIcon name="sparkles" className="h-3.5 w-3.5 text-brand-accent" />
                <span>Sugestões rápidas para esta tela:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {quickSuggestions.map((suggestion, idx) => (
                  <button
                    key={suggestion}
                    type="button"
                    data-testid={`ai-suggestion-chip-${idx}`}
                    disabled={isSending || isRecording}
                    onClick={() => void handleSuggestionClick(suggestion)}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className="min-h-[38px] rounded-xl border border-border bg-surface-card px-3 py-2 text-left text-xs font-medium text-ink-primary hover:border-border-strong dark:hover:border-zinc-600 hover:bg-surface-muted/70 active:scale-[0.96] transition-tactile touch-manipulation animate-page-enter disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const targetScreenId = msg.formFillScreenId || screenContext.screen_id;
            const hasFormHandler =
              formFillController.hasActiveForm(targetScreenId) ||
              formFillController.hasActiveForm(screenContext.screen_id);

            const formFillEntries =
              msg.role === 'assistant' && msg.formFill
                ? Object.entries(msg.formFill)
                    .filter(([k]) => !HIDDEN_DATA_KEYS.has(k))
                    .map(([k, v]) => ({
                      key: k,
                      label: screenFieldLabels[k] || FIELD_LABELS[k] || k,
                      formatted: formatFieldValue(k, v),
                    }))
                    .filter((entry): entry is { key: string; label: string; formatted: string } =>
                      Boolean(entry.formatted)
                    )
                : [];

            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 animate-page-enter ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? isBorracharia
                        ? 'bg-unit-borracharia dark:bg-blue-600 text-white rounded-br-sm shadow-xs'
                        : 'bg-unit-mecanica dark:bg-amber-600 text-white rounded-br-sm shadow-xs'
                      : 'border border-border bg-surface-muted/70 dark:bg-zinc-800/80 text-ink-primary rounded-bl-sm'
                  }`}
                >
                  {(msg.isAudio || msg.hasImage) && (
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] font-medium opacity-90">
                      {msg.isAudio && (
                        <span className="inline-flex items-center gap-1">
                          <SystemIcon name="mic" className="h-3 w-3" />
                          <span>Mensagem de voz</span>
                        </span>
                      )}
                      {msg.hasImage && (
                        <span className="inline-flex items-center gap-1">
                          <SystemIcon name="camera" className="h-3 w-3" />
                          <span className="truncate max-w-[160px]">
                            {msg.imagePreviewName || 'Foto anexada'}
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  {msg.role === 'assistant' && msg.transcript && (
                    <p className="mt-1.5 border-t border-border/70 pt-1.5 text-[11px] text-ink-secondary">
                      Transcrição: &ldquo;{msg.transcript}&rdquo;
                    </p>
                  )}
                </div>

                {/* Cartão de Auto-preenchimento ao vivo dos campos da tela */}
                {msg.role === 'assistant' && formFillEntries.length > 0 && hasFormHandler && (
                  <div
                    data-testid="ai-form-fill-preview-card"
                    className="w-full rounded-xl border border-violet-300/80 dark:border-violet-500/40 bg-violet-50/70 dark:bg-violet-950/35 p-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)] space-y-2.5 animate-page-enter"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-950 dark:text-violet-100 tracking-tight">
                        <SystemIcon
                          name="zap"
                          className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400"
                        />
                        <span>
                          {formFillEntries.length === 1
                            ? '1 campo identificado para esta tela'
                            : `${formFillEntries.length} campos identificados para esta tela`}
                        </span>
                      </span>
                      {msg.formFillApplied && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200">
                          <SystemIcon name="check-circle" className="h-3 w-3" />
                          <span>Preenchido</span>
                        </span>
                      )}
                    </div>

                    <dl className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border border-violet-200/80 dark:border-violet-500/25 bg-surface-card/90 dark:bg-zinc-900/80 p-2.5">
                      {formFillEntries.map((entry) => (
                        <div key={entry.key} className="min-w-0">
                          <dt className="text-[10px] font-medium uppercase tracking-wide text-ink-secondary">
                            {entry.label}
                          </dt>
                          <dd className="text-xs font-semibold text-ink-primary tabular-nums break-words">
                            {entry.formatted}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    <button
                      type="button"
                      data-testid="ai-apply-form-fill-button"
                      onClick={() => handleApplyFormFill(msg.id, targetScreenId, msg.formFill!)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-600 dark:border-emerald-500 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <SystemIcon name="sparkles" className="h-4 w-4 shrink-0" />
                      <span>
                        {msg.formFillApplied
                          ? 'Aplicar Novamente na Tela'
                          : 'Preencher Campos da Tela'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Cartão de prévia estruturada (Cadastro direto no banco) */}
                {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
                  <div
                    data-testid="ai-actions-preview-card"
                    className="w-full rounded-xl border border-border bg-surface-card p-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] space-y-2.5 animate-page-enter"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary tracking-tight">
                        <SystemIcon name="sparkles" className="h-3.5 w-3.5 text-brand-accent" />
                        <span>
                          {msg.actions.length === 1
                            ? '1 ação pronta para cadastrar'
                            : `${msg.actions.length} ações prontas para cadastrar`}
                        </span>
                      </span>
                      {msg.actionsState === 'executed' && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200">
                          <SystemIcon name="check-circle" className="h-3 w-3" />
                          <span>Cadastrado</span>
                        </span>
                      )}
                      {msg.actionsState === 'discarded' && (
                        <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                          Descartado
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {msg.actions.map((action, actionIdx) => {
                        const meta = ACTION_META[action.action_type] || {
                          title: 'Ação',
                          badge: 'Registro',
                          icon: 'sparkles' as IconName,
                          accentClass:
                            'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
                        };
                        const entries = Object.entries(action.data || {})
                          .filter(([k]) => !HIDDEN_DATA_KEYS.has(k))
                          .map(([k, v]) => ({
                            key: k,
                            label: screenFieldLabels[k] || FIELD_LABELS[k] || k,
                            formatted: formatFieldValue(k, v),
                          }))
                          .filter(
                            (entry): entry is { key: string; label: string; formatted: string } =>
                              Boolean(entry.formatted)
                          );

                        return (
                          <div
                            key={`${msg.id}-action-${actionIdx}`}
                            data-testid={`ai-action-item-${action.action_type}`}
                            className="rounded-lg border border-border bg-surface-muted/40 p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${meta.accentClass}`}
                                >
                                  <SystemIcon
                                    name={
                                      action.action_type === 'CREATE_VEHICLE' && isBorracharia
                                        ? 'clients'
                                        : meta.icon
                                    }
                                    className="h-3.5 w-3.5"
                                  />
                                </span>
                                <span className="text-xs font-semibold text-ink-primary truncate">
                                  {meta.title}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide border ${meta.accentClass}`}
                              >
                                {meta.badge}
                              </span>
                            </div>

                            {action.summary && (
                              <p className="text-xs text-ink-secondary leading-snug break-words">
                                {action.summary}
                              </p>
                            )}

                            {entries.length > 0 && (
                              <dl className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-x-3 gap-y-1 pt-1 border-t border-border/60">
                                {entries.map((entry) => (
                                  <div key={entry.key} className="min-w-0">
                                    <dt className="text-[10px] font-medium uppercase tracking-wide text-ink-secondary">
                                      {entry.label}
                                    </dt>
                                    <dd className="text-xs font-medium text-ink-primary tabular-nums break-words">
                                      {entry.formatted}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Botões Confirmar / Descartar */}
                    {(msg.actionsState === 'pending' || msg.actionsState === 'executing') && (
                      <div className="flex flex-col min-[360px]:flex-row gap-2 pt-1">
                        <button
                          type="button"
                          data-testid="ai-confirm-actions-button"
                          disabled={msg.actionsState === 'executing'}
                          onClick={() => void handleConfirmActions(msg.id, msg.actions!)}
                          className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold shadow-xs transition-tactile active:scale-[0.96] touch-manipulation disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${unitPrimaryBtn}`}
                        >
                          <SystemIcon name="check-circle" className="h-4 w-4 shrink-0" />
                          <span>
                            {msg.actionsState === 'executing'
                              ? 'Cadastrando...'
                              : 'Confirmar e Cadastrar'}
                          </span>
                        </button>

                        <Button
                          type="button"
                          variant="secondary"
                          size="default"
                          disabled={msg.actionsState === 'executing'}
                          onClick={() => handleDiscardActions(msg.id)}
                          className="min-h-[44px] min-[360px]:w-auto"
                        >
                          Descartar
                        </Button>
                      </div>
                    )}

                    {/* Resumo pós-execução com atalhos diretos */}
                    {msg.actionsState === 'executed' && (
                      <div
                        data-testid="ai-executed-summary"
                        className="rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/40 p-2.5 space-y-2 animate-page-enter"
                      >
                        <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                          {msg.executionSummary}
                        </p>
                        {msg.executedItems && msg.executedItems.length > 0 && (
                          <div className="space-y-1.5">
                            {msg.executedItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-md border border-emerald-200/80 dark:border-emerald-500/25 bg-surface-card dark:bg-zinc-900/90 px-2.5 py-1.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-ink-primary truncate">
                                    {item.title}
                                  </p>
                                  {item.subtitle && (
                                    <p className="text-[11px] text-ink-secondary truncate">
                                      {item.subtitle}
                                    </p>
                                  )}
                                </div>
                                {item.route && (
                                  <button
                                    type="button"
                                    data-testid={`ai-open-route-${item.action_type}`}
                                    onClick={() => handleOpenCreatedRoute(item.route)}
                                    className="shrink-0 min-h-[34px] inline-flex items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-zinc-200/70 dark:hover:bg-zinc-700/80 active:scale-[0.96] transition-tactile touch-manipulation"
                                  >
                                    <span>Abrir →</span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {msg.executionErrors && msg.executionErrors.length > 0 && (
                          <p className="text-xs text-status-danger-text">
                            {msg.executionErrors.join(' • ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {isSending && (
            <div
              role="status"
              aria-live="polite"
              data-testid="ai-thinking-indicator"
              className="inline-flex items-center gap-2.5 rounded-2xl rounded-bl-sm border border-border bg-surface-muted/70 dark:bg-zinc-800/80 px-3.5 py-2.5 text-xs text-ink-secondary animate-page-enter"
            >
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span
                  className={`h-1.5 w-1.5 rounded-full animate-bounce ${unitAccentDot}`}
                  style={{ animationDelay: '0ms', animationDuration: '900ms' }}
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full animate-bounce ${unitAccentDot}`}
                  style={{ animationDelay: '150ms', animationDuration: '900ms' }}
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full animate-bounce ${unitAccentDot}`}
                  style={{ animationDelay: '300ms', animationDuration: '900ms' }}
                />
              </span>
              <span>Interpretando sua solicitação...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Erro amigável */}
        {errorMessage && (
          <div
            role="alert"
            data-testid="ai-error-banner"
            className="flex items-start gap-2 rounded-xl border border-status-danger-border bg-status-danger-bg px-3 py-2.5 text-xs text-status-danger-text shrink-0"
          >
            <SystemIcon name="alert-triangle" className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed">{errorMessage}</span>
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={() => setErrorMessage(null)}
              className="shrink-0 rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10 transition-colors touch-manipulation"
            >
              <SystemIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Input oculto para câmera / galeria */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          data-testid="ai-camera-input"
          className="hidden"
          onChange={handlePhotoSelected}
        />

        {/* Barra de gravação ativa ou compositor de texto + câmera + microfone */}
        <div className="border-t border-border pt-3 shrink-0 space-y-2">
          {/* Prévia da foto anexada */}
          {selectedPhoto && (
            <div
              data-testid="ai-photo-preview"
              className="inline-flex max-w-full items-center gap-2 rounded-xl border border-violet-300/80 dark:border-violet-500/40 bg-violet-50/70 dark:bg-violet-950/40 px-2.5 py-1.5 animate-page-enter"
            >
              {photoPreviewUrl ? (
                <img
                  src={photoPreviewUrl}
                  alt="Prévia da foto anexada"
                  className="h-10 w-10 shrink-0 rounded-lg object-cover border border-border"
                />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-card text-ink-secondary">
                  <SystemIcon name="camera" className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink-primary max-w-[190px]">
                  {selectedPhoto.name || 'Foto capturada'}
                </p>
                <p className="text-[11px] text-ink-secondary">
                  Pronta para leitura pela IA
                </p>
              </div>
              <button
                type="button"
                aria-label="Remover foto anexada"
                onClick={clearSelectedPhoto}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-card text-ink-secondary hover:text-ink-primary active:scale-[0.94] transition-tactile touch-manipulation"
              >
                <SystemIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isRecording ? (
            <div
              data-testid="ai-recording-indicator"
              className="rounded-xl border border-rose-200 bg-rose-50/80 dark:border-rose-500/35 dark:bg-rose-950/40 p-3 space-y-2.5 animate-page-enter"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full bg-rose-500 animate-live-pulse" />
                    <span className="relative h-3 w-3 rounded-full bg-rose-600 dark:bg-rose-500" />
                  </span>
                  <span className="text-xs font-semibold text-rose-900 dark:text-rose-100">
                    Gravando áudio...
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                  {formatTimer(recordingSeconds)}
                </span>
              </div>

              {liveTranscript && (
                <p className="rounded-lg border border-rose-200/70 bg-surface-card/95 dark:border-rose-500/30 dark:bg-zinc-900/90 px-2.5 py-1.5 text-xs text-ink-primary break-words">
                  &ldquo;{liveTranscript}&rdquo;
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelRecording}
                  className="min-h-[44px] flex-1 rounded-lg border border-border bg-surface-card dark:bg-zinc-900 px-3 py-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary active:scale-[0.96] transition-tactile touch-manipulation"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  data-testid="ai-stop-send-audio-button"
                  onClick={handleStopAndSendRecording}
                  className="min-h-[44px] flex-[1.4] inline-flex items-center justify-center gap-2 rounded-lg border border-rose-600 bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 active:scale-[0.96] transition-tactile touch-manipulation"
                >
                  <SystemIcon name="stop" className="h-3.5 w-3.5" />
                  <span>Enviar Áudio</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitText(e)} className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="ai-mic-button"
                aria-label="Gravar comando por voz"
                title="Gravar comando por voz"
                disabled={isSending}
                onClick={() => void handleStartRecording()}
                className="min-h-[48px] min-w-[44px] sm:min-w-[48px] shrink-0 inline-flex items-center justify-center rounded-xl border border-border bg-surface-muted text-ink-primary hover:bg-zinc-200/70 dark:hover:bg-zinc-700/80 active:scale-[0.96] transition-tactile touch-manipulation disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <SystemIcon name="mic" className="h-5 w-5" />
              </button>

              <button
                type="button"
                data-testid="ai-camera-button"
                aria-label="Fotografar placa, pneu ou documento"
                title="Fotografar placa, pneu ou documento"
                disabled={isSending}
                onClick={() => {
                  triggerHapticFeedback(15);
                  photoInputRef.current?.click();
                }}
                className={`min-h-[48px] min-w-[44px] sm:min-w-[48px] shrink-0 inline-flex items-center justify-center rounded-xl border active:scale-[0.96] transition-tactile touch-manipulation disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  selectedPhoto
                    ? 'border-violet-400 bg-violet-100 text-violet-800 dark:border-violet-500/60 dark:bg-violet-950/60 dark:text-violet-200'
                    : 'border-border bg-surface-muted text-ink-primary hover:bg-zinc-200/70 dark:hover:bg-zinc-700/80'
                }`}
              >
                <SystemIcon name="camera" className="h-5 w-5" />
              </button>

              <input
                type="text"
                data-testid="ai-chat-input"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isSending}
                placeholder={
                  selectedPhoto
                    ? 'Opcional: detalhe a foto ou envie direto...'
                    : screenContext.screen_type === 'form'
                    ? 'Dite ou digite os dados para preencher...'
                    : 'Digite, grave áudio ou envie foto...'
                }
                aria-label="Mensagem para o assistente IA"
                className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-border bg-surface-card px-3 py-2.5 text-[16px] sm:text-sm text-ink-primary dark:[color-scheme:dark] placeholder:text-ink-disabled focus:border-brand-accent focus:outline-none focus:ring-2 focus:ring-brand-accent/20 disabled:opacity-60"
              />

              <button
                type="submit"
                data-testid="ai-send-button"
                aria-label="Enviar mensagem para IA"
                title="Enviar"
                disabled={isSending || (!inputText.trim() && !selectedPhoto)}
                className={`min-h-[48px] min-w-[44px] sm:min-w-[48px] shrink-0 inline-flex items-center justify-center rounded-xl border shadow-xs active:scale-[0.96] transition-tactile touch-manipulation disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${unitPrimaryBtn}`}
              >
                <SystemIcon name="send" className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
};
