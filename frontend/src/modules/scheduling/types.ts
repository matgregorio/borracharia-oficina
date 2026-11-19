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
