import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { saveTokens } from '../api/client';
import type {
  ClientResponse,
  PaginatedClientsResponse,
  PaginatedVehiclesResponse,
  ScheduleConvertToWorkOrderResponse,
  ScheduleListResponse,
  ScheduleResponse,
  TokenResponse,
  UnitModuleResponse,
  UnitResponse,
  VehicleResponse,
} from '../api/schema';

const mockUnits: UnitResponse[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'borracharia',
    name: 'Borracharia São José',
    phone: '11999990000',
    address: 'Rua das Oficinas, 120',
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
    module_code: 'scheduling',
    name: 'Agenda de Serviços',
    description: 'Marcação de horários de atendimento',
    phase: 5,
    is_enabled: true,
    depends_on: ['work_orders'],
    active_dependents: [],
    owner_only: false,
  },
];

const mockClients: ClientResponse[] = [
  {
    id: 'client-1',
    full_name: 'Carlos Alberto Silva',
    nickname: 'Carlão',
    phone: '11999998888',
    cpf_cnpj: '123.456.789-00',
    notes: null,
    vehicles_count: 1,
    is_active: true,
    created_at: '2026-11-01T10:00:00Z',
  },
  {
    id: 'client-2',
    full_name: 'Beatriz Lima',
    nickname: 'Bia',
    phone: '11988887777',
    cpf_cnpj: '987.654.321-99',
    notes: null,
    vehicles_count: 1,
    is_active: true,
    created_at: '2026-11-02T10:00:00Z',
  },
];

const mockVehicles: VehicleResponse[] = [
  {
    id: 'veh-1',
    client_id: 'client-1',
    client_name: 'Carlos Alberto Silva',
    license_plate: 'ABC-1D23',
    vehicle_type: 'CAR',
    brand: 'Volkswagen',
    model: 'Gol 1.6 Prata',
    year: 2020,
    color: 'Prata',
    notes: null,
    is_active: true,
    created_at: '2026-11-01T10:00:00Z',
  },
  {
    id: 'veh-2',
    client_id: 'client-2',
    client_name: 'Beatriz Lima',
    license_plate: 'XYZ-9876',
    vehicle_type: 'CAR',
    brand: 'Fiat',
    model: 'Uno Mille',
    year: 2018,
    color: 'Branco',
    notes: null,
    is_active: true,
    created_at: '2026-11-02T10:00:00Z',
  },
];

const nowLocal = new Date();
const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

const mockSchedules: ScheduleResponse[] = [
  {
    id: 'sch-1',
    unit_id: mockUnits[0].id,
    client_id: 'client-1',
    client_name: 'Carlos Alberto Silva',
    client_phone: '11999998888',
    vehicle_id: 'veh-1',
    vehicle_plate: 'ABC-1D23',
    vehicle_model: 'Gol 1.6 Prata',
    scheduled_date: todayStr,
    scheduled_time: '09:00',
    estimated_duration_minutes: 60,
    service_description: 'Troca de 2 pneus dianteiros + alinhamento',
    notes: 'Cliente aguardará na sala de espera',
    status: 'CONFIRMED',
    work_order_id: null,
    work_order_number: null,
    created_by: mockOwnerToken.user.id,
    created_at: '2026-11-17T08:00:00Z',
  },
  {
    id: 'sch-2',
    unit_id: mockUnits[0].id,
    client_id: 'client-2',
    client_name: 'Beatriz Lima',
    client_phone: '11988887777',
    vehicle_id: 'veh-2',
    vehicle_plate: 'XYZ-9876',
    vehicle_model: 'Uno Mille',
    scheduled_date: todayStr,
    scheduled_time: '14:00',
    estimated_duration_minutes: 30,
    service_description: 'Conserto simples de furo no pneu traseiro',
    notes: null,
    status: 'SCHEDULED',
    work_order_id: null,
    work_order_number: null,
    created_by: mockOwnerToken.user.id,
    created_at: '2026-11-17T08:30:00Z',
  },
];

