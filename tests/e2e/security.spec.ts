import { expect, test } from '@playwright/test';

test('private routes, RSC requests and APIs carry private no-store and security headers', async ({ request }) => {
  for (const path of ['/app/today', '/portal/quotes/00000000-0000-4000-8000-000000000300', '/api/session', '/api/data?resource=customers']) {
    const response = await request.get(path);
    expect(response.headers()['cache-control'], path).toContain('no-store');
    expect(response.headers()['cache-control'], path).toContain('private');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.headers()['content-security-policy']).toContain("script-src 'self' 'nonce-");
  }
  const rsc = await request.get('/app/today?_rsc=security-check', { headers: { RSC: '1' } });
  expect(rsc.headers()['cache-control']).toContain('no-store');
});

test('CSRF and invalid content type are denied before backend operations', async ({ request }) => {
  const crossOrigin = await request.post('/api/commands', { headers: { Origin: 'https://attacker.example' }, data: { action: 'reset_demo' } });
  expect(crossOrigin.status()).toBe(403);
  expect(await crossOrigin.json()).toMatchObject({ error: { code: 'CSRF' } });
  const noOrigin = await request.post('/api/commands', { data: { action: 'reset_demo' } });
  expect(noOrigin.status()).toBe(403);
  const wrongType = await request.post('/api/commands', { headers: { Origin: 'http://127.0.0.1:3000', 'Content-Type': 'text/plain' }, data: 'action=reset_demo' });
  expect(wrongType.status()).toBe(415);
});

test('missing backend is explicit and cannot claim a successful demo or save', async ({ page, request }) => {
  const state = await (await request.get('/api/session')).json();
  test.skip(state.configured, 'This configuration-state test applies only while Supabase is absent.');
  await page.goto('/demo');
  await expect(page.getByRole('button', { name: 'Start demo', exact: true })).toBeDisabled();
  await expect(page.getByText(/Supabase is not configured for this environment/)).toBeVisible();
  const mutation = await request.post('/api/commands', { headers: { Origin: 'http://127.0.0.1:3000' }, data: { action: 'reset_demo' } });
  expect(mutation.status()).toBe(503);
  expect(await mutation.json()).toMatchObject({ error: { code: 'SETUP_REQUIRED' } });
  await page.goto('/app/today');
  await expect(page.getByRole('heading', { name: 'Backend configuration required', exact: true })).toBeVisible();
});

test('service worker stores public assets and excludes private pages, APIs, PDF and photos', async ({ page, request }) => {
  const worker = await (await request.get('/sw.js')).text();
  expect(worker).not.toContain('cache.addAll(["/app');
  await page.goto('/app/today?preview=1');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.evaluate(async () => {
    await fetch('/api/session', { cache: 'no-store' });
    await fetch('/api/quotes/00000000-0000-4000-8000-000000000300/pdf', { cache: 'no-store' });
    await fetch('/api/attachments/00000000-0000-4000-8000-000000000999', { cache: 'no-store' });
  });
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const urls: string[] = [];
    for (const name of names) for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
    return urls;
  });
  expect(cached).toContain('/offline.html');
  expect(cached.filter(path => /^\/(app|portal|api|auth)(\/|$)/.test(path))).toEqual([]);
});

test('offline UI disables confirmations and shows a clear connection state', async ({ page, context }) => {
  await page.goto('/app/quotes/00000000-0000-4000-8000-000000000300/edit?preview=1');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeVisible();
  await context.setOffline(true);
  await expect(page.locator('.offline-banner[role="alert"]')).toContainText('You are offline');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeDisabled();
  await context.setOffline(false);
});

test('PWA manifest supplies standalone mode and valid install icons', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/app/today');
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
});
