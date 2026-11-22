import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ReceivableResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { Card, SkeletonCard } from '../../../design-system';
import { formatCurrencyBRL, formatDateBR } from '../../../utils/format';
import { ReceivableFilterTab } from '../types';

export const ReceivablesListPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [receivables, setReceivables] = useState<ReceivableResponse[]>([]);
  const [totalDebt, setTotalDebt] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [search, setSearch] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ReceivableFilterTab>('ALL');

  const fetchReceivables = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.listReceivables(activeUnit.id);
      setReceivables(res.items || []);
      setTotalDebt(res.total_debt || 0);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao carregar lista de fiado.');
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit]);

  useEffect(() => {
    void fetchReceivables();
  }, [fetchReceivables]);

  // Agrupa fiados por cliente para visualização em cartões de devedores
  const clientGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        clientId: string;
        clientName: string;
        totalDebt: number;
        oldestDueDate: string;
        isOverdue: boolean;
        receivables: ReceivableResponse[];
      }
    >();

    const now = new Date();

    receivables.forEach((rec) => {
      if (rec.current_balance <= 0) return;
      const dueDate = new Date(rec.due_date);
      const isPast = dueDate < now;

      const existing = map.get(rec.client_id);
      if (!existing) {
        map.set(rec.client_id, {
          clientId: rec.client_id,
          clientName: rec.client_name,
          totalDebt: rec.current_balance,
          oldestDueDate: rec.due_date,
          isOverdue: isPast,
          receivables: [rec],
        });
      } else {
        existing.totalDebt += rec.current_balance;
        existing.receivables.push(rec);
        if (new Date(rec.due_date) < new Date(existing.oldestDueDate)) {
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

  const handleWhatsApp = (e: React.MouseEvent, group: (typeof clientGroups)[0]) => {
    e.stopPropagation();
    const cleanPhone = (group as any).clientPhone ? (group as any).clientPhone.replace(/\D/g, '') : '';
    const message = encodeURIComponent(
      `Olá, ${group.clientName}! Tudo bem? Passando para lembrar sobre seu saldo pendente de ${formatCurrencyBRL(
        group.totalDebt
      )} na ${activeUnit?.name || 'oficina'}. Qualquer dúvida estamos à disposição!`
    );
    window.open(`https://wa.me/${cleanPhone ? `55${cleanPhone}` : ''}?text=${message}`, '_blank');
  };

  return (
    <AppShell title="Fiado (A Receber)" backTo="/" showBottomNav={true}>
      <div className="space-y-4">
        {errorMessage && (
          <div className="rounded-xl bg-status-danger/10 p-3 text-sm font-semibold text-status-danger">
            {errorMessage}
          </div>
        )}

        {/* Resumo Financeiro no Topo */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-3 bg-rose-50 border-2 border-rose-300 space-y-1">
            <span className="text-xs font-bold text-rose-800 uppercase block">
              Total a Receber
            </span>
            <div
              data-testid="receivables-total-debt"
              className="text-2xl font-black text-rose-900"
            >
              {formatCurrencyBRL(totalDebt)}
            </div>
          </Card>

          <Card className="p-3 bg-amber-50 border-2 border-amber-300 space-y-1">
            <span className="text-xs font-bold text-amber-800 uppercase block">
              Clientes em Atraso
            </span>
            <div
              data-testid="receivables-overdue-count"
              className="text-2xl font-black text-amber-900"
            >
              {overdueCount} {overdueCount === 1 ? 'cliente' : 'clientes'}
            </div>
          </Card>
        </div>

        {/* Busca */}
        <div>
          <input
            type="search"
            data-testid="receivables-search-input"
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            placeholder="Buscar devedor por nome..."
            className="w-full min-h-[48px] rounded-xl border-2 border-border-strong bg-surface-card p-3 text-base text-ink-primary focus:border-brand-primary focus:outline-none"
          />
        </div>

        {/* Filtros em Abas */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            data-testid="receivables-filter-ALL"
            onClick={() => setActiveTab('ALL')}
            className={`min-h-[48px] rounded-xl border-2 px-2 py-1 text-xs font-bold transition-all ${
              activeTab === 'ALL'
                ? 'border-brand-primary bg-brand-light text-brand-primary'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Todos ({clientGroups.length})
          </button>

          <button
            type="button"
            data-testid="receivables-filter-OVERDUE"
            onClick={() => setActiveTab('OVERDUE')}
            className={`min-h-[48px] rounded-xl border-2 px-2 py-1 text-xs font-bold transition-all ${
              activeTab === 'OVERDUE'
                ? 'border-status-danger bg-status-danger/10 text-status-danger'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            🔴 Em Atraso ({overdueCount})
          </button>

          <button
            type="button"
            data-testid="receivables-filter-UPCOMING"
            onClick={() => setActiveTab('UPCOMING')}
            className={`min-h-[48px] rounded-xl border-2 px-2 py-1 text-xs font-bold transition-all ${
              activeTab === 'UPCOMING'
                ? 'border-amber-600 bg-amber-50 text-amber-800'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            🟡 A Vencer ({clientGroups.length - overdueCount})
          </button>
        </div>

        {/* Lista de Devedores */}
        <div data-testid="receivables-clients-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {isLoading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : filteredGroups.length === 0 ? (
            <Card className="p-6 text-center text-ink-secondary">
              Nenhum cliente com fiado encontrado neste filtro.
            </Card>
          ) : (
            filteredGroups.map((group) => (
              <div
                key={group.clientId}
                data-testid={`receivable-client-card-${group.clientId}`}
                onClick={() => navigate(`/fiado/${group.clientId}`)}
                className="cursor-pointer rounded-2xl border-2 border-border-strong bg-surface-card p-4 shadow-sm hover:border-brand-primary transition-all space-y-2 active:bg-surface-bg"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-ink-primary">
                      {group.clientName}
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {group.receivables.length}{' '}
                      {group.receivables.length === 1 ? 'título aberto' : 'títulos abertos'}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-semibold text-ink-secondary block">
                      Saldo Devedor:
                    </span>
                    <span className="text-lg font-black text-status-danger">
                      {formatCurrencyBRL(group.totalDebt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                  <span
                    className={`font-bold ${
                      group.isOverdue ? 'text-status-danger' : 'text-amber-700'
                    }`}
                  >
                    {group.isOverdue ? '⚠️ Vencido em: ' : 'Vence em: '}
                    {formatDateBR(group.oldestDueDate)}
                  </span>

                  <button
                    type="button"
                    data-testid={`receivable-whatsapp-shortcut-${group.clientId}`}
                    onClick={(e) => handleWhatsApp(e, group)}
                    className="min-h-[36px] rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 active:scale-95 transition-all flex items-center gap-1"
                  >
                    <span>📲</span>
                    <span>Cobrar WhatsApp</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
};
