import { expect, type Page, test } from '@playwright/test';
import {
  getApiBaseUrl,
  getUnitsBySlug,
  loginViaAPI,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
  uniquePlate,
  uniqueSuffix,
} from '../helpers/api-and-auth';

async function confirmWorkOrderStatusModal(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const confirmButton = page
    .getByTestId('work-order-status-confirm-button')
    .or(dialog.getByRole('button', { name: /confirmar transição|sim, concluir serviço/i }))
    .first();
  await expect(confirmButton).toBeVisible();
  await confirmButton.click();
  await expect(dialog).toBeHidden();
}

test.describe('Fase 3 — Ordens de Serviço (work_orders), Orçamentos (quotes) e WhatsApp', () => {
  test('Abertura de OS, checklist, inclusão de itens (serviço e peça) e baixa automática de estoque ao concluir', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const plate = uniquePlate('OS1');
    const clientName = `Cliente OS ${suffix}`;
    const partName = `Pneu Pirelli Passeio ${suffix}`;

    // 1. Criar Cliente e Veículo compartilhados
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        full_name: clientName,
        phone: '11999990001',
      },
    });
    expect(clientRes.status()).toBeLessThan(300);
    const clientData = await clientRes.json();

    const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientData.id,
        license_plate: plate,
        brand: 'Fiat',
        model: 'Uno',
        vehicle_type: 'CAR',
      },
    });
    expect(vehicleRes.status()).toBeLessThan(300);
    const vehicleData = await vehicleRes.json();

    // 2. Criar Produto no estoque da Borracharia com saldo 10
    const prodRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/products`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          category: 'TIRE',
          name: partName,
          tire_measure: '175/70 R14',
          tire_brand: 'Pirelli',
          tire_condition: 'NEW',
          cost_price: '160.00',
          sale_price: '280.00',
          initial_stock: 10,
          min_stock_quantity: 2,
        },
      }
    );
    expect(prodRes.status()).toBeLessThan(300);
    const prodData = await prodRes.json();

    // 3. Logar como DONO via UI
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('unit-active-badge')).toContainText(/borracharia/i);

    // Navegar para Ordens de Serviço
    const osShortcut = page.getByTestId('home-shortcut-work_orders');
    if ((await osShortcut.count()) > 0) {
      await osShortcut.click();
    } else {
      await page.goto('/ordens-servico');
    }

    // Clicar em "+ Nova Ordem de Serviço"
    await expect(page.getByTestId('work-orders-new-button')).toBeVisible();
    await page.getByTestId('work-orders-new-button').click();

    // 4. Preencher formulário de abertura de OS
    await page.getByTestId('work-order-form-client-select').selectOption(clientData.id);
    await page.getByTestId('work-order-form-vehicle-select').selectOption(vehicleData.id);

    // Checklist móvel
    await page.getByTestId('checklist-fuel-HALF').click();
    await page.getByTestId('checklist-odometer-input').fill('85400');
    await page.getByTestId('work-order-description-input').fill('Troca de pneu dianteiro e balanceamento');

    await page.getByTestId('work-order-form-submit-button').click();

    // 5. Na ficha da OS gerada: adicionar 1 Serviço e 1 Peça
    await expect(page.getByTestId('work-order-detail-status-badge')).toBeVisible();
    await expect(page.getByTestId('work-order-detail-plate')).toContainText(plate);

    // Adicionar Serviço
    await page.getByTestId('work-order-add-item-button').click();
    await expect(page.getByTestId('work-order-item-modal')).toBeVisible();
    await page.getByTestId('work-order-item-type-SERVICE').click();
    await page.getByTestId('work-order-item-name-input').fill('Montagem e Balanceamento');
    await page.getByTestId('work-order-item-quantity-input').fill('1');
    await page.getByTestId('work-order-item-unit-price-input').fill('60.00');
    await page.getByTestId('work-order-item-submit-button').click();
    await expect(page.getByTestId('work-order-item-modal')).toBeHidden();

    // Adicionar Peça do Estoque
    await page.getByTestId('work-order-add-item-button').click();
    await expect(page.getByTestId('work-order-item-modal')).toBeVisible();
    await page.getByTestId('work-order-item-type-PRODUCT').click();
    await page.getByTestId('work-order-item-product-select').selectOption(prodData.id);
    await page.getByTestId('work-order-item-quantity-input').fill('1');
    await page.getByTestId('work-order-item-submit-button').click();
    await expect(page.getByTestId('work-order-item-modal')).toBeHidden();

    // Total deve ser R$ 340,00 (60 serviço + 280 peça)
    await expect(page.getByTestId('work-order-total-amount')).toContainText(/340/);

    // Dono vê bloco financeiro com custo e margem
    await expect(page.getByTestId('work-order-financial-block')).toBeVisible();
    await expect(page.getByTestId('work-order-cost-total')).toContainText(/160/);
    await expect(page.getByTestId('work-order-profit-amount')).toContainText(/180/); // 340 - 160 = 180 lucro

    // 6. Transição de Status: Em Andamento -> Concluir OS
    await page.getByTestId('work-order-status-in-progress-button').click();
    await confirmWorkOrderStatusModal(page);
    await expect(page.getByTestId('work-order-detail-status-badge')).toContainText(/andamento|serviço/i);

    // Concluir OS
    await page.getByTestId('work-order-status-complete-button').click();
    await confirmWorkOrderStatusModal(page);
    await expect(page.getByTestId('work-order-detail-status-badge')).toContainText(/concluíd|pronta/i);

    // 7. Verificar Baixa de Estoque via API: saldo deve ter caído de 10 para 9
    const stockAfterRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/products/${prodData.id}`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    expect(stockAfterRes.status()).toBe(200);
    const stockAfterJson = await stockAfterRes.json();
    expect(Number(stockAfterJson.stock_quantity ?? stockAfterJson.current_stock)).toBe(9);
  });

  test('Cancelamento de OS estorna o saldo das peças no estoque automaticamente', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const plate = uniquePlate('OS2');
    const partName = `Câmara de Ar Moto ${suffix}`;

    // 1. Criar Cliente e Veículo
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: `Cliente Estorno ${suffix}`, phone: '11988881234' },
    });
    const clientData = await clientRes.json();

    const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientData.id,
        license_plate: plate,
        brand: 'Honda',
        model: 'CG 160',
        vehicle_type: 'MOTORCYCLE',
      },
    });
    const vehicleData = await vehicleRes.json();

    // 2. Criar Produto com saldo 10 na Mecânica de Motos
    const prodRes = await request.post(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/inventory/products`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
        data: {
          category: 'PART',
          name: partName,
          cost_price: '25.00',
          sale_price: '45.00',
          initial_stock: 10,
          min_stock_quantity: 2,
        },
      }
    );
    const prodData = await prodRes.json();

    // 3. Criar OS diretamente via API com a peça incluída e status COMPLETED
    const osRes = await request.post(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/work-orders`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
        data: {
          client_id: clientData.id,
          vehicle_id: vehicleData.id,
          description: 'Troca de câmara de ar',
        },
      }
    );
    const osData = await osRes.json();

    // Adicionar item de peça
    await request.post(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/work-orders/${osData.id}/items`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
        data: {
          item_type: 'PRODUCT',
          product_id: prodData.id,
          quantity: 2,
          unit_price: '45.00',
        },
      }
    );

    // Concluir OS via API -> estoque baixa de 10 para 8
    await request.patch(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/work-orders/${osData.id}/status`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
        data: { status: 'COMPLETED' },
      }
    );

    const stockCompleted = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/inventory/products/${prodData.id}`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
      }
    );
    const stockCompletedJson = await stockCompleted.json();
    expect(Number(stockCompletedJson.stock_quantity ?? stockCompletedJson.current_stock)).toBe(8);

    // 4. Cancelar a OS via UI na Mecânica de Motos
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-mecanica_motos').click();

    await page.goto(`/ordens-servico/${osData.id}`);
    await expect(page.getByTestId('work-order-status-cancel-button')).toBeVisible();
    await page.getByTestId('work-order-status-cancel-button').click();
    await confirmWorkOrderStatusModal(page);

    await expect(page.getByTestId('work-order-detail-status-badge')).toContainText(/cancelad/i);

    // 5. Verificar Estorno no estoque: saldo volta a ser 10 (8 + 2 estornados)
    const stockReversed = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/inventory/products/${prodData.id}`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
      }
    );
    const stockReversedJson = await stockReversed.json();
    expect(Number(stockReversedJson.stock_quantity ?? stockReversedJson.current_stock)).toBe(10);
  });

  test('Criação de Orçamento, Conversão em OS em 1 Toque e Disparo de WhatsApp', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const plate = uniquePlate('QUT');
    const clientName = `Cliente Orcamento ${suffix}`;

    // 1. Criar Cliente e Veículo
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: clientName, phone: '11977778888' },
    });
    const clientData = await clientRes.json();

    const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientData.id,
        license_plate: plate,
        brand: 'Chevrolet',
        model: 'Onix',
        vehicle_type: 'CAR',
      },
    });
    const vehicleData = await vehicleRes.json();

    // 2. Criar Orçamento via API e abrir no UI para conversão e WhatsApp
    const quoteRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/quotes`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          client_id: clientData.id,
          vehicle_id: vehicleData.id,
          description: 'Orçamento de vulcanização e balanceamento',
          items: [
            {
              item_type: 'SERVICE',
              name: 'Vulcanização',
              quantity: 1,
              unit_price: '70.00',
            },
          ],
        },
      }
    );
    expect(quoteRes.status()).toBeLessThan(300);
    const quoteData = await quoteRes.json();

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    await page.goto(`/orcamentos/${quoteData.id}`);

    // Ficha do orçamento
    await expect(page.getByTestId('quote-detail-status-badge')).toBeVisible();

    // 3. Converter Orçamento em OS em 1 Toque
    await expect(page.getByTestId('quote-convert-button')).toBeVisible();
    await page.getByTestId('quote-convert-button').click();

    const convertConfirmBtn = page.getByTestId('quote-convert-confirm-button');
    await expect(convertConfirmBtn).toBeVisible();
    await convertConfirmBtn.click();

    // Deve redirecionar diretamente para a nova OS gerada
    await expect(page.getByTestId('work-order-detail-plate')).toContainText(plate);
    await expect(page.getByTestId('work-order-detail-client')).toContainText(clientName);

    // 4. Disparo de WhatsApp
    await page.getByTestId('work-order-whatsapp-button').click();
    await expect(page.getByTestId('whatsapp-send-modal')).toBeVisible();
    await expect(page.getByTestId('whatsapp-message-preview')).toContainText(plate);

    // O botão nativo deve conter link seguro no formato https://wa.me/
    const whatsappBtn = page.getByTestId('whatsapp-open-link-button');
    await expect(whatsappBtn).toBeVisible();
    const href = await whatsappBtn.getAttribute('href');
    expect(href).toMatch(/^https:\/\/wa\.me\/5511977778888/);
  });

  test('Segregação de Segurança: FUNCIONÁRIO (EMPLOYEE) opera OS sem ver custos, margem ou lucro', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const empToken = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const plate = uniquePlate('EMP');

    // 1. Criar Cliente, Veículo e OS com peça como Dono
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: `Cliente Func OS ${suffix}`, phone: '11966665555' },
    });
    const clientData = await clientRes.json();

    const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientData.id,
        license_plate: plate,
        brand: 'Volkswagen',
        model: 'Gol',
        vehicle_type: 'CAR',
      },
    });
    const vehicleData = await vehicleRes.json();

    const prodRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/inventory/products`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          category: 'PART',
          name: `Válvula Bico ${suffix}`,
          cost_price: '5.00',
          sale_price: '15.00',
          initial_stock: 50,
          min_stock_quantity: 10,
        },
      }
    );
    const prodData = await prodRes.json();

    const osRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/work-orders`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          client_id: clientData.id,
          vehicle_id: vehicleData.id,
          description: 'Reparo simples com troca de bico',
        },
      }
    );
    const osData = await osRes.json();

    await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/work-orders/${osData.id}/items`,
      {
        headers: {
          Authorization: `Bearer ${ownerToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: {
          item_type: 'PRODUCT',
          product_id: prodData.id,
          quantity: 2,
          unit_price: '15.00',
        },
      }
    );

    // 2. Consultar OS via API com token de EMPLOYEE -> custos, lucro e margem omitidos
    const empApiRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/work-orders/${osData.id}`,
      {
        headers: {
          Authorization: `Bearer ${empToken.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    expect(empApiRes.status()).toBe(200);
    const empJson = await empApiRes.json();
    expect(empJson.total_cost, 'EMPLOYEE não deve receber total_cost').toBeUndefined();
    expect(empJson.total_profit, 'EMPLOYEE não deve receber total_profit').toBeUndefined();
    expect(empJson.margin_percent, 'EMPLOYEE não deve receber margin_percent').toBeUndefined();
    expect(empJson.cost_total, 'EMPLOYEE não deve receber cost_total').toBeUndefined();
    expect(empJson.profit_amount, 'EMPLOYEE não deve receber profit_amount').toBeUndefined();
    expect(empJson.items[0].cost_price, 'EMPLOYEE não deve receber cost_price no item').toBeUndefined();
    expect(empJson.items[0].unit_cost, 'EMPLOYEE não deve receber unit_cost no item').toBeUndefined();

    // 3. Logar como EMPLOYEE via UI
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);

    // Funcionário acessa a OS
    await page.goto(`/ordens-servico/${osData.id}`);
    await expect(page.getByTestId('work-order-detail-plate')).toContainText(plate);
    await expect(page.getByTestId('work-order-total-amount')).toContainText(/30/);

    // O bloco financeiro com custo e margem/lucro NÃO deve ser renderizado para EMPLOYEE
    await expect(page.getByTestId('work-order-financial-block')).toHaveCount(0);
    await expect(page.getByTestId('work-order-cost-total')).toHaveCount(0);
    await expect(page.getByTestId('work-order-profit-amount')).toHaveCount(0);

    // 4. Bloqueio Cross-Unit: EMPLOYEE da Borracharia não acessa OS da Mecânica de Motos -> 403
    const crossUnitRes = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/work-orders`,
      {
        headers: {
          Authorization: `Bearer ${empToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
      }
    );
    expect(crossUnitRes.status()).toBe(403);
  });
});
