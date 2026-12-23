export type {
  ScheduleStatus,
  ScheduleCreateRequest,
  ScheduleUpdateRequest,
  ScheduleResponse,
  ScheduleListResponse,
  ScheduleConvertToWorkOrderResponse,
  ScheduleWhatsAppMessageResponse,
} from '../../api/schema';

export type ScheduleFilterTab = 'ALL' | 'SCHEDULED' | 'IN_ATTENDANCE' | 'COMPLETED';

export type ScheduleViewMode = 'DAY' | 'UPCOMING' | 'CALENDAR';

export interface ScheduleServicePreset {
  id: string;
  label: string;
  durationMinutes: number;
}
