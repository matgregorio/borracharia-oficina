import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ClientResponse, ReceivableResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import {
  AlertBanner,
  BottomSheetModal,
  Button,
  Card,
  EmptyState,
  MoneyInput,
  SkeletonCard,
} from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateBR,
  getLocalISODate,
  parseCurrencyBRLToNumber,
  triggerHapticFeedback,
} from '../../../utils/format';
import { ReceivableFilterTab } from '../types';

type ReceivableWithOptionalPhone = ReceivableResponse & {
  client_phone?: string | null;
};

interface ClientReceivableGroup {
  clientId: string;
  isAvulso: boolean;
  clientName: string;
  clientPhone: string | null;
  totalDebt: number;
  oldestDueDate: string;
  isOverdue: boolean;
  receivables: ReceivableResponse[];
}

function getDefaultDueDateISO(daysAhead = 7): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const ReceivablesListPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [receivables, setReceivables] = useState<ReceivableResponse[]>([]);
  const [totalDebt, setTotalDebt] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [search, setSearch] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ReceivableFilterTab>('ALL');

  // Modal de Cadastro Direto de Fiado (cliente opcional)
  const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);
  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>(() => getDefaultDueDateISO(7));
  const [description, setDescription] = useState<string>('');
  const [isSavingNew, setIsSavingNew] = useState<boolean>(false);
  const [newFormError, setNewFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const openNewModal = useCallback(() => {
    triggerHapticFeedback(15);
    setNewFormError(null);
    setSelectedClientId('');
    setCustomerName('');
    setCustomerPhone('');
    setAmount('');
    setDueDate(getDefaultDueDateISO(7));
    setDescription('');
    setIsNewModalOpen(true);

    void apiClient
      .listClients({ page: 1, page_size: 100 })
      .then((res) => setClients(res.items || []))
      .catch(() => {
        // Cliente é opcional — falha ao listar clientes não bloqueia o cadastro avulso
      });
  }, []);

  const handleCreateReceivable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;

    const parsedAmount = parseCurrencyBRLToNumber(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setNewFormError('Informe um valor válido maior que zero.');
      return;
    }

    if (!dueDate) {
      setNewFormError('Informe a data de vencimento.');
      return;
    }

    setIsSavingNew(true);
    setNewFormError(null);
    try {
      await apiClient.createReceivable(activeUnit.id, {
        client_id: selectedClientId || null,
        customer_name: !selectedClientId ? customerName.trim() || null : null,
        customer_phone: !selectedClientId ? customerPhone.trim() || null : null,
        amount: parsedAmount,
        due_date: dueDate,
        description: description.trim() || 'Fiado avulso',
      });
      triggerHapticFeedback(25);
      setIsNewModalOpen(false);
      setSuccessMessage('Fiado cadastrado com sucesso!');
      await fetchReceivables();
    } catch (err: unknown) {
      setNewFormError(
        err instanceof Error ? err.message : 'Não foi possível cadastrar o fiado.'
      );
    } finally {
      setIsSavingNew(false);
    }
  };

  const fetchReceivables = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.listReceivables(activeUnit.id);
      setReceivables(res.items || []);
      setTotalDebt(parseCurrencyBRLToNumber(res.total_debt));
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao carregar lista de fiado.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit]);

  useEffect(() => {
    void fetchReceivables();
  }, [fetchReceivables]);

  // Agrupa fiados por cliente para visualização em cartões de devedores
  const clientGroups = useMemo<ClientReceivableGroup[]>(() => {
    const map = new Map<string, ClientReceivableGroup>();
    const todayISO = getLocalISODate();

    receivables.forEach((rec) => {
      const balance = parseCurrencyBRLToNumber(rec.current_balance);
      if (balance <= 0) return;

      const recDueDateISO = rec.due_date ? rec.due_date.slice(0, 10) : '';
      const isPast = Boolean(recDueDateISO && recDueDateISO < todayISO);
      const recPhone = (rec as ReceivableWithOptionalPhone).client_phone ?? null;
      const isAvulso = !rec.client_id;
      const groupKey = rec.client_id ?? `avulso-${rec.id}`;
      const displayName = rec.client_name?.trim() || 'Cliente Avulso';

      const existing = map.get(groupKey);
      if (!existing) {
        map.set(groupKey, {
          clientId: groupKey,
          isAvulso,
          clientName: displayName,
          clientPhone: recPhone,
          totalDebt: balance,
          oldestDueDate: rec.due_date,
          isOverdue: isPast,
          receivables: [rec],
        });
      } else {
        existing.totalDebt += balance;
        existing.receivables.push(rec);
        if (!existing.clientPhone && recPhone) {
          existing.clientPhone = recPhone;
        }
        const existingOldestISO = existing.oldestDueDate ? existing.oldestDueDate.slice(0, 10) : '';
        if (recDueDateISO && (!existingOldestISO || recDueDateISO < existingOldestISO)) {
          existing.oldestDueDate = rec.due_date;
        }
        if (isPast) {
          existing.isOverdue = true;
        }
      }
    });

    return Array.from(map.values());
  }, [receivables]);

  // Clientes em atraso
  const overdueCount = clientGroups.filter((g) => g.isOverdue).length;

  // Filtragem por busca e tab
  const filteredGroups = useMemo(() => {
    return clientGroups.filter((group) => {
      const matchesSearch =
        !search.trim() ||
        group.clientName.toLowerCase().includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (activeTab === 'OVERDUE') return group.isOverdue;
      if (activeTab === 'UPCOMING') return !group.isOverdue;
      return true;
    });
  }, [clientGroups, search, activeTab]);

  const handleWhatsApp = (e: React.MouseEvent, group: ClientReceivableGroup) => {
    e.stopPropagation();
    const cleanPhone = group.clientPhone ? group.clientPhone.replace(/\D/g, '') : '';
    const fullPhone = cleanPhone
      ? cleanPhone.startsWith('55')
        ? cleanPhone
        : `55${cleanPhone}`
      : '';
    const message = encodeURIComponent(
      `Olá, ${group.clientName}! Tudo bem? Passando para lembrar sobre seu saldo pendente de ${formatCurrencyBRL(
        group.totalDebt
      )} na ${activeUnit?.name || 'oficina'}. Qualquer dúvida estamos à disposição!`
    );
    window.open(
      `https://wa.me/${fullPhone}?text=${message}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <AppShell title="Fiado (A Receber)" backTo="/" showBottomNav={true}>
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {successMessage && (
          <AlertBanner
            variant="success"
            message={successMessage}
            onClose={() => setSuccessMessage(null)}
          />
        )}

        {/* Ação Principal: Cadastrar Fiado (cliente opcional) */}
        <Button
          type="button"
          variant="primary"
          fullWidth
          data-testid="receivable-new-button"
          onClick={openNewModal}
        >
          + Cadastrar Fiado
        </Button>

        {/* Resumo Financeiro no Topo */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/35 space-y-1">
            <span className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase block">
              Total a Receber
            </span>
            <div
              data-testid="receivables-total-debt"
              className="text-2xl font-bold text-rose-900 dark:text-rose-100 tabular-nums"
            >
              {formatCurrencyBRL(totalDebt)}
            </div>
          </Card>

          <Card className="p-3 bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 space-y-1">
            <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase block">
              Clientes em Atraso
            </span>
            <div
              data-testid="receivables-overdue-count"
              className="text-2xl font-bold text-amber-900 dark:text-amber-100 tabular-nums"
            >
              {overdueCount} {overdueCount === 1 ? 'cliente' : 'clientes'}
            </div>
          </Card>
        </div>

        {/* Busca */}
        <div>
          <input
            type="search"
            aria-label="Buscar cliente devedor"
            data-testid="receivables-search-input"
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            placeholder="Buscar devedor por nome..."
            className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          />
        </div>

        {/* Filtros em Abas */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            aria-pressed={activeTab === 'ALL'}
            data-testid="receivables-filter-ALL"
            onClick={() => setActiveTab('ALL')}
            className={`min-h-[48px] rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'ALL'
                ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Todos ({clientGroups.length})
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'OVERDUE'}
            data-testid="receivables-filter-OVERDUE"
            onClick={() => setActiveTab('OVERDUE')}
            className={`min-h-[48px] rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'OVERDUE'
                ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            ● Em Atraso ({overdueCount})
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'UPCOMING'}
            data-testid="receivables-filter-UPCOMING"
            onClick={() => setActiveTab('UPCOMING')}
            className={`min-h-[48px] rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'UPCOMING'
                ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            ● A Vencer ({clientGroups.length - overdueCount})
          </button>
        </div>

        {/* Lista de Devedores */}
        <div
          data-testid="receivables-clients-list"
          className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
        >
          {isLoading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : filteredGroups.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState
                icon=""
                title="Sem clientes neste filtro"
                description="Nenhum cliente com fiado encontrado neste filtro."
              />
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div
                key={group.clientId}
                data-testid={`receivable-client-card-${group.clientId}`}
                className="rounded-2xl border border-border-strong bg-surface-card p-4 shadow-sm hover:border-brand-primary transition-tactile space-y-3"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/fiado/${group.clientId}`)}
                  className="w-full text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent transition-tactile active:scale-[0.96] touch-manipulation"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3 className="text-base font-bold text-ink-primary truncate">
                          {group.clientName}
                        </h3>
                        {group.isAvulso && (
                          <span className="shrink-0 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink-secondary">
                            Avulso
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-secondary">
                        {group.receivables.length}{' '}
                        {group.receivables.length === 1 ? 'título aberto' : 'títulos abertos'}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-semibold text-ink-secondary block">
                        Saldo Devedor:
                      </span>
                      <span className="text-lg font-bold text-status-danger-text">
                        {formatCurrencyBRL(group.totalDebt)}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                  <span
                    className={`font-bold ${
                      group.isOverdue ? 'text-status-danger-text' : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {group.isOverdue ? 'Vencido em: ' : 'Vence em: '}
                    {formatDateBR(group.oldestDueDate)}
                  </span>

                  <button
                    type="button"
                    data-testid={`receivable-whatsapp-shortcut-${group.clientId}`}
                    onClick={(e) => handleWhatsApp(e, group)}
                    className="min-h-[48px] rounded-xl bg-whatsapp px-3 py-2 text-xs font-bold text-white hover:bg-whatsapp-pressed active:scale-[0.96] transition-tactile touch-manipulation flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    <span aria-hidden="true"></span>
                    <span>Cobrar WhatsApp</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Modal de Cadastro Direto de Fiado (com cliente opcional) */}
      <BottomSheetModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Cadastrar Fiado"
        testId="new-receivable-modal"
      >
        <form onSubmit={handleCreateReceivable} className="space-y-4">
          {newFormError && (
            <AlertBanner
              variant="danger"
              message={newFormError}
              onClose={() => setNewFormError(null)}
            />
          )}

          <div>
            <label
              htmlFor="receivable-client-select"
              className="block text-sm font-semibold text-ink-primary mb-1"
            >
              Cliente Cadastrado (opcional)
            </label>
            <select
              id="receivable-client-select"
              data-testid="receivable-client-select"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            >
              <option value="">Sem cliente vinculado (Fiado Avulso)</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                  {c.phone ? ` — ${c.phone}` : ''}
                </option>
              ))}
            </select>
          </div>

          {!selectedClientId && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-surface-muted/50 p-3">
              <div>
                <label
                  htmlFor="receivable-customer-name"
                  className="block text-xs font-semibold text-ink-secondary mb-1"
                >
                  Nome / Apelido (opcional)
                </label>
                <input
                  id="receivable-customer-name"
                  type="text"
                  data-testid="receivable-customer-name-input"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex.: João do Pátio"
                  className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                />
              </div>

              <div>
                <label
                  htmlFor="receivable-customer-phone"
                  className="block text-xs font-semibold text-ink-secondary mb-1"
                >
                  WhatsApp (opcional)
                </label>
                <input
                  id="receivable-customer-phone"
                  type="tel"
                  data-testid="receivable-customer-phone-input"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="(11) 99999-0000"
                  className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MoneyInput
              label="Valor do Fiado (R$) *"
              value={amount}
              onChange={setAmount}
              placeholder="0,00"
              data-testid="receivable-amount-input"
              required
            />

            <div>
              <label
                htmlFor="receivable-due-date"
                className="block text-sm font-semibold text-ink-primary mb-1"
              >
                Vencimento *
              </label>
              <input
                id="receivable-due-date"
                type="date"
                data-testid="receivable-due-date-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="receivable-description"
              className="block text-sm font-semibold text-ink-primary mb-1"
            >
              Descrição / Observação (opcional)
            </label>
            <textarea
              id="receivable-description"
              rows={2}
              data-testid="receivable-description-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Troca de câmara de ar + mão de obra"
              className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => setIsNewModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              fullWidth
              isLoading={isSavingNew}
              disabled={isSavingNew}
              data-testid="receivable-submit-button"
            >
              Salvar Fiado
            </Button>
          </div>
        </form>
      </BottomSheetModal>
    </AppShell>
  );
};
