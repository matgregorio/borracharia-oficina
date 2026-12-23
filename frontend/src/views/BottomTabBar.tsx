import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppController } from '../controllers/AppController';
import type { AppTab } from '../models/types';

const TABS: Array<{ id: AppTab; label: string }> = [
  { id: 'home', label: 'Início' },
  { id: 'work-orders', label: 'OS' },
  { id: 'inventory', label: 'Estoque' },
  { id: 'finance', label: 'Caixa' },
  { id: 'settings', label: 'Ajustes' },
];

export const BottomTabBar: React.FC = () => {
  const { activeTab, setActiveTab } = useAppController();

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.dock}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 14,
    alignItems: 'center',
  },
  dock: {
    width: '100%',
    maxWidth: 500,
    flexDirection: 'row',
    backgroundColor: 'rgba(24,24,27,0.96)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#3F3F46',
    padding: 6,
    gap: 4,
  },
  tab: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: 'rgba(220,38,38,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.6)',
  },
  tabText: { color: '#A1A1AA', fontSize: 11, fontWeight: '700' },
  tabTextActive: { color: '#FFFFFF' },
});
