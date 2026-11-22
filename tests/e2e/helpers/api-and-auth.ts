import { APIRequestContext, expect, Page } from '@playwright/test';

export const SEED_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'Borracharia@2026';
export const FALLBACK_SEED_PASSWORD = 'TestSeed@123';

export const SEED_USERS = {
  owner1: 'dono1',
  owner2: 'dono2',
  employeeBorracharia: 'func_borracharia',
  employeeMotos: 'func_motos',
} as const;

export function getApiBaseUrl(): string {
  if (process.env.API_URL) {
    return process.env.API_URL.replace(/\/$/, '');
  }
  const base = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
  return `${base}/api/v1`;
}

export function uniqueSuffix(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const time = Date.now().toString().slice(-4);
  return `${time}${rand}`;
}

export function uniquePlate(prefix = 'TST'): string {
  const digits = Math.floor(100 + Math.random() * 900);
  const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const lastTwo = Math.floor(10 + Math.random() * 90);
  return `${prefix.slice(0, 3).toUpperCase()}${digits.toString()[0]}${letter}${lastTwo}`;
}

export interface TokenPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: string;
    username: string;
    full_name: string;
    role: 'OWNER' | 'EMPLOYEE';
    unit_id: string | null;
    is_active: boolean;
  };
}

export interface UnitDto {
  id: string;
  slug: 'borracharia' | 'mecanica_motos';
  name: string;
  is_active: boolean;
}

export async function loginViaAPI(
  request: APIRequestContext,
  username: string = SEED_USERS.owner1,
  password: string = SEED_PASSWORD
): Promise<TokenPayload> {
  let res = await request.post(`${getApiBaseUrl()}/auth/login`, {
    data: { username, password },
  });
  if (res.status() === 401 && password === SEED_PASSWORD) {
    res = await request.post(`${getApiBaseUrl()}/auth/login`, {
      data: { username, password: FALLBACK_SEED_PASSWORD },
    });
  }
  expect(res.status(), `Login via API falhou para ${username}`).toBe(200);
  return (await res.json()) as TokenPayload;
}

export async function getUnitsBySlug(
  request: APIRequestContext,
  accessToken: string
): Promise<Record<'borracharia' | 'mecanica_motos', UnitDto>> {
  const res = await request.get(`${getApiBaseUrl()}/units`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(res.status()).toBe(200);
  const units = (await res.json()) as UnitDto[];
  const borracharia = units.find((u) => u.slug === 'borracharia');
  const mecanica_motos = units.find((u) => u.slug === 'mecanica_motos');
  if (!borracharia || !mecanica_motos) {
    throw new Error('Unidades borracharia e mecanica_motos não encontradas no seed.');
  }
  return { borracharia, mecanica_motos };
}

export async function setModuleEnabledViaAPI(
  request: APIRequestContext,
  accessToken: string,
  unitId: string,
  moduleCode: string,
  isEnabled: boolean
): Promise<void> {
  const res = await request.patch(
    `${getApiBaseUrl()}/units/${unitId}/modules/${moduleCode}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      data: { is_enabled: isEnabled },
    }
  );
  expect([200, 409]).toContain(res.status());
}

export async function loginViaUI(
  page: Page,
  username: string = SEED_USERS.owner1,
  password: string = SEED_PASSWORD
): Promise<void> {
  await page.goto('/login');
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.goto('/login');
  await expect(page.getByTestId('login-username-input')).toBeVisible();
  await page.getByTestId('login-username-input').fill(username);
  await page.getByTestId('login-password-input').fill(password);

  const loginResponsePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
  );
  await page.getByTestId('login-submit-button').click();
  const loginRes = await loginResponsePromise;

  if (loginRes.status() === 401 && password === SEED_PASSWORD) {
    await page.getByTestId('login-password-input').fill(FALLBACK_SEED_PASSWORD);
    await page.getByTestId('login-submit-button').click();
  }

  await expect(page.getByTestId('app-header')).toBeVisible();
}
