import type { ReactElement } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { saveTokens } from '../../api/client';
import type { TokenResponse, UnitModuleResponse, UnitResponse } from '../../api/schema';
import { AuthProvider } from '../../core/auth/AuthContext';
import { UnitProvider } from '../../core/units/UnitContext';
import {
  FiscalConfigPage,
  FiscalDocumentsPage,
  WorkOrderFiscalSection,
  type FiscalDocumentDetailResponse,
  type FiscalUnitConfigResponse,
  type PaginatedFiscalDocumentsResponse,
  type WorkOrderForFiscal,
} from './index';

const mockUnits: UnitResponse[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'borracharia',
    name: 'Borracharia São José',
    phone: '11999990000',
    address: 'Rua das Oficinas, 120',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'mecanica_motos',
    name: 'Mecânica de Motos',
    phone: '11988880000',
    address: 'Av das Motos, 50',
    is_active: true,
  },
];

const mockOwnerToken: TokenResponse = {
  access_token: 'owner-token',
  refresh_token: 'owner-refresh',
  token_type: 'bearer',
  expires_in: 1800,
  user: {
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    username: 'roberto',
    full_name: 'Roberto Dono',
    role: 'OWNER',
    unit_id: null,
    is_active: true,
  },
};

const mockEmployeeToken: TokenResponse = {
  access_token: 'emp-token',
  refresh_token: 'emp-refresh',
  token_type: 'bearer',
  expires_in: 1800,
  user: {
    id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    username: 'marcos',
    full_name: 'Marcos Funcionário',
    role: 'EMPLOYEE',
    unit_id: mockUnits[0].id,
    is_active: true,
  },
};

const baseConfigIncomplete: FiscalUnitConfigResponse = {
  id: null,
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
  provider_name: 'fake',
  provider_account_id: null,
  csc_id: null,
  has_csc: false,
  has_provider_credentials: false,
  has_certificate: false,
  has_certificate_password: false,
  certificate_filename: null,
  certificate_subject: null,
  certificate_expires_at: null,
  certificate_uploaded_at: null,
  nfse_enabled: false,
  nfse_series: '1',
  nfse_next_number: 1,
  nfce_enabled: false,
  nfce_series: '1',
  nfce_next_number: 1,
  nfe_enabled: false,
  nfe_series: '1',
  nfe_next_number: 1,
  default_service_code: null,
  default_iss_rate: null,
  default_ncm: null,
  default_cfop_product: null,
  default_csosn: null,
  is_complete: false,
  missing_fields: ['CNPJ da unidade (14 dígitos)', 'Certificado digital A1 (.pfx/.p12) e senha'],
};

const completeConfig: FiscalUnitConfigResponse = {
  ...baseConfigIncomplete,
  id: 'cfg-1',
  cnpj: '12345678000199',
  legal_name: 'Borracharia Exemplo LTDA',
  tax_regime: 'SIMPLES_NACIONAL',
  municipal_registration: '987654',
  state_registration: '123456789',
  cep: '01001000',
  street: 'Rua das Oficinas',
  address_number: '120',
  neighborhood: 'Centro',
  city: 'São Paulo',
  city_ibge_code: '3550308',
  state: 'SP',
  nfse_enabled: true,
  nfce_enabled: true,
  nfe_enabled: true,
  has_certificate: true,
  has_certificate_password: true,
  certificate_filename: 'empresa.pfx',
  certificate_subject: 'CN=Borracharia Exemplo',
  certificate_expires_at: '2027-11-18T00:00:00Z',
  is_complete: true,
  missing_fields: [],
};

