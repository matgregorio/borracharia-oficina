import { expect, test } from '@playwright/test';

function resolveFromOrigin(targetPath: string, pageUrl: string, baseURL?: string): string {
  const origin = (baseURL || new URL(pageUrl).origin).replace(/\/$/, '');
  if (targetPath.startsWith('http')) {
    return targetPath;
  }
  return `${origin}${targetPath.startsWith('/') ? '' : '/'}${targetPath}`;
}

test.describe('Fase 1 — PWA: Manifest Instalável, Meta Tags Mobile e Service Worker', () => {
  test('Manifest webmanifest válido, ícones configurados e meta tags Android/iOS presentes', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto('/login');

    // Verificar meta tags mobile e iOS
    const viewportContent = await page
      .locator('meta[name="viewport"]')
      .getAttribute('content');
    expect(viewportContent).toContain('width=device-width');

    const appleCapable = await page
      .locator('meta[name="apple-mobile-web-app-capable"]')
      .getAttribute('content');
    expect(appleCapable).toBe('yes');

    const appleTouchIconHref = await page
      .locator('link[rel="apple-touch-icon"]')
      .getAttribute('href');
    expect(appleTouchIconHref).toBeTruthy();

    const manifestHref = await page
      .locator('link[rel="manifest"]')
      .getAttribute('href');
    expect(manifestHref).toBeTruthy();

    // Baixar e validar o JSON do manifest respeitando o baseURL ativo
    const manifestUrl = resolveFromOrigin(manifestHref!, page.url(), baseURL);

    const manifestRes = await request.get(manifestUrl);
    expect(manifestRes.status()).toBe(200);

    const manifestJson = (await manifestRes.json()) as {
      name?: string;
      short_name?: string;
      display?: string;
      start_url?: string;
      icons?: Array<{ src: string; sizes: string; type?: string; purpose?: string }>;
    };

    expect(manifestJson.name).toBeTruthy();
    expect(manifestJson.short_name).toBeTruthy();
    expect(manifestJson.display).toBe('standalone');
    expect(Array.isArray(manifestJson.icons)).toBe(true);
    expect(manifestJson.icons!.length).toBeGreaterThanOrEqual(4);
    expect(
      manifestJson.icons!.some(
        (i) => i.sizes?.includes('192x192') && i.purpose === 'any'
      )
    ).toBe(true);
    expect(
      manifestJson.icons!.some(
        (i) => i.sizes?.includes('192x192') && i.purpose === 'maskable'
      )
    ).toBe(true);
    expect(
      manifestJson.icons!.some(
        (i) => i.sizes?.includes('512x512') && i.purpose === 'any'
      )
    ).toBe(true);
    expect(
      manifestJson.icons!.some(
        (i) => i.sizes?.includes('512x512') && i.purpose === 'maskable'
      )
    ).toBe(true);
  });

  test('Service Worker suportado e registrado/disponível sem cache imutável indevido', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto('/login');

    const swSupported = await page.evaluate(() => 'serviceWorker' in navigator);
    expect(swSupported).toBe(true);

    // Aguardar registro do service worker (quando habilitado no build de produção/teste) ou verificar script sw.js
    const swUrl = resolveFromOrigin('/sw.js', page.url(), baseURL);
    const swRes = await request.get(swUrl);
    expect(swRes.status()).toBe(200);

    const cacheControl = swRes.headers()['cache-control'] || '';
    expect(cacheControl.toLowerCase()).not.toContain('immutable');

    const hasRegistration = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const regs = await navigator.serviceWorker.getRegistrations();
      if (regs.length > 0) return true;
      // Caso o registro ainda esteja em curso no load inicial
      await new Promise((r) => setTimeout(r, 1500));
      const regsAfter = await navigator.serviceWorker.getRegistrations();
      return regsAfter.length > 0;
    });
    expect(hasRegistration).toBe(true);
  });
});
