export type {
  CashRegisterStatus,
  CashMovementType,
  OpenCashRegisterRequest,
  CashMovementResponse,
  CreateCashMovementRequest,
  CloseCashRegisterRequest,
  CashRegisterCloseResponse,
  CashRegisterResponse,
  PaginatedCashRegistersResponse,
} from '../../api/schema';

export interface CashRegisterFilterParams {
  start_date?: string;
  end_date?: string;
  page?: number;
  page_size?: number;
}