const sampleDocs: FiscalDocumentDetailResponse[] = [
  {
    id: 'doc-auth-1',
    unit_id: mockUnits[0].id,
    work_order_id: 'wo-1',
    work_order_number: 42,
    vehicle_plate: 'ABC1D23',
    client_name: 'Carlos Eduardo',
    doc_type: 'NFSE',
    environment: 'HOMOLOGATION',
    status: 'AUTHORIZED',
    series: '1',
    number: 1,
    provider_name: 'fake',
    external_id: 'fake-nfse-doc-auth-1',
    access_key: 'NFSE-1234567890ABCDEF',
    protocol_number: '135260000000001',
    total_services: '120.00',
    total_products: '0.00',
    discount_amount: '0.00',
    total_amount: '120.00',
    has_xml: true,
    has_pdf: true,
    created_by: mockOwnerToken.user.id,
    created_at: '2026-11-18T14:25:00Z',
    updated_at: '2026-11-18T14:25:00Z',
    items_snapshot: [
      {
        item_type: 'SERVICE',
        name: 'Vulcanização de pneu',
        quantity: 1,
        unit_price: '120.00',
        total_price: '120.00',
        service_code: '14.01',
      },
    ],
    recipient_snapshot: { full_name: 'Carlos Eduardo', cpf_cnpj: '12345678901' },
    attempts: [
      {
        id: 'att-1',
        attempt_number: 1,
        operation: 'EMIT',
        provider_name: 'fake',
        status: 'SUCCESS',
        provider_message: 'Documento autorizado com sucesso.',
        actor_user_id: mockOwnerToken.user.id,
        created_at: '2026-11-18T14:25:00Z',
      },
    ],
  },
  {
    id: 'doc-rej-2',
    unit_id: mockUnits[0].id,
    work_order_id: 'wo-2',
    work_order_number: 43,
    vehicle_plate: 'XYZ9876',
    client_name: 'João Motoboy',
    doc_type: 'NFCE',
    environment: 'HOMOLOGATION',
    status: 'REJECTED',
    series: '1',
    number: 2,
    provider_name: 'fake',
    external_id: 'fake-nfce-doc-rej-2',
    total_services: '0.00',
    total_products: '250.00',
    discount_amount: '0.00',
    total_amount: '250.00',
    has_xml: false,
    has_pdf: false,
    last_error_code: 'SEFAZ_SIMULATED_REJECTION',
    last_error_message: 'Rejeição simulada: confira os dados e reenvie.',
    created_by: mockOwnerToken.user.id,
    created_at: '2026-11-18T15:00:00Z',
    updated_at: '2026-11-18T15:00:00Z',
    items_snapshot: [],
    recipient_snapshot: { full_name: 'João Motoboy' },
    attempts: [],
  },
  {
    id: 'doc-proc-3',
    unit_id: mockUnits[0].id,
    work_order_id: 'wo-3',
    work_order_number: 44,
    vehicle_plate: 'MOT2026',
    client_name: 'Pedro Silva',
    doc_type: 'NFSE',
    environment: 'HOMOLOGATION',
    status: 'PROCESSING',
    series: '1',
    number: 3,
    provider_name: 'fake',
    external_id: 'fake-nfse-doc-proc-3',
    total_services: '80.00',
    total_products: '0.00',
    discount_amount: '0.00',
    total_amount: '80.00',
    has_xml: false,
    has_pdf: false,
    created_by: mockOwnerToken.user.id,
    created_at: '2026-11-18T15:10:00Z',
    updated_at: '2026-11-18T15:10:00Z',
    items_snapshot: [],
    recipient_snapshot: { full_name: 'Pedro Silva' },
    attempts: [],
  },
];

