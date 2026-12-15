import { z } from 'zod';
import { isOperationalDate, isInstant, isValidTimeZone } from './dates';
import { calculateQuote, MAX_MONEY_CENTS, quantityThousandths } from './money';

export const uuidSchema = z.string().uuid();
export const plainTextSchema = (max = 2000) => z.string().trim().max(max).refine((value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value) && !/<\s*\/?\s*[a-z!]/i.test(value), { message: 'invalid_input' });
export const requiredTextSchema = (max = 200) => plainTextSchema(max).min(1, 'required');
export const moneySchema = z.number().int().min(0).max(MAX_MONEY_CENTS);
export const dateSchema = z.string().refine(isOperationalDate, { message: 'invalid_input' });
export const instantSchema = z.string().refine(isInstant, { message: 'invalid_input' });
export const localeSchema = z.enum(['en-CA', 'es']);
export const taxSchema = z.object({ name: requiredTextSchema(80), rate_bps: z.number().int().min(0).max(10_000) }).strict();
export const discountTypeSchema = z.enum(['none', 'fixed', 'percentage']);
export const quoteLineSchema = z.object({
  id: uuidSchema.optional(),
  description: requiredTextSchema(300),
  quantity: z.string().refine((value) => { try { quantityThousandths(value); return true; } catch { return false; } }, { message: 'invalid_quantity' }),
  unit: requiredTextSchema(30),
  unit_price_cents: moneySchema,
  discount_type: discountTypeSchema.default('none'),
  discount_value: moneySchema.default(0),
}).strict();
export const quoteDraftSchema = z.object({
  lines: z.array(quoteLineSchema).min(1).max(100),
  discount_type: discountTypeSchema.default('none'),
  discount_value: moneySchema.default(0),
  taxes: z.array(taxSchema).max(5).default([]),
  scope: plainTextSchema(12_000).default(''),
  exclusions: plainTextSchema(8000).default(''),
  terms: plainTextSchema(8000).default(''),
  valid_until: dateSchema,
  locale: localeSchema.default('en-CA'),
  deposit_requested_cents: moneySchema.default(0),
}).strict().superRefine((value, ctx) => {
  try {
    const total = calculateQuote(value).total_cents;
    if (value.deposit_requested_cents > total) ctx.addIssue({ code: 'custom', message: 'invalid_money', path: ['deposit_requested_cents'] });
  } catch (error) {
    ctx.addIssue({ code: 'custom', message: error instanceof Error ? error.message : 'invalid_input', path: ['lines'] });
  }
});
const customerFields = {
  name: requiredTextSchema(150),
  email: z.string().trim().toLowerCase().email().max(254),
  contact_name: plainTextSchema(150).default(''),
  phone: plainTextSchema(40).default(''),
  address: plainTextSchema(250).default(''),
};
const opportunityFields = {
  customer_id: uuidSchema,
  title: requiredTextSchema(160),
  service: requiredTextSchema(80),
  location: requiredTextSchema(250),
  description: requiredTextSchema(8000),
  source: z.enum(['website', 'phone', 'email', 'referral', 'other']).default('other'),
  desired_date: dateSchema.nullable().optional(),
  assignee_id: uuidSchema.nullable().optional(),
};
const id = { id: uuidSchema };
const expected = { expected_version: z.number().int().min(1) };

