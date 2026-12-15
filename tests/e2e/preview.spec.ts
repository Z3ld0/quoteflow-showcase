import { mkdir, writeFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const quoteId = '00000000-0000-4000-8000-000000000300';
const customerId = '00000000-0000-4000-8000-000000000100';
const opportunityId = '00000000-0000-4000-8000-000000000200';
const editor = `/app/quotes/${quoteId}/edit?preview=1`;
const previewRoutes = [
  '/app/today?preview=1', '/app/opportunities?preview=1', `/app/opportunities/${opportunityId}?preview=1`,
  '/app/customers?preview=1', `/app/customers/${customerId}?preview=1`, '/app/quotes?preview=1',
  `/app/quotes/${quoteId}?preview=1`, editor, '/app/catalog?preview=1', '/app/settings?preview=1',
  `/portal/quotes/${quoteId}?preview=1`,
];
async function loaded(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  if (path.startsWith('/app')) await expect(page.getByText('Read-only sample', { exact: true })).toBeVisible();
  await page.locator('.loading-state').waitFor({ state: 'hidden' });
}
async function noPageOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  expect(dimensions.document, `Page overflow on ${page.url()}`).toBeLessThanOrEqual(dimensions.viewport + 1);
}
async function settledTransitions(page: Page) {
  // A data-theme update precedes the final painted button background. Check
  // accessibility after real finite CSS transitions finish, not mid-crossfade.
  await page.evaluate(async () => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const finite = document.getAnimations().filter(animation => animation.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(finite.map(animation => animation.finished.catch(() => undefined)));
  });
}

test('public routes load without client errors or invented customer results', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const path of ['/', '/demo', '/security', '/privacy', '/case-study', '/login', '/recovery', '/invitations', '/mfa']) {
    await loaded(page, path);
    await noPageOverflow(page);
  }
  expect(errors).toEqual([]);
});

test('every required preview route renders with explicit read-only context', async ({ context }) => {
  test.setTimeout(60_000);
  for (const path of previewRoutes) {
    // Inspect each active document independently. Replacing a document while
    // Next is prefetching its links causes WebKit teardown aborts that are not
    // runtime faults in the route under inspection.
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await loaded(page, path);
      await page.waitForLoadState('networkidle');
      expect(errors, path).toEqual([]);
    } finally { await page.close(); }
  }
});

for (const width of [360, 390, 768, 1280, 1440]) {
  test(`responsive routes have no page overflow at ${width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    for (const path of ['/', '/app/today?preview=1', '/app/opportunities?preview=1', editor, '/app/customers?preview=1', '/app/settings?preview=1']) {
      await loaded(page, path);
      await noPageOverflow(page);
    }
    if (width < 768) {
      await expect(page.locator('.mobile-create')).toBeVisible();
      await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
      await expect(page.getByRole('navigation', { name: 'Workspace', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Close navigation', exact: true }).first().click();
    }
  });
}

test('theme and Spanish localization persist across reloads and cover proposal content', async ({ page }) => {
  await loaded(page, editor);
  await page.getByRole('button', { name: 'Theme: Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('combobox', { name: 'Language', exact: true }).first().selectOption('es');
  await expect(page.getByRole('heading', { name: 'Partidas', exact: true })).toBeVisible();
  await expect(page.getByText('Guardar borrador', { exact: true })).toBeVisible();
  await expect(page.getByText('Impuestos de la versión', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('textbox', { name: 'Alcance del trabajo', exact: true })).toBeVisible();
  await noPageOverflow(page);
});

test('read-only editor calculates exact totals and blocks save; recoverable errors preserve input', async ({ page }) => {
  await loaded(page, editor);
  await expect(page.locator('.summary-grand')).toContainText('$368.40');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeDisabled();
  const quantity = page.getByLabel('Quantity', { exact: true }).first();
  await quantity.fill('-1');
  await expect(page.locator('.notice-error[role="alert"]')).toContainText('quantity greater than zero');
  await expect(quantity).toHaveValue('-1');
  await quantity.fill('3');
  await expect(page.locator('.summary-grand')).toContainText('$368.40');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('$368.40');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeFocused();
});

test('opportunity filtering handles empty results and restores records', async ({ page }) => {
  await loaded(page, '/app/opportunities?preview=1');
  const search = page.getByRole('searchbox', { name: /Search opportunities/ });
  await search.fill('nonexistent-fixture-77441');
  await expect(page.getByRole('heading', { name: 'No results', exact: true })).toBeVisible();
  await search.fill('');
  await expect(page.getByText('Office refresh · west wing', { exact: true }).first()).toBeVisible();
});

test('archive confirmation retains history, blocks preview mutation and restores focus', async ({ page }, testInfo) => {
  const mutations: string[] = [];
  page.on('request', request => { if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/commands') mutations.push(request.url()); });
  await loaded(page, `/app/quotes/${quoteId}?preview=1`);
  const opener = page.getByRole('button', { name: 'Archive quote', exact: true });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Archiving hides this quote from active lists and keeps every version and its history.');
  await expect(dialog.getByRole('button', { name: 'Archive quote', exact: true })).toBeDisabled();
  await expect(dialog).toContainText('This sample is read-only.');
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  await testInfo.attach('archive-modal-axe-result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  expect(result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target) }))).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  expect(mutations).toEqual([]);
  await expect(page.getByText('Record saved.', { exact: true })).toHaveCount(0);
});

for (const theme of ['light', 'dark']) for (const path of ['/', '/app/today?preview=1', editor]) {
  test(`automated accessibility check (${theme}): ${path}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loaded(page, path);
    if (theme === 'dark') { await page.getByRole('button', { name: 'Theme: Dark', exact: true }).first().click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); }
    await settledTransitions(page);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    await testInfo.attach('axe-result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
    expect(result.violations.map(issue => ({ id: issue.id, impact: issue.impact, nodes: issue.nodes.map(node => node.target) }))).toEqual([]);
  });
}

