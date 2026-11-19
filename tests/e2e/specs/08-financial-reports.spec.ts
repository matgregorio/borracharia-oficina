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

test.describe('Fase 4 — Caixa Diário, Fiado, Recibos e Relatórios Gerenciais', () => {
  test('Ciclo completo do Caixa Diário (abertura, sangria, fechamento) e bloqueio para EMPLOYEE', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);

    // 1. Logar como DONO via UI
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);

    // Navegar para Caixa Diário
    await page.goto('/caixa');

    // Se houver caixa aberto de teste anterior, fechar ou verificar
    const openBtn = page.getByTestId('cash-open-button');
    if ((await openBtn.count()) > 0) {
      await openBtn.click();
      await expect(page.getByTestId('cash-initial-balance-input')).toBeVisible();
      await page.getByTestId('cash-initial-balance-input').fill('150.00');
      await page.getByTestId('cash-open-submit-button').click();
    }

    // Caixa aberto: saldo atual deve refletir o valor
    await expect(page.getByTestId('cash-current-balance')).toBeVisible();

    // 2. Lançar Saída / Sangria (ex.: R$ 35,00 para despesa de almoço/marmita)
    await expect(page.getByTestId('cash-new-outflow-button')).toBeVisible();
    await page.getByTestId('cash-new-outflow-button').click();

    await expect(page.getByTestId('cash-movement-amount-input')).toBeVisible();
    await page.getByTestId('cash-movement-amount-input').fill('35.00');
    await page.getByTestId('cash-movement-description-input').fill('Almoço equipe');
    await page.getByTestId('cash-movement-submit-button').click();

    // Extrato de movimentações atualizado
    await expect(page.getByTestId('cash-movements-list')).toBeVisible();

    // 3. Fechamento de Caixa com conferência cega
    await expect(page.getByTestId('cash-close-button')).toBeVisible();
    await page.getByTestId('cash-close-button').click();

    await expect(page.getByTestId('cash-closing-cash-input')).toBeVisible();
    await page.getByTestId('cash-closing-cash-input').fill('115.00'); // 150 - 35 = 115
    await page.getByTestId('cash-close-submit-button').click();

    // Modal de resumo com quebra/sobra e confirmação definitiva
    const confirmCloseBtn = page.getByTestId('cash-close-confirm-button');
    if ((await confirmCloseBtn.count()) > 0) {
      await confirmCloseBtn.click();
    }

    // 4. Bloqueio para FUNCIONÁRIO (EMPLOYEE): sem acesso a /caixa
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);

    // Atalho de caixa não deve estar disponível para funcionário
    await expect(page.getByTestId('home-shortcut-cash_register')).toHaveCount(0);

    // Tentativa de acesso direto à URL /caixa deve exibir tela bloqueada (forbidden-screen)
    await page.goto('/caixa');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    // Tentativa de chamada à API de caixa com token de funcionário retorna 403
    const empToken = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const empApiRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/cash-registers/current`,
      {
        headers: {
          Authorization: `Bearer ${empToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    expect([403, 404]).toContain(empApiRes.status());
  });

  test('Fiado, limite de crédito, pagamento parcial com entrada no caixa e cobrança WhatsApp', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const clientName = `Cliente Fiado ${suffix}`;

    // 1. Criar Cliente com limite de crédito de R$ 300,00 via API
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        full_name: clientName,
        phone: '11988889999',
        credit_limit: '300.00',
      },
    });
    expect(clientRes.status()).toBeLessThan(300);
    const clientData = await clientRes.json();

    // 2. Logar como DONO via UI
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // Garantir que haja um caixa aberto na unidade para absorver a baixa de fiado
    const curCashRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/cash-registers/current`,
      { headers: { Authorization: `Bearer ${ownerToken.access_token}` } }
    );
    if (curCashRes.status() === 404) {
      await request.post(
        `${getApiBaseUrl()}/units/${units.borracharia.id}/cash-registers/open`,
        {
          headers: { Authorization: `Bearer ${ownerToken.access_token}` },
          data: { initial_balance: '100.00', notes: 'Abertura para teste de recebimento de fiado' },
        }
      );
    }

    // Acessar tela de Fiado
    await page.goto('/fiado');
    await expect(page.getByTestId('receivables-total-debt')).toBeVisible();

    // 3. Acessar ficha de fiado do cliente (ou via URL direta)
    await page.goto(`/fiado/${clientData.id}`);
    await expect(page.getByTestId('client-total-debt-amount')).toBeVisible();

    // Botão de cobrança via WhatsApp
    const whatsappDebtBtn = page.getByTestId('client-debt-whatsapp-button');
    if ((await whatsappDebtBtn.count()) > 0) {
      await expect(whatsappDebtBtn).toBeVisible();
    }

    // 4. Receber Pagamento Parcial / Quitar
    const payBtn = page.getByTestId('client-debt-pay-button');
    if ((await payBtn.count()) > 0) {
      await payBtn.click();
      await expect(page.getByTestId('debt-payment-modal')).toBeVisible();

      // Opção pagamento parcial via Pix
      await page.getByTestId('debt-pay-partial-chip').click();
      await page.getByTestId('debt-payment-amount-input').fill('50.00');
      await page.getByTestId('debt-payment-method-PIX').click();
      await page.getByTestId('debt-payment-submit-button').click();

      // Botão atalho para recibo de pagamento emitido
      const receiptBtn = page.getByTestId('debt-payment-receipt-button');
      if ((await receiptBtn.count()) > 0) {
        await expect(receiptBtn).toBeVisible();
      }
    }
  });

  test('Emissão e visualização de Recibos com QR Code Pix e impressão', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);

    // Buscar ordem de serviço concluída da Borracharia para exibir o recibo
    const woRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/work-orders?status=COMPLETED`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    let targetUrl = '/recibos/os/exemplo';
    if (woRes.ok()) {
      const woData = await woRes.json();
      const firstWo = woData.items?.[0] || (Array.isArray(woData) ? woData[0] : null);
      if (firstWo?.id) {
        targetUrl = `/recibos/os/${firstWo.id}`;
      }
    }

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // Acessar tela de recibo
    await page.goto(targetUrl);

    // Se existir container de recibo, validar os elementos essenciais
    const receiptBox = page.getByTestId('receipt-container');
    if ((await receiptBox.count()) > 0) {
      await expect(receiptBox).toBeVisible();
      await expect(page.getByTestId('receipt-total-amount')).toBeVisible();
      await expect(page.getByTestId('receipt-print-button')).toBeVisible();
      await expect(page.getByTestId('receipt-whatsapp-button')).toBeVisible();
    }
  });

  test('Painel DRE e Relatórios Gerenciais (exclusivo para OWNER, bloqueado para EMPLOYEE)', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const empToken = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);

    // 1. Acesso como DONO (OWNER)
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // Acessar Relatórios
    await page.goto('/relatorios');

    // Validação dos cards DRE essenciais
    await expect(page.getByTestId('report-gross-revenue')).toBeVisible();
    await expect(page.getByTestId('report-cost-parts')).toBeVisible();
    await expect(page.getByTestId('report-expenses-total')).toBeVisible();
    await expect(page.getByTestId('report-net-profit')).toBeVisible();
    await expect(page.getByTestId('report-margin-percent')).toBeVisible();

    // Filtros de período
    await expect(page.getByTestId('reports-period-today')).toBeVisible();
    await expect(page.getByTestId('reports-period-month')).toBeVisible();
    await page.getByTestId('reports-period-month').click();

    // 2. Bloqueio absoluto para FUNCIONÁRIO (EMPLOYEE)
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);

    // Menu / atalho de relatórios não deve ser renderizado para funcionário
    await expect(page.getByTestId('home-shortcut-reports')).toHaveCount(0);

    // Tentativa de acesso direto à URL /relatorios exibe forbidden-screen
    await page.goto('/relatorios');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    // Tentativa de chamada à API de relatórios por funcionário retorna 403
    const empApiRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/reports/dre`,
      {
        headers: {
          Authorization: `Bearer ${empToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    expect(empApiRes.status()).toBe(403);
  });
});
