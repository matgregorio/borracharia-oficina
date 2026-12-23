import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppController } from '../controllers/AppController';

export const ClientsView: React.FC = () => {
  const { clients, addClient } = useAppController();
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (fullName.trim().length < 2) {
      setError('Informe o nome completo do cliente.');
      return;
    }
    setError(null);
    try {
      await addClient({
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        nickname: nickname.trim() || undefined,
      });
      setFullName('');
      setPhone('');
      setNickname('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar cliente.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Clientes ({clients.length})</Text>
        <Pressable onPress={() => setShowForm((v) => !v)} style={styles.addBtn}>
          <Text style={styles.addBtnText}>{showForm ? 'Fechar' : '+ Novo'}</Text>
        </Pressable>
      </View>

      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Cadastrar Cliente</Text>
          {error && <Text style={styles.errorText}>{error}</Text>}
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Nome completo *"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="WhatsApp / Telefone"
            keyboardType="phone-pad"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <TextInput
            value={nickname}
            onChangeText={setNickname}
            placeholder="Apelido (opcional)"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <Pressable onPress={() => void handleSave()} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Salvar Cliente</Text>
          </Pressable>
        </View>
      )}

      {clients.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nenhum cliente cadastrado</Text>
          <Text style={styles.emptyDesc}>Use o botão "+ Novo" acima para começar.</Text>
        </View>
      ) : (
        clients.map((c) => (
          <View key={c.id} style={styles.card}>
            <Text style={styles.name}>{c.full_name}</Text>
            <Text style={styles.meta}>
              {c.phone || 'Sem telefone'}
              {c.nickname ? ` · ${c.nickname}` : ''}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FAFAFA', fontSize: 18, fontWeight: '800' },
  addBtn: { backgroundColor: '#DC2626', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  formCard: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3F3F46',
    padding: 14,
    gap: 10,
  },
  formTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  errorText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FAFAFA',
    fontSize: 14,
  },
  saveBtn: { backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 24,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  emptyDesc: { color: '#A1A1AA', fontSize: 12 },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 14,
    gap: 4,
  },
  name: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  meta: { color: '#A1A1AA', fontSize: 12 },
});
