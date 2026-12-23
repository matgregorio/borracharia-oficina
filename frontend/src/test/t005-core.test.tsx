import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { ApiError, apiClient, apiRequest, saveTokens, STORAGE_KEYS } from '../api/client';
import { MockApiEngine } from '../api/mockEngine';
import { MODULE_CATALOG } from '../core/registry';
import type { TokenResponse, UnitModuleResponse, UnitResponse } from '../api/schema';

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
  access_token: 'valid-access-token',
  refresh_token: 'valid-refresh-token-123456',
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
  access_token: 'emp-access-token',
  refresh_token: 'emp-refresh-token-123456',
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
    active_dependents: ['work_orders', 'quotes'],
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
    module_code: 'cash_register',
    name: 'Caixa Diário',
    description: 'Caixa',
    phase: 4,
    is_enabled: true,
    depends_on: [],
    active_dependents: [],
    owner_only: true,
  },
  {
    module_code: 'reports',
    name: 'Relatórios',
    description: 'Relatórios',
    phase: 4,
    is_enabled: true,
    depends_on: ['inventory'],
    active_dependents: [],
    owner_only: true,
  },
  {
    module_code: 'fiscal',
    name: 'Nota Fiscal',
    description: 'Nota Fiscal',
    phase: 6,
    is_enabled: false,
    depends_on: ['inventory', 'work_orders'],
    active_dependents: [],
    owner_only: false,
  },
];

