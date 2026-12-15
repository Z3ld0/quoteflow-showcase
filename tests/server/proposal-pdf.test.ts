import { mkdir, writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { makePreviewData } from '../../src/lib/domain/fixtures';
import { calculateQuote } from '../../src/lib/domain/money';
import { proposalPdf, wrapPdfText } from '../../src/lib/server/proposal-pdf';

const fixtures = makePreviewData(new Date('2026-10-28T12:00:00Z'));
const quote = fixtures.quotes[0];
const version = fixtures.quote_versions[0];
const customer = fixtures.customers[0];

describe('proposal export', () => {
  it('exports the required exact-money version to a real parseable PDF', async () => {
    expect(version.total_cents).toBe(36840);
    const bytes = await proposalPdf(quote, version, fixtures.organization, customer);
    expect(new TextDecoder().decode(bytes.slice(0, 8))).toContain('%PDF-');
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(0);
    expect(document.getTitle()).toBe(`${quote.number} - v1`);
    if (process.env.QF_RENDER_SAMPLE === '1') {
      await mkdir('docs/assets', { recursive: true });
      await writeFile('docs/assets/sample-proposal.pdf', bytes);
    }
  });
  it('rejects any stored subtotal/discount/net/tax/total that differs from the frozen lines', async () => {
    for (const key of ['subtotal_cents', 'line_discount_cents', 'discount_cents', 'net_cents', 'tax_cents', 'total_cents'] as const) {
      await expect(proposalPdf(quote, { ...version, [key]: version[key] + 1 }, fixtures.organization, customer)).rejects.toThrow('Snapshot calculation mismatch');
    }
  });
  it('renders Spanish accents, localized dates/amounts and long proposals without encoding failures', async () => {
    const lines = Array.from({ length: 45 }, (_, index) => ({ ...version.lines[0], description: `Preparación de habitación ${index + 1}: reparación, protección y limpieza.`, quantity: '1' }));
    const totals = calculateQuote({ lines, discount_type: version.discount_type, discount_value: version.discount_value, taxes: version.tax_config });
    const translated = { ...version, ...totals, locale: 'es' as const, lines, scope: 'Áreas comunes y recepción. ' + 'W'.repeat(300), exclusions: 'Sin trabajo eléctrico ni daños estructurales.', terms: 'Confirmación comercial de ejemplo.' };
    const bytes = await proposalPdf({ ...quote, title: 'Mantenimiento y preparación de recepción' }, translated, fixtures.organization, customer);
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(2);
  });
  it('wraps wide characters using measured font width at title sizes', async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.HelveticaBold);
    const measure = (text: string) => font.widthOfTextAtSize(text, 28);
    const lines = wrapPdfText('W'.repeat(160), measure, 516);
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.join('')).toBe('W'.repeat(160));
    expect(lines.every((line) => measure(line) <= 516)).toBe(true);
  });
});
