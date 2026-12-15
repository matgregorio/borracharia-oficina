import { APIRequestContext, expect, Page, test } from '@playwright/test';
import {
  getApiBaseUrl,
  getUnitsBySlug,
  loginViaAPI,
  loginViaUI,
  SEED_PASSWORD,
  SEED_USERS,
  setModuleEnabledViaAPI,
  uniquePlate,
  uniqueSuffix,
} from '../helpers/api-and-auth';
import {
  buildPfxUploadPayload,
  getExpiredTestPfxBuffer,
  getInvalidPfxBuffer,
  getValidTestPfxBuffer,
  TEST_CERT_PASSWORD,
} from '../helpers/fiscal-cert';

/**
 * Gera um CNPJ sintético matematicamente válido (mod 11) exclusivamente para testes.
 */
function buildSyntheticCnpj(seedEightDigits = '11222333'): string {
  const base12 = `${seedEightDigits.slice(0, 8).padEnd(8, '0')}0001`;
  const calcDigit = (digits: string, weights: number[]): number => {
    const sum = digits
      .split('')
      .reduce((acc, d, idx) => acc + Number(d) * weights[idx], 0);
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  const d1 = calcDigit(base12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcDigit(`${base12}${d1}`, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${base12}${d1}${d2}`;
}

/**
 * Gera um CPF sintético matematicamente válido (mod 11) exclusivamente para testes.
 */
function buildSyntheticCpf(seedNineDigits?: string): string {
  const randomSeed =
    seedNineDigits ??
    `${Math.floor(100 + Math.random() * 800)}${String(Date.now()).slice(-6)}`;
  const base9 = randomSeed.replace(/\D/g, '').slice(0, 9).padEnd(9, '2');
  const calcDigit = (digits: string, startWeight: number): number => {
    const sum = digits
      .split('')
      .reduce((acc, d, idx) => acc + Number(d) * (startWeight - idx), 0);
    const rem = (sum * 10) % 11;
    return rem === 10 ? 0 : rem;
  };
  const d1 = calcDigit(base9, 10);
  const d2 = calcDigit(`${base9}${d1}`, 11);
  return `${base9}${d1}${d2}`;
}

interface WorkOrderFixtureIds {
  clientId: string;
  clientName: string;
  vehicleId: string;
  plate: string;
  productId: string;
  productName: string;
  workOrderId: string;
}

async function createWorkOrderFixture(
  request: APIRequestContext,
  ownerToken: string,
  unitId: string,
  options?: {
    serviceName?: string;
    serviceCode?: string;
    productName?: string;
    ncm?: string;
    cfop?: string;
    cest?: string;
    clientCpfCnpj?: string;
    status?: 'OPEN' | 'COMPLETED';
  }
): Promise<WorkOrderFixtureIds> {
  const suffix = uniqueSuffix();
  const plate = uniquePlate('FSC');
  const clientName = `Cliente Fiscal ${suffix}`;
  const productName = options?.productName ?? `Pneu Fiscal ${suffix}`;
  const authHeaders = {
    Authorization: `Bearer ${ownerToken}`,
    'X-Unit-Id': unitId,
  };

  const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: {
      full_name: clientName,
      phone: '11999990010',
      cpf_cnpj: options?.clientCpfCnpj ?? buildSyntheticCpf(),
    },
  });
  expect(clientRes.status()).toBeLessThan(300);
  const clientData = await clientRes.json();

  const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: {
      client_id: clientData.id,
      license_plate: plate,
      brand: 'Honda',
      model: 'CG 160',
      vehicle_type: 'MOTORCYCLE',
    },
  });
  expect(vehicleRes.status()).toBeLessThan(300);
  const vehicleData = await vehicleRes.json();

  const productRes = await request.post(
    `${getApiBaseUrl()}/units/${unitId}/inventory/products`,
    {
      headers: authHeaders,
      data: {
        category: 'TIRE',
        name: productName,
        tire_measure: '90/90-18',
        tire_brand: 'Pirelli',
        tire_condition: 'NEW',
        cost_price: '120.00',
        sale_price: '210.00',
        initial_stock: 10,
        min_stock_quantity: 2,
        ncm: options?.ncm ?? '40114000',
        cfop: options?.cfop ?? '5102',
        cest: options?.cest ?? '1600100',
      },
    }
  );
  expect(productRes.status()).toBeLessThan(300);
  const productData = await productRes.json();

  const woRes = await request.post(`${getApiBaseUrl()}/units/${unitId}/work-orders`, {
    headers: authHeaders,
    data: {
      client_id: clientData.id,
      vehicle_id: vehicleData.id,
      description: `Atendimento para emissão fiscal ${suffix}`,
    },
  });
  expect(woRes.status()).toBeLessThan(300);
  const woData = await woRes.json();

  const addServiceRes = await request.post(
    `${getApiBaseUrl()}/units/${unitId}/work-orders/${woData.id}/items`,
    {
      headers: authHeaders,
      data: {
        item_type: 'SERVICE',
        name: options?.serviceName ?? `Montagem e alinhamento ${suffix}`,
        quantity: 1,
        unit_price: '80.00',
        service_code: options?.serviceCode ?? '14.01',
      },
    }
  );
  expect(addServiceRes.status()).toBeLessThan(300);

  const addProductRes = await request.post(
    `${getApiBaseUrl()}/units/${unitId}/work-orders/${woData.id}/items`,
    {
      headers: authHeaders,
      data: {
        item_type: 'PRODUCT',
        product_id: productData.id,
        quantity: 1,
        unit_price: '210.00',
      },
    }
  );
  expect(addProductRes.status()).toBeLessThan(300);

  if ((options?.status ?? 'COMPLETED') === 'COMPLETED') {
    const completeRes = await request.patch(
      `${getApiBaseUrl()}/units/${unitId}/work-orders/${woData.id}/status`,
      {
        headers: authHeaders,
        data: { status: 'COMPLETED' },
      }
    );
    expect(completeRes.status()).toBeLessThan(300);
  }

  return {
    clientId: clientData.id,
    clientName,
    vehicleId: vehicleData.id,
    plate,
    productId: productData.id,
    productName,
    workOrderId: woData.id,
  };
}

async function ensureUnitFiscalReadyAndEnabledViaAPI(
  request: APIRequestContext,
  ownerToken: string,
  unitId: string,
  cnpjSeed = '22333444'
): Promise<void> {
  const headers = {
    Authorization: `Bearer ${ownerToken}`,
    'X-Unit-Id': unitId,
  };

  const putRes = await request.put(`${getApiBaseUrl()}/units/${unitId}/fiscal/config`, {
    headers,
    data: {
      cnpj: buildSyntheticCnpj(cnpjSeed),
      legal_name: 'Oficina Teste Homologação LTDA',
      trade_name: 'Oficina Teste',
      tax_regime: 'SIMPLES_NACIONAL',
      state_registration: '123456789012',
      municipal_registration: '98765432',
      cep: '01001000',
      street: 'Rua da Oficina Teste',
      address_number: '100',
      neighborhood: 'Centro',
      city: 'São Paulo',
      city_ibge_code: '3550308',
      state: 'SP',
      nfse_enabled: true,
      nfse_series: '1',
      nfse_next_number: 1,
      nfce_enabled: true,
      nfce_series: '1',
      nfce_next_number: 1,
      nfe_enabled: true,
      nfe_series: '1',
      nfe_next_number: 1,
      default_service_code: '14.01',
      default_iss_rate: '2.00',
      default_ncm: '40111000',
      default_cfop_product: '5102',
      default_csosn: '102',
    },
  });
  expect(putRes.status()).toBe(200);

  const certRes = await request.post(
    `${getApiBaseUrl()}/units/${unitId}/fiscal/config/certificate`,
    {
      headers,
      multipart: {
        certificate_file: buildPfxUploadPayload('certificado-teste-a1.pfx', getValidTestPfxBuffer()),
        certificate_password: TEST_CERT_PASSWORD,
      },
    }
  );
  expect(certRes.status()).toBe(200);
  const certJson = (await certRes.json()) as { is_complete: boolean; environment: string };
  expect(certJson.is_complete).toBe(true);

  if (certJson.environment !== 'HOMOLOGATION') {
    const envRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/config/environment`,
      {
        headers,
        data: { environment: 'HOMOLOGATION', confirm_production: false },
      }
    );
    expect(envRes.status()).toBe(200);
  }

  const modRes = await request.patch(`${getApiBaseUrl()}/units/${unitId}/modules/fiscal`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
    data: { is_enabled: true },
  });
  expect(modRes.status()).toBe(200);
}

