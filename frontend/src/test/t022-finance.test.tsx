import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { saveTokens } from '../api/client';
import type {
  CashMovementResponse,
  CashRegisterCloseResponse,
  CashRegisterResponse,
  ClientDetailResponse,
  DreReportResponse,
  PaginatedReceivablesResponse,
  ReceivablePaymentReceiptResponse,
  ReceivableResponse,
  ReceivablesReportResponse,
  TokenResponse,
  UnitModuleResponse,
  UnitResponse,
  WorkOrderReceiptResponse,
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
    module_code: 'cash_register',
    name: 'Caixa Diário',
    description: 'Controle de caixa',
    phase: 4,
    is_enabled: true,
    depends_on: [],
    active_dependents: [],
    owner_only: true,
  },
  {
    module_code: 'receivables',
    name: 'Fiado (A Receber)',
    description: 'Controle de fiado',
    phase: 4,
    is_enabled: true,
    depends_on: ['cash_register'],
    active_dependents: [],
    owner_only: false,
  },
  {
    module_code: 'receipts',
    name: 'Recibos em PDF',
    description: 'Comprovantes de serviço e pagamento',
    phase: 4,
    is_enabled: true,
    depends_on: [],
    active_dependents: [],
    owner_only: false,
  },
  {
    module_code: 'reports',
    name: 'Relatórios e Lucro',
    description: 'DRE e lucratividade',
    phase: 4,
    is_enabled: true,
    depends_on: ['cash_register', 'receivables'],
    active_dependents: [],
    owner_only: true,
  },
];

const mockCashRegisterOpen: CashRegisterResponse = {
  id: 'cr-1111',
  unit_id: mockUnits[0].id,
  user_id: mockOwnerToken.user.id,
  opened_at: '2026-11-17T08:00:00Z',
  closed_at: null,
  initial_balance: 100.0,
  current_balance: 480.0,
  total_inflows: 620.0,
  total_outflows: 140.0,
  status: 'OPEN',
  notes: 'Troco inicial conferido',
  movements: [
    {
      id: 'mov-1',
      cash_register_id: 'cr-1111',
      type: 'INFLOW',
      amount: 40.0,
      payment_method: 'DINHEIRO',
      category: 'Conserto de Pneu',
      description: 'Remendo a quente Gol prata',
      user_id: mockOwnerToken.user.id,
      created_at: '2026-11-17T09:30:00Z',
    },
    {
      id: 'mov-2',
      cash_register_id: 'cr-1111',
      type: 'OUTFLOW',
      amount: 25.0,
      payment_method: 'DINHEIRO',
      category: 'Marmita / Almoço',
      description: 'Almoço da equipe',
      user_id: mockOwnerToken.user.id,
      created_at: '2026-11-17T12:00:00Z',
    },
  ],
};

