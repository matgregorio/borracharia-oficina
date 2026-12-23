import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppController } from '../controllers/AppController';
import { ApiModel } from '../models/api.model';

WebBrowser.maybeCompleteAuthSession();

interface GoogleGsiWindow {
  google?: {
    accounts?: {
      id?: {
        initialize: (cfg: {
          client_id: string;
          callback: (resp: { credential?: string }) => void;
        }) => void;
        renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
      };
    };
  };
}

const NativeGoogleButton: React.FC<{
  clientId: string;
  onToken: (idToken: string) => void;
  disabled: boolean;
}> = ({ clientId, onToken, disabled }) => {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId,
    iosClientId: clientId,
    androidClientId: clientId,
    webClientId: clientId,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token;
      if (idToken) onToken(idToken);
    }
  }, [response, onToken]);

  return (
    <Pressable
      onPress={() => void promptAsync()}
      disabled={disabled || !request}
      style={({ pressed }) => [styles.googleBtn, pressed && styles.pressed]}
    >
      <Text style={styles.googleBtnText}>Continuar com Google</Text>
    </Pressable>
  );
};

export const LoginView: React.FC = () => {
  const { signInLocal, signInWithGoogle, apiStatus } = useAppController();
  const [googleClientId, setGoogleClientId] = useState<string>('');
  const [googleOnly, setGoogleOnly] = useState<boolean>(true);
  const [gsiReady, setGsiReady] = useState<boolean>(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showDevLogin, setShowDevLogin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gsiContainerRef = useRef<View | null>(null);

  useEffect(() => {
    let active = true;
    ApiModel.getAuthConfig()
      .then((cfg) => {
        if (!active) return;
        const envId =
          typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GOOGLE_CLIENT_ID
            ? process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID.trim()
            : '';
        setGoogleClientId((cfg.google_client_id || envId || '').trim());
        setGoogleOnly(Boolean(cfg.google_only));
      })
      .catch(() => {
        if (!active) return;
        const envId =
          typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_GOOGLE_CLIENT_ID
            ? process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID.trim()
            : '';
        setGoogleClientId(envId);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleCredential = React.useCallback(
    async (credential: string) => {
      setLoading(true);
      setError(null);
      try {
        await signInWithGoogle(credential);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha no login Google.');
      } finally {
        setLoading(false);
      }
    },
    [signInWithGoogle]
  );

  // Carrega Google Identity Services (GIS) nativamente no Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !googleClientId || typeof window === 'undefined') return;
    const win = window as unknown as GoogleGsiWindow;

    const renderBtn = () => {
      const container = gsiContainerRef.current as unknown as HTMLElement | null;
      if (!win.google?.accounts?.id || !container) return;
      win.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (resp) => {
          if (resp.credential) void handleGoogleCredential(resp.credential);
        },
      });
      container.innerHTML = '';
      win.google.accounts.id.renderButton(container, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 320,
        locale: 'pt-BR',
      });
      setGsiReady(true);
    };

    if (win.google?.accounts?.id) {
      renderBtn();
      return;
    }

    const existing = document.getElementById('google-gsi-sdk');
    if (existing) {
      existing.addEventListener('load', renderBtn);
      return () => existing.removeEventListener('load', renderBtn);
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-sdk';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderBtn;
    document.head.appendChild(script);
  }, [googleClientId, handleGoogleCredential]);

  const handleDevSubmit = async () => {
    if (!username.trim() || !password.trim()) {
      setError('Informe usuário e senha.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signInLocal(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciais inválidas.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.logoWrap}>
            <Image
              source={require('../../assets/mg-motos-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.title}>MG Motos</Text>
          <Text style={styles.subtitle}>
            Arquitetura MVC · React Native (Expo) + Node.js Express + Supabase
          </Text>

          <View style={styles.statusPill}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    apiStatus === 'online'
                      ? '#10B981'
                      : apiStatus === 'offline'
                        ? '#EF4444'
                        : '#F59E0B',
                },
              ]}
            />
            <Text style={styles.statusText}>
              API Node.js:{' '}
              {apiStatus === 'online'
                ? 'Conectada'
                : apiStatus === 'offline'
                  ? 'Indisponível'
                  : 'Verificando...'}
            </Text>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Acesso exclusivo via conta Google autorizada</Text>

          {Platform.OS === 'web' && googleClientId ? (
            <View style={styles.gsiWrap}>
              <View ref={gsiContainerRef} style={styles.gsiMount} />
              {!gsiReady && <ActivityIndicator color="#FFFFFF" style={{ marginTop: 8 }} />}
            </View>
          ) : Platform.OS !== 'web' && googleClientId ? (
            <NativeGoogleButton
              clientId={googleClientId}
              onToken={(token) => void handleGoogleCredential(token)}
              disabled={loading}
            />
          ) : (
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Configure `GOOGLE_CLIENT_ID` no backend ou `EXPO_PUBLIC_GOOGLE_CLIENT_ID` no app
                para ativar o botão Google Sign-In.
              </Text>
            </View>
          )}

          {loading && <ActivityIndicator color="#DC2626" style={{ marginTop: 6 }} />}

          {!googleOnly && (
            <>
              <Pressable onPress={() => setShowDevLogin((v) => !v)} style={styles.linkBtn}>
                <Text style={styles.linkText}>
                  {showDevLogin ? 'Ocultar acesso local (dev)' : 'Usar acesso local (apenas dev)'}
                </Text>
              </Pressable>

              {showDevLogin && (
                <View style={styles.devBox}>
                  <TextInput
                    value={username}
                    onChangeText={setUsername}
                    placeholder="Usuário"
                    placeholderTextColor="#71717A"
                    autoCapitalize="none"
                    style={styles.input}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Senha"
                    placeholderTextColor="#71717A"
                    secureTextEntry
                    style={styles.input}
                  />
                  <Pressable
                    onPress={() => void handleDevSubmit()}
                    disabled={loading}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.secondaryBtnText}>Entrar (Dev)</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#09090B' },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#18181B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 24,
    gap: 12,
  },
  logoWrap: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginBottom: 4,
  },
  logo: { width: 170, height: 84 },
  title: { color: '#FAFAFA', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#A1A1AA', fontSize: 12, textAlign: 'center', marginBottom: 4 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'center',
    backgroundColor: '#27272A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusDot: { width: 8, height: 8, borderRadius: 99 },
  statusText: { color: '#E4E4E7', fontSize: 12, fontWeight: '600' },
  errorBox: {
    backgroundColor: 'rgba(239,68,68,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
    borderRadius: 12,
    padding: 10,
  },
  errorText: { color: '#FCA5A5', fontSize: 13, fontWeight: '600' },
  infoBox: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 12,
    padding: 12,
  },
  infoText: { color: '#FDE68A', fontSize: 12, textAlign: 'center', lineHeight: 18 },
  label: { color: '#D4D4D8', fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  gsiWrap: { alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  gsiMount: { alignItems: 'center', justifyContent: 'center' },
  googleBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: { color: '#09090B', fontSize: 15, fontWeight: '700' },
  input: {
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FAFAFA',
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: '#27272A',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#FAFAFA', fontSize: 14, fontWeight: '700' },
  linkBtn: { paddingVertical: 6, alignItems: 'center' },
  linkText: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },
  devBox: { gap: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#27272A' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
