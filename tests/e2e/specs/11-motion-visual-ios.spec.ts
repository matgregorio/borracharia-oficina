import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  FALLBACK_SEED_PASSWORD,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
} from '../helpers/api-and-auth';

const IOS_VISUAL_SCREENSHOT_DIR = path.resolve(__dirname, '../test-results/ios-visual');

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
    expect(navClass).toMatch(/pb-safe|safe-area-inset-bottom/);
    expect(navClass).toContain('backdrop-blur-xl');
  });

  test('2. Micro-interações táteis nos botões com recoil suave (Emil Kowalski)', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    const primaryAction = page.getByTestId('home-primary-action-button');
    await expect(primaryAction).toBeVisible();

    const buttonClass = await primaryAction.getAttribute('class');
    // Deve possuir recoil de escala ativa e timing spring GPU-safe
    expect(buttonClass).toContain('active:scale-[0.96]');
    expect(buttonClass).toContain('will-change-transform');
    expect(buttonClass).toContain('touch-manipulation');
    expect(buttonClass).not.toContain('transition-all');
  });

  test('3. BottomSheetModal com drag handle e animação spring ao abrir modal', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Aciona o botão de logout no header
    const logoutBtn = page.getByTestId('header-logout-button');
    await logoutBtn.click();

    // Modal drawer estilo iOS BottomSheet
    const bottomSheet = page.getByTestId('bottom-sheet-modal');
    await expect(bottomSheet).toBeVisible();
    await expect(page.getByTestId('bottom-sheet-drag-handle')).toBeVisible();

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

  test('9. iPhone 390x844: Header sem truncamento, zero transition-all, filtros /orcamentos limpos e /caixa sem enums crus', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // 9a. Saudação na Home não deve truncar nem estourar o header em 390px
    const greeting = page.getByTestId('header-user-greeting');
    await expect(greeting).toBeVisible();
    const greetingOverflow = await greeting.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(greetingOverflow, 'Saudação no header truncou em 390px').toBe(false);

    // 9b. Controles primários não devem computar transition-property: all
    for (const testId of [
      'home-primary-action-button',
      'unit-switch-borracharia',
      'nav-tab-home',
    ] as const) {
      const prop = await page
        .getByTestId(testId)
        .evaluate((el) => window.getComputedStyle(el).transitionProperty);
      expect(prop, `Controle ${testId} ainda usa transition-property: all`).not.toBe('all');
    }

    // 9c. Título em /configuracoes totalmente visível sem truncamento ("Configurações do Sistema")
    await page.goto('/configuracoes');
    const settingsTitle = page.getByTestId('header-page-title');
    await expect(settingsTitle).toContainText('Configurações do Sistema');
    const titleOverflow = await settingsTitle.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(titleOverflow, 'Título de Configurações truncou em 390px').toBe(false);

    // 9d. Filtros em /orcamentos sem scrollbar horizontal e sem corte do chip "Convertidos"
    await page.goto('/orcamentos');
    const quotesFilterBar = page.getByTestId('quotes-filter-bar');
    await expect(quotesFilterBar).toBeVisible();
    const filterOverflow = await quotesFilterBar.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(filterOverflow, 'Barra de filtros em /orcamentos tem overflow horizontal em 390px').toBe(false);
    await expect(page.getByTestId('quotes-filter-CONVERTED')).toBeVisible();

    // 9e. /caixa sem enums crus em inglês (SERVICE_PAYMENT, EXPENSE, CASH, RECEIVABLE_PAYMENT)
    await page.goto('/caixa');
    const cashList = page.getByTestId('cash-movements-list');
    if (await cashList.isVisible()) {
      const text = (await cashList.innerText()) || '';
      expect(text).not.toMatch(/\b(SERVICE_PAYMENT|RECEIVABLE_PAYMENT|EXPENSE|CASH)\b/);
    }
  });

  test('10. Gesto swipe-down no BottomSheetModal e captura de screenshots visuais iOS (390x844)', async ({
    page,
  }) => {
    fs.mkdirSync(IOS_VISUAL_SCREENSHOT_DIR, { recursive: true });

    // Screenshot 1: Login iOS
    await page.goto('/login');
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.goto('/login');
    await expect(page.getByTestId('login-quick-access-panel')).toBeVisible();
    await page.screenshot({
      path: path.join(IOS_VISUAL_SCREENSHOT_DIR, '01-login-ios.png'),
      fullPage: false,
    });

    // Autentica e captura Home (KPIs + Chart)
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await expect(page.getByTestId('home-interactive-dashboard')).toBeVisible();
    await page.screenshot({
      path: path.join(IOS_VISUAL_SCREENSHOT_DIR, '02-home-kpis-chart-ios.png'),
      fullPage: false,
    });

    // Abre BottomSheetModal, captura screenshot e fecha via gesto swipe-down no drag handle
    await page.getByTestId('header-logout-button').click();
    const bottomSheet = page.getByTestId('bottom-sheet-modal');
    await expect(bottomSheet).toBeVisible();

    const dragHandle = page.getByTestId('bottom-sheet-drag-handle');
    await expect(dragHandle).toBeVisible();
    await page.screenshot({
      path: path.join(IOS_VISUAL_SCREENSHOT_DIR, '03-bottom-sheet-open-ios.png'),
      fullPage: false,
    });

    const handleBox = await dragHandle.boundingBox();
    expect(handleBox).not.toBeNull();
    const startX = handleBox!.x + handleBox!.width / 2;
    const startY = handleBox!.y + handleBox!.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX, startY + 140, { steps: 10 });
    await page.mouse.up();
    await expect(bottomSheet).not.toBeVisible();

    // Screenshot 4: Caixa PT-BR
    await page.goto('/caixa');
    await expect(page.getByTestId('app-header')).toBeVisible();
    await page.screenshot({
      path: path.join(IOS_VISUAL_SCREENSHOT_DIR, '04-caixa-ptbr-ios.png'),
      fullPage: false,
    });

    // Screenshot 5: Relatórios Dataviz (aguarda draw-in de 650ms concluir para captura limpa)
    await page.goto('/relatorios');
    await expect(page.getByTestId('interactive-profit-chart')).toBeVisible();
    await page.waitForTimeout(750);
    await page.screenshot({
      path: path.join(IOS_VISUAL_SCREENSHOT_DIR, '05-relatorios-dataviz-ios.png'),
      fullPage: false,
    });
  });

  test('11. Acessibilidade (roles ARIA) e conformidade com prefers-reduced-motion: reduce', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Verifica que transições colapsam para <= 1ms sob reduced-motion
    const primaryDuration = await page
      .getByTestId('home-primary-action-button')
      .evaluate((el) => window.getComputedStyle(el).transitionDuration);
    expect(parseFloat(primaryDuration)).toBeLessThanOrEqual(0.01);

    // Verifica papéis ARIA essenciais na árvore semântica
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
    await expect(page.getByRole('search')).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Visões operacionais do pátio' })).toBeVisible();
    await expect(page.getByRole('tab', { name: /No Pátio/i })).toHaveAttribute('aria-selected', 'true');

    // Dialog ARIA ao abrir confirmação
    await page.getByTestId('header-logout-button').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await page.getByTestId('logout-cancel-button').click();
    await expect(dialog).not.toBeVisible();
  });

  test('12. Auditoria Pós-Correção iOS 390x844: Toast inferior sem sobreposição, BottomSheet blur/foco, Checklist PT-BR e selects/textareas >= 16px', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // 12a. Toast ao trocar de unidade aparece na parte inferior e NÃO sobrepõe o seletor de unidade
    const borrachariaBtn = page.getByTestId('unit-switch-borracharia');
    const motosBtn = page.getByTestId('unit-switch-mecanica_motos');
    await expect(borrachariaBtn).toBeVisible();
    await expect(motosBtn).toBeVisible();

    const wasBorrachariaActive = (await borrachariaBtn.getAttribute('aria-pressed')) === 'true';
    await (wasBorrachariaActive ? motosBtn : borrachariaBtn).click();

    const toast = page.getByTestId('toast-notification');
    await expect(toast).toBeVisible();

    const [toastBox, borrachariaBox, motosBox] = await Promise.all([
      toast.boundingBox(),
      borrachariaBtn.boundingBox(),
      motosBtn.boundingBox(),
    ]);
    expect(toastBox).not.toBeNull();
    expect(borrachariaBox).not.toBeNull();
    expect(motosBox).not.toBeNull();

    // Verifica que Toast está na metade inferior da viewport (844px) e totalmente abaixo do seletor de unidade
    expect(toastBox!.y, 'Toast deve aparecer na parte inferior da tela').toBeGreaterThan(422);
    expect(
      toastBox!.y,
      'Toast não deve sobrepor o botão unit-switch-borracharia'
    ).toBeGreaterThanOrEqual(borrachariaBox!.y + borrachariaBox!.height);
    expect(
      toastBox!.y,
      'Toast não deve sobrepor o botão unit-switch-mecanica_motos'
    ).toBeGreaterThanOrEqual(motosBox!.y + motosBox!.height);

    // Retorna para Borracharia para validar OS #0001
    if (wasBorrachariaActive) {
      await borrachariaBtn.click();
      await expect(borrachariaBtn).toHaveAttribute('aria-pressed', 'true');
    }

    // 12b. BottomSheetModal: backdropFilter !== 'none', foco movido para dentro ao abrir e restaurado ao fechar
    const logoutBtn = page.getByTestId('header-logout-button');
    await logoutBtn.focus();
    await expect(logoutBtn).toBeFocused();
    await logoutBtn.click();

    const bottomSheet = page.getByTestId('bottom-sheet-modal');
    await expect(bottomSheet).toBeVisible();

    const backdropFilter = await bottomSheet.evaluate((dialogEl) => {
      const backdropEl = dialogEl.querySelector(
        '[data-testid="bottom-sheet-backdrop"], :scope > [aria-hidden="true"]'
      );
      if (!backdropEl) return 'none';
      const style = window.getComputedStyle(backdropEl);
      return (
        style.backdropFilter ||
        (style as unknown as { webkitBackdropFilter?: string }).webkitBackdropFilter ||
        'none'
      );
    });
    expect(backdropFilter, 'BottomSheetModal deve aplicar backdrop-filter blur').not.toBe('none');

    await expect
      .poll(() =>
        bottomSheet.evaluate((dialogEl) => dialogEl.contains(document.activeElement))
      )
      .toBe(true);

    await page.getByTestId('logout-cancel-button').click();
    await expect(bottomSheet).not.toBeVisible();
    await expect(logoutBtn).toBeFocused();

    // 12c. Detalhe de OS (/ordens-servico -> OS #0001): checklist com nível de combustível traduzido em PT-BR
    await page.goto('/ordens-servico');
    const os0001Card = page
      .getByTestId('work-order-card')
      .filter({ hasText: '#0001' })
      .first();
    await expect(os0001Card).toBeVisible();
    await os0001Card.locator('[role="button"]').first().click();

    await expect(page.getByTestId('work-order-detail-number')).toContainText('#0001');
    const checklistHeading = page.getByRole('heading', { name: /Checklist de Entrada/i });
    await expect(checklistHeading).toBeVisible();

    const detailMainText = (await page.locator('main').innerText()) || '';
    expect(detailMainText).not.toContain('Nível HALF');
    expect(detailMainText).not.toMatch(/\b(EMPTY|ONE_QUARTER|HALF|THREE_QUARTERS|FULL)\b/);
    expect(detailMainText).toMatch(
      /Combustível:\s*(?:Nível\s+)?(1\/2|Meio|Reserva|1\/4|3\/4|Cheio|Vazio)/i
    );

    // 12d. <select> e <textarea> em /ordens-servico/nova com font-size >= 16px no viewport 390x844 (zero auto-zoom iOS)
    await page.goto('/ordens-servico/nova');
    await expect(page.getByTestId('work-order-form-vehicle-select')).toBeVisible();
    await expect(page.getByTestId('work-order-description-input')).toBeVisible();

    const formFields = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll('select, textarea'));
      return elements.map((el) => ({
        tag: el.tagName.toLowerCase(),
        id: el.id || el.getAttribute('data-testid') || 'unnamed',
        fontSize: parseFloat(window.getComputedStyle(el).fontSize),
      }));
    });

    expect(formFields.length).toBeGreaterThanOrEqual(4);
    for (const field of formFields) {
      expect(
        field.fontSize,
        `<${field.tag} id="${field.id}"> tem font-size ${field.fontSize}px (< 16px dispara auto-zoom no iOS Safari)`
      ).toBeGreaterThanOrEqual(16);
    }
  });

  test('13. Matriz Completa das 8 Categorias da Auditoria em Todas as Rotas e Formulários (iPhone 390x844)', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Rotas principais + sub-rotas de formulário para varredura completa em 390x844
    const allRoutes = [
      '/',
      '/clientes',
      '/clientes/novo',
      '/veiculos/novo',
      '/ordens-servico',
      '/ordens-servico/nova',
      '/orcamentos',
      '/orcamentos/novo',
      '/estoque',
      '/estoque/produtos/novo',
      '/caixa',
      '/caixa/movimentacoes/nova',
      '/fiado',
      '/relatorios',
      '/agendamentos',
      '/agendamentos/novo',
      '/configuracoes',
      '/configuracoes/modulos',
      '/configuracoes/usuarios',
      '/configuracoes/fiscal',
    ] as const;

    const forbiddenRawEnums = /\b(SERVICE_PAYMENT|RECEIVABLE_PAYMENT|WORK_ORDER_OUT|PURCHASE_ENTRY|MANUAL_ADJUSTMENT|Nível HALF|ONE_QUARTER|THREE_QUARTERS)\b/;

    for (const route of allRoutes) {
      await page.goto(route);
      await expect(page.getByTestId('app-header')).toBeVisible();
      await expect(page.locator('main')).toBeVisible();

      const audit = await page.evaluate(() => {
        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;

        // Categoria 1: Zero transition-all ativo (transitionDuration > 0 com transitionProperty === 'all')
        const interactiveEls = Array.from(
          document.querySelectorAll<HTMLElement>('button, a, [role="tab"], [role="button"]')
        ).filter((el) => el.offsetParent !== null);

        const transitionAllOffenders = interactiveEls
          .filter((el) => {
            const st = window.getComputedStyle(el);
            const dur = parseFloat(st.transitionDuration || '0');
            return st.transitionProperty === 'all' && Number.isFinite(dur) && dur > 0;
          })
          .map((el) => el.getAttribute('data-testid') || el.tagName);

        // Categoria 3: Header sem truncamento (scrollWidth <= clientWidth + 2)
        const titleEl = document.querySelector<HTMLElement>(
          '[data-testid="header-page-title"], [data-testid="header-user-greeting"]'
        );
        const titleOverflow = titleEl ? titleEl.scrollWidth - titleEl.clientWidth : 0;

        // Categoria 6: Zero inputs/selects/textareas visíveis < 16px no mobile 390px
        const formControls = Array.from(
          document.querySelectorAll<HTMLElement>(
            'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea'
          )
        ).filter((el) => el.offsetParent !== null);

        const smallInputs = formControls
          .map((el) => ({
            id: el.id || el.getAttribute('data-testid') || el.tagName,
            fontSize: parseFloat(window.getComputedStyle(el).fontSize),
          }))
          .filter((item) => Number.isFinite(item.fontSize) && item.fontSize < 16);

        // Touch action manipulation nos botões visíveis
        const missingTouchAction = Array.from(
          document.querySelectorAll<HTMLElement>('button')
        )
          .filter((el) => el.offsetParent !== null)
          .filter((el) => {
            const ta = window.getComputedStyle(el).touchAction;
            return ta !== 'manipulation' && ta !== 'none';
          })
          .map((el) => el.getAttribute('data-testid') || el.textContent?.trim().slice(0, 20) || 'button');

        const mainText = document.querySelector('main')?.innerText || '';

        return {
          scrollWidth,
          innerWidth,
          transitionAllOffenders,
          titleOverflow,
          smallInputs,
          missingTouchAction,
          mainText,
        };
      });

      expect(
        audit.scrollWidth,
        `[Cat.3/5] Overflow horizontal em ${route}: scrollWidth=${audit.scrollWidth} > innerWidth=${audit.innerWidth}`
      ).toBeLessThanOrEqual(audit.innerWidth + 1);

      expect(
        audit.transitionAllOffenders,
        `[Cat.1] transition-all encontrado em ${route}`
      ).toEqual([]);

      expect(
        audit.titleOverflow,
        `[Cat.3] Título truncado no header em ${route}`
      ).toBeLessThanOrEqual(2);

      expect(
        audit.smallInputs,
        `[Cat.6] Inputs < 16px (auto-zoom iOS) em ${route}`
      ).toEqual([]);

      expect(
        audit.missingTouchAction,
        `[Cat.1] Botões sem touch-action: manipulation em ${route}`
      ).toEqual([]);

      expect(
        audit.mainText,
        `[Cat.6] Enum cru em inglês encontrado em ${route}`
      ).not.toMatch(forbiddenRawEnums);
    }

    // Categoria 2: Barra de limite de fiado usa GPU scaleX (transform !== 'none')
    await page.goto('/fiado');
    const firstClientCard = page.locator('[data-testid^="receivable-client-card-"]').first();
    if ((await firstClientCard.count()) > 0) {
      await firstClientCard.click();
      const progressBar = page.locator('[data-testid="credit-limit-progress-bar"], [role="progressbar"] > div').first();
      if ((await progressBar.count()) > 0) {
        const barTransform = await progressBar.evaluate((el) => window.getComputedStyle(el).transform);
        expect(barTransform).not.toBe('none');
      }
    }

    // Categoria 8: InteractiveProfitChart atualiza data-signature ao trocar período na Home
    await page.goto('/');
    const chartSvg = page.locator('[data-testid="interactive-profit-chart"] svg').first();
    await expect(chartSvg).toBeVisible();
    const sigMonth = await chartSvg.getAttribute('data-signature');
    await page.getByTestId('home-dashboard-period-TODAY').click();
    await expect.poll(() => chartSvg.getAttribute('data-signature')).not.toBe(sigMonth);

    // Categoria 4: Centavos do KPI Receita Bruta visíveis sem corte e título corrigido
    await page.getByTestId('home-dashboard-period-MONTH').click();
    await expect(page.getByTestId('home-kpi-gross-revenue')).toContainText(/R\$\s*6\.120,00/);
    await expect(page.getByTestId('interactive-profit-chart')).toContainText(
      'Evolução Financeira (Receita vs. Resultado Líquido)'
    );
  });

  test('14. 5 Melhorias de Navegação (Gaveta, Faixa Unidade, +, Busca Global, Sidebar Desktop, Contexto) e Google Allowlist', async ({
    page,
  }) => {
    // 14a. Tela de Login exibe seção Google Allowlist
    await page.goto('/login');
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.goto('/login');
    await expect(page.getByTestId('google-login-section')).toBeVisible();

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // 14b. Faixa de identidade visual da unidade (Azul Borracharia <-> Âmbar Motos)
    const identityBar = page.getByTestId('unit-identity-bar');
    await expect(identityBar).toBeVisible();
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(identityBar).toHaveClass(/bg-blue-500/);

    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(identityBar).toHaveClass(/bg-amber-500/);
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(identityBar).toHaveClass(/bg-blue-500/);

    // 14c. Gaveta Rápida de Módulos (1 toque para Caixa Diário)
    await page.getByTestId('header-modules-menu-button').click();
    const modulesDrawer = page.getByTestId('modules-drawer-modal');
    await expect(modulesDrawer).toBeVisible();
    await modulesDrawer.getByRole('button', { name: /Caixa/i }).first().click();
    await expect(page).toHaveURL(/\/caixa$/);

    // 14d. Botão Global + (Ação Rápida)
    await page.getByTestId('header-quick-action-button').click();
    const quickActionModal = page.getByTestId('quick-action-modal');
    await expect(quickActionModal).toBeVisible();
    await quickActionModal.getByRole('button', { name: /Nova Ordem de Serviço/i }).click();
    await expect(page).toHaveURL(/\/ordens-servico\/nova$/);

    // 14e. Header exibe Agenda e remove Lupa e IA da barra superior
    await expect(page.getByTestId('header-global-search-button')).toHaveCount(0);
    await expect(page.getByTestId('header-ai-assistant-button')).toHaveCount(0);
    await page.getByTestId('header-scheduling-button').click();
    await expect(page).toHaveURL(/\/agendamentos$/);

    // 14f. Preservação de contexto ao trocar unidade a partir de sub-rota de detalhe de OS
    await page.goto('/ordens-servico');
    const osCard = page.getByTestId('work-order-card').first();
    await expect(osCard).toBeVisible();
    await osCard.locator('[role="button"]').first().click();
    await expect(page).toHaveURL(/\/ordens-servico\/.+/);
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(page).toHaveURL(/\/ordens-servico$/);

    // 14g. Cadastro de conta Google autorizada em Ajustes > Equipe e Acessos (exclusivo Google, sem campo de senha)
    await page.goto('/configuracoes/usuarios/novo');
    const emailInput = page.getByTestId('user-form-email-input');
    await expect(emailInput).toBeVisible();
    await expect(page.getByTestId('user-form-password-input')).toHaveCount(0);
    const emailFontSize = await emailInput.evaluate((el) =>
      parseFloat(window.getComputedStyle(el).fontSize)
    );
    expect(emailFontSize).toBeGreaterThanOrEqual(16);

    // 14h. Sidebar Desktop visível em 1280x800 e BottomNav oculta
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('desktop-sidebar')).toBeVisible();
    await expect(page.getByTestId('bottom-nav')).toBeHidden();
    const desktopMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(desktopMetrics.scrollWidth).toBeLessThanOrEqual(desktopMetrics.innerWidth + 1);
  });

  test('15. Agenda Futura de Motos (Dia/Futuros/Calendário + Presets) e Assistente IA (Chat + Confirmação)', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // 15a. Sem overflow em 320px com botão de Agenda no header
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/');
    await expect(page.getByTestId('header-scheduling-button')).toBeVisible();
    await expect(page.getByTestId('header-ai-assistant-button')).toHaveCount(0);
    await expect(page.getByTestId('header-global-search-button')).toHaveCount(0);
    const compactOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(compactOverflow.scrollWidth).toBeLessThanOrEqual(compactOverflow.innerWidth + 1);

    // Volta para viewport iPhone 14 (390x844)
    await page.setViewportSize({ width: 390, height: 844 });

    // 15b. Alterna para Mecânica de Motos e testa Agenda Futura multi-modo
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await page.goto('/agendamentos');
    await expect(page.getByTestId('schedule-unit-moto-badge')).toBeVisible();
    await expect(page.getByTestId('schedule-view-mode')).toBeVisible();

    // Modo Futuros (30d)
    await page.getByTestId('schedule-view-upcoming').click();
    await expect(page.getByTestId('schedule-view-upcoming')).toHaveAttribute('aria-pressed', 'true');

    // Modo Calendário Mensal + agendar para dia selecionado
    await page.getByTestId('schedule-view-calendar').click();
    await expect(page.getByTestId('schedule-view-calendar')).toHaveAttribute('aria-pressed', 'true');
    const calendarNewBtn = page.getByTestId('schedule-calendar-new-for-date');
    await expect(calendarNewBtn).toBeVisible();
    await calendarNewBtn.click();
    await expect(page).toHaveURL(/\/agendamentos\/novo\?date=\d{4}-\d{2}-\d{2}/);

    // Presets rápidos de Moto + Datas futuras + inputs >= 16px
    await expect(page.getByTestId('schedule-quick-dates')).toBeVisible();
    await expect(page.getByTestId('schedule-service-presets')).toBeVisible();
    await page.getByTestId('schedule-service-presets').getByRole('button', { name: /Troca de Óleo/i }).click();
    await expect(page.getByTestId('schedule-service-description-input')).toHaveValue(/Troca de Óleo/i);

    const scheduleFormAudit = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll<HTMLElement>('input, select, textarea')).filter(
        (el) => el.offsetParent !== null
      );
      const smallInputs = inputs
        .filter((el) => parseFloat(window.getComputedStyle(el).fontSize) < 16)
        .map((el) => el.getAttribute('data-testid') || el.tagName);
      const transitionAll = Array.from(document.querySelectorAll<HTMLElement>('*'))
        .filter((el) => el.offsetParent !== null)
        .filter((el) => {
          const cs = window.getComputedStyle(el);
          return cs.transitionProperty === 'all' && cs.transitionDuration !== '0s';
        })
        .length;
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        smallInputs,
        transitionAll,
      };
    });
    expect(scheduleFormAudit.scrollWidth).toBeLessThanOrEqual(scheduleFormAudit.innerWidth + 1);
    expect(scheduleFormAudit.smallInputs).toEqual([]);
    expect(scheduleFormAudit.transitionAll).toBe(0);

    // 15c. Assistente IA a partir da Agenda (/agendamentos) -> interpreta -> prévia -> confirma cadastro direto
    await page.goto('/agendamentos');
    await page.getByTestId('floating-ai-assistant-button').click();
    const aiModal = page.getByTestId('ai-assistant-modal');
    await expect(aiModal).toBeVisible();

    const chatInput = page.getByTestId('ai-chat-input');
    const chatFontSize = await chatInput.evaluate((el) => parseFloat(window.getComputedStyle(el).fontSize));
    expect(chatFontSize).toBeGreaterThanOrEqual(16);

    await chatInput.fill('Agendar troca de óleo da moto para Ana Paula amanhã às 14h');
    await page.getByTestId('ai-send-button').click();

    const confirmBtn = page.getByTestId('ai-confirm-actions-button');
    await expect(confirmBtn).toBeVisible({ timeout: 8000 });
    await confirmBtn.click();

    await expect(aiModal).toContainText(/salvo com sucesso|salvos com sucesso/i, { timeout: 8000 });
    await expect(aiModal.getByRole('button', { name: /Abrir/i }).first()).toBeVisible();

    // 15d. Desktop Sidebar também exibe botão da IA
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('sidebar-ai-assistant-button')).toBeVisible();
  });

  test('16. Menu Inferior Flutuante, Animações de Tela/Carregamento e Auditoria Completa do Modo Noturno em Todas as Telas', async ({
    page,
  }) => {
    const screenshotsDir =
      'C:/Users/Mateus/.gemini/antigravity/brain/361cc7f2-c79c-4d32-b952-61b632360899/scratch/dark_audit';

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    // 16a. Menu Inferior Flutuante (floating dock pill) sem sobrepor botão flutuante de IA
    const bottomNav = page.getByTestId('bottom-nav');
    const floatingAi = page.getByTestId('floating-ai-assistant-button');
    await expect(bottomNav).toBeVisible();
    await expect(floatingAi).toBeVisible();

    const dockMetrics = await page.evaluate(() => {
      const nav = document.querySelector<HTMLElement>('[data-testid="bottom-nav"]');
      const ai = document.querySelector<HTMLElement>('[data-testid="floating-ai-assistant-button"]');
      if (!nav || !ai) return null;
      const navRect = nav.getBoundingClientRect();
      const aiRect = ai.getBoundingClientRect();
      const navStyle = window.getComputedStyle(nav);
      return {
        borderRadius: parseFloat(navStyle.borderTopLeftRadius || '0'),
        leftGap: navRect.left,
        rightGap: window.innerWidth - navRect.right,
        bottomGap: window.innerHeight - navRect.bottom,
        aiBottom: aiRect.bottom,
        navTop: navRect.top,
      };
    });
    expect(dockMetrics).not.toBeNull();
    expect(dockMetrics!.borderRadius).toBeGreaterThanOrEqual(16);
    expect(dockMetrics!.leftGap).toBeGreaterThanOrEqual(8);
    expect(dockMetrics!.rightGap).toBeGreaterThanOrEqual(8);
    expect(dockMetrics!.bottomGap).toBeGreaterThanOrEqual(8);
    expect(dockMetrics!.aiBottom).toBeLessThanOrEqual(dockMetrics!.navTop + 1);

    // 16b. Alternância Claro <-> Noturno + persistência no reload + zero overflow em 320px
    const themeToggle = page.getByTestId('header-theme-toggle-button');
    await expect(themeToggle).toBeVisible();
    await themeToggle.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(true);
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('oficina_theme')))
      .toBe('dark');

    // Reload preserva modo noturno
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(true);

    // Checagem de header 320px com todos os botões (incluindo Sol/Lua e IA)
    await page.setViewportSize({ width: 320, height: 568 });
    const header320 = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(header320.scrollWidth).toBeLessThanOrEqual(header320.innerWidth + 1);

    // Retorna para iPhone 14 (390x844) e audita TODAS as telas em Modo Noturno
    await page.setViewportSize({ width: 390, height: 844 });

    const allDarkRoutes = [
      '/',
      '/ordens-servico',
      '/ordens-servico/nova',
      '/orcamentos',
      '/orcamentos/novo',
      '/clientes',
      '/clientes/novo',
      '/veiculos/novo',
      '/estoque',
      '/estoque/produtos/novo',
      '/estoque/entrada',
      '/estoque/ajuste',
      '/estoque/fornecedores',
      '/estoque/movimentacoes',
      '/caixa',
      '/fiado',
      '/relatorios',
      '/agendamentos',
      '/agendamentos/novo',
      '/configuracoes',
      '/configuracoes/modulos',
      '/configuracoes/usuarios',
      '/configuracoes/usuarios/novo',
      '/configuracoes/fiscal',
    ];

    for (const route of allDarkRoutes) {
      await page.goto(route);
      await page.waitForTimeout(220);

      const darkAudit = await page.evaluate(() => {
        const isDark = document.documentElement.classList.contains('dark');
        const bodyBg = window.getComputedStyle(document.body).backgroundColor;
        const rgbMatch = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(bodyBg);
        const bodyRgb = rgbMatch
          ? [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])]
          : [255, 255, 255];

        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;

        const transitionAll = Array.from(document.querySelectorAll<HTMLElement>('*'))
          .filter((el) => el.offsetParent !== null)
          .filter((el) => {
            const cs = window.getComputedStyle(el);
            return cs.transitionProperty === 'all' && cs.transitionDuration !== '0s';
          })
          .map((el) => el.getAttribute('data-testid') || el.tagName);

        const smallInputs = Array.from(
          document.querySelectorAll<HTMLElement>(
            'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, textarea'
          )
        )
          .filter((el) => el.offsetParent !== null)
          .filter((el) => parseFloat(window.getComputedStyle(el).fontSize) < 16)
          .map((el) => el.getAttribute('data-testid') || el.tagName);

        // Detecta containers grandes ainda presos em branco puro (#FFFFFF) no modo noturno
        const pureWhiteSurfaces = Array.from(
          document.querySelectorAll<HTMLElement>('main div, main section, main article, main form, main table')
        )
          .filter((el) => el.offsetParent !== null)
          .filter((el) => {
            const bg = window.getComputedStyle(el).backgroundColor;
            if (bg !== 'rgb(255, 255, 255)') return false;
            const r = el.getBoundingClientRect();
            return r.width >= 100 && r.height >= 36;
          })
          .map((el) => el.getAttribute('data-testid') || el.className.toString().slice(0, 60));

        // Auditoria WCAG real de contraste (texto vs fundo efetivo) em TODOS botões e badges visíveis!
        const parseRgba = (s: string): [number, number, number, number] | null => {
          const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(s);
          if (!m) return null;
          return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
        };
        const relLum = (r: number, g: number, b: number) => {
          const toLin = (c: number) => {
            const v = c / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
        };
        const getEffectiveBg = (el: HTMLElement): [number, number, number] => {
          let cur: HTMLElement | null = el;
          while (cur) {
            const bg = parseRgba(window.getComputedStyle(cur).backgroundColor);
            if (bg && bg[3] > 0.35) {
              return [bg[0], bg[1], bg[2]];
            }
            cur = cur.parentElement;
          }
          return [9, 9, 11];
        };

        const lowContrastButtons = Array.from(
          document.querySelectorAll<HTMLElement>('main button, main a, main [role="button"]')
        )
          .filter((el) => el.offsetParent !== null && !el.hasAttribute('disabled'))
          .filter((el) => (el.innerText || '').trim().length > 0)
          .map((el) => {
            const fg = parseRgba(window.getComputedStyle(el).color);
            if (!fg || fg[3] < 0.2) return null;
            const bg = getEffectiveBg(el);
            const l1 = relLum(fg[0], fg[1], fg[2]);
            const l2 = relLum(bg[0], bg[1], bg[2]);
            const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            if (ratio < 2.8) {
              return `${el.getAttribute('data-testid') || el.innerText.trim().slice(0, 24)} (ratio=${ratio.toFixed(2)}, fg=${fg.slice(0, 3).join(',')}, bg=${bg.join(',')})`;
            }
            return null;
          })
          .filter((x): x is string => x !== null);

        // Verifica que o FAB arrastável nunca é cortado fora da tela
        const fabEl = document.querySelector<HTMLElement>('[data-testid="draggable-ai-fab"]');
        const fabRightOverflow = fabEl
          ? fabEl.getBoundingClientRect().right - document.documentElement.clientWidth
          : 0;

        return {
          isDark,
          bodyRgb,
          scrollWidth,
          innerWidth,
          transitionAll,
          smallInputs,
          pureWhiteSurfaces,
          lowContrastButtons,
          fabRightOverflow,
        };
      });

      expect(darkAudit.isDark, `Dark class perdida em ${route}`).toBe(true);
      expect(darkAudit.bodyRgb[0], `Body claro em ${route}: ${darkAudit.bodyRgb}`).toBeLessThan(30);
      expect(darkAudit.bodyRgb[1], `Body claro em ${route}: ${darkAudit.bodyRgb}`).toBeLessThan(30);
      expect(darkAudit.bodyRgb[2], `Body claro em ${route}: ${darkAudit.bodyRgb}`).toBeLessThan(30);
      expect(darkAudit.scrollWidth, `Overflow horizontal em ${route}`).toBeLessThanOrEqual(
        darkAudit.innerWidth + 1
      );
      expect(darkAudit.transitionAll, `transition-all ativo em ${route}`).toEqual([]);
      expect(darkAudit.smallInputs, `Inputs < 16px em ${route}`).toEqual([]);
      expect(darkAudit.pureWhiteSurfaces, `Container branco puro (#fff) em modo noturno na rota ${route}`).toEqual([]);
      expect(darkAudit.lowContrastButtons, `Contraste baixo (texto ilegível) em modo noturno na rota ${route}`).toEqual([]);
      expect(darkAudit.fabRightOverflow, `FAB arrastável cortado na borda direita em ${route}`).toBeLessThanOrEqual(-4);

      if (route === '/ordens-servico/nova') {
        await page.getByTestId('checklist-fuel-HALF').click();
        await page.waitForTimeout(120);
        await page.screenshot({ path: `${screenshotsDir}/dark_wo_new_checklist.png`, fullPage: true });
      } else if (route === '/') {
        await page.screenshot({ path: `${screenshotsDir}/dark_home.png` });
      } else if (route === '/ordens-servico') {
        await page.screenshot({ path: `${screenshotsDir}/dark_work_orders.png` });
      } else if (route === '/agendamentos') {
        await page.getByTestId('unit-switch-mecanica_motos').click();
        await page.waitForTimeout(200);
        await page.getByTestId('schedule-view-calendar').click();
        await page.waitForTimeout(200);
        await page.screenshot({ path: `${screenshotsDir}/dark_schedules_moto_calendar.png` });
      } else if (route === '/caixa') {
        await page.screenshot({ path: `${screenshotsDir}/dark_cash.png` });
      }
    }

    // 16c. Chat IA aberto em Modo Noturno + screenshot
    await page.goto('/');
    await page.getByTestId('floating-ai-assistant-button').click();
    await expect(page.getByTestId('ai-assistant-modal')).toBeVisible();
    await page.waitForTimeout(280);
    await page.screenshot({ path: `${screenshotsDir}/dark_ai_drawer.png` });

    // 16d. Desktop Sidebar em Modo Noturno com botão de tema visível
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('sidebar-theme-toggle-button')).toBeVisible();
    await expect(page.getByTestId('bottom-nav')).toBeHidden();

    // 16e. Alterna de volta para Modo Claro e valida remoção da classe dark
    await page.getByTestId('sidebar-theme-toggle-button').click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(false);

    // 16f. Tela de Login em Modo Noturno
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await page.evaluate(() => {
      window.localStorage.removeItem('oficina_access_token');
      window.localStorage.removeItem('oficina_refresh_token');
    });
    await page.goto('/login');
    const loginToggle = page.getByTestId('login-theme-toggle-button');
    await expect(loginToggle).toBeVisible();
    await loginToggle.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(true);
    await page.waitForTimeout(280);
    await page.screenshot({ path: `${screenshotsDir}/dark_login.png` });
  });

  test('17. SuperAdmin RBAC (oculto do Dono + módulos exclusivos), Instalar App em Ajustes, FAB Arrastável + 1-toque Mic e Auto-Fill por Tela', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.setViewportSize({ width: 390, height: 844 });

    // 17a. Como DONO: Ajustes mostra Instalar App e OCULTA Módulos
    await page.goto('/configuracoes');
    await expect(page.getByTestId('settings-install-app-card')).toBeVisible();
    await expect(page.getByTestId('settings-link-modules')).toHaveCount(0);

    // Botão Instalar App abre guia no modal (quando beforeinstallprompt não disparou)
    await page.getByTestId('settings-install-app-button').click();
    await expect(page.getByTestId('ios-install-guide-modal')).toBeVisible();
    await page.keyboard.press('Escape');

    // 17b. Como DONO: acesso direto a /configuracoes/modulos exibe bloqueio SuperAdmin
    await page.goto('/configuracoes/modulos');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();
    await expect(page.getByTestId('forbidden-screen')).toContainText(/SuperAdmin/i);

    // 17c. Como DONO: /configuracoes/usuarios NÃO exibe nenhum SuperAdmin
    await page.goto('/configuracoes/usuarios');
    await expect(page.locator('main')).not.toContainText('mateusgregorio178@gmail.com');
    await expect(page.locator('main')).not.toContainText('SuperAdmin');

    // 17d. FAB Arrastável + 1-toque Mic presente mesmo em formulário com bottomAction (/ordens-servico/nova)
    await page.goto('/ordens-servico/nova');
    await expect(page.getByTestId('draggable-ai-fab')).toBeVisible();
    await expect(page.getByTestId('floating-ai-assistant-button')).toBeVisible();
    await expect(page.getByTestId('floating-ai-quick-mic-button')).toBeVisible();

    // Abre IA na tela de Nova OS -> vê contexto da tela + câmera -> envia comando -> aplica Auto-Fill ao vivo!
    await page.getByTestId('floating-ai-assistant-button').click();
    const aiModal = page.getByTestId('ai-assistant-modal');
    await expect(aiModal).toBeVisible();
    await expect(page.getByTestId('ai-screen-context-badge')).toContainText(/Auto-preenchimento|Nova Ordem/i);
    await expect(page.getByTestId('ai-camera-button')).toBeVisible();

    await page.getByTestId('ai-chat-input').fill('Placa ABC1D23 troca de dois pneus dianteiros odômetro 45000');
    await page.getByTestId('ai-send-button').click();

    const applyBtn = page.getByTestId('ai-apply-form-fill-button');
    await expect(applyBtn).toBeVisible({ timeout: 8000 });
    await applyBtn.click();

    // Drawer fecha e os campos da Nova OS ficam preenchidos na tela!
    await expect(aiModal).toBeHidden();
    await expect(page.getByTestId('work-order-description-input')).toHaveValue(/pneus dianteiros/i);
    await expect(page.getByTestId('work-order-form-vehicle-select')).not.toHaveValue('');
  });

  test('18. Pacote de Entrega Produção (Sem Banner PWA na Home, Agenda no Header, Sem Pneus em Motos, Previsão Compras IA, Histórico Preços, Popup 07h, Relatórios Reais, Fiado Avulso e Caixa Sempre Aberto)', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.setViewportSize({ width: 390, height: 844 });

    // 18a. Sem banner de Instalar Aplicativo (PWA) na Home nos dois perfis (Borracharia e Motos)
    await page.goto('/');
    await expect(page.getByTestId('pwa-install-banner')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/Instalar Aplicativo \(PWA\)/i);
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(page.getByTestId('pwa-install-banner')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/Instalar Aplicativo \(PWA\)/i);

    // 18b. TopHeader tem botão Agenda e NÃO tem Lupa nem IA
    await expect(page.getByTestId('header-scheduling-button')).toBeVisible();
    await expect(page.getByTestId('header-global-search-button')).toHaveCount(0);
    await expect(page.getByTestId('header-ai-assistant-button')).toHaveCount(0);

    // 18c. Perfil Motos: Estoque NÃO exibe filtro nem categoria "Pneus"
    await page.goto('/estoque');
    await expect(page.getByTestId('inventory-filter-tires')).toHaveCount(0);
    await page.goto('/estoque/produtos/novo');
    await expect(page.getByTestId('product-form-category-tire')).toHaveCount(0);

    // 18d. Perfil Borracharia: Estoque exibe Pneus + Estimar Próxima Lista de Compras (IA) + Histórico de Preços no Produto
    await page.getByTestId('unit-switch-borracharia').click();
    await page.goto('/estoque');
    await expect(page.getByTestId('inventory-filter-tires')).toBeVisible();

    await page.getByTestId('inventory-ai-forecast-button').click();
    const forecastModal = page.getByTestId('ai-purchase-forecast-modal');
    await expect(forecastModal).toBeVisible({ timeout: 8000 });
    await expect(forecastModal).toContainText(/Próxima Lista de Compras|Sugestão|Reposição/i);
    await page.keyboard.press('Escape');

    // Abre primeiro produto e verifica card de Histórico de Preços (Custo e Venda)
    const firstProduct = page.locator('[data-testid^="inventory-product-card-"]').first();
    if ((await firstProduct.count()) > 0) {
      await firstProduct.click();
      await expect(page.getByTestId('product-price-history-card')).toBeVisible();
    }

    // 18e. Tela Diária das 07:00 com Serviços Agendados do Dia (forçada via query ?daily_agenda=1)
    await page.goto('/?daily_agenda=1');
    const dailyPopup = page.getByTestId('daily-agenda-popup-modal');
    await expect(dailyPopup).toBeVisible({ timeout: 5000 });
    await expect(dailyPopup).toContainText(/Agenda do Dia|Resumo diário das 07:00/i);
    await page.getByTestId('daily-agenda-dismiss-button').click();
    await expect(dailyPopup).toBeHidden();

    // 18f. Relatórios sem lista fictícia estática hardcoded
    await page.goto('/relatorios');
    await expect(page.locator('main')).not.toContainText('Conserto de Pneu (Remendo)');
    await expect(page.locator('main')).not.toContainText('Válvula Bico TR414');

    // 18g. Fiado: cadastro direto com cliente opcional (Avulso)
    await page.goto('/fiado');
    await page.getByTestId('receivable-new-button').click();
    await expect(page.getByTestId('new-receivable-modal')).toBeVisible();
    await page.getByTestId('receivable-customer-name-input').fill('Cliente Avulso E2E');
    await page.getByTestId('receivable-amount-input').fill('12500');
    await page.getByTestId('receivable-description-input').fill('Remendo de emergência');
    await page.getByTestId('receivable-submit-button').click();
    await expect(page.getByTestId('new-receivable-modal')).toBeHidden();
    await expect(page.getByTestId('receivables-clients-list')).toContainText('Cliente Avulso E2E');

    // 18h. Caixa Sempre Aberto (sem botão de abrir ou fechar caixa)
    await page.goto('/caixa');
    await expect(page.getByTestId('cash-always-open-badge')).toBeVisible();
    await expect(page.getByTestId('cash-new-inflow-button')).toBeVisible();
    await expect(page.getByTestId('cash-open-button')).toHaveCount(0);
    await expect(page.getByTestId('cash-close-button')).toHaveCount(0);
  });

  test('19. Foto de Produto e Compatibilidade Multi-Motos (Base FIPE Brasil) no Mockup Local', async ({
    page,
  }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.setViewportSize({ width: 390, height: 844 });

    // Alterna para Mecânica de Motos e abre cadastro de peça
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await page.goto('/estoque/produtos/novo');

    // 19a. Upload de foto do produto (PNG válido 1x1)
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    await page.getByTestId('product-photo-input').setInputFiles({
      name: 'pastilha-freio.png',
      mimeType: 'image/png',
      buffer: Buffer.from(pngBase64, 'base64'),
    });
    await expect(page.getByTestId('product-photo-preview')).toBeVisible({ timeout: 5000 });

    // 19b. Seleciona 2 motos diferentes na base FIPE com faixa de anos
    await expect(page.getByTestId('motorcycle-compatibility-selector')).toBeVisible();
    await page.getByTestId('moto-compat-year-start').selectOption('2016');
    await page.getByTestId('moto-compat-year-end').selectOption('2025');

    await page.getByTestId('moto-compat-search-input').fill('CG 160 TITAN');
    await expect(page.getByTestId('moto-compat-results')).toBeVisible();
    await page.getByTestId('moto-compat-results').locator('button').first().click();

    await page.getByTestId('moto-compat-search-input').fill('CG 160 FAN');
    await expect(page.getByTestId('moto-compat-results')).toBeVisible();
    await page.getByTestId('moto-compat-results').locator('button').first().click();

    const selectedList = page.getByTestId('moto-compat-selected-list');
    await expect(selectedList).toContainText(/Honda.*CG 160.*2016–2025/i);
    await expect(selectedList.locator('button')).toHaveCount(2);

    // 19c. Preenche dados da peça e salva
    await page.getByTestId('product-form-name-input').fill('Pastilha de Freio Dianteira Cobreq');
    await page.getByTestId('product-form-cost-price-input').fill('2200');
    await page.getByTestId('product-form-sale-price-input').fill('4800');
    await page.getByTestId('product-form-submit-button').click();

    // 19d. Detalhe do produto exibe foto e as 2 motos compatíveis
    await expect(page).toHaveURL(/\/estoque\/produtos\/.+/);
    await expect(page.getByTestId('product-detail-photo')).toBeVisible();
    await expect(page.getByTestId('product-detail-compatible-motorcycles')).toBeVisible();
    await expect(page.getByTestId('product-detail-compatible-motorcycles')).toContainText(/2016–2025/);

    // 19e. Listagem do estoque permite buscar pela moto e exibe miniatura + badges
    await page.goto('/estoque');
    await page.getByTestId('inventory-search-input').fill('CG 160');
    const card = page
      .getByTestId('inventory-product-card')
      .filter({
        hasText: 'Pastilha de Freio Dianteira Cobreq',
      })
      .first();
    await expect(card).toBeVisible();
    await expect(card.locator('[data-testid^="inventory-card-photo-"]')).toBeVisible();
    await expect(card.locator('[data-testid^="inventory-card-motos-"]')).toContainText(/CG 160/i);
  });
});
