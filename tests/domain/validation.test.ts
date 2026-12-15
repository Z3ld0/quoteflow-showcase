import { describe, expect, it } from 'vitest';
import { authInputSchema, commandSchema, detectImageType, escapeCsvCell, publicRequestSchema, quoteDraftSchema } from '../../src/lib/domain/validation';
import { dictionaries, localizeError, resolveLocale } from '../../src/lib/domain/i18n';
import { fixtureId, makePreviewData } from '../../src/lib/domain/fixtures';

describe('strict browser input contracts', () => {
  const customer = { action: 'create_customer', name: 'Fictional company', email: 'USER@sample.example', address: 'Fictional Vancouver site' };
  it('normalizes email while rejecting tenant/role/author injection', () => {
    expect(commandSchema.parse(customer).action).toBe('create_customer');
    expect(commandSchema.safeParse({ ...customer, organization_id: fixtureId(2) }).success).toBe(false);
    expect(commandSchema.safeParse({ ...customer, role: 'owner' }).success).toBe(false);
    expect(commandSchema.safeParse({ ...customer, created_by: fixtureId(20) }).success).toBe(false);
  });
  it('does not accept definitive totals, status, or active HTML in quote drafts', () => {
    const fixture = makePreviewData(new Date('2026-10-28T12:00:00Z')).quote_versions[0];
    const draft = { lines: fixture.lines, taxes: fixture.tax_config, valid_until: fixture.valid_until };
    expect(quoteDraftSchema.safeParse(draft).success).toBe(true);
    expect(quoteDraftSchema.safeParse({ ...draft, total_cents: 1 }).success).toBe(false);
    expect(quoteDraftSchema.safeParse({ ...draft, status: 'approved' }).success).toBe(false);
    expect(quoteDraftSchema.safeParse({ ...draft, scope: '<img src=x onerror=alert(1)>' }).success).toBe(false);
    expect(quoteDraftSchema.safeParse({ ...draft, deposit_requested_cents: 900000 }).success).toBe(false);
  });
  it('requires a stable idempotency key for receipts and permits no arbitrary tenant', () => {
    const request = { name: 'Fictional requester', email: 'requester@sample.example', service: 'Painting', location: 'Fictional Vancouver site', description: 'Three fictional rooms.', idempotency_key: fixtureId(99) };
    expect(publicRequestSchema.safeParse(request).success).toBe(true);
    expect(publicRequestSchema.safeParse({ ...request, tenant_id: fixtureId(2) }).success).toBe(false);
    expect(publicRequestSchema.safeParse({ ...request, website: 'spam.example' }).success).toBe(false);
    expect(publicRequestSchema.safeParse({ ...request, idempotency_key: undefined }).success).toBe(false);
  });
  it('requires six-digit MFA codes and strong reset passwords', () => {
    expect(authInputSchema.safeParse({ action: 'mfa_challenge', factor_id: fixtureId(10), code: '123456' }).success).toBe(true);
    expect(authInputSchema.safeParse({ action: 'mfa_challenge', factor_id: fixtureId(10), code: '12345' }).success).toBe(false);
    expect(authInputSchema.safeParse({ action: 'update_password', password: 'short' }).success).toBe(false);
    expect(authInputSchema.safeParse({ action: 'login', email: 'x@sample.example', password: 'a', role: 'owner' }).success).toBe(false);
  });
  it('escapes CSV formula prefixes including whitespace and embedded quotes', () => {
    expect(escapeCsvCell('=HYPERLINK("https://sample.example")')).toBe('"\'=HYPERLINK(""https://sample.example"")"');
    expect(escapeCsvCell('  +SUM(1,2)')).toBe('"\'  +SUM(1,2)"');
    expect(escapeCsvCell('Harbour, Sample')).toBe('"Harbour, Sample"');
  });
  it('recognizes supported image magic bytes and rejects disguised files', () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectImageType(new TextEncoder().encode('%PDF-1.7 disguised.jpg'))).toBeNull();
    expect(detectImageType(new TextEncoder().encode('<svg onload="alert(1)">'))).toBeNull();
  });
  it('maintains complete dictionary coverage and localizes calculation errors', () => {
    expect(Object.keys(dictionaries.es).sort()).toEqual(Object.keys(dictionaries['en-CA']).sort());
    expect(localizeError('invalid_quantity', 'es')).toContain('cantidad');
    expect(resolveLocale('es-MX')).toBe('es');
    expect(resolveLocale('en-US')).toBe('en-CA');
  });
  it('keeps cross-tenant fixtures identifiable without asserting RLS', () => {
    const fixture = makePreviewData(new Date('2026-10-28T12:00:00Z'));
    expect(fixture.organizations).toHaveLength(2);
    expect(fixture.customers).toHaveLength(4);
    expect(fixture.opportunities).toHaveLength(10);
    expect(fixture.quotes).toHaveLength(6);
    expect(fixture.quote_versions.filter((version) => version.status === 'superseded')).toHaveLength(1);
    expect(fixture.customers.every((item) => item.email.endsWith('.example'))).toBe(true);
  });
});
