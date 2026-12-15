import { describe, expect, it } from 'vitest';
import { calculateQuote, CalculationError, formatMoney, moneyInput, parseMoney, quantityThousandths, roundHalfUp } from '../../src/lib/domain/money';
import type { QuoteLineInput } from '../../src/lib/domain/types';

const line = (overrides: Partial<QuoteLineInput> = {}): QuoteLineInput => ({ description: 'Fictional service', quantity: '3', unit: 'each', unit_price_cents: 12995, discount_type: 'none', discount_value: 0, ...overrides });
describe('exact quote calculations', () => {
  it('matches the required CAD example without binary fractional calculations', () => {
    const result = calculateQuote({ lines: [line()], discount_type: 'percentage', discount_value: 1000, taxes: [{ name: 'Fictional test tax', rate_bps: 500 }] });
    expect(result).toMatchObject({ subtotal_cents: 38985, line_discount_cents: 0, discount_cents: 3899, net_cents: 35086, tax_cents: 1754, total_cents: 36840 });
    expect(result.taxes[0].amount_cents).toBe(1754);
  });
  it('rounds a half-cent up at each line before applying discounts', () => {
    const result = calculateQuote({ lines: [line({ quantity: '0.5', unit_price_cents: 1 }), line({ quantity: '0.5', unit_price_cents: 1 })] });
    expect(result.subtotal_cents).toBe(2);
    expect(roundHalfUp(5n, 10n)).toBe(1n);
    expect(roundHalfUp(4n, 10n)).toBe(0n);
  });
  it('applies line discount, global discount, then independent non-compounding taxes', () => {
    const result = calculateQuote({ lines: [line({ quantity: '1', unit_price_cents: 10000, discount_type: 'percentage', discount_value: 1000 })], discount_type: 'fixed', discount_value: 1000, taxes: [{ name: 'Example A', rate_bps: 500 }, { name: 'Example B', rate_bps: 700 }] });
    expect(result).toMatchObject({ subtotal_cents: 10000, line_discount_cents: 1000, discount_cents: 1000, net_cents: 8000, tax_cents: 960, total_cents: 8960 });
    expect(result.lines[0].net_cents).toBe(9000);
  });
  it('supports zero-cost service and 100% discount without negative totals', () => {
    expect(calculateQuote({ lines: [line({ unit_price_cents: 0 })] }).total_cents).toBe(0);
    expect(calculateQuote({ lines: [line()], discount_type: 'percentage', discount_value: 10000 }).total_cents).toBe(0);
  });
  it.each(['-1', '0', '0.000', '1.0001', '1e3', 'NaN', '1,2', '01', ' 1', '1000000000'])('rejects invalid quantity %s', (quantity) => {
    expect(() => calculateQuote({ lines: [line({ quantity })] })).toThrow(CalculationError);
  });
  it('allows up to three decimal places and tracks the failing line', () => {
    expect(quantityThousandths('12.035')).toBe(12035n);
    try { calculateQuote({ lines: [line(), line({ quantity: '-1' })] }); } catch (error) { expect(error).toMatchObject({ code: 'invalid_quantity', lineIndex: 1 }); }
  });
  it.each([-1, 10001, 1.5, NaN])('rejects invalid percentage basis points %s', (discount_value) => {
    expect(() => calculateQuote({ lines: [line()], discount_type: 'percentage', discount_value })).toThrow(CalculationError);
  });
  it('rejects fixed discounts above line or post-line subtotal', () => {
    expect(() => calculateQuote({ lines: [line({ discount_type: 'fixed', discount_value: 38986 })] })).toThrow('discount_exceeds_subtotal');
    expect(() => calculateQuote({ lines: [line({ discount_type: 'fixed', discount_value: 100 })], discount_type: 'fixed', discount_value: 38985 })).toThrow('discount_exceeds_subtotal');
  });
  it('rejects unsafe integer cents and unbounded totals', () => {
    expect(() => calculateQuote({ lines: [line({ unit_price_cents: 1.1 })] })).toThrow('invalid_money');
    expect(() => calculateQuote({ lines: [line({ unit_price_cents: 9_000_000_000_000 })] })).toThrow('amount_too_large');
    expect(() => calculateQuote({ lines: [line()], discount_type: 'none', discount_value: 5 })).toThrow('invalid_discount');
  });
  it('validates tax bounds and line/tax count limits', () => {
    expect(() => calculateQuote({ lines: [line()], taxes: [{ name: '', rate_bps: 500 }] })).toThrow('invalid_tax');
    expect(() => calculateQuote({ lines: [line()], taxes: [{ name: 'Tax', rate_bps: -1 }] })).toThrow('invalid_tax');
    expect(() => calculateQuote({ lines: Array.from({ length: 101 }, () => line()) })).toThrow('too_many_lines');
    expect(() => calculateQuote({ lines: [], taxes: Array.from({ length: 6 }, () => ({ name: 'Tax', rate_bps: 1 })) })).toThrow('too_many_taxes');
  });
  it('parses decimal form values exactly and localizes only at the boundary', () => {
    expect(parseMoney('129.95')).toBe(12995);
    expect(parseMoney('0.1')).toBe(10);
    expect(moneyInput(36840)).toBe('368.40');
    expect(formatMoney(36840, 'en-CA')).toBe('$368.40');
    expect(formatMoney(36840, 'es')).toContain('368,40');
    expect(() => parseMoney('1e2')).toThrow('invalid_money');
    expect(() => parseMoney('1.001')).toThrow('invalid_money');
  });
});
