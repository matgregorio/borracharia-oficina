import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import {
  AlertBanner,
  Button,
  MoneyInput,
  SkeletonCard,
  TextField,
} from '../../design-system';
import {
  isAdminOrOwner,
  parseCurrencyBRLToNumber,
  toApiDecimalString,
  triggerHapticFeedback,
} from '../../utils/format';
import { useAiFormFill, type AiFormFillValues } from '../ai/AiFormFillContext';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../layout/AppShell';

const CREDIT_LIMIT_CHIPS = [
  { label: 'R$ 0 (Sem fiado)', value: '0,00', testId: 'client-credit-chip-0' },
  { label: 'R$ 100', value: '100,00', testId: 'client-credit-chip-100' },
  { label: 'R$ 200', value: '200,00', testId: 'client-credit-chip-200' },
  { label: 'R$ 300', value: '300,00', testId: 'client-credit-chip-300' },
  { label: 'R$ 500', value: '500,00', testId: 'client-credit-chip-500' },
  { label: 'R$ 1.000', value: '1000,00', testId: 'client-credit-chip-1000' },
];

export const ClientFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const { user, showToast } = useAuth();
  const navigate = useNavigate();

  const isOwner = isAdminOrOwner(user?.role);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nickname, setNickname] = useState('');
  const [creditLimit, setCreditLimit] = useState('0,00');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [isLoadingData, setIsLoadingData] = useState(isEditing);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing || !id) return;
    let mounted = true;
    const loadClient = async () => {
      setIsLoadingData(true);
      try {
        const fetched = await apiClient.getClient(id);
        if (!mounted) return;
        setFullName(fetched.full_name);
        setPhone(fetched.phone);
        setNickname(fetched.nickname || '');
        if (fetched.credit_limit) {
          setCreditLimit(fetched.credit_limit.replace('.', ','));
        }
        setCpfCnpj(fetched.cpf_cnpj || '');
        setNotes(fetched.notes || '');
        setIsActive(fetched.is_active);
      } catch (err) {
        if (mounted) {
          setErrorBanner(
            err instanceof ApiError
              ? err.message
              : 'Não foi possível carregar os dados do cliente.'
          );
        }
      } finally {
        if (mounted) setIsLoadingData(false);
      }
    };
    void loadClient();
    return () => {
      mounted = false;
    };
  }, [id, isEditing]);

  const handleAiFormFill = useCallback(
    (values: AiFormFillValues): number => {
      let filledCount = 0;

      const rawFullName = values.full_name;
      if (
        rawFullName !== null &&
        rawFullName !== undefined &&
        String(rawFullName).trim() !== ''
      ) {
        setFullName(String(rawFullName).trim());
        filledCount += 1;
      }

      const rawNickname = values.nickname;
      if (
        rawNickname !== null &&
        rawNickname !== undefined &&
        String(rawNickname).trim() !== ''
      ) {
        setNickname(String(rawNickname).trim());
        filledCount += 1;
      }

      const rawPhone = values.phone;
      if (rawPhone !== null && rawPhone !== undefined && String(rawPhone).trim() !== '') {
        setPhone(String(rawPhone).trim());
        filledCount += 1;
      }

      const rawCpfCnpj = values.cpf_cnpj;
      if (
        rawCpfCnpj !== null &&
        rawCpfCnpj !== undefined &&
        String(rawCpfCnpj).trim() !== ''
      ) {
        setCpfCnpj(String(rawCpfCnpj).trim());
        filledCount += 1;
      }

      if (isOwner) {
        const rawCredit = values.credit_limit;
        if (
          rawCredit !== null &&
          rawCredit !== undefined &&
          String(rawCredit).trim() !== ''
        ) {
          const cleaned = String(rawCredit).replace(/R\$/gi, '').trim();
          const num =
            typeof rawCredit === 'number'
              ? rawCredit
              : parseCurrencyBRLToNumber(cleaned);
          if (
            Number.isFinite(num) &&
            num >= 0 &&
            (num > 0 || /^0([.,]0+)?$/.test(cleaned))
          ) {
            setCreditLimit(num.toFixed(2).replace('.', ','));
            filledCount += 1;
          }
        }
      }

      const rawNotes = values.notes;
      if (rawNotes !== null && rawNotes !== undefined && String(rawNotes).trim() !== '') {
        setNotes(String(rawNotes).trim());
        filledCount += 1;
      }

      return filledCount;
    },
    [isOwner]
  );

  useAiFormFill('client_new', handleAiFormFill);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorBanner(null);

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setErrorBanner('Digite o nome do cliente (pelo menos 2 letras).');
      return;
    }

    if (phoneDigits.length < 8) {
      setErrorBanner(
        'Digite o telefone ou WhatsApp com DDD (pelo menos 8 números).'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && id) {
        const updated = await apiClient.updateClient(id, {
          full_name: cleanName,
          phone: cleanPhone,
          nickname: nickname.trim() || null,
          cpf_cnpj: cpfCnpj.trim() ? cpfCnpj.replace(/\D/g, '') : null,
          notes: notes.trim() || null,
          ...(isOwner ? { credit_limit: toApiDecimalString(creditLimit) } : {}),
          is_active: isActive,
        });
        triggerHapticFeedback(40);
        showToast('✓ Dados do cliente atualizados!');
        navigate(`/clientes/${updated.id}`);
      } else {
        const created = await apiClient.createClient({
          full_name: cleanName,
          phone: cleanPhone,
          nickname: nickname.trim() || null,
          cpf_cnpj: cpfCnpj.trim() ? cpfCnpj.replace(/\D/g, '') : null,
          notes: notes.trim() || null,
          ...(isOwner ? { credit_limit: toApiDecimalString(creditLimit) } : {}),
        });
        triggerHapticFeedback(40);
        showToast('✓ Cliente cadastrado com sucesso!');
        navigate(`/clientes/${created.id}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrorBanner(
            'Já existe um cliente cadastrado com este CPF ou CNPJ. Busque pelo número na lista.'
          );
        } else if (err.status === 403) {
          setErrorBanner('Apenas os donos podem definir ou mudar o limite de fiado.');
        } else {
          setErrorBanner(err.message);
        }
      } else {
        setErrorBanner('Não foi possível salvar o cliente. Tente de novo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title={isEditing ? 'Editar Cliente' : 'Novo Cliente'}
      backTo={isEditing && id ? `/clientes/${id}` : '/clientes'}
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="client-form"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          loadingText={isEditing ? 'Salvando...' : 'Salvando cliente...'}
          data-testid="client-form-submit-button"
        >
          {isEditing ? 'Salvar alterações' : 'Salvar cliente'}
        </Button>
      }
    >
      {isLoadingData ? (
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
        </div>
      ) : (
        <form
          id="client-form"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="space-y-5"
        >
          <p className="text-base text-ink-secondary">
            Cadastro válido para a Borracharia e para a Mecânica de Motos.
          </p>

          {errorBanner && (
            <AlertBanner
              variant="danger"
              message={errorBanner}
              testId="client-form-error-banner"
              onClose={() => setErrorBanner(null)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Nome do cliente *"
              placeholder="Ex.: Carlos Eduardo Silva"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              data-testid="client-form-fullname-input"
              disabled={isSubmitting}
            />

            <TextField
              label="Telefone / WhatsApp (com DDD) *"
              placeholder="Ex.: (11) 98888-7777"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              data-testid="client-form-phone-input"
              disabled={isSubmitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Apelido ou empresa"
              optionalLabel="opcional"
              placeholder="Ex.: Carlão da Combi, Fazenda São José"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              data-testid="client-form-nickname-input"
              disabled={isSubmitting}
            />

            <TextField
              label="CPF ou CNPJ"
              optionalLabel="opcional"
              placeholder="Somente números"
              inputMode="numeric"
              value={cpfCnpj}
              onChange={(e) => setCpfCnpj(e.target.value)}
              data-testid="client-form-cpfcnpj-input"
              disabled={isSubmitting}
            />
          </div>

          {/* Campo Limite de Fiado (somente OWNER) */}
          {isOwner && (
            <MoneyInput
              label="Limite de fiado permitido (R$) [Só Dono]"
              value={creditLimit}
              onChange={setCreditLimit}
              quickChips={CREDIT_LIMIT_CHIPS}
              data-testid="client-form-credit-limit-input"
              disabled={isSubmitting}
            />
          )}

          <TextField
            label="Observações"
            optionalLabel="opcional"
            placeholder="Ex.: Paga todo dia 10, recado com a esposa"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            data-testid="client-form-notes-input"
            disabled={isSubmitting}
          />
        </form>
      )}
    </AppShell>
  );
};