describe('T-005 — Login, Cliente HTTP / Refresh, Unidades, Home e Configurações de Módulos', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('valida campos vazios no login e autentica com sucesso redirecionando para a Home', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(JSON.stringify(mockOwnerToken), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModules), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    // Submeter vazio mostra erros de validação local
    await user.click(screen.getByTestId('login-submit-button'));
    expect(screen.getByTestId('login-username-error')).toHaveTextContent(
      'Digite seu nome de usuário para entrar.'
    );
    expect(screen.getByTestId('login-password-error')).toHaveTextContent(
      'Digite sua senha para entrar.'
    );

    // Preencher e entrar
    await user.type(screen.getByTestId('login-username-input'), 'ROBERTO');
    await user.type(screen.getByTestId('login-password-input'), 'Senha@123');
    await user.click(screen.getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(screen.getByTestId('header-user-greeting')).toHaveTextContent(
        'Olá, Roberto Silva (Dono)'
      );
    });

    // OWNER vê seletor de unidades e aba Ajustes
    expect(screen.getByTestId('unit-switch-borracharia')).toBeInTheDocument();
    expect(screen.getByTestId('unit-switch-mecanica_motos')).toBeInTheDocument();
    expect(screen.getByTestId('nav-tab-settings')).toBeInTheDocument();
    expect(screen.getByTestId('home-shortcut-cash_register')).toBeInTheDocument();
    expect(screen.queryByTestId('home-shortcut-fiscal')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-primary-action-button')).toBeInTheDocument();
  });

  it('renova automaticamente o access token via refresh_token quando recebe 401', async () => {
    saveTokens({
      ...mockOwnerToken,
      access_token: 'expired-token',
      refresh_token: 'valid-refresh-token-999999',
    });

    let meCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        meCalls += 1;
        if (meCalls === 1) {
          return new Response(
            JSON.stringify({ code: 'UNAUTHORIZED', message: 'Token expirado' }),
            { status: 401 }
          );
        }
        return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
      }
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            ...mockOwnerToken,
            access_token: 'brand-new-access-token',
            refresh_token: 'brand-new-refresh-token-999999',
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const profile = await apiRequest('/auth/me');
    expect(profile).toEqual(mockOwnerToken.user);
    expect(localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)).toBe('brand-new-access-token');
    expect(meCalls).toBe(2);
  });

  it('oculta Ajustes, Caixa e Relatórios para perfil EMPLOYEE e bloqueia rota /configuracoes', async () => {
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
        return new Response(
          JSON.stringify(mockModules.filter((m) => !m.owner_only && m.is_enabled)),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('header-user-greeting')).toHaveTextContent(
        'Olá, Marcos Oliveira (Funcionário)'
      );
    });

    // EMPLOYEE nunca vê troca de unidade nem aba de configurações nem Caixa/Relatórios
    expect(screen.queryByTestId('unit-switch-borracharia')).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-tab-settings')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-shortcut-settings')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-shortcut-cash_register')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-shortcut-reports')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-shortcut-inventory')).toBeInTheDocument();
  });

  it('exibe erro claro de conflito 409 ao tentar desligar módulo com dependentes ativos e atualiza menu ao desligar módulo sem dependentes', async () => {
    const mockSuperAdminToken: TokenResponse = {
      ...mockOwnerToken,
      user: { ...mockOwnerToken.user, role: 'SUPER_ADMIN', full_name: 'Mateus SuperAdmin' },
    };
    saveTokens(mockSuperAdminToken);
    let currentModules = [...mockModules];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify(mockSuperAdminToken.user), { status: 200 });
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.endsWith('/modules') && (!init || !init.method || init.method === 'GET')) {
        return new Response(JSON.stringify(currentModules), { status: 200 });
      }
      if (url.endsWith('/modules/inventory') && init?.method === 'PATCH') {
        return new Response(
          JSON.stringify({
            code: 'MODULE_HAS_ACTIVE_DEPENDENTS',
            message:
              'Não é possível desligar Estoque porque Ordens de Serviço e Orçamentos dependem dele e estão ativos nesta unidade.',
          }),
          { status: 409 }
        );
      }
      if (url.endsWith('/modules/work_orders') && init?.method === 'PATCH') {
        currentModules = currentModules.map((m) =>
          m.module_code === 'work_orders' ? { ...m, is_enabled: false } : m
        );
        return new Response(
          JSON.stringify(currentModules.find((m) => m.module_code === 'work_orders')),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/configuracoes/modulos']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('module-card-inventory')).toBeInTheDocument();
    });

    // Tentar desligar Estoque com dependentes ativos -> mostra banner 409
    await user.click(screen.getByTestId('module-toggle-inventory'));
    await waitFor(() => {
      expect(screen.getByTestId('module-conflict-banner')).toHaveTextContent(
        'Não é possível desligar Estoque porque Ordens de Serviço e Orçamentos dependem dele'
      );
    });

    // Desligar work_orders -> status muda para DESLIGADO
    await user.click(screen.getByTestId('module-toggle-work_orders'));
    await waitFor(() => {
      expect(screen.getByTestId('module-status-work_orders')).toHaveTextContent('○ DESLIGADO');
    });
  });

  it('mantém catálogo de dependências alinhado com DEC-002 (scheduling sem dependências e fiscal dependente de inventory e work_orders)', () => {
    expect(MODULE_CATALOG.scheduling.dependsOn).toEqual([]);
    expect(MODULE_CATALOG.fiscal.dependsOn).toEqual(['inventory', 'work_orders']);
  });

  it('autentica conta Google pré-cadastrada (allowlist) com sucesso e bloqueia e-mail não autorizado com 403 EMAIL_NOT_AUTHORIZED', async () => {
    const engine = new MockApiEngine(false);

    // 1. Validação direta no motor allowlist: mateusgregorio178@gmail.com entra como SUPER_ADMIN
    const okRes = engine.handle({
      method: 'POST',
      path: '/auth/google',
      body: { credential: 'mock-google:mateusgregorio178@gmail.com' },
    });
    expect(okRes.status).toBe(200);
    expect((okRes.body as TokenResponse).user.email).toBe('mateusgregorio178@gmail.com');
    expect((okRes.body as TokenResponse).user.role).toBe('SUPER_ADMIN');

    // 2. E-mail não pré-cadastrado é bloqueado com 403 EMAIL_NOT_AUTHORIZED
    const deniedRes = engine.handle({
      method: 'POST',
      path: '/auth/google',
      body: { credential: 'mock-google:visitante@gmail.com' },
    });
    expect(deniedRes.status).toBe(403);
    expect((deniedRes.body as { code: string }).code).toBe('EMAIL_NOT_AUTHORIZED');

    // 3. Fluxo completo via apiClient.loginWithGoogle + LoginPage exibindo seção Google e bloqueio 403
    const mateusToken = okRes.body as TokenResponse;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/config')) {
        return new Response(
          JSON.stringify({ google_client_id: 'test-client-id.apps.googleusercontent.com', google_only: false }),
          { status: 200 }
        );
      }
      if (url.endsWith('/auth/google') && init?.method === 'POST') {
        const parsed = JSON.parse(String(init.body || '{}')) as { credential?: string };
        if (parsed.credential === 'valid-google-id-token-1234567890') {
          return new Response(JSON.stringify(mateusToken), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            code: 'EMAIL_NOT_AUTHORIZED',
            message:
              'Esta conta Google não está pré-cadastrada. Peça ao dono para autorizar seu e-mail em Ajustes > Equipe e Acessos.',
          }),
          { status: 403 }
        );
      }
      if (url.endsWith('/units')) {
        return new Response(JSON.stringify(mockUnits), { status: 200 });
      }
      if (url.includes('/modules')) {
        return new Response(JSON.stringify(mockModules), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    // Verifica apiClient.loginWithGoogle sucesso e erro 403
    const tokenResult = await apiClient.loginWithGoogle({
      credential: 'valid-google-id-token-1234567890',
    });
    expect(tokenResult.user.email).toBe('mateusgregorio178@gmail.com');

    await expect(
      apiClient.loginWithGoogle({ credential: 'unauthorized-google-id-token-999' })
    ).rejects.toMatchObject({
      status: 403,
      code: 'EMAIL_NOT_AUTHORIZED',
    } satisfies Partial<ApiError>);

    // Simula callback do Google Identity Services na LoginPage
    let gsiCallback: ((resp: { credential?: string }) => void) | undefined;
    window.google = {
      accounts: {
        id: {
          initialize: (cfg) => {
            gsiCallback = cfg.callback;
          },
          renderButton: () => {},
        },
      },
    };

    render(
      <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByTestId('google-login-section')).toBeInTheDocument();

    await waitFor(() => {
      expect(gsiCallback).toBeDefined();
    });

    // Dispara login Google com e-mail não autorizado -> exibe banner 403
    act(() => {
      gsiCallback?.({ credential: 'unauthorized-google-id-token-999' });
    });
    await waitFor(() => {
      expect(screen.getByTestId('login-error-banner')).toHaveTextContent(
        'Esta conta Google não está pré-cadastrada'
      );
    });

    // Dispara login Google com conta autorizada -> autentica e vai para Home
    act(() => {
      gsiCallback?.({ credential: 'valid-google-id-token-1234567890' });
    });
    await waitFor(() => {
      expect(screen.getByTestId('header-user-greeting')).toHaveTextContent(
        'Olá, Mateus Gregório (SuperAdmin)'
      );
    });

    delete window.google;
  });
});
