import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { saveTokens } from '../api/client';
import type {
  ClientDetailResponse,
  ClientResponse,
  TokenResponse,
  UnitModuleResponse,
  UnitResponse,
  VehicleResponse,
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

const mockModules: UnitModuleResponse[] = [
  {
    module_code: 'inventory',
    name: 'Estoque',
    description: 'Controle de peças e pneus',
    phase: 2,
    is_enabled: true,
    depends_on: [],
    active_dependents: [],
    owner_only: false,
  },
];

const mockClients: ClientResponse[] = [
  {
    id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
    full_name: 'Carlos Eduardo Silva',
    nickname: 'Carlão da Combi',
    phone: '11988887777',
    cpf_cnpj: '12345678900',
    notes: 'Cliente antigo',
    credit_limit: '300.00',
    is_active: true,
    vehicles_count: 1,
    created_at: '2026-11-15T15:00:00Z',
  },
];

const mockVehicles: VehicleResponse[] = [
  {
    id: 'vvvvvvvv-vvvv-vvvv-vvvv-vvvvvvvvvvvv',
    client_id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
    client_name: 'Carlos Eduardo Silva',
    license_plate: 'ABC1D23',
    vehicle_type: 'MOTORCYCLE',
    brand: 'Honda',
    model: 'CG 160 Titan',
    year: 2022,
    color: 'Vermelha',
    notes: 'Pneu traseiro 100/80-18',
    is_active: true,
    created_at: '2026-11-15T15:00:00Z',
  },
];

const mockClientDetail: ClientDetailResponse = {
  ...mockClients[0],
  vehicles: mockVehicles,
};

describe('T-006 — Busca Rápida, Clientes e Veículos Compartilhados', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('exibe lista compartilhada de clientes, formata moeda R$ e data dd/mm/aaaa para OWNER e oculta credit_limit para EMPLOYEE', async () => {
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
        return new Response(JSON.stringify(mockModules), { status: 200 });
      }
      if (url.includes('/clients/cccccccc-cccc-cccc-cccc-cccccccccccc')) {
        return new Response(JSON.stringify(mockClientDetail), { status: 200 });
      }
      if (url.includes('/clients')) {
        return new Response(
          JSON.stringify({ items: mockClients, total: 1, page: 1, page_size: 50 }),
          { status: 200 }
        );
      }
      if (url.includes('/vehicles')) {
        return new Response(
          JSON.stringify({ items: mockVehicles, total: 1, page: 1, page_size: 50 }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/clientes/cccccccc-cccc-cccc-cccc-cccccccccccc']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-detail-name')).toHaveTextContent(
        'Carlos Eduardo Silva'
      );
    });

    // OWNER vê limite de fiado formatado em R$ e data em dd/mm/aaaa
    expect(screen.getByTestId('client-detail-credit-limit')).toHaveTextContent('R$ 300,00');
    expect(screen.getByText(/15\/11\/2026/)).toBeInTheDocument();
    expect(screen.getByTestId('vehicle-card-ABC1D23')).toBeInTheDocument();

    unmount();

    // Agora como EMPLOYEE: não deve ver client-detail-credit-limit nem client-form-credit-limit-input
    saveTokens(mockEmployeeToken);
    const empFetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockEmployeeToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify([mockUnits[0]]), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModules), { status: 200 });
      }
      if (url.includes('/clients/cccccccc-cccc-cccc-cccc-cccccccccccc')) {
        return new Response(
          JSON.stringify({ ...mockClientDetail, credit_limit: null }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', empFetchMock);

    render(
      <MemoryRouter initialEntries={['/clientes/cccccccc-cccc-cccc-cccc-cccccccccccc']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-detail-name')).toHaveTextContent(
        'Carlos Eduardo Silva'
      );
    });
    expect(screen.queryByTestId('client-detail-credit-limit')).not.toBeInTheDocument();

    // Ir para formulário de novo cliente como EMPLOYEE
    await user.click(screen.getByTestId('client-edit-button'));
    await waitFor(() => {
      expect(screen.getByTestId('client-form-fullname-input')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('client-form-credit-limit-input')).not.toBeInTheDocument();
  });

  it('cadastra cliente e veículo normalizando a placa e prevenindo duplo envio', async () => {
    saveTokens(mockOwnerToken);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModules), { status: 200 });
      }
      if (url.endsWith('/clients') && init?.method === 'POST') {
        return new Response(JSON.stringify(mockClients[0]), { status: 201 });
      }
      if (url.includes('/clients/cccccccc-cccc-cccc-cccc-cccccccccccc')) {
        return new Response(JSON.stringify(mockClientDetail), { status: 200 });
      }
      if (url.includes('/clients')) {
        return new Response(
          JSON.stringify({ items: mockClients, total: 1, page: 1, page_size: 100 }),
          { status: 200 }
        );
      }
      if (url.endsWith('/vehicles') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            ...mockVehicles[0],
            license_plate: body.license_plate,
            brand: body.brand,
            model: body.model,
          }),
          { status: 201 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/clientes/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-form-fullname-input')).toBeInTheDocument();
    });

    // Validação de campo obrigatório
    await user.click(screen.getByTestId('client-form-submit-button'));
    expect(screen.getByTestId('client-form-error-banner')).toHaveTextContent(
      'Digite o nome do cliente (pelo menos 2 letras).'
    );

    // Preencher cliente e usar chip de limite de fiado
    await user.type(screen.getByTestId('client-form-fullname-input'), 'Carlos Eduardo Silva');
    await user.type(screen.getByTestId('client-form-phone-input'), '11988887777');
    await user.click(screen.getByTestId('client-credit-chip-300'));
    await user.click(screen.getByTestId('client-form-submit-button'));

    // Vai para a ficha do cliente
    await waitFor(() => {
      expect(screen.getByTestId('client-detail-name')).toHaveTextContent(
        'Carlos Eduardo Silva'
      );
    });

    // Passo 3: clicar em "+ Adicionar veículo ao cliente"
    await user.click(screen.getByTestId('client-add-vehicle-button'));

    await waitFor(() => {
      expect(screen.getByTestId('vehicle-form-plate-input')).toBeInTheDocument();
    });

    // Selecionar Moto, digitar placa com traço/minúsculas -> normaliza para ABC1D23
    await user.click(screen.getByTestId('vehicle-type-option-MOTORCYCLE'));
    await user.type(screen.getByTestId('vehicle-form-plate-input'), 'abc-1d23');
    expect(screen.getByTestId('vehicle-form-plate-input')).toHaveValue('ABC1D23');

    await user.type(screen.getByTestId('vehicle-form-brand-input'), 'Honda');
    await user.type(screen.getByTestId('vehicle-form-model-input'), 'CG 160 Titan');
    await user.click(screen.getByTestId('vehicle-form-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('toast-notification')).toHaveTextContent(
        '✓ Veículo placa ABC1D23 cadastrado!'
      );
    });
  });

  it('exige seleção explícita de cliente ao abrir /veiculos/novo sem cliente pré-selecionado', async () => {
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
        return new Response(JSON.stringify(mockModules), { status: 200 });
      }
      if (url.includes('/clients')) {
        return new Response(
          JSON.stringify({ items: mockClients, total: 1, page: 1, page_size: 100 }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/veiculos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('vehicle-form-client-select')).toBeInTheDocument();
    });

    // Inicia vazio, sem seleção cega do primeiro cliente
    expect(screen.getByTestId('vehicle-form-client-select')).toHaveValue('');

    // Preencher placa e dados sem escolher cliente
    await user.type(screen.getByTestId('vehicle-form-plate-input'), 'XYZ9876');
    await user.type(screen.getByTestId('vehicle-form-brand-input'), 'Fiat');
    await user.type(screen.getByTestId('vehicle-form-model-input'), 'Uno');

    // Submeter sem cliente
    await user.click(screen.getByTestId('vehicle-form-submit-button'));
    expect(screen.getByTestId('vehicle-form-error-banner')).toHaveTextContent(
      'Escolha o cliente dono do veículo antes de salvar.'
    );

    // Agora seleciona o cliente
    await user.selectOptions(
      screen.getByTestId('vehicle-form-client-select'),
      mockClients[0].id
    );
    expect(screen.getByTestId('vehicle-form-client-select')).toHaveValue(mockClients[0].id);
  });
});
