import React, { useState } from 'react';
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

export const LoginView: React.FC = () => {
  const { signInLocal, signInWithGoogle, apiStatus } = useAppController();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [googleToken, setGoogleToken] = useState('');
  const [showDevLogin, setShowDevLogin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSubmit = async () => {
    if (!googleToken.trim()) {
      setError('Cole o token Google ID ou utilize o login configurado.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle(googleToken.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login Google.');
    } finally {
      setLoading(false);
    }
  };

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
            Arquitetura MVC · React Native + Node.js Express + Supabase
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
          <TextInput
            value={googleToken}
            onChangeText={setGoogleToken}
            placeholder="Google ID Token (OAuth2)"
            placeholderTextColor="#71717A"
            autoCapitalize="none"
            style={styles.input}
          />
          <Pressable
            onPress={() => void handleGoogleSubmit()}
            disabled={loading}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Entrar com Google</Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => setShowDevLogin((v) => !v)}
            style={styles.linkBtn}
          >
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
  label: { color: '#D4D4D8', fontSize: 13, fontWeight: '600', marginTop: 4 },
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
  primaryBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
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
