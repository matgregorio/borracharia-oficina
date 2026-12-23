import React, { useState } from 'react';
import {
  ActivityIndicator,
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

interface ChatMsg {
  role: 'user' | 'ai';
  text: string;
}

export const AiChatModal: React.FC = () => {
  const { activeUnit, activeTab } = useAppController();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'ai',
      text: 'Olá! Sou a IA da MG Motos. Pergunte sobre esta tela ou peça uma estimativa da lista de compras.',
    },
  ]);

  const handleSend = async () => {
    if (!activeUnit || !input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);
    try {
      const res = await ApiModel.aiChat(activeUnit.id, text, activeTab);
      setMessages((prev) => [...prev, { role: 'ai', text: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: err instanceof Error ? err.message : 'Erro ao consultar IA.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleForecast = async () => {
    if (!activeUnit || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: 'Estimar próxima lista de compras' }]);
    setLoading(true);
    try {
      const res = await ApiModel.aiPurchaseForecast(activeUnit.id);
      setMessages((prev) => [...prev, { role: 'ai', text: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: err instanceof Error ? err.message : 'Erro na estimativa.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.fab}>
        <Text style={styles.fabText}>IA</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.title}>IA MG Motos · {activeTab}</Text>
              <Pressable onPress={() => setOpen(false)}>
                <Text style={styles.closeText}>Fechar</Text>
              </Pressable>
            </View>

            <Pressable onPress={() => void handleForecast()} style={styles.forecastBtn}>
              <Text style={styles.forecastText}>Estimar Próxima Lista de Compras</Text>
            </Pressable>

            <ScrollView style={styles.messages} contentContainerStyle={{ gap: 8 }}>
              {messages.map((m, idx) => (
                <View
                  key={idx}
                  style={[styles.bubble, m.role === 'user' ? styles.bubbleUser : styles.bubbleAi]}
                >
                  <Text style={styles.bubbleText}>{m.text}</Text>
                </View>
              ))}
              {loading && <ActivityIndicator color="#DC2626" />}
            </ScrollView>

            <View style={styles.inputRow}>
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={() => void handleSend()}
                placeholder="Digite sua pergunta..."
                placeholderTextColor="#71717A"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable onPress={() => void handleSend()} style={styles.sendBtn}>
                <Text style={styles.sendText}>Enviar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#C4B5FD',
  },
  fabText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '72%',
    backgroundColor: '#18181B',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: '#3F3F46',
    padding: 16,
    gap: 10,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FAFAFA', fontSize: 16, fontWeight: '800' },
  closeText: { color: '#FCA5A5', fontSize: 13, fontWeight: '700' },
  forecastBtn: {
    backgroundColor: 'rgba(124,58,237,0.22)',
    borderWidth: 1,
    borderColor: '#8B5CF6',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  forecastText: { color: '#DDD6FE', fontSize: 12, fontWeight: '700' },
  messages: { flex: 1 },
  bubble: { borderRadius: 12, padding: 10, maxWidth: '88%' },
  bubbleUser: { alignSelf: 'flex-end', backgroundColor: '#DC2626' },
  bubbleAi: { alignSelf: 'flex-start', backgroundColor: '#27272A' },
  bubbleText: { color: '#FAFAFA', fontSize: 13, lineHeight: 19 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FAFAFA',
    fontSize: 13,
  },
  sendBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  sendText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
