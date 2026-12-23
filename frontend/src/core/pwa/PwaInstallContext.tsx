import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

export type PwaInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export interface PwaInstallContextValue {
  isInstalled: boolean;
  isIOS: boolean;
  canPromptInstall: boolean;
  triggerInstall: () => Promise<PwaInstallOutcome>;
}

function detectStandaloneInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const navigatorStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return standaloneMedia || navigatorStandalone;
}

function detectIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports as Macintosh with touch points
  const isTouchMac = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return isTouchMac;
}

const DEFAULT_CONTEXT_VALUE: PwaInstallContextValue = {
  isInstalled: false,
  isIOS: false,
  canPromptInstall: false,
  triggerInstall: async () => 'unavailable',
};

const PwaInstallContext = createContext<PwaInstallContextValue>(DEFAULT_CONTEXT_VALUE);

export const PwaInstallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandaloneInstalled());
  const [isIOS] = useState<boolean>(() => detectIOSDevice());
  const [canPromptInstall, setCanPromptInstall] = useState<boolean>(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setCanPromptInstall(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanPromptInstall(false);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    let mediaQuery: MediaQueryList | null = null;
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        deferredPromptRef.current = null;
        setCanPromptInstall(false);
        setIsInstalled(true);
      }
    };

    if (typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(display-mode: standalone)');
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleDisplayModeChange);
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<PwaInstallOutcome> => {
    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) {
      return 'unavailable';
    }

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      deferredPromptRef.current = null;
      setCanPromptInstall(false);
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      return choice.outcome;
    } catch {
      deferredPromptRef.current = null;
      setCanPromptInstall(false);
      return 'unavailable';
    }
  }, []);

  const value = useMemo<PwaInstallContextValue>(
    () => ({
      isInstalled,
      isIOS,
      canPromptInstall,
      triggerInstall,
    }),
    [isInstalled, isIOS, canPromptInstall, triggerInstall]
  );

  return <PwaInstallContext.Provider value={value}>{children}</PwaInstallContext.Provider>;
};

export function usePwaInstall(): PwaInstallContextValue {
  return useContext(PwaInstallContext);
}