test('keyboard reaches main content and modal keeps focus in its controls', async ({ page }, testInfo) => {
  await loaded(page, '/app/customers?preview=1');
  if (testInfo.project.name === 'webkit') {
    // Safari's default OS preference tabs through controls, skipping links.
    // Exercise semantic skip-link activation without pretending to change that preference.
    testInfo.annotations.push({ type: 'environment', description: 'WebKit controls-only native Tab preference: skip link receives explicit starting focus; physical Safari keyboard preference remains a separate check.' });
    await page.locator('.skip-link').focus();
  } else await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
  await page.getByRole('button', { name: 'New customer', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  await expect.poll(() => dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Shift+Tab');
  await expect.poll(() => dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'New customer', exact: true })).toBeFocused();
});

test('capture real labelled preview for portfolio', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Use one browser to avoid concurrent screenshot file writes.');
  await mkdir('public/portfolio', { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await loaded(page, '/app/today?preview=1');
  await noPageOverflow(page);
  await page.screenshot({ path: 'public/portfolio/desktop.png', animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await noPageOverflow(page);
  await page.screenshot({ path: 'public/portfolio/mobile.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Theme: Dark', exact: true }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({ path: 'public/portfolio/mobile-dark.png', animations: 'disabled' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await noPageOverflow(page);
  await page.screenshot({ path: 'public/portfolio/desktop-dark.png', animations: 'disabled' });
});

test('measure production preview over an emulated limited mobile network', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Chromium CDP supplies reproducible network and CPU throttling.');
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 75 * 1024, connectionType: 'cellular4g' });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const started = Date.now();
  await loaded(page, '/app/today?preview=1');
  const usableMs = Date.now() - started;
  const navigation = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    return { response_end_ms: entry.responseEnd, dom_content_loaded_ms: entry.domContentLoadedEventEnd, load_ms: entry.loadEventEnd, document_transfer_size_bytes: entry.transferSize, resource_count: resources.length, resource_transfer_size_bytes: resources.reduce((total, resource) => total + resource.transferSize, 0) };
  });
  const result = { measured_at_utc: new Date().toISOString(), target: 'Local production build /app/today?preview=1', viewport: '390×844', browser: 'Chromium', conditions: { latency_ms: 150, download_bytes_per_second: 204800, upload_bytes_per_second: 76800, cpu_slowdown: 4, cache_disabled: true }, heading_and_fixtures_visible_ms: usableMs, navigation, limitations: 'Single local desktop-emulated observation; excludes real Supabase network traffic. Not a Lighthouse score, field performance claim or physical-device measurement.' };
  await mkdir('docs/assets', { recursive: true });
  await writeFile('docs/assets/performance.json', JSON.stringify(result, null, 2) + '\n');
  await testInfo.attach('limited-mobile-network-observation', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  await noPageOverflow(page);
});
