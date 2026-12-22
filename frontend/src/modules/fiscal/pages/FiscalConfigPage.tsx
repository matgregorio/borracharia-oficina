import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../api/client';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  PasswordInput,
  SkeletonCard,
  TextField,
} from '../../../design-system';
import {
  formatDateBR,
  isAdminOrOwner,
  triggerHapticFeedback,
} from '../../../utils/format';
import { fiscalApi } from '../api';
import { FiscalProductionConfirmModal } from '../components/FiscalProductionConfirmModal';
import type {
  FiscalEnvironment,
  FiscalTaxRegime,
  FiscalUnitConfigResponse,
} from '../types';
import { TAX_REGIME_OPTIONS } from '../types';

const MAX_CERT_BYTES = 5 * 1024 * 1024;

function formatCnpjDisplay(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '').slice(0, 14);
  if (digits.length !== 14) return digits;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export const FiscalConfigPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const { activeUnit, enabledModuleCodes, selectUnitBySlug } = useUnit();
  const navigate = useNavigate();

  const [config, setConfig] = useState<FiscalUnitConfigResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingCert, setIsUploadingCert] = useState(false);
  const [isChangingEnv, setIsChangingEnv] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Campos emitente
  const [cnpj, setCnpj] = useState('');
  const [legalName, setLegalName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [taxRegime, setTaxRegime] = useState<FiscalTaxRegime | null>(null);
  const [stateRegistration, setStateRegistration] = useState('');
  const [isIeExempt, setIsIeExempt] = useState(false);
  const [municipalRegistration, setMunicipalRegistration] = useState('');
  const [cnaeMain, setCnaeMain] = useState('');

  // Endereço
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('');
  const [cityIbgeCode, setCityIbgeCode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Séries / Numeração
  const [nfseEnabled, setNfseEnabled] = useState(false);
  const [nfseSeries, setNfseSeries] = useState('1');
  const [nfseNextNumber, setNfseNextNumber] = useState('1');

  const [nfceEnabled, setNfceEnabled] = useState(false);
  const [nfceSeries, setNfceSeries] = useState('1');
  const [nfceNextNumber, setNfceNextNumber] = useState('1');
  const [cscId, setCscId] = useState('');
  const [cscToken, setCscToken] = useState('');

  const [nfeEnabled, setNfeEnabled] = useState(false);
  const [nfeSeries, setNfeSeries] = useState('1');
  const [nfeNextNumber, setNfeNextNumber] = useState('1');

  // Padrões opcionais
  const [defaultServiceCode, setDefaultServiceCode] = useState('');
  const [defaultIssRate, setDefaultIssRate] = useState('');
  const [defaultNcm, setDefaultNcm] = useState('');
  const [defaultCfopProduct, setDefaultCfopProduct] = useState('');
  const [defaultCsosn, setDefaultCsosn] = useState('');

  // Certificado A1
  const certInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCertFile, setSelectedCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState('');
  const [certError, setCertError] = useState<string | null>(null);

  // Credenciais provedor
  const [providerAccountId, setProviderAccountId] = useState('');
  const [providerApiKey, setProviderApiKey] = useState('');
  const [providerApiSecret, setProviderApiSecret] = useState('');

  // Modal Produção
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [prodModalError, setProdModalError] = useState<string | null>(null);

  const hydrateFromConfig = useCallback((cfg: FiscalUnitConfigResponse) => {
    setConfig(cfg);
    setCnpj(formatCnpjDisplay(cfg.cnpj));
    setLegalName(cfg.legal_name || '');
    setTradeName(cfg.trade_name || '');
    setTaxRegime(cfg.tax_regime || null);
    const ieVal = cfg.state_registration || '';
    setStateRegistration(ieVal);
    setIsIeExempt(ieVal.trim().toUpperCase() === 'ISENTO');
    setMunicipalRegistration(cfg.municipal_registration || '');
    setCnaeMain(cfg.cnae_main || '');

    setCep(cfg.cep || '');
    setStreet(cfg.street || '');
    setAddressNumber(cfg.address_number || '');
    setComplement(cfg.complement || '');
    setNeighborhood(cfg.neighborhood || '');
    setCity(cfg.city || '');
    setStateUf(cfg.state || '');
    setCityIbgeCode(cfg.city_ibge_code || '');
    setPhone(cfg.phone || '');
    setEmail(cfg.email || '');

    setNfseEnabled(cfg.nfse_enabled);
    setNfseSeries(cfg.nfse_series || '1');
    setNfseNextNumber(String(cfg.nfse_next_number || 1));

    setNfceEnabled(cfg.nfce_enabled);
    setNfceSeries(cfg.nfce_series || '1');
    setNfceNextNumber(String(cfg.nfce_next_number || 1));
    setCscId(cfg.csc_id || '');
    setCscToken('');

    setNfeEnabled(cfg.nfe_enabled);
    setNfeSeries(cfg.nfe_series || '1');
    setNfeNextNumber(String(cfg.nfe_next_number || 1));

    setDefaultServiceCode(cfg.default_service_code || '');
    setDefaultIssRate(cfg.default_iss_rate || '');
    setDefaultNcm(cfg.default_ncm || '');
    setDefaultCfopProduct(cfg.default_cfop_product || '');
    setDefaultCsosn(cfg.default_csosn || '');

    setProviderAccountId(cfg.provider_account_id || '');
    setProviderApiKey('');
    setProviderApiSecret('');
    setSelectedCertFile(null);
    setCertPassword('');
    setCertError(null);
  }, []);

  const loadConfig = useCallback(async () => {
    if (!activeUnit || !isAdminOrOwner(user?.role)) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const cfg = await fiscalApi.getConfig(activeUnit.id);
      hydrateFromConfig(cfg);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar a configuração fiscal desta unidade.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, hydrateFromConfig, user?.role]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  if (user && !isAdminOrOwner(user.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const activeSlug = activeUnit?.slug || 'borracharia';
  const isBorracharia = activeSlug === 'borracharia';

  const handleSelectCertFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCertError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedCertFile(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.pfx') && !lowerName.endsWith('.p12')) {
      setCertError('Envie um arquivo de certificado digital no formato .pfx ou .p12.');
      setSelectedCertFile(null);
      e.target.value = '';
      return;
    }
    if (file.size <= 0) {
      setCertError('O arquivo do certificado selecionado está vazio.');
      setSelectedCertFile(null);
      e.target.value = '';
      return;
    }
    if (file.size > MAX_CERT_BYTES) {
      setCertError('O arquivo do certificado é muito grande. Escolha um arquivo de até 5 MB.');
      setSelectedCertFile(null);
      e.target.value = '';
      return;
    }
    setSelectedCertFile(file);
  };

  const handleUploadCertificate = async () => {
    if (!activeUnit) return;
    setCertError(null);
    setErrorMessage(null);

    if (!selectedCertFile) {
      setCertError('Escolha um arquivo .pfx ou .p12 antes de enviar.');
      return;
    }
    if (!certPassword.trim()) {
      setCertError('Digite a senha do certificado digital A1.');
      return;
    }

    setIsUploadingCert(true);
    try {
      const updated = await fiscalApi.uploadCertificate(
        activeUnit.id,
        selectedCertFile,
        certPassword
      );
      hydrateFromConfig(updated);
      if (certInputRef.current) {
        certInputRef.current.value = '';
      }
      triggerHapticFeedback(40);
      showToast('✓ Certificado A1 enviado e criptografado!');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Não foi possível validar e salvar o certificado A1.';
      setCertError(msg);
    } finally {
      setIsUploadingCert(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit || isSaving) return;

    setErrorMessage(null);
    setIsSaving(true);
    try {
      let updated = await fiscalApi.updateConfig(activeUnit.id, {
        cnpj: cnpj.replace(/\D/g, '') || null,
        legal_name: legalName.trim() || null,
        trade_name: tradeName.trim() || null,
        tax_regime: taxRegime,
        state_registration: isIeExempt ? 'ISENTO' : stateRegistration.trim() || null,
        municipal_registration: municipalRegistration.trim() || null,
        cnae_main: cnaeMain.trim() || null,
        cep: cep.replace(/\D/g, '') || null,
        street: street.trim() || null,
        address_number: addressNumber.trim() || null,
        complement: complement.trim() || null,
        neighborhood: neighborhood.trim() || null,
        city: city.trim() || null,
        state: stateUf.trim().toUpperCase() || null,
        city_ibge_code: cityIbgeCode.replace(/\D/g, '') || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        provider_account_id: providerAccountId.trim() || null,
        provider_api_key: providerApiKey.trim() || undefined,
        provider_api_secret: providerApiSecret.trim() || undefined,
        csc_id: cscId.trim() || null,
        csc_token: cscToken.trim() || undefined,
        nfse_enabled: nfseEnabled,
        nfse_series: nfseSeries.trim() || '1',
        nfse_next_number: Math.max(1, parseInt(nfseNextNumber, 10) || 1),
        nfce_enabled: nfceEnabled,
        nfce_series: nfceSeries.trim() || '1',
        nfce_next_number: Math.max(1, parseInt(nfceNextNumber, 10) || 1),
        nfe_enabled: nfeEnabled,
        nfe_series: nfeSeries.trim() || '1',
        nfe_next_number: Math.max(1, parseInt(nfeNextNumber, 10) || 1),
        default_service_code: defaultServiceCode.trim() || null,
        default_iss_rate: defaultIssRate.trim() ? defaultIssRate.replace(',', '.') : null,
        default_ncm: defaultNcm.replace(/\D/g, '') || null,
        default_cfop_product: defaultCfopProduct.replace(/\D/g, '') || null,
        default_csosn: defaultCsosn.trim() || null,
      });

      // Se o dono escolheu um arquivo .pfx/.p12 + senha e clicou direto em Salvar, envia também
      if (selectedCertFile && certPassword.trim()) {
        updated = await fiscalApi.uploadCertificate(
          activeUnit.id,
          selectedCertFile,
          certPassword
        );
        if (certInputRef.current) {
          certInputRef.current.value = '';
        }
      }

      hydrateFromConfig(updated);
      triggerHapticFeedback(40);
      showToast(`✓ Configuração fiscal salva para ${activeUnit.name}!`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar a configuração fiscal. Confira os dados.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectEnvironment = async (targetEnv: FiscalEnvironment) => {
    if (!activeUnit || !config || isChangingEnv) return;
    if (config.environment === targetEnv) return;

    if (targetEnv === 'PRODUCTION') {
      setProdModalError(null);
      setProdModalOpen(true);
      return;
    }

    setIsChangingEnv(true);
    setErrorMessage(null);
    try {
      const updated = await fiscalApi.changeEnvironment(activeUnit.id, {
        environment: 'HOMOLOGATION',
      });
      hydrateFromConfig(updated);
      triggerHapticFeedback(40);
      showToast(`✓ Ambiente alterado para Homologação na unidade ${activeUnit.name}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível alterar para Homologação.'
      );
    } finally {
      setIsChangingEnv(false);
    }
  };

  const handleConfirmProduction = async () => {
    if (!activeUnit || isChangingEnv) return;
    setIsChangingEnv(true);
    setProdModalError(null);
    try {
      const updated = await fiscalApi.changeEnvironment(activeUnit.id, {
        environment: 'PRODUCTION',
        confirm_production: true,
        confirmation_phrase: 'PRODUCAO',
      });
      hydrateFromConfig(updated);
      setProdModalOpen(false);
      triggerHapticFeedback(40);
      showToast(`Ambiente alterado para PRODUÇÃO na unidade ${activeUnit.name}.`);
    } catch (err) {
      setProdModalError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível mudar para PRODUÇÃO. Verifique se a configuração está completa.'
      );
    } finally {
      setIsChangingEnv(false);
    }
  };

  const isFiscalEnabled = enabledModuleCodes.has('fiscal');

  return (
    <AppShell
      title="Configurar Nota Fiscal"
      backTo="/configuracoes"
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="fiscal-config-form"
          variant="primary"
          fullWidth
          isLoading={isSaving}
          loadingText="Salvando configuração..."
          data-testid="fiscal-config-submit-button"
        >
          Salvar Configuração Fiscal
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Seletor de Unidade */}
        <div className="space-y-2">
          <p className="text-base font-bold text-ink-primary">
            Configurar nota fiscal de qual unidade?
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={isBorracharia}
              data-testid="fiscal-config-unit-switch-borracharia"
              onClick={() => void selectUnitBySlug('borracharia')}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold flex items-center justify-center gap-1.5 transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                isBorracharia
                  ? 'border-unit-borracharia-dark bg-unit-borracharia text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              <span aria-hidden="true"></span>
              <span>BORRACHARIA {isBorracharia ? '✓' : ''}</span>
            </button>

            <button
              type="button"
              aria-pressed={!isBorracharia}
              data-testid="fiscal-config-unit-switch-mecanica_motos"
              onClick={() => void selectUnitBySlug('mecanica_motos')}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold flex items-center justify-center gap-1.5 transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                !isBorracharia
                  ? 'border-amber-700 dark:border-amber-500 bg-unit-mecanica dark:bg-amber-700 text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              <span aria-hidden="true"></span>
              <span>MOTOS {!isBorracharia ? '✓' : ''}</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            testId="fiscal-config-error-banner"
            onClose={() => setErrorMessage(null)}
          />
        )}

        {isLoading ? (
          <div className="space-y-4" aria-busy="true">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : (
          <form id="fiscal-config-form" onSubmit={handleSaveConfig} className="space-y-4">
            {/* Indicador visual de Prontidão */}
            <div
              data-testid="fiscal-config-readiness-banner"
              className={`rounded-xl border p-4 space-y-2.5 ${
                config?.is_complete
                  ? 'border-status-success-border bg-status-success-bg text-status-success-text'
                  : 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid="fiscal-config-readiness-status"
                  className="text-lg font-extrabold flex items-center gap-2"
                >
                  <span aria-hidden="true">{config?.is_complete ? '✓' : ''}</span>
                  <span>{config?.is_complete ? 'Pronto para ligar' : 'Faltam dados'}</span>
                </span>
              </div>

              {!config?.is_complete && (config?.missing_fields?.length || 0) > 0 && (
                <div className="space-y-1">
                  <p className="text-base font-semibold">
                    Preencha para poder ativar o módulo Nota Fiscal:
                  </p>
                  <ul
                    data-testid="fiscal-config-missing-list"
                    className="list-disc pl-5 space-y-1 text-xs-safe font-medium"
                  >
                    {config?.missing_fields.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {config?.is_complete && !isFiscalEnabled && (
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="default"
                    fullWidth
                    data-testid="fiscal-config-go-modules-button"
                    onClick={() => navigate('/configuracoes/modulos')}
                  >
                    Ir para Módulos e Ligar
                  </Button>
                </div>
              )}
            </div>

            {/* 1. Dados da Empresa (Emitente) */}
            <Card className="p-4 space-y-3">
              <h2 className="text-xl font-bold text-ink-primary">
                1. Dados da Empresa (Emitente)
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label="CNPJ da unidade *"
                  inputMode="numeric"
                  placeholder="00.000.000/0001-00"
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  data-testid="fiscal-config-cnpj-input"
                />

                <TextField
                  label="Razão Social (Nome na Receita) *"
                  placeholder="Ex.: Borracharia Exemplo LTDA"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  data-testid="fiscal-config-legal-name-input"
                />
              </div>

              <TextField
                label="Nome Fantasia"
                optionalLabel="opcional"
                placeholder="Ex.: Borracharia do Pátio"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                data-testid="fiscal-config-trade-name-input"
              />

              <div className="space-y-2">
                <span className="block text-lg font-semibold text-ink-primary">
                  Regime Tributário *
                </span>
                <p className="text-xs-safe font-medium text-ink-secondary">
                  Confirme com o contador antes de escolher.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TAX_REGIME_OPTIONS.map((opt) => {
                    const selected = taxRegime === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`fiscal-config-regime-${opt.value}`}
                        onClick={() => setTaxRegime(opt.value)}
                        className={`min-h-[56px] rounded-xl border px-3.5 py-2 text-left text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                          selected
                            ? 'border-brand-primary bg-brand-light text-brand-primary'
                            : 'border-border-strong bg-surface-card text-ink-primary'
                        }`}
                      >
                        {opt.label} {selected ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <TextField
                  label="Inscrição Estadual (IE)"
                  optionalLabel="para NFC-e / NF-e"
                  placeholder="Ex.: 123456789012"
                  disabled={isIeExempt}
                  value={isIeExempt ? 'ISENTO' : stateRegistration}
                  onChange={(e) => setStateRegistration(e.target.value)}
                  data-testid="fiscal-config-ie-input"
                />
                <button
                  type="button"
                  aria-pressed={isIeExempt}
                  data-testid="fiscal-config-ie-exempt-toggle"
                  onClick={() => {
                    const next = !isIeExempt;
                    setIsIeExempt(next);
                    setStateRegistration(next ? 'ISENTO' : '');
                  }}
                  className={`min-h-[48px] w-full rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    isIeExempt
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-primary'
                  }`}
                >
                  {isIeExempt ? '✓ Isento de Inscrição Estadual' : 'Marcar como Isento de IE'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextField
                  label="Inscrição Municipal (IM)"
                  optionalLabel="para NFS-e"
                  placeholder="Ex.: 98765432"
                  value={municipalRegistration}
                  onChange={(e) => setMunicipalRegistration(e.target.value)}
                  data-testid="fiscal-config-im-input"
                />

                <TextField
                  label="CNAE Principal"
                  optionalLabel="opcional"
                  placeholder="Ex.: 4520001"
                  value={cnaeMain}
                  onChange={(e) => setCnaeMain(e.target.value)}
                />
              </div>

              <div className="pt-2 border-t border-border space-y-3">
                <h3 className="text-lg font-bold text-ink-primary">
                  Endereço Fiscal da Unidade *
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TextField
                    label="CEP *"
                    inputMode="numeric"
                    placeholder="01001000"
                    value={cep}
                    onChange={(e) => setCep(e.target.value)}
                    data-testid="fiscal-config-cep-input"
                  />

                  <TextField
                    label="Código IBGE *"
                    inputMode="numeric"
                    placeholder="3550308"
                    helperText="7 dígitos — seu contador informa"
                    value={cityIbgeCode}
                    onChange={(e) => setCityIbgeCode(e.target.value)}
                    data-testid="fiscal-config-ibge-input"
                  />
                </div>

                <TextField
                  label="Logradouro / Rua *"
                  placeholder="Ex.: Rua das Oficinas"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  data-testid="fiscal-config-street-input"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TextField
                    label="Número *"
                    placeholder="Ex.: 120"
                    value={addressNumber}
                    onChange={(e) => setAddressNumber(e.target.value)}
                    data-testid="fiscal-config-number-input"
                  />

                  <TextField
                    label="Complemento"
                    optionalLabel="opcional"
                    placeholder="Galpão A"
                    value={complement}
                    onChange={(e) => setComplement(e.target.value)}
                    data-testid="fiscal-config-complement-input"
                  />
                </div>

                <TextField
                  label="Bairro *"
                  placeholder="Ex.: Centro"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  data-testid="fiscal-config-neighborhood-input"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <TextField
                      label="Cidade *"
                      placeholder="Ex.: São Paulo"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      data-testid="fiscal-config-city-input"
                    />
                  </div>
                  <TextField
                    label="UF *"
                    maxLength={2}
                    placeholder="SP"
                    value={stateUf}
                    onChange={(e) => setStateUf(e.target.value.toUpperCase())}
                    data-testid="fiscal-config-state-input"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TextField
                    label="Telefone"
                    optionalLabel="opcional"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <TextField
                    label="E-mail fiscal"
                    optionalLabel="opcional"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
            </Card>

            {/* 2. Notas Emitidas e Numeração */}
            <Card className="p-4 space-y-4">
              <h2 className="text-xl font-bold text-ink-primary">
                2. Notas Emitidas e Numeração
              </h2>

              {/* NFS-e */}
              <div className="rounded-xl border border-border bg-surface-bg p-3 space-y-3">
                <button
                  type="button"
                  aria-pressed={nfseEnabled}
                  data-testid="fiscal-config-nfse-enabled-toggle"
                  onClick={() => setNfseEnabled((v) => !v)}
                  className={`min-h-[48px] w-full rounded-xl border px-3.5 py-2 text-left text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    nfseEnabled
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-primary'
                  }`}
                >
                  {nfseEnabled ? '✓ Emitir NFS-e (Serviços / Mão de obra)' : '○ Ativar NFS-e (Serviços)'}
                </button>

                {nfseEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextField
                      label="Série NFS-e"
                      value={nfseSeries}
                      onChange={(e) => setNfseSeries(e.target.value)}
                      data-testid="fiscal-config-nfse-series-input"
                    />
                    <TextField
                      label="Próximo Nº NFS-e"
                      inputMode="numeric"
                      value={nfseNextNumber}
                      onChange={(e) => setNfseNextNumber(e.target.value.replace(/\D/g, ''))}
                      data-testid="fiscal-config-nfse-next-number-input"
                    />
                  </div>
                )}
              </div>

              {/* NFC-e */}
              <div className="rounded-xl border border-border bg-surface-bg p-3 space-y-3">
                <button
                  type="button"
                  aria-pressed={nfceEnabled}
                  data-testid="fiscal-config-nfce-enabled-toggle"
                  onClick={() => setNfceEnabled((v) => !v)}
                  className={`min-h-[48px] w-full rounded-xl border px-3.5 py-2 text-left text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    nfceEnabled
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-primary'
                  }`}
                >
                  {nfceEnabled
                    ? '✓ Emitir NFC-e (Cupom ao Consumidor)'
                    : '○ Ativar NFC-e (Cupom Consumidor)'}
                </button>

                {nfceEnabled && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <TextField
                        label="Série NFC-e"
                        value={nfceSeries}
                        onChange={(e) => setNfceSeries(e.target.value)}
                        data-testid="fiscal-config-nfce-series-input"
                      />
                      <TextField
                        label="Próximo Nº NFC-e"
                        inputMode="numeric"
                        value={nfceNextNumber}
                        onChange={(e) => setNfceNextNumber(e.target.value.replace(/\D/g, ''))}
                        data-testid="fiscal-config-nfce-next-number-input"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <TextField
                        label="ID do CSC"
                        optionalLabel="opcional no simulador"
                        placeholder="Ex.: 000001"
                        value={cscId}
                        onChange={(e) => setCscId(e.target.value)}
                        data-testid="fiscal-config-nfce-csc-id-input"
                      />
                      <div className="space-y-1">
                        <PasswordInput
                          label="Código CSC"
                          optionalLabel="secreto"
                          placeholder={
                            config?.has_csc
                              ? 'Salvo — digite para trocar'
                              : 'Token CSC da SEFAZ'
                          }
                          value={cscToken}
                          onChange={(e) => setCscToken(e.target.value)}
                          data-testid="fiscal-config-nfce-csc-token-input"
                          toggleTestId="fiscal-config-nfce-csc-token-toggle"
                        />
                        {config?.has_csc && (
                          <span className="inline-block rounded-lg border border-status-success-border bg-status-success-bg px-2.5 py-1 text-xs-safe font-bold text-status-success-text">
                            CSC salvo com segurança
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* NF-e */}
              <div className="rounded-xl border border-border bg-surface-bg p-3 space-y-3">
                <button
                  type="button"
                  aria-pressed={nfeEnabled}
                  data-testid="fiscal-config-nfe-enabled-toggle"
                  onClick={() => setNfeEnabled((v) => !v)}
                  className={`min-h-[48px] w-full rounded-xl border px-3.5 py-2 text-left text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    nfeEnabled
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-primary'
                  }`}
                >
                  {nfeEnabled
                    ? '✓ Emitir NF-e (Nota de Produto Completa)'
                    : '○ Ativar NF-e (Nota Completa)'}
                </button>

                {nfeEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextField
                      label="Série NF-e"
                      value={nfeSeries}
                      onChange={(e) => setNfeSeries(e.target.value)}
                      data-testid="fiscal-config-nfe-series-input"
                    />
                    <TextField
                      label="Próximo Nº NF-e"
                      inputMode="numeric"
                      value={nfeNextNumber}
                      onChange={(e) => setNfeNextNumber(e.target.value.replace(/\D/g, ''))}
                      data-testid="fiscal-config-nfe-next-number-input"
                    />
                  </div>
                )}
              </div>

              {/* Padrões Opcionais */}
              <div className="pt-2 border-t border-border space-y-3">
                <h3 className="text-lg font-bold text-ink-primary">
                  Padrões Opcionais da Unidade
                </h3>
                <p className="text-xs-safe font-medium text-ink-secondary">
                  Ajuda a evitar digitação repetitiva quando confirmado com o contador.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TextField
                    label="Cód. Serviço Padrão"
                    optionalLabel="NFS-e"
                    placeholder="Ex.: 14.01"
                    value={defaultServiceCode}
                    onChange={(e) => setDefaultServiceCode(e.target.value)}
                    data-testid="fiscal-config-default-service-code-input"
                  />
                  <TextField
                    label="Alíquota ISS (%)"
                    optionalLabel="opcional"
                    inputMode="decimal"
                    placeholder="Ex.: 2.00"
                    value={defaultIssRate}
                    onChange={(e) => setDefaultIssRate(e.target.value)}
                    data-testid="fiscal-config-default-iss-rate-input"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <TextField
                    label="NCM Padrão"
                    inputMode="numeric"
                    placeholder="40111000"
                    value={defaultNcm}
                    onChange={(e) => setDefaultNcm(e.target.value.replace(/\D/g, ''))}
                    data-testid="fiscal-config-default-ncm-input"
                  />
                  <TextField
                    label="CFOP Padrão"
                    inputMode="numeric"
                    placeholder="5102"
                    value={defaultCfopProduct}
                    onChange={(e) => setDefaultCfopProduct(e.target.value.replace(/\D/g, ''))}
                    data-testid="fiscal-config-default-cfop-input"
                  />
                  <TextField
                    label="CSOSN/CST"
                    placeholder="102"
                    value={defaultCsosn}
                    onChange={(e) => setDefaultCsosn(e.target.value)}
                    data-testid="fiscal-config-default-csosn-input"
                  />
                </div>
              </div>
            </Card>

            {/* 3. Certificado Digital A1 */}
            <Card className="p-4 space-y-3">
              <h2 className="text-xl font-bold text-ink-primary">
                3. Certificado Digital A1 (.pfx / .p12)
              </h2>

              <div
                data-testid="fiscal-config-cert-status"
                className={`rounded-xl border p-3 text-base font-bold ${
                  config?.has_certificate
                    ? 'border-status-success-border bg-status-success-bg text-status-success-text'
                    : 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
                }`}
              >
                {config?.has_certificate ? (
                  <div className="space-y-1">
                    <p>Certificado A1 salvo: {config.certificate_filename}</p>
                    {config.certificate_subject && (
                      <p className="text-xs-safe font-medium">
                        Titular: {config.certificate_subject}
                      </p>
                    )}
                    {config.certificate_expires_at && (
                      <p className="text-xs-safe font-medium">
                        Validade: {formatDateBR(config.certificate_expires_at)}
                      </p>
                    )}
                  </div>
                ) : (
                  <p>Nenhum certificado A1 enviado ainda</p>
                )}
              </div>

              <div>
                <input
                  ref={certInputRef}
                  type="file"
                  accept=".pfx,.p12"
                  tabIndex={-1}
                  aria-label="Selecionar arquivo de certificado digital A1"
                  data-testid="fiscal-config-cert-file-input"
                  onChange={handleSelectCertFile}
                  className="sr-only"
                />
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  data-testid="fiscal-config-cert-upload-button"
                  onClick={() => certInputRef.current?.click()}
                >
                  {selectedCertFile ? selectedCertFile.name : 'Escolher arquivo .pfx ou .p12'}
                </Button>
                <p className="mt-1.5 text-xs-safe font-medium text-ink-secondary">
                  Arquivo .pfx ou .p12 de até 5 MB. Armazenado criptografado no servidor.
                </p>
              </div>

              <div className="space-y-1.5">
                <PasswordInput
                  label="Senha do Certificado A1 *"
                  placeholder={
                    config?.has_certificate_password
                      ? 'Digite para enviar ou trocar a senha'
                      : 'Digite a senha do arquivo .pfx/.p12'
                  }
                  value={certPassword}
                  onChange={(e) => setCertPassword(e.target.value)}
                  data-testid="fiscal-config-cert-password-input"
                  toggleTestId="fiscal-config-cert-password-toggle"
                />
                {config?.has_certificate_password && (
                  <span
                    data-testid="fiscal-config-cert-password-saved-badge"
                    className="inline-block rounded-lg border border-status-success-border bg-status-success-bg px-2.5 py-1 text-xs-safe font-bold text-status-success-text"
                  >
                    Senha salva com segurança
                  </span>
                )}
              </div>

              {certError && <AlertBanner variant="danger" message={certError} />}

              <Button
                type="button"
                variant="primary"
                size="default"
                fullWidth
                isLoading={isUploadingCert}
                loadingText="Validando e criptografando..."
                data-testid="fiscal-config-cert-submit-button"
                onClick={() => void handleUploadCertificate()}
              >
                Enviar Certificado A1
              </Button>
            </Card>

            {/* 4. Provedor Fiscal e Credenciais */}
            <Card className="p-4 space-y-3">
              <h2 className="text-xl font-bold text-ink-primary">
                4. Provedor Fiscal e Credenciais
              </h2>

              <div
                data-testid="fiscal-config-provider-badge"
                className="rounded-xl border border-border-strong bg-surface-bg px-3.5 py-2.5 text-base font-bold text-ink-primary"
              >
                Provedor ativo:{' '}
                {config?.provider_name === 'fake'
                  ? 'Simulador de Testes (fake)'
                  : config?.provider_name || 'fake'}
              </div>

              <TextField
                label="ID da Conta no Provedor"
                optionalLabel="opcional"
                placeholder="Ex.: empresa-01"
                value={providerAccountId}
                onChange={(e) => setProviderAccountId(e.target.value)}
                data-testid="fiscal-config-provider-account-input"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PasswordInput
                  label="Chave / Token da API do Provedor"
                  optionalLabel="secreto"
                  placeholder={
                    config?.has_provider_credentials
                      ? 'Salvo — digite apenas se quiser trocar'
                      : 'Cole aqui quando contratar o provedor'
                  }
                  value={providerApiKey}
                  onChange={(e) => setProviderApiKey(e.target.value)}
                  data-testid="fiscal-config-provider-api-key-input"
                  toggleTestId="fiscal-config-provider-api-key-toggle"
                />

                <PasswordInput
                  label="Segredo da API do Provedor"
                  optionalLabel="secreto"
                  placeholder={
                    config?.has_provider_credentials
                      ? 'Salvo — digite apenas se quiser trocar'
                      : 'Segredo opcional do provedor'
                  }
                  value={providerApiSecret}
                  onChange={(e) => setProviderApiSecret(e.target.value)}
                  data-testid="fiscal-config-provider-api-secret-input"
                  toggleTestId="fiscal-config-provider-api-secret-toggle"
                />
              </div>

              {config?.has_provider_credentials && (
                <span
                  data-testid="fiscal-config-provider-token-saved-badge"
                  className="inline-block rounded-lg border border-status-success-border bg-status-success-bg px-2.5 py-1 text-xs-safe font-bold text-status-success-text"
                >
                  Credencial salva com segurança
                </span>
              )}
            </Card>

            {/* 5. Ambiente de Emissão */}
            <Card className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-ink-primary">
                  5. Ambiente de Emissão
                </h2>
                <span
                  data-testid="fiscal-config-env-badge"
                  className={`rounded-lg border px-3 py-1 text-xs-safe font-bold ${
                    config?.environment === 'PRODUCTION'
                      ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                      : 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
                  }`}
                >
                  {config?.environment === 'PRODUCTION'
                    ? 'Produção (Valendo)'
                    : 'Homologação (Testes)'}
                </span>
              </div>

              <p className="text-base text-ink-secondary">
                Começa sempre em Homologação para testes seguros. Mudar para Produção exige
                confirmação explícita do dono.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={config?.environment !== 'PRODUCTION'}
                  disabled={isChangingEnv}
                  data-testid="fiscal-config-env-HOMOLOGATION"
                  onClick={() => void handleSelectEnvironment('HOMOLOGATION')}
                  className={`min-h-[64px] rounded-xl border p-3 text-left transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    config?.environment !== 'PRODUCTION'
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-primary'
                  }`}
                >
                  <span className="block text-base font-extrabold">
                    Homologação {config?.environment !== 'PRODUCTION' ? '✓' : ''}
                  </span>
                  <span className="block text-xs-safe font-medium">
                    Para testar sem valor legal
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={config?.environment === 'PRODUCTION'}
                  disabled={isChangingEnv}
                  data-testid="fiscal-config-env-PRODUCTION"
                  onClick={() => void handleSelectEnvironment('PRODUCTION')}
                  className={`min-h-[64px] rounded-xl border p-3 text-left transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    config?.environment === 'PRODUCTION'
                      ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                      : 'border-border-strong bg-surface-card text-ink-primary'
                  }`}
                >
                  <span className="block text-base font-extrabold">
                    Produção {config?.environment === 'PRODUCTION' ? '✓' : ''}
                  </span>
                  <span className="block text-xs-safe font-medium">
                    Notas reais com validade fiscal
                  </span>
                </button>
              </div>
            </Card>
          </form>
        )}
      </div>

      <FiscalProductionConfirmModal
        isOpen={prodModalOpen}
        isLoading={isChangingEnv}
        errorMessage={prodModalError}
        onConfirm={() => void handleConfirmProduction()}
        onCancel={() => {
          setProdModalOpen(false);
          setProdModalError(null);
        }}
      />
    </AppShell>
  );
};
