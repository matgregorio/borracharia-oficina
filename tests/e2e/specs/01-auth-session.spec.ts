import { expect, test } from '@playwright/test';
import {
  getApiBaseUrl,
  getUnitsBySlug,
  loginViaAPI,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
  uniqueSuffix,
} from '../helpers/api-and-auth';

test.describe('Fase 1 — Autenticação, Sessão Longa, Logout e Bloqueio por Tentativas', () => {
  test('Login válido como DONO (OWNER) e verificação de áreas de toque >= 48px', async ({
    page,
  }) => {
    await page.goto('/login');

    const usernameInput = page.getByTestId('login-username-input');
    const passwordInput = page.getByTestId('login-password-input');
    const passwordToggle = page.getByTestId('login-password-toggle');
    const submitButton = page.getByTestId('login-submit-button');

    await expect(usernameInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitButton).toBeVisible();

    const submitBox = await submitButton.boundingBox();
    expect(submitBox).not.toBeNull();
    expect(submitBox!.height).toBeGreaterThanOrEqual(48);

    // Alternar mostrar/ocultar senha
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await passwordToggle.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await passwordToggle.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    await expect(page.getByTestId('app-header')).toBeVisible();
    await expect(page.getByTestId('header-user-greeting')).toContainText('Carlos Dono');
    await expect(page.getByTestId('unit-switch-borracharia')).toBeVisible();
    await expect(page.getByTestId('unit-switch-mecanica_motos')).toBeVisible();
  });

  test('Painel de Acesso Rápido exibe perfis e preenche usuário e senha ao tocar em dono1', async ({
    page,
  }) => {
    await page.goto('/login');

    const quickAccessPanel = page.getByTestId('login-quick-access-panel');
    const quickFillOwner1 = page.getByTestId('login-quick-fill-dono1');
    const quickFillEmpBorracharia = page.getByTestId('login-quick-fill-func_borracharia');
    const quickFillEmpMotos = page.getByTestId('login-quick-fill-func_motos');

    await expect(quickAccessPanel).toBeVisible();
    await expect(quickFillOwner1).toBeVisible();
    await expect(quickFillEmpBorracharia).toBeVisible();
    await expect(quickFillEmpMotos).toBeVisible();

    await quickFillOwner1.click();

    await expect(quickFillOwner1).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('login-username-input')).toHaveValue('dono1');
    await expect(page.getByTestId('login-password-input')).toHaveValue('Borracharia@2026');
  });

  test('Login válido como FUNCIONÁRIO (EMPLOYEE) entra direto na sua unidade vinculada', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);

    await expect(page.getByTestId('header-user-greeting')).toContainText('João Borracheiro');
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);
    await expect(page.getByTestId('unit-switch-borracharia')).toHaveCount(0);
    await expect(page.getByTestId('unit-switch-mecanica_motos')).toHaveCount(0);
  });

  test('Validação de campos vazios e erro claro para credencial inválida (401)', async ({
    page,
  }) => {
    await page.goto('/login');

    // Submeter vazio exibe erros de validação sem chamar credencial válida
    await page.getByTestId('login-submit-button').click();
    await expect(page.getByTestId('login-username-error')).toBeVisible();
    await expect(page.getByTestId('login-password-error')).toBeVisible();

    // Credencial incorreta exibe banner em português claro
    await page.getByTestId('login-username-input').fill(SEED_USERS.owner1);
    await page.getByTestId('login-password-input').fill('SenhaErrada999');
    await page.getByTestId('login-submit-button').click();

    const errorBanner = page.getByTestId('login-error-banner');
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText(/incorretos|inválid/i);
  });

  test('Logout com confirmação encerra a sessão no navegador e revoga o refresh token na API', async ({
    page,
    request,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Capturar a requisição de logout para obter o refresh_token enviado e validar revogação
    const logoutRequestPromise = page.waitForRequest(
      (req) => req.url().includes('/api/v1/auth/logout') && req.method() === 'POST'
    );

    await page.getByTestId('header-logout-button').click();
    await expect(page.getByTestId('logout-cancel-button')).toBeVisible();
    await page.getByTestId('logout-confirm-button').click();

    const logoutReq = await logoutRequestPromise;
    const body = logoutReq.postDataJSON() as { refresh_token?: string };

    await expect(page.getByTestId('login-username-input')).toBeVisible();

    // Tentar acessar rota autenticada após logout redireciona para /login
    await page.goto('/clientes');
    await expect(page.getByTestId('login-username-input')).toBeVisible();

    // Se o refresh_token foi capturado, confirmar que /auth/refresh rejeita com 401
    if (body?.refresh_token) {
      const refreshRes = await request.post(`${getApiBaseUrl()}/auth/refresh`, {
        data: { refresh_token: body.refresh_token },
      });
      expect(refreshRes.status()).toBe(401);
    }
  });

  test('Bloqueio temporário (429 Too Many Requests) após 5 tentativas de senha inválidas', async ({
    page,
    request,
  }) => {
    // Criar usuário exclusivo para este teste para não bloquear usuários do seed
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);
    const tempUsername = `teste_lock_${uniqueSuffix()}`;

    const createUserRes = await request.post(`${getApiBaseUrl()}/users`, {
      headers: { Authorization: `Bearer ${ownerAuth.access_token}` },
      data: {
        username: tempUsername,
        full_name: 'Usuário Teste Bloqueio',
        password: 'TempPassword@123',
        role: 'EMPLOYEE',
        unit_id: units.borracharia.id,
        is_active: true,
      },
    });
    expect(createUserRes.status()).toBe(201);

    await page.goto('/login');
    await page.getByTestId('login-username-input').fill(tempUsername);

    // 4 primeiras falhas retornam 401; na 5ª (ou 6ª) tentativa a conta fica bloqueada (429)
    for (let attempt = 1; attempt <= 4; attempt++) {
      const res = await request.post(`${getApiBaseUrl()}/auth/login`, {
        data: { username: tempUsername, password: `Errada${attempt}!` },
      });
      expect(res.status()).toBe(401);
    }

    // 5ª tentativa via UI dispara o bloqueio e mostra mensagem clara de aguardar
    await page.getByTestId('login-password-input').fill('ErradaFinal5!');
    const loginResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
    );
    await page.getByTestId('login-submit-button').click();
    const fifthRes = await loginResPromise;

    if (fifthRes.status() === 401) {
      // Caso o bloqueio retorne 429 a partir da tentativa seguinte ao atingir max_attempts=5
      await page.getByTestId('login-password-input').fill('ErradaFinal6!');
      const sixthResPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
      );
      await page.getByTestId('login-submit-button').click();
      const sixthRes = await sixthResPromise;
      expect(sixthRes.status()).toBe(429);
    } else {
      expect(fifthRes.status()).toBe(429);
    }

    const errorBanner = page.getByTestId('login-error-banner');
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText(/tentativas|aguarde|bloquead/i);
  });
});
