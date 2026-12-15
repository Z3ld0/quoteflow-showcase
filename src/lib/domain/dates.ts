import type { Locale } from './types';

export const DEFAULT_TIMEZONE = 'America/Vancouver';
export function isValidTimeZone(zone: string): boolean {
  try { new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(0); return true; } catch { return false; }
}
/** Instants require an explicit offset; a date-only value is an operational date. */
export function isInstant(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value) && isOperationalDate(value.slice(0, 10)) && !Number.isNaN(Date.parse(value));
}
export function isOperationalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
export function operationalDate(instant: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  if (Number.isNaN(date.valueOf()) || !isValidTimeZone(timeZone)) throw new RangeError('Invalid instant or time zone.');
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}
export function formatDate(value: string | Date, locale: Locale = 'en-CA', timeZone = DEFAULT_TIMEZONE, options: Intl.DateTimeFormatOptions = {}): string {
  if (typeof value === 'string' && isOperationalDate(value)) {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', ...options, timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
  }
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.valueOf())) return '—';
  return new Intl.DateTimeFormat(locale, { timeZone, year: 'numeric', month: 'short', day: 'numeric', ...options }).format(date);
}
export function formatDateTime(value: string | Date, locale: Locale = 'en-CA', timeZone = DEFAULT_TIMEZONE): string {
  return formatDate(value, locale, timeZone, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}
/** Quote is valid through its stated date in the organization's zone. */
export function isQuoteExpired(validUntil: string, now = new Date(), timeZone = DEFAULT_TIMEZONE): boolean {
  if (!isOperationalDate(validUntil)) throw new RangeError('Invalid operational date.');
  return operationalDate(now, timeZone) > validUntil;
}
export function addCalendarDays(date: string, days: number): string {
  if (!isOperationalDate(date) || !Number.isSafeInteger(days)) throw new RangeError('Invalid date or days.');
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
