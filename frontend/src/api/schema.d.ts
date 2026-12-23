/**
 * Tipos TypeScript gerados a partir de docs/api/openapi.yaml (1.0.0-phase6).
 * Fonte da verdade: docs/api/openapi.yaml
 * Comando de regeneração: npm run generate:api-types
 */

export interface paths {
  '/api/v1/health': {
    get: operations['getHealth'];
  };
  '/api/v1/auth/config': {
    get: operations['getAuthConfig'];
  };
  '/api/v1/auth/login': {
    post: operations['login'];
  };
  '/api/v1/auth/google': {
    post: operations['googleLogin'];
  };
  '/api/v1/auth/refresh': {
    post: operations['refreshToken'];
  };
  '/api/v1/auth/logout': {
    post: operations['logout'];
  };
  '/api/v1/auth/me': {
    get: operations['getMe'];
  };
  '/api/v1/units': {
    get: operations['listUnits'];
  };
  '/api/v1/units/{unit_id}': {
    get: operations['getUnit'];
  };
  '/api/v1/units/{unit_id}/modules': {
    get: operations['listUnitModules'];
  };
  '/api/v1/units/{unit_id}/modules/{module_code}': {
    patch: operations['updateUnitModule'];
  };
  '/api/v1/users': {
    get: operations['listUsers'];
    post: operations['createUser'];
  };
  '/api/v1/users/{user_id}': {
    get: operations['getUser'];
    patch: operations['updateUser'];
  };
  '/api/v1/clients': {
    get: operations['listClients'];
    post: operations['createClient'];
  };
  '/api/v1/clients/{client_id}': {
    get: operations['getClient'];
    patch: operations['updateClient'];
  };
  '/api/v1/vehicles': {
    get: operations['listVehicles'];
    post: operations['createVehicle'];
  };
  '/api/v1/vehicles/{vehicle_id}': {
    get: operations['getVehicle'];
    patch: operations['updateVehicle'];
  };
  '/api/v1/payment-methods': {
    get: operations['listPaymentMethods'];
    post: operations['createPaymentMethod'];
  };
  '/api/v1/units/{unit_id}/inventory/products': {
    get: operations['listInventoryProducts'];
    post: operations['createInventoryProduct'];
  };
  '/api/v1/units/{unit_id}/inventory/products/{product_id}': {
    get: operations['getInventoryProduct'];
    patch: operations['updateInventoryProduct'];
  };
  '/api/v1/units/{unit_id}/inventory/purchases': {
    post: operations['createInventoryPurchase'];
  };
  '/api/v1/units/{unit_id}/inventory/adjustments': {
    post: operations['createInventoryAdjustment'];
  };
  '/api/v1/units/{unit_id}/inventory/movements': {
    get: operations['listInventoryMovements'];
  };
  '/api/v1/units/{unit_id}/inventory/suppliers': {
    get: operations['listInventorySuppliers'];
    post: operations['createInventorySupplier'];
  };
  '/api/v1/units/{unit_id}/inventory/suppliers/{supplier_id}': {
    patch: operations['updateInventorySupplier'];
  };
  '/api/v1/units/{unit_id}/inventory/alerts': {
    get: operations['getInventoryAlerts'];
  };
  '/api/v1/units/{unit_id}/work-orders': {
    get: operations['listWorkOrders'];
    post: operations['createWorkOrder'];
  };
  '/api/v1/units/{unit_id}/work-orders/{id}': {
    get: operations['getWorkOrder'];
    patch: operations['updateWorkOrder'];
  };
  '/api/v1/units/{unit_id}/work-orders/{id}/status': {
    post: operations['updateWorkOrderStatus'];
  };
  '/api/v1/units/{unit_id}/work-orders/{id}/items': {
    post: operations['addWorkOrderItem'];
  };
  '/api/v1/units/{unit_id}/work-orders/{id}/items/{item_id}': {
    delete: operations['removeWorkOrderItem'];
  };
  '/api/v1/units/{unit_id}/work-orders/{id}/checklist': {
    post: operations['saveWorkOrderChecklist'];
  };
  '/api/v1/units/{unit_id}/quotes': {
    get: operations['listQuotes'];
    post: operations['createQuote'];
  };
  '/api/v1/units/{unit_id}/quotes/{id}': {
    get: operations['getQuote'];
    patch: operations['updateQuote'];
  };
  '/api/v1/units/{unit_id}/quotes/{id}/convert-to-work-order': {
    post: operations['convertQuoteToWorkOrder'];
  };
  '/api/v1/units/{unit_id}/whatsapp/messages': {
    post: operations['generateWhatsAppMessage'];
  };
  '/api/v1/units/{unit_id}/cash-registers/open': {
    post: operations['openCashRegister'];
  };
  '/api/v1/units/{unit_id}/cash-registers/current': {
    get: operations['getCurrentCashRegister'];
  };
  '/api/v1/units/{unit_id}/cash-registers/movements': {
    post: operations['createCashMovement'];
  };
  '/api/v1/units/{unit_id}/cash-registers/close': {
    post: operations['closeCashRegister'];
  };
  '/api/v1/units/{unit_id}/cash-registers/history': {
    get: operations['getCashRegistersHistory'];
  };
  '/api/v1/units/{unit_id}/receivables': {
    get: operations['listReceivables'];
    post: operations['createReceivable'];
  };
  '/api/v1/units/{unit_id}/receivables/{id}': {
    get: operations['getReceivable'];
  };
  '/api/v1/units/{unit_id}/receivables/{id}/payments': {
    post: operations['createReceivablePayment'];
  };
  '/api/v1/units/{unit_id}/receipts/work-order/{id}': {
    get: operations['getWorkOrderReceipt'];
  };
  '/api/v1/units/{unit_id}/receipts/receivable-payment/{id}': {
    get: operations['getReceivablePaymentReceipt'];
  };
  '/api/v1/units/{unit_id}/reports/cash-summary': {
    get: operations['getCashSummaryReport'];
  };
  '/api/v1/units/{unit_id}/reports/dre': {
    get: operations['getDreReport'];
  };
  '/api/v1/units/{unit_id}/reports/receivables': {
    get: operations['getReceivablesReport'];
  };
  '/api/v1/units/{unit_id}/schedules': {
    get: operations['listSchedules'];
    post: operations['createSchedule'];
  };
  '/api/v1/units/{unit_id}/schedules/{id}': {
    get: operations['getSchedule'];
    patch: operations['updateSchedule'];
  };
  '/api/v1/units/{unit_id}/schedules/{id}/convert-to-work-order': {
    post: operations['convertScheduleToWorkOrder'];
  };
  '/api/v1/units/{unit_id}/schedules/{id}/whatsapp-message': {
    get: operations['getScheduleWhatsAppMessage'];
  };
  '/api/v1/units/{unit_id}/fiscal/config': {
    get: operations['getFiscalUnitConfig'];
    put: operations['updateFiscalUnitConfig'];
  };
  '/api/v1/units/{unit_id}/fiscal/config/certificate': {
    post: operations['uploadFiscalCertificate'];
  };
  '/api/v1/units/{unit_id}/fiscal/config/environment': {
    post: operations['updateFiscalEnvironment'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents': {
    get: operations['listFiscalDocuments'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents/{id}': {
    get: operations['getFiscalDocument'];
  };
  '/api/v1/units/{unit_id}/fiscal/work-orders/{work_order_id}/emit': {
    post: operations['emitFiscalDocument'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents/{id}/retry': {
    post: operations['retryFiscalDocument'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents/{id}/refresh-status': {
    post: operations['refreshFiscalDocumentStatus'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents/{id}/cancel': {
    post: operations['cancelFiscalDocument'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents/{id}/xml': {
    get: operations['downloadFiscalDocumentXml'];
  };
  '/api/v1/units/{unit_id}/fiscal/documents/{id}/pdf': {
    get: operations['downloadFiscalDocumentPdf'];
  };
}

export interface components {
  schemas: {
    UserRole: 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';
    VehicleType: 'CAR' | 'MOTORCYCLE' | 'TRUCK_BUS' | 'TRACTOR_AGRI';
    FieldError: {
      field: string;
      message: string;
    };
    ErrorResponse: {
      code: string;
      message: string;
      field_errors?: components['schemas']['FieldError'][] | null;
    };
    HealthResponse: {
      status: string;
      database: string;
    };
    LoginRequest: {
      username: string;
      password: string;
    };
    GoogleLoginRequest: {
      credential: string;
    };
    AuthConfigResponse: {
      google_client_id?: string | null;
      google_only: boolean;
    };
    RefreshRequest: {
      refresh_token: string;
    };
    LogoutRequest: {
      refresh_token: string;
    };
    UserProfile: {
      id: string;
      username: string;
      email?: string | null;
      avatar_url?: string | null;
      full_name: string;
      role: components['schemas']['UserRole'];
      unit_id?: string | null;
      is_active: boolean;
    };
    TokenResponse: {
      access_token: string;
      refresh_token: string;
      token_type: string;
      expires_in: number;
      user: components['schemas']['UserProfile'];
    };
    UnitResponse: {
      id: string;
      slug: 'borracharia' | 'mecanica_motos';
      name: string;
      phone?: string | null;
      address?: string | null;
      is_active: boolean;
    };
    UnitModuleResponse: {
      module_code: string;
      name: string;
      description: string;
      phase: number;
      is_enabled: boolean;
      depends_on: string[];
      active_dependents: string[];
      owner_only: boolean;
    };
    UnitModuleUpdateRequest: {
      is_enabled: boolean;
    };
    UserResponse: {
      id: string;
      username: string;
      email?: string | null;
      avatar_url?: string | null;
      full_name: string;
      role: components['schemas']['UserRole'];
      unit_id?: string | null;
      is_active: boolean;
      created_at: string;
    };
    UserCreateRequest: {
      username?: string | null;
      email?: string | null;
      full_name: string;
      password?: string | null;
      role: components['schemas']['UserRole'];
      unit_id?: string | null;
      is_active?: boolean;
    };
    UserUpdateRequest: {
      email?: string | null;
      full_name?: string;
      password?: string;
      role?: components['schemas']['UserRole'];
      unit_id?: string | null;
      is_active?: boolean;
    };
    ClientResponse: {
      id: string;
      full_name: string;
      nickname?: string | null;
      phone: string;
      cpf_cnpj?: string | null;
      notes?: string | null;
      credit_limit?: string | null;
      is_active: boolean;
      vehicles_count: number;
      created_at: string;
    };
    ClientDetailResponse: components['schemas']['ClientResponse'] & {
      vehicles: components['schemas']['VehicleResponse'][];
    };
    ClientCreateRequest: {
      full_name: string;
      nickname?: string | null;
      phone: string;
      cpf_cnpj?: string | null;
      notes?: string | null;
      credit_limit?: string;
    };
    ClientUpdateRequest: {
      full_name?: string;
      nickname?: string | null;
      phone?: string;
      cpf_cnpj?: string | null;
      notes?: string | null;
      credit_limit?: string;
      is_active?: boolean;
    };
    PaginatedClientsResponse: {
      items: components['schemas']['ClientResponse'][];
      total: number;
      page: number;
      page_size: number;
    };
    VehicleResponse: {
      id: string;
      client_id: string;
      client_name: string;
      license_plate: string;
      vehicle_type: components['schemas']['VehicleType'];
      brand: string;
      model: string;
      year?: number | null;
      color?: string | null;
      notes?: string | null;
      is_active: boolean;
      created_at: string;
    };
    VehicleCreateRequest: {
      client_id: string;
      license_plate: string;
      vehicle_type: components['schemas']['VehicleType'];
      brand: string;
      model: string;
      year?: number | null;
      color?: string | null;
      notes?: string | null;
    };
    VehicleUpdateRequest: {
      client_id?: string;
      license_plate?: string;
      vehicle_type?: components['schemas']['VehicleType'];
      brand?: string;
      model?: string;
      year?: number | null;
      color?: string | null;
      notes?: string | null;
      is_active?: boolean;
    };
    PaginatedVehiclesResponse: {
      items: components['schemas']['VehicleResponse'][];
      total: number;
      page: number;
      page_size: number;
    };
    PaymentMethodResponse: {
      id: string;
      code: string;
      name: string;
      is_active: boolean;
    };
    PaymentMethodCreateRequest: {
      code: string;
      name: string;
    };
    ProductCategory: 'TIRE' | 'PART' | 'ACCESSORY' | 'FLUID' | 'OTHER';
    TireCondition: 'NEW' | 'USED';
    StockMovementType: 'PURCHASE_ENTRY' | 'MANUAL_ADJUSTMENT' | 'WORK_ORDER_OUT' | 'WORK_ORDER_REVERSAL';

    SupplierResponse: {
      id: string;
      unit_id: string;
      name: string;
      phone: string | null;
      cpf_cnpj: string | null;
      notes: string | null;
      is_active: boolean;
      created_at: string;
    };
    SupplierCreateRequest: {
      name: string;
      phone?: string | null;
      cpf_cnpj?: string | null;
      notes?: string | null;
    };
    SupplierUpdateRequest: {
      name?: string;
      phone?: string | null;
      cpf_cnpj?: string | null;
      notes?: string | null;
      is_active?: boolean;
    };

    MotorcycleCompatibilityItem: {
      brand: string;
      model: string;
      year_start?: number | null;
      year_end?: number | null;
    };

    ProductEmployeeResponse: {
      id: string;
      unit_id: string;
      sku: string | null;
      name: string;
      category: components['schemas']['ProductCategory'];
      is_tire: boolean;
      tire_measure: string | null;
      tire_brand: string | null;
      tire_model: string | null;
      tire_condition: components['schemas']['TireCondition'] | null;
      sale_price: string;
      stock_quantity: number;
      min_stock_quantity: number;
      is_low_stock: boolean;
      supplier_id: string | null;
      supplier_name: string | null;
      location: string | null;
      unit_measure: string;
      ncm: string | null;
      cfop: string | null;
      cest: string | null;
      photo_url?: string | null;
      compatible_motorcycles?: components['schemas']['MotorcycleCompatibilityItem'][];
      is_active: boolean;
      created_at: string;
    };

    ProductOwnerResponse: components['schemas']['ProductEmployeeResponse'] & {
      cost_price: string;
      margin_amount: string;
      margin_percent: string;
    };

    ProductResponse: components['schemas']['ProductOwnerResponse'] | components['schemas']['ProductEmployeeResponse'];

    ProductCreateRequest: {
      sku?: string | null;
      name: string;
      category: components['schemas']['ProductCategory'];
      is_tire?: boolean;
      tire_measure?: string | null;
      tire_brand?: string | null;
      tire_model?: string | null;
      tire_condition?: components['schemas']['TireCondition'] | null;
      cost_price?: string;
      sale_price: string;
      initial_stock?: number;
      min_stock_quantity?: number;
      supplier_id?: string | null;
      location?: string | null;
      unit_measure?: string;
      ncm?: string | null;
      cfop?: string | null;
      cest?: string | null;
      photo_url?: string | null;
      compatible_motorcycles?: components['schemas']['MotorcycleCompatibilityItem'][];
    };

    ProductUpdateRequest: {
      sku?: string | null;
      name?: string;
      category?: components['schemas']['ProductCategory'];
      is_tire?: boolean;
      tire_measure?: string | null;
      tire_brand?: string | null;
      tire_model?: string | null;
      tire_condition?: components['schemas']['TireCondition'] | null;
      cost_price?: string;
      sale_price?: string;
      min_stock_quantity?: number;
      supplier_id?: string | null;
      location?: string | null;
      unit_measure?: string;
      ncm?: string | null;
      cfop?: string | null;
      cest?: string | null;
      photo_url?: string | null;
      compatible_motorcycles?: components['schemas']['MotorcycleCompatibilityItem'][];
      is_active?: boolean;
    };

    PaginatedProductsResponse: {
      items: components['schemas']['ProductResponse'][];
      total: number;
      page: number;
      page_size: number;
    };

    PurchaseEntryRequest: {
      product_id: string;
      quantity: number;
      unit_cost: string;
      update_product_cost?: boolean;
      supplier_id?: string | null;
      invoice_number?: string | null;
      notes?: string | null;
    };

    StockAdjustmentRequest: {
      product_id: string;
      quantity_delta?: number | null;
      new_quantity?: number | null;
      reason: string;
    };

    StockMovementEmployeeResponse: {
      id: string;
      unit_id: string;
      product_id: string;
      product_name: string;
      movement_type: components['schemas']['StockMovementType'];
      quantity_delta: number;
      previous_quantity: number;
      new_quantity: number;
      supplier_id: string | null;
      supplier_name: string | null;
      invoice_number: string | null;
      reason: string;
      reference_type: string | null;
      reference_id: string | null;
      created_by_name: string;
      created_at: string;
    };

    StockMovementOwnerResponse: components['schemas']['StockMovementEmployeeResponse'] & {
      unit_cost?: string | null;
    };

    StockMovementResponse: components['schemas']['StockMovementOwnerResponse'] | components['schemas']['StockMovementEmployeeResponse'];

    PaginatedStockMovementsResponse: {
      items: components['schemas']['StockMovementResponse'][];
      total: number;
      page: number;
      page_size: number;
    };

    InventoryAlertsResponse: {
      low_stock_count: number;
      out_of_stock_count: number;
      items: components['schemas']['ProductResponse'][];
    };

    ProductPriceHistoryResponse: {
      id: string;
      unit_id: string;
      product_id: string;
      previous_cost_price: string | null;
      new_cost_price: string;
      previous_sale_price: string | null;
      new_sale_price: string;
      reason: string | null;
      created_by: string;
      created_at: string;
    };

    AiPurchaseForecastItem: {
      product_id?: string | null;
      product_name: string;
      category: string;
      current_stock: number;
      min_stock: number;
      suggested_qty: number;
      estimated_unit_cost: number;
      estimated_total_cost: number;
      urgency: 'HIGH' | 'MEDIUM' | 'LOW';
      reason: string;
    };

    AiPurchaseForecastResponse: {
      summary: string;
      items: components['schemas']['AiPurchaseForecastItem'][];
      total_estimated_cost: number;
      provider: 'gemini' | 'local_nlp';
      generated_at: string;
    };

    TopReportItem: {
      name: string;
      count: number;
      total: string;
    };

    WorkOrderStatus: 'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'WAITING_PARTS' | 'COMPLETED' | 'CANCELED';
    WorkOrderItemType: 'SERVICE' | 'PRODUCT';
    QuoteStatus: 'DRAFT' | 'OPEN' | 'APPROVED' | 'REJECTED' | 'CONVERTED';
    FuelLevel: 'EMPTY' | 'ONE_QUARTER' | 'HALF' | 'THREE_QUARTERS' | 'FULL';
    WhatsAppMessageType: 'QUOTE_SEND' | 'WORK_ORDER_STATUS' | 'WORK_ORDER_READY';

    WorkOrderChecklistResponse: {
      id: string;
      work_order_id: string;
      fuel_level?: components['schemas']['FuelLevel'] | null;
      odometer?: number | null;
      notes?: string | null;
      damage_photos?: string[];
      created_at: string;
    };

    WorkOrderChecklistSaveRequest: {
      fuel_level?: components['schemas']['FuelLevel'];
      odometer?: number;
      notes?: string;
      damage_photos?: string[];
    };

    WorkOrderItemEmployeeResponse: {
      id: string;
      work_order_id: string;
      item_type: components['schemas']['WorkOrderItemType'];
      product_id?: string | null;
      service_code?: string | null;
      name: string;
      quantity: number;
      unit_price: string;
      total_price: string;
      created_at: string;
    };

    WorkOrderItemOwnerResponse: components['schemas']['WorkOrderItemEmployeeResponse'] & {
      cost_price?: string | null;
    };

    WorkOrderItemResponse: components['schemas']['WorkOrderItemOwnerResponse'] | components['schemas']['WorkOrderItemEmployeeResponse'];

    WorkOrderEmployeeResponse: {
      id: string;
      unit_id: string;
      number: number;
      client_id: string;
      client_name: string;
      client_phone?: string | null;
      vehicle_id: string;
      vehicle_plate: string;
      vehicle_model?: string | null;
      status: components['schemas']['WorkOrderStatus'];
      description: string;
      internal_notes?: string | null;
      subtotal_services: string;
      subtotal_products: string;
      discount: string;
      total_amount: string;
      opened_at: string;
      completed_at?: string | null;
      warranty_days?: number | null;
      warranty_expires_at?: string | null;
      next_revision_days?: number | null;
      next_revision_date?: string | null;
      next_revision_note?: string | null;
      created_by: string;
      assigned_to?: string | null;
      created_at: string;
      items: components['schemas']['WorkOrderItemEmployeeResponse'][];
      checklist?: components['schemas']['WorkOrderChecklistResponse'] | null;
    };

    WorkOrderOwnerResponse: components['schemas']['WorkOrderEmployeeResponse'] & {
      total_cost?: string;
      total_profit?: string;
      margin_percent?: string;
      items: components['schemas']['WorkOrderItemOwnerResponse'][];
    };

    WorkOrderResponse: components['schemas']['WorkOrderOwnerResponse'] | components['schemas']['WorkOrderEmployeeResponse'];

    WorkOrderCreateRequest: {
      client_id: string;
      vehicle_id: string;
      description: string;
      internal_notes?: string | null;
      assigned_to?: string | null;
    };

    WorkOrderUpdateRequest: {
      description?: string;
      internal_notes?: string | null;
      assigned_to?: string | null;
      discount?: string;
      warranty_days?: number | null;
      next_revision_days?: number | null;
      next_revision_note?: string | null;
    };

    WorkOrderStatusUpdateRequest: {
      status: components['schemas']['WorkOrderStatus'];
      cancellation_reason?: string | null;
      warranty_days?: number | null;
      next_revision_days?: number | null;
      next_revision_note?: string | null;
    };

    WorkOrderItemCreateRequest: {
      item_type: components['schemas']['WorkOrderItemType'];
      product_id?: string | null;
      service_code?: string | null;
      name: string;
      quantity: number;
      unit_price: string;
    };

    PaginatedWorkOrdersResponse: {
      items: components['schemas']['WorkOrderResponse'][];
      total: number;
      page: number;
      page_size: number;
    };

    QuoteItemResponse: {
      id: string;
      quote_id: string;
      item_type: components['schemas']['WorkOrderItemType'];
      product_id?: string | null;
      name: string;
      quantity: number;
      unit_price: string;
      total_price: string;
    };

    QuoteResponse: {
      id: string;
      unit_id: string;
      number: number;
      client_id: string;
      client_name: string;
      client_phone?: string | null;
      vehicle_id: string;
      vehicle_plate: string;
      vehicle_model?: string | null;
      status: components['schemas']['QuoteStatus'];
      description: string;
      subtotal_services: string;
      subtotal_products: string;
      discount: string;
      total_amount: string;
      valid_until?: string | null;
      converted_work_order_id?: string | null;
      created_at: string;
      items: components['schemas']['QuoteItemResponse'][];
    };

    QuoteCreateRequest: {
      client_id: string;
      vehicle_id: string;
      description: string;
      valid_until?: string | null;
      discount?: string;
      items?: {
        item_type: components['schemas']['WorkOrderItemType'];
        product_id?: string | null;
        name: string;
        quantity: number;
        unit_price: string;
      }[];
    };

    QuoteUpdateRequest: {
      description?: string;
      status?: components['schemas']['QuoteStatus'];
      valid_until?: string | null;
      discount?: string;
    };

    PaginatedQuotesResponse: {
      items: components['schemas']['QuoteResponse'][];
      total: number;
      page: number;
      page_size: number;
    };

    WhatsAppGenerateRequest: {
      message_type: components['schemas']['WhatsAppMessageType'];
      reference_type: 'QUOTE' | 'WORK_ORDER';
      reference_id: string;
    };

    WhatsAppMessageResponse: {
      id: string;
      unit_id: string;
      client_id: string;
      phone: string;
      message_type: components['schemas']['WhatsAppMessageType'];
      reference_type: 'QUOTE' | 'WORK_ORDER';
      reference_id: string;
      content: string;
      whatsapp_url: string;
      created_at: string;
    };
    CashRegisterStatus: 'OPEN' | 'CLOSED';
    CashMovementType: 'INFLOW' | 'OUTFLOW';
    OpenCashRegisterRequest: {
      initial_balance: number;
      notes?: string | null;
    };
    CashMovementResponse: {
      id: string;
      cash_register_id: string;
      type: components['schemas']['CashMovementType'];
      amount: number;
      payment_method: string;
      category: string;
      description?: string | null;
      reference_type?: string | null;
      reference_id?: string | null;
      user_id: string;
      created_at: string;
    };
    CreateCashMovementRequest: {
      type: components['schemas']['CashMovementType'];
      amount: number;
      payment_method: string;
      category: string;
      description?: string | null;
    };
    CloseCashRegisterRequest: {
      counted_cash: number;
      counted_pix?: number | null;
      counted_cards?: number | null;
      notes?: string | null;
    };
    CashRegisterCloseResponse: {
      cash_register: components['schemas']['CashRegisterResponse'];
      expected_balance: number;
      counted_cash: number;
      difference: number;
      status: 'EXACT' | 'SHORTAGE' | 'SURPLUS';
    };
    CashRegisterResponse: {
      id: string;
      unit_id: string;
      user_id: string;
      opened_at: string;
      closed_at?: string | null;
      initial_balance: number;
      current_balance: number;
      total_inflows: number;
      total_outflows: number;
      status: components['schemas']['CashRegisterStatus'];
      notes?: string | null;
      movements?: components['schemas']['CashMovementResponse'][];
    };
    PaginatedCashRegistersResponse: {
      items: components['schemas']['CashRegisterResponse'][];
      total: number;
      page: number;
      page_size: number;
    };

    ReceivableStatus: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
    CreateReceivableRequest: {
      client_id?: string | null;
      customer_name?: string | null;
      customer_phone?: string | null;
      amount: number;
      due_date: string;
      description: string;
      work_order_id?: string | null;
    };
    ReceivablePaymentResponse: {
      id: string;
      receivable_id: string;
      amount: number;
      payment_method: string;
      notes?: string | null;
      user_id: string;
      created_at: string;
    };
    ReceivableResponse: {
      id: string;
      unit_id: string;
      client_id: string | null;
      client_name: string;
      client_phone?: string | null;
      original_amount: number;
      current_balance: number;
      status: components['schemas']['ReceivableStatus'];
      due_date: string;
      description?: string | null;
      work_order_id?: string | null;
      created_at: string;
      payments?: components['schemas']['ReceivablePaymentResponse'][];
    };
    CreateReceivablePaymentRequest: {
      amount: number;
      payment_method: string;
      notes?: string | null;
    };
    PaginatedReceivablesResponse: {
      items: components['schemas']['ReceivableResponse'][];
      total: number;
      page: number;
      page_size: number;
      total_debt: number;
    };

    WorkOrderReceiptResponse: {
      work_order_id: string;
      order_number: string;
      unit_name: string;
      unit_cnpj?: string | null;
      unit_phone?: string | null;
      client_name: string;
      client_phone?: string | null;
      vehicle_plate: string;
      vehicle_model?: string | null;
      items: {
        name: string;
        quantity: number;
        unit_price: number;
        total_price: number;
      }[];
      total_amount: number;
      payment_method: string;
      completed_at: string;
      warranty_days?: number | null;
      warranty_expires_at?: string | null;
      next_revision_date?: string | null;
      next_revision_note?: string | null;
      receipt_url?: string | null;
    };
    ReceivablePaymentReceiptResponse: {
      payment_id: string;
      receivable_id: string;
      unit_name: string;
      client_name: string;
      amount_paid: number;
      remaining_balance: number;
      payment_method: string;
      paid_at: string;
    };

    CashSummaryReportResponse: {
      start_date?: string | null;
      end_date?: string | null;
      total_inflows: number;
      total_outflows: number;
      net_balance: number;
      by_payment_method: Record<string, number>;
      by_category: Record<string, number>;
    };
    DreReportResponse: {
      start_date?: string | null;
      end_date?: string | null;
      gross_revenue: number;
      parts_cost: number;
      gross_margin: number;
      gross_margin_percent: number;
      operating_expenses: number;
      net_profit: number;
      net_margin_percent: number;
      top_services?: components['schemas']['TopReportItem'][];
      top_products?: components['schemas']['TopReportItem'][];
    };
    ReceivablesReportResponse: {
      total_receivable: number;
      overdue_amount: number;
      overdue_count: number;
      clients_summary: {
        client_id: string | null;
        client_name: string;
        total_debt: number;
        overdue_debt: number;
        oldest_due_date: string;
      }[];
    };

    ScheduleStatus: 'SCHEDULED' | 'CONFIRMED' | 'IN_ATTENDANCE' | 'COMPLETED' | 'CANCELED' | 'NO_SHOW';
    SchedulePickupMode: 'CLIENT_BRINGS' | 'WORKSHOP_PICKUP';
    ScheduleCreateRequest: {
      client_id: string;
      vehicle_id?: string | null;
      scheduled_date: string;
      scheduled_time: string;
      estimated_duration_minutes?: number;
      service_description: string;
      notes?: string | null;
      pickup_mode?: components['schemas']['SchedulePickupMode'];
      pickup_address?: string | null;
    };
    ScheduleUpdateRequest: {
      scheduled_date?: string;
      scheduled_time?: string;
      estimated_duration_minutes?: number;
      service_description?: string;
      notes?: string | null;
      pickup_mode?: components['schemas']['SchedulePickupMode'];
      pickup_address?: string | null;
      status?: components['schemas']['ScheduleStatus'];
    };
    ScheduleResponse: {
      id: string;
      unit_id: string;
      client_id: string;
      client_name: string;
      client_phone?: string | null;
      vehicle_id?: string | null;
      vehicle_plate?: string | null;
      vehicle_model?: string | null;
      scheduled_date: string;
      scheduled_time: string;
      estimated_duration_minutes: number;
      service_description: string;
      notes?: string | null;
      pickup_mode?: components['schemas']['SchedulePickupMode'];
      pickup_address?: string | null;
      status: components['schemas']['ScheduleStatus'];
      work_order_id?: string | null;
      work_order_number?: number | null;
      created_by: string;
      created_at: string;
      updated_at?: string;
    };
    ScheduleListResponse: {
      items: components['schemas']['ScheduleResponse'][];
      total: number;
    };
    ScheduleConvertToWorkOrderResponse: {
      schedule_id: string;
      work_order_id: string;
      work_order_number: number;
      message: string;
    };
    ScheduleWhatsAppMessageResponse: {
      schedule_id: string;
      phone: string;
      content: string;
      whatsapp_url: string;
    };

    FiscalTaxRegime: 'SIMPLES_NACIONAL' | 'SIMPLES_EXCESSO' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL' | 'MEI';
    FiscalEnvironment: 'HOMOLOGATION' | 'PRODUCTION';
    FiscalDocumentType: 'NFSE' | 'NFCE' | 'NFE';
    FiscalDocumentStatus: 'PENDING' | 'PROCESSING' | 'AUTHORIZED' | 'REJECTED' | 'CANCELED' | 'ERROR';
    FiscalAttemptOperation: 'EMIT' | 'RETRY' | 'STATUS_CHECK' | 'CANCEL';
    FiscalAttemptStatus: 'SUCCESS' | 'PROCESSING' | 'REJECTED' | 'ERROR';
    FiscalIeIndicator: '1' | '2' | '9';
    FiscalSimulationMode: 'AUTHORIZE' | 'REJECT' | 'ASYNC_DELAY';

    FiscalUnitConfigResponse: {
      id?: string | null;
      unit_id: string;
      cnpj?: string | null;
      legal_name?: string | null;
      trade_name?: string | null;
      state_registration?: string | null;
      municipal_registration?: string | null;
      cnae_main?: string | null;
      tax_regime?: components['schemas']['FiscalTaxRegime'] | null;
      cep?: string | null;
      street?: string | null;
      address_number?: string | null;
      complement?: string | null;
      neighborhood?: string | null;
      city?: string | null;
      city_ibge_code?: string | null;
      state?: string | null;
      phone?: string | null;
      email?: string | null;
      environment: components['schemas']['FiscalEnvironment'];
      production_confirmed_at?: string | null;
      production_confirmed_by?: string | null;
      provider_name: string;
      provider_account_id?: string | null;
      has_provider_credentials: boolean;
      csc_id?: string | null;
      has_csc: boolean;
      has_certificate: boolean;
      has_certificate_password: boolean;
      certificate_filename?: string | null;
      certificate_subject?: string | null;
      certificate_expires_at?: string | null;
      certificate_uploaded_at?: string | null;
      nfse_enabled: boolean;
      nfse_series: string;
      nfse_next_number: number;
      nfce_enabled: boolean;
      nfce_series: string;
      nfce_next_number: number;
      nfe_enabled: boolean;
      nfe_series: string;
      nfe_next_number: number;
      default_service_code?: string | null;
      default_iss_rate?: string | null;
      default_ncm?: string | null;
      default_cfop_product?: string | null;
      default_csosn?: string | null;
      is_complete: boolean;
      missing_fields: string[];
      updated_at?: string | null;
    };

    FiscalUnitConfigUpdateRequest: {
      cnpj?: string | null;
      legal_name?: string | null;
      trade_name?: string | null;
      state_registration?: string | null;
      municipal_registration?: string | null;
      cnae_main?: string | null;
      tax_regime?: components['schemas']['FiscalTaxRegime'] | null;
      cep?: string | null;
      street?: string | null;
      address_number?: string | null;
      complement?: string | null;
      neighborhood?: string | null;
      city?: string | null;
      city_ibge_code?: string | null;
      state?: string | null;
      phone?: string | null;
      email?: string | null;
      provider_account_id?: string | null;
      provider_api_key?: string | null;
      provider_api_secret?: string | null;
      csc_id?: string | null;
      csc_token?: string | null;
      nfse_enabled?: boolean;
      nfse_series?: string;
      nfse_next_number?: number;
      nfce_enabled?: boolean;
      nfce_series?: string;
      nfce_next_number?: number;
      nfe_enabled?: boolean;
      nfe_series?: string;
      nfe_next_number?: number;
      default_service_code?: string | null;
      default_iss_rate?: string | null;
      default_ncm?: string | null;
      default_cfop_product?: string | null;
      default_csosn?: string | null;
    };

    FiscalEnvironmentUpdateRequest: {
      environment: components['schemas']['FiscalEnvironment'];
      confirm_production?: boolean;
      confirmation_phrase?: string | null;
    };

    FiscalRecipientOverride: {
      full_name?: string | null;
      cpf_cnpj?: string | null;
      ie_indicator?: components['schemas']['FiscalIeIndicator'] | null;
      cep?: string | null;
      street?: string | null;
      number?: string | null;
      complement?: string | null;
      neighborhood?: string | null;
      city?: string | null;
      city_ibge_code?: string | null;
      state?: string | null;
    };

    FiscalEmitRequest: {
      doc_type: components['schemas']['FiscalDocumentType'];
      service_code_override?: string | null;
      recipient_override?: components['schemas']['FiscalRecipientOverride'] | null;
      simulation_mode?: components['schemas']['FiscalSimulationMode'] | null;
    };

    FiscalCancelRequest: {
      reason: string;
    };

    FiscalDocumentItemSnapshot: {
      item_type: components['schemas']['WorkOrderItemType'];
      product_id?: string | null;
      name: string;
      quantity: number;
      unit_price: string;
      total_price: string;
      unit_measure?: string | null;
      ncm?: string | null;
      cfop?: string | null;
      cest?: string | null;
      service_code?: string | null;
    };

    FiscalRecipientSnapshot: {
      full_name?: string | null;
      cpf_cnpj?: string | null;
      ie_indicator?: components['schemas']['FiscalIeIndicator'] | null;
      cep?: string | null;
      street?: string | null;
      number?: string | null;
      complement?: string | null;
      neighborhood?: string | null;
      city?: string | null;
      city_ibge_code?: string | null;
      state?: string | null;
    };

    FiscalAttemptResponse: {
      id: string;
      attempt_number: number;
      operation: components['schemas']['FiscalAttemptOperation'];
      provider_name: string;
      status: components['schemas']['FiscalAttemptStatus'];
      http_status?: number | null;
      provider_code?: string | null;
      provider_message?: string | null;
      actor_user_id: string;
      created_at: string;
    };

    FiscalDocumentResponse: {
      id: string;
      unit_id: string;
      work_order_id: string;
      work_order_number?: number | null;
      vehicle_plate?: string | null;
      client_name?: string | null;
      doc_type: components['schemas']['FiscalDocumentType'];
      environment: components['schemas']['FiscalEnvironment'];
      status: components['schemas']['FiscalDocumentStatus'];
      series: string;
      number?: number | null;
      provider_name: string;
      external_id?: string | null;
      access_key?: string | null;
      protocol_number?: string | null;
      total_services: string;
      total_products: string;
      discount_amount: string;
      total_amount: string;
      has_xml: boolean;
      has_pdf: boolean;
      last_error_code?: string | null;
      last_error_message?: string | null;
      cancellation_reason?: string | null;
      issued_at?: string | null;
      authorized_at?: string | null;
      canceled_at?: string | null;
      created_by: string;
      canceled_by?: string | null;
      created_at: string;
      updated_at: string;
    };

    FiscalDocumentDetailResponse: components['schemas']['FiscalDocumentResponse'] & {
      items_snapshot: components['schemas']['FiscalDocumentItemSnapshot'][];
      recipient_snapshot: components['schemas']['FiscalRecipientSnapshot'];
      attempts: components['schemas']['FiscalAttemptResponse'][];
    };

    PaginatedFiscalDocumentsResponse: {
      items: components['schemas']['FiscalDocumentResponse'][];
      total: number;
      page: number;
      page_size: number;
    };
  };
  parameters: {
    UnitIdPath: string;
    UserIdPath: string;
    ClientIdPath: string;
    VehicleIdPath: string;
    ProductIdPath: string;
    SupplierIdPath: string;
    WorkOrderIdPath: string;
    ItemIdPath: string;
    QuoteIdPath: string;
    CashRegisterIdPath?: string;
    ReceivableIdPath?: string;
    PaymentIdPath?: string;
    PageQuery?: number;
    PageSizeQuery?: number;
  };
}

export interface operations {
  getHealth: {
    responses: {
      200: { content: { 'application/json': components['schemas']['HealthResponse'] } };
      503: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  login: {
    requestBody: { content: { 'application/json': components['schemas']['LoginRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['TokenResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      429: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getAuthConfig: {
    responses: {
      200: { content: { 'application/json': components['schemas']['AuthConfigResponse'] } };
    };
  };
  googleLogin: {
    requestBody: { content: { 'application/json': components['schemas']['GoogleLoginRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['TokenResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      503: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  refreshToken: {
    requestBody: { content: { 'application/json': components['schemas']['RefreshRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['TokenResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  logout: {
    requestBody: { content: { 'application/json': components['schemas']['LogoutRequest'] } };
    responses: {
      204: { content: never };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getMe: {
    responses: {
      200: { content: { 'application/json': components['schemas']['UserProfile'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listUnits: {
    responses: {
      200: { content: { 'application/json': components['schemas']['UnitResponse'][] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getUnit: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['UnitResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listUnitModules: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['UnitModuleResponse'][] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateUnitModule: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; module_code: string } };
    requestBody: { content: { 'application/json': components['schemas']['UnitModuleUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['UnitModuleResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listUsers: {
    responses: {
      200: { content: { 'application/json': components['schemas']['UserResponse'][] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createUser: {
    requestBody: { content: { 'application/json': components['schemas']['UserCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['UserResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getUser: {
    parameters: { path: { user_id: components['parameters']['UserIdPath'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['UserResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateUser: {
    parameters: { path: { user_id: components['parameters']['UserIdPath'] } };
    requestBody: { content: { 'application/json': components['schemas']['UserUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['UserResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listClients: {
    parameters: {
      query?: {
        q?: string;
        is_active?: boolean;
        page?: components['parameters']['PageQuery'];
        page_size?: components['parameters']['PageSizeQuery'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedClientsResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createClient: {
    requestBody: { content: { 'application/json': components['schemas']['ClientCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['ClientResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getClient: {
    parameters: { path: { client_id: components['parameters']['ClientIdPath'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['ClientDetailResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateClient: {
    parameters: { path: { client_id: components['parameters']['ClientIdPath'] } };
    requestBody: { content: { 'application/json': components['schemas']['ClientUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['ClientResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listVehicles: {
    parameters: {
      query?: {
        q?: string;
        client_id?: string;
        vehicle_type?: components['schemas']['VehicleType'];
        page?: components['parameters']['PageQuery'];
        page_size?: components['parameters']['PageSizeQuery'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedVehiclesResponse'] } };
    };
  };
  createVehicle: {
    requestBody: { content: { 'application/json': components['schemas']['VehicleCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['VehicleResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getVehicle: {
    parameters: { path: { vehicle_id: components['parameters']['VehicleIdPath'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['VehicleResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateVehicle: {
    parameters: { path: { vehicle_id: components['parameters']['VehicleIdPath'] } };
    requestBody: { content: { 'application/json': components['schemas']['VehicleUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['VehicleResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listPaymentMethods: {
    parameters: { query?: { active_only?: boolean } };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaymentMethodResponse'][] } };
    };
  };
  createPaymentMethod: {
    requestBody: { content: { 'application/json': components['schemas']['PaymentMethodCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['PaymentMethodResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listInventoryProducts: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        q?: string;
        category?: components['schemas']['ProductCategory'];
        is_tire?: boolean;
        tire_condition?: components['schemas']['TireCondition'];
        low_stock_only?: boolean;
        include_inactive?: boolean;
        page?: number;
        page_size?: number;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedProductsResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createInventoryProduct: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['ProductCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['ProductResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getInventoryProduct: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        product_id: components['parameters']['ProductIdPath'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['ProductResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateInventoryProduct: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        product_id: components['parameters']['ProductIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['ProductUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['ProductResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createInventoryPurchase: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['PurchaseEntryRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['StockMovementResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createInventoryAdjustment: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['StockAdjustmentRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['StockMovementResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listInventoryMovements: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        product_id?: string;
        movement_type?: components['schemas']['StockMovementType'];
        page?: number;
        page_size?: number;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedStockMovementsResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listInventorySuppliers: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        q?: string;
        include_inactive?: boolean;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['SupplierResponse'][] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createInventorySupplier: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['SupplierCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['SupplierResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateInventorySupplier: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        supplier_id: components['parameters']['SupplierIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['SupplierUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['SupplierResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getInventoryAlerts: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['InventoryAlertsResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listWorkOrders: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        search?: string;
        status?: components['schemas']['WorkOrderStatus'];
        client_id?: string;
        vehicle_id?: string;
        page?: number;
        page_size?: number;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedWorkOrdersResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createWorkOrder: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['WorkOrderCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getWorkOrder: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['WorkOrderIdPath'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateWorkOrder: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['WorkOrderIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['WorkOrderUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateWorkOrderStatus: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['WorkOrderIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['WorkOrderStatusUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  addWorkOrderItem: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['WorkOrderIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['WorkOrderItemCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  removeWorkOrderItem: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['WorkOrderIdPath'];
        item_id: components['parameters']['ItemIdPath'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  saveWorkOrderChecklist: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['WorkOrderIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['WorkOrderChecklistSaveRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderChecklistResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listQuotes: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        search?: string;
        status?: components['schemas']['QuoteStatus'];
        client_id?: string;
        vehicle_id?: string;
        page?: number;
        page_size?: number;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedQuotesResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createQuote: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['QuoteCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['QuoteResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getQuote: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['QuoteIdPath'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['QuoteResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateQuote: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['QuoteIdPath'];
      };
    };
    requestBody: { content: { 'application/json': components['schemas']['QuoteUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['QuoteResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  convertQuoteToWorkOrder: {
    parameters: {
      path: {
        unit_id: components['parameters']['UnitIdPath'];
        id: components['parameters']['QuoteIdPath'];
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  generateWhatsAppMessage: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['WhatsAppGenerateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['WhatsAppMessageResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  openCashRegister: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['OpenCashRegisterRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['CashRegisterResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getCurrentCashRegister: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['CashRegisterResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createCashMovement: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['CreateCashMovementRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['CashMovementResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  closeCashRegister: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['CloseCashRegisterRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['CashRegisterCloseResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getCashRegistersHistory: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: { page?: number; page_size?: number };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedCashRegistersResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listReceivables: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: { search?: string; status?: components['schemas']['ReceivableStatus']; overdue_only?: boolean; client_id?: string; page?: number; page_size?: number };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedReceivablesResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createReceivable: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    requestBody: { content: { 'application/json': components['schemas']['CreateReceivableRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['ReceivableResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getReceivable: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath']; id: string };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['ReceivableResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createReceivablePayment: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath']; id: string };
    };
    requestBody: { content: { 'application/json': components['schemas']['CreateReceivablePaymentRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['ReceivablePaymentResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getWorkOrderReceipt: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath']; id: string };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['WorkOrderReceiptResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getReceivablePaymentReceipt: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath']; id: string };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['ReceivablePaymentReceiptResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getCashSummaryReport: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: { start_date?: string; end_date?: string };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['CashSummaryReportResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getDreReport: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: { start_date?: string; end_date?: string };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['DreReportResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getReceivablesReport: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['ReceivablesReportResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listSchedules: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        date?: string;
        start_date?: string;
        end_date?: string;
        status?: components['schemas']['ScheduleStatus'];
        client_id?: string;
        page?: number;
        page_size?: number;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['ScheduleListResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  createSchedule: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    requestBody: { content: { 'application/json': components['schemas']['ScheduleCreateRequest'] } };
    responses: {
      201: { content: { 'application/json': components['schemas']['ScheduleResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getSchedule: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    responses: {
      200: { content: { 'application/json': components['schemas']['ScheduleResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateSchedule: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    requestBody: { content: { 'application/json': components['schemas']['ScheduleUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['ScheduleResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  convertScheduleToWorkOrder: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    responses: {
      200: { content: { 'application/json': components['schemas']['ScheduleConvertToWorkOrderResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getScheduleWhatsAppMessage: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath']; id: string };
      query?: { message_type?: 'CONFIRMATION' | 'REMINDER' };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['ScheduleWhatsAppMessageResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getFiscalUnitConfig: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalUnitConfigResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateFiscalUnitConfig: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    requestBody: { content: { 'application/json': components['schemas']['FiscalUnitConfigUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalUnitConfigResponse'] } };
      400: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      422: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  uploadFiscalCertificate: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    requestBody: { content: { 'multipart/form-data': FormData } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalUnitConfigResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      422: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  updateFiscalEnvironment: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath'] } };
    requestBody: { content: { 'application/json': components['schemas']['FiscalEnvironmentUpdateRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalUnitConfigResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      422: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  listFiscalDocuments: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath'] };
      query?: {
        status?: components['schemas']['FiscalDocumentStatus'];
        doc_type?: components['schemas']['FiscalDocumentType'];
        work_order_id?: string;
        q?: string;
        page?: number;
        page_size?: number;
      };
    };
    responses: {
      200: { content: { 'application/json': components['schemas']['PaginatedFiscalDocumentsResponse'] } };
      401: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  getFiscalDocument: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalDocumentDetailResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  emitFiscalDocument: {
    parameters: {
      path: { unit_id: components['parameters']['UnitIdPath']; work_order_id: string };
      header?: { 'X-Idempotency-Key'?: string };
    };
    requestBody: { content: { 'application/json': components['schemas']['FiscalEmitRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalDocumentDetailResponse'] } };
      201: { content: { 'application/json': components['schemas']['FiscalDocumentDetailResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      422: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  retryFiscalDocument: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    requestBody?: { content: { 'application/json': components['schemas']['FiscalEmitRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalDocumentDetailResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  refreshFiscalDocumentStatus: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalDocumentDetailResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  cancelFiscalDocument: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    requestBody: { content: { 'application/json': components['schemas']['FiscalCancelRequest'] } };
    responses: {
      200: { content: { 'application/json': components['schemas']['FiscalDocumentDetailResponse'] } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      409: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      422: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  downloadFiscalDocumentXml: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    responses: {
      200: { content: { 'application/xml': string } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
  downloadFiscalDocumentPdf: {
    parameters: { path: { unit_id: components['parameters']['UnitIdPath']; id: string } };
    responses: {
      200: { content: { 'application/pdf': Blob } };
      403: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
      404: { content: { 'application/json': components['schemas']['ErrorResponse'] } };
    };
  };
}

export type UserRole = components['schemas']['UserRole'];
export type VehicleType = components['schemas']['VehicleType'];
export type FieldError = components['schemas']['FieldError'];
export type ErrorResponse = components['schemas']['ErrorResponse'];
export type HealthResponse = components['schemas']['HealthResponse'];
export type LoginRequest = components['schemas']['LoginRequest'];
export type GoogleLoginRequest = components['schemas']['GoogleLoginRequest'];
export type AuthConfigResponse = components['schemas']['AuthConfigResponse'];
export type RefreshRequest = components['schemas']['RefreshRequest'];
export type LogoutRequest = components['schemas']['LogoutRequest'];
export type UserProfile = components['schemas']['UserProfile'];
export type TokenResponse = components['schemas']['TokenResponse'];
export type UnitResponse = components['schemas']['UnitResponse'];
export type UnitModuleResponse = components['schemas']['UnitModuleResponse'];
export type UnitModuleUpdateRequest = components['schemas']['UnitModuleUpdateRequest'];
export type UserResponse = components['schemas']['UserResponse'];
export type UserCreateRequest = components['schemas']['UserCreateRequest'];
export type UserUpdateRequest = components['schemas']['UserUpdateRequest'];
export type ClientResponse = components['schemas']['ClientResponse'];
export type ClientDetailResponse = components['schemas']['ClientDetailResponse'];
export type ClientCreateRequest = components['schemas']['ClientCreateRequest'];
export type ClientUpdateRequest = components['schemas']['ClientUpdateRequest'];
export type PaginatedClientsResponse = components['schemas']['PaginatedClientsResponse'];
export type VehicleResponse = components['schemas']['VehicleResponse'];
export type VehicleCreateRequest = components['schemas']['VehicleCreateRequest'];
export type VehicleUpdateRequest = components['schemas']['VehicleUpdateRequest'];
export type PaginatedVehiclesResponse = components['schemas']['PaginatedVehiclesResponse'];
export type PaymentMethodResponse = components['schemas']['PaymentMethodResponse'];
export type PaymentMethodCreateRequest = components['schemas']['PaymentMethodCreateRequest'];

export type ProductCategory = components['schemas']['ProductCategory'];
export type TireCondition = components['schemas']['TireCondition'];
export type StockMovementType = components['schemas']['StockMovementType'];
export type SupplierResponse = components['schemas']['SupplierResponse'];
export type SupplierCreateRequest = components['schemas']['SupplierCreateRequest'];
export type SupplierUpdateRequest = components['schemas']['SupplierUpdateRequest'];
export type ProductEmployeeResponse = components['schemas']['ProductEmployeeResponse'];
export type ProductOwnerResponse = components['schemas']['ProductOwnerResponse'];
export type ProductResponse = components['schemas']['ProductResponse'];
export type ProductCreateRequest = components['schemas']['ProductCreateRequest'];
export type ProductUpdateRequest = components['schemas']['ProductUpdateRequest'];
export type PaginatedProductsResponse = components['schemas']['PaginatedProductsResponse'];
export type PurchaseEntryRequest = components['schemas']['PurchaseEntryRequest'];
export type StockAdjustmentRequest = components['schemas']['StockAdjustmentRequest'];
export type StockMovementEmployeeResponse = components['schemas']['StockMovementEmployeeResponse'];
export type StockMovementOwnerResponse = components['schemas']['StockMovementOwnerResponse'];
export type StockMovementResponse = components['schemas']['StockMovementResponse'];
export type PaginatedStockMovementsResponse = components['schemas']['PaginatedStockMovementsResponse'];
export type InventoryAlertsResponse = components['schemas']['InventoryAlertsResponse'];

export type WorkOrderStatus = components['schemas']['WorkOrderStatus'];
export type WorkOrderItemType = components['schemas']['WorkOrderItemType'];
export type QuoteStatus = components['schemas']['QuoteStatus'];
export type FuelLevel = components['schemas']['FuelLevel'];
export type WhatsAppMessageType = components['schemas']['WhatsAppMessageType'];
export type WorkOrderChecklistResponse = components['schemas']['WorkOrderChecklistResponse'];
export type WorkOrderChecklistSaveRequest = components['schemas']['WorkOrderChecklistSaveRequest'];
export type WorkOrderItemEmployeeResponse = components['schemas']['WorkOrderItemEmployeeResponse'];
export type WorkOrderItemOwnerResponse = components['schemas']['WorkOrderItemOwnerResponse'];
export type WorkOrderItemResponse = components['schemas']['WorkOrderItemResponse'];
export type WorkOrderEmployeeResponse = components['schemas']['WorkOrderEmployeeResponse'];
export type WorkOrderOwnerResponse = components['schemas']['WorkOrderOwnerResponse'];
export type WorkOrderResponse = components['schemas']['WorkOrderResponse'];
export type WorkOrderCreateRequest = components['schemas']['WorkOrderCreateRequest'];
export type WorkOrderUpdateRequest = components['schemas']['WorkOrderUpdateRequest'];
export type WorkOrderStatusUpdateRequest = components['schemas']['WorkOrderStatusUpdateRequest'];
export type WorkOrderItemCreateRequest = components['schemas']['WorkOrderItemCreateRequest'];
export type PaginatedWorkOrdersResponse = components['schemas']['PaginatedWorkOrdersResponse'];
export type QuoteItemResponse = components['schemas']['QuoteItemResponse'];
export type QuoteResponse = components['schemas']['QuoteResponse'];
export type QuoteCreateRequest = components['schemas']['QuoteCreateRequest'];
export type QuoteUpdateRequest = components['schemas']['QuoteUpdateRequest'];
export type PaginatedQuotesResponse = components['schemas']['PaginatedQuotesResponse'];
export type WhatsAppGenerateRequest = components['schemas']['WhatsAppGenerateRequest'];
export type WhatsAppMessageResponse = components['schemas']['WhatsAppMessageResponse'];

export type CashRegisterStatus = components['schemas']['CashRegisterStatus'];
export type CashMovementType = components['schemas']['CashMovementType'];
export type OpenCashRegisterRequest = components['schemas']['OpenCashRegisterRequest'];
export type CashMovementResponse = components['schemas']['CashMovementResponse'];
export type CreateCashMovementRequest = components['schemas']['CreateCashMovementRequest'];
export type CloseCashRegisterRequest = components['schemas']['CloseCashRegisterRequest'];
export type CashRegisterCloseResponse = components['schemas']['CashRegisterCloseResponse'];
export type CashRegisterResponse = components['schemas']['CashRegisterResponse'];
export type PaginatedCashRegistersResponse = components['schemas']['PaginatedCashRegistersResponse'];

export type ReceivableStatus = components['schemas']['ReceivableStatus'];
export type CreateReceivableRequest = components['schemas']['CreateReceivableRequest'];
export type ReceivablePaymentResponse = components['schemas']['ReceivablePaymentResponse'];
export type ReceivableResponse = components['schemas']['ReceivableResponse'];
export type CreateReceivablePaymentRequest = components['schemas']['CreateReceivablePaymentRequest'];
export type PaginatedReceivablesResponse = components['schemas']['PaginatedReceivablesResponse'];

export type WorkOrderReceiptResponse = components['schemas']['WorkOrderReceiptResponse'];
export type ReceivablePaymentReceiptResponse = components['schemas']['ReceivablePaymentReceiptResponse'];

export type CashSummaryReportResponse = components['schemas']['CashSummaryReportResponse'];
export type DreReportResponse = components['schemas']['DreReportResponse'];
export type ReceivablesReportResponse = components['schemas']['ReceivablesReportResponse'];
export type ProductPriceHistoryResponse = components['schemas']['ProductPriceHistoryResponse'];
export type MotorcycleCompatibilityItem = components['schemas']['MotorcycleCompatibilityItem'];
export type AiPurchaseForecastItem = components['schemas']['AiPurchaseForecastItem'];
export type AiPurchaseForecastResponse = components['schemas']['AiPurchaseForecastResponse'];
export type TopReportItem = components['schemas']['TopReportItem'];

export type ScheduleStatus = components['schemas']['ScheduleStatus'];
export type SchedulePickupMode = components['schemas']['SchedulePickupMode'];
export type ScheduleCreateRequest = components['schemas']['ScheduleCreateRequest'];
export type ScheduleUpdateRequest = components['schemas']['ScheduleUpdateRequest'];
export type ScheduleResponse = components['schemas']['ScheduleResponse'];
export type ScheduleListResponse = components['schemas']['ScheduleListResponse'];
export type ScheduleConvertToWorkOrderResponse = components['schemas']['ScheduleConvertToWorkOrderResponse'];
export type ScheduleWhatsAppMessageResponse = components['schemas']['ScheduleWhatsAppMessageResponse'];

export type FiscalTaxRegime = components['schemas']['FiscalTaxRegime'];
export type FiscalEnvironment = components['schemas']['FiscalEnvironment'];
export type FiscalDocumentType = components['schemas']['FiscalDocumentType'];
export type FiscalDocumentStatus = components['schemas']['FiscalDocumentStatus'];
export type FiscalAttemptOperation = components['schemas']['FiscalAttemptOperation'];
export type FiscalAttemptStatus = components['schemas']['FiscalAttemptStatus'];
export type FiscalIeIndicator = components['schemas']['FiscalIeIndicator'];
export type FiscalSimulationMode = components['schemas']['FiscalSimulationMode'];
export type FiscalUnitConfigResponse = components['schemas']['FiscalUnitConfigResponse'];
export type FiscalUnitConfigUpdateRequest = components['schemas']['FiscalUnitConfigUpdateRequest'];
export type FiscalEnvironmentUpdateRequest = components['schemas']['FiscalEnvironmentUpdateRequest'];
export type FiscalRecipientOverride = components['schemas']['FiscalRecipientOverride'];
export type FiscalEmitRequest = components['schemas']['FiscalEmitRequest'];
export type FiscalCancelRequest = components['schemas']['FiscalCancelRequest'];
export type FiscalDocumentItemSnapshot = components['schemas']['FiscalDocumentItemSnapshot'];
export type FiscalRecipientSnapshot = components['schemas']['FiscalRecipientSnapshot'];
export type FiscalAttemptResponse = components['schemas']['FiscalAttemptResponse'];
export type FiscalDocumentResponse = components['schemas']['FiscalDocumentResponse'];
export type FiscalDocumentDetailResponse = components['schemas']['FiscalDocumentDetailResponse'];
export type PaginatedFiscalDocumentsResponse = components['schemas']['PaginatedFiscalDocumentsResponse'];


