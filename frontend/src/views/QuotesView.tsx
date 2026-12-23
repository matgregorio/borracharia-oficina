import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppController } from '../controllers/AppController';
import { ApiModel } from '../models/api.model';
import type { Quote } from '../models/types';

export const QuotesView: React.FC = () => {
  const { activeUnit, clients, vehicles } = useAppController();
  const [items, setItems] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [description, setDescription] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeUnit) return;
    setLoading(true);
    try {
      const res = await ApiModel.listQuotes(activeUnit.id);
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar orçamentos.');
    } finally {
      setLoading(false);
    }
  }, [activeUnit]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (!activeUnit) return;
    const cId = selectedClientId || clients[0]?.id;
    const vId = selectedVehicleId || vehicles[0]?.id;
    if (!cId || !vId || !description.trim()) {
      setError('Selecione cliente, veículo e descreva o orçamento.');
      return;
    }
    setError(null);
    try {
      const price = Number(itemPrice.replace(',', '.')) || 0;
      await ApiModel.createQuote(activeUnit.id, {
        client_id: cId,
        vehicle_id: vId,
        description: description.trim(),
        items:
          itemName.trim() && price > 0
            ? [{ item_type: 'SERVICE', name: itemName.trim(), quantity: 1, unit_price: price }]
            : [],
      });
      setDescription('');
      setItemName('');
      setItemPrice('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar orçamento.');
    }
  };

  const setStatus = async (q: Quote, status: string) => {
    if (!activeUnit) return;
    await ApiModel.updateQuoteStatus(activeUnit.id, q.id, status);
    await load();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Orçamentos</Text>
        <Pressable onPress={() => setShowForm((v) => !v)} style={styles.addBtn}>
          <Text style={styles.addBtnText}>{showForm ? 'Fechar' : '+ Novo'}</Text>
        </Pressable>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {showForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Novo Orçamento</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {clients.map((c) => {
                const active = (selectedClientId || clients[0]?.id) === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedClientId(c.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={styles.chipText}>{c.full_name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {vehicles.map((v) => {
                const active = (selectedVehicleId || vehicles[0]?.id) === v.id;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => setSelectedVehicleId(v.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={styles.chipText}>
                      {v.license_plate} · {v.model}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Descrição *"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <View style={styles.row2}>
            <TextInput
              value={itemName}
              onChangeText={setItemName}
              placeholder="Serviço/Peça"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={itemPrice}
              onChangeText={setItemPrice}
              placeholder="R$"
              keyboardType="decimal-pad"
              placeholderTextColor="#71717A"
              style={[styles.input, { width: 92 }]}
            />
          </View>
          <Pressable onPress={() => void handleCreate()} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Salvar Orçamento</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color="#DC2626" style={{ marginTop: 20 }} />
      ) : items.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.meta}>Nenhum orçamento encontrado.</Text>
        </View>
      ) : (
        items.map((q) => (
          <View key={q.id} style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.cardTitle}>
                Orç. #{q.number} · {q.license_plate || 'Sem placa'}
              </Text>
              <Text style={styles.badge}>{q.status}</Text>
            </View>
            <Text style={styles.meta}>{q.client_name}</Text>
            <Text style={styles.desc}>{q.description}</Text>
            <Text style={styles.price}>R$ {Number(q.total_amount).toFixed(2)}</Text>
            <View style={styles.row2}>
              <Pressable
                onPress={() => void setStatus(q, 'APPROVED')}
                style={[styles.secondaryBtn, { flex: 1 }]}
              >
                <Text style={styles.secondaryBtnText}>Aprovar</Text>
              </Pressable>
              <Pressable
                onPress={() => void setStatus(q, 'REJECTED')}
                style={[styles.secondaryBtn, { flex: 1 }]}
              >
                <Text style={styles.secondaryBtnText}>Recusar</Text>
              </Pressable>
            </View>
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
  errorText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 14,
    gap: 8,
  },
  cardTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '800' },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3F3F46',
    backgroundColor: '#09090B',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: { borderColor: '#DC2626', backgroundColor: 'rgba(220,38,38,0.2)' },
  chipText: { color: '#FAFAFA', fontSize: 12, fontWeight: '600' },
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
  row2: { flexDirection: 'row', gap: 8 },
  meta: { color: '#A1A1AA', fontSize: 12 },
  desc: { color: '#E4E4E7', fontSize: 13 },
  price: { color: '#10B981', fontSize: 15, fontWeight: '800' },
  badge: { color: '#FDE68A', fontSize: 11, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: '#27272A',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#FAFAFA', fontSize: 12, fontWeight: '700' },
  saveBtn: { backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
