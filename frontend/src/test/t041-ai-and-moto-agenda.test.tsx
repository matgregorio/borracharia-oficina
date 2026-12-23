import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  saveTokens,
  STORAGE_KEYS,
  type AiExecuteResponse,
  type AiInterpretResponse,
} from '../api/client';
import { MockApiEngine } from '../api/mockEngine';
import type { TokenResponse, UnitModuleResponse, UnitResponse } from '../api/schema';
import { AuthProvider } from '../core/auth/AuthContext';
import { AppShell } from '../core/layout/AppShell';
import { UnitProvider } from '../core/units/UnitContext';

const UNIT_BORRACHARIA_ID = '11111111-1111-4111-8111-111111111101';
const UNIT_MOTOS_ID = '11111111-1111-4111-8111-111111111102';

const mockUnits: UnitResponse[] = [
  {
    id: UNIT_BORRACHARIA_ID,
    slug: 'borracharia',
    name: 'Borracharia',
    phone: '(11) 99999-0001',
    address: 'Av. Principal, 100 - Box 1',
    is_active: true,
  },
  {
    id: UNIT_MOTOS_ID,
    slug: 'mecanica_motos',
    name: 'Mecânica de Motos',
    phone: '(11) 99999-0002',
    address: 'Av. Principal, 100 - Box 2',
    is_active: true,
  },
];

const mockOwnerToken: TokenResponse = {
  access_token: 'owner-token',
  refresh_token: 'owner-refresh',
  token_type: 'bearer',
  expires_in: 1800,
  user: {
    id: '22222222-2222-4222-8222-222222222201',
    username: 'dono1',
    full_name: 'Carlos Dono',
    role: 'OWNER',
    unit_id: null,
    is_active: true,
  },
};

const mockModules: UnitModuleResponse[] = [
  {
    module_code: 'scheduling',
    name: 'Agenda de Serviços',
    description: 'Agendamento de horários',
    phase: 5,
    is_enabled: true,
    depends_on: [],
    active_dependents: [],
    owner_only: false,
  },
  {
    module_code: 'work_orders',
    name: 'Ordens de Serviço',
    description: 'Ordens de serviço',
    phase: 3,
    is_enabled: true,
    depends_on: [],
    active_dependents: [],
    owner_only: false,
  },
];

