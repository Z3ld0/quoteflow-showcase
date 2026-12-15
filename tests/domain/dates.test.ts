import { describe, expect, it } from 'vitest';
import { addCalendarDays, formatDate, isInstant, isOperationalDate, isQuoteExpired, isValidTimeZone, operationalDate } from '../../src/lib/domain/dates';
describe('organization operational dates', () => {
  it('uses Vancouver date boundaries before and after spring daylight saving', () => {
    expect(operationalDate('2026-03-08T07:59:59Z')).toBe('2026-03-07');
    expect(operationalDate('2026-03-08T08:00:00Z')).toBe('2026-03-08');
    expect(operationalDate('2026-03-09T06:59:59Z')).toBe('2026-03-08');
    expect(operationalDate('2026-03-09T07:00:00Z')).toBe('2026-03-09');
  });
  it('uses the same operational day across the historical 2025 repeated autumn clock hour', () => {
    expect(operationalDate('2025-11-02T08:30:00Z')).toBe('2025-11-02');
    expect(operationalDate('2025-11-02T09:30:00Z')).toBe('2025-11-02');
    expect(operationalDate('2025-11-03T07:59:59Z')).toBe('2025-11-02');
    expect(operationalDate('2025-11-03T08:00:00Z')).toBe('2025-11-03');
  });
  it('keeps date-only quote expiry valid through the organization day', () => {
    expect(isQuoteExpired('2025-11-02', new Date('2025-11-03T07:59:59Z'))).toBe(false);
    expect(isQuoteExpired('2025-11-02', new Date('2025-11-03T08:00:00Z'))).toBe(true);
  });
  it('follows updated 2026 Vancouver tzdata without inventing an autumn rollback', () => {
    expect(operationalDate('2026-11-02T06:59:59Z')).toBe('2026-11-01');
    expect(operationalDate('2026-11-02T07:00:00Z')).toBe('2026-11-02');
    expect(isQuoteExpired('2026-11-01', new Date('2026-11-02T06:59:59Z'))).toBe(false);
    expect(isQuoteExpired('2026-11-01', new Date('2026-11-02T07:00:00Z'))).toBe(true);
  });
  it('validates calendar days and explicit instants', () => {
    expect(isOperationalDate('2028-02-29')).toBe(true);
    expect(isOperationalDate('2026-02-29')).toBe(false);
    expect(isOperationalDate('2026-13-01')).toBe(false);
    expect(isInstant('2026-11-01T01:30:00')).toBe(false);
    expect(isInstant('2026-11-01T01:30:00-07:00')).toBe(true);
    expect(isInstant('2026-02-30T01:30:00Z')).toBe(false);
    expect(isInstant('2026-11-01T24:00:00Z')).toBe(false);
    expect(isInstant('2026-11-01T01:30:00+24:00')).toBe(false);
    expect(isValidTimeZone('America/Vancouver')).toBe(true);
    expect(isValidTimeZone('Wrong/Zone')).toBe(false);
  });
  it('adds calendar days without assuming a 24-hour local day', () => {
    expect(addCalendarDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addCalendarDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(formatDate('2026-11-01', 'en-CA', 'America/Vancouver')).toContain('1');
    expect(formatDate('2026-11-01', 'es', 'America/Vancouver')).toContain('nov');
  });
});
