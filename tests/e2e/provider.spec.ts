import { expect, test, type Page } from '@playwright/test';

// Provider traces may record Cookie/Auth headers. Keep them out of artifacts.
test.use({ trace: 'off' });

interface ProviderSession { user: { id: string }; organization: { id: string; slug: string; services: string[] }; membership: { role: string } }
interface ProviderQuote { id: string; current_version: { id: string; status: string; total_cents: number; subtotal_cents: number; discount_cents: number; net_cents: number; tax_cents: number }; payments: { amount_cents: number }[] }
async function read<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(path);
  expect(response.status(), path).toBe(200);
  return response.json() as Promise<T>;
}
async function startDemo(page: Page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Start demo', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/today$/);
  await expect(page.getByRole('combobox', { name: 'Demo perspective', exact: true })).toBeVisible();
  return read<ProviderSession>(page, '/api/session');
}

// This suite deliberately uses the real Supabase-backed BFF, never route mocks.
// Enable only against the dedicated disposable demo project after provisioning.
test.describe('real-provider demo isolation', () => {
  test.skip(process.env.QF_E2E_PROVIDER_ENABLED !== '1', 'Dedicated Supabase Auth/Storage demo environment is not configured. SQL tests and visual fixtures do not establish provider behavior.');

  test('separate authenticated visitors cannot read or reset each other’s workspace', async ({ browser }) => {
    const first = await browser.newContext();
    const second = await browser.newContext();
    const pages = [await first.newPage(), await second.newPage()];
    for (const page of pages) {
      await page.goto('http://127.0.0.1:3000/demo');
      await page.getByRole('button', { name: 'Start demo', exact: true }).click();
      await expect(page).toHaveURL(/\/app\/today/);
      await expect(page.getByText('Demo — fictional data', { exact: true }).first()).toBeVisible();
    }
    const own = await (await first.request.get('http://127.0.0.1:3000/api/data?resource=customers')).json();
    expect(own.data.length).toBeGreaterThan(0);
    const other = await second.request.get(`http://127.0.0.1:3000/api/data/customers/${own.data[0].id}`);
    expect([403, 404]).toContain(other.status());
    const before = await (await first.request.get('http://127.0.0.1:3000/api/session')).json();
    const attempted = await second.request.post('http://127.0.0.1:3000/api/commands', { headers: { Origin: 'http://127.0.0.1:3000' }, data: { action: 'reset_demo', organization_id: before.organization.id } });
    expect(attempted.status()).toBe(422);
    const after = await first.request.get('http://127.0.0.1:3000/api/data?resource=customers');
    expect(after.ok()).toBe(true);
    expect((await after.json()).data.map((row: { id: string }) => row.id)).toEqual(own.data.map((row: { id: string }) => row.id));
    await first.close(); await second.close();
  });

  for (const width of [1440, 390]) test(`real UI request → exact quote → customer approval → manual deposit at ${width}px`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const owner = await startDemo(page);
    const customers = await read<{ data: { id: string; email: string; name: string }[] }>(page, '/api/data?resource=customers');
    const customer = customers.data.find(item => item.email === 'jordan@harbour.example');
    expect(customer, 'The demo seed must expose its synthetic customer actor recipient.').toBeDefined();
    const company = `Fictional E2E ${width} ${Date.now()}`;

    await test.step('public form records one real receipt for the published demo business', async () => {
      await page.goto(`/request-quote/${owner.organization.slug}`);
      await page.getByRole('textbox', { name: 'Company name', exact: true }).fill(company);
      await page.getByRole('textbox', { name: 'Contact name', exact: true }).fill('Jordan Example');
      await page.getByRole('textbox', { name: 'Email', exact: true }).fill(customer!.email);
      await page.getByRole('textbox', { name: 'Phone', exact: true }).fill('');
      await page.getByRole('combobox', { name: 'Service', exact: true }).selectOption(owner.organization.services[0]);
      await page.getByRole('textbox', { name: 'Approximate location', exact: true }).fill('Fictional Vancouver office');
      await page.getByRole('textbox', { name: 'Description', exact: true }).fill('Fictional request for preparation and painting of three example rooms.');
      await page.getByRole('button', { name: 'Request a quote', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Your request was received.', exact: true })).toBeVisible();
      await expect(page.locator('.receipt-state strong')).toContainText(/^REQ-/);
    });
    const opportunities = await read<{ data: { id: string; customer_id: string }[] }>(page, `/api/data?resource=opportunities&search=${encodeURIComponent(company)}`);
    expect(opportunities.data).toHaveLength(1);
    expect(opportunities.data[0].customer_id).toBe(customer!.id);
    await page.goto(`/app/opportunities/${opportunities.data[0].id}`);
    await page.getByRole('button', { name: 'Create quote', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Create quote', exact: true }).click();
    await expect(page).toHaveURL(/\/app\/quotes\/[0-9a-f-]{36}\/edit$/);
    const quoteId = page.url().match(/\/quotes\/([0-9a-f-]{36})\//)?.[1];
    expect(quoteId).toBeDefined();

    await test.step('editor saves the authoritative required CAD 368.40 example', async () => {
      await page.getByRole('textbox', { name: 'Item description', exact: true }).fill('Fictional three-room preparation');
      await page.getByRole('textbox', { name: 'Quantity', exact: true }).fill('3');
      await page.getByRole('textbox', { name: 'Unit', exact: true }).fill('room');
      await page.getByRole('textbox', { name: 'Unit price (CAD)', exact: true }).fill('129.95');
      await page.getByRole('combobox', { name: 'Global discount', exact: true }).selectOption('percentage');
      await page.locator('.editor-summary').getByRole('textbox', { name: '%', exact: true }).first().fill('10.00');
      await page.locator('.tax-row').getByRole('textbox', { name: '%', exact: true }).fill('5.00');
      await page.getByRole('textbox', { name: 'Deposit requested · CAD', exact: true }).fill('100.00');
      await expect(page.locator('.summary-grand')).toContainText('$368.40');
      await page.getByRole('button', { name: 'Save draft', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/app/quotes/${quoteId}$`));
      const stored = (await read<{ data: ProviderQuote }>(page, `/api/data/quotes/${quoteId}`)).data;
      expect(stored.current_version).toMatchObject({ subtotal_cents: 38985, discount_cents: 3899, net_cents: 35086, tax_cents: 1754, total_cents: 36840 });
      const pdf = await page.request.get(`/api/quotes/${quoteId}/pdf`);
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()['content-type']).toContain('application/pdf');
      expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
    });
    await page.getByRole('button', { name: 'Simulate delivery', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Simulate delivery', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('.quote-toolbar .badge')).toHaveText('Sent');

    await test.step('a distinct authenticated customer approves the current version', async () => {
      await page.getByRole('combobox', { name: 'Demo perspective', exact: true }).selectOption('customer');
      await expect(page).toHaveURL(/\/portal\/quotes\/[0-9a-f-]{36}$/);
      const actor = await read<ProviderSession>(page, '/api/session');
      expect(actor.user.id).not.toBe(owner.user.id);
      expect(actor.membership.role).toBe('customer');
      await page.goto(`/portal/quotes/${quoteId}`);
      await expect(page.locator('.grand-total')).toContainText('$368.40');
      await page.getByRole('button', { name: 'Approve proposal', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('checkbox').check();
      await dialog.getByRole('textbox', { name: 'Comment', exact: true }).fill('Fictional authenticated customer approval.');
      await dialog.getByRole('button', { name: 'Approve proposal', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect.poll(async () => (await read<{ data: ProviderQuote }>(page, `/api/data/quotes/${quoteId}`)).data.current_version.status).toBe('approved');
      const denied = await page.request.post('/api/commands', { headers: { Origin: new URL(page.url()).origin }, data: { action: 'record_payment', quote_id: quoteId, amount_cents: 10000, reference: 'Customer cannot mark funds received', idempotency_key: crypto.randomUUID() } });
      expect(denied.status()).toBe(403);
    });
    await test.step('the owner records a manual deposit without a charge integration', async () => {
      await page.getByRole('combobox', { name: 'Demo perspective', exact: true }).selectOption('owner');
      await expect(page).toHaveURL(new RegExp(`/app/(?:today|quotes/${quoteId})$`));
      await page.goto(`/app/quotes/${quoteId}`);
      await page.getByRole('button', { name: 'Convert to job', exact: true }).click();
      await expect(page.getByText('Record saved.', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Record deposit', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox', { name: 'Amount · CAD', exact: true }).fill('100.00');
      await dialog.getByRole('textbox', { name: 'Payment reference', exact: true }).fill('Fictional manual receipt — no charge');
      await dialog.getByRole('button', { name: 'Record deposit', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page.locator('.payment-detail')).toContainText('$100.00');
      const stored = (await read<{ data: ProviderQuote }>(page, `/api/data/quotes/${quoteId}`)).data;
      expect(stored.current_version.total_cents).toBe(36840);
      expect(stored.payments.reduce((sum, record) => sum + record.amount_cents, 0)).toBe(10000);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
  });

  test('provider cookies remain HttpOnly and logout clears two tabs and denies new reads', async ({ page, context }) => {
    test.setTimeout(90_000);
    await startDemo(page);
    const sessionCookies = (await context.cookies()).filter(cookie => cookie.name.startsWith('sb-') || /^qf-demo-.*-auth/.test(cookie.name));
    expect(sessionCookies.length).toBeGreaterThan(0);
    for (const cookie of sessionCookies) {
      expect(cookie.httpOnly, `HttpOnly ${cookie.name}`).toBe(true);
      expect(cookie.sameSite, `SameSite ${cookie.name}`).toBe('Lax');
    }
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/sb-|qf-demo-.*-auth/);
    const other = await context.newPage(); await other.goto('/app/today');
    await expect(other.getByRole('heading', { level: 1 })).toBeVisible();
    const sessions = await Promise.all([read<ProviderSession>(page, '/api/session'), read<ProviderSession>(other, '/api/session')]);
    expect(sessions[0].user.id).toBe(sessions[1].user.id);
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(other).toHaveURL(/\/login$/);
    expect((await context.cookies()).filter(cookie => cookie.name.startsWith('sb-') || /^qf-demo-.*-auth/.test(cookie.name))).toHaveLength(0);
    const denied = await page.request.get('/api/data?resource=customers');
    expect(denied.status()).toBe(401);
    await other.close();
  });
});
