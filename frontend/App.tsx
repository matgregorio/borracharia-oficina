import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { AppControllerProvider, useAppController } from './src/controllers/AppController';
import { BottomTabBar } from './src/views/BottomTabBar';
import { ClientsView } from './src/views/ClientsView';
import { HomeView } from './src/views/HomeView';
import { InventoryView } from './src/views/InventoryView';
import { LoginView } from './src/views/LoginView';
import { SchedulingView } from './src/views/SchedulingView';

const RootNavigator: React.FC = () => {
  const { user, isBooting, activeTab, errorMessage } = useAppController();

  if (isBooting) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#DC2626" />
        <Text style={styles.loadingText}>Carregando MG Motos...</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  return (
    <View style={styles.app}>
      {errorMessage && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorMessage}</Text>
        </View>
      )}
      <View style={styles.content}>
        {activeTab === 'home' && <HomeView />}
        {activeTab === 'inventory' && <InventoryView />}
        {activeTab === 'scheduling' && <SchedulingView />}
        {activeTab === 'clients' && <ClientsView />}
      </View>
      <BottomTabBar />
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <AppControllerProvider>
        <RootNavigator />
      </AppControllerProvider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#09090B' },
  app: { flex: 1, backgroundColor: '#09090B' },
  content: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#09090B',
    gap: 12,
  },
  loadingText: { color: '#A1A1AA', fontSize: 13, fontWeight: '600' },
  errorBanner: {
    margin: 12,
    backgroundColor: 'rgba(239,68,68,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.45)',
    borderRadius: 10,
    padding: 10,
  },
  errorBannerText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
});
