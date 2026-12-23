import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppController } from '../controllers/AppController';
import { ApiModel } from '../models/api.model';
import type { UnitModule, User, UserRole } from '../models/types';

export const SettingsView: React.FC = () => {
  const { user, units, activeUnit, selectUnit, setActiveTab, signOut } = useAppController();
  const isOwner = user?.role === 'OWNER' || user?.role === 'SUPER_ADMIN';
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [users, setUsers] = useState<User[]>([]);
  const [modules, setModules] = useState<UnitModule[]>([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('EMPLOYEE');
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeUnit) return;
    const reqs: Promise<unknown>[] = [ApiModel.listModules(activeUnit.id)];
    if (isOwner) reqs.push(ApiModel.listUsers());
    const [modRes, usrRes] = await Promise.all(reqs);
    setModules((modRes as UnitModule[]) || []);
    if (usrRes) setUsers(usrRes as User[]);
  }, [activeUnit, isOwner]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateUser = async () => {
    if (!email.trim() || !fullName.trim()) {
      setFeedback('Informe e-mail Google e nome completo.');
      return;
    }
    try {
      await ApiModel.createUser({
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        role,
        unit_id: activeUnit?.id || null,
      });
      setEmail('');
      setFullName('');
      setFeedback('Usuário autorizado (login exclusivo Google, sem senha).');
      await load();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao criar usuário.');
    }
  };

  const handleToggleModule = async (m: UnitModule) => {
    if (!activeUnit || !isSuperAdmin) return;
    await ApiModel.updateModule(activeUnit.id, m.module_code, !m.is_enabled);
    await load();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Ajustes</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Unidade Ativa</Text>
        <View style={styles.row}>
          {units.map((u) => (
            <Pressable
              key={u.id}
              onPress={() => selectUnit(u.slug)}
              style={[styles.chip, u.id === activeUnit?.id && styles.chipActive]}
            >
              <Text style={styles.chipText}>
                {u.slug === 'mecanica_motos' ? 'Motos' : 'Borracharia'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Módulos Adicionais</Text>
        <View style={styles.row}>
          <Pressable onPress={() => setActiveTab('quotes')} style={styles.chip}>
            <Text style={styles.chipText}>Orçamentos</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab('scheduling')} style={styles.chip}>
            <Text style={styles.chipText}>Agenda</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab('clients')} style={styles.chip}>
            <Text style={styles.chipText}>Clientes</Text>
          </Pressable>
          <Pressable onPress={() => setActiveTab('fiscal')} style={styles.chip}>
            <Text style={styles.chipText}>Fiscal</Text>
          </Pressable>
        </View>
      </View>

      {isOwner && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Usuários Autorizados (Google-Only)</Text>
          {feedback && <Text style={styles.okText}>{feedback}</Text>}
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Nome completo *"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="E-mail Google *"
            autoCapitalize="none"
            keyboardType="email-address"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <View style={styles.row}>
            {(['EMPLOYEE', 'OWNER'] as UserRole[]).map((r) => (
              <Pressable
                key={r}
                onPress={() => setRole(r)}
                style={[styles.chip, role === r && styles.chipActive]}
              >
                <Text style={styles.chipText}>{r === 'OWNER' ? 'Dono' : 'Funcionário'}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => void handleCreateUser()} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Autorizar Conta Google</Text>
          </Pressable>
          {users.map((u) => (
            <View key={u.id} style={styles.userRow}>
              <Text style={styles.userName}>{u.full_name}</Text>
              <Text style={styles.meta}>
                {u.email || u.username} · {u.role}
              </Text>
            </View>
          ))}
        </View>
      )}

      {isSuperAdmin && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Controle de Módulos (Exclusivo SuperAdmin)</Text>
          {modules.map((m) => (
            <View key={m.module_code} style={styles.switchRow}>
              <Text style={styles.meta}>{m.module_code}</Text>
              <Switch value={m.is_enabled} onValueChange={() => void handleToggleModule(m)} />
            </View>
          ))}
        </View>
      )}

      <Pressable onPress={signOut} style={styles.logoutBtn}>
        <Text style={styles.logoutText}>Sair da Conta</Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  title: { color: '#FAFAFA', fontSize: 18, fontWeight: '800' },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 14,
    gap: 10,
  },
  cardTitle: { color: '#FAFAFA', fontSize: 14, fontWeight: '800' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3F3F46',
    backgroundColor: '#09090B',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: { borderColor: '#DC2626', backgroundColor: 'rgba(220,38,38,0.2)' },
  chipText: { color: '#FAFAFA', fontSize: 12, fontWeight: '700' },
  input: {
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FAFAFA',
    fontSize: 13,
  },
  okText: { color: '#6EE7B7', fontSize: 12, fontWeight: '700' },
  saveBtn: { backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  userRow: { borderTopWidth: 1, borderTopColor: '#27272A', paddingTop: 8 },
  userName: { color: '#FAFAFA', fontSize: 13, fontWeight: '700' },
  meta: { color: '#A1A1AA', fontSize: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoutBtn: {
    borderWidth: 1,
    borderColor: '#7F1D1D',
    backgroundColor: 'rgba(127,29,29,0.25)',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: '#FCA5A5', fontSize: 14, fontWeight: '700' },
});
