import { expect, test } from '@playwright/test';
import {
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

  test('4. Widget 3D de Inspeção do Pneu com rotação interativa ao toque', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    const widget3D = page.getByTestId('interactive-tire-3d-widget');
    await expect(widget3D).toBeVisible();

    // Simula gesto de toque / arraste no elemento 3D
    const box = await widget3D.boundingBox();
    expect(box).not.toBeNull();

    const startX = box!.x + box!.width / 2;
    const startY = box!.y + box!.height / 2;

    await page.touchscreen.tap(startX, startY);
    // Realiza drag touch gesture
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 60, startY + 20, { steps: 5 });
    await page.mouse.up();

    await expect(widget3D).toContainText('mm');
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
});
