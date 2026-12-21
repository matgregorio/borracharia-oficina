import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ScheduleResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card, SkeletonCard } from '../../../design-system';
import { getLocalISODate } from '../../../utils/format';
import { ScheduleCard } from '../components/ScheduleCard';
import { ScheduleConvertModal } from '../components/ScheduleConvertModal';
import type { ScheduleFilterTab } from '../types';

export const SchedulesPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalISODate());
  const [activeTab, setActiveTab] = useState<ScheduleFilterTab>('ALL');
  const [schedules, setSchedules] = useState<ScheduleResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal de conversão em OS
  const [scheduleToConvert, setScheduleToConvert] = useState<ScheduleResponse | null>(null);

  const fetchSchedules = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.listSchedules(activeUnit.id, {
        date: selectedDate,
      });
      setSchedules(res.items || []);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Falha ao carregar agendamentos.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, selectedDate]);

  useEffect(() => {
    void fetchSchedules();
  }, [fetchSchedules]);

  // Navegação de datas rápida
  const handleShiftDate = (daysDelta: number) => {
    const current = new Date(`${selectedDate}T00:00:00`);
    current.setDate(current.getDate() + daysDelta);
    setSelectedDate(getLocalISODate(current));
  };

  const handleSetToday = () => {
    setSelectedDate(getLocalISODate());
  };

  const isToday = selectedDate === getLocalISODate();

  // Filtros de status
  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (activeTab === 'SCHEDULED') {
        return s.status === 'SCHEDULED' || s.status === 'CONFIRMED';
      }
      if (activeTab === 'IN_ATTENDANCE') {
        return s.status === 'IN_ATTENDANCE';
      }
      if (activeTab === 'COMPLETED') {
        return s.status === 'COMPLETED';
      }
      return true;
    });
  }, [schedules, activeTab]);

  return (
    <AppShell title="Agenda de Serviços" backTo="/" showBottomNav={true}>
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Ação Rápida de Topo */}
        <div>
          <Button
            type="button"
            variant="primary"
            fullWidth
            data-testid="schedule-new-button"
            onClick={() => navigate('/agendamentos/novo')}
            className="min-h-[48px]"
          >
            + Agendar Horário
          </Button>
        </div>

        {/* Navegação de Data Tátil */}
        <Card className="p-3 space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="schedule-date-prev"
              onClick={() => handleShiftDate(-1)}
              className="min-h-[48px] rounded-xl border border-border-strong bg-surface-card px-2 py-1 text-xs font-bold text-ink-primary hover:bg-surface-bg active:scale-95 transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              ← Ontem
            </button>

            <button
              type="button"
              aria-pressed={isToday}
              data-testid="schedule-date-today"
              onClick={handleSetToday}
              className={`min-h-[48px] rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                isToday
                  ? 'border-brand-primary bg-brand-light text-brand-primary'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              Hoje {isToday ? '✓' : ''}
            </button>

            <button
              type="button"
              data-testid="schedule-date-next"
              onClick={() => handleShiftDate(1)}
              className="min-h-[48px] rounded-xl border border-border-strong bg-surface-card px-2 py-1 text-xs font-bold text-ink-primary hover:bg-surface-bg active:scale-95 transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              Amanhã →
            </button>
          </div>

          <div>
            <input
              type="date"
              aria-label="Selecionar data da agenda"
              data-testid="schedule-date-picker-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-2 text-[16px] sm:text-sm text-center font-bold text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>
        </Card>

        {/* Filtros em Abas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            aria-pressed={activeTab === 'ALL'}
            data-testid="schedule-filter-all"
            onClick={() => setActiveTab('ALL')}
            className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'ALL'
                ? 'border-brand-primary bg-brand-light text-brand-primary'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Todos ({schedules.length})
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'SCHEDULED'}
            data-testid="schedule-filter-scheduled"
            onClick={() => setActiveTab('SCHEDULED')}
            className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'SCHEDULED'
                ? 'border-blue-600 bg-blue-50 text-blue-800'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Marcados
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'IN_ATTENDANCE'}
            data-testid="schedule-filter-in-attendance"
            onClick={() => setActiveTab('IN_ATTENDANCE')}
            className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'IN_ATTENDANCE'
                ? 'border-amber-600 bg-amber-50 text-amber-800'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            No Pátio
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'COMPLETED'}
            data-testid="schedule-filter-completed"
            onClick={() => setActiveTab('COMPLETED')}
            className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'COMPLETED'
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            ✓ Concluídos
          </button>
        </div>

        {/* Lista de Agendamentos */}
        <div data-testid="schedule-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
          {isLoading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : filteredSchedules.length === 0 ? (
            <Card className="p-8 text-center space-y-3 sm:col-span-2 lg:col-span-3" data-testid="schedule-empty-state">
              <span className="text-4xl" aria-hidden="true"></span>
              <h3 className="text-lg font-bold text-ink-primary">
                Nenhum agendamento para este dia
              </h3>
              <p className="text-sm text-ink-secondary">
                O pátio está livre. Toque no botão acima para marcar um novo horário.
              </p>
            </Card>
          ) : (
            filteredSchedules.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                unitName={activeUnit?.name}
                onConvert={(s) => setScheduleToConvert(s)}
              />
            ))
          )}
        </div>
      </div>

      {/* Modal de Conversão em OS */}
      <ScheduleConvertModal
        schedule={scheduleToConvert}
        isOpen={Boolean(scheduleToConvert)}
        onClose={() => setScheduleToConvert(null)}
        onSuccess={() => void fetchSchedules()}
      />
    </AppShell>
  );
};
