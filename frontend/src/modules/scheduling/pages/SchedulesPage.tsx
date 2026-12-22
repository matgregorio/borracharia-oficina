import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ScheduleResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card, SkeletonCard, SystemIcon } from '../../../design-system';
import { getLocalISODate } from '../../../utils/format';
import { ScheduleCard } from '../components/ScheduleCard';
import { ScheduleConvertModal } from '../components/ScheduleConvertModal';
import type { ScheduleFilterTab, ScheduleViewMode } from '../types';

const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

function parseLocalISO(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDaysISO(baseISO: string, daysDelta: number): string {
  const date = parseLocalISO(baseISO);
  date.setDate(date.getDate() + daysDelta);
  return getLocalISODate(date);
}

function formatDDMM(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function formatDateGroupHeaderPT(isoDate: string, todayISO: string, tomorrowISO: string): string {
  const date = parseLocalISO(isoDate);
  const weekday = WEEKDAYS_SHORT_PT[date.getDay()];
  const ddmm = formatDDMM(isoDate);
  const currentYear = parseLocalISO(todayISO).getFullYear();
  const yearSuffix = date.getFullYear() !== currentYear ? `/${date.getFullYear()}` : '';

  if (isoDate === todayISO) {
    return `Hoje — ${weekday}, ${ddmm}`;
  }
  if (isoDate === tomorrowISO) {
    return `Amanhã — ${weekday}, ${ddmm}`;
  }
  return `${weekday}, ${ddmm}${yearSuffix}`;
}

function getMonthBounds(year: number, monthIndex: number): { startDate: string; endDate: string } {
  const firstDay = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0);
  return {
    startDate: getLocalISODate(firstDay),
    endDate: getLocalISODate(lastDay),
  };
}

function sortSchedulesChronologically(items: ScheduleResponse[]): ScheduleResponse[] {
  return [...items].sort((a, b) => {
    const dateCompare = (a.scheduled_date || '').localeCompare(b.scheduled_date || '');
    if (dateCompare !== 0) return dateCompare;
    return (a.scheduled_time || '').localeCompare(b.scheduled_time || '');
  });
}

function matchesStatusTab(schedule: ScheduleResponse, tab: ScheduleFilterTab): boolean {
  if (tab === 'SCHEDULED') {
    return schedule.status === 'SCHEDULED' || schedule.status === 'CONFIRMED';
  }
  if (tab === 'IN_ATTENDANCE') {
    return schedule.status === 'IN_ATTENDANCE';
  }
  if (tab === 'COMPLETED') {
    return schedule.status === 'COMPLETED';
  }
  return true;
}

export const SchedulesPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const isMotoUnit = activeUnit?.slug === 'mecanica_motos';
  const todayISO = getLocalISODate();
  const tomorrowISO = addDaysISO(todayISO, 1);

  const [viewMode, setViewMode] = useState<ScheduleViewMode>('DAY');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalISODate());
  const [calendarMonthDate, setCalendarMonthDate] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string>(() => getLocalISODate());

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
      let queryParams: { date?: string; start_date?: string; end_date?: string };

      if (viewMode === 'DAY') {
        queryParams = { date: selectedDate };
      } else if (viewMode === 'UPCOMING') {
        const start = getLocalISODate();
        const end = addDaysISO(start, 30);
        queryParams = { start_date: start, end_date: end };
      } else {
        const { startDate, endDate } = getMonthBounds(
          calendarMonthDate.year,
          calendarMonthDate.month
        );
        queryParams = { start_date: startDate, end_date: endDate };
      }

      const res = await apiClient.listSchedules(activeUnit.id, queryParams);
      setSchedules(sortSchedulesChronologically(res.items || []));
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
  }, [activeUnit, viewMode, selectedDate, calendarMonthDate.year, calendarMonthDate.month]);

  useEffect(() => {
    void fetchSchedules();
  }, [fetchSchedules]);

  // Navegação de datas rápida (Modo Dia)
  const handleShiftDate = (daysDelta: number) => {
    setSelectedDate((prev) => addDaysISO(prev, daysDelta));
  };

  const handleSetToday = () => {
    setSelectedDate(getLocalISODate());
  };

  const isToday = selectedDate === todayISO;

  // Navegação de meses (Modo Calendário)
  const handleShiftMonth = (monthDelta: number) => {
    setCalendarMonthDate((prev) => {
      const next = new Date(prev.year, prev.month + monthDelta, 1);
      const nextYear = next.getFullYear();
      const nextMonth = next.getMonth();
      const now = new Date();
      if (nextYear === now.getFullYear() && nextMonth === now.getMonth()) {
        setCalendarSelectedDate(getLocalISODate(now));
      } else {
        setCalendarSelectedDate(getLocalISODate(next));
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  const handleJumpCalendarToToday = () => {
    const now = new Date();
    setCalendarMonthDate({ year: now.getFullYear(), month: now.getMonth() });
    setCalendarSelectedDate(getLocalISODate(now));
  };

  // Mapa de agendamentos por data (usado no Calendário)
  const schedulesByDate = useMemo(() => {
    const map = new Map<string, ScheduleResponse[]>();
    for (const item of schedules) {
      const key = item.scheduled_date;
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.push(item);
      } else {
        map.set(key, [item]);
      }
    }
    return map;
  }, [schedules]);

  // Agendamentos base do recorte visível (no Calendário é o dia selecionado; nos demais é toda a lista carregada)
  const scopedSchedules = useMemo(() => {
    if (viewMode === 'CALENDAR') {
      return schedulesByDate.get(calendarSelectedDate) || [];
    }
    return schedules;
  }, [viewMode, schedules, schedulesByDate, calendarSelectedDate]);

  // Filtros de status
  const filteredSchedules = useMemo(() => {
    return scopedSchedules.filter((s) => matchesStatusTab(s, activeTab));
  }, [scopedSchedules, activeTab]);

  // Agrupamento por data no modo Futuros (30d)
  const upcomingGroupedByDate = useMemo(() => {
    if (viewMode !== 'UPCOMING') return [];
    const groups = new Map<string, ScheduleResponse[]>();
    for (const item of filteredSchedules) {
      const key = item.scheduled_date || todayISO;
      const list = groups.get(key);
      if (list) {
        list.push(item);
      } else {
        groups.set(key, [item]);
      }
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [viewMode, filteredSchedules, todayISO]);

  // Grade mensal do Calendário
  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonthDate;
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ isoDate: string; dayNumber: number } | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const isoDate = getLocalISODate(new Date(year, month, day));
      cells.push({ isoDate, dayNumber: day });
    }
    return cells;
  }, [calendarMonthDate]);

  const isViewingCurrentMonth =
    calendarMonthDate.year === parseLocalISO(todayISO).getFullYear() &&
    calendarMonthDate.month === parseLocalISO(todayISO).getMonth();

  const handleOpenNewSchedule = (targetDate?: string) => {
    if (targetDate) {
      navigate(`/agendamentos/novo?date=${targetDate}`);
      return;
    }
    if (viewMode === 'DAY' && selectedDate !== todayISO) {
      navigate(`/agendamentos/novo?date=${selectedDate}`);
      return;
    }
    if (viewMode === 'CALENDAR') {
      navigate(`/agendamentos/novo?date=${calendarSelectedDate}`);
      return;
    }
    navigate('/agendamentos/novo');
  };

  return (
    <AppShell
      title={isMotoUnit ? 'Agenda de Serviços de Moto' : 'Agenda de Serviços'}
      backTo="/"
      showBottomNav={true}
    >
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Contexto visual específico para Mecânica de Motos */}
        {isMotoUnit && (
          <div
            data-testid="schedule-unit-moto-badge"
            className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-unit-mecanica-light dark:bg-amber-500/15 px-3.5 py-2.5 text-unit-mecanica-dark dark:text-amber-200 shadow-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">
                <SystemIcon name="motorcycle" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-tight text-amber-950 dark:text-amber-100 truncate">
                  Agenda de Serviços de Moto
                </p>
                <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80 truncate">
                  Revisões, trocas de óleo, kit relação e manutenções futuras
                </p>
              </div>
            </div>
            <span className="hidden sm:inline-flex shrink-0 items-center rounded-md border border-amber-300/90 dark:border-amber-500/40 bg-surface-card/80 dark:bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
              Mecânica de Motos
            </span>
          </div>
        )}

        {/* Ação Rápida de Topo */}
        <div>
          <Button
            type="button"
            variant="primary"
            fullWidth
            data-testid="schedule-new-button"
            onClick={() => handleOpenNewSchedule()}
            className={`min-h-[48px] touch-manipulation ${
              isMotoUnit
                ? '!bg-amber-600 hover:!bg-amber-700 active:!bg-amber-800 !text-white !border-amber-700/20'
                : ''
            }`}
          >
            {isMotoUnit ? '+ Agendar Serviço de Moto' : '+ Agendar Horário'}
          </Button>
        </div>

        {/* Barra de Seleção de Visão (Dia | Futuros (30d) | Calendário) */}
        <div
          data-testid="schedule-view-mode"
          role="group"
          aria-label="Modo de visualização da agenda"
          className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-muted p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'DAY'}
            data-testid="schedule-view-day"
            onClick={() => setViewMode('DAY')}
            className={`min-h-[44px] touch-manipulation rounded-lg px-2 py-1.5 text-xs font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              viewMode === 'DAY'
                ? isMotoUnit
                  ? 'bg-surface-card text-amber-900 dark:text-amber-300 shadow-xs border border-amber-300/80 dark:border-amber-500/40'
                  : 'bg-surface-card text-ink-primary shadow-xs border border-border'
                : 'border border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Dia
          </button>

          <button
            type="button"
            aria-pressed={viewMode === 'UPCOMING'}
            data-testid="schedule-view-upcoming"
            onClick={() => setViewMode('UPCOMING')}
            className={`min-h-[44px] touch-manipulation rounded-lg px-1.5 py-1.5 text-xs font-bold tabular-nums transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              viewMode === 'UPCOMING'
                ? isMotoUnit
                  ? 'bg-surface-card text-amber-900 dark:text-amber-300 shadow-xs border border-amber-300/80 dark:border-amber-500/40'
                  : 'bg-surface-card text-ink-primary shadow-xs border border-border'
                : 'border border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Futuros (30d)
          </button>

          <button
            type="button"
            aria-pressed={viewMode === 'CALENDAR'}
            data-testid="schedule-view-calendar"
            onClick={() => setViewMode('CALENDAR')}
            className={`min-h-[44px] touch-manipulation rounded-lg px-2 py-1.5 text-xs font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              viewMode === 'CALENDAR'
                ? isMotoUnit
                  ? 'bg-surface-card text-amber-900 dark:text-amber-300 shadow-xs border border-amber-300/80 dark:border-amber-500/40'
                  : 'bg-surface-card text-ink-primary shadow-xs border border-border'
                : 'border border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Calendário
          </button>
        </div>

        {/* Controles específicos do Modo DIA */}
        {viewMode === 'DAY' && (
          <Card className="p-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="schedule-date-prev"
                onClick={() => handleShiftDate(-1)}
                className="min-h-[48px] touch-manipulation rounded-xl border border-border-strong bg-surface-card px-2 py-1 text-xs font-bold text-ink-primary hover:bg-surface-bg active:scale-[0.96] transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                ← Ontem
              </button>

              <button
                type="button"
                aria-pressed={isToday}
                data-testid="schedule-date-today"
                onClick={handleSetToday}
                className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  isToday
                    ? isMotoUnit
                      ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                      : 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                    : 'border-border-strong bg-surface-card text-ink-primary'
                }`}
              >
                Hoje {isToday ? '✓' : ''}
              </button>

              <button
                type="button"
                data-testid="schedule-date-next"
                onClick={() => handleShiftDate(1)}
                className="min-h-[48px] touch-manipulation rounded-xl border border-border-strong bg-surface-card px-2 py-1 text-xs font-bold text-ink-primary hover:bg-surface-bg active:scale-[0.96] transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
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
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-2 text-[16px] sm:text-sm text-center font-bold text-ink-primary tabular-nums dark:[color-scheme:dark] transition-tactile focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>
          </Card>
        )}

        {/* Cabeçalho informativo do Modo FUTUROS (30d) */}
        {viewMode === 'UPCOMING' && (
          <Card className="p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  isMotoUnit
                    ? 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-border bg-surface-muted text-ink-primary'
                }`}
              >
                <SystemIcon name="calendar" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink-primary tracking-tight">
                  Próximos 30 dias
                </p>
                <p className="text-xs text-ink-secondary tabular-nums">
                  De {formatDDMM(todayISO)} até {formatDDMM(addDaysISO(todayISO, 30))}
                </p>
              </div>
            </div>
            <span
              data-testid="schedule-upcoming-total"
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${
                isMotoUnit
                  ? 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                  : 'border-border bg-surface-muted text-ink-primary'
              }`}
            >
              {filteredSchedules.length}{' '}
              {filteredSchedules.length === 1 ? 'agendamento' : 'agendamentos'}
            </span>
          </Card>
        )}

        {/* Grade Mensal Interativa do Modo CALENDÁRIO */}
        {viewMode === 'CALENDAR' && (
          <Card className="p-3 sm:p-4 space-y-3" data-testid="schedule-calendar-panel">
            {/* Navegação de Mês */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Mês anterior"
                data-testid="schedule-calendar-prev-month"
                onClick={() => handleShiftMonth(-1)}
                className="min-h-[44px] min-w-[44px] touch-manipulation rounded-xl border border-border-strong bg-surface-card px-2.5 text-sm font-bold text-ink-primary hover:bg-surface-bg active:scale-[0.96] transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                ←
              </button>

              <div className="flex flex-col items-center text-center min-w-0">
                <h2
                  data-testid="schedule-calendar-month-label"
                  className="text-sm sm:text-base font-bold text-ink-primary tracking-tight tabular-nums truncate"
                >
                  {MONTHS_PT[calendarMonthDate.month]} {calendarMonthDate.year}
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-ink-secondary tabular-nums">
                  <span>
                    {schedules.length} {schedules.length === 1 ? 'serviço no mês' : 'serviços no mês'}
                  </span>
                  {!isViewingCurrentMonth && (
                    <button
                      type="button"
                      onClick={handleJumpCalendarToToday}
                      className="font-semibold text-brand-accent dark:text-blue-400 underline underline-offset-2 transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded"
                    >
                      Ir para hoje
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                aria-label="Próximo mês"
                data-testid="schedule-calendar-next-month"
                onClick={() => handleShiftMonth(1)}
                className="min-h-[44px] min-w-[44px] touch-manipulation rounded-xl border border-border-strong bg-surface-card px-2.5 text-sm font-bold text-ink-primary hover:bg-surface-bg active:scale-[0.96] transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                →
              </button>
            </div>

            {/* Cabeçalho dos dias da semana */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS_SHORT_PT.map((dayName) => (
                <div
                  key={dayName}
                  className="py-1 text-[11px] font-semibold uppercase tracking-wide text-ink-secondary"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Células dos dias */}
            <div
              className="grid grid-cols-7 gap-1"
              role="grid"
              aria-label={`Calendário de ${MONTHS_PT[calendarMonthDate.month]} de ${calendarMonthDate.year}`}
            >
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="min-h-[46px]" aria-hidden="true" />;
                }
                const dayItems = schedulesByDate.get(cell.isoDate) || [];
                const activeCount = dayItems.filter((s) => s.status !== 'CANCELED').length;
                const isSelectedDay = cell.isoDate === calendarSelectedDate;
                const isTodayCell = cell.isoDate === todayISO;
                const dotsCount = Math.min(activeCount, 3);

                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    data-testid={`schedule-calendar-day-${cell.isoDate}`}
                    aria-pressed={isSelectedDay}
                    aria-label={`${cell.dayNumber} de ${MONTHS_PT[calendarMonthDate.month]}, ${activeCount} ${
                      activeCount === 1 ? 'serviço agendado' : 'serviços agendados'
                    }`}
                    onClick={() => setCalendarSelectedDate(cell.isoDate)}
                    className={`relative flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-xs font-semibold tabular-nums touch-manipulation transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      isSelectedDay
                        ? isMotoUnit
                          ? 'border-amber-600 dark:border-amber-500 bg-amber-600 text-white shadow-xs'
                          : 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white shadow-xs'
                        : isTodayCell
                        ? isMotoUnit
                          ? 'border-amber-400 dark:border-amber-500/70 bg-amber-50 dark:bg-amber-500/15 text-amber-950 dark:text-amber-200 font-bold'
                          : 'border-brand-accent bg-unit-borracharia-light dark:bg-blue-500/15 text-brand-primary dark:text-blue-200 font-bold'
                        : activeCount > 0
                        ? 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted'
                        : 'border-transparent bg-surface-bg/60 dark:bg-surface-muted/40 text-ink-secondary hover:bg-surface-muted'
                    }`}
                  >
                    <span className="leading-none">{cell.dayNumber}</span>

                    {/* Indicadores visuais de agendamentos no dia */}
                    <span className="mt-1 flex h-2 items-center justify-center gap-0.5">
                      {dotsCount > 0 ? (
                        Array.from({ length: dotsCount }).map((_, dotIdx) => (
                          <span
                            key={dotIdx}
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelectedDay
                                ? 'bg-white'
                                : isMotoUnit
                                ? 'bg-amber-600 dark:bg-amber-400'
                                : 'bg-brand-accent dark:bg-blue-400'
                            }`}
                          />
                        ))
                      ) : (
                        <span className="h-1.5 w-1.5 opacity-0" aria-hidden="true" />
                      )}
                    </span>

                    {activeCount > 3 && (
                      <span
                        className={`absolute top-0.5 right-1 text-[9px] font-bold leading-none tabular-nums ${
                          isSelectedDay ? 'text-white/90' : 'text-ink-secondary'
                        }`}
                      >
                        {activeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Resumo do dia selecionado + CTA rápido */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink-primary">
                  {formatDateGroupHeaderPT(calendarSelectedDate, todayISO, tomorrowISO)}
                </p>
                <p className="text-[11px] text-ink-secondary tabular-nums">
                  {scopedSchedules.length}{' '}
                  {scopedSchedules.length === 1 ? 'serviço marcado' : 'serviços marcados'}
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                data-testid="schedule-calendar-new-for-date"
                onClick={() => handleOpenNewSchedule(calendarSelectedDate)}
                className={`min-h-[44px] px-3 text-xs touch-manipulation ${
                  isMotoUnit
                    ? '!border-amber-300 dark:!border-amber-500/40 !bg-amber-50 dark:!bg-amber-500/15 !text-amber-900 dark:!text-amber-200 hover:!bg-amber-100 dark:hover:!bg-amber-500/25'
                    : ''
                }`}
              >
                + Agendar para {formatDDMM(calendarSelectedDate)}
              </Button>
            </div>
          </Card>
        )}

        {/* Filtros em Abas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            aria-pressed={activeTab === 'ALL'}
            data-testid="schedule-filter-all"
            onClick={() => setActiveTab('ALL')}
            className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1.5 text-xs font-bold tabular-nums transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'ALL'
                ? isMotoUnit
                  ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                  : 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Todos ({scopedSchedules.length})
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'SCHEDULED'}
            data-testid="schedule-filter-scheduled"
            onClick={() => setActiveTab('SCHEDULED')}
            className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'SCHEDULED'
                ? 'border-blue-600 dark:border-blue-500 bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-200'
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
            className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'IN_ATTENDANCE'
                ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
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
            className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1.5 text-xs font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeTab === 'COMPLETED'
                ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            ✓ Concluídos
          </button>
        </div>

        {/* Lista de Agendamentos */}
        {viewMode === 'UPCOMING' ? (
          <div data-testid="schedule-list" className="space-y-4">
            {isLoading ? (
              <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : upcomingGroupedByDate.length === 0 ? (
              <Card className="p-8 text-center space-y-3" data-testid="schedule-empty-state">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface-muted text-ink-secondary">
                  <SystemIcon name={isMotoUnit ? 'motorcycle' : 'calendar'} className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-ink-primary tracking-tight">
                  Nenhum agendamento futuro nos próximos 30 dias
                </h3>
                <p className="text-sm text-ink-secondary">
                  {isMotoUnit
                    ? 'A agenda da oficina de motos está livre. Marque revisões e serviços futuros pelo botão acima.'
                    : 'A agenda dos próximos 30 dias está livre. Toque no botão acima para marcar um novo horário.'}
                </p>
              </Card>
            ) : (
              upcomingGroupedByDate.map(([dateKey, items]) => (
                <section
                  key={dateKey}
                  data-testid={`schedule-date-group-${dateKey}`}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-sm font-bold text-ink-primary tracking-tight truncate">
                        {formatDateGroupHeaderPT(dateKey, todayISO, tomorrowISO)}
                      </h3>
                      <span className="shrink-0 rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-bold text-ink-secondary tabular-nums">
                        {items.length} {items.length === 1 ? 'serviço' : 'serviços'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenNewSchedule(dateKey)}
                      className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold touch-manipulation transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                        isMotoUnit
                          ? 'text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                          : 'text-brand-accent dark:text-blue-400 hover:bg-surface-muted'
                      }`}
                    >
                      + Agendar
                    </button>
                  </div>

                  <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
                    {items.map((schedule) => (
                      <ScheduleCard
                        key={schedule.id}
                        schedule={schedule}
                        unitName={activeUnit?.name}
                        showDate={true}
                        onConvert={(s) => setScheduleToConvert(s)}
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        ) : (
          <div
            data-testid="schedule-list"
            className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
          >
            {isLoading ? (
              <>
                <SkeletonCard />
                <SkeletonCard />
              </>
            ) : filteredSchedules.length === 0 ? (
              <Card
                className="p-8 text-center space-y-3 sm:col-span-2 lg:col-span-3"
                data-testid="schedule-empty-state"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface-muted text-ink-secondary">
                  <SystemIcon name={isMotoUnit ? 'motorcycle' : 'calendar'} className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-ink-primary tracking-tight">
                  Nenhum agendamento para este dia
                </h3>
                <p className="text-sm text-ink-secondary">
                  {viewMode === 'CALENDAR'
                    ? `Nenhum serviço marcado para ${formatDDMM(calendarSelectedDate)}. Use o botão acima para agendar neste dia.`
                    : 'O pátio está livre. Toque no botão acima para marcar um novo horário.'}
                </p>
              </Card>
            ) : (
              filteredSchedules.map((schedule) => (
                <ScheduleCard
                  key={schedule.id}
                  schedule={schedule}
                  unitName={activeUnit?.name}
                  showDate={false}
                  onConvert={(s) => setScheduleToConvert(s)}
                />
              ))
            )}
          </div>
        )}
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