const offsetDateIso = (days: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T00:00:00Z`;
};

const mockReceivables: ReceivableResponse[] = [
  {
    id: 'rec-1',
    unit_id: mockUnits[0].id,
    client_id: 'client-1',
    client_name: 'Carlos Alberto',
    original_amount: 380.0,
    current_balance: 240.0,
    status: 'PARTIALLY_PAID',
    due_date: offsetDateIso(-7), // Vencido
    description: 'Serviço de alinhamento e 2 pneus',
    work_order_id: 'wo-42',
    created_at: '2026-11-01T10:00:00Z',
  },
  {
    id: 'rec-2',
    unit_id: mockUnits[0].id,
    client_id: 'client-2',
    client_name: 'Beatriz Lima',
    original_amount: 150.0,
    current_balance: 150.0,
    status: 'PENDING',
    due_date: offsetDateIso(15), // A vencer
    description: 'Conserto de estepe e válvula',
    created_at: '2026-11-15T14:00:00Z',
  },
];

const mockClient1: ClientDetailResponse = {
  id: 'client-1',
  full_name: 'Carlos Alberto',
  nickname: 'Carlão',
  phone: '11999998888',
  cpf_cnpj: '123.456.789-00',
  notes: 'Cliente antigo do bairro',
  credit_limit: '200.00', // Limite 200, dívida 240 => excedido!
  is_active: true,
  vehicles_count: 1,
  created_at: '2026-11-01T10:00:00Z',
  vehicles: [],
};

const mockWorkOrderReceipt: WorkOrderReceiptResponse = {
  work_order_id: 'wo-42',
  order_number: 'REC-0142',
  unit_name: 'Borracharia São José',
  unit_cnpj: '12.345.678/0001-90',
  unit_phone: '(11) 99999-8888',
  client_name: 'Carlos Alberto',
  client_phone: '11999998888',
  vehicle_plate: 'ABC-1234',
  vehicle_model: 'Gol Prata',
  items: [
    {
      name: 'Conserto de Pneu Traseiro Dir.',
      quantity: 1,
      unit_price: 40.0,
      total_price: 40.0,
    },
    {
      name: 'Bico Válvula Premium',
      quantity: 1,
      unit_price: 15.0,
      total_price: 15.0,
    },
  ],
  total_amount: 55.0,
  payment_method: 'PIX',
  completed_at: '2026-11-17T15:42:00Z',
};

const mockPaymentReceipt: ReceivablePaymentReceiptResponse = {
  payment_id: 'pay-999',
  receivable_id: 'rec-1',
  unit_name: 'Borracharia São José',
  client_name: 'Carlos Alberto',
  amount_paid: 100.0,
  remaining_balance: 140.0,
  payment_method: 'DINHEIRO',
  paid_at: '2026-11-17T16:00:00Z',
};

const mockDreReport: DreReportResponse = {
  start_date: '2026-11-01',
  end_date: '2026-11-17',
  gross_revenue: 14850.0,
  parts_cost: 6200.0,
  gross_margin: 8650.0,
  gross_margin_percent: 58.2,
  operating_expenses: 1150.0,
  net_profit: 7500.0,
  net_margin_percent: 50.5,
};

const mockReceivablesReport: ReceivablesReportResponse = {
  total_receivable: 3420.0,
  overdue_amount: 1240.0,
  overdue_count: 3,
  clients_summary: [
    {
      client_id: 'client-1',
      client_name: 'Carlos Alberto',
      total_debt: 240.0,
      overdue_debt: 240.0,
      oldest_due_date: '2026-11-10T00:00:00Z',
    },
  ],
};

describe('T-022 — Frontend dos Módulos de Caixa, Fiado, Recibos e Relatórios — Fase 4', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const setupBaseFetch = (options?: {
    cashRegister?: CashRegisterResponse | null;
    receivables?: ReceivableResponse[];
    clientDetail?: ClientDetailResponse;
    workOrderReceipt?: WorkOrderReceiptResponse;
    paymentReceipt?: ReceivablePaymentReceiptResponse;
    dreReport?: DreReportResponse;
    receivablesReport?: ReceivablesReportResponse;
    role?: 'OWNER' | 'EMPLOYEE';
  }) => {
    const userRole = options?.role || 'OWNER';
    const activeToken = userRole === 'OWNER' ? mockOwnerToken : mockEmployeeToken;
    saveTokens(activeToken);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method?.toUpperCase() || 'GET';

      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(activeToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModulesEnabled), { status: 200 });
      }

      // Cash register
      if (url.includes('/cash-registers/current')) {
        if (options?.cashRegister === null) {
          return new Response(JSON.stringify({ message: 'No open register' }), { status: 404 });
        }
        return new Response(JSON.stringify(options?.cashRegister || mockCashRegisterOpen), {
          status: 200,
        });
      }
      if (url.includes('/cash-registers/open') && method === 'POST') {
        return new Response(JSON.stringify(mockCashRegisterOpen), { status: 200 });
      }
      if (url.includes('/cash-registers/movements') && method === 'POST') {
        const movementRes: CashMovementResponse = {
          id: 'mov-new',
          cash_register_id: 'cr-1111',
          type: 'INFLOW',
          amount: 50.0,
          payment_method: 'DINHEIRO',
          category: 'Venda Balcão',
          user_id: activeToken.user.id,
          created_at: new Date().toISOString(),
        };
        return new Response(JSON.stringify(movementRes), { status: 201 });
      }
      if (url.includes('/cash-registers/close') && method === 'POST') {
        const closeRes: CashRegisterCloseResponse = {
          cash_register: { ...mockCashRegisterOpen, status: 'CLOSED' },
          expected_balance: 480.0,
          counted_cash: 480.0,
          difference: 0,
          status: 'EXACT',
        };
        return new Response(JSON.stringify(closeRes), { status: 200 });
      }

      // Receivables
      if (url.includes('/receivables/') && url.includes('/payments') && method === 'POST') {
        return new Response(
          JSON.stringify({
            id: 'pay-999',
            receivable_id: 'rec-1',
            amount: 100.0,
            payment_method: 'CASH',
            user_id: activeToken.user.id,
            created_at: new Date().toISOString(),
          }),
          { status: 201 }
        );
      }
      if (url.includes('/receivables') && method === 'POST') {
        const parsed = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
        const createdRec: ReceivableResponse = {
          id: 'rec-avulso-1',
          unit_id: mockUnits[0].id,
          client_id: parsed.client_id ?? null,
          client_name: parsed.customer_name || 'Cliente Avulso',
          client_phone: parsed.customer_phone || null,
          original_amount: Number(parsed.amount || 0),
          current_balance: Number(parsed.amount || 0),
          status: 'PENDING',
          due_date: parsed.due_date || offsetDateIso(7),
          description: parsed.description || 'Fiado avulso',
          created_at: new Date().toISOString(),
        };
        return new Response(JSON.stringify(createdRec), { status: 201 });
      }
      if (url.includes('/clients?')) {
        return new Response(JSON.stringify({ items: [mockClient1], total: 1, page: 1, page_size: 100 }), {
          status: 200,
        });
      }
      if (url.includes('/receivables')) {
        let items = options?.receivables || mockReceivables;
        if (url.includes('client_id=')) {
          const match = url.match(/client_id=([^&]+)/);
          if (match) {
            items = items.filter((r) => r.client_id === match[1]);
          }
        }
        const total = items.reduce((sum, r) => sum + r.current_balance, 0);
        const paginated: PaginatedReceivablesResponse = {
          items,
          total: items.length,
          page: 1,
          page_size: 50,
          total_debt: total,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      if (url.includes('/clients/client-1')) {
        return new Response(JSON.stringify(options?.clientDetail || mockClient1), { status: 200 });
      }

      // Receipts
      if (url.includes('/receipts/work-order/wo-42')) {
        return new Response(JSON.stringify(options?.workOrderReceipt || mockWorkOrderReceipt), {
          status: 200,
        });
      }
      if (url.includes('/receipts/receivable-payment/pay-999')) {
        return new Response(JSON.stringify(options?.paymentReceipt || mockPaymentReceipt), {
          status: 200,
        });
      }

      // Reports
      if (url.includes('/reports/dre')) {
        return new Response(JSON.stringify(options?.dreReport || mockDreReport), { status: 200 });
      }
      if (url.includes('/reports/receivables')) {
        return new Response(JSON.stringify(options?.receivablesReport || mockReceivablesReport), {
          status: 200,
        });
      }

      return new Response(JSON.stringify({}), { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  /* -------------------------------------------------------------------------
   * 1. CAIXA DIÁRIO (cash_register — SEMPRE ABERTO)
   * ----------------------------------------------------------------------- */
  it('opera em modo sempre aberto mesmo sem caixa prévio e não exibe botões de abrir/fechar caixa', async () => {
    setupBaseFetch({ cashRegister: null });

    render(
      <MemoryRouter initialEntries={['/caixa']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('cash-always-open-badge')).toBeInTheDocument();
      expect(screen.getByTestId('cash-new-inflow-button')).toBeInTheDocument();
    });

    expect(screen.queryByTestId('cash-open-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cash-close-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('redireciona aviso amigável de caixa contínuo nas rotas legadas /caixa/abrir e /caixa/fechar', async () => {
    setupBaseFetch({ cashRegister: mockCashRegisterOpen });

    render(
      <MemoryRouter initialEntries={['/caixa/abrir']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('cash-continuous-back-button')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('bottom-nav')).not.toBeInTheDocument();
  });

  it('exibe painel completo de caixa sempre aberto com saldo atual, entradas, saídas, botões de ação e extrato', async () => {
    setupBaseFetch({ cashRegister: mockCashRegisterOpen });

    render(
      <MemoryRouter initialEntries={['/caixa']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('cash-current-balance')).toHaveTextContent('R$ 480,00');
    });

    expect(screen.getByTestId('cash-total-inflows')).toHaveTextContent('R$ 620,00');
    expect(screen.getByTestId('cash-total-outflows')).toHaveTextContent('R$ 140,00');

    expect(screen.getByTestId('cash-new-inflow-button')).toBeInTheDocument();
    expect(screen.getByTestId('cash-new-outflow-button')).toBeInTheDocument();
    expect(screen.queryByTestId('cash-close-button')).not.toBeInTheDocument();

    // Extrato com movimentações
    expect(screen.getByTestId('cash-movements-list')).toBeInTheDocument();
    expect(screen.getByTestId('cash-movement-item-mov-1')).toHaveTextContent('Conserto de Pneu');
    expect(screen.getByTestId('cash-movement-item-mov-2')).toHaveTextContent('Marmita / Almoço');
  });

  it('permite registrar movimentação avulsa de entrada ou saída no caixa', async () => {
    const fetchMock = setupBaseFetch({ cashRegister: mockCashRegisterOpen });

    render(
      <MemoryRouter initialEntries={['/caixa/movimentacoes/nova?type=INFLOW']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('cash-movement-type-inflow')).toBeInTheDocument();
      expect(screen.getByTestId('cash-movement-type-outflow')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByTestId('cash-movement-amount-input'), '50.00');
    await userEvent.selectOptions(screen.getByTestId('cash-payment-method-select'), 'CASH');
    await userEvent.click(screen.getByTestId('cash-movement-submit-button'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/cash-registers/movements'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('exibe aviso de fechamento desativado na rota legada /caixa/fechar', async () => {
    setupBaseFetch({ cashRegister: mockCashRegisterOpen });

    render(
      <MemoryRouter initialEntries={['/caixa/fechar']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('cash-continuous-back-button')).toBeInTheDocument();
    });
  });

  it('bloqueia acesso ao módulo de Caixa para funcionário (EMPLOYEE) com tela ForbiddenScreen', async () => {
    setupBaseFetch({ role: 'EMPLOYEE' });

    render(
      <MemoryRouter initialEntries={['/caixa']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
      expect(screen.getByText('Área exclusiva dos donos')).toBeInTheDocument();
    });
  });

  /* -------------------------------------------------------------------------
   * 2. FIADO E CONTAS A RECEBER (receivables)
   * ----------------------------------------------------------------------- */
  it('exibe listagem de devedores no Fiado com total geral, contador de atrasos e atalho de WhatsApp', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/fiado']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('receivables-total-debt')).toHaveTextContent('R$ 390,00');
    });

    expect(screen.getByTestId('receivables-overdue-count')).toHaveTextContent('1');
    expect(screen.getByTestId('receivables-search-input')).toBeInTheDocument();
    expect(screen.getByTestId('receivables-filter-ALL')).toBeInTheDocument();
    expect(screen.getByTestId('receivables-filter-OVERDUE')).toBeInTheDocument();
    expect(screen.getByTestId('receivables-filter-UPCOMING')).toBeInTheDocument();

    // Cartão do devedor Carlos Alberto
    expect(screen.getByTestId('receivable-client-card-client-1')).toBeInTheDocument();
    expect(screen.getByTestId('receivable-whatsapp-shortcut-client-1')).toBeInTheDocument();

    // Regra da navegação única: BottomNav presente
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('permite cadastrar novo fiado avulso diretamente em /fiado sem vincular cliente obrigatório', async () => {
    const fetchMock = setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/fiado']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('receivable-new-button')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId('receivable-new-button'));
    await waitFor(() => {
      expect(screen.getByTestId('new-receivable-modal')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByTestId('receivable-customer-name-input'), 'João do Pátio');
    await userEvent.type(screen.getByTestId('receivable-amount-input'), '9500');
    await userEvent.click(screen.getByTestId('receivable-submit-button'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/receivables'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('exibe ficha do cliente com barra de limite de crédito estourado e botão de liberação do DONO', async () => {
    setupBaseFetch({ role: 'OWNER' });

    render(
      <MemoryRouter initialEntries={['/fiado/client-1']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-total-debt-amount')).toHaveTextContent('R$ 240,00');
    });

    expect(screen.getByTestId('client-credit-limit-bar')).toBeInTheDocument();
    // Limite de 200 com dívida de 240 -> alerta visível
    expect(screen.getByTestId('client-credit-limit-exceeded-alert')).toBeInTheDocument();

    // Dono tem botão para liberar excesso de crédito
    expect(screen.getByTestId('credit-limit-override-button')).toBeInTheDocument();

    // Botões de ação inferior na ficha
    expect(screen.getByTestId('client-debt-whatsapp-button')).toBeInTheDocument();
    expect(screen.getByTestId('client-debt-pay-button')).toBeInTheDocument();
  });

  it('oculta botão de liberação de crédito para funcionário (EMPLOYEE) em caso de limite estourado', async () => {
    setupBaseFetch({ role: 'EMPLOYEE' });

    render(
      <MemoryRouter initialEntries={['/fiado/client-1']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-credit-limit-exceeded-alert')).toBeInTheDocument();
    });

    // Funcionário não pode liberar fiado além do limite
    expect(screen.queryByTestId('credit-limit-override-button')).not.toBeInTheDocument();
  });

  it('permite amortizar ou quitar fiado via modal integrado com o caixa e atalho para recibo', async () => {
    const fetchMock = setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/fiado/client-1']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('client-debt-pay-button')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId('client-debt-pay-button'));

    // Modal de pagamento aberto
    await waitFor(() => {
      expect(screen.getByTestId('debt-payment-modal')).toBeInTheDocument();
    });

    expect(screen.getByTestId('debt-pay-full-chip')).toBeInTheDocument();
    expect(screen.getByTestId('debt-pay-partial-chip')).toBeInTheDocument();
    expect(screen.getByTestId('debt-payment-amount-input')).toBeInTheDocument();
    expect(screen.getByTestId('debt-payment-sync-cash-checkbox')).toBeChecked();

    // Seleciona Pix e confirma pagamento
    await userEvent.click(screen.getByTestId('debt-payment-method-PIX'));
    await userEvent.click(screen.getByTestId('debt-payment-submit-button'));

    // Verifica chamada da API e tela de sucesso com botão de recibo
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/receivables/rec-1/payments'),
        expect.objectContaining({ method: 'POST' })
      );
      expect(screen.getByTestId('debt-payment-receipt-button')).toBeInTheDocument();
    });
  });

  /* -------------------------------------------------------------------------
   * 3. RECIBOS E COMPROVANTES (receipts)
   * ----------------------------------------------------------------------- */
  it('exibe comprovante térmico monoespaçado de OS com itens, total e botões de impressão e WhatsApp', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/recibos/os/wo-42']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('receipt-container')).toBeInTheDocument();
    });

    expect(screen.getByTestId('receipt-number')).toHaveTextContent('#REC-0142');
    expect(screen.getByTestId('receipt-client-info')).toHaveTextContent('Carlos Alberto');
    expect(screen.getByTestId('receipt-items-list')).toBeInTheDocument();
    expect(screen.getByTestId('receipt-total-amount')).toHaveTextContent('R$ 55,00');
    expect(screen.getByTestId('receipt-payment-method')).toHaveTextContent('PIX');

    // Ações de impressão e envio
    expect(screen.getByTestId('receipt-print-button')).toBeInTheDocument();
    expect(screen.getByTestId('receipt-whatsapp-button')).toBeInTheDocument();

    // Sub-tela de recibo oculta BottomNav
    expect(screen.queryByTestId('bottom-nav')).not.toBeInTheDocument();
  });

  it('exibe comprovante térmico de pagamento de fiado com saldo devedor restante', async () => {
    setupBaseFetch();

    render(
      <MemoryRouter initialEntries={['/recibos/pagamentos/pay-999']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('receipt-container')).toBeInTheDocument();
    });

    expect(screen.getByTestId('receipt-client-info')).toHaveTextContent('Carlos Alberto');
    expect(screen.getByTestId('receipt-total-amount')).toHaveTextContent('R$ 100,00');
    expect(screen.getByText(/Saldo Devedor Restante:/)).toBeInTheDocument();
    expect(screen.getByTestId('receipt-print-button')).toBeInTheDocument();
  });

  /* -------------------------------------------------------------------------
   * 4. RELATÓRIOS GERENCIAIS E DRE (reports)
   * ----------------------------------------------------------------------- */
  it('exibe painel DRE com lucro líquido, faturamento bruto, custos e ranking para OWNER', async () => {
    setupBaseFetch({ role: 'OWNER' });

    render(
      <MemoryRouter initialEntries={['/relatorios']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('report-net-profit')).toHaveTextContent('R$ 7.500,00');
    });

    // Filtros de período
    expect(screen.getByTestId('reports-period-today')).toBeInTheDocument();
    expect(screen.getByTestId('reports-period-week')).toBeInTheDocument();
    expect(screen.getByTestId('reports-period-month')).toBeInTheDocument();
    expect(screen.getByTestId('reports-period-custom')).toBeInTheDocument();

    // Indicadores DRE
    expect(screen.getByTestId('report-gross-revenue')).toHaveTextContent('R$ 14.850,00');
    expect(screen.getByTestId('report-cost-parts')).toHaveTextContent('R$ 6.200,00');
    expect(screen.getByTestId('report-expenses-total')).toHaveTextContent('R$ 1.150,00');
    expect(screen.getByTestId('report-margin-percent')).toHaveTextContent('50.5%');

    // Seções complementares
    expect(screen.getByTestId('report-top-services-list')).toBeInTheDocument();
    expect(screen.getByTestId('report-top-products-list')).toBeInTheDocument();
    expect(screen.getByTestId('report-debt-summary')).toBeInTheDocument();
    expect(screen.getByTestId('report-overdue-clients-list')).toBeInTheDocument();

    // Tela-raiz com BottomNav
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('bloqueia acesso aos relatórios gerenciais e DRE para funcionário (EMPLOYEE) com ForbiddenScreen', async () => {
    setupBaseFetch({ role: 'EMPLOYEE' });

    render(
      <MemoryRouter initialEntries={['/relatorios']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
      expect(screen.getByText('Área exclusiva dos donos')).toBeInTheDocument();
    });
  });
});
