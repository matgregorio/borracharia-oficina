import { expect, test } from '@playwright/test';
import {
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
  uniquePlate,
  uniqueSuffix,
} from '../helpers/api-and-auth';

test.describe('Fase 1 — Busca Rápida, Clientes e Veículos Compartilhados entre Unidades', () => {
  test('Busca por placa ou nome em até 3 passos a partir da Home', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Passo 1: Digitar placa do seed (ABC1D23) na busca rápida da Home e acionar busca
    await page.getByTestId('home-quick-search-input').fill('ABC1D23');
    await page.getByTestId('home-quick-search-submit').click();

    // Passo 2: Lista de clientes exibe o dono do veículo de placa ABC1D23 (José Almeida)
    await expect(page.getByTestId('clients-list')).toBeVisible();
    const clientCard = page
      .getByTestId('client-card')
      .filter({ hasText: 'José Almeida' });
    await expect(clientCard).toBeVisible();
    await clientCard.click();

    // Passo 3: Ficha completa do cliente exibe nome, limite em R$ (para OWNER) e veículo ABC1D23
    await expect(page.getByTestId('client-detail-name')).toContainText('José Almeida');
    await expect(page.getByTestId('client-detail-credit-limit')).toContainText('R$');
    await expect(page.locator('body')).toContainText('ABC1D23');
  });

  test('Cadastro de cliente e veículo na Borracharia visível imediatamente na Mecânica de Motos e proteção contra duplo clique', async ({
    page,
  }) => {
    const suffix = uniqueSuffix();
    const clientName = `Cliente Compartilhado ${suffix}`;
    const plate = uniquePlate('CMP');

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Garantir unidade ativa = Borracharia
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);

    // Ir para lista de clientes e abrir formulário de novo cliente
    await page.getByTestId('nav-tab-clients').click();
    await page.getByTestId('client-new-button').click();

    await page.getByTestId('client-form-fullname-input').fill(clientName);
    await page.getByTestId('client-form-phone-input').fill('11987654321');
    await page.getByTestId('client-form-nickname-input').fill(`Apelido ${suffix}`);

    if ((await page.getByTestId('client-form-credit-limit-input').count()) > 0) {
      await page.getByTestId('client-form-credit-limit-input').fill('450.00');
    }

    // Contar requisições POST /api/v1/clients durante duplo toque rápido no botão salvar
    let createClientRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/clients') && req.method() === 'POST') {
        createClientRequests += 1;
      }
    });

    const submitClientBtn = page.getByTestId('client-form-submit-button');
    const btnBox = await submitClientBtn.boundingBox();
    expect(btnBox).not.toBeNull();
    expect(btnBox!.height).toBeGreaterThanOrEqual(48);

    await submitClientBtn.click();
    // Tentativa de segundo clique imediato não deve duplicar submissão
    await submitClientBtn.click({ force: true }).catch(() => {});

    await expect(page.getByTestId('client-detail-name')).toContainText(clientName);
    expect(createClientRequests).toBe(1);

    // Cadastrar veículo vinculado a este cliente
    await page.getByTestId('client-add-vehicle-button').click();
    await page.getByTestId('vehicle-type-option-MOTORCYCLE').click();
    await page.getByTestId('vehicle-form-plate-input').fill(plate);
    await page.getByTestId('vehicle-form-brand-input').fill('Honda');
    await page.getByTestId('vehicle-form-model-input').fill('CG 160 Fan');
    await page.getByTestId('vehicle-form-year-input').fill('2024');
    await page.getByTestId('vehicle-form-color-input').fill('Preta');

    let createVehicleRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/vehicles') && req.method() === 'POST') {
        createVehicleRequests += 1;
      }
    });

    const submitVehicleBtn = page.getByTestId('vehicle-form-submit-button');
    await submitVehicleBtn.click();
    await submitVehicleBtn.click({ force: true }).catch(() => {});

    await expect(page.locator('body')).toContainText(plate);
    expect(createVehicleRequests).toBe(1);

    // Trocar imediatamente para a unidade Mecânica de Motos e buscar pela placa recém-criada
    await page.goto('/');
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/motos/i);

    await page.getByTestId('home-quick-search-input').fill(plate);
    await page.getByTestId('home-quick-search-submit').click();

    await expect(
      page.getByTestId('client-card').filter({ hasText: clientName })
    ).toBeVisible();

    // Também visível na aba de Veículos
    await page.getByTestId('tab-view-vehicles').click();
    await expect(
      page.getByTestId('vehicle-card').filter({ hasText: plate })
    ).toBeVisible();
  });

  test('Validação de entradas inválidas em Clientes e Veículos e ocultação de limite de fiado para EMPLOYEE', async ({
    page,
  }) => {
    // Logar como Funcionário (EMPLOYEE)
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);

    await page.getByTestId('nav-tab-clients').click();
    await page.getByTestId('client-new-button').click();

    // Funcionário não vê campo de limite de fiado no formulário
    await expect(page.getByTestId('client-form-credit-limit-input')).toHaveCount(0);

    // Tentar salvar cliente sem nome e sem telefone exibe erro claro
    await page.getByTestId('client-form-submit-button').click();
    const hasErrorBanner =
      (await page.getByTestId('client-form-error-banner').count()) > 0;
    if (hasErrorBanner) {
      await expect(page.getByTestId('client-form-error-banner')).toBeVisible();
    } else {
      await expect(page.locator('body')).toContainText(/nome|telefone/i);
    }

    // Abrir ficha de um cliente existente como EMPLOYEE: não deve ver client-detail-credit-limit
    await page.goto('/clientes');
    await page.getByTestId('client-card').first().click();
    await expect(page.getByTestId('client-detail-name')).toBeVisible();
    await expect(page.getByTestId('client-detail-credit-limit')).toHaveCount(0);

    // Tentar cadastrar veículo com placa duplicada do seed (ABC1D23) -> exibe erro claro (409)
    await page.getByTestId('client-add-vehicle-button').click();
    await page.getByTestId('vehicle-type-option-CAR').click();
    await page.getByTestId('vehicle-form-plate-input').fill('ABC1D23');
    await page.getByTestId('vehicle-form-brand-input').fill('VW');
    await page.getByTestId('vehicle-form-model-input').fill('Gol');
    await page.getByTestId('vehicle-form-submit-button').click();

    await expect(page.getByTestId('vehicle-form-error-banner')).toBeVisible();
    await expect(page.getByTestId('vehicle-form-error-banner')).toContainText(
      /placa|cadastrad/i
    );

    // T-009: Acessar /veiculos/novo sem cliente pré-selecionado deve iniciar com seletor vazio e bloquear envio
    await page.goto('/veiculos/novo');
    await expect(page.getByTestId('vehicle-form-client-select')).toHaveValue('');
    await page.getByTestId('vehicle-form-submit-button').click();
    await expect(page.getByTestId('vehicle-form-error-banner')).toBeVisible();
    await expect(page.getByTestId('vehicle-form-error-banner')).toContainText(
      /escolha o cliente dono do veículo/i
    );
  });
});
