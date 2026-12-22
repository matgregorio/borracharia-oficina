import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { saveTokens } from '../api/client';
import type {
  FiscalDocumentDetailResponse,
  FiscalDocumentResponse,
  FiscalUnitConfigResponse,
  PaginatedFiscalDocumentsResponse,
  TokenResponse,
  UnitModuleResponse,
  UnitResponse,
  WorkOrderOwnerResponse,
} from '../api/schema';

const mockUnits: UnitResponse[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'borracharia',
    name: 'Borracharia',
    phone: '11999990000',
    address: 'Rua Principal, 100',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'mecanica_motos',
    name: 'Mecânica de Motos',
    phone: '11999990001',
    address: 'Rua Principal, 102',
    is_active: true,
  },
];

const mockOwnerToken: TokenResponse = {
  access_token: 'owner-token',
  refresh_token: 'owner-refresh-123456',
  token_type: 'bearer',
  expires_in: 1800,
  user: {
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    username: 'roberto',
    full_name: 'Roberto Silva',
    role: 'OWNER',
    unit_id: null,
    is_active: true,
  },
};

const mockEmployeeToken: TokenResponse = {
  access_token: 'emp-token',
  refresh_token: 'emp-refresh-123456',
  token_type: 'bearer',
  expires_in: 1800,
  user: {
    id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    username: 'marcos',
    full_name: 'Marcos Oliveira',
    role: 'EMPLOYEE',
    unit_id: '11111111-1111-1111-1111-111111111111',
    is_active: true,
  },
};

const buildModules = (fiscalEnabled: boolean): UnitModuleResponse[] => [
  {
    module_code: 'inventory',
    name: 'Estoque',
    description: 'Controle de peças e pneus',
    phase: 2,
    is_enabled: true,
    depends_on: [],
    active_dependents: ['work_orders'],
    owner_only: false,
  },
  {
    module_code: 'work_orders',
    name: 'Ordens de Serviço',
    description: 'Ordens de serviço',
    phase: 3,
    is_enabled: true,
    depends_on: ['inventory'],
    active_dependents: [],
    owner_only: false,
  },
  {
    module_code: 'fiscal',
    name: 'Nota Fiscal',
    description: 'Emissão manual de nota fiscal (NFS-e, NFC-e, NF-e).',
    phase: 6,
    is_enabled: fiscalEnabled,
    depends_on: ['inventory', 'work_orders'],
    active_dependents: [],
    owner_only: false,
  },
];

const mockFiscalConfigIncomplete: FiscalUnitConfigResponse = {
  id: 'cfg-1',
  unit_id: mockUnits[0].id,
  cnpj: null,
  legal_name: null,
  trade_name: null,
  state_registration: null,
  municipal_registration: null,
  cnae_main: null,
  tax_regime: null,
  cep: null,
  street: null,
  address_number: null,
  complement: null,
  neighborhood: null,
  city: null,
  city_ibge_code: null,
  state: null,
  phone: null,
  email: null,
  environment: 'HOMOLOGATION',
  production_confirmed_at: null,
  production_confirmed_by: null,
  provider_name: 'fake',
  provider_account_id: null,
  has_provider_credentials: false,
  csc_id: null,
  has_csc: false,
  has_certificate: false,
  has_certificate_password: false,
  certificate_filename: null,
  certificate_subject: null,
  certificate_expires_at: null,
  certificate_uploaded_at: null,
  nfse_enabled: true,
  nfse_series: '1',
  nfse_next_number: 1,
  nfce_enabled: true,
  nfce_series: '1',
  nfce_next_number: 1,
  nfe_enabled: true,
  nfe_series: '1',
  nfe_next_number: 1,
  default_service_code: '14.01',
  default_iss_rate: '5.00',
  default_ncm: '40111000',
  default_cfop_product: '5102',
  default_csosn: '102',
  is_complete: false,
  missing_fields: ['CNPJ da unidade', 'Certificado digital A1'],
  updated_at: '2026-11-18T10:00:00Z',
};

