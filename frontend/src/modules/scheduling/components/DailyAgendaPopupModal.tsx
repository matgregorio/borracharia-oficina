import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import type { ScheduleResponse } from '../../../api/schema';
import { BottomSheetModal, Button, SystemIcon } from '../../../design-system';
import { useAuth } from '../../../core/auth/AuthContext';
import { useUnit } from '../../../core/units/UnitContext';
import { getLocalISODate, isAdminOrOwner } from '../../../utils/format';

const DAILY_AGENDA_HOUR = 7;

interface UnitScheduleGroup {
  unitId: string;
  unitName: string;
  unitSlug: string;
  items: ScheduleResponse[];
}

function getSeenStorageKey(todayISO: string): string {
  return `oficina_daily_agenda_seen_${todayISO}`;
}

function formatDateBRShort(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatTimeShort(t?: string | null): string {
  if (!t) return '--:--';
  return t.slice(0, 5);
}

/**
 * Abre automaticamente todo dia a partir das 07:00 com a lista dos serviços agendados do dia.
 * Também agenda disparo exato às 07:00 caso o app já esteja aberto antes desse horário.
 */
export const DailyAgendaPopupModal: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { activeUnit, units, isModuleEnabledForActiveUnit } = useUnit();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [groups, setGroups] = useState<UnitScheduleGroup[]>([]);
  const [todayISO, setTodayISO] = useState<string>(() => getLocalISODate());

  const loadTodaySchedules = useCallback(async () => {
    if (!activeUnit) return;
    const currentDate = getLocalISODate();
    setTodayISO(currentDate);
    setIsLoading(true);
    try {
      const targetUnits =
        isAdminOrOwner(user?.role) && units.length > 1
          ? units.filter((u) => u.is_active)
          : [activeUnit];

      const settled = await Promise.allSettled(
        targetUnits.map(async (u) => {
          const res = await apiClient.listSchedules(u.id, {
            date: currentDate,
            page_size: 50,
          });
          const activeItems = (res.items || [])
            .filter((s) => s.status !== 'CANCELED')
            .sort((a, b) => (a.scheduled_time || '').localeCompare(b.scheduled_time || ''));
          return {
            unitId: u.id,
            unitName: u.name,
            unitSlug: u.slug,
            items: activeItems,
          };
        })
      );

      const loaded: UnitScheduleGroup[] = [];
      for (const r of settled) {
        if (r.status === 'fulfilled') {
          loaded.push(r.value);
        }
      }
      setGroups(loaded);
    } catch {
      setGroups([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, units, user?.role]);

  const openAgendaNow = useCallback(() => {
    setIsOpen(true);
    void loadTodaySchedules();
  }, [loadTodaySchedules]);

  const handleClose = useCallback(() => {
    const currentDate = getLocalISODate();
    try {
      window.localStorage.setItem(getSeenStorageKey(currentDate), '1');
    } catch {
      // ignore storage errors
    }
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !activeUnit) return;
    if (!isModuleEnabledForActiveUnit('scheduling')) return;

    // Permite disparo explícito em qualquer horário via evento customizado ou query ?daily_agenda=1
    const onManualTrigger = () => {
      openAgendaNow();
    };
    window.addEventListener('oficina:open-daily-agenda', onManualTrigger);

    const params = new URLSearchParams(window.location.search);
    if (params.get('daily_agenda') === '1') {
      openAgendaNow();
      return () => {
        window.removeEventListener('oficina:open-daily-agenda', onManualTrigger);
      };
    }

    // Não interrompe suíte unitária Vitest ou sessões automatizadas (Playwright) sem gatilho explícito
    if (import.meta.env?.MODE === 'test' || navigator.webdriver) {
      return () => {
        window.removeEventListener('oficina:open-daily-agenda', onManualTrigger);
      };
    }

    const now = new Date();
    const currentISO = getLocalISODate(now);
    const alreadySeen = (() => {
      try {
        return window.localStorage.getItem(getSeenStorageKey(currentISO)) === '1';
      } catch {
        return false;
      }
    })();

    let timerId: number | null = null;

    if (now.getHours() >= DAILY_AGENDA_HOUR) {
      if (!alreadySeen) {
        openAgendaNow();
      } else {
        // Agenda próximo disparo para amanhã às 07:00:00
        const next7am = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + 1,
          DAILY_AGENDA_HOUR,
          0,
          0,
          0
        );
        const ms = Math.min(next7am.getTime() - now.getTime(), 2147483000);
        if (ms > 0) {
          timerId = window.setTimeout(() => {
            openAgendaNow();
          }, ms);
        }
      }
    } else {
      // Ainda não deu 07:00 hoje -> agenda disparo exato às 07:00:00
      const today7am = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        DAILY_AGENDA_HOUR,
        0,
        0,
        0
      );
      const ms = today7am.getTime() - now.getTime();
      if (ms > 0) {
        timerId = window.setTimeout(() => {
          openAgendaNow();
        }, ms);
      }
    }

    return () => {
      window.removeEventListener('oficina:open-daily-agenda', onManualTrigger);
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [isAuthenticated, activeUnit, isModuleEnabledForActiveUnit, openAgendaNow]);

  const totalCount = groups.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Agenda do Dia — ${formatDateBRShort(todayISO)}`}
      testId="daily-agenda-popup-modal"
      className="max-h-[90vh] max-h-[90dvh]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent/15 text-brand-accent">
              <SystemIcon name="scheduling" className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-primary">
                Bom dia! Resumo diário das 07:00
              </p>
              <p className="text-xs text-ink-secondary">
                {isLoading
                  ? 'Consultando serviços agendados de hoje...'
                  : totalCount === 0
                  ? 'Nenhum serviço agendado para hoje até o momento.'
                  : `${totalCount} serviço(s) agendado(s) para hoje.`}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-border bg-surface-card px-2.5 py-0.5 font-mono text-xs font-bold text-ink-primary tabular-nums">
            {totalCount}
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-2.5 py-2">
            <div className="h-16 rounded-xl bg-surface-muted animate-shimmer" />
            <div className="h-16 rounded-xl bg-surface-muted animate-shimmer" />
          </div>
        ) : totalCount === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted/40 p-6 text-center space-y-1.5">
            <p className="text-sm font-semibold text-ink-primary">
              Agenda livre hoje ({formatDateBRShort(todayISO)})
            </p>
            <p className="text-xs text-ink-secondary">
              Você pode abrir a agenda completa para programar novos serviços ou conferir próximos dias.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[48dvh] overflow-y-auto pr-0.5">
            {groups
              .filter((g) => g.items.length > 0)
              .map((group) => {
                const isMoto = group.unitSlug === 'mecanica_motos';
                return (
                  <div key={group.unitId} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isMoto ? 'bg-amber-500' : 'bg-blue-500'
                        }`}
                      />
                      <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                        {group.unitName} ({group.items.length})
                      </span>
                    </div>
                    <div className="space-y-2">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-border bg-surface-card p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-brand-accent tabular-nums">
                              {formatTimeShort(item.scheduled_time)}
                            </span>
                            {item.vehicle_plate && (
                              <span className="rounded bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-bold text-ink-primary">
                                {item.vehicle_plate}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-ink-primary leading-snug">
                            {item.service_description}
                          </p>
                          <p className="text-xs text-ink-secondary truncate">
                            {item.client_name}
                            {item.vehicle_model ? ` · ${item.vehicle_model}` : ''}
                          </p>
                          <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                                item.pickup_mode === 'WORKSHOP_PICKUP'
                                  ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200'
                                  : 'border-border bg-surface-muted text-ink-secondary'
                              }`}
                            >
                              {item.pickup_mode === 'WORKSHOP_PICKUP'
                                ? 'Oficina busca o veículo'
                                : 'Cliente leva à oficina'}
                            </span>
                            {item.pickup_mode === 'WORKSHOP_PICKUP' && item.pickup_address && (
                              <span className="text-[11px] text-amber-900 dark:text-amber-200 truncate">
                                {item.pickup_address}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <Button
            variant="primary"
            size="default"
            fullWidth
            data-testid="daily-agenda-open-full-button"
            onClick={() => {
              handleClose();
              navigate('/agendamentos');
            }}
          >
            Abrir Agenda Completa
          </Button>
          <Button
            variant="secondary"
            size="default"
            fullWidth
            data-testid="daily-agenda-dismiss-button"
            onClick={handleClose}
          >
            Fechar
          </Button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
