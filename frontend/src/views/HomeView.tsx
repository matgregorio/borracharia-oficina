import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppController } from '../controllers/AppController';

export const HomeView: React.FC = () => {
  const {
    user,
    units,
    activeUnit,
    products,
    schedules,
    clients,
    selectUnit,
    setActiveTab,
    signOut,
  } = useAppController();

  const isMoto = activeUnit?.slug === 'mecanica_motos';
  const lowStockCount = products.filter((p) => p.is_low_stock).length;
  const pickupCount = schedules.filter((s) => s.pickup_mode === 'WORKSHOP_PICKUP').length;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Image
              source={require('../../assets/mg-motos-logo.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.appTitle}>MG Motos</Text>
            <Text style={styles.greeting}>
              Olá, {user?.full_name || user?.username} ({user?.role})
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Pressable onPress={() => setActiveTab('scheduling')} style={styles.headerBtn}>
            <Text style={styles.headerBtnText}>Agenda</Text>
          </Pressable>
          <Pressable onPress={signOut} style={styles.logoutBtn}>
            <Text style={styles.logoutText}>Sair</Text>
          </Pressable>
        </View>
      </View>

      {units.length > 0 && (
        <View style={styles.unitRow}>
          {units.map((u) => {
            const selected = u.id === activeUnit?.id;
            const unitIsMoto = u.slug === 'mecanica_motos';
            return (
              <Pressable
                key={u.id}
                onPress={() => selectUnit(u.slug)}
                style={[
                  styles.unitChip,
                  selected && {
                    borderColor: unitIsMoto ? '#F59E0B' : '#3B82F6',
                    backgroundColor: unitIsMoto
                      ? 'rgba(245,158,11,0.16)'
                      : 'rgba(59,130,246,0.16)',
                  },
                ]}
              >
                <Text style={[styles.unitChipText, selected && { color: '#FAFAFA' }]}>
                  {unitIsMoto ? 'Mecânica de Motos' : 'Borracharia'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={styles.grid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Itens em Estoque</Text>
          <Text style={styles.kpiValue}>{products.length}</Text>
          <Text style={styles.kpiHint}>
            {lowStockCount > 0 ? `${lowStockCount} com estoque baixo` : 'Estoque em dia'}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Agenda</Text>
          <Text style={styles.kpiValue}>{schedules.length}</Text>
          <Text style={styles.kpiHint}>
            {pickupCount > 0 ? `${pickupCount} para buscar` : 'Todos cliente leva'}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Clientes</Text>
          <Text style={styles.kpiValue}>{clients.length}</Text>
          <Text style={styles.kpiHint}>Base compartilhada</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Unidade Ativa</Text>
          <Text style={[styles.kpiValue, { fontSize: 18, color: isMoto ? '#F59E0B' : '#3B82F6' }]}>
            {isMoto ? 'Motos' : 'Borracharia'}
          </Text>
          <Text style={styles.kpiHint}>Operação selecionada</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Módulos Operacionais</Text>
      <View style={styles.shortcutList}>
        <Pressable
          onPress={() => setActiveTab('work-orders')}
          style={[styles.shortcutCard, { borderLeftColor: '#DC2626' }]}
        >
          <Text style={styles.shortcutTitle}>Ordens de Serviço (OS)</Text>
          <Text style={styles.shortcutDesc}>
            Avarias com foto, garantia, lembrete de próxima revisão e comprovante.
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('quotes')}
          style={[styles.shortcutCard, { borderLeftColor: '#8B5CF6' }]}
        >
          <Text style={styles.shortcutTitle}>Orçamentos</Text>
          <Text style={styles.shortcutDesc}>Propostas rápidas com aprovação ou recusa.</Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('inventory')}
          style={[styles.shortcutCard, { borderLeftColor: isMoto ? '#F59E0B' : '#3B82F6' }]}
        >
          <Text style={styles.shortcutTitle}>
            {isMoto ? 'Estoque (Fotos + FIPE + EAN)' : 'Estoque (Pneus, Fotos + EAN)'}
          </Text>
          <Text style={styles.shortcutDesc}>
            Fotos de produtos, leitor de código de barras e catálogo FIPE.
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('finance')}
          style={[styles.shortcutCard, { borderLeftColor: '#10B981' }]}
        >
          <Text style={styles.shortcutTitle}>Caixa Contínuo, Fiado & Relatórios</Text>
          <Text style={styles.shortcutDesc}>
            Caixa sempre aberto, fiado avulso opcional e lucro real do banco.
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('fiscal')}
          style={[styles.shortcutCard, { borderLeftColor: '#0EA5E9' }]}
        >
          <Text style={styles.shortcutTitle}>Fiscal (NFS-e / NFC-e / NF-e)</Text>
          <Text style={styles.shortcutDesc}>Configuração da unidade e histórico de notas.</Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('clients')}
          style={[styles.shortcutCard, { borderLeftColor: '#14B8A6' }]}
        >
          <Text style={styles.shortcutTitle}>Clientes</Text>
          <Text style={styles.shortcutDesc}>Base compartilhada entre Borracharia e Motos.</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  logoBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  logoImg: { width: 48, height: 26 },
  appTitle: { color: '#FAFAFA', fontSize: 17, fontWeight: '800' },
  greeting: { color: '#A1A1AA', fontSize: 11 },
  headerBtn: {
    borderWidth: 1,
    borderColor: '#DC2626',
    backgroundColor: 'rgba(220,38,38,0.18)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  headerBtnText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  logoutBtn: {
    borderWidth: 1,
    borderColor: '#3F3F46',
    backgroundColor: '#18181B',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  logoutText: { color: '#E4E4E7', fontSize: 12, fontWeight: '700' },
  unitRow: { flexDirection: 'row', gap: 10 },
  unitChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#27272A',
    backgroundColor: '#18181B',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  unitChipText: { color: '#A1A1AA', fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 13,
    gap: 3,
  },
  kpiLabel: { color: '#A1A1AA', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  kpiValue: { color: '#FAFAFA', fontSize: 22, fontWeight: '800' },
  kpiHint: { color: '#71717A', fontSize: 11 },
  sectionTitle: { color: '#D4D4D8', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  shortcutList: { gap: 10 },
  shortcutCard: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272A',
    borderLeftWidth: 4,
    padding: 13,
    gap: 3,
  },
  shortcutTitle: { color: '#FAFAFA', fontSize: 14, fontWeight: '700' },
  shortcutDesc: { color: '#A1A1AA', fontSize: 12, lineHeight: 17 },
});
