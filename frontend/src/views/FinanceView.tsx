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
import type { CashSummary, Receivable, ReportSummary } from '../models/types';

type SubTab = 'cash' | 'fiado' | 'reports';

export const FinanceView: React.FC = () => {
  const { activeUnit, clients } = useAppController();
  const [tab, setTab] = useState<SubTab>('cash');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cash, setCash] = useState<CashSummary | null>(null);
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [report, setReport] = useState<ReportSummary | null>(null);

  // Caixa contínuo form
  const [movType, setMovType] = useState<'INFLOW' | 'OUTFLOW'>('INFLOW');
  const [movDesc, setMovDesc] = useState('');
  const [movAmount, setMovAmount] = useState('');
  const [movMethod, setMovMethod] = useState('PIX');

  // Fiado avulso form (cliente opcional!)
  const [fiadoClientId, setFiadoClientId] = useState<string>('');
  const [fiadoName, setFiadoName] = useState('');
  const [fiadoDesc, setFiadoDesc] = useState('');
  const [fiadoAmount, setFiadoAmount] = useState('');
  const [fiadoDue, setFiadoDue] = useState(new Date().toISOString().slice(0, 10));

  const load = useCallback(async () => {
    if (!activeUnit) return;
    setLoading(true);
    setError(null);
    try {
      const [c, r, rep] = await Promise.all([
        ApiModel.getCashSummary(activeUnit.id),
        ApiModel.listReceivables(activeUnit.id),
        ApiModel.getReportSummary(activeUnit.id),
      ]);
      setCash(c);
      setReceivables(r.items || []);
      setReport(rep);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar financeiro.');
    } finally {
      setLoading(false);
    }
  }, [activeUnit]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddCash = async () => {
    if (!activeUnit) return;
    const amt = Number(movAmount.replace(',', '.'));
    if (!movDesc.trim() || !amt || amt <= 0) {
      setError('Informe descrição e valor válido.');
      return;
    }
    await ApiModel.addCashMovement(activeUnit.id, {
      movement_type: movType,
      category: movType === 'INFLOW' ? 'SALE' : 'EXPENSE',
      payment_method: movMethod,
      amount: amt,
      description: movDesc.trim(),
    });
    setMovDesc('');
    setMovAmount('');
    await load();
  };

  const handleAddFiado = async () => {
    if (!activeUnit) return;
    const amt = Number(fiadoAmount.replace(',', '.'));
    if (!fiadoDesc.trim() || !amt || amt <= 0) {
      setError('Informe descrição e valor do fiado.');
      return;
    }
    await ApiModel.createReceivable(activeUnit.id, {
      client_id: fiadoClientId || null,
      customer_name: fiadoClientId ? null : fiadoName.trim() || 'Avulso',
      original_amount: amt,
      due_date: fiadoDue,
      description: fiadoDesc.trim(),
    });
    setFiadoClientId('');
    setFiadoName('');
    setFiadoDesc('');
    setFiadoAmount('');
    await load();
  };

  const handlePayFiado = async (r: Receivable) => {
    if (!activeUnit) return;
    const bal = Number(r.current_balance);
    if (bal <= 0) return;
    await ApiModel.payReceivable(activeUnit.id, r.id, {
      amount: bal,
      payment_method: 'PIX',
      notes: 'Baixa total via app',
    });
    await load();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Financeiro & Relatórios</Text>

      <View style={styles.segRow}>
        {[
          { id: 'cash' as SubTab, label: 'Caixa' },
          { id: 'fiado' as SubTab, label: 'Fiado' },
          { id: 'reports' as SubTab, label: 'Relatórios' },
        ].map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setTab(item.id)}
            style={[styles.segBtn, tab === item.id && styles.segBtnActive]}
          >
            <Text style={[styles.segText, tab === item.id && styles.segTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}
      {loading && <ActivityIndicator color="#DC2626" />}

      {tab === 'cash' && (
        <View style={{ gap: 12 }}>
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Saldo Contínuo</Text>
              <Text style={styles.kpiVal}>R$ {Number(cash?.current_balance || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Entradas / Saídas</Text>
              <Text style={[styles.kpiVal, { fontSize: 13 }]}>
                +R$ {Number(cash?.total_inflows || 0).toFixed(2)} / -R${' '}
                {Number(cash?.total_outflows || 0).toFixed(2)}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Novo Lançamento (Caixa Sempre Aberto)</Text>
            <View style={styles.row2}>
              <Pressable
                onPress={() => setMovType('INFLOW')}
                style={[styles.chip, movType === 'INFLOW' && styles.chipGreen, { flex: 1 }]}
              >
                <Text style={styles.chipText}>Entrada</Text>
              </Pressable>
              <Pressable
                onPress={() => setMovType('OUTFLOW')}
                style={[styles.chip, movType === 'OUTFLOW' && styles.chipRed, { flex: 1 }]}
              >
                <Text style={styles.chipText}>Saída</Text>
              </Pressable>
            </View>
            <TextInput
              value={movDesc}
              onChangeText={setMovDesc}
              placeholder="Descrição *"
              placeholderTextColor="#71717A"
              style={styles.input}
            />
            <View style={styles.row2}>
              <TextInput
                value={movAmount}
                onChangeText={setMovAmount}
                placeholder="Valor R$ *"
                keyboardType="decimal-pad"
                placeholderTextColor="#71717A"
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={movMethod}
                onChangeText={setMovMethod}
                placeholder="PIX / DINHEIRO"
                placeholderTextColor="#71717A"
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <Pressable onPress={() => void handleAddCash()} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Registrar no Caixa</Text>
            </Pressable>
          </View>

          {(cash?.movements || []).map((m) => (
            <View key={m.id} style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{m.description}</Text>
                <Text style={styles.meta}>
                  {m.payment_method} · {m.category}
                </Text>
              </View>
              <Text
                style={[
                  styles.amount,
                  { color: m.movement_type === 'OUTFLOW' ? '#FCA5A5' : '#6EE7B7' },
                ]}
              >
                {m.movement_type === 'OUTFLOW' ? '-' : '+'}R$ {Number(m.amount).toFixed(2)}
              </Text>
            </View>
          ))}
        </View>
      )}

      {tab === 'fiado' && (
        <View style={{ gap: 12 }}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Novo Fiado (Cliente Opcional)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                <Pressable
                  onPress={() => setFiadoClientId('')}
                  style={[styles.chip, !fiadoClientId && styles.chipActive]}
                >
                  <Text style={styles.chipText}>Avulso</Text>
                </Pressable>
                {clients.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setFiadoClientId(c.id)}
                    style={[styles.chip, fiadoClientId === c.id && styles.chipActive]}
                  >
                    <Text style={styles.chipText}>{c.full_name}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
            {!fiadoClientId && (
              <TextInput
                value={fiadoName}
                onChangeText={setFiadoName}
                placeholder="Nome avulso (opcional)"
                placeholderTextColor="#71717A"
                style={styles.input}
              />
            )}
            <TextInput
              value={fiadoDesc}
              onChangeText={setFiadoDesc}
              placeholder="Descrição da dívida *"
              placeholderTextColor="#71717A"
              style={styles.input}
            />
            <View style={styles.row2}>
              <TextInput
                value={fiadoAmount}
                onChangeText={setFiadoAmount}
                placeholder="Valor R$ *"
                keyboardType="decimal-pad"
                placeholderTextColor="#71717A"
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={fiadoDue}
                onChangeText={setFiadoDue}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#71717A"
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <Pressable onPress={() => void handleAddFiado()} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Cadastrar Fiado</Text>
            </Pressable>
          </View>

          {receivables.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>Nenhum fiado pendente.</Text>
            </View>
          ) : (
            receivables.map((r) => (
              <View key={r.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rowTitle}>{r.client_name || 'Avulso'}</Text>
                  <Text style={styles.meta}>{r.status}</Text>
                </View>
                <Text style={styles.meta}>
                  {r.description} · Venc.: {r.due_date}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.amount}>
                    Saldo: R$ {Number(r.current_balance).toFixed(2)}
                  </Text>
                  {r.status !== 'PAID' && (
                    <Pressable onPress={() => void handlePayFiado(r)} style={styles.payBtn}>
                      <Text style={styles.saveBtnText}>Dar Baixa Total</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      )}

      {tab === 'reports' && (
        <View style={{ gap: 10 }}>
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Receita Total</Text>
              <Text style={styles.kpiVal}>R$ {Number(report?.total_revenue || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Despesas</Text>
              <Text style={styles.kpiVal}>R$ {Number(report?.total_expenses || 0).toFixed(2)}</Text>
            </View>
          </View>
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Lucro Líquido</Text>
              <Text style={[styles.kpiVal, { color: '#6EE7B7' }]}>
                R$ {Number(report?.net_profit || 0).toFixed(2)}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Fiado em Aberto</Text>
              <Text style={[styles.kpiVal, { color: '#FDE68A' }]}>
                R$ {Number(report?.pending_receivables_amount || 0).toFixed(2)}
              </Text>
            </View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Resumo Operacional (Dados Reais)</Text>
            <Text style={styles.meta}>
              OS Abertas: {report?.open_work_orders || 0} · OS Concluídas:{' '}
              {report?.completed_work_orders || 0}
            </Text>
            <Text style={styles.meta}>
              Fiados pendentes: {report?.pending_receivables_count || 0} · Estoque baixo:{' '}
              {report?.low_stock_count || 0}
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  title: { color: '#FAFAFA', fontSize: 18, fontWeight: '800' },
  segRow: { flexDirection: 'row', gap: 8 },
  segBtn: {
    flex: 1,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segBtnActive: { borderColor: '#DC2626', backgroundColor: 'rgba(220,38,38,0.2)' },
  segText: { color: '#A1A1AA', fontSize: 13, fontWeight: '700' },
  segTextActive: { color: '#FFFFFF' },
  errorText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#18181B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 12,
    gap: 4,
  },
  kpiLabel: { color: '#A1A1AA', fontSize: 11, fontWeight: '700' },
  kpiVal: { color: '#FAFAFA', fontSize: 17, fontWeight: '800' },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 14,
    gap: 8,
  },
  cardTitle: { color: '#FAFAFA', fontSize: 14, fontWeight: '800' },
  row2: { flexDirection: 'row', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3F3F46',
    backgroundColor: '#09090B',
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  chipActive: { borderColor: '#DC2626', backgroundColor: 'rgba(220,38,38,0.2)' },
  chipGreen: { borderColor: '#10B981', backgroundColor: 'rgba(16,185,129,0.2)' },
  chipRed: { borderColor: '#EF4444', backgroundColor: 'rgba(239,68,68,0.2)' },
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
  saveBtn: { backgroundColor: '#DC2626', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  payBtn: { backgroundColor: '#059669', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  saveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 12,
  },
  rowTitle: { color: '#FAFAFA', fontSize: 14, fontWeight: '700' },
  meta: { color: '#A1A1AA', fontSize: 12 },
  amount: { color: '#FAFAFA', fontSize: 14, fontWeight: '800' },
});
