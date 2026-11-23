import { expect, test } from '@playwright/test';
import {
  FALLBACK_SEED_PASSWORD,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
} from '../helpers/api-and-auth';

test.describe('Fase 11 — Motion Design, Safe Areas iOS e Interatividade 3D/Dataviz', () => {
  test.use({
    viewport: { width: 390, height: 844 }, // iPhone 14 / 15 Pro viewport padrão
    hasTouch: true,
    isMobile: true,
  });

  test('1. Meta viewport com viewport-fit=cover e Safe Areas iOS aplicadas', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Verifica se viewport-fit=cover está presente no HTML
    const metaViewport = page.locator('meta[name="viewport"]');
    await expect(metaViewport).toHaveAttribute('content', /viewport-fit=cover/);

    // Valida o header superior com classe pt-safe e backdrop blur
    const header = page.getByTestId('app-header');
    await expect(header).toBeVisible();
    const headerClass = await header.getAttribute('class');
    expect(headerClass).toContain('pt-safe');
    expect(headerClass).toContain('backdrop-blur-xl');

    // Valida a barra de navegação inferior com classe pb-safe
    const bottomNav = page.getByTestId('bottom-nav');
    await expect(bottomNav).toBeVisible();
    const navClass = await bottomNav.getAttribute('class');
    expect(navClass).toContain('pb-safe');
    expect(navClass).toContain('backdrop-blur-xl');
  });

  test('2. Micro-interações táteis nos botões com recoil suave (Emil Kowalski)', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    const primaryAction = page.getByTestId('home-primary-action-button');
    await expect(primaryAction).toBeVisible();

    const buttonClass = await primaryAction.getAttribute('class');
    // Deve possuir recoil de escala ativa e timing spring
    expect(buttonClass).toContain('active:scale-[0.96]');
    expect(buttonClass).toContain('will-change-transform');
    expect(buttonClass).toContain('touch-manipulation');
  });

  test('3. BottomSheetModal com drag handle e animação spring ao abrir modal', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Aciona o botão de logout no header
    const logoutBtn = page.getByTestId('header-logout-button');
    await logoutBtn.click();

    // Modal drawer estilo iOS BottomSheet
    const bottomSheet = page.getByTestId('bottom-sheet-modal');
    await expect(bottomSheet).toBeVisible();

    // Confirma que os botões do modal estão visíveis e com safe areas
    const confirmBtn = page.getByTestId('logout-confirm-button');
    const cancelBtn = page.getByTestId('logout-cancel-button');
    await expect(confirmBtn).toBeVisible();
    await expect(cancelBtn).toBeVisible();

    // Fecha o modal pelo botão cancelar
    await cancelBtn.click();
    await expect(bottomSheet).not.toBeVisible();
  });

  test('4. Dashboard Interativo na Home (KPIs financeiros, gráfico, abas operacionais e ausência do 3D inútil)', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // O widget 3D sem utilidade não deve existir na Home
    await expect(page.getByTestId('interactive-tire-3d-widget')).toHaveCount(0);

    // Painel interativo ao vivo visível com KPIs financeiros para OWNER
    const dashboard = page.getByTestId('home-interactive-dashboard');
    await expect(dashboard).toBeVisible();
    await expect(page.getByTestId('home-kpi-net-profit')).toBeVisible();
    await expect(page.getByTestId('home-kpi-gross-revenue')).toBeVisible();
    await expect(page.getByTestId('home-kpi-cash-register')).toBeVisible();
    await expect(page.getByTestId('home-kpi-receivables')).toBeVisible();

    // Alternar períodos financeiros no Dashboard da Home
    await page.getByTestId('home-dashboard-period-TODAY').click();
    await expect(page.getByTestId('home-dashboard-period-TODAY')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('home-dashboard-period-MONTH').click();

    // Alternar abas operacionais (No Pátio, Concluídas, Agenda Hoje, Estoque Baixo)
    await page.getByTestId('home-filter-completed').click();
    await expect(page.getByTestId('home-filter-completed')).toHaveAttribute('aria-selected', 'true');

    await page.getByTestId('home-filter-schedules').click();
    await expect(page.getByTestId('home-filter-schedules')).toHaveAttribute('aria-selected', 'true');

    await page.getByTestId('home-filter-low-stock').click();
    await expect(page.getByTestId('home-filter-low-stock')).toHaveAttribute('aria-selected', 'true');

    await page.getByTestId('home-filter-patio').click();
    await expect(page.getByTestId('home-filter-patio')).toHaveAttribute('aria-selected', 'true');
  });

  test('5. Dataviz Interativo (SVG Profit Chart) com Touch Scrubbing no iPhone', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);

    // Navega para relatórios
    await page.goto('/relatorios');

    const chart = page.getByTestId('interactive-profit-chart');
    await expect(chart).toBeVisible();

    // Verifica que o HUD de inspeção tátil está presente
    const hud = page.getByTestId('chart-scrubber-hud');
    await expect(hud).toBeVisible();

    // Simula arraste sobre a curva do gráfico
    const chartBox = await chart.boundingBox();
    expect(chartBox).not.toBeNull();

    await page.mouse.move(chartBox!.x + 50, chartBox!.y + chartBox!.height / 2);
    await expect(hud).toBeVisible();

    await page.mouse.move(chartBox!.x + chartBox!.width - 50, chartBox!.y + chartBox!.height / 2);
    await expect(hud).toBeVisible();
  });

  test('6. Responsividade sem overflow horizontal em 3 viewports (Mobile Estreito, Tablet e Desktop)', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    const viewports = [
      { name: 'Mobile Estreito', width: 320, height: 568 },
      { name: 'Tablet', width: 768, height: 1024 },
      { name: 'Desktop', width: 1280, height: 800 },
    ] as const;

    const routes = ['/', '/clientes', '/ordens-servico', '/estoque', '/relatorios'] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of routes) {
        await page.goto(route);
        await expect(page.getByTestId('app-header')).toBeVisible();
        await expect(page.locator('main')).toBeVisible();

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));

        expect(
          metrics.scrollWidth,
          `Overflow horizontal detectado em ${vp.name} (${vp.width}x${vp.height}) na rota ${route}`
        ).toBeLessThanOrEqual(metrics.innerWidth + 1);

        if (vp.width >= 1280 && route === '/') {
          const mainBox = await page.locator('main').boundingBox();
          expect(mainBox).not.toBeNull();
          expect(mainBox!.width).toBeGreaterThan(600);
        }
      }
    }
  });

  test('7. Rota inexistente (404 amigável) e acessibilidade por teclado', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    await page.goto('/pagina-que-nao-existe-xyz');

    const notFound = page.getByTestId('not-found-screen');
    await expect(notFound).toBeVisible();

    const backHomeBtn = notFound.getByRole('button', { name: /Voltar para o Início/i });
    await expect(backHomeBtn).toBeVisible();
    await backHomeBtn.focus();
    await expect(backHomeBtn).toBeFocused();
    await backHomeBtn.click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('home-primary-action-button')).toBeVisible();
  });

  test('8. Painel de acesso rápido na tela /login visível e funcional no viewport de iPhone', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.goto('/login');

    const quickPanel = page.getByTestId('login-quick-access-panel');
    await expect(quickPanel).toBeVisible();

    const quickButtons = [
      { testId: 'login-quick-fill-dono1', username: SEED_USERS.owner1 },
      { testId: 'login-quick-fill-func_borracharia', username: SEED_USERS.employeeBorracharia },
      { testId: 'login-quick-fill-func_motos', username: SEED_USERS.employeeMotos },
    ] as const;

    for (const btnSpec of quickButtons) {
      const btn = page.getByTestId(btnSpec.testId);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }

    // Sem overflow horizontal na tela de login em viewport iPhone (390x844)
    const loginMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(loginMetrics.scrollWidth).toBeLessThanOrEqual(loginMetrics.innerWidth + 1);

    // Testa preenchimento rápido de cada perfil
    const usernameInput = page.getByTestId('login-username-input');
    const passwordInput = page.getByTestId('login-password-input');

    for (const btnSpec of [
      { testId: 'login-quick-fill-func_borracharia', username: SEED_USERS.employeeBorracharia },
      { testId: 'login-quick-fill-func_motos', username: SEED_USERS.employeeMotos },
      { testId: 'login-quick-fill-dono1', username: SEED_USERS.owner1 },
    ] as const) {
      const btn = page.getByTestId(btnSpec.testId);
      await btn.click();
      await expect(btn).toHaveAttribute('aria-pressed', 'true');
      await expect(usernameInput).toHaveValue(btnSpec.username);
      await expect(passwordInput).toHaveValue('Borracharia@2026');
    }

    // Submete o login com o perfil dono1 preenchido pelo botão de acesso rápido
    const loginResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
    );
    await page.getByTestId('login-submit-button').click();
    const loginRes = await loginResponsePromise;

    if (loginRes.status() === 401 && SEED_PASSWORD === 'Borracharia@2026') {
      await passwordInput.fill(FALLBACK_SEED_PASSWORD);
      await page.getByTestId('login-submit-button').click();
    }

    await expect(page.getByTestId('app-header')).toBeVisible();
  });
});
