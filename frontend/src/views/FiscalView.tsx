import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useAppController } from '../controllers/AppController';
import { ApiModel } from '../models/api.model';
import type { FiscalConfig, FiscalDocument } from '../models/types';

export const FiscalView: React.FC = () => {
  const { activeUnit, user } = useAppController();
  const isOwner = user?.role === 'OWNER' || user?.role === 'SUPER_ADMIN';
  const [config, setConfig] = useState<FiscalConfig | null>(null);
  const [docs, setDocs] = useState<FiscalDocument[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeUnit) return;
    const [cfg, list] = await Promise.all([
      ApiModel.getFiscalConfig(activeUnit.id),
      ApiModel.listFiscalDocuments(activeUnit.id),
    ]);
    setConfig(cfg);
    setDocs(list.items || []);
  }, [activeUnit]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!activeUnit || !config) return;
    const saved = await ApiModel.saveFiscalConfig(activeUnit.id, config);
    setConfig(saved);
    setStatusMsg('Configuração fiscal salva!');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Módulo Fiscal</Text>
      {statusMsg && <Text style={styles.okText}>{statusMsg}</Text>}

      {config && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dados Fiscais da Unidade</Text>
          <TextInput
            value={config.cnpj || ''}
            onChangeText={(v) => setConfig({ ...config, cnpj: v })}
            placeholder="CNPJ"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <TextInput
            value={config.legal_name || ''}
            onChangeText={(v) => setConfig({ ...config, legal_name: v })}
            placeholder="Razão Social"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <TextInput
            value={config.trade_name || ''}
            onChangeText={(v) => setConfig({ ...config, trade_name: v })}
            placeholder="Nome Fantasia"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <View style={styles.switchRow}>
            <Text style={styles.meta}>NFS-e (Serviços)</Text>
            <Switch
              value={Boolean(config.nfse_enabled)}
              onValueChange={(v) => setConfig({ ...config, nfse_enabled: v })}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.meta}>NFC-e (Consumidor)</Text>
            <Switch
              value={Boolean(config.nfce_enabled)}
              onValueChange={(v) => setConfig({ ...config, nfce_enabled: v })}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.meta}>NF-e (Produtos)</Text>
            <Switch
              value={Boolean(config.nfe_enabled)}
              onValueChange={(v) => setConfig({ ...config, nfe_enabled: v })}
            />
          </View>
          {isOwner && (
            <Pressable onPress={() => void handleSave()} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Salvar Configuração Fiscal</Text>
            </Pressable>
          )}
        </View>
      )}

      <Text style={styles.cardTitle}>Documentos Emitidos ({docs.length})</Text>
      {docs.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.meta}>Nenhum documento fiscal emitido.</Text>
        </View>
      ) : (
        docs.map((d) => (
          <View key={d.id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {d.doc_type} #{d.number || '-'} · OS #{d.work_order_number}
            </Text>
            <Text style={styles.meta}>
              {d.client_name || 'Sem cliente'} · {d.status} · R$ {Number(d.total_amount).toFixed(2)}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  title: { color: '#FAFAFA', fontSize: 18, fontWeight: '800' },
  okText: { color: '#6EE7B7', fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 14,
    gap: 8,
  },
  cardTitle: { color: '#FAFAFA', fontSize: 14, fontWeight: '800' },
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
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { color: '#A1A1AA', fontSize: 13 },
  saveBtn: { backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
