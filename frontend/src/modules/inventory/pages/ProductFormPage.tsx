import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  MotorcycleCompatibilityItem,
  ProductCategory,
  ProductOwnerResponse,
  SupplierResponse,
  TireCondition,
} from '../../../api/schema';
import {
  useAiFormFill,
  type AiFormFillValues,
} from '../../../core/ai/AiFormFillContext';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  MoneyInput,
  SkeletonCard,
  TextField,
} from '../../../design-system';
import {
  isAdminOrOwner,
  parseCurrencyBRLToNumber,
  toApiDecimalString,
  triggerHapticFeedback,
} from '../../../utils/format';
import {
  CATEGORY_DEFINITIONS,
  COMMON_TIRE_MEASURES_BORRACHARIA,
  COMMON_TIRE_MEASURES_MOTOS,
  calculateProfitAndMargin,
} from '../types';
import { ProductPhotoPicker } from '../components/ProductPhotoPicker';
import { MotorcycleCompatibilitySelector } from '../components/MotorcycleCompatibilitySelector';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';

const VALID_PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'TIRE',
  'PART',
  'FLUID',
  'ACCESSORY',
  'OTHER',
];

const VALID_TIRE_CONDITIONS: readonly TireCondition[] = ['NEW', 'USED'];

export const ProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);

  const { user, showToast } = useAuth();
  const { activeUnit, enabledModuleCodes } = useUnit();
  const navigate = useNavigate();
  const isFiscalEnabled = enabledModuleCodes.has('fiscal');

  const isBorracharia = activeUnit?.slug === 'borracharia';
  const isMotoUnit = activeUnit?.slug === 'mecanica_motos';
  const commonMeasures = isBorracharia
    ? COMMON_TIRE_MEASURES_BORRACHARIA
    : COMMON_TIRE_MEASURES_MOTOS;

  const [category, setCategory] = useState<ProductCategory>(
    isBorracharia ? 'TIRE' : 'PART'
  );
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');

  // Pneu (apenas Borracharia trabalha com Pneus)
  const [isTire, setIsTire] = useState(isBorracharia);

  useEffect(() => {
    if (!isEditing && isMotoUnit && (category === 'TIRE' || isTire)) {
      setCategory('PART');
      setIsTire(false);
    }
  }, [isEditing, isMotoUnit, category, isTire]);
  const [tireMeasure, setTireMeasure] = useState('');
  const [tireBrand, setTireBrand] = useState('');
  const [tireModel, setTireModel] = useState('');
  const [tireCondition, setTireCondition] = useState<TireCondition>('NEW');

  // Foto do produto e compatibilidade de motos (Motos)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [compatibleMotorcycles, setCompatibleMotorcycles] = useState<
    MotorcycleCompatibilityItem[]
  >([]);

  // Valores
  const [costPrice, setCostPrice] = useState('0,00');
  const [salePrice, setSalePrice] = useState('0,00');

  // Estoque
  const [initialStock, setInitialStock] = useState('0');
  const [minStock, setMinStock] = useState('2');
  const [location, setLocation] = useState('');
  const [unitMeasure, setUnitMeasure] = useState('UN');
  const [supplierId, setSupplierId] = useState('');

  // Campos fiscais (visíveis e enviados somente quando módulo fiscal está ligado)
  const [ncm, setNcm] = useState('');
  const [cfop, setCfop] = useState('');
  const [cest, setCest] = useState('');

  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [skuScannerOpen, setSkuScannerOpen] = useState(false);

  useEffect(() => {
    if (user && !isAdminOrOwner(user.role)) return;
    let mounted = true;
    const init = async () => {
      if (!activeUnit) return;
      setIsLoadingData(true);
      try {
        const [supList, existingProd] = await Promise.all([
          apiClient.listInventorySuppliers(activeUnit.id, { include_inactive: false }).catch(() => []),
          isEditing && id ? apiClient.getInventoryProduct(activeUnit.id, id) : null,
        ]);

        if (!mounted) return;
        setSuppliers(supList);

        if (existingProd) {
          const ownerProd = existingProd as ProductOwnerResponse;
          setCategory(existingProd.category);
          setIsTire(existingProd.is_tire);
          setName(existingProd.name);
          setSku(existingProd.sku || '');
          setTireMeasure(existingProd.tire_measure || '');
          setTireBrand(existingProd.tire_brand || '');
          setTireModel(existingProd.tire_model || '');
          if (existingProd.tire_condition) {
            setTireCondition(existingProd.tire_condition);
          }
          setSalePrice(existingProd.sale_price.replace('.', ','));
          if (ownerProd.cost_price) {
            setCostPrice(ownerProd.cost_price.replace('.', ','));
          }
          setMinStock(String(existingProd.min_stock_quantity));
          setLocation(existingProd.location || '');
          setUnitMeasure(existingProd.unit_measure || 'UN');
          setSupplierId(existingProd.supplier_id || '');
          setNcm(existingProd.ncm || '');
          setCfop(existingProd.cfop || '');
          setCest(existingProd.cest || '');
          setPhotoUrl(existingProd.photo_url || null);
          setCompatibleMotorcycles(existingProd.compatible_motorcycles || []);
        }
      } catch (err) {
        if (mounted) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : 'Não foi possível carregar os dados.'
          );
        }
      } finally {
        if (mounted) setIsLoadingData(false);
      }
    };

    void init();
    return () => {
      mounted = false;
    };
  }, [activeUnit, id, isEditing, user]);

  const handleAiFormFill = useCallback(
    (values: AiFormFillValues): number => {
      let filledCount = 0;

      const parseMoney = (raw: unknown): string | null => {
        if (raw === null || raw === undefined || String(raw).trim() === '') return null;
        const cleaned = String(raw).replace(/R\$/gi, '').trim();
        const num =
          typeof raw === 'number' ? raw : parseCurrencyBRLToNumber(cleaned);
        if (!Number.isFinite(num) || num < 0) return null;
        if (num === 0 && !/^0([.,]0+)?$/.test(cleaned)) return null;
        return num.toFixed(2).replace('.', ',');
      };

      const rawCategory = values.category;
      let explicitIsTire = false;
      if (
        rawCategory !== null &&
        rawCategory !== undefined &&
        String(rawCategory).trim() !== ''
      ) {
        const normalizedCat = String(rawCategory)
          .trim()
          .toUpperCase() as ProductCategory;
        if (VALID_PRODUCT_CATEGORIES.includes(normalizedCat)) {
          setCategory(normalizedCat);
          setIsTire(normalizedCat === 'TIRE');
          filledCount += 1;
        }
      }

      const rawIsTire = values.is_tire;
      if (rawIsTire !== null && rawIsTire !== undefined && rawIsTire !== '') {
        if (typeof rawIsTire === 'boolean') {
          setIsTire(rawIsTire);
          explicitIsTire = true;
          filledCount += 1;
        } else {
          const normalizedBool = String(rawIsTire).trim().toLowerCase();
          if (normalizedBool === 'true' || normalizedBool === 'false') {
            setIsTire(normalizedBool === 'true');
            explicitIsTire = true;
            filledCount += 1;
          }
        }
      }

      const rawName = values.name;
      if (rawName !== null && rawName !== undefined && String(rawName).trim() !== '') {
        setName(String(rawName).trim());
        filledCount += 1;
      }

      const rawSku = values.sku;
      if (rawSku !== null && rawSku !== undefined && String(rawSku).trim() !== '') {
        setSku(String(rawSku).trim().toUpperCase());
        filledCount += 1;
      }

      const rawMeasure = values.tire_measure;
      if (
        rawMeasure !== null &&
        rawMeasure !== undefined &&
        String(rawMeasure).trim() !== ''
      ) {
        setTireMeasure(String(rawMeasure).trim());
        if (!explicitIsTire) {
          setIsTire(true);
        }
        filledCount += 1;
      }

      const rawTireBrand = values.tire_brand;
      if (
        rawTireBrand !== null &&
        rawTireBrand !== undefined &&
        String(rawTireBrand).trim() !== ''
      ) {
        setTireBrand(String(rawTireBrand).trim());
        filledCount += 1;
      }

      const rawTireModel = values.tire_model;
      if (
        rawTireModel !== null &&
        rawTireModel !== undefined &&
        String(rawTireModel).trim() !== ''
      ) {
        setTireModel(String(rawTireModel).trim());
        filledCount += 1;
      }

      const rawCondition = values.tire_condition;
      if (
        rawCondition !== null &&
        rawCondition !== undefined &&
        String(rawCondition).trim() !== ''
      ) {
        const normalizedCond = String(rawCondition)
          .trim()
          .toUpperCase() as TireCondition;
        if (VALID_TIRE_CONDITIONS.includes(normalizedCond)) {
          setTireCondition(normalizedCond);
          filledCount += 1;
        }
      }

      const parsedCost = parseMoney(values.cost_price);
      if (parsedCost !== null) {
        setCostPrice(parsedCost);
        filledCount += 1;
      }

      const parsedSale = parseMoney(values.sale_price);
      if (parsedSale !== null) {
        setSalePrice(parsedSale);
        filledCount += 1;
      }

      if (!isEditing) {
        const rawStock = values.stock_quantity ?? values.initial_stock;
        if (
          rawStock !== null &&
          rawStock !== undefined &&
          String(rawStock).trim() !== ''
        ) {
          const digits = String(rawStock).replace(/\D/g, '');
          if (digits) {
            setInitialStock(digits);
            filledCount += 1;
          }
        }
      }

      const rawMinStock = values.min_stock_quantity;
      if (
        rawMinStock !== null &&
        rawMinStock !== undefined &&
        String(rawMinStock).trim() !== ''
      ) {
        const digits = String(rawMinStock).replace(/\D/g, '');
        if (digits) {
          setMinStock(digits);
          filledCount += 1;
        }
      }

      const rawLocation = values.location;
      if (
        rawLocation !== null &&
        rawLocation !== undefined &&
        String(rawLocation).trim() !== ''
      ) {
        setLocation(String(rawLocation).trim());
        filledCount += 1;
      }

      return filledCount;
    },
    [isEditing]
  );

  useAiFormFill('product_new', handleAiFormFill);

  // Somente OWNER/SUPER_ADMIN pode acessar (após todos os hooks)
  if (user && !isAdminOrOwner(user.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  // Atualiza isTire ao mudar category
  const handleSelectCategory = (cat: ProductCategory) => {
    setCategory(cat);
    const tire = cat === 'TIRE';
    setIsTire(tire);
    if (!name || name.startsWith('Pneu ')) {
      if (tire && tireMeasure) {
        setName(`Pneu ${tireMeasure} ${tireBrand} ${tireModel}`.trim());
      }
    }
  };

  const handleMeasureChange = (measure: string) => {
    setTireMeasure(measure);
    if (!name || name.startsWith('Pneu ')) {
      setName(`Pneu ${measure} ${tireBrand} ${tireModel}`.trim());
    }
  };

  const { marginAmount, marginPercent } = calculateProfitAndMargin(
    costPrice,
    salePrice
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setErrorMessage(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMessage('Digite o nome ou descrição da peça / pneu.');
      return;
    }

    const saleNum = parseCurrencyBRLToNumber(salePrice);
    if (saleNum <= 0) {
      setErrorMessage('Informe um preço de venda maior que zero.');
      return;
    }

    const minStockNum = Math.max(0, parseInt(minStock, 10) || 0);

    const fiscalPayload = isFiscalEnabled
      ? {
          ncm: ncm.trim() || null,
          cfop: cfop.trim() || null,
          cest: cest.trim() || null,
        }
      : {};

    setIsSubmitting(true);
    try {
      if (isEditing && id) {
        await apiClient.updateInventoryProduct(activeUnit.id, id, {
          name: cleanName,
          category,
          is_tire: isTire,
          sku: sku.trim() || null,
          tire_measure: isTire ? tireMeasure.trim() || null : null,
          tire_brand: isTire ? tireBrand.trim() || null : null,
          tire_model: isTire ? tireModel.trim() || null : null,
          tire_condition: isTire ? tireCondition : null,
          sale_price: toApiDecimalString(salePrice),
          cost_price: toApiDecimalString(costPrice),
          min_stock_quantity: minStockNum,
          location: location.trim() || null,
          unit_measure: unitMeasure.trim() || 'UN',
          supplier_id: supplierId || null,
          photo_url: photoUrl,
          compatible_motorcycles: isMotoUnit ? compatibleMotorcycles : [],
          ...fiscalPayload,
        });

        triggerHapticFeedback(40);
        showToast('✓ Produto atualizado com sucesso!');
        navigate(`/estoque/produtos/${id}`);
      } else {
        const initialStockNum = Math.max(0, parseInt(initialStock, 10) || 0);
        const created = await apiClient.createInventoryProduct(activeUnit.id, {
          name: cleanName,
          category,
          is_tire: isTire,
          sku: sku.trim() || null,
          tire_measure: isTire ? tireMeasure.trim() || null : null,
          tire_brand: isTire ? tireBrand.trim() || null : null,
          tire_model: isTire ? tireModel.trim() || null : null,
          tire_condition: isTire ? tireCondition : null,
          sale_price: toApiDecimalString(salePrice),
          cost_price: toApiDecimalString(costPrice),
          initial_stock: initialStockNum,
          min_stock_quantity: minStockNum,
          location: location.trim() || null,
          unit_measure: unitMeasure.trim() || 'UN',
          supplier_id: supplierId || null,
          photo_url: photoUrl,
          compatible_motorcycles: isMotoUnit ? compatibleMotorcycles : [],
          ...fiscalPayload,
        });

        triggerHapticFeedback(40);
        showToast('✓ Produto cadastrado no estoque!');
        navigate(`/estoque/produtos/${created.id}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrorMessage('Já existe outro item cadastrado com este mesmo código SKU nesta unidade.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Não foi possível salvar o produto. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title={isEditing ? 'Editar Produto' : 'Cadastrar Produto / Pneu'}
      backTo={isEditing && id ? `/estoque/produtos/${id}` : '/estoque'}
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="product-form"
          variant="primary"
          fullWidth
          disabled={isLoadingData}
          isLoading={isSubmitting}
          loadingText={isEditing ? 'Salvando...' : 'Cadastrando produto...'}
          data-testid="product-form-submit-button"
        >
          {isEditing ? 'Salvar Alterações' : 'Salvar no Estoque'}
        </Button>
      }
    >
      {isLoadingData ? (
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div data-testid="product-form-error-banner">
              <AlertBanner
                variant="danger"
                message={errorMessage}
                onClose={() => setErrorMessage(null)}
              />
            </div>
          )}

          {/* Escolha da Categoria em Botões Grandes */}
          <div className="space-y-2">
            <span id="product-category-label" className="block text-lg font-bold text-ink-primary">
              Qual é a categoria do item? *
            </span>
            <div
              role="group"
              aria-labelledby="product-category-label"
              className="grid grid-cols-2 gap-3"
            >
              {(Object.keys(CATEGORY_DEFINITIONS) as ProductCategory[])
                .filter((catKey) => !isMotoUnit || catKey !== 'TIRE')
                .map((catKey) => {
                const item = CATEGORY_DEFINITIONS[catKey];
                const isSelected = category === catKey;

                return (
                  <button
                    key={catKey}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`product-category-option-${catKey}`}
                    onClick={() => handleSelectCategory(catKey)}
                    className={`flex min-h-[56px] items-center gap-2.5 rounded-xl border p-3 text-left font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      isSelected
                        ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    <span aria-hidden="true" className="text-2xl">
                      {item.icon}
                    </span>
                    <span className="text-base leading-tight">
                      {item.label} {isSelected ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bloco Condicional de Pneu (somente Borracharia) */}
          {isTire && !isMotoUnit && (
            <Card className="p-4 space-y-3 border border-brand-primary/50 dark:border-brand-accent/40 bg-blue-50/50 dark:bg-blue-500/10">
              <h3 className="text-lg font-bold text-brand-primary dark:text-blue-200 flex items-center gap-1.5">
                <span></span>
                <span>Especificações do Pneu</span>
              </h3>

              {/* Condição: Novo ou Usado */}
              <div className="space-y-1.5">
                <span
                  id="tire-condition-label"
                  className="block text-base font-semibold text-ink-primary"
                >
                  Condição do Pneu *
                </span>
                <div
                  role="group"
                  aria-labelledby="tire-condition-label"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <button
                    type="button"
                    aria-pressed={tireCondition === 'NEW'}
                    data-testid="tire-condition-option-NEW"
                    onClick={() => setTireCondition('NEW')}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      tireCondition === 'NEW'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    Novo {tireCondition === 'NEW' ? '✓' : ''}
                  </button>

                  <button
                    type="button"
                    aria-pressed={tireCondition === 'USED'}
                    data-testid="tire-condition-option-USED"
                    onClick={() => setTireCondition('USED')}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      tireCondition === 'USED'
                        ? 'border-status-warning-border bg-status-warning-solid text-white'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    Usado / Remold {tireCondition === 'USED' ? '✓' : ''}
                  </button>
                </div>
              </div>

              {/* Medida do Pneu + Chips de Toque Rápido */}
              <div className="space-y-1.5">
                <TextField
                  label="Medida do Pneu *"
                  placeholder="Ex.: 175/70 R14, 90/90-18, 295/80 R22.5"
                  value={tireMeasure}
                  onChange={(e) => handleMeasureChange(e.target.value)}
                  data-testid="product-form-tire-measure-input"
                />

                <div className="space-y-1 pt-1">
                  <span className="block text-xs-safe font-bold text-ink-secondary">
                    Medidas mais comuns ({isBorracharia ? 'Carros' : 'Motos'}):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {commonMeasures.map((measure) => {
                      const slug = measure.toLowerCase().replace(/[\/\s.]/g, '-');
                      const isSelected = tireMeasure.toLowerCase() === measure.toLowerCase();

                      return (
                        <button
                          key={measure}
                          type="button"
                          aria-pressed={isSelected}
                          data-testid={`tire-measure-chip-${slug}`}
                          onClick={() => handleMeasureChange(measure)}
                          className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                            isSelected
                              ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                              : 'border-border-strong bg-surface-card text-ink-primary'
                          }`}
                        >
                          {measure} {isSelected ? '✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Marca e Modelo do Pneu */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextField
                  label="Marca do Pneu"
                  optionalLabel="opcional"
                  placeholder="Ex.: Pirelli, Michelin"
                  value={tireBrand}
                  onChange={(e) => setTireBrand(e.target.value)}
                  data-testid="product-form-tire-brand-input"
                />

                <TextField
                  label="Modelo"
                  optionalLabel="opcional"
                  placeholder="Ex.: Cinturato P1, City Dragon"
                  value={tireModel}
                  onChange={(e) => setTireModel(e.target.value)}
                  data-testid="product-form-tire-model-input"
                />
              </div>
            </Card>
          )}

          {/* Nome do Produto e SKU */}
          <TextField
            label="Nome / Descrição da Peça ou Pneu *"
            placeholder="Ex.: Pneu 175/70 R14 Pirelli Cinturato P1 ou Câmara de Ar 18"
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="product-form-name-input"
          />

          {/* Foto do Produto (Câmera ou Galeria) */}
          <ProductPhotoPicker
            value={photoUrl}
            onChange={setPhotoUrl}
            disabled={isSubmitting}
          />

          {/* Compatibilidade Multi-Motos (Base FIPE — somente na Mecânica de Motos) */}
          {isMotoUnit && (
            <MotorcycleCompatibilitySelector
              value={compatibleMotorcycles}
              onChange={setCompatibleMotorcycles}
              disabled={isSubmitting}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <TextField
                  label="Código / SKU"
                  optionalLabel="opcional"
                  placeholder="Ex.: PN-17570-01"
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  data-testid="product-form-sku-input"
                />
              </div>
              <button
                type="button"
                data-testid="product-sku-scan-button"
                aria-label="Ler código de barras para SKU"
                onClick={() => setSkuScannerOpen(true)}
                className="min-h-[48px] shrink-0 rounded-xl border border-border-strong bg-surface-card px-3 text-xs font-bold text-ink-primary hover:bg-surface-muted transition-tactile active:scale-[0.96] touch-manipulation"
              >
                Ler Cód.
              </button>
            </div>

            <TextField
              label="Localização / Prateleira"
              optionalLabel="opcional"
              placeholder="Ex.: Prateleira A-02"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              data-testid="product-form-location-input"
            />
          </div>

          {/* Preços e Margem em Tempo Real */}
          <Card className="p-4 space-y-3 border border-border-strong">
            <h3 className="text-lg font-bold text-ink-primary">
              Preços e Lucratividade
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <MoneyInput
                label="Preço de Custo (Pago) *"
                value={costPrice}
                onChange={setCostPrice}
                data-testid="product-form-cost-price-input"
              />

              <MoneyInput
                label="Preço de Venda *"
                value={salePrice}
                onChange={setSalePrice}
                data-testid="product-form-sale-price-input"
              />
            </div>

            {/* Prévia de Margem e Lucro ao Vivo */}
            <div
              data-testid="product-form-live-margin-preview"
              className="rounded-xl border border-border-strong bg-surface-muted p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="block text-xs-safe font-bold text-ink-secondary uppercase">
                  Lucro Bruto Previsto
                </span>
                <span className="text-xl font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                  R$ {marginAmount}
                </span>
              </div>

              <div className="text-right">
                <span className="block text-xs-safe font-bold text-ink-secondary uppercase">
                  Margem de Lucro
                </span>
                <span className="text-xl font-bold text-brand-primary dark:text-blue-300 tabular-nums">
                  {marginPercent}%
                </span>
              </div>
            </div>
          </Card>

          {/* Estoque e Alerta */}
          <Card className="p-4 space-y-3">
            <h3 className="text-lg font-bold text-ink-primary">
              Controle de Quantidade
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isEditing && (
                <TextField
                  label="Quantidade Inicial *"
                  placeholder="Ex.: 10"
                  inputMode="numeric"
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value.replace(/\D/g, ''))}
                  data-testid="product-form-initial-stock-input"
                />
              )}

              <TextField
                label="Estoque Mínimo de Alerta *"
                placeholder="Ex.: 2"
                inputMode="numeric"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value.replace(/\D/g, ''))}
                data-testid="product-form-min-stock-input"
                helperText="O sistema avisará quando o saldo atingir esta quantidade."
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <label
                htmlFor="product-form-supplier-select"
                className="block text-lg font-semibold text-ink-primary"
              >
                Fornecedor Padrão (opcional)
              </label>
              <select
                id="product-form-supplier-select"
                data-testid="product-form-supplier-select"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="min-h-[56px] w-full rounded-xl border border-border bg-surface-card px-4 py-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="">Nenhum fornecedor vinculado</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {/* Campos Fiscais — visíveis SOMENTE quando o módulo fiscal estiver ligado */}
          {isFiscalEnabled && (
            <Card
              data-testid="product-form-fiscal-section"
              className="p-4 space-y-3 border border-border-strong"
            >
              <div>
                <h3 className="text-lg font-bold text-ink-primary flex items-center gap-1.5">
                  <span aria-hidden="true"></span>
                  <span>Dados Fiscais para Nota Fiscal</span>
                </h3>
                <p className="text-xs-safe text-ink-secondary">
                  Preencha para poder emitir NFC-e ou NF-e desta peça/pneu. Se não souber, veja na nota de compra ou pergunte ao contador.
                </p>
              </div>

              <TextField
                label="Código NCM"
                optionalLabel="8 dígitos"
                placeholder="Ex.: 40111000"
                inputMode="numeric"
                maxLength={10}
                value={ncm}
                onChange={(e) => setNcm(e.target.value.replace(/\D/g, ''))}
                data-testid="product-form-ncm-input"
                helperText="Identifica o tipo da peça ou pneu para a Receita (ex.: 40111000 para pneu novo)."
              />

              <div className="space-y-2">
                <TextField
                  label="CFOP de venda"
                  optionalLabel="4 dígitos"
                  placeholder="Ex.: 5102 ou 5405"
                  inputMode="numeric"
                  maxLength={4}
                  value={cfop}
                  onChange={(e) => setCfop(e.target.value.replace(/\D/g, ''))}
                  data-testid="product-form-cfop-input"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    aria-pressed={cfop === '5102'}
                    data-testid="product-form-cfop-chip-5102"
                    onClick={() => setCfop('5102')}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      cfop === '5102'
                        ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    5102 • Venda normal {cfop === '5102' ? '✓' : ''}
                  </button>

                  <button
                    type="button"
                    aria-pressed={cfop === '5405'}
                    data-testid="product-form-cfop-chip-5405"
                    onClick={() => setCfop('5405')}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      cfop === '5405'
                        ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    5405 • Subst. Tributária {cfop === '5405' ? '✓' : ''}
                  </button>
                </div>
              </div>

              <TextField
                label="Código CEST"
                optionalLabel="opcional — 7 dígitos"
                placeholder="Ex.: 1600100"
                inputMode="numeric"
                maxLength={9}
                value={cest}
                onChange={(e) => setCest(e.target.value.replace(/\D/g, ''))}
                data-testid="product-form-cest-input"
                helperText="Preencha apenas se o produto tiver Substituição Tributária (ST)."
              />
            </Card>
          )}
        </form>
      )}
      <BarcodeScannerModal
        isOpen={skuScannerOpen}
        onClose={() => setSkuScannerOpen(false)}
        onDetected={(code) => {
          setSku(code.toUpperCase());
          showToast(`SKU preenchido: ${code.toUpperCase()}`);
        }}
        title="Ler Código de Barras do Produto"
      />
    </AppShell>
  );
};