const mockWorkOrder: WorkOrderOwnerResponse = {
  id: 'wo-1111-2222',
  unit_id: mockUnits[0].id,
  number: 42,
  client_id: 'cli-1',
  client_name: 'Carlos Eduardo Silva',
  client_phone: '11988887777',
  vehicle_id: 'veh-1',
  vehicle_plate: 'ABC1D23',
  vehicle_model: 'Gol 1.6',
  status: 'COMPLETED',
  description: 'Troca de pneu e alinhamento',
  internal_notes: null,
  subtotal_services: '80.00',
  subtotal_products: '380.00',
  discount: '0.00',
  total_amount: '460.00',
  total_cost: '260.00',
  total_profit: '200.00',
  margin_percent: '43.48',
  opened_at: '2026-11-18T10:00:00Z',
  completed_at: '2026-11-18T11:00:00Z',
  created_by: mockOwnerToken.user.id,
  assigned_to: null,
  created_at: '2026-11-18T10:00:00Z',
  checklist: null,
  items: [
    {
      id: 'item-srv-1',
      work_order_id: 'wo-1111-2222',
      item_type: 'SERVICE',
      product_id: null,
      service_code: '14.01',
      name: 'Alinhamento e balanceamento',
      quantity: 1,
      unit_price: '80.00',
      total_price: '80.00',
      created_at: '2026-11-18T10:05:00Z',
    },
    {
      id: 'item-prd-1',
      work_order_id: 'wo-1111-2222',
      item_type: 'PRODUCT',
      product_id: 'prod-1',
      service_code: null,
      name: 'Pneu 175/70 R14 Pirelli',
      quantity: 1,
      unit_price: '380.00',
      cost_price: '260.00',
      total_price: '380.00',
      created_at: '2026-11-18T10:10:00Z',
    },
  ],
};

const mockAuthorizedDoc: FiscalDocumentResponse = {
  id: 'doc-nfse-1',
  unit_id: mockUnits[0].id,
  work_order_id: mockWorkOrder.id,
  work_order_number: 42,
  vehicle_plate: 'ABC1D23',
  client_name: 'Carlos Eduardo Silva',
  doc_type: 'NFSE',
  environment: 'HOMOLOGATION',
  status: 'AUTHORIZED',
  series: '1',
  number: 1,
  provider_name: 'fake',
  external_id: 'fake-nfse-1',
  access_key: '35261100000000000100550010000000011000000010',
  protocol_number: 'PROT-0001',
  total_services: '80.00',
  total_products: '0.00',
  discount_amount: '0.00',
  total_amount: '80.00',
  has_xml: true,
  has_pdf: true,
  last_error_code: null,
  last_error_message: null,
  cancellation_reason: null,
  issued_at: '2026-11-18T11:05:00Z',
  authorized_at: '2026-11-18T11:05:01Z',
  canceled_at: null,
  created_by: mockOwnerToken.user.id,
  canceled_by: null,
  created_at: '2026-11-18T11:05:00Z',
  updated_at: '2026-11-18T11:05:01Z',
};