function wrapWithProviders(ui: ReactElement, initialEntry = '/') {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <UnitProvider>{ui}</UnitProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

function buildModulesList(fiscalEnabled: boolean): UnitModuleResponse[] {
  return [
    {
      module_code: 'inventory',
      name: 'Estoque',
      description: 'Estoque',
      phase: 2,
      is_enabled: true,
      depends_on: [],
      active_dependents: ['work_orders'],
      owner_only: false,
    },
    {
      module_code: 'work_orders',
      name: 'Ordens de Serviço',
      description: 'OS',
      phase: 3,
      is_enabled: true,
      depends_on: ['inventory'],
      active_dependents: [],
      owner_only: false,
    },
    {
      module_code: 'fiscal',
      name: 'Nota Fiscal',
      description: 'Nota Fiscal',
      phase: 6,
      is_enabled: fiscalEnabled,
      depends_on: ['inventory', 'work_orders'],
      active_dependents: [],
      owner_only: false,
    },
  ];
}

describe('T-034 — Frontend do Módulo Fiscal (Fase 6)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('permite OWNER configurar unidade e exige confirmação explícita para Produção em FiscalConfigPage', async () => {
    saveTokens(mockOwnerToken);
    let currentCfg = baseConfigIncomplete;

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
        return new Response(JSON.stringify(buildModulesList(false)), { status: 200 });
      }
      if (url.endsWith('/fiscal/config') && method === 'GET') {
        return new Response(JSON.stringify(currentCfg), { status: 200 });
      }
      if (url.endsWith('/fiscal/config') && method === 'PUT') {
        currentCfg = { ...completeConfig, has_certificate: false, is_complete: false };
        return new Response(JSON.stringify(currentCfg), { status: 200 });
      }
      if (url.endsWith('/fiscal/config/certificate') && method === 'POST') {
        currentCfg = { ...completeConfig };
        return new Response(JSON.stringify(currentCfg), { status: 200 });
      }
      if (url.endsWith('/fiscal/config/environment') && method === 'POST') {
        currentCfg = { ...completeConfig, environment: 'PRODUCTION' };
        return new Response(JSON.stringify(currentCfg), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    wrapWithProviders(<FiscalConfigPage />, '/configuracoes/fiscal');

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-config-readiness-status')).toHaveTextContent(
        'Faltam dados'
      );
    });
    expect(screen.getByTestId('fiscal-config-missing-list')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-config-env-badge')).toHaveTextContent('Homologação');

    // Preenche e salva config + upload certificado
    await userEvent.type(screen.getByTestId('fiscal-config-cnpj-input'), '12345678000199');
    await userEvent.type(
      screen.getByTestId('fiscal-config-legal-name-input'),
      'Borracharia Exemplo LTDA'
    );
    await userEvent.click(screen.getByTestId('fiscal-config-regime-SIMPLES_NACIONAL'));
    await userEvent.click(screen.getByTestId('fiscal-config-submit-button'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/fiscal/config'),
        expect.objectContaining({ method: 'PUT' })
      );
    });

    const certFile = new File([new Uint8Array([0x30, 0x82, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])], 'empresa.pfx', {
      type: 'application/x-pkcs12',
    });
    await userEvent.upload(screen.getByTestId('fiscal-config-cert-file-input'), certFile);
    await userEvent.type(screen.getByTestId('fiscal-config-cert-password-input'), 'SenhaCert123!');
    await userEvent.click(screen.getByTestId('fiscal-config-cert-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-config-readiness-status')).toHaveTextContent(
        'Pronto para ligar'
      );
    });
    expect(screen.getByTestId('fiscal-config-go-modules-button')).toBeInTheDocument();

    // Tocar em Produção abre modal de confirmação explícita
    await userEvent.click(screen.getByTestId('fiscal-config-env-PRODUCTION'));
    await waitFor(() => {
      expect(screen.getByTestId('fiscal-prod-confirm-modal')).toBeInTheDocument();
    });
    const confirmBtn = screen.getByTestId('fiscal-prod-confirm-button');
    expect(confirmBtn).toBeDisabled();

    await userEvent.click(screen.getByTestId('fiscal-prod-confirm-checkbox'));
    expect(confirmBtn).toBeEnabled();
    await userEvent.click(confirmBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/fiscal/config/environment'),
        expect.objectContaining({ method: 'POST' })
      );
      expect(screen.getByTestId('fiscal-config-env-badge')).toHaveTextContent('Produção');
    });
  });

  it('bloqueia acesso de EMPLOYEE à tela /configuracoes/fiscal', async () => {
    saveTokens(mockEmployeeToken);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockEmployeeToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify([mockUnits[0]]), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(buildModulesList(true)), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    wrapWithProviders(<FiscalConfigPage />, '/configuracoes/fiscal');

    await waitFor(() => {
      expect(screen.getByTestId('forbidden-screen')).toBeInTheDocument();
      expect(screen.getByText(/Área exclusiva dos donos/i)).toBeInTheDocument();
    });
  });

  it('separa itens SERVICE e PRODUCT na OS e realiza emissão manual com modal em WorkOrderFiscalSection', async () => {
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
        return new Response(JSON.stringify(buildModulesList(true)), { status: 200 });
      }
      if (url.endsWith('/fiscal/config')) {
        return new Response(JSON.stringify(completeConfig), { status: 200 });
      }
      if (url.includes('/fiscal/documents') && method === 'GET') {
        const emptyList: PaginatedFiscalDocumentsResponse = {
          items: [],
          total: 0,
          page: 1,
          page_size: 20,
        };
        return new Response(JSON.stringify(emptyList), { status: 200 });
      }
      if (url.includes('/clients/')) {
        return new Response(JSON.stringify({ id: 'cli-1', cpf_cnpj: '12345678901' }), {
          status: 200,
        });
      }
      if (url.includes('/emit') && method === 'POST') {
        return new Response(JSON.stringify(sampleDocs[0]), { status: 201 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const workOrder: WorkOrderForFiscal = {
      id: 'wo-1',
      unit_id: mockUnits[0].id,
      number: 42,
      status: 'COMPLETED',
      client_id: 'cli-1',
      client_name: 'Carlos Eduardo',
      vehicle_plate: 'ABC1D23',
      subtotal_services: '120.00',
      subtotal_products: '320.00',
      discount: '0.00',
      total_amount: '440.00',
      items: [
        {
          id: 'it-1',
          item_type: 'SERVICE',
          name: 'Vulcanização de pneu',
          quantity: 1,
          unit_price: '120.00',
          total_price: '120.00',
          service_code: '14.01',
        },
        {
          id: 'it-2',
          item_type: 'PRODUCT',
          product_id: 'prod-1',
          name: 'Pneu 175/70 R14',
          quantity: 1,
          unit_price: '320.00',
          total_price: '320.00',
        },
      ],
    };

    wrapWithProviders(<WorkOrderFiscalSection workOrder={workOrder} />);

    await waitFor(() => {
      expect(screen.getByTestId('work-order-emit-fiscal-button')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId('work-order-emit-fiscal-button'));

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-emit-modal')).toBeInTheDocument();
    });
    expect(screen.getByTestId('fiscal-emit-mixed-alert')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-emit-services-group')).toHaveTextContent('Vulcanização');
    expect(screen.getByTestId('fiscal-emit-products-group')).toHaveTextContent('Pneu 175/70');

    // Seleciona NF-e e valida alerta se faltar endereço
    await userEvent.click(screen.getByTestId('fiscal-emit-type-NFE'));
    expect(screen.getByTestId('fiscal-emit-recipient-section')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('fiscal-emit-confirm-button'));
    expect(screen.getByTestId('fiscal-emit-validation-alert')).toBeInTheDocument();

    // Seleciona NFS-e e emite
    await userEvent.click(screen.getByTestId('fiscal-emit-type-NFSE'));
    await userEvent.click(screen.getByTestId('fiscal-emit-confirm-button'));

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-emit-result-banner')).toBeInTheDocument();
    });
    expect(screen.getByTestId('fiscal-emit-result-pdf-button')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-emit-result-xml-button')).toBeInTheDocument();
  });

  it('lista notas, oculta Cancelar para EMPLOYEE, permite reenvio, cancelamento com motivo >= 15 e histórico em FiscalDocumentsPage', async () => {
    saveTokens(mockOwnerToken);
    const docsState = [...sampleDocs];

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
        return new Response(JSON.stringify(buildModulesList(true)), { status: 200 });
      }
      if (url.endsWith('/fiscal/config')) {
        return new Response(JSON.stringify(completeConfig), { status: 200 });
      }
      if (url.includes('/fiscal/documents/') && url.endsWith('/cancel') && method === 'POST') {
        const updated = {
          ...docsState[0],
          status: 'CANCELED' as const,
          cancellation_reason: 'Erro nos itens ou valores informados na nota fiscal',
        };
        return new Response(JSON.stringify(updated), { status: 200 });
      }
      if (url.includes('/fiscal/documents/') && url.endsWith('/retry') && method === 'POST') {
        const updated = { ...docsState[1], status: 'AUTHORIZED' as const, has_pdf: true, has_xml: true };
        return new Response(JSON.stringify(updated), { status: 200 });
      }
      if (url.match(/\/fiscal\/documents\/[^/?]+$/) && method === 'GET') {
        return new Response(JSON.stringify(docsState[0]), { status: 200 });
      }
      if (url.includes('/fiscal/documents') && method === 'GET') {
        return new Response(
          JSON.stringify({ items: docsState, total: docsState.length, page: 1, page_size: 50 }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    wrapWithProviders(<FiscalDocumentsPage />, '/notas-fiscais');

    await waitFor(() => {
      expect(screen.getAllByTestId('fiscal-invoice-card')).toHaveLength(3);
    });

    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
    expect(screen.getByTestId('fiscal-settings-shortcut')).toBeInTheDocument();

    // Cancelamento pelo OWNER com validação >= 15 chars
    await userEvent.click(screen.getByTestId('fiscal-cancel-button'));
    await waitFor(() => {
      expect(screen.getByTestId('fiscal-cancel-modal')).toBeInTheDocument();
    });

    await userEvent.type(screen.getByTestId('fiscal-cancel-reason-input'), 'Curto');
    await userEvent.click(screen.getByTestId('fiscal-cancel-confirm-button'));
    expect(screen.getByTestId('fiscal-cancel-error-banner')).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('fiscal-cancel-reason-chip-erro-itens'));
    await userEvent.click(screen.getByTestId('fiscal-cancel-confirm-button'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/fiscal/documents/doc-auth-1/cancel'),
        expect.objectContaining({ method: 'POST' })
      );
    });

    // Reenvio em nota rejeitada
    await userEvent.click(screen.getByTestId('fiscal-retry-button'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/fiscal/documents/doc-rej-2/retry'),
        expect.objectContaining({ method: 'POST' })
      );
    });

    // Histórico
    await userEvent.click(screen.getAllByTestId('fiscal-history-button')[0]);
    await waitFor(() => {
      expect(screen.getByTestId('fiscal-history-modal')).toBeInTheDocument();
      expect(screen.getByTestId('fiscal-history-access-key')).toHaveTextContent(
        'NFSE-1234567890ABCDEF'
      );
    });
  });

  it('oculta botão cancelar e atalho de config para EMPLOYEE em FiscalDocumentsPage', async () => {
    saveTokens(mockEmployeeToken);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockEmployeeToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify([mockUnits[0]]), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(buildModulesList(true)), { status: 200 });
      }
      if (url.includes('/fiscal/documents')) {
        return new Response(
          JSON.stringify({ items: [sampleDocs[0]], total: 1, page: 1, page_size: 50 }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    wrapWithProviders(<FiscalDocumentsPage />, '/notas-fiscais');

    await waitFor(() => {
      expect(screen.getByTestId('fiscal-invoice-card')).toBeInTheDocument();
    });

    expect(screen.queryByTestId('fiscal-settings-shortcut')).not.toBeInTheDocument();
    expect(screen.queryByTestId('fiscal-cancel-button')).not.toBeInTheDocument();
  });
});
