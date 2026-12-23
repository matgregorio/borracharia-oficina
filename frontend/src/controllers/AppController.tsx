import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiModel, getStoredToken, setStoredToken } from '../models/api.model';
import type {
  AppTab,
  Client,
  CompatibleMotorcycle,
  Product,
  Schedule,
  SchedulePickupMode,
  Unit,
  User,
  Vehicle,
} from '../models/types';

interface AppControllerValue {
  user: User | null;
  units: Unit[];
  activeUnit: Unit | null;
  activeTab: AppTab;
  products: Product[];
  schedules: Schedule[];
  clients: Client[];
  vehicles: Vehicle[];
  isBooting: boolean;
  isLoadingData: boolean;
  apiStatus: 'checking' | 'online' | 'offline';
  errorMessage: string | null;
  setActiveTab: (tab: AppTab) => void;
  selectUnit: (slug: string) => void;
  clearError: () => void;
  signInLocal: (username: string, password: string) => Promise<void>;
  signInWithGoogle: (credential: string) => Promise<void>;
  signOut: () => void;
  refreshUnitData: (q?: string) => Promise<void>;
  addProduct: (payload: {
    name: string;
    category: Product['category'];
    sku?: string;
    sale_price: string;
    cost_price?: string;
    initial_stock?: number;
    photo_url?: string | null;
    compatible_motorcycles?: CompatibleMotorcycle[];
  }) => Promise<void>;
  addSchedule: (payload: {
    client_id: string;
    scheduled_date: string;
    scheduled_time: string;
    service_description: string;
    pickup_mode: SchedulePickupMode;
    pickup_address?: string;
  }) => Promise<void>;
  addClient: (payload: { full_name: string; phone?: string; nickname?: string }) => Promise<void>;
}

const AppControllerContext = createContext<AppControllerValue | null>(null);

export const AppControllerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [activeUnit, setActiveUnit] = useState<Unit | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [products, setProducts] = useState<Product[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isBooting, setIsBooting] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadUnitsAndSelect = useCallback(async (currentUser: User) => {
    const unitList = await ApiModel.listUnits();
    setUnits(unitList);
    if (unitList.length === 0) {
      setActiveUnit(null);
      return;
    }
    const preferred =
      (currentUser.unit_id && unitList.find((u) => u.id === currentUser.unit_id)) ||
      unitList.find((u) => u.slug === 'mecanica_motos') ||
      unitList[0];
    setActiveUnit(preferred);
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        await ApiModel.checkHealth();
        if (active) setApiStatus('online');
      } catch {
        if (active) setApiStatus('offline');
      }

      const token = getStoredToken();
      if (token) {
        try {
          const me = await ApiModel.me();
          if (!active) return;
          setUser(me);
          await loadUnitsAndSelect(me);
        } catch {
          setStoredToken(null);
        }
      }
      if (active) setIsBooting(false);
    }
    void boot();
    return () => {
      active = false;
    };
  }, [loadUnitsAndSelect]);

  const refreshUnitData = useCallback(
    async (q?: string) => {
      if (!activeUnit || !user) return;
      setIsLoadingData(true);
      setErrorMessage(null);
      try {
        const [prodRes, schRes, cliRes, vehRes] = await Promise.all([
          ApiModel.listProducts(activeUnit.id, q),
          ApiModel.listSchedules(activeUnit.id),
          ApiModel.listClients(),
          ApiModel.listVehicles(),
        ]);
        setProducts(prodRes.items || []);
        setSchedules(schRes.items || []);
        setClients(cliRes.items || []);
        setVehicles(vehRes.items || []);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Falha ao carregar dados.');
      } finally {
        setIsLoadingData(false);
      }
    },
    [activeUnit, user]
  );

  useEffect(() => {
    if (user && activeUnit) {
      void refreshUnitData();
    }
  }, [user, activeUnit, refreshUnitData]);

  const selectUnit = useCallback(
    (slug: string) => {
      const found = units.find((u) => u.slug === slug);
      if (found) setActiveUnit(found);
    },
    [units]
  );

  const signInLocal = useCallback(
    async (username: string, password: string) => {
      setErrorMessage(null);
      const res = await ApiModel.loginLocal(username, password);
      setStoredToken(res.access_token);
      setUser(res.user);
      await loadUnitsAndSelect(res.user);
    },
    [loadUnitsAndSelect]
  );

  const signInWithGoogle = useCallback(
    async (credential: string) => {
      setErrorMessage(null);
      const res = await ApiModel.loginWithGoogle(credential);
      setStoredToken(res.access_token);
      setUser(res.user);
      await loadUnitsAndSelect(res.user);
    },
    [loadUnitsAndSelect]
  );

  const signOut = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setUnits([]);
    setActiveUnit(null);
    setProducts([]);
    setSchedules([]);
    setClients([]);
    setVehicles([]);
    setActiveTab('home');
  }, []);

  const addProduct = useCallback<AppControllerValue['addProduct']>(
    async (payload) => {
      if (!activeUnit) return;
      await ApiModel.createProduct(activeUnit.id, payload);
      await refreshUnitData();
    },
    [activeUnit, refreshUnitData]
  );

  const addSchedule = useCallback<AppControllerValue['addSchedule']>(
    async (payload) => {
      if (!activeUnit) return;
      await ApiModel.createSchedule(activeUnit.id, payload);
      await refreshUnitData();
    },
    [activeUnit, refreshUnitData]
  );

  const addClient = useCallback<AppControllerValue['addClient']>(
    async (payload) => {
      await ApiModel.createClient(payload);
      await refreshUnitData();
    },
    [refreshUnitData]
  );

  return (
    <AppControllerContext.Provider
      value={{
        user,
        units,
        activeUnit,
        activeTab,
        products,
        schedules,
        clients,
        vehicles,
        isBooting,
        isLoadingData,
        apiStatus,
        errorMessage,
        setActiveTab,
        selectUnit,
        clearError: () => setErrorMessage(null),
        signInLocal,
        signInWithGoogle,
        signOut,
        refreshUnitData,
        addProduct,
        addSchedule,
        addClient,
      }}
    >
      {children}
    </AppControllerContext.Provider>
  );
};

export function useAppController(): AppControllerValue {
  const ctx = useContext(AppControllerContext);
  if (!ctx) {
    throw new Error('useAppController deve ser usado dentro de AppControllerProvider.');
  }
  return ctx;
}