describe('T-027 — Frontend do Módulo de Agendamentos e PWA Final — Fase 5', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const setupBaseFetch = (options?: {
    schedules?: ScheduleResponse[];
  }) => {
    saveTokens(mockOwnerToken);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method?.toUpperCase() || 'GET';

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
        const paginated: PaginatedClientsResponse = {
          items: mockClients,
          total: mockClients.length,
          page: 1,
          page_size: 100,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      if (url.includes('/vehicles')) {
        const paginated: PaginatedVehiclesResponse = {
          items: mockVehicles,
          total: mockVehicles.length,
          page: 1,
          page_size: 100,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }

      // Scheduling endpoints
      if (url.includes('/convert-to-work-order') && method === 'POST') {
        const convertRes: ScheduleConvertToWorkOrderResponse = {
          schedule_id: 'sch-1',
          work_order_id: 'wo-new-999',
          work_order_number: 105,
          message: 'OS criada com sucesso a partir do agendamento.',
        };
        return new Response(JSON.stringify(convertRes), { status: 200 });
      }

      if (url.includes('/work-orders/')) {
        return new Response(
          JSON.stringify({
            id: 'wo-new-999',
            number: 105,
            unit_id: mockUnits[0].id,
            client_id: 'client-1',
            client_name: 'Carlos Alberto Silva',
            vehicle_id: 'veh-1',
            vehicle_plate: 'ABC-1D23',
            vehicle_model: 'Gol 1.6 Prata',
            status: 'OPEN',
            notes: null,
            subtotal_services: '0.00',
            subtotal_products: '0.00',
            discount_amount: '0.00',
            total_amount: '0.00',
            items: [],
            events: [],
            created_at: new Date().toISOString(),
          }),
          { status: 200 }
        );
      }

      if (url.includes('/schedules') && method === 'POST') {
        const created: ScheduleResponse = {
          id: 'sch-created',
          unit_id: mockUnits[0].id,
          client_id: 'client-1',
          client_name: 'Carlos Alberto Silva',
          client_phone: '11999998888',
          vehicle_id: 'veh-1',
          vehicle_plate: 'ABC-1D23',
          vehicle_model: 'Gol 1.6 Prata',
          scheduled_date: todayStr,
          scheduled_time: '10:00',
          estimated_duration_minutes: 60,
          service_description: 'Balanceamento e rodízio',
          status: 'SCHEDULED',
          created_by: mockOwnerToken.user.id,
          created_at: new Date().toISOString(),
        };
        return new Response(JSON.stringify(created), { status: 201 });
      }

      if (url.includes('/schedules')) {
        const listRes: ScheduleListResponse = {
          items: options?.schedules !== undefined ? options.schedules : mockSchedules,
          total: (options?.schedules !== undefined ? options.schedules : mockSchedules).length,
        };
        return new Response(JSON.stringify(listRes), { status: 200 });
      }

      return new Response(JSON.stringify({}), { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  /* -------------------------------------------------------------------------
   * 1. LISTAGEM DE AGENDAMENTOS (/agendamentos)
   * ----------------------------------------------------------------------- */
  it('exibe listagem de agendamentos com navegação de data, abas de filtro, cards e sem barra dupla (DEC-006)', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/agendamentos']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    // Botão de novo agendamento
    await waitFor(
      () => {
        expect(screen.getByTestId('schedule-new-button')).toBeInTheDocument();
      },
      { timeout: 4000 }
    );

    // Navegação de datas táteis
    expect(screen.getByTestId('schedule-date-prev')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-date-prev')).toHaveClass('min-h-[48px]');
    expect(screen.getByTestId('schedule-date-today')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-date-today')).toHaveClass('min-h-[48px]');
    expect(screen.getByTestId('schedule-date-next')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-date-next')).toHaveClass('min-h-[48px]');
    expect(screen.getByTestId('schedule-date-picker-input')).toBeInTheDocument();

    // Filtros de status
    expect(screen.getByTestId('schedule-filter-all')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-filter-scheduled')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-filter-in-attendance')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-filter-completed')).toBeInTheDocument();

    // Container de lista e cards
    expect(screen.getByTestId('schedule-list')).toBeInTheDocument();

    // Card do Carlos Alberto
    await waitFor(() => {
      expect(screen.getAllByTestId('schedule-card-time')[0]).toBeInTheDocument();
    });
    const timeElements = screen.getAllByTestId('schedule-card-time');
    expect(timeElements[0]).toHaveTextContent('09:00');

    const statusElements = screen.getAllByTestId('schedule-card-status');
    expect(statusElements[0]).toHaveTextContent('Confirmado');

    const clientElements = screen.getAllByTestId('schedule-card-client');
    expect(clientElements[0]).toHaveTextContent('Carlos Alberto Silva');

    const vehicleElements = screen.getAllByTestId('schedule-card-vehicle');
    expect(vehicleElements[0]).toHaveTextContent('Gol 1.6 Prata');

    const serviceElements = screen.getAllByTestId('schedule-card-service');
    expect(serviceElements[0]).toHaveTextContent('Troca de 2 pneus dianteiros');

    // Ações rápidas no card
    expect(screen.getAllByTestId('schedule-convert-os-button')[0]).toBeInTheDocument();
    expect(screen.getAllByTestId('schedule-whatsapp-button')[0]).toBeInTheDocument();

    // Regra da Navegação Única (DEC-006): BottomNav visível
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('exibe estado vazio amigável quando não há agendamentos na data selecionada', async () => {
    setupBaseFetch({ schedules: [] });

    render(
      <MemoryRouter initialEntries={['/agendamentos']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('schedule-empty-state')).toBeInTheDocument();
      expect(screen.getByText(/Nenhum agendamento para este dia/i)).toBeInTheDocument();
    });
  });

  /* -------------------------------------------------------------------------
   * 2. NOVO AGENDAMENTO (/agendamentos/novo)
   * ----------------------------------------------------------------------- */
  it('permite preencher formulário de novo agendamento com chips rápidos de horário e salva com sucesso', async () => {
    const fetchMock = setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/agendamentos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Carlos Alberto Silva/i })).toBeInTheDocument();
    });

    // Sub-tela oculta BottomNav e exibe botões na barra de ação inferior de 56px (DEC-006)
    expect(screen.queryByTestId('bottom-nav')).not.toBeInTheDocument();
    expect(screen.getByTestId('schedule-form-cancel-button')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-form-submit-button')).toBeInTheDocument();

    // Seleciona cliente Carlos
    await userEvent.selectOptions(screen.getByTestId('schedule-client-select'), 'client-1');

    // Seleciona veículo vinculado Gol
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Gol 1\.6 Prata/i })).toBeInTheDocument();
    });
    await userEvent.selectOptions(screen.getByTestId('schedule-vehicle-select'), 'veh-1');

    // Seleciona chip rápido de horário 10:00
    expect(screen.getByTestId('schedule-time-chip-1000')).toHaveClass('min-h-[48px]');
    await userEvent.click(screen.getByTestId('schedule-time-chip-1000'));
    expect(screen.getByTestId('schedule-time-input')).toHaveValue('10:00');

    // Preenche serviço solicitado
    await userEvent.type(
      screen.getByTestId('schedule-service-description-input'),
      'Balanceamento e rodízio'
    );

    // Submete formulário
    await userEvent.click(screen.getByTestId('schedule-form-submit-button'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/schedules'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('emite alerta de validação relacional quando o veículo selecionado não pertence ao cliente informado', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/agendamentos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Carlos Alberto Silva/i })).toBeInTheDocument();
    });

    // Seleciona cliente 1 (Carlos), mas seleciona veículo de Beatriz (veh-2)
    await userEvent.selectOptions(screen.getByTestId('schedule-client-select'), 'client-1');
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Uno Mille/i })).toBeInTheDocument();
    });
    await userEvent.selectOptions(screen.getByTestId('schedule-vehicle-select'), 'veh-2');

    // Deve exibir alerta visual de incompatibilidade relacional
    await waitFor(() => {
      expect(screen.getByTestId('schedule-mismatch-alert')).toBeInTheDocument();
      expect(
        screen.getByText(/O veículo selecionado não pertence ao cliente informado/i)
      ).toBeInTheDocument();
    });
  });

  it('preenche automaticamente o cliente proprietário quando o veículo é selecionado primeiro', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/agendamentos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Uno Mille/i })).toBeInTheDocument();
    });

    await userEvent.selectOptions(screen.getByTestId('schedule-vehicle-select'), 'veh-2');

    expect(screen.getByTestId('schedule-client-select')).toHaveValue('client-2');
    expect(screen.queryByTestId('schedule-mismatch-alert')).not.toBeInTheDocument();
  });

  /* -------------------------------------------------------------------------
   * 3. CONVERSÃO EM ORDEM DE SERVIÇO EM 1 TOQUE
   * ----------------------------------------------------------------------- */
  it('abre modal de confirmação e converte agendamento em Ordem de Serviço em 1 toque redirecionando para a OS', async () => {
    const fetchMock = setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/agendamentos']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByTestId('schedule-convert-os-button')[0]).toBeInTheDocument();
    });

    // Toca em [⚡ Abrir OS]
    await userEvent.click(screen.getAllByTestId('schedule-convert-os-button')[0]);

    // Modal de confirmação aberto
    await waitFor(() => {
      expect(screen.getByTestId('schedule-convert-confirm-modal')).toBeInTheDocument();
      expect(screen.getByText(/Dar Entrada no Veículo e Abrir OS/i)).toBeInTheDocument();
    });

    // Confirma conversão
    await userEvent.click(screen.getByTestId('schedule-convert-modal-confirm'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/schedules/sch-1/convert-to-work-order'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  /* -------------------------------------------------------------------------
   * 4. PWA E CONECTIVIDADE OFFLINE
   * ----------------------------------------------------------------------- */
  it('não exibe banner de instalação PWA na Home e mantém instalação com guia Safari iOS dentro de Ajustes', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/configuracoes']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    // Banner antigo não aparece na Home; botão de instalação fica dentro de Ajustes
    expect(screen.queryByTestId('pwa-install-banner')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('settings-install-app-card')).toBeInTheDocument();
      expect(screen.getByTestId('settings-install-app-button')).toBeInTheDocument();
    });

    // Tocar no botão de instalação sem prompt de desktop abre modal de instruções iOS
    await userEvent.click(screen.getByTestId('settings-install-app-button'));

    await waitFor(() => {
      expect(screen.getByTestId('ios-install-guide-modal')).toBeInTheDocument();
      expect(screen.getByText(/iPhone \/ iPad \(Safari\)/i)).toBeInTheDocument();
    });
  });
});
