import { expect, test } from '@playwright/test';
import {
  getApiBaseUrl,
  getUnitsBySlug,
  loginViaAPI,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
  setModuleEnabledViaAPI,
} from '../helpers/api-and-auth';

const DEFAULT_ENABLED_MODULES = [
  'inventory',
  'work_orders',
  'quotes',
  'cash_register',
  'receivables',
  'reports',
  'scheduling',
] as const;

test.describe('Fase 1 — Registro Central de Módulos, Dependências e Isolamento por Unidade', () => {
  test.afterEach(async ({ request }) => {
    // Garantir estado limpo de todos os módulos padrão ligados em ambas as unidades após cada teste
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);
    for (const unitId of [units.borracharia.id, units.mecanica_motos.id]) {
      for (const moduleCode of DEFAULT_ENABLED_MODULES) {
        await setModuleEnabledViaAPI(
          request,
          ownerAuth.access_token,
          unitId,
          moduleCode,
          true
        );
      }
    }
  });

  test('Módulo fiscal começa desligado por padrão nas duas unidades e não liga sem configuração completa', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);

    for (const unit of [units.borracharia, units.mecanica_motos]) {
      const res = await request.get(`${getApiBaseUrl()}/units/${unit.id}/modules`, {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}` },
      });
      expect(res.status()).toBe(200);
      const modules = (await res.json()) as Array<{
        module_code: string;
        is_enabled: boolean;
      }>;
      const fiscal = modules.find((m) => m.module_code === 'fiscal');
      expect(fiscal).toBeDefined();
      expect(fiscal!.is_enabled).toBe(false);
    }

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.goto('/configuracoes/modulos');

    // Verificar fiscal desligado na Borracharia
    await page.getByTestId('modules-unit-switch-borracharia').click();
    await expect(page.getByTestId('module-card-fiscal')).toBeVisible();
    await expect(page.getByTestId('module-status-fiscal')).toContainText(/desligado/i);

    // Tentar ligar fiscal sem configuração completa -> 409 ou botão bloqueado/aviso claro
    const fiscalToggle = page.getByTestId('module-toggle-fiscal');
    if (await fiscalToggle.isEnabled()) {
      await fiscalToggle.click();
      await expect(page.getByTestId('module-conflict-banner')).toBeVisible();
      await expect(page.getByTestId('module-status-fiscal')).toContainText(/desligado/i);
    }

    // Verificar fiscal desligado na Mecânica de Motos
    await page.getByTestId('modules-unit-switch-mecanica_motos').click();
    await expect(page.getByTestId('module-status-fiscal')).toContainText(/desligado/i);
  });

  test('Tentar desligar módulo com dependente ativo (inventory) exibe erro claro (409) e não desliga', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.goto('/configuracoes/modulos');

    await page.getByTestId('modules-unit-switch-borracharia').click();
    await expect(page.getByTestId('module-status-inventory')).toContainText(/ligado/i);

    const conflictResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes('/modules/inventory') && res.request().method() === 'PATCH'
    );
    await page.getByTestId('module-toggle-inventory').click();
    const conflictRes = await conflictResponsePromise;
    expect(conflictRes.status()).toBe(409);

    const banner = page.getByTestId('module-conflict-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/ordens de serviço|orçamentos|dependem/i);
    await expect(page.getByTestId('module-status-inventory')).toContainText(/ligado/i);
  });

  test('Desligar módulo sem dependentes (scheduling) remove atalho da unidade, bloqueia rota/API (403) e restaura ao religar', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // 1. Na Borracharia, atalho de Agenda (scheduling) começa visível
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('home-shortcut-scheduling')).toBeVisible();

    // 2. Ir em Configurações > Módulos e desligar scheduling apenas na Borracharia
    await page.goto('/configuracoes/modulos');
    await page.getByTestId('modules-unit-switch-borracharia').click();
    await expect(page.getByTestId('module-status-scheduling')).toContainText(/ligado/i);

    await page.getByTestId('module-toggle-scheduling').click();
    await expect(page.getByTestId('module-status-scheduling')).toContainText(/desligado/i);

    // 3. Voltar para a Home da Borracharia: atalho de scheduling desapareceu
    await page.goto('/');
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('home-shortcut-scheduling')).toHaveCount(0);

    // 4. Alternar para Mecânica de Motos: scheduling continua ligado e visível lá!
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(page.getByTestId('home-shortcut-scheduling')).toBeVisible();

    // 5. Voltar para Borracharia e tentar acessar a rota direta do módulo desligado (/agenda)
    await page.getByTestId('unit-switch-borracharia').click();
    await page.goto('/agenda');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    // 6. Verificar via API que para funcionário da Borracharia o módulo desligado não é retornado
    const empAuth = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const empModsRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/modules`,
      { headers: { Authorization: `Bearer ${empAuth.access_token}` } }
    );
    expect(empModsRes.status()).toBe(200);
    const empMods = (await empModsRes.json()) as Array<{ module_code: string }>;
    expect(empMods.some((m) => m.module_code === 'scheduling')).toBe(false);

    // 7. Religar o módulo scheduling na Borracharia e confirmar restauração imediata na Home
    await page.goto('/configuracoes/modulos');
    await page.getByTestId('modules-unit-switch-borracharia').click();
    await page.getByTestId('module-toggle-scheduling').click();
    await expect(page.getByTestId('module-status-scheduling')).toContainText(/ligado/i);

    await page.goto('/');
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('home-shortcut-scheduling')).toBeVisible();
  });
});
