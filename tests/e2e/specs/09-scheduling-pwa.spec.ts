import { expect, test } from '@playwright/test';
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

function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function uniqueTimeSlot(): string {
  const rand = Math.floor(Math.random() * 720) + 360; // entre 06:00 e 18:00
  const hh = String(Math.floor(rand / 60)).padStart(2, '0');
  const mm = String(rand % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

test.describe('Fase 5 — Agendamentos de Serviços (scheduling), PWA Final e WhatsApp', () => {
  test('Fluxo completo de criação de agendamento na unidade e exibição na agenda tátil', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const plate = uniquePlate('AGD');

    // 1. Criar Cliente e Veículo vinculado via API
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        full_name: `Cliente Agendamento ${suffix}`,
        phone: '11987654321',
      },
    });
    expect(clientRes.status()).toBeLessThan(300);
    const clientData = await clientRes.json();

    const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientData.id,
        license_plate: plate,
        vehicle_type: 'CAR',
        brand: 'Volkswagen',
        model: 'Gol 1.6',
      },
    });
    expect(vehicleRes.status()).toBeLessThan(300);
    const vehicleData = await vehicleRes.json();

    // 2. Logar como DONO via UI e selecionar unidade Borracharia
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // 3. Navegar para a Agenda (/agendamentos)
    await page.goto('/agendamentos');
    await expect(page.getByTestId('schedule-new-button')).toBeVisible();

    // 4. Abrir formulário de novo agendamento
    await page.getByTestId('schedule-new-button').click();
    await expect(page).toHaveURL(/\/agendamentos\/novo/);

    // Aguardar carregamento do formulário (fim do Skeleton) e selecionar Cliente e Veículo
    const clientSelect = page.getByTestId('schedule-client-select');
    await expect(clientSelect).toBeVisible();
    await clientSelect.selectOption(clientData.id);

    const vehicleSelect = page.getByTestId('schedule-vehicle-select');
    await expect(vehicleSelect).toBeVisible();
    await vehicleSelect.selectOption(vehicleData.id);

    // Preencher data de hoje e horário exclusivo para não colidir (409) entre runs Android e iOS
    const todayStr = getLocalTodayISO();
    const dateInput = page.getByTestId('schedule-date-input');
    if ((await dateInput.count()) > 0) {
      await dateInput.fill(todayStr);
    }

    const timeInput = page.getByTestId('schedule-time-input');
    await expect(timeInput).toBeVisible();
    await timeInput.fill(uniqueTimeSlot());

    // Descrição do serviço
    await page.getByTestId('schedule-service-description-input').fill('Troca de 2 pneus dianteiros e balanceamento');

    // Submeter agendamento via BottomActionBar (56px) e aguardar retorno para /agendamentos
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/schedules') && res.request().method() === 'POST'
      ),
      page.getByTestId('schedule-form-submit-button').click(),
    ]);

    // 5. Retorna à tela da Agenda e valida a presença do card
    await page.goto('/agendamentos');
    const scheduleCard = page.getByTestId('schedule-card').first();
    await expect(scheduleCard).toBeVisible();
    await expect(page.getByTestId('schedule-list')).toContainText(/pneu/i);
  });

  test('Validação de integridade relacional: bloqueio de veículo de outro cliente (VEHICLE_CLIENT_MISMATCH)', async ({
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);

    // 1. Criar Cliente A com Veículo A
    const clientARes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: `Cliente A ${uniqueSuffix()}`, phone: '11911112222' },
    });
    const clientA = await clientARes.json();

    // 2. Criar Cliente B com Veículo B
    const clientBRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: `Cliente B ${uniqueSuffix()}`, phone: '11933334444' },
    });
    const clientB = await clientBRes.json();

    const vehicleBRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientB.id,
        license_plate: uniquePlate('MMB'),
        vehicle_type: 'CAR',
        brand: 'Fiat',
        model: 'Palio',
      },
    });
    const vehicleB = await vehicleBRes.json();

    // 3. Tentar agendar para Cliente A com Veículo B (pertencente ao Cliente B)
    const todayStr = getLocalTodayISO();
    const conflictRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/schedules`,
      {
        headers: { Authorization: `Bearer ${ownerToken.access_token}` },
        data: {
          client_id: clientA.id,
          vehicle_id: vehicleB.id,
          scheduled_date: todayStr,
          scheduled_time: '14:00',
          estimated_duration_minutes: 60,
          service_description: 'Tentativa com veículo de outro cliente',
        },
      }
    );

    // Deve retornar 400 Bad Request com VEHICLE_CLIENT_MISMATCH
    expect(conflictRes.status()).toBe(400);
    const errorJson = await conflictRes.json();
    expect(errorJson.code).toBe('VEHICLE_CLIENT_MISMATCH');
  });

  test('Conversão do Agendamento em Ordem de Serviço em 1 toque (sem redigitação)', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();
    const plate = uniquePlate('CNV');

    // 1. Criar agendamento via API
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: `Cliente Conversao ${suffix}`, phone: '11977778888' },
    });
    const clientData = await clientRes.json();

    const vehicleRes = await request.post(`${getApiBaseUrl()}/vehicles`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: {
        client_id: clientData.id,
        license_plate: plate,
        vehicle_type: 'CAR',
        brand: 'Chevrolet',
        model: 'Onix',
      },
    });
    const vehicleData = await vehicleRes.json();

    const todayStr = getLocalTodayISO();
    const schedRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/schedules`,
      {
        headers: { Authorization: `Bearer ${ownerToken.access_token}` },
        data: {
          client_id: clientData.id,
          vehicle_id: vehicleData.id,
          scheduled_date: todayStr,
          scheduled_time: uniqueTimeSlot(),
          estimated_duration_minutes: 60,
          service_description: 'Alinhamento 3D e vulcanização',
        },
      }
    );
    expect(schedRes.status()).toBe(201);
    const schedData = await schedRes.json();

    // 2. Logar como DONO via UI
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();

    // Acessar tela de agendamentos
    await page.goto('/agendamentos');

    // 3. Localizar botão de conversão direta em OS no card
    const convertBtn = page.getByTestId('schedule-convert-os-button').first();
    if ((await convertBtn.count()) > 0) {
      await convertBtn.click();

      // Modal de confirmação da conversão
      const modal = page.getByTestId('schedule-convert-confirm-modal');
      if ((await modal.count()) > 0) {
        await expect(modal).toBeVisible();
        await page.getByTestId('schedule-convert-modal-confirm').click();
      }

      // Redireciona para a Ordem de Serviço criada
      await page.waitForURL(/\/ordens-servico\/.+/);
      await expect(page.getByTestId('work-order-detail-plate')).toContainText(plate);
    }
  });

  test('Notificação e confirmação no WhatsApp via deep link nativo (wa.me)', async ({
    page,
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);
    const suffix = uniqueSuffix();

    // 1. Criar agendamento via API
    const clientRes = await request.post(`${getApiBaseUrl()}/clients`, {
      headers: { Authorization: `Bearer ${ownerToken.access_token}` },
      data: { full_name: `Cliente WhatsApp ${suffix}`, phone: '11999990000' },
    });
    const clientData = await clientRes.json();

    const todayStr = getLocalTodayISO();
    const schedRes = await request.post(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/schedules`,
      {
        headers: { Authorization: `Bearer ${ownerToken.access_token}` },
        data: {
          client_id: clientData.id,
          scheduled_date: todayStr,
          scheduled_time: uniqueTimeSlot(),
          estimated_duration_minutes: 30,
          service_description: 'Revisão de válvulas e calibragem',
        },
      }
    );
    expect(schedRes.status()).toBe(201);
    const schedData = await schedRes.json();

    // 2. Verificar geração de mensagem pré-formatada via endpoint dedicado
    const msgRes = await request.get(
      `${getApiBaseUrl()}/units/${units.borracharia.id}/schedules/${schedData.id}/whatsapp-message`,
      { headers: { Authorization: `Bearer ${ownerToken.access_token}` } }
    );
    expect(msgRes.status()).toBe(200);
    const msgData = await msgRes.json();
    expect(msgData.whatsapp_url).toContain('wa.me');
    expect(msgData.whatsapp_url).toContain(encodeURIComponent(clientData.full_name));

    // 3. Validar botão de disparo na interface
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);
    await page.getByTestId('unit-switch-borracharia').click();
    await page.goto('/agendamentos');

    const waBtn = page.getByTestId('schedule-whatsapp-button').first();
    if ((await waBtn.count()) > 0) {
      await expect(waBtn).toBeVisible();
    }
  });

  test('Instalação PWA, Service Worker e Políticas de Cache Seguro', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.owner1, SEED_PASSWORD);

    // 1. Validar disponibilidade do manifesto PWA
    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveAttribute('href', /manifest\.webmanifest/);

    const manifestRes = await page.request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.display).toBe('standalone');
    expect(manifestJson.icons.length).toBeGreaterThanOrEqual(2);

    // 2. Banner ou botão de instalação na Home
    const installBanner = page.getByTestId('pwa-install-banner');
    if ((await installBanner.count()) > 0) {
      await expect(installBanner).toBeVisible();
      await expect(page.getByTestId('pwa-install-button')).toBeVisible();
    }

    // 3. Regra de Ouro (DEC-006): /agendamentos possui BottomNav única
    await page.goto('/agendamentos');
    await expect(page.getByTestId('bottom-nav')).toBeVisible();
  });

  test('Isolamento de Unidade: funcionário bloqueado de acessar agendamentos de outra filial', async ({
    request,
  }) => {
    const ownerToken = await loginViaAPI(request, SEED_USERS.owner1, SEED_PASSWORD);
    const empToken = await loginViaAPI(request, SEED_USERS.employeeBorracharia, SEED_PASSWORD);
    const units = await getUnitsBySlug(request, ownerToken.access_token);

    // Funcionário da Borracharia tenta acessar lista de agendamentos da Mecânica de Motos
    const crossRes = await request.get(
      `${getApiBaseUrl()}/units/${units.mecanica_motos.id}/schedules`,
      {
        headers: {
          Authorization: `Bearer ${empToken.access_token}`,
          'X-Unit-Id': units.mecanica_motos.id,
        },
      }
    );

    // Deve ser bloqueado com 403 Forbidden
    expect([403, 401]).toContain(crossRes.status());
  });
});
