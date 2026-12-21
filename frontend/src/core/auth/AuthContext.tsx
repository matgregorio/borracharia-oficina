import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiClient,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  performTokenRefresh,
  saveTokens,
  setOnSessionExpired,
  STORAGE_KEYS,
} from '../../api/client';
import type { LoginRequest, UserProfile } from '../../api/schema';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  sessionExpiredBanner: string | null;
  clearSessionExpiredBanner: () => void;
  login: (credentials: LoginRequest) => Promise<UserProfile>;
  loginWithGoogle: (credential: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getCachedUserProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => getCachedUserProfile());
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [sessionExpiredBanner, setSessionExpiredBanner] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const clearSessionExpiredBanner = useCallback(() => {
    setSessionExpiredBanner(null);
  }, []);

  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
      setSessionExpiredBanner(
        'Seu tempo de acesso terminou. Digite sua senha para entrar de novo.'
      );
    });
    return () => setOnSessionExpired(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    const initSession = async () => {
      const access = getAccessToken();
      const refresh = getRefreshToken();

      if (!access && !refresh) {
        if (mounted) {
          setUser(null);
          setIsInitializing(false);
        }
        return;
      }

      try {
        if (!access && refresh) {
          const refreshed = await performTokenRefresh();
          if (refreshed && mounted) {
            setUser(refreshed.user);
            setIsInitializing(false);
            return;
          }
        }

        const profile = await apiClient.getMe();
        if (mounted) {
          localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
          setUser(profile);
        }
      } catch {
        if (mounted) {
          clearTokens();
          setUser(null);
        }
      } finally {
        if (mounted) {
          setIsInitializing(false);
        }
      }
    };

    void initSession();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (credentials: LoginRequest): Promise<UserProfile> => {
    const normalizedUsername = credentials.username.trim().toLowerCase();
    const tokenData = await apiClient.login({
      username: normalizedUsername,
      password: credentials.password,
    });
    saveTokens(tokenData);
    setSessionExpiredBanner(null);
    setUser(tokenData.user);
    return tokenData.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string): Promise<UserProfile> => {
    const tokenData = await apiClient.loginWithGoogle({ credential });
    saveTokens(tokenData);
    setSessionExpiredBanner(null);
    setUser(tokenData.user);
    return tokenData.user;
  }, []);

  const logout = useCallback(async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) {
        await apiClient.logout(refresh);
      }
    } catch {
      // Ignore network error during logout cleanup
    } finally {
      clearTokens();
      setUser(null);
      showToast('✓ Você saiu do sistema com segurança.');
    }
  }, [showToast]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      toastMessage,
      showToast,
      dismissToast,
      sessionExpiredBanner,
      clearSessionExpiredBanner,
      login,
      loginWithGoogle,
      logout,
    }),
    [
      user,
      isInitializing,
      toastMessage,
      showToast,
      dismissToast,
      sessionExpiredBanner,
      clearSessionExpiredBanner,
      login,
      loginWithGoogle,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return ctx;
}
