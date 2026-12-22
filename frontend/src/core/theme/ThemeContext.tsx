import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export type ThemeMode = 'light' | 'dark';

export interface ThemeOrigin {
  x: number;
  y: number;
}

export interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: (origin?: ThemeOrigin) => void;
  setTheme: (mode: ThemeMode) => void;
}

const THEME_STORAGE_KEY = 'oficina_theme';
const LIGHT_THEME_COLOR = '#0F172A';
const DARK_THEME_COLOR = '#09090B';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished?: Promise<void>;
}

type StartViewTransitionFn = (updateCallback: () => void) => ViewTransitionLike;

interface FallbackWaveState {
  key: number;
  x: number;
  y: number;
  radius: number;
  targetTheme: ThemeMode;
}

function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return 'dark';
    if (saved === 'light') return 'light';
  } catch {
    // Storage indisponível (modo privado restrito)
  }
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return 'light';
}

function applyThemeToDocument(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const isDark = mode === 'dark';
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = mode;
  root.dataset.theme = mode;

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Storage indisponível
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const fallbackContextValue: ThemeContextValue = {
  theme: 'light',
  isDark: false,
  toggleTheme: () => {
    const next: ThemeMode =
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
        ? 'light'
        : 'dark';
    applyThemeToDocument(next);
  },
  setTheme: (mode: ThemeMode) => {
    applyThemeToDocument(mode);
  },
};

const ThemeContext = createContext<ThemeContextValue>(fallbackContextValue);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());
  const [wave, setWave] = useState<FallbackWaveState | null>(null);
  const waveTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (waveTimeoutRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(waveTimeoutRef.current);
      }
    };
  }, []);

  const commitTheme = useCallback((next: ThemeMode) => {
    applyThemeToDocument(next);
    setThemeState(next);
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      commitTheme(mode);
    },
    [commitTheme]
  );

  const toggleTheme = useCallback(
    (origin?: ThemeOrigin) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';

      if (typeof window === 'undefined' || typeof document === 'undefined' || prefersReducedMotion()) {
        commitTheme(next);
        return;
      }

      const x = typeof origin?.x === 'number' ? origin.x : window.innerWidth / 2;
      const y = typeof origin?.y === 'number' ? origin.y : window.innerHeight / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const startViewTransition = (
        document as unknown as { startViewTransition?: StartViewTransitionFn }
      ).startViewTransition;
      const canUseViewTransition =
        typeof startViewTransition === 'function' &&
        typeof document.documentElement.animate === 'function';

      if (canUseViewTransition && startViewTransition) {
        try {
          const transition = startViewTransition.call(document, () => {
            flushSync(() => {
              commitTheme(next);
            });
          });

          transition.ready
            .then(() => {
              document.documentElement.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                  ],
                },
                {
                  duration: 420,
                  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  pseudoElement: '::view-transition-new(root)',
                }
              );
            })
            .catch(() => {
              // Ignora transição interrompida por clique consecutivo
            });
          return;
        } catch {
          // Segue para fallback GPU
        }
      }

      // Fallback GPU-safe quando View Transitions API não está disponível (Safari antigo / jsdom)
      commitTheme(next);

      if (waveTimeoutRef.current !== null) {
        window.clearTimeout(waveTimeoutRef.current);
      }

      setWave({
        key: Date.now(),
        x,
        y,
        radius: Math.max(endRadius, 240),
        targetTheme: next,
      });

      waveTimeoutRef.current = window.setTimeout(() => {
        setWave(null);
        waveTimeoutRef.current = null;
      }, 340);
    },
    [commitTheme, theme]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      toggleTheme,
      setTheme,
    }),
    [theme, toggleTheme, setTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      {wave && (
        <div
          key={wave.key}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
        >
          <span
            className={`block rounded-full animate-theme-wave ${
              wave.targetTheme === 'dark' ? 'bg-zinc-950' : 'bg-slate-50'
            }`}
            style={{
              position: 'absolute',
              left: `${wave.x}px`,
              top: `${wave.y}px`,
              width: `${wave.radius * 2}px`,
              height: `${wave.radius * 2}px`,
              marginLeft: `${-wave.radius}px`,
              marginTop: `${-wave.radius}px`,
            }}
          />
        </div>
      )}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
