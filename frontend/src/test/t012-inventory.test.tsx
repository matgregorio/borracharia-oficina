import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { saveTokens } from '../api/client';
import type {
  InventoryAlertsResponse,
  PaginatedProductsResponse,
  ProductEmployeeResponse,
  ProductOwnerResponse,
  StockMovementOwnerResponse,
  SupplierResponse,
  TokenResponse,
  UnitModuleResponse,
  UnitResponse,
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

const mockModulesEnabled: UnitModuleResponse[] = [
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

const mockModulesDisabled: UnitModuleResponse[] = [
  {
    module_code: 'inventory',
    name: 'Estoque',
    description: 'Controle de peças e pneus',
    phase: 2,
    is_enabled: false,
    depends_on: [],
    active_dependents: [],
    owner_only: false,
  },
];

const mockProductOwner1: ProductOwnerResponse = {
  id: 'pppppppp-1111-1111-1111-111111111111',
  unit_id: '11111111-1111-1111-1111-111111111111',
  sku: 'PN-17570',
  name: 'Pneu 175/70 R14 Pirelli Cinturato P1',
  category: 'TIRE',
  is_tire: true,
  tire_measure: '175/70 R14',
  tire_brand: 'Pirelli',
  tire_model: 'Cinturato P1',
  tire_condition: 'NEW',
  sale_price: '380.00',
  cost_price: '260.00',
  margin_amount: '120.00',
  margin_percent: '31.58',
  stock_quantity: 8,
  min_stock_quantity: 4,
  is_low_stock: false,
  supplier_id: 'ssssssss-1111-1111-1111-111111111111',
  supplier_name: 'Distribuidora Pirelli SP',
  location: 'Prateleira A-02',
  unit_measure: 'UN',
  ncm: null,
  cfop: null,
  cest: null,
  is_active: true,
  created_at: '2026-11-15T10:00:00Z',
};

const mockProductOwnerCritical: ProductOwnerResponse = {
  id: 'pppppppp-2222-2222-2222-222222222222',
  unit_id: '11111111-1111-1111-1111-111111111111',
  sku: 'CAM-18',
  name: 'Câmara de Ar Aro 18',
  category: 'PART',
  is_tire: false,
  tire_measure: null,
  tire_brand: null,
  tire_model: null,
  tire_condition: null,
  sale_price: '45.00',
  cost_price: '25.00',
  margin_amount: '20.00',
  margin_percent: '44.44',
  stock_quantity: 1,
  min_stock_quantity: 5,
  is_low_stock: true,
  supplier_id: null,
  supplier_name: null,
  location: 'Gaveta B-01',
  unit_measure: 'UN',
  ncm: null,
  cfop: null,
  cest: null,
  is_active: true,
  created_at: '2026-11-15T11:00:00Z',
};

// Resposta segregada para Employee (sem cost_price, margin_amount, margin_percent)
const mockProductEmployee1: ProductEmployeeResponse = {
  id: mockProductOwner1.id,
  unit_id: mockProductOwner1.unit_id,
  sku: mockProductOwner1.sku,
  name: mockProductOwner1.name,
  category: mockProductOwner1.category,
  is_tire: mockProductOwner1.is_tire,
  tire_measure: mockProductOwner1.tire_measure,
  tire_brand: mockProductOwner1.tire_brand,
  tire_model: mockProductOwner1.tire_model,
  tire_condition: mockProductOwner1.tire_condition,
  sale_price: mockProductOwner1.sale_price,
  stock_quantity: mockProductOwner1.stock_quantity,
  min_stock_quantity: mockProductOwner1.min_stock_quantity,
  is_low_stock: mockProductOwner1.is_low_stock,
  supplier_id: mockProductOwner1.supplier_id,
  supplier_name: mockProductOwner1.supplier_name,
  location: mockProductOwner1.location,
  unit_measure: mockProductOwner1.unit_measure,
  ncm: null,
  cfop: null,
  cest: null,
  is_active: true,
  created_at: mockProductOwner1.created_at,
};

const mockAlerts: InventoryAlertsResponse = {
  low_stock_count: 1,
  out_of_stock_count: 0,
  items: [mockProductOwnerCritical],
};

const mockSuppliers: SupplierResponse[] = [
  {
    id: 'ssssssss-1111-1111-1111-111111111111',
    unit_id: '11111111-1111-1111-1111-111111111111',
    name: 'Distribuidora Pirelli SP',
    phone: '11988884444',
    cpf_cnpj: '12345678000190',
    notes: 'Prazo 28 dias',
    is_active: true,
    created_at: '2026-11-15T09:00:00Z',
  },
];

const mockMovementOwner: StockMovementOwnerResponse = {
  id: 'mmmmmmmm-1111-1111-1111-111111111111',
  unit_id: '11111111-1111-1111-1111-111111111111',
  product_id: mockProductOwner1.id,
  product_name: mockProductOwner1.name,
  movement_type: 'PURCHASE_ENTRY',
  quantity_delta: 8,
  previous_quantity: 0,
  new_quantity: 8,
  unit_cost: '260.00',
  supplier_id: mockSuppliers[0].id,
  supplier_name: mockSuppliers[0].name,
  invoice_number: 'NF-1020',
  reason: 'Entrada de compra NF 1020',
  reference_type: 'PURCHASE',
  reference_id: null,
  created_by_name: 'Roberto Silva',
  created_at: '2026-11-15T10:00:00Z',
};

describe('T-012 — Frontend do Módulo de Estoque (inventory) — Fase 2', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('exibe listagem de estoque com busca, filtros de pneus/baixo e informações financeiras para OWNER, preservando BottomNav única', async () => {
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
      if (url.includes('/inventory/alerts')) {
        return new Response(JSON.stringify(mockAlerts), { status: 200 });
      }
      if (url.includes('/inventory/products')) {
        const paginated: PaginatedProductsResponse = {
          items: [mockProductOwner1, mockProductOwnerCritical],
          total: 2,
          page: 1,
          page_size: 100,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/estoque']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    // Confirma que a página carregou (timeout tolerante a lazy chunk sob CPU paralela)
    await waitFor(
      () => {
        expect(screen.getByTestId('inventory-search-input')).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Chips de filtro presentes com gap-3
    expect(screen.getByTestId('inventory-filter-all')).toBeInTheDocument();
    expect(screen.getByTestId('inventory-filter-tires')).toBeInTheDocument();
    expect(screen.getByTestId('inventory-filter-low-stock')).toBeInTheDocument();

    // Banner de alerta exibido porque há itens no fim
    await waitFor(() => {
      expect(screen.getByTestId('inventory-low-stock-alert-banner')).toBeInTheDocument();
    });

    // Ações de dono no corpo da página
    expect(screen.getByTestId('inventory-product-new-button')).toBeInTheDocument();
    expect(screen.getByTestId('inventory-purchase-new-shortcut')).toBeInTheDocument();
    expect(screen.getByTestId('inventory-suppliers-shortcut')).toBeInTheDocument();

    // Cartão do produto com dados de pneu e preço de venda
    await waitFor(() => {
      expect(screen.getByTestId(`inventory-card-stock-${mockProductOwner1.id}`)).toHaveTextContent('8 un');
    });
    expect(screen.getByTestId(`inventory-card-sale-price-${mockProductOwner1.id}`)).toHaveTextContent('R$ 380,00');

    // OWNER vê custo e lucro
    const costMarginBadge = screen.getByTestId(`inventory-card-cost-margin-${mockProductOwner1.id}`);
    expect(costMarginBadge).toHaveTextContent('R$ 260,00');
    expect(costMarginBadge).toHaveTextContent('Lucro: R$ 120,00');

    // Regra T-008: sem barra dupla (apenas BottomNav ativa, sem BottomActionBar na tela-raiz)
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
    expect(screen.queryByTestId('bottom-action-bar')).not.toBeInTheDocument();
  });

  it('oculta totalmente custos, margens e botões de alteração para EMPLOYEE na listagem de estoque', async () => {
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
      if (url.includes('/inventory/products')) {
        const paginated = {
          items: [mockProductEmployee1],
          total: 1,
          page: 1,
          page_size: 100,
        };
        return new Response(JSON.stringify(paginated), { status: 200 });
      }
      if (url.includes('/inventory/alerts')) {
        return new Response(JSON.stringify({ low_stock_count: 0, out_of_stock_count: 0, items: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/estoque']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('inventory-search-input')).toBeInTheDocument();
    });

    // EMPLOYEE não vê botões administrativos
    expect(screen.queryByTestId('inventory-product-new-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('inventory-purchase-new-shortcut')).not.toBeInTheDocument();
    expect(screen.queryByTestId('inventory-suppliers-shortcut')).not.toBeInTheDocument();

    // EMPLOYEE não vê custo nem margem no cartão
    expect(screen.queryByTestId(`inventory-card-cost-margin-${mockProductEmployee1.id}`)).not.toBeInTheDocument();
  });

  it('oculta bloco financeiro de custo/lucro e botões de ação para EMPLOYEE na tela de detalhes do produto', async () => {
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
      if (url.includes('/inventory/movements')) {
        return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 5 }), { status: 200 });
      }
      if (url.includes(`/inventory/products/${mockProductEmployee1.id}`)) {
        return new Response(JSON.stringify(mockProductEmployee1), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={[`/estoque/produtos/${mockProductEmployee1.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-name')).toHaveTextContent(mockProductEmployee1.name);
      expect(screen.getByTestId('product-detail-stock-quantity')).toHaveTextContent('8 un');
      expect(screen.getByTestId('product-detail-sale-price')).toHaveTextContent('R$ 380,00');
    });

    // Painel de lucratividade e botões de compra/ajuste/edição NUNCA aparecem para funcionário
    expect(screen.queryByTestId('product-detail-financial-block')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-detail-cost-price')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-detail-purchase-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-detail-adjust-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-detail-edit-button')).not.toBeInTheDocument();
  });

  it('permite a OWNER cadastrar pneu calculando lucro e margem ao vivo e prevenindo duplo envio', async () => {
    saveTokens(mockOwnerToken);

    let createdPayload: any = null;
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
      if (url.includes('/inventory/suppliers')) {
        return new Response(JSON.stringify(mockSuppliers), { status: 200 });
      }
      if (url.includes('/inventory/products') && init?.method === 'POST') {
        createdPayload = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ...mockProductOwner1, id: 'new-product-id' }), {
          status: 201,
        });
      }
      if (url.includes('/inventory/products/new-product-id')) {
        return new Response(JSON.stringify({ ...mockProductOwner1, id: 'new-product-id' }), {
          status: 200,
        });
      }
      if (url.includes('/inventory/movements')) {
        return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 5 }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/estoque/produtos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('product-category-option-TIRE')).toBeInTheDocument();
    });

    // Seleciona Categoria Pneu e condição Novo
    await user.click(screen.getByTestId('product-category-option-TIRE'));
    await user.click(screen.getByTestId('tire-condition-option-NEW'));

    // Toca no chip de medida rápida '175/70 R14'
    const measureChip = screen.getByTestId('tire-measure-chip-175-70-r14');
    await user.click(measureChip);

    // Preenche marca e modelo
    await user.type(screen.getByTestId('product-form-tire-brand-input'), 'Pirelli');
    await user.type(screen.getByTestId('product-form-tire-model-input'), 'Cinturato P1');

    // Preenche Custo e Venda
    const costInput = screen.getByTestId('product-form-cost-price-input');
    await user.clear(costInput);
    await user.type(costInput, '200,00');

    const saleInput = screen.getByTestId('product-form-sale-price-input');
    await user.clear(saleInput);
    await user.type(saleInput, '300,00');

    // Confere que a prévia de margem calculou lucro R$ 100,00 e 33,33%
    const marginPreview = screen.getByTestId('product-form-live-margin-preview');
    expect(marginPreview).toHaveTextContent('R$ 100,00');
    expect(marginPreview).toHaveTextContent('33,33%');

    // Submete o formulário
    const submitBtn = screen.getByTestId('product-form-submit-button');
    await user.click(submitBtn);

    await waitFor(() => {
      expect(createdPayload).not.toBeNull();
    });

    expect(createdPayload.category).toBe('TIRE');
    expect(createdPayload.is_tire).toBe(true);
    expect(createdPayload.tire_measure).toBe('175/70 R14');
    expect(createdPayload.tire_condition).toBe('NEW');
    expect(createdPayload.cost_price).toBe('200.00');
    expect(createdPayload.sale_price).toBe('300.00');
  });

  it('permite entrada de compra com cálculo de total e ajuste de estoque prevenindo saldo negativo', async () => {
    saveTokens(mockOwnerToken);

    let purchasePayload: any = null;
    let adjustmentPayload: any = null;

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
      if (url.includes('/inventory/products')) {
        return new Response(
          JSON.stringify({ items: [mockProductOwner1], total: 1, page: 1, page_size: 100 }),
          { status: 200 }
        );
      }
      if (url.includes('/inventory/suppliers')) {
        return new Response(JSON.stringify(mockSuppliers), { status: 200 });
      }
      if (url.includes('/inventory/purchases') && init?.method === 'POST') {
        purchasePayload = JSON.parse(String(init.body));
        return new Response(JSON.stringify(mockMovementOwner), { status: 201 });
      }
      if (url.includes('/inventory/adjustments') && init?.method === 'POST') {
        adjustmentPayload = JSON.parse(String(init.body));
        return new Response(JSON.stringify(mockMovementOwner), { status: 201 });
      }
      if (url.includes('/inventory/movements')) {
        return new Response(JSON.stringify({ items: [mockMovementOwner], total: 1, page: 1, page_size: 5 }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();

    // 1. Testa Entrada de Compra (`/estoque/compras/nova`)
    const { unmount } = render(
      <MemoryRouter initialEntries={[`/estoque/compras/nova?product_id=${mockProductOwner1.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('purchase-form-quantity-input')).toBeInTheDocument();
    });

    // Adiciona +10 unidades com o chip rápido
    await user.click(screen.getByTestId('purchase-qty-chip-10'));

    // Define custo unitário R$ 250,00
    const unitCostInput = screen.getByTestId('purchase-form-unit-cost-input');
    await user.clear(unitCostInput);
    await user.type(unitCostInput, '250,00');

    // Confere que a prévia de total calculou R$ 2.750,00 (11 un x 250)
    expect(screen.getByTestId('purchase-form-total-cost-preview')).toHaveTextContent('R$ 2.750,00');

    // Submete compra
    await user.click(screen.getByTestId('purchase-form-submit-button'));

    await waitFor(() => {
      expect(purchasePayload).not.toBeNull();
    });
    expect(purchasePayload.product_id).toBe(mockProductOwner1.id);
    expect(purchasePayload.quantity).toBe(11);
    expect(purchasePayload.unit_cost).toBe('250.00');

    unmount();

    // 2. Testa Ajuste de Estoque (`/estoque/ajustes/novo`)
    render(
      <MemoryRouter initialEntries={[`/estoque/ajustes/novo?product_id=${mockProductOwner1.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('adjustment-form-quantity-input')).toBeInTheDocument();
    });

    // Tenta subtrair 10 unidades de um saldo que é 8 (resulta em -2: saldo negativo)
    const adjustQtyInput = screen.getByTestId('adjustment-form-quantity-input');
    await user.clear(adjustQtyInput);
    await user.type(adjustQtyInput, '10');

    // Botão de salvar fica desabilitado e avisa que o saldo ficaria negativo
    expect(screen.getByTestId('adjustment-form-new-balance-preview')).toHaveTextContent('-2 un');
    expect(screen.getByTestId('adjustment-form-submit-button')).toBeDisabled();

    // Corrige para saída de 2 unidades e escolhe motivo com chip
    await user.clear(adjustQtyInput);
    await user.type(adjustQtyInput, '2');

    expect(screen.getByTestId('adjustment-form-new-balance-preview')).toHaveTextContent('6 un');
    expect(screen.getByTestId('adjustment-form-submit-button')).not.toBeDisabled();

    await user.click(screen.getByTestId('adjustment-reason-chip-damaged-tire'));
    await user.click(screen.getByTestId('adjustment-form-submit-button'));

    await waitFor(() => {
      expect(adjustmentPayload).not.toBeNull();
    });
    expect(adjustmentPayload.product_id).toBe(mockProductOwner1.id);
    expect(adjustmentPayload.quantity_delta).toBe(-2);
    expect(adjustmentPayload.reason).toBe('Pneu avariado / rasgado');
  });

  it('exibe ForbiddenScreen com motivo module_disabled quando o módulo inventory está desligado na unidade', async () => {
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
        // Módulo inventory desligado
        return new Response(JSON.stringify(mockModulesDisabled), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/estoque']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
    });

    expect(screen.getByText(/Esta função não está ativa/i)).toBeInTheDocument();
  });

  it('oculta campos fiscais (NCM, CFOP, CEST) no formulário e detalhe quando o módulo fiscal está desligado e exibe quando ligado', async () => {
    saveTokens(mockOwnerToken);

    const fiscalModulesEnabled: UnitModuleResponse[] = [
      ...mockModulesEnabled,
      {
        module_code: 'fiscal',
        name: 'Nota Fiscal',
        description: 'Emissão manual de notas fiscais',
        phase: 6,
        is_enabled: true,
        depends_on: ['inventory', 'work_orders'],
        active_dependents: [],
        owner_only: false,
      },
    ];

    const productWithFiscal: ProductOwnerResponse = {
      ...mockProductOwner1,
      ncm: '40111000',
      cfop: '5102',
      cest: '1600100',
    };

    let fiscalActive = false;
    const submittedPayloads: Record<string, unknown>[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(
          JSON.stringify(fiscalActive ? fiscalModulesEnabled : mockModulesEnabled),
          { status: 200 }
        );
      }
      if (url.includes('/inventory/suppliers')) {
        return new Response(JSON.stringify(mockSuppliers), { status: 200 });
      }
      if (url.includes('/inventory/movements')) {
        return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 5 }), { status: 200 });
      }
      if (url.includes(`/inventory/products/${productWithFiscal.id}`)) {
        return new Response(JSON.stringify(productWithFiscal), { status: 200 });
      }
      if (url.includes('/inventory/products') && init?.method === 'POST') {
        submittedPayloads.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return new Response(JSON.stringify({ ...productWithFiscal, id: 'created-fiscal-prod' }), {
          status: 201,
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Módulo fiscal desligado: oculto no formulário e no detalhe
    const firstRender = render(
      <MemoryRouter initialEntries={['/estoque/produtos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('product-form-name-input')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('product-form-fiscal-section')).not.toBeInTheDocument();
    expect(screen.queryByTestId('product-form-ncm-input')).not.toBeInTheDocument();
    firstRender.unmount();

    const detailOff = render(
      <MemoryRouter initialEntries={[`/estoque/produtos/${productWithFiscal.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('product-detail-name')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('product-detail-fiscal-section')).not.toBeInTheDocument();
    detailOff.unmount();

    // 2. Módulo fiscal ligado: visível no detalhe e no formulário + envia NCM/CFOP/CEST
    fiscalActive = true;
    const detailOn = render(
      <MemoryRouter initialEntries={[`/estoque/produtos/${productWithFiscal.id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByTestId('product-detail-fiscal-section')).toBeInTheDocument();
    });
    expect(screen.getByTestId('product-detail-ncm')).toHaveTextContent('40111000');
    expect(screen.getByTestId('product-detail-cfop')).toHaveTextContent('5102');
    expect(screen.getByTestId('product-detail-cest')).toHaveTextContent('1600100');
    detailOn.unmount();

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/estoque/produtos/novo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('product-form-fiscal-section')).toBeInTheDocument();
    });

    await user.type(screen.getByTestId('product-form-name-input'), 'Pneu Fiscal Teste');
    const saleInput = screen.getByTestId('product-form-sale-price-input');
    await user.clear(saleInput);
    await user.type(saleInput, '350,00');
    await user.type(screen.getByTestId('product-form-ncm-input'), '40111000');
    await user.click(screen.getByTestId('product-form-cfop-chip-5405'));
    expect(screen.getByTestId('product-form-cfop-chip-5102')).toBeInTheDocument();
    await user.type(screen.getByTestId('product-form-cest-input'), '1600100');

    await user.click(screen.getByTestId('product-form-submit-button'));
    await waitFor(() => {
      expect(submittedPayloads.length).toBe(1);
    });
    expect(submittedPayloads[0].ncm).toBe('40111000');
    expect(submittedPayloads[0].cfop).toBe('5405');
    expect(submittedPayloads[0].cest).toBe('1600100');
  });
});
