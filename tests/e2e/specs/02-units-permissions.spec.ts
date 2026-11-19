import { expect, test } from '@playwright/test';
import {
  getApiBaseUrl,
  getUnitsBySlug,
  loginViaAPI,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
} from '../helpers/api-and-auth';

test.describe('Fase 1 — Unidades, Perfis (OWNER vs EMPLOYEE) e Controle de Acesso', () => {
  test('OWNER alterna entre Borracharia e Mecânica de Motos em 1 toque e gerencia usuários', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Selecionar Borracharia
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);

    // Alternar para Mecânica de Motos em 1 toque
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/motos/i);

    // OWNER vê atalhos restritos a donos (Caixa, Relatórios e Ajustes)
    await expect(page.getByTestId('nav-tab-settings')).toBeVisible();
    await expect(page.getByTestId('home-shortcut-cash_register')).toBeVisible();
    await expect(page.getByTestId('home-shortcut-reports')).toBeVisible();

    // OWNER acessa tela de Ajustes e lista de Usuários
    await page.getByTestId('nav-tab-settings').click();
    await expect(page.getByTestId('settings-link-modules')).toBeVisible();
    await expect(page.getByTestId('settings-link-users')).toBeVisible();

    await page.getByTestId('settings-link-users').click();
    await expect(page.getByTestId('users-list')).toBeVisible();
    await expect(page.getByTestId('user-card-dono1')).toBeVisible();
    await expect(page.getByTestId('user-card-func_borracharia')).toBeVisible();
  });

  test('EMPLOYEE não vê menus de Ajustes/Caixa/Relatórios e é bloqueado ao acessar rotas restritas por URL', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);

    // Funcionário vê apenas atalhos operacionais permitidos na sua unidade
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);
    await expect(page.getByTestId('nav-tab-settings')).toHaveCount(0);
    await expect(page.getByTestId('home-shortcut-settings')).toHaveCount(0);
    await expect(page.getByTestId('home-shortcut-cash_register')).toHaveCount(0);
    await expect(page.getByTestId('home-shortcut-reports')).toHaveCount(0);

    // Tentativa de acesso direto via URL às telas exclusivas de OWNER exibe bloqueio (403)
    for (const restrictedPath of [
      '/configuracoes',
      '/configuracoes/modulos',
      '/configuracoes/usuarios',
    ]) {
      await page.goto(restrictedPath);
      await expect(page.getByTestId('forbidden-screen')).toBeVisible();
      await page.getByTestId('forbidden-back-home').click();
      await expect(page.getByTestId('home-shortcuts-grid')).toBeVisible();
    }
  });

  test('EMPLOYEE recebe 403 na API ao acessar outra unidade, usuários, módulos ou limite de fiado', async ({
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);

    const empAuth = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const empHeaders = { Authorization: `Bearer ${empAuth.access_token}` };

    // 1. Funcionário da Borracharia lista unidades -> recebe apenas a própria unidade
    const listUnitsRes = await request.get(`${getApiBaseUrl()}/units`, {
      headers: empHeaders,
    });
    expect(listUnitsRes.status()).toBe(200);
    const visibleUnits = (await listUnitsRes.json()) as Array<{ id: string; slug: string }>;
    expect(visibleUnits).toHaveLength(1);
    expect(visibleUnits[0].slug).toBe('borracharia');

    // 2. Funcionário tenta acessar detalhes e módulos da outra unidade (mecanica_motos) -> 403
    const otherUnitRes = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}`,
      { headers: empHeaders }
    );
    expect(otherUnitRes.status()).toBe(403);

    const otherUnitModulesRes = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/modules`,
      { headers: empHeaders }
    );
    expect(otherUnitModulesRes.status()).toBe(403);

    // 3. Funcionário consulta módulos da própria unidade -> não recebe módulos owner_only nem desligados
    const ownModulesRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/modules`,
      { headers: empHeaders }
    );
    expect(ownModulesRes.status()).toBe(200);
    const ownModules = (await ownModulesRes.json()) as Array<{
      module_code: string;
      owner_only: boolean;
      is_enabled: boolean;
    }>;
    expect(ownModules.some((m) => m.owner_only)).toBe(false);
    expect(ownModules.some((m) => !m.is_enabled)).toBe(false);
    expect(ownModules.some((m) => m.module_code === 'cash_register')).toBe(false);
    expect(ownModules.some((m) => m.module_code === 'reports')).toBe(false);

    // 4. Funcionário tenta desligar módulo -> 403
    const toggleModuleRes = await request.patch(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/modules/scheduling`,
      {
        headers: empHeaders,
        data: { is_enabled: false },
      }
    );
    expect(toggleModuleRes.status()).toBe(403);

    // 5. Funcionário tenta listar ou criar usuários -> 403
    const listUsersRes = await request.get(`${getApiBaseUrl()}/users`, {
      headers: empHeaders,
    });
    expect(listUsersRes.status()).toBe(403);

    // 6. Funcionário não vê credit_limit na listagem de clientes e recebe 403 ao tentar definir credit_limit > 0
    const clientsRes = await request.get(`${getApiBaseUrl()}/clients`, {
      headers: empHeaders,
    });
    expect(clientsRes.status()).toBe(200);
    const clientsBody = (await clientsRes.json()) as {
      items: Array<{ id: string; credit_limit: string | null }>;
    };
    expect(clientsBody.items.length).toBeGreaterThan(0);
    for (const c of clientsBody.items) {
      expect(c.credit_limit ?? null).toBeNull();
    }

    const createWithLimitRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: empHeaders,
      data: {
        full_name: 'Cliente Tentativa Limite',
        phone: '11988889999',
        credit_limit: '500.00',
      },
    });
    expect(createWithLimitRes.status()).toBe(403);
  });
});
