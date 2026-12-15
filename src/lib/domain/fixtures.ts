/**
 * Synthetic fixtures for tests and the explicitly labelled READ-ONLY preview.
 * These must never be substituted for a failed database request or persisted
 * in browser storage. The authenticated demo is seeded in PostgreSQL instead.
 */
import { addCalendarDays, operationalDate } from './dates';
import { calculateQuote } from './money';
import type { Customer, FollowUp, Membership, Opportunity, OpportunityStatus, Organization, Quote, QuoteLineInput, QuoteStatus, QuoteVersion, ServiceItem } from './types';

export function fixtureId(value: number): string { return `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`; }
export function makePreviewData(now = new Date()) {
  const today = operationalDate(now);
  const at = (days: number, hour = 17) => `${addCalendarDays(today, days)}T${String(hour).padStart(2, '0')}:00:00.000Z`;
  const organization: Organization = {
    id: fixtureId(1), name: 'Cedar Demo Services', slug: 'cedar-demo-services', currency: 'CAD', timezone: 'America/Vancouver', locale: 'en-CA',
    is_demo: true, demo_workspace_id: fixtureId(3), expires_at: new Date(now.valueOf() + 2 * 60 * 60 * 1000).toISOString(), published: true,
    coverage_area: 'Fictional sites in Vancouver, Burnaby & Richmond', services: ['Painting', 'Commercial cleaning', 'Maintenance'],
    tax_config: [{ name: 'Example tax — verify before use', rate_bps: 500 }], discount_limit_bps: 1000, retention_days: 365, row_version: 1,
  };
  const secondOrganization: Organization = { ...organization, id: fixtureId(2), name: 'Coast Sample Maintenance', slug: 'coast-sample-maintenance', published: false };
  const memberships: Membership[] = [
    { id: fixtureId(10), organization_id: organization.id, user_id: fixtureId(20), role: 'owner', display_name: 'Alex Morgan (fictional)', active: true },
    { id: fixtureId(11), organization_id: organization.id, user_id: fixtureId(21), role: 'coordinator', display_name: 'Jamie Chen (fictional)', active: true },
    { id: fixtureId(12), organization_id: organization.id, user_id: fixtureId(22), role: 'estimator', display_name: 'Sam Patel (fictional)', active: true },
    { id: fixtureId(13), organization_id: secondOrganization.id, user_id: fixtureId(23), role: 'owner', display_name: 'Taylor Lee (fictional)', active: true },
  ];
  const customerValues = [
    ['Harbour Sample Offices', 'Robin Sample', 'robin@harbour.example', 'Fictional waterfront office, Vancouver'],
    ['Maple Demo Studios', 'Casey Example', 'casey@maple.example', 'Fictional studio, Burnaby'],
    ['Northline Sample Retail', 'Jordan Example', 'jordan@northline.example', 'Fictional retail unit, Richmond'],
    ['Alder Fictional Centre', 'Drew Sample', 'drew@alder.example', 'Fictional centre, Vancouver'],
  ];
  const customers: Customer[] = customerValues.map((values, index) => ({
    id: fixtureId(100 + index), organization_id: index === 3 ? secondOrganization.id : organization.id,
    number: `C-${String(index + 1).padStart(3, '0')}`, name: values[0], contact_name: values[1], email: values[2], address: values[3],
    phone: '', row_version: 1, created_at: at(-30 - index), archived_at: null,
  }));
  const titles = ['Office refresh · west wing', 'After-hours cleaning programme', 'Lobby painting & trim', 'Studio move-out clean', 'Seasonal maintenance visit', 'Retail ceiling repair', 'Meeting room repaint', 'Common-area deep clean', 'Exterior touch-ups', 'Reception refresh'];
  const statuses: OpportunityStatus[] = ['quote', 'qualified', 'quote', 'new', 'visit', 'quote', 'won', 'lost', 'new', 'quote'];
  const opportunities: Opportunity[] = titles.map((title, index) => {
    const customer = customers[index === 9 ? 3 : index % 3];
    return {
      id: fixtureId(200 + index), organization_id: customer.organization_id, customer_id: customer.id, number: `OP-${String(1041 + index)}`,
      title, service: organization.services[index % 3], location: customer.address, description: `Fictional request: ${title.toLowerCase()}. Confirm scope, site access, and timing before proceeding.`,
      source: ['website', 'referral', 'phone'][index % 3], status: statuses[index], desired_date: addCalendarDays(today, 3 + index),
      assignee_id: index === 3 || index === 8 ? null : index === 9 ? memberships[3].id : memberships[index % 3].id,
      loss_reason: statuses[index] === 'lost' ? 'Fictional client deferred the project.' : null, row_version: 1, created_at: at(-12 + index),
      customer: { id: customer.id, name: customer.name, email: customer.email },
    };
  });
  const service_items: ServiceItem[] = [
    { id: fixtureId(400), organization_id: organization.id, name: 'Interior wall preparation & painting', description: 'Example price: surface preparation and two coats; verify scope.', category: 'service', unit: 'room', unit_price_cents: 12995, active: true, row_version: 1 },
    { id: fixtureId(401), organization_id: organization.id, name: 'Commercial cleaning', description: 'Example price per labour hour; fictional catalogue.', category: 'service', unit: 'hour', unit_price_cents: 6500, active: true, row_version: 1 },
    { id: fixtureId(402), organization_id: organization.id, name: 'Maintenance site visit', description: 'Example visit price; materials quoted separately.', category: 'service', unit: 'visit', unit_price_cents: 18500, active: true, row_version: 1 },
    { id: fixtureId(403), organization_id: organization.id, name: 'Low-VOC paint allowance', description: 'Fictional materials allowance.', category: 'material', unit: 'litre', unit_price_cents: 4800, active: true, row_version: 1 },
  ];
  const quoteStatuses: QuoteStatus[] = ['sent', 'draft', 'expired', 'approved', 'draft', 'rejected'];
  const quoteOpportunities = [0, 2, 5, 6, 4, 9];
  const quote_versions: QuoteVersion[] = [];
  const quotes: Quote[] = quoteStatuses.map((status, index) => {
    const opportunity = opportunities[quoteOpportunities[index]];
    const quoteId = fixtureId(300 + index);
    const revised = index === 1;
    const lines: QuoteLineInput[] = [{ description: service_items[index % 3].name, quantity: index === 0 ? '3' : String(2 + index), unit: service_items[index % 3].unit, unit_price_cents: service_items[index % 3].unit_price_cents, discount_type: 'none', discount_value: 0 }];
    const discount_value = index === 0 ? 1000 : index === 4 ? 1500 : 0;
    const totals = calculateQuote({ lines, discount_type: discount_value ? 'percentage' : 'none', discount_value, taxes: organization.tax_config });
    const version: QuoteVersion = {
      id: fixtureId(500 + index), organization_id: opportunity.organization_id, quote_id: quoteId, version_number: revised ? 2 : 1,
      status, row_version: 1, is_current: true, locale: 'en-CA', lines, discount_type: discount_value ? 'percentage' : 'none', discount_value, tax_config: organization.tax_config,
      subtotal_cents: totals.subtotal_cents, line_discount_cents: totals.line_discount_cents, discount_cents: totals.discount_cents, net_cents: totals.net_cents, tax_cents: totals.tax_cents, total_cents: totals.total_cents,
      scope: 'Protect nearby surfaces, prepare the agreed work area, complete the listed services, and leave the site tidy. All details are fictional examples.',
      exclusions: 'Structural repairs, hazardous materials, permits, and work outside the agreed area are excluded.',
      terms: 'Schedule by mutual agreement. Changes require a revised proposal. CAD prices and example taxes require verification.',
      valid_until: addCalendarDays(today, status === 'expired' ? -2 : 21), created_at: at(-6 + index), created_by: memberships[2].user_id,
      discount_approved_by: null, deposit_requested_cents: Math.floor(totals.total_cents / 4),
    };
    quote_versions.push(version);
    if (revised) quote_versions.push({ ...version, id: fixtureId(550), version_number: 1, status: 'superseded', is_current: false, created_at: at(-9), scope: 'Original fictional scope, preserved in history.' });
    return { id: quoteId, organization_id: opportunity.organization_id, opportunity_id: opportunity.id, customer_id: opportunity.customer_id, number: `Q-${String(2026)}-${String(101 + index).padStart(3, '0')}`, title: opportunity.title, current_version_id: version.id, created_at: at(-7 + index), archived_at: null, row_version: 1, current_version: version, versions: quote_versions.filter((item) => item.quote_id === quoteId), customer: opportunity.customer };
  });
  const follow_ups: FollowUp[] = [
    { id: fixtureId(600), organization_id: organization.id, opportunity_id: opportunities[0].id, quote_id: quotes[0].id, assignee_id: memberships[1].id, title: 'Check proposal timing with Harbour Sample Offices', due_at: at(-1), completed_at: null, created_at: at(-3), row_version: 1, opportunity: opportunities[0] },
    { id: fixtureId(601), organization_id: organization.id, opportunity_id: opportunities[2].id, quote_id: quotes[1].id, assignee_id: memberships[0].id, title: 'Review revised lobby scope', due_at: at(0), completed_at: null, created_at: at(-2), row_version: 1, opportunity: opportunities[2] },
    { id: fixtureId(602), organization_id: organization.id, opportunity_id: opportunities[4].id, quote_id: quotes[4].id, assignee_id: memberships[0].id, title: 'Review requested 15% discount', due_at: at(0, 20), completed_at: null, created_at: at(-1), row_version: 1, opportunity: opportunities[4] },
    { id: fixtureId(603), organization_id: organization.id, opportunity_id: opportunities[6].id, quote_id: quotes[3].id, assignee_id: memberships[1].id, title: 'Confirm fictional work date', due_at: at(2), completed_at: null, created_at: at(-1), row_version: 1, opportunity: opportunities[6] },
  ];
  return { organization, organizations: [organization, secondOrganization], membership: memberships[0], memberships, customers, opportunities, quotes, quote_versions, service_items, follow_ups };
}
export const previewData = makePreviewData();
