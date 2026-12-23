import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useState } from 'react';
import {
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
import fipeCatalog from '../data/motorcycles-fipe.json';
import type { CompatibleMotorcycle, Product } from '../models/types';

interface FipeCatalog {
  total_brands: number;
  total_models: number;
  brands: Array<{ code: string; brand: string; years: number[]; models: string[] }>;
}

const catalog = fipeCatalog as FipeCatalog;

export const InventoryView: React.FC = () => {
  const { activeUnit, products, refreshUnitData, addProduct, user } = useAppController();
  const isMotoUnit = activeUnit?.slug === 'mecanica_motos';
  const isOwner = user?.role === 'OWNER' || user?.role === 'SUPER_ADMIN';

  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [initialStock, setInitialStock] = useState('1');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [motoQuery, setMotoQuery] = useState('');
  const [selectedMotos, setSelectedMotos] = useState<CompatibleMotorcycle[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const motoSuggestions = useMemo(() => {
    const q = motoQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ brand: string; model: string }> = [];
    for (const b of catalog.brands) {
      for (const m of b.models) {
        if (`${b.brand} ${m}`.toLowerCase().includes(q)) {
          results.push({ brand: b.brand, model: m });
          if (results.length >= 6) return results;
        }
      }
    }
    return results;
  }, [motoQuery]);

  const handlePickImage = async (fromCamera: boolean) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setFormError('Permissão negada para acessar foto/câmera.');
        return;
      }
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.6,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.6,
            base64: true,
          });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          const mime = asset.mimeType || 'image/jpeg';
          setPhotoUrl(`data:${mime};base64,${asset.base64}`);
        } else {
          setPhotoUrl(asset.uri);
        }
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao selecionar imagem.');
    }
  };

  const handleOpenScanner = async () => {
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        setFormError('Permissão de câmera necessária para ler código de barras.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const handleSearch = () => {
    void refreshUnitData(search);
  };

  const handleAddMoto = (brand: string, model: string) => {
    if (selectedMotos.some((m) => m.brand === brand && m.model === model)) return;
    setSelectedMotos((prev) => [...prev, { brand, model }]);
    setMotoQuery('');
  };

  const handleSaveProduct = async () => {
    if (!name.trim() || !salePrice.trim()) {
      setFormError('Informe nome e preço de venda.');
      return;
    }
    setFormError(null);
    try {
      await addProduct({
        name: name.trim(),
        category: isMotoUnit ? 'PART' : 'TIRE',
        sku: sku.trim() || undefined,
        sale_price: salePrice.replace(',', '.'),
        cost_price: costPrice ? costPrice.replace(',', '.') : '0',
        initial_stock: Number(initialStock) || 0,
        photo_url: photoUrl,
        compatible_motorcycles: isMotoUnit ? selectedMotos : [],
      });
      setName('');
      setSku('');
      setSalePrice('');
      setCostPrice('');
      setInitialStock('1');
      setPhotoUrl(null);
      setSelectedMotos([]);
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    }
  };

  const visibleProducts = products.filter((p) => (isMotoUnit ? !p.is_tire : true));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>
          {isMotoUnit ? 'Estoque — Peças de Moto' : 'Estoque — Borracharia'}
        </Text>
        {isOwner && (
          <Pressable onPress={() => setShowForm((v) => !v)} style={styles.addBtn}>
            <Text style={styles.addBtnText}>{showForm ? 'Fechar' : '+ Novo'}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={handleSearch}
          placeholder={
            isMotoUnit ? 'Buscar peça, SKU ou modelo da moto...' : 'Buscar pneu, medida ou SKU...'
          }
          placeholderTextColor="#71717A"
          style={[styles.input, { flex: 1 }]}
        />
        <Pressable onPress={() => void handleOpenScanner()} style={styles.iconBtn}>
          <Text style={styles.searchBtnText}>QR/EAN</Text>
        </Pressable>
        <Pressable onPress={handleSearch} style={styles.searchBtn}>
          <Text style={styles.searchBtnText}>Buscar</Text>
        </Pressable>
      </View>

      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Cadastrar Item</Text>
          {formError && <Text style={styles.errorText}>{formError}</Text>}

          {/* Foto do produto (expo-image-picker) */}
          <View style={styles.photoRow}>
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={styles.previewImg} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Text style={styles.photoPlaceholderText}>Sem foto</Text>
              </View>
            )}
            <View style={{ flex: 1, gap: 6 }}>
              <Pressable onPress={() => void handlePickImage(false)} style={styles.photoBtn}>
                <Text style={styles.photoBtnText}>Escolher da Galeria</Text>
              </Pressable>
              <Pressable onPress={() => void handlePickImage(true)} style={styles.photoBtn}>
                <Text style={styles.photoBtnText}>Tirar Foto</Text>
              </Pressable>
              {photoUrl && (
                <Pressable onPress={() => setPhotoUrl(null)}>
                  <Text style={styles.removePhotoText}>Remover foto</Text>
                </Pressable>
              )}
            </View>
          </View>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nome da peça / produto *"
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <View style={styles.row2}>
            <TextInput
              value={sku}
              onChangeText={setSku}
              placeholder="SKU / Código de barras"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
            <Pressable onPress={() => void handleOpenScanner()} style={styles.scanBtn}>
              <Text style={styles.searchBtnText}>Ler</Text>
            </Pressable>
            <TextInput
              value={initialStock}
              onChangeText={setInitialStock}
              placeholder="Qtd"
              keyboardType="numeric"
              placeholderTextColor="#71717A"
              style={[styles.input, { width: 72 }]}
            />
          </View>
          <View style={styles.row2}>
            <TextInput
              value={costPrice}
              onChangeText={setCostPrice}
              placeholder="Custo R$"
              keyboardType="decimal-pad"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={salePrice}
              onChangeText={setSalePrice}
              placeholder="Venda R$ *"
              keyboardType="decimal-pad"
              placeholderTextColor="#71717A"
              style={[styles.input, { flex: 1 }]}
            />
          </View>

          {isMotoUnit && (
            <View style={styles.fipeBox}>
              <Text style={styles.fipeLabel}>
                Motos compatíveis ({catalog.total_brands} marcas · {catalog.total_models} modelos FIPE)
              </Text>
              <TextInput
                value={motoQuery}
                onChangeText={setMotoQuery}
                placeholder="Buscar moto (ex.: CG 160, Fazer 250)..."
                placeholderTextColor="#71717A"
                style={styles.input}
              />
              {motoSuggestions.map((m) => (
                <Pressable
                  key={`${m.brand}-${m.model}`}
                  onPress={() => handleAddMoto(m.brand, m.model)}
                  style={styles.suggestionItem}
                >
                  <Text style={styles.suggestionText}>
                    + {m.brand} {m.model}
                  </Text>
                </Pressable>
              ))}
              {selectedMotos.length > 0 && (
                <View style={styles.chipsWrap}>
                  {selectedMotos.map((m, idx) => (
                    <Pressable
                      key={`${m.brand}-${m.model}-${idx}`}
                      onPress={() => setSelectedMotos((prev) => prev.filter((_, i) => i !== idx))}
                      style={styles.motoChip}
                    >
                      <Text style={styles.motoChipText}>
                        {m.brand} {m.model} ×
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}

          <Pressable onPress={() => void handleSaveProduct()} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Salvar no Estoque</Text>
          </Pressable>
        </View>
      )}

      {visibleProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nenhum produto encontrado</Text>
          <Text style={styles.emptyDesc}>
            Cadastre itens pelo botão "+ Novo" ou altere a busca.
          </Text>
        </View>
      ) : (
        visibleProducts.map((p: Product) => (
          <View key={p.id} style={styles.productCard}>
            <View style={styles.productTop}>
              {p.photo_url ? (
                <Image source={{ uri: p.photo_url }} style={styles.thumb} />
              ) : null}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.productName}>{p.name}</Text>
                <Text style={styles.productMeta}>
                  {p.sku ? `SKU: ${p.sku} · ` : ''}
                  Estoque: {p.stock_quantity} {p.unit_measure}
                </Text>
                <Text style={styles.productPrice}>R$ {Number(p.sale_price).toFixed(2)}</Text>
              </View>
            </View>
            {p.compatible_motorcycles && p.compatible_motorcycles.length > 0 && (
              <View style={styles.chipsWrap}>
                {p.compatible_motorcycles.slice(0, 4).map((m, idx) => (
                  <View key={`${p.id}-${idx}`} style={styles.motoChip}>
                    <Text style={styles.motoChipText}>
                      {m.brand} {m.model}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))
      )}

      {/* Modal Leitor de Código de Barras (expo-camera) */}
      <Modal visible={scannerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.formTitle}>Leitor de Código de Barras</Text>
            <View style={styles.cameraBox}>
              <CameraView
                style={StyleSheet.absoluteFillObject}
                barcodeScannerSettings={{
                  barcodeTypes: ['ean13', 'ean8', 'code128', 'code39', 'qr'],
                }}
                onBarcodeScanned={(res) => {
                  const value = res.data?.trim();
                  if (!value) return;
                  if (showForm) setSku(value);
                  else {
                    setSearch(value);
                    void refreshUnitData(value);
                  }
                  setScannerOpen(false);
                }}
              />
            </View>
            <Pressable onPress={() => setScannerOpen(false)} style={styles.searchBtn}>
              <Text style={[styles.searchBtnText, { textAlign: 'center', paddingVertical: 10 }]}>
                Fechar Câmera
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FAFAFA', fontSize: 18, fontWeight: '800', flex: 1 },
  addBtn: { backgroundColor: '#DC2626', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  searchRow: { flexDirection: 'row', gap: 6 },
  input: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FAFAFA',
    fontSize: 14,
  },
  searchBtn: {
    backgroundColor: '#27272A',
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  iconBtn: {
    backgroundColor: '#1D4ED8',
    borderRadius: 12,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  scanBtn: {
    backgroundColor: '#1D4ED8',
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  searchBtnText: { color: '#FAFAFA', fontSize: 12, fontWeight: '700' },
  formCard: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3F3F46',
    padding: 14,
    gap: 10,
  },
  formTitle: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  photoRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  previewImg: { width: 82, height: 82, borderRadius: 12, backgroundColor: '#27272A' },
  photoPlaceholder: {
    width: 82,
    height: 82,
    borderRadius: 12,
    backgroundColor: '#27272A',
    borderWidth: 1,
    borderColor: '#3F3F46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholderText: { color: '#71717A', fontSize: 11, fontWeight: '600' },
  photoBtn: {
    backgroundColor: '#27272A',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  photoBtnText: { color: '#FAFAFA', fontSize: 12, fontWeight: '700' },
  removePhotoText: { color: '#FCA5A5', fontSize: 11, textAlign: 'center', fontWeight: '600' },
  row2: { flexDirection: 'row', gap: 8 },
  errorText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
  fipeBox: {
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  fipeLabel: { color: '#FCD34D', fontSize: 11, fontWeight: '700' },
  suggestionItem: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#27272A' },
  suggestionText: { color: '#FAFAFA', fontSize: 12, fontWeight: '600' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  motoChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.4)',
    backgroundColor: 'rgba(245,158,11,0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  motoChipText: { color: '#FDE68A', fontSize: 11, fontWeight: '700' },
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
  productCard: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 12,
    gap: 8,
  },
  productTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: '#27272A' },
  productName: { color: '#FAFAFA', fontSize: 15, fontWeight: '700' },
  productMeta: { color: '#A1A1AA', fontSize: 12 },
  productPrice: { color: '#10B981', fontSize: 14, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3F3F46',
    padding: 16,
    gap: 12,
  },
  cameraBox: {
    height: 300,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
});