describe('T-035 — Integração Frontend do Módulo Nota Fiscal (fiscal) — Fase 6', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('quando fiscal está desligado: oculta atalho na Home, oculta seção e botão Emitir Nota na OS, bloqueia /notas-fiscais com 403 e permite OWNER acessar /configuracoes/fiscal', async () => {
    saveTokens(mockOwnerToken);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(buildModules(false)), { status: 200 });
      }
      if (url.includes(`/work-orders/${mockWorkOrder.id}`)) {
        return new Response(JSON.stringify(mockWorkOrder), { status: 200 });
      }
      if (url.includes('/fiscal/config')) {
        return new Response(JSON.stringify(mockFiscalConfigIncomplete), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Home sem atalho fiscal
    const homeView = render(
      <MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('home-shortcut-work_orders')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('home-shortcut-fiscal')).not.toBeInTheDocument();
    homeView.unmount();

    // 2. /notas-fiscais bloqueada pelo ModuleRouteGuard
    const listBlocked = render(
      <MemoryRouter initialEntries={['/notas-fiscais']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
    });
    expect(screen.getByText(/Nota Fiscal/i)).toBeInTheDocument();
    listBlocked.unmount();

    // 3. OS sem seção fiscal e sem botão Emitir Nota
    const osView = render(
      <MemoryRouter initialEntries={[`/ordens-servico/${mockWorkOrder.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('work-order-detail-number')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('work-order-fiscal-section')).not.toBeInTheDocument();
    expect(screen.queryByTestId('work-order-emit-fiscal-button')).not.toBeInTheDocument();
    osView.unmount();

    // 4. OWNER acessa /configuracoes e navega para /configuracoes/fiscal mesmo com módulo desligado
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/configuracoes']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('settings-link-fiscal')).toBeInTheDocument();
    });
    await user.click(screen.getByTestId('settings-link-fiscal'));

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-config-readiness-banner')).toBeInTheDocument();
    });
    expect(screen.getByTestId('fiscal-config-readiness-status')).toHaveTextContent('Faltam dados');
    expect(screen.getByTestId('fiscal-config-cnpj-input')).toBeInTheDocument();
    expect(screen.queryByTestId('bottom-nav')).not.toBeInTheDocument();
  });

  it('bloqueia acesso a /configuracoes/fiscal para EMPLOYEE com ForbiddenScreen e exibe atalho de configuração ao receber 409 FISCAL_CONFIG_INCOMPLETE em Módulos', async () => {
    // 1. EMPLOYEE bloqueado em /configuracoes/fiscal
    saveTokens(mockEmployeeToken);
    const empFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockEmployeeToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify([mockUnits[0]]), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(buildModules(false)), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', empFetch);

    const empView = render(
      <MemoryRouter initialEntries={['/configuracoes/fiscal']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
    });
    expect(screen.getByText(/Área exclusiva dos donos/i)).toBeInTheDocument();
    empView.unmount();

    // 2. SUPER_ADMIN tenta ligar fiscal com config incompleta -> 409 FISCAL_CONFIG_INCOMPLETE -> mostra atalho module-fiscal-configure-shortcut
    const mockSuperAdminToken: TokenResponse = {
      ...mockOwnerToken,
      user: { ...mockOwnerToken.user, role: 'SUPER_ADMIN' },
    };
    saveTokens(mockSuperAdminToken);
    const ownerFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockSuperAdminToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.endsWith('/modules/fiscal') && init?.method === 'PATCH') {
        return new Response(
          JSON.stringify({
            code: 'FISCAL_CONFIG_INCOMPLETE',
            message:
              'Não é possível ligar Nota Fiscal ainda. Preencha os dados fiscais e o certificado desta unidade antes de ativar.',
          }),
          { status: 409 }
        );
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(buildModules(false)), { status: 200 });
      }
      if (url.includes('/fiscal/config')) {
        return new Response(JSON.stringify(mockFiscalConfigIncomplete), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', ownerFetch);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/configuracoes/modulos']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('module-toggle-fiscal')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('module-toggle-fiscal'));

    await waitFor(() => {
      expect(screen.getByTestId('module-conflict-banner')).toBeInTheDocument();
      expect(screen.getByTestId('module-fiscal-configure-shortcut')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('module-fiscal-configure-shortcut'));
    await waitFor(() => {
      expect(screen.getByTestId('fiscal-config-readiness-banner')).toBeInTheDocument();
    });
  });

  it('quando fiscal está ligado: exibe botão Emitir Nota e campo service_code na OS, abre modal de emissão separando serviços e produtos, e renderiza /notas-fiscais com BottomNav única', async () => {
    saveTokens(mockOwnerToken);

    const openOrder: WorkOrderOwnerResponse = {
      ...mockWorkOrder,
      status: 'OPEN',
    };

    const addedItemPayloads: Record<string, unknown>[] = [];
    const emittedPayloads: Record<string, unknown>[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(buildModules(true)), { status: 200 });
      }
      if (url.includes(`/work-orders/${openOrder.id}/items`) && init?.method === 'POST') {
        addedItemPayloads.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return new Response(JSON.stringify(openOrder), { status: 200 });
      }
      if (url.includes(`/work-orders/${openOrder.id}/emit`) && init?.method === 'POST') {
        emittedPayloads.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        const detail: FiscalDocumentDetailResponse = {
          ...mockAuthorizedDoc,
          items_snapshot: [
            {
              item_type: 'SERVICE',
              name: 'Alinhamento e balanceamento',
              quantity: 1,
              unit_price: '80.00',
              total_price: '80.00',
              service_code: '14.01',
            },
          ],
          recipient_snapshot: {
            full_name: 'Carlos Eduardo Silva',
            cpf_cnpj: '12345678901',
          },
          attempts: [],
        };
        return new Response(JSON.stringify(detail), { status: 201 });
      }
      if (url.includes(`/work-orders/${openOrder.id}`)) {
        return new Response(JSON.stringify(openOrder), { status: 200 });
      }
      if (url.includes('/inventory/products')) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 100 }),
          { status: 200 }
        );
      }
      if (url.includes('/fiscal/config')) {
        return new Response(
          JSON.stringify({ ...mockFiscalConfigIncomplete, is_complete: true, missing_fields: [] }),
          { status: 200 }
        );
      }
      if (url.includes('/fiscal/documents')) {
        const paginated: PaginatedFiscalDocumentsResponse = {
          items: [mockAuthorizedDoc],
          total: 1,
          page: 1,
          page_size: 20,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();

    // 1. OS com seção fiscal, campo service_code e modal de emissão manual
    const osRender = render(
      <MemoryRouter initialEntries={[`/ordens-servico/${openOrder.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('work-order-fiscal-section')).toBeInTheDocument();
      expect(screen.getByTestId('work-order-emit-fiscal-button')).toBeInTheDocument();
    });

    // Abre modal de novo item na OS e verifica campo service_code
    await user.click(screen.getByTestId('work-order-add-item-button'));
    await waitFor(() => {
      expect(screen.getByTestId('work-order-item-service-code-input')).toBeInTheDocument();
    });
    await user.type(screen.getByTestId('work-order-item-name-input'), 'Balanceamento extra');
    await user.type(screen.getByTestId('work-order-item-service-code-input'), '14.01');
    await user.type(screen.getByTestId('work-order-item-unit-price-input'), '50,00');
    await user.click(screen.getByTestId('work-order-item-submit-button'));

    await waitFor(() => {
      expect(addedItemPayloads.length).toBe(1);
    });
    expect(addedItemPayloads[0].service_code).toBe('14.01');

    // Abre modal de emissão manual de nota fiscal
    await user.click(screen.getByTestId('work-order-emit-fiscal-button'));
    await waitFor(() => {
      expect(screen.getByTestId('fiscal-emit-modal')).toBeInTheDocument();
    });
    expect(screen.getByTestId('fiscal-emit-mixed-alert')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-emit-services-group')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-emit-products-group')).toBeInTheDocument();

    osRender.unmount();

    // 2. Tela /notas-fiscais com BottomNav única (DEC-006)
    render(
      <MemoryRouter initialEntries={['/notas-fiscais']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-invoices-list')).toBeInTheDocument();
    });
    expect(screen.getByTestId('fiscal-env-banner')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-settings-shortcut')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-download-pdf-button')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-download-xml-button')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-cancel-button')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });
});