async function fillAndSaveCompleteFiscalConfigViaUI(
  page: Page,
  unitSlug: 'borracharia' | 'mecanica_motos',
  cnpj: string
): Promise<void> {
  await page.goto('/configuracoes/fiscal');
  await page.getByTestId(`fiscal-config-unit-switch-${unitSlug}`).click();
  await expect(page.getByTestId('fiscal-config-cnpj-input')).toBeVisible();

  await page.getByTestId('fiscal-config-cnpj-input').fill(cnpj);
  await page
    .getByTestId('fiscal-config-legal-name-input')
    .fill(`Oficina Teste ${unitSlug.toUpperCase()} LTDA`);
  await page
    .getByTestId('fiscal-config-trade-name-input')
    .fill(`Oficina Teste ${unitSlug}`);

  await page.getByTestId('fiscal-config-regime-SIMPLES_NACIONAL').click();
  await page.getByTestId('fiscal-config-ie-input').fill('123456789012');
  await page.getByTestId('fiscal-config-im-input').fill('98765432');

  await page.getByTestId('fiscal-config-cep-input').fill('01001000');
  await page.getByTestId('fiscal-config-street-input').fill('Rua da Oficina Teste');
  await page.getByTestId('fiscal-config-number-input').fill('100');
  await page.getByTestId('fiscal-config-neighborhood-input').fill('Centro');
  await page.getByTestId('fiscal-config-city-input').fill('São Paulo');
  await page.getByTestId('fiscal-config-state-input').fill('SP');
  await page.getByTestId('fiscal-config-ibge-input').fill('3550308');

  for (const docType of ['nfse', 'nfce', 'nfe'] as const) {
    const seriesInput = page.getByTestId(`fiscal-config-${docType}-series-input`);
    if ((await seriesInput.count()) === 0) {
      await page.getByTestId(`fiscal-config-${docType}-enabled-toggle`).click();
    }
    await expect(seriesInput).toBeVisible();
    await seriesInput.fill('1');
    await page.getByTestId(`fiscal-config-${docType}-next-number-input`).fill('1');
  }

  await page.getByTestId('fiscal-config-default-service-code-input').fill('14.01');
  await page.getByTestId('fiscal-config-default-iss-rate-input').fill('2.00');
  await page.getByTestId('fiscal-config-default-ncm-input').fill('40111000');
  await page.getByTestId('fiscal-config-default-cfop-input').fill('5102');
  await page.getByTestId('fiscal-config-default-csosn-input').fill('102');

  const saveConfigResPromise = page.waitForResponse(
    (res) => res.url().includes('/fiscal/config') && res.request().method() === 'PUT'
  );
  await page.getByTestId('fiscal-config-submit-button').click();
  const saveConfigRes = await saveConfigResPromise;
  expect(saveConfigRes.status()).toBe(200);

  await page
    .getByTestId('fiscal-config-cert-file-input')
    .setInputFiles(buildPfxUploadPayload('certificado-teste-a1.pfx', getValidTestPfxBuffer()));
  await page.getByTestId('fiscal-config-cert-password-input').fill(TEST_CERT_PASSWORD);
  const uploadCertResPromise = page.waitForResponse(
    (res) => res.url().includes('/fiscal/config/certificate') && res.request().method() === 'POST'
  );
  await page.getByTestId('fiscal-config-cert-submit-button').click();
  const uploadCertRes = await uploadCertResPromise;
  expect(uploadCertRes.status()).toBe(200);

  await expect(page.getByTestId('fiscal-config-readiness-status')).toContainText(
    /pronto para ligar/i
  );
  await expect(page.getByTestId('fiscal-config-env-badge')).toContainText(/homolog/i);
}

