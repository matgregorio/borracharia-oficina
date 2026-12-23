import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppController } from '../controllers/AppController';
import { ApiModel } from '../models/api.model';
import type { WorkOrder, WorkOrderReceipt } from '../models/types';

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Aberta',
  IN_PROGRESS: 'Em andamento',
  WAITING_PARTS: 'Aguardando peça',
  COMPLETED: 'Concluída',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelada',
};

export const WorkOrdersView: React.FC = () => {
  const { activeUnit, clients, vehicles } = useAppController();
  const [items, setItems] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [description, setDescription] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');
  const [warrantyDays, setWarrantyDays] = useState('90');
  const [revisionDays, setRevisionDays] = useState('180');
  const [revisionNote, setRevisionNote] = useState('');
  const [damagePhotos, setDamagePhotos] = useState<string[]>([]);

  const [receipt, setReceipt] = useState<WorkOrderReceipt | null>(null);

  const load = useCallback(async () => {
    if (!activeUnit) return;
    setLoading(true);
    try {
      const res = await ApiModel.listWorkOrders(activeUnit.id);
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar OS.');
    } finally {
      setLoading(false);
    }
  }, [activeUnit]);

  useEffect(() => {
    void load();
  }, [load]);

  const addDamagePhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Permissão negada para fotos de avaria.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.5,
        base64: true,
      });
      if (!res.canceled && res.assets[0]) {
        const a = res.assets[0];
        const uri = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : a.uri;
        setDamagePhotos((prev) => [...prev, uri].slice(0, 6));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao anexar foto.');
    }
  };

  const handleCreate = async () => {
    if (!activeUnit) return;
    const cId = selectedClientId || clients[0]?.id;
    const vList = vehicles.filter((v) => !cId || v.client_id === cId);
    const vId = selectedVehicleId || vList[0]?.id || vehicles[0]?.id;

    if (!cId || !vId || !description.trim()) {
      setError('Selecione cliente, veículo e descreva o serviço.');
      return;
    }

    setError(null);
    try {
      const parsedPrice = Number(servicePrice.replace(',', '.')) || 0;
      await ApiModel.createWorkOrder(activeUnit.id, {
        client_id: cId,
        vehicle_id: vId,
        description: description.trim(),
        warranty_days: Number(warrantyDays) || null,
        next_revision_days: Number(revisionDays) || null,
        next_revision_note: revisionNote.trim() || null,
        damage_photos: damagePhotos,
        items:
          serviceName.trim() && parsedPrice > 0
            ? [{ item_type: 'SERVICE', name: serviceName.trim(), quantity: 1, unit_price: parsedPrice }]
            : [],
      });
      setDescription('');
      setServiceName('');
      setServicePrice('');
      setRevisionNote('');
      setDamagePhotos([]);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao abrir OS.');
    }
  };

  const handleAdvanceStatus = async (wo: WorkOrder) => {
    if (!activeUnit) return;
    const next =
      wo.status === 'OPEN'
        ? 'IN_PROGRESS'
        : wo.status === 'IN_PROGRESS'
          ? 'COMPLETED'
          : 'DELIVERED';
    await ApiModel.updateWorkOrder(activeUnit.id, wo.id, { status: next });
    await load();
  };

  const handleOpenReceipt = async (wo: WorkOrder) => {
    if (!activeUnit) return;
    try {
      const rec = await ApiModel.getWorkOrderReceipt(activeUnit.id, wo.id);
      setReceipt(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar comprovante.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Ordens de Serviço</Text>
        <Pressable onPress={() => setShowForm((v) => !v)} style={styles.addBtn}>
          <Text style={styles.addBtnText}>{showForm ? 'Fechar' : '+ Nova OS'}</Text>
        </Pressable>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {showForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Abrir Ordem de Serviço</Text>

          <Text style={styles.label}>Cliente</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 40 }}>
            <View style={styles.chipRow}>
              {clients.map((c) => {
                const active = (selectedClientId || clients[0]?.id) === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedClientId(c.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.full_name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Text style={styles.label}>Veículo</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 40 }}>
            <View style={styles.chipRow}>
              {vehicles.map((v) => {
                const active = (selectedVehicleId || vehicles[0]?.id) === v.id;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => setSelectedVehicleId(v.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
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
            placeholder="Descrição do problema / serviço *"
            placeholderTextColor="#71717A"
            multiline
            style={[styles.input, { minHeight: 68 }]}
          />

          <View style={styles.row2}>
            <TextInput
              value={serviceName}
              onChangeText={setServiceName}
              placeholder="Item serviço (opcional)"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={servicePrice}
              onChangeText={setServicePrice}
              placeholder="R$"
              keyboardType="decimal-pad"
              placeholderTextColor="#71717A"
              style={[styles.input, { width: 92 }]}
            />
          </View>

          <View style={styles.row2}>
            <TextInput
              value={warrantyDays}
              onChangeText={setWarrantyDays}
              placeholder="Garantia (dias)"
              keyboardType="numeric"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={revisionDays}
              onChangeText={setRevisionDays}
              placeholder="Revisão em (dias)"
              keyboardType="numeric"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
          </View>

          <TextInput
            value={revisionNote}
            onChangeText={setRevisionNote}
            placeholder="Lembrete revisão (ex.: Trocar óleo 1000km)"
            placeholderTextColor="#71717A"
            style={styles.input}
          />

          <Pressable onPress={() => void addDamagePhoto()} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              + Anexar Foto de Avaria ({damagePhotos.length})
            </Text>
          </Pressable>
          {damagePhotos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {damagePhotos.map((uri, idx) => (
                  <Image key={idx} source={{ uri }} style={styles.thumb} />
                ))}
              </View>
            </ScrollView>
          )}

          <Pressable onPress={() => void handleCreate()} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Salvar OS</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color="#DC2626" style={{ marginTop: 20 }} />
      ) : items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nenhuma OS cadastrada</Text>
          <Text style={styles.emptyDesc}>Toque em "+ Nova OS" para iniciar atendimento.</Text>
        </View>
      ) : (
        items.map((wo) => (
          <View key={wo.id} style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.cardTitle}>
                OS #{wo.number} · {wo.license_plate || 'Sem placa'}
              </Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{STATUS_LABELS[wo.status] || wo.status}</Text>
              </View>
            </View>
            <Text style={styles.meta}>
              {wo.client_name} · {wo.vehicle_label}
            </Text>
            <Text style={styles.desc}>{wo.description}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.price}>R$ {Number(wo.total_amount).toFixed(2)}</Text>
              {wo.warranty_days ? (
                <Text style={styles.hint}>Garantia: {wo.warranty_days}d</Text>
              ) : null}
              {wo.next_revision_date ? (
                <Text style={styles.hint}>Revisão: {wo.next_revision_date}</Text>
              ) : null}
            </View>
            {wo.damage_photos && wo.damage_photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {wo.damage_photos.map((uri, i) => (
                    <Image key={i} source={{ uri }} style={styles.thumb} />
                  ))}
                </View>
              </ScrollView>
            )}
            <View style={styles.row2}>
              {wo.status !== 'DELIVERED' && wo.status !== 'CANCELED' && (
                <Pressable
                  onPress={() => void handleAdvanceStatus(wo)}
                  style={[styles.secondaryBtn, { flex: 1 }]}
                >
                  <Text style={styles.secondaryBtnText}>Avançar Status</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => void handleOpenReceipt(wo)}
                style={[styles.secondaryBtn, { flex: 1 }]}
              >
                <Text style={styles.secondaryBtnText}>Comprovante / Garantia</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <Modal visible={Boolean(receipt)} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{receipt?.title}</Text>
            <Text style={styles.meta}>{receipt?.work_order.client_name}</Text>
            <Text style={styles.desc}>{receipt?.work_order.description}</Text>
            <Text style={styles.price}>
              Total: R$ {Number(receipt?.work_order.total_amount || 0).toFixed(2)}
            </Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>{receipt?.warranty_text}</Text>
              {receipt?.revision_text ? (
                <Text style={styles.infoText}>{receipt.revision_text}</Text>
              ) : null}
            </View>
            <Pressable onPress={() => setReceipt(null)} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Fechar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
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
  label: { color: '#A1A1AA', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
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
  chipText: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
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
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  meta: { color: '#A1A1AA', fontSize: 12 },
  desc: { color: '#E4E4E7', fontSize: 13 },
  price: { color: '#10B981', fontSize: 15, fontWeight: '800' },
  hint: { color: '#FDE68A', fontSize: 11, fontWeight: '700' },
  badge: {
    backgroundColor: '#27272A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: { color: '#E4E4E7', fontSize: 11, fontWeight: '700' },
  thumb: { width: 58, height: 58, borderRadius: 8, backgroundColor: '#27272A' },
  secondaryBtn: {
    backgroundColor: '#27272A',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#FAFAFA', fontSize: 12, fontWeight: '700' },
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
  emptyDesc: { color: '#A1A1AA', fontSize: 12, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  infoBox: {
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  infoText: { color: '#A7F3D0', fontSize: 12, fontWeight: '600' },
});
