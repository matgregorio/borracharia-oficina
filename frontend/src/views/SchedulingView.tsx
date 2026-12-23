import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppController } from '../controllers/AppController';
import type { SchedulePickupMode } from '../models/types';

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const SchedulingView: React.FC = () => {
  const { schedules, clients, addSchedule } = useAppController();
  const [showForm, setShowForm] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('09:00');
  const [description, setDescription] = useState('');
  const [pickupMode, setPickupMode] = useState<SchedulePickupMode>('CLIENT_BRINGS');
  const [pickupAddress, setPickupAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    const clientId = selectedClientId || clients[0]?.id;
    if (!clientId) {
      setError('Cadastre ao menos um cliente antes de agendar.');
      return;
    }
    if (!description.trim()) {
      setError('Descreva o serviço agendado.');
      return;
    }
    setError(null);
    try {
      await addSchedule({
        client_id: clientId,
        scheduled_date: date,
        scheduled_time: time,
        service_description: description.trim(),
        pickup_mode: pickupMode,
        pickup_address: pickupMode === 'WORKSHOP_PICKUP' ? pickupAddress.trim() : undefined,
      });
      setDescription('');
      setPickupAddress('');
      setPickupMode('CLIENT_BRINGS');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar agendamento.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Agenda de Serviços</Text>
        <Pressable onPress={() => setShowForm((v) => !v)} style={styles.addBtn}>
          <Text style={styles.addBtnText}>{showForm ? 'Fechar' : '+ Agendar'}</Text>
        </Pressable>
      </View>

      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Novo Agendamento</Text>
          {error && <Text style={styles.errorText}>{error}</Text>}

          {clients.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {clients.slice(0, 8).map((c) => {
                  const selected = (selectedClientId || clients[0]?.id) === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setSelectedClientId(c.id)}
                      style={[styles.clientChip, selected && styles.clientChipActive]}
                    >
                      <Text style={styles.clientChipText}>{c.full_name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}

          <View style={styles.row2}>
            <TextInput
              value={date}
              onChangeText={setDate}
              placeholder="AAAA-MM-DD"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={time}
              onChangeText={setTime}
              placeholder="HH:MM"
              placeholderTextColor="#71717A"
              style={[styles.input, { width: 100 }]}
            />
          </View>

          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Descrição do serviço *"
            placeholderTextColor="#71717A"
            style={styles.input}
          />

          <Text style={styles.label}>Entrega / Retirada do veículo:</Text>
          <View style={styles.row2}>
            <Pressable
              onPress={() => setPickupMode('CLIENT_BRINGS')}
              style={[
                styles.modeBtn,
                pickupMode === 'CLIENT_BRINGS' && styles.modeBtnBlue,
              ]}
            >
              <Text style={styles.modeBtnText}>Cliente leva à oficina</Text>
            </Pressable>
            <Pressable
              onPress={() => setPickupMode('WORKSHOP_PICKUP')}
              style={[
                styles.modeBtn,
                pickupMode === 'WORKSHOP_PICKUP' && styles.modeBtnAmber,
              ]}
            >
              <Text style={styles.modeBtnText}>Oficina busca o veículo</Text>
            </Pressable>
          </View>

          {pickupMode === 'WORKSHOP_PICKUP' && (
            <TextInput
              value={pickupAddress}
              onChangeText={setPickupAddress}
              placeholder="Endereço / referência para buscar"
              placeholderTextColor="#71717A"
              style={[styles.input, { borderColor: '#F59E0B' }]}
            />
          )}

          <Pressable onPress={() => void handleSave()} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Salvar Agendamento</Text>
          </Pressable>
        </View>
      )}

      {schedules.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Agenda livre</Text>
          <Text style={styles.emptyDesc}>Nenhum serviço agendado até o momento.</Text>
        </View>
      ) : (
        schedules.map((s) => {
          const isPickup = s.pickup_mode === 'WORKSHOP_PICKUP';
          return (
            <View key={s.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.timeText}>
                  {s.scheduled_date} · {s.scheduled_time}
                </Text>
                <View style={[styles.badge, isPickup ? styles.badgePickup : styles.badgeBring]}>
                  <Text style={[styles.badgeText, isPickup && { color: '#FDE68A' }]}>
                    {isPickup ? 'Oficina busca' : 'Cliente leva'}
                  </Text>
                </View>
              </View>
              <Text style={styles.serviceText}>{s.service_description}</Text>
              <Text style={styles.metaText}>
                {s.client_name}
                {s.vehicle_plate ? ` · ${s.vehicle_plate}` : ''}
              </Text>
              {isPickup && s.pickup_address && (
                <Text style={styles.addressText}>Retirar em: {s.pickup_address}</Text>
              )}
            </View>
          );
        })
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
  label: { color: '#D4D4D8', fontSize: 12, fontWeight: '600' },
  row2: { flexDirection: 'row', gap: 8 },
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
  clientChip: {
    backgroundColor: '#27272A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  clientChipActive: { borderColor: '#DC2626', backgroundColor: 'rgba(220,38,38,0.2)' },
  clientChipText: { color: '#FAFAFA', fontSize: 12, fontWeight: '600' },
  modeBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3F3F46',
    backgroundColor: '#09090B',
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  modeBtnBlue: { borderColor: '#3B82F6', backgroundColor: 'rgba(59,130,246,0.18)' },
  modeBtnAmber: { borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.2)' },
  modeBtnText: { color: '#FAFAFA', fontSize: 12, fontWeight: '700', textAlign: 'center' },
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
    gap: 6,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  timeText: { color: '#60A5FA', fontSize: 12, fontWeight: '800' },
  badge: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  badgeBring: { borderColor: '#3F3F46', backgroundColor: '#27272A' },
  badgePickup: { borderColor: 'rgba(245,158,11,0.45)', backgroundColor: 'rgba(245,158,11,0.18)' },
  badgeText: { color: '#D4D4D8', fontSize: 11, fontWeight: '700' },
  serviceText: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  metaText: { color: '#A1A1AA', fontSize: 12 },
  addressText: { color: '#FCD34D', fontSize: 12, fontWeight: '600' },
});