function renderAppShellWithRoutes() {
  return render(
    <MemoryRouter
      initialEntries={['/']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <UnitProvider>
          <Routes>
            <Route
              path="/"
              element={
                <AppShell title="Painel Principal">
                  <div data-testid="home-marker">Home Ativa</div>
                </AppShell>
              }
            />
            <Route
              path="/agendamentos"
              element={
                <AppShell title="Agenda de Motos">
                  <div data-testid="agenda-route-marker">Agenda Aberta</div>
                </AppShell>
              }
            />
          </Routes>
        </UnitProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('T-041 — Assistente IA (Texto/Áudio) & Fluxo de Agendamento de Motos', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.body.style.overflow = '';
    saveTokens(mockOwnerToken);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_UNIT_ID, UNIT_MOTOS_ID);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.style.overflow = '';
  });

  it('abre o AiAssistantDrawer pelo header, interpreta agendamento de moto, confirma execução e navega para a agenda', async () => {
    const user = userEvent.setup();
    let capturedFormText: string | null = null;
    let capturedExecuteBody: unknown = null;

    const interpretPayload: AiInterpretResponse = {
      transcript: 'Agendar troca de óleo sexta às 14h para Ana Paula moto CG 160',
      assistant_message:
        'Montei a prévia do agendamento de troca de óleo para sexta às 14:00 na Mecânica de Motos.',
      needs_clarification: false,
      provider: 'local_nlp',
      actions: [
        {
          action_type: 'CREATE_SCHEDULE',
          summary: 'Troca de óleo — Ana Paula (CG 160) em 2026-12-25 às 14:00',
          data: {
            client_name: 'Ana Paula Ferreira',
            vehicle_plate: 'MOT1B23',
            scheduled_date: '2026-12-25',
            scheduled_time: '14:00',
            estimated_duration_minutes: 45,
            service_description: 'Troca de óleo moto CG 160',
          },
        },
      ],
    };

    const executePayload: AiExecuteResponse = {
      assistant_message: 'Agendamento salvo com sucesso na Mecânica de Motos.',
      created: [
        {
          action_type: 'CREATE_SCHEDULE',
          id: 'sch-ai-001',
          title: 'Agendamento: 25/12/2026 às 14:00',
          subtitle: 'Troca de óleo moto CG 160 — Ana Paula Ferreira',
          route: '/agendamentos',
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
        if (url.endsWith(`/units/${UNIT_MOTOS_ID}/ai/interpret`)) {
          if (init?.body instanceof FormData) {
            const raw = init.body.get('text');
            capturedFormText = typeof raw === 'string' ? raw : null;
          }
          return new Response(JSON.stringify(interpretPayload), { status: 200 });
        }
        if (url.endsWith(`/units/${UNIT_MOTOS_ID}/ai/execute`)) {
          if (typeof init?.body === 'string') {
            capturedExecuteBody = JSON.parse(init.body);
          }
          return new Response(JSON.stringify(executePayload), { status: 200 });
        }
        return new Response(JSON.stringify({}), { status: 200 });
      })
    );

    renderAppShellWithRoutes();

    await waitFor(() => {
      expect(screen.getByTestId('sidebar-unit-name')).toHaveTextContent('Mecânica de Motos');
    });

    // 1. Header exibe botão Agenda e NÃO exibe ícones legados de IA ou Lupa; FAB flutuante abre AiAssistantDrawer
    expect(screen.getByTestId('header-scheduling-button')).toBeInTheDocument();
    expect(screen.queryByTestId('header-ai-assistant-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('header-global-search-button')).not.toBeInTheDocument();

    const floatingAiBtn = screen.getByTestId('floating-ai-assistant-button');
    await user.click(floatingAiBtn);

    const modal = await screen.findByTestId('ai-assistant-modal');
    expect(modal).toBeInTheDocument();
    expect(screen.getByTestId('ai-unit-badge')).toHaveTextContent('Mecânica de Motos');
    expect(screen.getByTestId('ai-screen-context-badge')).toBeInTheDocument();
    expect(screen.getByTestId('ai-suggestion-chip-0')).toBeInTheDocument();

    // 2. Digitar comando de agendamento de moto e enviar
    const input = screen.getByTestId('ai-chat-input');
    await user.type(input, 'Agendar troca de óleo sexta às 14h para Ana Paula moto CG 160');
    await user.click(screen.getByTestId('ai-send-button'));

    // 3. Verificar cartão de prévia estruturada
    const previewCard = await screen.findByTestId('ai-actions-preview-card');
    expect(previewCard).toBeInTheDocument();
    expect(screen.getByTestId('ai-action-item-CREATE_SCHEDULE')).toBeInTheDocument();
    expect(previewCard).toHaveTextContent('Ana Paula Ferreira');
    expect(previewCard).toHaveTextContent('25/12/2026');
    expect(previewCard).toHaveTextContent('14:00');
    expect(capturedFormText).toBe('Agendar troca de óleo sexta às 14h para Ana Paula moto CG 160');

    // 4. Confirmar execução das ações
    await user.click(screen.getByTestId('ai-confirm-actions-button'));

    const executedSummary = await screen.findByTestId('ai-executed-summary');
    expect(executedSummary).toHaveTextContent(
      'Agendamento salvo com sucesso na Mecânica de Motos.'
    );
    expect(capturedExecuteBody).toEqual({ actions: interpretPayload.actions });

    // 5. Clicar no botão Abrir -> navega para /agendamentos e fecha o modal
    await user.click(screen.getByTestId('ai-open-route-CREATE_SCHEDULE'));

    await waitFor(() => {
      expect(screen.getByTestId('agenda-route-marker')).toBeInTheDocument();
      expect(screen.queryByTestId('ai-assistant-modal')).not.toBeInTheDocument();
    });
  });

  it('exibe tratamento de erro amigável quando a API da IA falha sem quebrar o drawer', async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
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
        if (url.endsWith(`/units/${UNIT_MOTOS_ID}/ai/interpret`)) {
          return new Response(
            JSON.stringify({
              code: 'AI_SERVICE_UNAVAILABLE',
              message: 'Serviço de IA temporariamente indisponível. Tente novamente em instantes.',
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      })
    );

    renderAppShellWithRoutes();

    await waitFor(() => {
      expect(screen.getByTestId('floating-ai-assistant-button')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('floating-ai-assistant-button'));
    await screen.findByTestId('ai-assistant-modal');

    await user.click(screen.getByTestId('ai-suggestion-chip-0'));

    const errorBanner = await screen.findByTestId('ai-error-banner');
    expect(errorBanner).toBeInTheDocument();
    expect(errorBanner).toHaveTextContent(
      'Serviço de IA temporariamente indisponível. Tente novamente em instantes.'
    );

    // Input permanece operacional após erro
    expect(screen.getByTestId('ai-chat-input')).not.toBeDisabled();
  });

  it('MockApiEngine interpreta e executa agendamento PT-BR na unidade de Motos', () => {
    const engine = new MockApiEngine(false);
    const loginRes = engine.handle({
      method: 'POST',
      path: '/auth/login',
      body: { username: 'dono1', password: 'Borracharia@2026' },
    });
    expect(loginRes.status).toBe(200);
    const accessToken = (loginRes.body as { access_token: string }).access_token;

    const interpretRes = engine.handle({
      method: 'POST',
      path: `/units/${UNIT_MOTOS_ID}/ai/interpret`,
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { text: 'Agendar troca de óleo sexta às 14h para Ana Paula moto CG 160' },
    });

    expect(interpretRes.status).toBe(200);
    const interpretData = interpretRes.body as AiInterpretResponse;
    expect(interpretData.provider).toBe('local_nlp');
    expect(interpretData.actions.length).toBe(1);
    expect(interpretData.actions[0].action_type).toBe('CREATE_SCHEDULE');
    expect(interpretData.actions[0].data.scheduled_time).toBe('14:00');

    const executeRes = engine.handle({
      method: 'POST',
      path: `/units/${UNIT_MOTOS_ID}/ai/execute`,
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { actions: interpretData.actions },
    });

    expect(executeRes.status).toBe(200);
    const executeData = executeRes.body as AiExecuteResponse;
    expect(executeData.created.length).toBe(1);
    expect(executeData.created[0].action_type).toBe('CREATE_SCHEDULE');
    expect(executeData.created[0].route).toBe('/agendamentos');
  });

  it('MockApiEngine aplica hierarquia SUPER_ADMIN (oculta SuperAdmin do Dono e restringe edição de módulos) e gera form_fill contextual', () => {
    const engine = new MockApiEngine(false);

    // Owner login
    const ownerLogin = engine.handle({
      method: 'POST',
      path: '/auth/login',
      body: { username: 'dono1', password: 'Borracharia@2026' },
    });
    const ownerToken = (ownerLogin.body as TokenResponse).access_token;

    // Owner NÃO vê SuperAdmin em GET /users
    const ownerUsers = engine.handle({
      method: 'GET',
      path: '/users',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    expect(ownerUsers.status).toBe(200);
    const ownerUserList = Array.isArray(ownerUsers.body)
      ? (ownerUsers.body as Array<{ role: string }>)
      : (ownerUsers.body as { items: Array<{ role: string }> }).items;
    expect(ownerUserList.some((u) => u.role === 'SUPER_ADMIN')).toBe(false);

    // Owner NÃO pode editar módulos (403 SUPER_ADMIN_REQUIRED)
    const ownerPatchMod = engine.handle({
      method: 'PATCH',
      path: `/units/${UNIT_MOTOS_ID}/modules/scheduling`,
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: { is_enabled: false },
    });
    expect(ownerPatchMod.status).toBe(403);

    // SuperAdmin vê todos os usuários e pode editar módulos
    const saLogin = engine.handle({
      method: 'POST',
      path: '/auth/google',
      body: { credential: 'mock-google:mateusgregorio178@gmail.com' },
    });
    const saToken = (saLogin.body as TokenResponse).access_token;
    const saUsers = engine.handle({
      method: 'GET',
      path: '/users',
      headers: { Authorization: `Bearer ${saToken}` },
    });
    const saUserList = Array.isArray(saUsers.body)
      ? (saUsers.body as Array<{ role: string }>)
      : (saUsers.body as { items: Array<{ role: string }> }).items;
    expect(saUserList.some((u) => u.role === 'SUPER_ADMIN')).toBe(true);

    // Interpretação contextual em tela de formulário retorna form_fill
    const formInterpret = engine.handle({
      method: 'POST',
      path: `/units/${UNIT_MOTOS_ID}/ai/interpret`,
      headers: { Authorization: `Bearer ${saToken}` },
      body: {
        text: 'Placa ABC1D23 troca de óleo e kit relação odômetro 32000',
        screen_context_json: JSON.stringify({
          screen_id: 'work_order_new',
          screen_type: 'form',
          screen_title: 'Nova Ordem de Serviço',
          form_fields: [
            { key: 'license_plate', label: 'Placa', type: 'plate' },
            { key: 'description', label: 'Descrição', type: 'text' },
            { key: 'odometer', label: 'Odômetro', type: 'number' },
          ],
        }),
      },
    });
    expect(formInterpret.status).toBe(200);
    const formBody = formInterpret.body as AiInterpretResponse;
    expect(formBody.form_fill).toBeTruthy();
    expect(formBody.form_fill?.license_plate).toBe('ABC1D23');
  });
});
