import { expect, test } from '@playwright/test';
import {
  getApiBaseUrl,
  getUnitsBySlug,
  loginViaAPI,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
  setModuleEnabledViaAPI,
  uniqueSuffix,
} from '../helpers/api-and-auth';

test.describe('Fase 2 — Módulo de Estoque (inventory): Pneus, Compras, Ajustes e Permissões', () => {
  test('Consulta rápida em até 3 passos e isolamento estrito de estoque entre unidades', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const tireName = `Pneu Pirelli Phantom ${suffix}`;
    const tireMeasure = '195/55 R15';

    // 1. Criar produto/pneu exclusivamente na Borracharia via API
    const createRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/products`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          category: 'TIRE',
          name: tireName,
          tire_measure: tireMeasure,
          tire_brand: 'Pirelli',
          tire_model: 'Phantom',
          tire_condition: 'NEW',
          cost_price: '220.00',
          sale_price: '350.00',
          initial_stock: 8,
          min_stock_quantity: 4,
          location: 'Prateleira A1',
        },
      }
    );
    expect(createRes.status(), 'Criação de pneu na Borracharia deve ter sucesso (201/200)').toBeLessThan(300);
    const createdProduct = await createRes.json();
    const productId = createdProduct.id;

    // 2. Logar como DONO via UI
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // Passo 1 da regra dos 3 passos: Selecionar Borracharia e tocar no atalho de Estoque
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);

    // Atalho do módulo de estoque visível na Home
    const inventoryShortcut = page.getByTestId('home-shortcut-inventory');
    if ((await inventoryShortcut.count()) > 0) {
      await inventoryShortcut.click();
    } else {
      await page.goto('/estoque');
    }

    // Passo 2: Digitar a medida ou nome na busca de estoque
    await expect(page.getByTestId('inventory-search-input')).toBeVisible();
    await page.getByTestId('inventory-search-input').fill(tireMeasure);

    // Passo 3: Ver cartão com saldo e tocar para abrir a ficha completa
    const productCard = page.getByTestId(`inventory-product-card-${productId}`);
    await expect(productCard).toBeVisible();
    await productCard.click();

    // Verificação da ficha de detalhe
    await expect(page.getByTestId('product-detail-name')).toContainText(tireName);
    await expect(page.getByTestId('product-detail-tire-measure')).toContainText(tireMeasure);
    await expect(page.getByTestId('product-detail-stock-quantity')).toContainText('8');
    await expect(page.getByTestId('product-detail-sale-price')).toContainText(/350/);

    // 3. Isolamento: Trocar para Mecânica de Motos e verificar que o pneu NÃO existe lá
    await page.goto('/');
    await page.getByTestId('unit-switch-mecanica_motos').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/motos/i);

    await page.goto('/estoque');
    await page.getByTestId('inventory-search-input').fill(tireMeasure);
    await expect(page.getByTestId(`inventory-product-card-${productId}`)).toHaveCount(0);

    // Também verificar isolamento via API direta na Mecânica de Motos -> 404
    const isolationRes = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/inventory/products/${productId}`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
      }
    );
    expect([404, 403]).toContain(isolationRes.status());
  });

  test('Fluxo completo de DONO (OWNER): Cadastro, Entrada de Compra, Ajuste Manual e Alerta de Estoque Mínimo', async ({
    page,
    request,
  }) => {
    const suffix = uniqueSuffix();
    const tireName = `Pneu Michelin City Pro ${suffix}`;
    const tireMeasure = '90/90-18';

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // 1. Abrir formulário de cadastro de produto/pneu
    await page.goto('/estoque/produtos/novo');
    await expect(page.getByTestId('product-category-option-TIRE')).toBeVisible();
    await page.getByTestId('product-category-option-TIRE').click();
    await page.getByTestId('tire-condition-option-NEW').click();

    await page.getByTestId('product-form-tire-measure-input').fill(tireMeasure);
    await page.getByTestId('product-form-tire-brand-input').fill('Michelin');
    await page.getByTestId('product-form-tire-model-input').fill('City Pro');
    await page.getByTestId('product-form-name-input').fill(tireName);

    // Custo e Venda com cálculo de lucro ao vivo visível ao Dono
    await page.getByTestId('product-form-cost-price-input').fill('150.00');
    await page.getByTestId('product-form-sale-price-input').fill('250.00');
    await page.getByTestId('product-form-initial-stock-input').fill('5');
    await page.getByTestId('product-form-min-stock-input').fill('6'); // Saldo inicial (5) abaixo do mínimo (6)

    // Validar que campos fiscais (NCM, CFOP, CEST) permanecem ocultos enquanto fiscal estiver desligado
    await expect(page.locator('input[name="ncm"], [data-testid="product-form-ncm-input"]')).toHaveCount(0);
    await expect(page.locator('input[name="cfop"], [data-testid="product-form-cfop-input"]')).toHaveCount(0);

    // Salvar produto
    await page.getByTestId('product-form-submit-button').click();

    // Detalhe do produto criado
    await expect(page.getByTestId('product-detail-name')).toContainText(tireName);
    await expect(page.getByTestId('product-detail-stock-quantity')).toContainText('5');
    const createdProductId = page.url().match(/\/estoque\/produtos\/([^/?#]+)/)?.[1];
    expect(createdProductId, 'URL deve conter o ID do produto criado').toBeTruthy();

    // Dono vê bloco financeiro com custo e margem
    await expect(page.getByTestId('product-detail-financial-block')).toBeVisible();
    await expect(page.getByTestId('product-detail-cost-price')).toContainText(/150/);
    await expect(page.getByTestId('product-detail-margin-amount')).toContainText(/100/);

    // 2. Registrar Entrada de Compra (+10 unidades)
    await page.getByTestId('product-detail-purchase-button').click();
    await expect(page.getByTestId('purchase-form-quantity-input')).toBeVisible();
    await page.getByTestId('purchase-form-quantity-input').fill('10');
    await page.getByTestId('purchase-form-unit-cost-input').fill('155.00');
    await page.getByTestId('purchase-form-submit-button').click();

    // Saldo atualizado para 15 (5 inicial + 10 compra)
    await expect(page.getByTestId('product-detail-stock-quantity')).toContainText('15');

    // 3. Registrar Ajuste Manual com motivo obrigatório (-11 unidades -> novo saldo 4)
    await page.getByTestId('product-detail-adjust-button').click();
    await expect(page.getByTestId('adjustment-form-quantity-input')).toBeVisible();
    await expect(page.getByTestId('adjustment-form-new-balance-preview')).toContainText('15 un');
    await page.getByTestId('adjustment-mode-subtraction').click();
    await page.getByTestId('adjustment-form-quantity-input').fill('11');
    await page.getByTestId('adjustment-form-reason-input').fill('Acerto de inventário físico mensal');
    await page.getByTestId('adjustment-form-submit-button').click();

    // Novo saldo deve ser 4 (15 - 11 = 4)
    await expect(page.getByTestId('product-detail-stock-quantity')).toContainText('4');

    // 4. Testar bloqueio contra saldo negativo no ajuste manual
    await page.getByTestId('product-detail-adjust-button').click();
    await expect(page.getByTestId('adjustment-form-new-balance-preview')).toContainText('4 un');
    await page.getByTestId('adjustment-mode-subtraction').click();
    await page.getByTestId('adjustment-form-quantity-input').fill('10'); // Tentativa de subtrair 10 quando só há 4
    await page.getByTestId('adjustment-form-reason-input').fill('Tentativa de ajuste inválido');

    // O botão de envio deve ficar desabilitado e a prévia deve exibir alerta inline de saldo negativo
    await expect(page.getByTestId('adjustment-form-submit-button')).toBeDisabled();
    await expect(page.getByTestId('adjustment-form-new-balance-preview')).toBeVisible();
    await expect(page.getByTestId('adjustment-form-new-balance-preview')).toContainText(
      /negativo|não pode ficar negativo|-6 un/i
    );
    await expect(
      page.getByTestId('adjustment-form-new-balance-preview').getByRole('alert')
    ).toBeVisible();

    // 5. Validar alerta de estoque baixo na lista principal (saldo 4 <= mínimo 6)
    await page.goto('/estoque');
    await expect(page.getByTestId('inventory-filter-low-stock')).toBeVisible();
    await page.getByTestId('inventory-filter-low-stock').click();
    await expect(page.getByTestId(`inventory-product-card-${createdProductId}`)).toBeVisible();
  });

  test('Segurança e restrição para FUNCIONÁRIO (EMPLOYEE): Ocultação de custos e bloqueio de rotas administrativas', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const employeeToken = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const tireName = `Pneu Teste Funcionario ${suffix}`;

    // Criar produto como Dono
    const createRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/products`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          category: 'TIRE',
          name: tireName,
          tire_measure: '175/70 R14',
          tire_condition: 'NEW',
          cost_price: '180.00',
          sale_price: '290.00',
          initial_stock: 12,
          min_stock_quantity: 2,
        },
      }
    );
    expect(createRes.status()).toBeLessThan(300);
    const productData = await createRes.json();

    // 1. Consultar produto via API com token de EMPLOYEE -> custo NÃO deve estar presente no payload
    const employeeApiRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/products/${productData.id}`,
      {
        headers: {
          Authorization: `Bearer ${employeeToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    expect(employeeApiRes.status()).toBe(200);
    const employeeJson = await employeeApiRes.json();
    expect(employeeJson.cost_price, 'EMPLOYEE não deve receber cost_price na API').toBeUndefined();
    expect(employeeJson.margin_amount).toBeUndefined();
    expect(employeeJson.margin_percent).toBeUndefined();

    // 2. Logar como EMPLOYEE via UI
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    await page.goto('/estoque');

    // Funcionário NÃO vê botão de criar produto nem botão de compras
    await expect(page.getByTestId('inventory-product-new-button')).toHaveCount(0);
    await expect(page.getByTestId('inventory-purchase-new-shortcut')).toHaveCount(0);
    await expect(page.getByTestId('inventory-suppliers-shortcut')).toHaveCount(0);

    // Funcionário busca e abre a ficha do produto
    await page.getByTestId('inventory-search-input').fill(tireName);
    const card = page.getByTestId(`inventory-product-card-${productData.id}`);
    await expect(card).toBeVisible();
    await card.click();

    // Ficha de detalhe para EMPLOYEE: vê saldo e preço de venda, mas NÃO vê bloco financeiro nem botões de compra/ajuste
    await expect(page.getByTestId('product-detail-name')).toContainText(tireName);
    await expect(page.getByTestId('product-detail-stock-quantity')).toContainText('12');
    await expect(page.getByTestId('product-detail-sale-price')).toContainText(/290/);
    await expect(page.getByTestId('product-detail-financial-block')).toHaveCount(0);
    await expect(page.getByTestId('product-detail-cost-price')).toHaveCount(0);
    await expect(page.getByTestId('product-detail-purchase-button')).toHaveCount(0);
    await expect(page.getByTestId('product-detail-adjust-button')).toHaveCount(0);
    await expect(page.getByTestId('product-detail-edit-button')).toHaveCount(0);

    // 3. Tentativa de acesso direto a rotas administrativas por URL -> forbidden-screen
    await page.goto('/estoque/produtos/novo');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    await page.goto('/estoque/compras/nova');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    await page.goto('/estoque/ajustes/novo');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    // 4. Tentativa de chamada POST de compra com token de EMPLOYEE -> 403 Forbidden
    const forbiddenPostRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/purchases`,
      {
        headers: {
          Authorization: `Bearer ${employeeToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          product_id: productData.id,
          quantity: 2,
          unit_cost: '180.00',
        },
      }
    );
    expect(forbiddenPostRes.status()).toBe(403);
  });

  test('Comportamento com módulo de estoque desativado: bloqueio 403 e ausência de telas', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);

    const dependentModules = [
      'reports',
      'quotes',
      'whatsapp',
      'receipts',
      'receivables',
      'work_orders',
    ];

    try {
      // 1. Desativar módulos dependentes em ordem reversa antes de desativar inventory (DEC-002)
      for (const mod of dependentModules) {
        await setModuleEnabledViaAPI(
          request,
          ownerToken.access_token,
          units.mecanica_motos.id,
          mod,
          false
        );
      }

      // Agora desativa o módulo inventory
      await setModuleEnabledViaAPI(
        request,
        ownerToken.access_token,
        units.mecanica_motos.id,
        'inventory',
        false
      );

      // 2. Logar como DONO e selecionar Mecânica de Motos
      await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
      await page.getByTestId('unit-switch-mecanica_motos').click();
      await expect(page.getByTestId('unit-active-badge')).toContainText(/motos/i);

      // Atalho de estoque não deve estar visível na Home
      await expect(page.getByTestId('home-shortcut-inventory')).toHaveCount(0);

      // 3. Tentativa de acesso direto à URL /estoque -> exibe tela amigável de módulo desabilitado
      await page.goto('/estoque');
      await expect(page.getByTestId('forbidden-screen')).toBeVisible();
      await expect(page.getByTestId('forbidden-screen')).toContainText(/desativado|módulo/i);

      // 4. Chamada de API para listagem de produtos com módulo desativado retorna 403 MODULE_DISABLED
      const apiRes = await request.get(
        `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/inventory/products`,
        {
          headers: {
            Authorization: `Bearer ${ownerToken.access_token}`,
            'X-Unit-Id': units.mecanica_motos.id,
          },
        }
      );
      expect(apiRes.status()).toBe(403);
      const apiJson = await apiRes.json();
      expect(apiJson.code || apiJson.detail).toMatch(/MODULE_DISABLED|desativado/i);
    } finally {
      // Restaurar módulos na ordem correta: inventory primeiro, depois dependentes
      await setModuleEnabledViaAPI(
        request,
        ownerToken.access_token,
        units.mecanica_motos.id,
        'inventory',
        true
      );
      for (const mod of [...dependentModules].reverse()) {
        await setModuleEnabledViaAPI(
          request,
          ownerToken.access_token,
          units.mecanica_motos.id,
          mod,
          true
        );
      }
    }
  });
});
