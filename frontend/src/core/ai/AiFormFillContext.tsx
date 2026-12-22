import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';

export type AiFormFillValues = Record<string, unknown>;

export type AiFormFillListener = (values: AiFormFillValues) => number | void;

export interface AiFormFillApplyResult {
  applied: boolean;
  fieldCount: number;
}

export interface AiFormFillController {
  register: (screenId: string, listener: AiFormFillListener) => () => void;
  applyFormFill: (screenId: string, values: AiFormFillValues) => AiFormFillApplyResult;
  hasActiveForm: (screenId: string) => boolean;
}

const NOOP_CONTROLLER: AiFormFillController = {
  register: () => () => {},
  applyFormFill: () => ({ applied: false, fieldCount: 0 }),
  hasActiveForm: () => false,
};

const AiFormFillContext = createContext<AiFormFillController>(NOOP_CONTROLLER);

export const AiFormFillProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const listenersRef = useRef<Map<string, Set<AiFormFillListener>>>(new Map());

  const register = useCallback((screenId: string, listener: AiFormFillListener) => {
    const map = listenersRef.current;
    let set = map.get(screenId);
    if (!set) {
      set = new Set();
      map.set(screenId, set);
    }
    set.add(listener);

    return () => {
      const currentSet = map.get(screenId);
      if (!currentSet) return;
      currentSet.delete(listener);
      if (currentSet.size === 0) {
        map.delete(screenId);
      }
    };
  }, []);

  const applyFormFill = useCallback(
    (screenId: string, values: AiFormFillValues): AiFormFillApplyResult => {
      if (!screenId || !values || typeof values !== 'object') {
        return { applied: false, fieldCount: 0 };
      }

      const cleanEntries = Object.entries(values).filter(
        ([, val]) => val !== undefined && val !== null && val !== ''
      );
      if (cleanEntries.length === 0) {
        return { applied: false, fieldCount: 0 };
      }

      const listeners = listenersRef.current.get(screenId);
      if (!listeners || listeners.size === 0) {
        return { applied: false, fieldCount: 0 };
      }

      const cleanPayload: AiFormFillValues = Object.fromEntries(cleanEntries);
      let reportedCount: number | null = null;
      listeners.forEach((fn) => {
        try {
          const result = fn(cleanPayload);
          if (typeof result === 'number' && Number.isFinite(result) && result >= 0) {
            reportedCount = reportedCount === null ? result : Math.max(reportedCount, result);
          }
        } catch {
          // Isola falhas individuais de formulário para não interromper o bus
        }
      });

      const fieldCount = reportedCount !== null ? reportedCount : cleanEntries.length;
      return { applied: fieldCount > 0, fieldCount };
    },
    []
  );

  const hasActiveForm = useCallback((screenId: string): boolean => {
    const listeners = listenersRef.current.get(screenId);
    return Boolean(listeners && listeners.size > 0);
  }, []);

  const controller = useMemo<AiFormFillController>(
    () => ({
      register,
      applyFormFill,
      hasActiveForm,
    }),
    [register, applyFormFill, hasActiveForm]
  );

  return (
    <AiFormFillContext.Provider value={controller}>{children}</AiFormFillContext.Provider>
  );
};

export function useAiFormFillController(): AiFormFillController {
  return useContext(AiFormFillContext);
}

/**
 * Conecta um formulário de tela ao barramento de preenchimento ao vivo da IA.
 * Usa `useRef` para a função `onApply`, evitando qualquer loop de re-renderização.
 */
export function useAiFormFill(screenId: string, onApply: AiFormFillListener): void {
  const { register } = useContext(AiFormFillContext);
  const onApplyRef = useRef<AiFormFillListener>(onApply);
  onApplyRef.current = onApply;

  useEffect(() => {
    if (!screenId) return;
    return register(screenId, (values) => onApplyRef.current(values));
  }, [register, screenId]);
}
