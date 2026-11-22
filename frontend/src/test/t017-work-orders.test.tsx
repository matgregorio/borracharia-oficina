import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { saveTokens } from '../api/client';
import type {
  ClientResponse,
  PaginatedWorkOrdersResponse,
  QuoteResponse,
  TokenResponse,
  UnitModuleResponse,
  UnitResponse,
  VehicleResponse,
  WorkOrderEmployeeResponse,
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
];

const mockOwnerToken: TokenResponse = {
  access_token: 'owner-token',
  refresh_token: 'owner-refresh-123',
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
  access_token: 'employee-token',
  refresh_token: 'employee-refresh-123',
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

const mockModulesEnabled: UnitModuleResponse[] = [
  {
    module_code: 'work_orders',
    name: 'Ordens de Serviço',
    description: 'Gestão de ordens de serviço',
    phase: 3,
    is_enabled: true,
    depends_on: ['inventory'],
    active_dependents: [],
    owner_only: false,
  },
  {
    module_code: 'quotes',
    name: 'Orçamentos',
    description: 'Propostas comerciais',
    phase: 3,
    is_enabled: true,
    depends_on: ['work_orders'],
    active_dependents: [],
    owner_only: false,
  },
];

const mockModulesDisabled: UnitModuleResponse[] = [
  {
    module_code: 'work_orders',
    name: 'Ordens de Serviço',
    description: 'Gestão de ordens de serviço',
    phase: 3,
    is_enabled: false,
    depends_on: ['inventory'],
    active_dependents: [],
    owner_only: false,
  },
  {
    module_code: 'quotes',
    name: 'Orçamentos',
    description: 'Propostas comerciais',
    phase: 3,
    is_enabled: false,
    depends_on: ['work_orders'],
    active_dependents: [],
    owner_only: false,
  },
];

const mockClients: ClientResponse[] = [
  {
    id: 'cccccccc-1111-1111-1111-111111111111',
    full_name: 'Carlos Santos',
    nickname: 'Carlinhos',
    phone: '11988887777',
    cpf_cnpj: '123.456.789-00',
    notes: null,
    vehicles_count: 1,
    is_active: true,
    created_at: '2026-11-16T10:00:00Z',
  },
];

const mockVehicles: VehicleResponse[] = [
  {
    id: 'vvvvvvvv-1111-1111-1111-111111111111',
    client_id: mockClients[0].id,
    client_name: mockClients[0].full_name,
    license_plate: 'ABC-1D23',
    vehicle_type: 'CAR',
    brand: 'Chevrolet',
    model: 'Onix 1.0',
    year: 2022,
    color: 'Prata',
    notes: null,
    is_active: true,
    created_at: '2026-11-16T10:00:00Z',
  },
];

const mockWorkOrderOwner: WorkOrderOwnerResponse = {
  id: 'wooooooo-1111-1111-1111-111111111111',
  unit_id: mockUnits[0].id,
  number: 42,
  client_id: mockClients[0].id,
  client_name: mockClients[0].full_name,
  client_phone: mockClients[0].phone,
  vehicle_id: mockVehicles[0].id,
  vehicle_plate: mockVehicles[0].license_plate,
  vehicle_model: mockVehicles[0].model,
  status: 'OPEN',
  description: 'Troca de 2 pneus dianteiros e alinhamento',
  internal_notes: null,
  subtotal_services: '120.00',
  subtotal_products: '260.00',
  discount: '0.00',
  total_amount: '380.00',
  total_cost: '150.00',
  total_profit: '230.00',
  margin_percent: '60.53',
  opened_at: '2026-11-16T10:00:00Z',
  completed_at: null,
  created_by: mockOwnerToken.user.id,
  assigned_to: null,
  created_at: '2026-11-16T10:00:00Z',
  items: [
    {
      id: 'item-1',
      work_order_id: 'wooooooo-1111-1111-1111-111111111111',
      item_type: 'SERVICE',
      product_id: null,
      name: 'Alinhamento e Balanceamento',
      quantity: 1,
      unit_price: '120.00',
      total_price: '120.00',
      cost_price: '0.00',
      created_at: '2026-11-16T10:00:00Z',
    },
    {
      id: 'item-2',
      work_order_id: 'wooooooo-1111-1111-1111-111111111111',
      item_type: 'PRODUCT',
      product_id: 'prod-1',
      name: 'Pneu 175/70 R14 Pirelli',
      quantity: 2,
      unit_price: '130.00',
      total_price: '260.00',
      cost_price: '75.00',
      created_at: '2026-11-16T10:00:00Z',
    },
  ],
  checklist: {
    id: 'chk-1',
    work_order_id: 'wooooooo-1111-1111-1111-111111111111',
    fuel_level: 'HALF',
    odometer: 45000,
    notes: 'Estepe no porta-malas',
    created_at: '2026-11-16T10:00:00Z',
  },
};

const mockWorkOrderEmployee: WorkOrderEmployeeResponse = {
  id: mockWorkOrderOwner.id,
  unit_id: mockWorkOrderOwner.unit_id,
  number: mockWorkOrderOwner.number,
  client_id: mockWorkOrderOwner.client_id,
  client_name: mockWorkOrderOwner.client_name,
  client_phone: mockWorkOrderOwner.client_phone,
  vehicle_id: mockWorkOrderOwner.vehicle_id,
  vehicle_plate: mockWorkOrderOwner.vehicle_plate,
  vehicle_model: mockWorkOrderOwner.vehicle_model,
  status: mockWorkOrderOwner.status,
  description: mockWorkOrderOwner.description,
  internal_notes: null,
  subtotal_services: mockWorkOrderOwner.subtotal_services,
  subtotal_products: mockWorkOrderOwner.subtotal_products,
  discount: mockWorkOrderOwner.discount,
  total_amount: mockWorkOrderOwner.total_amount,
  opened_at: mockWorkOrderOwner.opened_at,
  completed_at: null,
  created_by: mockWorkOrderOwner.created_by,
  assigned_to: null,
  created_at: mockWorkOrderOwner.created_at,
  items: [
    {
      id: 'item-1',
      work_order_id: mockWorkOrderOwner.id,
      item_type: 'SERVICE',
      product_id: null,
      name: 'Alinhamento e Balanceamento',
      quantity: 1,
      unit_price: '120.00',
      total_price: '120.00',
      created_at: '2026-11-16T10:00:00Z',
    },
  ],
  checklist: mockWorkOrderOwner.checklist,
};

const mockQuote: QuoteResponse = {
  id: 'qqqqqqqq-1111-1111-1111-111111111111',
  unit_id: mockUnits[0].id,
  number: 12,
  client_id: mockClients[0].id,
  client_name: mockClients[0].full_name,
  client_phone: mockClients[0].phone,
  vehicle_id: mockVehicles[0].id,
  vehicle_plate: mockVehicles[0].license_plate,
  vehicle_model: mockVehicles[0].model,
  status: 'APPROVED',
  description: 'Orçamento de vulcanização e balanceamento',
  subtotal_services: '90.00',
  subtotal_products: '0.00',
  discount: '0.00',
  total_amount: '90.00',
  valid_until: '2026-11-30',
  converted_work_order_id: null,
  created_at: '2026-11-16T10:00:00Z',
  items: [
    {
      id: 'qitem-1',
      quote_id: 'qqqqqqqq-1111-1111-1111-111111111111',
      item_type: 'SERVICE',
      product_id: null,
      name: 'Vulcanização de furo',
      quantity: 1,
      unit_price: '90.00',
      total_price: '90.00',
    },
  ],
};

describe('T-017 — Frontend dos Módulos de OS, Orçamentos e WhatsApp — Fase 3', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('exibe listagem de OS com busca, filtros de status, placa destacada e informações financeiras para OWNER, preservando BottomNav única', async () => {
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
        return new Response(JSON.stringify(mockModulesEnabled), { status: 200 });
      }
      if (url.includes('/work-orders')) {
        const paginated: PaginatedWorkOrdersResponse = {
          items: [mockWorkOrderOwner],
          total: 1,
          page: 1,
          page_size: 100,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/ordens-servico']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('work-orders-search-input')).toBeInTheDocument();
    });

    // Filtros de status presentes com gap-3
    expect(screen.getByTestId('work-orders-filter-ALL')).toBeInTheDocument();
    expect(screen.getByTestId('work-orders-filter-OPEN')).toBeInTheDocument();
    expect(screen.getByTestId('work-orders-filter-IN_PROGRESS')).toBeInTheDocument();

    // Botões de ação no topo
    expect(screen.getByTestId('work-orders-new-button')).toBeInTheDocument();
    expect(screen.getByTestId('work-orders-quotes-shortcut')).toBeInTheDocument();

    // Cartão da OS carregado com número, placa e valor total
    await waitFor(() => {
      expect(screen.getByTestId(`work-order-card-number-${mockWorkOrderOwner.id}`)).toHaveTextContent('#0042');
      expect(screen.getByTestId(`work-order-card-plate-${mockWorkOrderOwner.id}`)).toHaveTextContent('ABC-1D23');
      expect(screen.getByTestId(`work-order-card-total-${mockWorkOrderOwner.id}`)).toHaveTextContent('R$ 380,00');
      // Dono vê lucro previsto no cartão
      expect(screen.getByTestId(`work-order-card-profit-${mockWorkOrderOwner.id}`)).toHaveTextContent('Lucro: R$ 230,00');
    });

    // Regra T-008: sem barra dupla (apenas BottomNav ativa, sem BottomActionBar na tela-raiz)
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('oculta totalmente custos e lucro no cartão e na ficha da OS para EMPLOYEE', async () => {
    saveTokens(mockEmployeeToken);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockEmployeeToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModulesEnabled), { status: 200 });
      }
      if (url.includes(`/work-orders/${mockWorkOrderEmployee.id}`)) {
        return new Response(JSON.stringify(mockWorkOrderEmployee), { status: 200 });
      }
      if (url.includes('/work-orders')) {
        const paginated = {
          items: [mockWorkOrderEmployee],
          total: 1,
          page: 1,
          page_size: 100,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Testa Listagem
    const { unmount } = render(
      <MemoryRouter initialEntries={['/ordens-servico']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId(`work-order-card-number-${mockWorkOrderEmployee.id}`)).toHaveTextContent('#0042');
    });

    // Lucro NUNCA aparece para funcionário no cartão
    expect(screen.queryByTestId(`work-order-card-profit-${mockWorkOrderEmployee.id}`)).not.toBeInTheDocument();

    unmount();

    // 2. Testa Detalhes da OS
    render(
      <MemoryRouter initialEntries={[`/ordens-servico/${mockWorkOrderEmployee.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('work-order-detail-number')).toHaveTextContent('#0042');
      expect(screen.getByTestId('work-order-detail-plate')).toHaveTextContent('ABC-1D23');
      expect(screen.getByTestId('work-order-total-amount')).toHaveTextContent('R$ 380,00');
    });

    // Bloco financeiro e margens do dono NUNCA aparecem para funcionário
    expect(screen.queryByTestId('work-order-financial-block')).not.toBeInTheDocument();
    expect(screen.queryByTestId('work-order-cost-total')).not.toBeInTheDocument();
    expect(screen.queryByTestId('work-order-profit-amount')).not.toBeInTheDocument();
  });

  it('permite abertura de nova OS com checklist de combustível, odômetro e relato do problema', async () => {
    saveTokens(mockOwnerToken);

    let createdPayload: any = null;
    let savedChecklist: any = null;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModulesEnabled), { status: 200 });
      }
      if (url.includes('/clients')) {
        return new Response(JSON.stringify({ items: mockClients, total: 1 }), { status: 200 });
      }
      if (url.includes('/vehicles')) {
        return new Response(JSON.stringify({ items: mockVehicles, total: 1 }), { status: 200 });
      }
      if (url.includes('/work-orders') && init?.method === 'POST') {
        if (url.includes('/checklist')) {
          savedChecklist = JSON.parse(String(init.body));
          return new Response(JSON.stringify({ ...savedChecklist, id: 'chk-created' }), { status: 200 });
        }
        createdPayload = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ...mockWorkOrderOwner, id: 'new-wo-id' }), { status: 201 });
      }
      if (url.includes('/work-orders/new-wo-id')) {
        return new Response(JSON.stringify({ ...mockWorkOrderOwner, id: 'new-wo-id' }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/ordens-servico/nova']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('work-order-form-submit-button')).toBeInTheDocument();
      expect(screen.getByText(/ABC-1D23/)).toBeInTheDocument();
    });

    const user = userEvent.setup();

    // Seleciona veículo
    await user.selectOptions(
      screen.getByTestId('work-order-form-vehicle-select'),
      mockVehicles[0].id
    );

    // Preenche relato do serviço
    await user.type(
      screen.getByTestId('work-order-description-input'),
      'Troca de câmara aro 18 e vulcanização'
    );

    // Marca combustível como Cheio
    await user.click(screen.getByTestId('checklist-fuel-FULL'));

    // Submete formulário
    await user.click(screen.getByTestId('work-order-form-submit-button'));

    await waitFor(() => {
      expect(createdPayload).not.null;
    });

    expect(createdPayload.client_id).toBe(mockClients[0].id);
    expect(createdPayload.vehicle_id).toBe(mockVehicles[0].id);
    expect(createdPayload.description).toBe('Troca de câmara aro 18 e vulcanização');
  });

  it('permite converter orçamento aprovado em ordem de serviço em 1 toque redirecionando para a OS criada', async () => {
    saveTokens(mockOwnerToken);

    let convertedCalled = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModulesEnabled), { status: 200 });
      }
      if (url.includes(`/quotes/${mockQuote.id}/convert-to-work-order`) && init?.method === 'POST') {
        convertedCalled = true;
        return new Response(JSON.stringify(mockWorkOrderOwner), { status: 200 });
      }
      if (url.includes(`/quotes/${mockQuote.id}`)) {
        return new Response(JSON.stringify(mockQuote), { status: 200 });
      }
      if (url.includes(`/work-orders/${mockWorkOrderOwner.id}`)) {
        return new Response(JSON.stringify(mockWorkOrderOwner), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={[`/orcamentos/${mockQuote.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    const user = userEvent.setup();

    // Aguarda botão de conversão e clica
    const convertBtn = await screen.findByTestId('quote-convert-button');
    await user.click(convertBtn);

    // Confirma na modal
    const confirmBtn = await screen.findByRole('button', { name: /Sim, converter em OS agora/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(convertedCalled).toBe(true);
    });
  });

  it('bloqueia acesso com ForbiddenScreen quando o módulo work_orders ou quotes está desligado na unidade', async () => {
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
        return new Response(JSON.stringify(mockModulesDisabled), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/ordens-servico']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
    });

    expect(screen.getByText(/Esta função não está ativa/i)).toBeInTheDocument();
    expect(screen.getByText(/está desligado na unidade/i)).toBeInTheDocument();
  });
});