/** Browser mutation allowlist. Tenant/author/final totals are never accepted. */
export const commandSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create_customer'), ...customerFields }).strict(),
  z.object({ action: z.literal('update_customer'), ...id, ...expected, ...customerFields }).strict(),
  z.object({ action: z.literal('create_opportunity'), ...opportunityFields }).strict(),
  z.object({ action: z.literal('update_opportunity'), ...id, ...expected, customer_id: uuidSchema.optional(), title: requiredTextSchema(160).optional(), description: plainTextSchema(8000).optional(), service: requiredTextSchema(80).optional(), location: requiredTextSchema(250).optional(), source: z.enum(['website', 'phone', 'email', 'referral', 'other']).optional(), status: z.enum(['new', 'qualified', 'visit', 'quote', 'won', 'lost']).optional(), assignee_id: uuidSchema.nullable().optional(), desired_date: dateSchema.nullable().optional(), loss_reason: plainTextSchema(1000).optional() }).strict(),
  z.object({ action: z.literal('add_note'), opportunity_id: uuidSchema, body: requiredTextSchema(4000), visibility: z.enum(['internal', 'customer']).default('internal') }).strict(),
  z.object({ action: z.literal('schedule_visit'), opportunity_id: uuidSchema, scheduled_at: instantSchema, assignee_id: uuidSchema.nullable().optional(), notes: plainTextSchema(2000).default('') }).strict(),
  z.object({ action: z.literal('create_quote'), opportunity_id: uuidSchema, title: requiredTextSchema(200).optional() }).strict(),
  z.object({ action: z.literal('save_quote'), ...id, ...expected, ...quoteDraftSchema.shape }).strict().superRefine((value, ctx) => {
    const parsed = quoteDraftSchema.safeParse(Object.fromEntries(Object.entries(value).filter(([key]) => !['action', 'id', 'expected_version'].includes(key))));
    if (!parsed.success) for (const issue of parsed.error.issues) ctx.addIssue({ ...issue, code: 'custom', message: issue.message });
  }),
  z.object({ action: z.literal('send_quote'), ...id, version_id: uuidSchema.optional(), ...expected, delivery_mode: z.enum(['manual', 'simulated']), manual_reference: plainTextSchema(1000).default(''), idempotency_key: uuidSchema }).strict(),
  z.object({ action: z.literal('review_discount'), ...id, version_id: uuidSchema, ...expected }).strict(),
  z.object({ action: z.literal('decide_quote'), ...id, version_id: uuidSchema, decision: z.enum(['approved', 'rejected', 'changes_requested']), comment: plainTextSchema(4000).default(''), confirmation: plainTextSchema(1000).default(''), idempotency_key: uuidSchema }).strict(),
  z.object({ action: z.literal('convert_job'), ...id, idempotency_key: uuidSchema }).strict(),
  z.object({ action: z.literal('archive_quote'), ...id }).strict(),
  z.object({ action: z.literal('record_payment'), quote_id: uuidSchema, amount_cents: moneySchema.refine((value) => value > 0, 'invalid_money'), reference: requiredTextSchema(200), idempotency_key: uuidSchema }).strict(),
  z.object({ action: z.literal('create_follow_up'), opportunity_id: uuidSchema, quote_id: uuidSchema.optional(), title: requiredTextSchema(250), due_at: instantSchema, assignee_id: uuidSchema.nullable().optional() }).strict(),
  z.object({ action: z.literal('complete_follow_up'), ...id, expected_version: z.number().int().min(1).optional() }).strict(),
  z.object({ action: z.literal('save_catalog_item'), id: uuidSchema.optional(), expected_version: z.number().int().min(1).optional(), name: requiredTextSchema(200), description: plainTextSchema(2000).default(''), category: z.enum(['service', 'material']).default('service'), unit: requiredTextSchema(30), unit_price_cents: moneySchema, active: z.boolean().default(true) }).strict(),
  z.object({ action: z.literal('save_settings'), expected_version: z.number().int().min(1), name: requiredTextSchema(120), timezone: z.string().refine(isValidTimeZone), locale: localeSchema, tax_config: z.array(taxSchema).max(5), discount_limit_bps: z.number().int().min(0).max(10_000), coverage_area: plainTextSchema(500), services: z.array(requiredTextSchema(80)).max(20), published: z.boolean(), retention_days: z.number().int().min(30).max(3650).optional() }).strict(),
  z.object({ action: z.literal('invite_member'), email: z.string().trim().toLowerCase().email().max(254), role: z.enum(['coordinator', 'estimator', 'customer']), customer_id: uuidSchema.optional() }).strict(),
  z.object({ action: z.literal('revoke_member'), ...id }).strict(),
  z.object({ action: z.literal('accept_invitation'), token: z.string().regex(/^[a-zA-Z0-9_-]{32,200}$/) }).strict(),
  z.object({ action: z.literal('reset_demo') }).strict(),
]);
export type CommandInput = z.infer<typeof commandSchema>;

export const publicRequestSchema = z.object({
  name: requiredTextSchema(150),
  contact_name: plainTextSchema(150).default(''),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: plainTextSchema(40).default(''),
  service: requiredTextSchema(80),
  location: requiredTextSchema(250),
  description: requiredTextSchema(4000),
  desired_date: dateSchema.nullable().optional(),
  idempotency_key: uuidSchema,
  website: z.literal('').default(''),
}).strict();
export const businessSlugSchema = z.string().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const authInputSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(128) }).strict(),
  z.object({ action: z.literal('signup'), email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(12).max(128) }).strict(),
  z.object({ action: z.literal('recover'), email: z.string().trim().toLowerCase().email().max(254) }).strict(),
  z.object({ action: z.literal('update_password'), password: z.string().min(12).max(128) }).strict(),
  z.object({ action: z.literal('logout') }).strict(),
  z.object({ action: z.literal('mfa_enroll') }).strict(),
  z.object({ action: z.literal('mfa_list') }).strict(),
  z.object({ action: z.literal('mfa_challenge'), factor_id: uuidSchema, code: z.string().regex(/^\d{6}$/) }).strict(),
  z.object({ action: z.literal('mfa_unenroll'), factor_id: uuidSchema, code: z.string().regex(/^\d{6}$/) }).strict(),
]);
/** Escape spreadsheet formula prefixes on exports, including leading whitespace. */
export function escapeCsvCell(value: string): string {
  const safe = /^[\s\uFEFF]*[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
export const allowedUploadTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 20_000_000;
export function detectImageType(bytes: Uint8Array): (typeof allowedUploadTypes)[number] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)) return 'image/png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