test.describe('Fase 6 — Módulo Nota Fiscal (fiscal) — Config, Emissão Manual e Segurança', () => {
  test.afterAll(async ({ request }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);
    for (const unit of [units.borracharia, units.mecanica_motos]) {
      const cfgRes = await request.get(`${getApiBaseUrl()}/units/${unit.id}/fiscal/config`, {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unit.id },
      });
      if (cfgRes.status() === 200) {
        const cfg = (await cfgRes.json()) as { environment?: string };
        if (cfg.environment === 'PRODUCTION') {
          await request.post(`${getApiBaseUrl()}/units/${unit.id}/fiscal/config/environment`, {
            headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unit.id },
            data: { environment: 'HOMOLOGATION', confirm_production: false },
          });
        }
      }
      await setModuleEnabledViaAPI(request, ownerAuth.access_token, unit.id, 'fiscal', false);
      await request.put(`${getApiBaseUrl()}/units/${unit.id}/fiscal/config`, {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unit.id },
        data: { cnpj: null, legal_name: null },
      });
    }
  });

  test('Módulo fiscal começa desligado nas duas unidades: rotas retornam 403 MODULE_DISABLED e UI oculta campos/botão', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);

    for (const unit of [units.borracharia, units.mecanica_motos]) {
      const modsRes = await request.get(`${getApiBaseUrl()}/units/${unit.id}/modules`, {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}` },
      });
      expect(modsRes.status()).toBe(200);
      const mods = (await modsRes.json()) as Array<{ module_code: string; is_enabled: boolean }>;
      const fiscalMod = mods.find((m) => m.module_code === 'fiscal');
      expect(fiscalMod).toBeDefined();
      expect(fiscalMod!.is_enabled).toBe(false);

      const docsRes = await request.get(`${getApiBaseUrl()}/units/${unit.id}/fiscal/documents`, {
        headers: {
          Authorization: `Bearer ${ownerAuth.access_token}`,
          'X-Unit-Id': unit.id,
        },
      });
      expect(docsRes.status()).toBe(403);
      const docsErr = await docsRes.json();
      expect(docsErr.code || docsErr.detail).toMatch(/MODULE_DISABLED/i);
    }

    const fixture = await createWorkOrderFixture(
      request,
      ownerAuth.access_token,
      units.borracharia.id,
      { status: 'OPEN' }
    );

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // Home não exibe atalho fiscal; Ajustes continua exibindo cartão de config fiscal p/ OWNER
    await expect(page.getByTestId('home-shortcut-fiscal')).toHaveCount(0);
    await page.goto('/configuracoes');
    await expect(page.getByTestId('settings-link-fiscal')).toBeVisible();

    // Acesso direto a /notas-fiscais bloqueado enquanto desligado
    await page.goto('/notas-fiscais');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    // Estoque (cadastro e detalhe) oculta NCM / CFOP / CEST
    await page.goto('/estoque/produtos/novo');
    await expect(page.getByTestId('product-form-fiscal-section')).toHaveCount(0);
    await expect(page.getByTestId('product-form-ncm-input')).toHaveCount(0);
    await expect(page.getByTestId('product-form-cfop-input')).toHaveCount(0);
    await expect(page.getByTestId('product-form-cest-input')).toHaveCount(0);

    await page.goto(`/estoque/produtos/${fixture.productId}`);
    await expect(page.getByTestId('product-detail-fiscal-section')).toHaveCount(0);

    // OS oculta seção/botão "Emitir Nota" e campo service_code no modal de item
    await page.goto(`/ordens-servico/${fixture.workOrderId}`);
    await expect(page.getByTestId('work-order-fiscal-section')).toHaveCount(0);
    await expect(page.getByTestId('work-order-emit-fiscal-button')).toHaveCount(0);
    await page.getByTestId('work-order-add-item-button').click();
    await page.getByTestId('work-order-item-type-SERVICE').click();
    await expect(page.getByTestId('work-order-item-service-code-input')).toHaveCount(0);
  });

  test('Ligar fiscal com configuração incompleta retorna 409 FISCAL_CONFIG_INCOMPLETE e exibe atalho de configuração', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);
    await setModuleEnabledViaAPI(request, ownerAuth.access_token, units.borracharia.id, 'fiscal', false);
    await request.put(`${getApiBaseUrl()}/units/${units.borracharia.id}/fiscal/config`, {
      headers: {
        Authorization: `Bearer ${ownerAuth.access_token}`,
        'X-Unit-Id': units.borracharia.id,
      },
      data: {
        cnpj: null,
        legal_name: null,
      },
    });

    const enableRes = await request.patch(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/modules/fiscal`,
      {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}` },
        data: { is_enabled: true },
      }
    );
    expect(enableRes.status()).toBe(409);
    const enableErr = await enableRes.json();
    expect(enableErr.code || enableErr.detail).toMatch(/FISCAL_CONFIG_INCOMPLETE/i);

    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.goto('/configuracoes/modulos');
    await page.getByTestId('modules-unit-switch-borracharia').click();
    await page.getByTestId('module-toggle-fiscal').click();

    await expect(page.getByTestId('module-conflict-banner')).toBeVisible();
    await expect(page.getByTestId('module-status-fiscal')).toContainText(/desligado/i);

    const configureShortcut = page.getByTestId('module-fiscal-configure-shortcut');
    await expect(configureShortcut).toBeVisible();
    await configureShortcut.click();
    await expect(page).toHaveURL(/\/configuracoes\/fiscal/);
    await expect(page.getByTestId('fiscal-config-readiness-status')).toContainText(/faltam dados/i);
    await expect(page.getByTestId('fiscal-config-missing-list')).toBeVisible();
  });

  test('Configuração fiscal completa por OWNER, validação de certificado A1, confirmação para Produção e ativação do módulo', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);
    const unitId = units.borracharia.id;

    // 1. Upload de certificado inválido ou expirado é rejeitado com 422 FISCAL_INVALID_CERTIFICATE
    const invalidCertRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/config/certificate`,
      {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
        multipart: {
          certificate_file: buildPfxUploadPayload('invalido.pfx', getInvalidPfxBuffer()),
          certificate_password: TEST_CERT_PASSWORD,
        },
      }
    );
    expect(invalidCertRes.status()).toBe(422);
    const invalidCertJson = await invalidCertRes.json();
    expect(invalidCertJson.code || invalidCertJson.detail).toMatch(/FISCAL_INVALID_CERTIFICATE/i);

    const expiredCertRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/config/certificate`,
      {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
        multipart: {
          certificate_file: buildPfxUploadPayload('expirado.pfx', getExpiredTestPfxBuffer()),
          certificate_password: TEST_CERT_PASSWORD,
        },
      }
    );
    expect(expiredCertRes.status()).toBe(422);

    // 2. OWNER preenche configuração completa da Borracharia via UI + certificado A1 válido
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await fillAndSaveCompleteFiscalConfigViaUI(
      page,
      'borracharia',
      buildSyntheticCnpj('11222333')
    );

    // 3. Zero exposição de segredos na API (nem para OWNER) e ambiente inicial em HOMOLOGATION
    const cfgRes = await request.get(`${getApiBaseUrl()}/units/${unitId}/fiscal/config`, {
      headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
    });
    expect(cfgRes.status()).toBe(200);
    const cfgJson = (await cfgRes.json()) as Record<string, unknown>;
    expect(cfgJson.environment).toBe('HOMOLOGATION');
    expect(cfgJson.is_complete).toBe(true);
    expect(cfgJson.has_certificate).toBe(true);
    expect(cfgJson.has_certificate_password).toBe(true);
    expect(cfgJson.certificate_pfx_encrypted).toBeUndefined();
    expect(cfgJson.certificate_password_encrypted).toBeUndefined();
    expect(cfgJson.certificate_password).toBeUndefined();
    expect(JSON.stringify(cfgJson)).not.toContain(TEST_CERT_PASSWORD);
    await expect(page.getByTestId('fiscal-config-cert-password-saved-badge')).toBeVisible();

    // 4. API exige confirmação explícita (confirm_production + "PRODUCAO") para Produção -> 422 se ausente
    const unconfirmedProdRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/config/environment`,
      {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
        data: { environment: 'PRODUCTION', confirm_production: false },
      }
    );
    expect(unconfirmedProdRes.status()).toBe(422);
    const unconfirmedErr = await unconfirmedProdRes.json();
    expect(unconfirmedErr.code || unconfirmedErr.detail).toMatch(
      /FISCAL_PRODUCTION_CONFIRMATION_REQUIRED/i
    );

    // 5. Confirmação explícita na UI via modal -> PRODUCTION, e retorno para HOMOLOGATION
    await page.getByTestId('fiscal-config-env-PRODUCTION').click();
    await expect(page.getByTestId('fiscal-prod-confirm-modal')).toBeVisible();
    await expect(page.getByTestId('fiscal-prod-confirm-button')).toBeDisabled();

    await page.getByTestId('fiscal-prod-confirm-checkbox').check();
    await expect(page.getByTestId('fiscal-prod-confirm-button')).toBeEnabled();
    const envChangeResPromise = page.waitForResponse(
      (res) => res.url().includes('/fiscal/config/environment') && res.request().method() === 'POST'
    );
    await page.getByTestId('fiscal-prod-confirm-button').click();
    const envChangeRes = await envChangeResPromise;

    if (envChangeRes.status() === 200) {
      await expect(page.getByTestId('fiscal-config-env-badge')).toContainText(/produção/i);
      await page.getByTestId('fiscal-config-env-HOMOLOGATION').click();
      await expect(page.getByTestId('fiscal-config-env-badge')).toContainText(/homolog/i);
    } else {
      // Em APP_ENV=production com FISCAL_PROVIDER=fake, o backend bloqueia com 409 FISCAL_REAL_PROVIDER_REQUIRED
      expect(envChangeRes.status()).toBe(409);
      await expect(page.getByTestId('fiscal-prod-confirm-modal')).toContainText(/provedor/i);
      await page.getByTestId('fiscal-prod-cancel-button').click();
      await expect(page.getByTestId('fiscal-prod-confirm-modal')).toBeHidden();
      await expect(page.getByTestId('fiscal-config-env-badge')).toContainText(/homolog/i);
    }

    // 6. Ligar módulo fiscal em Configurações > Módulos e conferir aparição dos campos e botão manual
    await page.getByTestId('fiscal-config-go-modules-button').click();
    await expect(page).toHaveURL(/\/configuracoes\/modulos/);
    await page.getByTestId('modules-unit-switch-borracharia').click();
    await page.getByTestId('module-toggle-fiscal').click();
    await expect(page.getByTestId('module-status-fiscal')).toContainText(/ligado/i);

    await page.goto('/');
    await page.getByTestId('unit-switch-borracharia').click();
    await expect(page.getByTestId('home-shortcut-fiscal')).toBeVisible();

    await page.goto('/estoque/produtos/novo');
    await expect(page.getByTestId('product-form-fiscal-section')).toBeVisible();
    await expect(page.getByTestId('product-form-ncm-input')).toBeVisible();
    await expect(page.getByTestId('product-form-cfop-input')).toBeVisible();
    await expect(page.getByTestId('product-form-cest-input')).toBeVisible();

    // Concluir OS NÃO emite nota automaticamente; botão manual aparece na OS e campo service_code aparece em OS aberta
    const openWoFixture = await createWorkOrderFixture(request, ownerAuth.access_token, unitId, {
      status: 'OPEN',
    });
    await page.goto(`/ordens-servico/${openWoFixture.workOrderId}`);
    await page.getByTestId('work-order-add-item-button').click();
    await page.getByTestId('work-order-item-type-SERVICE').click();
    await expect(page.getByTestId('work-order-item-service-code-input')).toBeVisible();
    await page
      .getByTestId('work-order-item-modal')
      .getByRole('button', { name: /fechar modal|✕/i })
      .click();
    await expect(page.getByTestId('work-order-item-modal')).toHaveCount(0);

    const fixture = await createWorkOrderFixture(request, ownerAuth.access_token, unitId);
    const docsBeforeManual = await request.get(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/documents?work_order_id=${fixture.workOrderId}`,
      { headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId } }
    );
    expect(docsBeforeManual.status()).toBe(200);
    expect(((await docsBeforeManual.json()) as { items: unknown[] }).items).toHaveLength(0);

    await page.goto(`/ordens-servico/${fixture.workOrderId}`);
    await expect(page.getByTestId('work-order-fiscal-section')).toBeVisible();
    await expect(page.getByTestId('work-order-emit-fiscal-button')).toBeVisible();
  });

  test('Emissão manual de NFS-e, NFC-e e NF-e, idempotência, rejeição+reenvio, processamento demorado, PDF/XML, cancelamento (OWNER) e histórico', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);
    const unitId = units.borracharia.id;

    await ensureUnitFiscalReadyAndEnabledViaAPI(request, ownerAuth.access_token, unitId, '22333444');
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // --- 1. OS mista (serviço + peça): separação de itens, NFS-e manual + idempotência + NF-e com destinatário ---
    const mixedWo = await createWorkOrderFixture(request, ownerAuth.access_token, unitId);
    await page.goto(`/ordens-servico/${mixedWo.workOrderId}`);
    await page.getByTestId('work-order-emit-fiscal-button').click();

    await expect(page.getByTestId('fiscal-emit-modal')).toBeVisible();
    await expect(page.getByTestId('fiscal-emit-mixed-alert')).toBeVisible();
    await expect(page.getByTestId('fiscal-emit-services-group')).toBeVisible();
    await expect(page.getByTestId('fiscal-emit-products-group')).toBeVisible();

    await page.getByTestId('fiscal-emit-type-NFSE').click();
    const nfseResPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/work-orders/${mixedWo.workOrderId}/emit`) &&
        res.request().method() === 'POST'
    );
    await page.getByTestId('fiscal-emit-confirm-button').click();
    const nfseRes = await nfseResPromise;
    expect(nfseRes.status()).toBe(201);
    const nfseDoc = (await nfseRes.json()) as { id: string; status: string };
    expect(nfseDoc.status).toBe('AUTHORIZED');

    await expect(page.getByTestId('fiscal-emit-result-banner')).toBeVisible();
    await expect(page.getByTestId('fiscal-emit-result-pdf-button')).toBeVisible();
    await expect(page.getByTestId('fiscal-emit-result-xml-button')).toBeVisible();

    // Idempotência: repetir emissão para mesma OS e mesmo tipo retorna 200 com o mesmo documento (sem duplicar)
    const dupEmitRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/work-orders/${mixedWo.workOrderId}/emit`,
      {
        headers: {
          Authorization: `Bearer ${ownerAuth.access_token}`,
          'X-Unit-Id': unitId,
          'X-Idempotency-Key': `e2e-dup-nfse-${mixedWo.workOrderId}`,
        },
        data: { doc_type: 'NFSE' },
      }
    );
    expect(dupEmitRes.status()).toBe(200);
    const dupDoc = (await dupEmitRes.json()) as { id: string };
    expect(dupDoc.id).toBe(nfseDoc.id);

    const woDocsListRes = await request.get(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/documents?work_order_id=${mixedWo.workOrderId}&doc_type=NFSE`,
      { headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId } }
    );
    expect(woDocsListRes.status()).toBe(200);
    expect(((await woDocsListRes.json()) as { items: unknown[] }).items).toHaveLength(1);

    // Emitir NF-e (produtos) na mesma OS com complemento completo do destinatário
    await page.getByTestId('fiscal-emit-cancel-button').click();
    await page.getByTestId('work-order-emit-fiscal-button').click();
    await expect(page.getByTestId('fiscal-emit-type-status-NFSE')).toContainText(/emitida|autorizada/i);

    await page.getByTestId('fiscal-emit-type-NFE').click();
    await expect(page.getByTestId('fiscal-emit-recipient-section')).toBeVisible();
    await page.getByTestId('fiscal-emit-recipient-cpfcnpj-input').fill(buildSyntheticCpf('987654321'));
    await page.getByTestId('fiscal-emit-recipient-ie-indicator-select').selectOption('9');
    await page.getByTestId('fiscal-emit-recipient-cep-input').fill('01310100');
    await page.getByTestId('fiscal-emit-recipient-street-input').fill('Avenida Paulista');
    await page.getByTestId('fiscal-emit-recipient-number-input').fill('500');
    await page.getByTestId('fiscal-emit-recipient-neighborhood-input').fill('Bela Vista');
    await page.getByTestId('fiscal-emit-recipient-city-input').fill('São Paulo');
    await page.getByTestId('fiscal-emit-recipient-state-input').fill('SP');
    await page.getByTestId('fiscal-emit-recipient-ibge-input').fill('3550308');
    await page.getByTestId('fiscal-emit-confirm-button').click();
    await expect(page.getByTestId('fiscal-emit-result-banner')).toBeVisible();

    // --- 2. Emissão de NFC-e (produtos) + PDF/XML + cancelamento com motivo + histórico ---
    const nfceWo = await createWorkOrderFixture(request, ownerAuth.access_token, unitId);
    await page.goto(`/ordens-servico/${nfceWo.workOrderId}`);
    await page.getByTestId('work-order-emit-fiscal-button').click();
    await page.getByTestId('fiscal-emit-type-NFCE').click();
    await page.getByTestId('fiscal-emit-confirm-button').click();
    await expect(page.getByTestId('fiscal-emit-result-banner')).toBeVisible();
    await page.getByTestId('fiscal-emit-result-go-list-button').click();
    await expect(page).toHaveURL(/\/notas-fiscais/);

    await page.getByTestId('fiscal-filter-type-NFCE').click();
    const firstCard = page.getByTestId('fiscal-invoice-card').first();
    await expect(firstCard).toBeVisible();
    const docId = await firstCard.getAttribute('data-fiscal-id');
    expect(docId).toBeTruthy();

    const pdfRes = await request.get(`${getApiBaseUrl()}/units/${unitId}/fiscal/documents/${docId}/pdf`, {
      headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).toString('utf-8', 0, 4)).toBe('%PDF');

    const xmlRes = await request.get(`${getApiBaseUrl()}/units/${unitId}/fiscal/documents/${docId}/xml`, {
      headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
    });
    expect(xmlRes.status()).toBe(200);
    expect((await xmlRes.body()).toString('utf-8')).toMatch(/<NFCe|<NFe|<nfeProc/i);

    await firstCard.getByTestId('fiscal-cancel-button').click();
    await expect(page.getByTestId('fiscal-cancel-modal')).toBeVisible();
    await page.getByTestId('fiscal-cancel-reason-input').fill('Curto');
    await page.getByTestId('fiscal-cancel-confirm-button').click();
    await expect(page.getByTestId('fiscal-cancel-error-banner')).toBeVisible();

    await page.getByTestId('fiscal-cancel-reason-chip-erro-itens').click();
    await page.getByTestId('fiscal-cancel-confirm-button').click();
    await expect(firstCard.getByTestId('fiscal-card-status')).toContainText(/cancelad/i);

    await firstCard.getByTestId('fiscal-history-button').click();
    await expect(page.getByTestId('fiscal-history-modal')).toBeVisible();
    await expect(page.getByTestId('fiscal-history-access-key')).toBeVisible();
    const attemptCount = await page.getByTestId('fiscal-history-attempt-item').count();
    expect(attemptCount).toBeGreaterThanOrEqual(2);
    await page.getByTestId('fiscal-history-close-button').click();
    await expect(page.getByTestId('fiscal-history-modal')).toHaveCount(0);

    // --- 3. Rejeição determinística (sem alterar OS/estoque) + Reenvio até autorizar ---
    const rejectWo = await createWorkOrderFixture(request, ownerAuth.access_token, unitId);
    const stockBeforeRes = await request.get(
      `${getApiBaseUrl()}/units/${unitId}/inventory/products/${rejectWo.productId}`,
      { headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId } }
    );
    expect(stockBeforeRes.status()).toBe(200);
    const prodBeforeJson = (await stockBeforeRes.json()) as {
      stock_quantity?: number;
      current_stock?: number;
    };
    const stockBefore = Number(prodBeforeJson.stock_quantity ?? prodBeforeJson.current_stock);
    expect(Number.isFinite(stockBefore)).toBe(true);

    const rejectEmitRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/work-orders/${rejectWo.workOrderId}/emit`,
      {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
        data: { doc_type: 'NFSE', simulation_mode: 'REJECT' },
      }
    );
    expect(rejectEmitRes.status()).toBe(201);
    const rejectDoc = (await rejectEmitRes.json()) as { id: string; status: string };
    expect(rejectDoc.status).toBe('REJECTED');

    // Estoque e OS intactos após rejeição
    const stockAfterRes = await request.get(
      `${getApiBaseUrl()}/units/${unitId}/inventory/products/${rejectWo.productId}`,
      { headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId } }
    );
    expect(stockAfterRes.status()).toBe(200);
    const prodAfterEmitJson = (await stockAfterRes.json()) as {
      stock_quantity?: number;
      current_stock?: number;
    };
    expect(Number(prodAfterEmitJson.stock_quantity ?? prodAfterEmitJson.current_stock)).toBe(
      stockBefore
    );

    await page.goto('/notas-fiscais');
    await page.getByTestId('fiscal-filter-status-REJECTED').click();
    const rejectedCard = page
      .locator(`[data-testid="fiscal-invoice-card"][data-fiscal-id="${rejectDoc.id}"]`);
    await expect(rejectedCard.getByTestId('fiscal-card-error')).toBeVisible();
    const retryResPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/fiscal/documents/${rejectDoc.id}/retry`) &&
        res.request().method() === 'POST'
    );
    await rejectedCard.getByTestId('fiscal-retry-button').click();
    const retryRes = await retryResPromise;
    expect(retryRes.status()).toBeLessThan(300);

    await page.getByTestId('fiscal-filter-status-AUTHORIZED').click();
    const retriedCard = page
      .locator(`[data-testid="fiscal-invoice-card"][data-fiscal-id="${rejectDoc.id}"]`);
    await expect(retriedCard.getByTestId('fiscal-card-status')).toContainText(/autorizad/i);

    // --- 4. Processamento demorado (ASYNC_DELAY) + Consulta de Status não bloqueante ---
    const asyncWo = await createWorkOrderFixture(request, ownerAuth.access_token, unitId, {
      serviceName: 'Vulcanização [SIMULAR_DEMORA]',
    });
    await page.goto(`/ordens-servico/${asyncWo.workOrderId}`);
    await page.getByTestId('work-order-emit-fiscal-button').click();
    await page.getByTestId('fiscal-emit-type-NFSE').click();
    await page.getByTestId('fiscal-emit-confirm-button').click();

    await expect(page.getByTestId('fiscal-emit-processing-banner')).toBeVisible();
    await page.getByTestId('fiscal-emit-refresh-status-button').click();
    await expect(page.getByTestId('fiscal-emit-result-banner')).toBeVisible();

    // --- 5. OS CANCELED inelegível -> 409 FISCAL_WORK_ORDER_NOT_ELIGIBLE ---
    const canceledWo = await createWorkOrderFixture(request, ownerAuth.access_token, unitId, {
      status: 'OPEN',
    });
    await request.patch(`${getApiBaseUrl()}/units/${unitId}/work-orders/${canceledWo.workOrderId}/status`, {
      headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
      data: { status: 'CANCELED' },
    });
    const ineligibleRes = await request.post(
      `${getApiBaseUrl()}/units/${unitId}/fiscal/work-orders/${canceledWo.workOrderId}/emit`,
      {
        headers: { Authorization: `Bearer ${ownerAuth.access_token}`, 'X-Unit-Id': unitId },
        data: { doc_type: 'NFSE' },
      }
    );
    expect(ineligibleRes.status()).toBe(409);
    const ineligibleErr = await ineligibleRes.json();
    expect(ineligibleErr.code || ineligibleErr.detail).toMatch(/FISCAL_WORK_ORDER_NOT_ELIGIBLE/i);
  });

  test('Isolamento entre unidades e restrições estritas do perfil EMPLOYEE (sem config, sem troca de ambiente, sem cancelamento)', async ({
    page,
    request,
  }) => {
    const ownerAuth = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const empBorrachariaAuth = await loginViaAPI(
      request,
      SEED_USERS.employeeBorracharia,
      SEED_PASSWORD
    );
    const empMotosAuth = await loginViaAPI(request, SEED_USERS.employeeMotos, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerAuth.access_token);

    // Garantir fiscal ativo apenas na Borracharia e emitir 1 nota para testar RBAC de cancelamento
    await ensureUnitFiscalReadyAndEnabledViaAPI(
      request,
      ownerAuth.access_token,
      units.borracharia.id,
      '33444555'
    );
    await setModuleEnabledViaAPI(
      request,
      ownerAuth.access_token,
      units.mecanica_motos.id,
      'fiscal',
      false
    );

    const wo = await createWorkOrderFixture(request, ownerAuth.access_token, units.borracharia.id);
    const emitRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/fiscal/work-orders/${wo.workOrderId}/emit`,
      {
        headers: {
          Authorization: `Bearer ${ownerAuth.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: { doc_type: 'NFCE' },
      }
    );
    expect(emitRes.status()).toBe(201);
    const doc = (await emitRes.json()) as { id: string };

    // 1. EMPLOYEE não acessa configuração fiscal, não altera ambiente e não cancela nota na API -> 403
    const empCfgGet = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/fiscal/config`,
      { headers: { Authorization: `Bearer ${empBorrachariaAuth.access_token}` } }
    );
    expect(empCfgGet.status()).toBe(403);

    const empEnvPost = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/fiscal/config/environment`,
      {
        headers: { Authorization: `Bearer ${empBorrachariaAuth.access_token}` },
        data: {
          environment: 'PRODUCTION',
          confirm_production: true,
          confirmation_phrase: 'PRODUCAO',
        },
      }
    );
    expect(empEnvPost.status()).toBe(403);

    const empCancelPost = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/fiscal/documents/${doc.id}/cancel`,
      {
        headers: {
          Authorization: `Bearer ${empBorrachariaAuth.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
        data: { reason: 'Tentativa de cancelamento por funcionário sem permissão' },
      }
    );
    expect(empCancelPost.status()).toBe(403);

    // 2. EMPLOYEE da Mecânica de Motos não acessa rotas fiscais da Borracharia -> 403
    const crossUnitDocs = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/fiscal/documents`,
      {
        headers: {
          Authorization: `Bearer ${empMotosAuth.access_token}`,
          'X-Unit-Id': units.borracharia.id,
        },
      }
    );
    expect(crossUnitDocs.status()).toBe(403);

    // 3. EMPLOYEE na UI: bloqueado em /configuracoes/fiscal; sem Config. Fiscal e sem botão Cancelar em /notas-fiscais
    await loginViaUI(page, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    await page.goto('/configuracoes/fiscal');
    await expect(page.getByTestId('forbidden-screen')).toBeVisible();

    await page.goto('/notas-fiscais');
    await expect(page.getByTestId('fiscal-settings-shortcut')).toHaveCount(0);
    await expect(page.getByTestId('fiscal-cancel-button')).toHaveCount(0);

    // EMPLOYEE vê campos fiscais no detalhe do produto sem custo/margem
    await page.goto(`/estoque/produtos/${wo.productId}`);
    await expect(page.getByTestId('product-detail-fiscal-section')).toBeVisible();
    await expect(page.getByTestId('product-detail-financial-block')).toHaveCount(0);
  });
});
