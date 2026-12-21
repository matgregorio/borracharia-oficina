import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient, STORAGE_KEYS } from '../../api/client';
import type { UnitModuleResponse, UnitResponse } from '../../api/schema';
import { triggerHapticFeedback } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { isModuleVisibleForUser } from '../registry';

interface UnitContextValue {
  units: UnitResponse[];
  activeUnit: UnitResponse | null;
  modules: UnitModuleResponse[];
  enabledModuleCodes: Set<string>;
  isLoadingUnits: boolean;
  isLoadingModules: boolean;
  unitSwitchCount: number;
  selectUnitBySlug: (slug: 'borracharia' | 'mecanica_motos', silent?: boolean) => Promise<void>;
  selectUnitById: (unitId: string, silent?: boolean) => Promise<void>;
  refreshModules: (unitIdOverride?: string) => Promise<UnitModuleResponse[]>;
  isModuleEnabledForActiveUnit: (moduleCode: string) => boolean;
}

const UnitContext = createContext<UnitContextValue | undefined>(undefined);

export const UnitProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, showToast } = useAuth();
  const [units, setUnits] = useState<UnitResponse[]>([]);
  const [activeUnit, setActiveUnit] = useState<UnitResponse | null>(null);
  const [modules, setModules] = useState<UnitModuleResponse[]>([]);
  const [isLoadingUnits, setIsLoadingUnits] = useState<boolean>(false);
  const [isLoadingModules, setIsLoadingModules] = useState<boolean>(false);
  const [unitSwitchCount, setUnitSwitchCount] = useState<number>(0);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeUnit?.slug) {
      document.documentElement.dataset.activeUnit = activeUnit.slug;
    } else {
      delete document.documentElement.dataset.activeUnit;
    }
    return () => {
      if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.activeUnit;
      }
    };
  }, [activeUnit?.slug]);

  const loadModulesForUnit = useCallback(async (unitId: string): Promise<UnitModuleResponse[]> => {
    setIsLoadingModules(true);
    try {
      const list = await apiClient.listUnitModules(unitId);
      setModules(list);
      return list;
    } catch {
      setModules([]);
      return [];
    } finally {
      setIsLoadingModules(false);
    }
  }, []);

  const userId = user?.id;
  const userRole = user?.role;
  const userUnitId = user?.unit_id;

  useEffect(() => {
    let mounted = true;
    if (!isAuthenticated || !userId) {
      setUnits([]);
      setActiveUnit(null);
      setModules([]);
      return;
    }

    const loadInitialUnits = async () => {
      setIsLoadingUnits(true);
      try {
        const fetchedUnits = await apiClient.listUnits();
        if (!mounted) return;
        setUnits(fetchedUnits);

        let chosen: UnitResponse | undefined;
        if (userRole === 'EMPLOYEE' && userUnitId) {
          chosen = fetchedUnits.find((u) => u.id === userUnitId) || fetchedUnits[0];
        } else {
          const savedUnitId = localStorage.getItem(STORAGE_KEYS.ACTIVE_UNIT_ID);
          chosen =
            fetchedUnits.find((u) => u.id === savedUnitId) ||
            fetchedUnits.find((u) => u.slug === 'borracharia') ||
            fetchedUnits[0];
        }

        if (chosen) {
          setActiveUnit(chosen);
          localStorage.setItem(STORAGE_KEYS.ACTIVE_UNIT_ID, chosen.id);
          await loadModulesForUnit(chosen.id);
        }
      } catch {
        if (mounted) {
          setUnits([]);
          setActiveUnit(null);
        }
      } finally {
        if (mounted) {
          setIsLoadingUnits(false);
        }
      }
    };

    void loadInitialUnits();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, userId, userRole, userUnitId, loadModulesForUnit]);

  const selectUnitById = useCallback(
    async (unitId: string, silent = false) => {
      if (!user) return;
      if (user.role === 'EMPLOYEE' && user.unit_id && user.unit_id !== unitId) {
        return;
      }
      const found = units.find((u) => u.id === unitId);
      if (!found) return;
      if (activeUnit?.id === found.id) return;

      setActiveUnit(found);
      setUnitSwitchCount((prev) => prev + 1);
      localStorage.setItem(STORAGE_KEYS.ACTIVE_UNIT_ID, found.id);
      await loadModulesForUnit(found.id);
      if (!silent) {
        triggerHapticFeedback(40);
        showToast(`✓ Unidade alterada para: ${found.name}`);
      }
    },
    [user, units, activeUnit?.id, loadModulesForUnit, showToast]
  );

  const selectUnitBySlug = useCallback(
    async (slug: 'borracharia' | 'mecanica_motos', silent = false) => {
      const found = units.find((u) => u.slug === slug);
      if (!found) return;
      if (activeUnit?.id === found.id) return;
      await selectUnitById(found.id, silent);
    },
    [units, activeUnit, selectUnitById]
  );

  const refreshModules = useCallback(
    async (unitIdOverride?: string): Promise<UnitModuleResponse[]> => {
      const targetId = unitIdOverride || activeUnit?.id;
      if (!targetId) return [];
      const list = await apiClient.listUnitModules(targetId);
      if (!unitIdOverride || unitIdOverride === activeUnit?.id) {
        setModules(list);
      }
      return list;
    },
    [activeUnit]
  );

  const enabledModuleCodes = useMemo(() => {
    return new Set(modules.filter((m) => m.is_enabled).map((m) => m.module_code));
  }, [modules]);

  const isModuleEnabledForActiveUnit = useCallback(
    (moduleCode: string): boolean => {
      if (!user) return false;
      return isModuleVisibleForUser(moduleCode, user.role, enabledModuleCodes);
    },
    [user, enabledModuleCodes]
  );

  const value = useMemo<UnitContextValue>(
    () => ({
      units,
      activeUnit,
      modules,
      enabledModuleCodes,
      isLoadingUnits,
      isLoadingModules,
      unitSwitchCount,
      selectUnitBySlug,
      selectUnitById,
      refreshModules,
      isModuleEnabledForActiveUnit,
    }),
    [
      units,
      activeUnit,
      modules,
      enabledModuleCodes,
      isLoadingUnits,
      isLoadingModules,
      unitSwitchCount,
      selectUnitBySlug,
      selectUnitById,
      refreshModules,
      isModuleEnabledForActiveUnit,
    ]
  );

  return <UnitContext.Provider value={value}>{children}</UnitContext.Provider>;
};

export function useUnit(): UnitContextValue {
  const ctx = useContext(UnitContext);
  if (!ctx) {
    throw new Error('useUnit deve ser utilizado dentro de um UnitProvider');
  }
  return ctx;
}
