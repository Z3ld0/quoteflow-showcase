import type { DiscountType, Locale, QuoteLineInput, TaxInput, TaxSnapshot } from './types';

/** Limits are shared with the SQL calculator. Money is always integer CAD cents. */
export const MAX_MONEY_CENTS = 9_000_000_000_000;
export const MAX_LINES = 100;
export const MAX_TAXES = 5;
const QUANTITY = /^(?:0|[1-9]\d{0,8})(?:\.\d{1,3})?$/;
export type CalculationErrorCode = 'invalid_quantity' | 'invalid_money' | 'invalid_discount' | 'discount_exceeds_subtotal' | 'invalid_tax' | 'too_many_lines' | 'too_many_taxes' | 'amount_too_large';
export class CalculationError extends Error {
  constructor(public readonly code: CalculationErrorCode, public readonly lineIndex?: number) {
    super(code);
    this.name = 'CalculationError';
  }
}
export interface QuoteCalculationInput {
  lines: QuoteLineInput[];
  discount_type?: DiscountType;
  discount_value?: number;
  taxes?: TaxInput[];
}
export interface CalculatedLine extends QuoteLineInput {
  subtotal_cents: number;
  discount_cents: number;
  net_cents: number;
}
export interface QuoteCalculation {
  lines: CalculatedLine[];
  taxes: TaxSnapshot[];
  subtotal_cents: number;
  line_discount_cents: number;
  discount_cents: number;
  net_cents: number;
  tax_cents: number;
  total_cents: number;
}

function integer(value: number, code: CalculationErrorCode = 'invalid_money'): bigint {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_MONEY_CENTS) throw new CalculationError(code);
  return BigInt(value);
}
function safeNumber(value: bigint): number {
  if (value > BigInt(MAX_MONEY_CENTS) || value < 0n) throw new CalculationError('amount_too_large');
  return Number(value);
}
/** Non-negative integer half-up rounding; no binary fractional arithmetic. */
export function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (numerator < 0n || denominator <= 0n) throw new RangeError('roundHalfUp accepts non-negative amounts and positive divisors.');
  return (numerator + denominator / 2n) / denominator;
}
export function quantityThousandths(value: string): bigint {
  if (typeof value !== 'string' || !QUANTITY.test(value)) throw new CalculationError('invalid_quantity');
  const [whole, fraction = ''] = value.split('.');
  const quantity = BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
  if (quantity <= 0n) throw new CalculationError('invalid_quantity');
  return quantity;
}
function discount(base: bigint, type: DiscountType, value: number): bigint {
  const amount = integer(value, 'invalid_discount');
  if (!['none', 'fixed', 'percentage'].includes(type)) throw new CalculationError('invalid_discount');
  if (type === 'none') {
    if (amount !== 0n) throw new CalculationError('invalid_discount');
    return 0n;
  }
  if (type === 'percentage') {
    if (amount > 10_000n) throw new CalculationError('invalid_discount');
    return roundHalfUp(base * amount, 10_000n);
  }
  if (amount > base) throw new CalculationError('discount_exceeds_subtotal');
  return amount;
}
/**
 * Round each quantity × unit price, then each line discount, then one global
 * discount; compute each non-compounding tax on net, round independently, sum.
 */
export function calculateQuote(input: QuoteCalculationInput): QuoteCalculation {
  if (!Array.isArray(input.lines) || input.lines.length > MAX_LINES) throw new CalculationError('too_many_lines');
  const taxInputs = input.taxes ?? [];
  if (!Array.isArray(taxInputs) || taxInputs.length > MAX_TAXES) throw new CalculationError('too_many_taxes');
  let subtotal = 0n;
  let lineDiscount = 0n;
  const lines = input.lines.map((line, index): CalculatedLine => {
    try {
      const extended = roundHalfUp(quantityThousandths(line.quantity) * integer(line.unit_price_cents), 1000n);
      const deducted = discount(extended, line.discount_type, line.discount_value);
      subtotal += extended;
      lineDiscount += deducted;
      return { ...line, subtotal_cents: safeNumber(extended), discount_cents: safeNumber(deducted), net_cents: safeNumber(extended - deducted) };
    } catch (error) {
      if (error instanceof CalculationError) throw new CalculationError(error.code, index);
      throw error;
    }
  });
  const globalDiscount = discount(subtotal - lineDiscount, input.discount_type ?? 'none', input.discount_value ?? 0);
  const net = subtotal - lineDiscount - globalDiscount;
  let taxesTotal = 0n;
  const taxes = taxInputs.map((tax): TaxSnapshot => {
    if (!tax.name.trim() || tax.name.length > 80 || !Number.isSafeInteger(tax.rate_bps) || tax.rate_bps < 0 || tax.rate_bps > 10_000) throw new CalculationError('invalid_tax');
    const amount = roundHalfUp(net * BigInt(tax.rate_bps), 10_000n);
    taxesTotal += amount;
    return { name: tax.name, rate_bps: tax.rate_bps, amount_cents: safeNumber(amount) };
  });
  return {
    lines, taxes,
    subtotal_cents: safeNumber(subtotal),
    line_discount_cents: safeNumber(lineDiscount),
    discount_cents: safeNumber(globalDiscount),
    net_cents: safeNumber(net),
    tax_cents: safeNumber(taxesTotal),
    total_cents: safeNumber(net + taxesTotal),
  };
}
/** Convert form decimal text to integer cents without parseFloat. */
export function parseMoney(value: string): number {
  if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.test(value)) throw new CalculationError('invalid_money');
  const [whole, fraction = ''] = value.split('.');
  return safeNumber(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0')));
}
export function moneyInput(cents: number): string {
  const amount = integer(cents);
  return `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`;
}
export function formatMoney(cents: number, locale: Locale = 'en-CA'): string {
  integer(cents);
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol' }).format(cents / 100);
}
export function formatRate(rateBps: number, locale: Locale = 'en-CA'): string {
  if (!Number.isSafeInteger(rateBps) || rateBps < 0 || rateBps > 10_000) throw new CalculationError('invalid_tax');
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(rateBps / 10_000);
}
