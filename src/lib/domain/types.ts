export type Locale = 'en-CA' | 'es';
export type Theme = 'light' | 'dark' | 'system';
export type Role = 'owner' | 'coordinator' | 'estimator' | 'customer';
export type DiscountType = 'none' | 'fixed' | 'percentage';
export type OpportunityStatus = 'new' | 'qualified' | 'visit' | 'quote' | 'won' | 'lost';
export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'rejected' | 'expired' | 'superseded';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  currency: 'CAD';
  timezone: string;
  locale: Locale;
  is_demo: boolean;
  demo_workspace_id: string | null;
  expires_at?: string | null;
  published: boolean;
  coverage_area: string;
  services: string[];
  tax_config: TaxInput[];
  discount_limit_bps: number;
  retention_days: number;
  row_version: number;
  contact_email?: string | null;
}
export interface Membership {
  id: string;
  organization_id: string;
  user_id: string;
  role: Exclude<Role, 'customer'>;
  active: boolean;
  display_name?: string;
}
export interface Customer {
  id: string;
  organization_id: string;
  number: string;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  row_version: number;
  created_at: string;
  archived_at?: string | null;
}
export interface CustomerContact {
  id: string;
  organization_id: string;
  customer_id: string;
  name: string;
  email: string;
  phone: string | null;
}
export interface CustomerMembership {
  organization_id: string;
  customer_id: string;
  user_id: string;
  active: boolean;
}
export interface Opportunity {
  id: string;
  organization_id: string;
  customer_id: string;
  number: string;
  title: string;
  service: string;
  location: string;
  description: string;
  source: string;
  status: OpportunityStatus;
  desired_date: string | null;
  assignee_id: string | null;
  loss_reason: string | null;
  row_version: number;
  created_at: string;
  customer?: Pick<Customer, 'id' | 'name' | 'email'> | null;
  customers?: Pick<Customer, 'id' | 'name' | 'email'> | null;
}
export interface SiteVisit {
  id: string;
  organization_id: string;
  opportunity_id: string;
  scheduled_at: string;
  assignee_id: string | null;
  notes: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
}
export interface Note {
  id: string;
  organization_id: string;
  opportunity_id: string;
  body: string;
  visibility: 'internal' | 'customer';
  author_id: string;
  created_at: string;
}
export interface ServiceItem {
  id: string;
  organization_id: string;
  name: string;
  description: string;
  category: 'service' | 'material';
  unit: string;
  unit_price_cents: number;
  active: boolean;
  row_version: number;
}
export interface QuoteLineInput {
  id?: string;
  description: string;
  quantity: string;
  unit: string;
  unit_price_cents: number;
  discount_type: DiscountType;
  discount_value: number;
}
export interface QuoteLine extends QuoteLineInput {
  id: string;
  organization_id: string;
  quote_version_id: string;
  position: number;
  net_cents: number;
}
export interface TaxInput { name: string; rate_bps: number }
export interface TaxSnapshot extends TaxInput {
  id?: string;
  quote_version_id?: string;
  amount_cents: number;
}
export interface Quote {
  id: string;
  organization_id: string;
  opportunity_id: string | null;
  customer_id: string;
  number: string;
  title: string;
  current_version_id: string | null;
  created_at: string;
  archived_at: string | null;
  row_version: number;
  customer?: Pick<Customer, 'id' | 'name' | 'email'> | null;
  customers?: Pick<Customer, 'id' | 'name' | 'email'> | null;
  current_version?: QuoteVersion | null;
  versions?: QuoteVersion[];
}
export interface QuoteVersion {
  id: string;
  organization_id: string;
  quote_id: string;
  version_number: number;
  status: QuoteStatus;
  row_version: number;
  is_current: boolean;
  locale: Locale;
  lines: QuoteLineInput[];
  discount_type: DiscountType;
  discount_value: number;
  tax_config: TaxInput[];
  subtotal_cents: number;
  line_discount_cents: number;
  discount_cents: number;
  net_cents: number;
  tax_cents: number;
  total_cents: number;
  scope: string;
  exclusions: string;
  terms: string;
  valid_until: string;
  created_at: string;
  created_by: string;
  discount_approved_by: string | null;
  deposit_requested_cents: number;
}
export interface Approval {
  id: string;
  organization_id: string;
  quote_version_id: string;
  actor_id: string;
  decision: 'approved' | 'rejected' | 'changes_requested';
  confirmation: string;
  comment: string;
  created_at: string;
}
export interface FollowUp {
  id: string;
  organization_id: string;
  opportunity_id: string | null;
  quote_id: string | null;
  assignee_id: string | null;
  title: string;
  due_at: string;
  completed_at: string | null;
  created_at: string;
  row_version: number;
  opportunity?: Pick<Opportunity, 'id' | 'title' | 'number'> | null;
}
export interface Attachment {
  id: string;
  organization_id: string;
  opportunity_id: string;
  storage_path: string;
  name: string;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  size_bytes: number;
  shared_with_customer: boolean;
  status: 'ready' | 'pending' | 'rejected';
  synthetic: boolean;
}
export interface DeliveryAttempt {
  id: string;
  organization_id: string;
  quote_version_id: string;
  mode: 'simulated' | 'manual';
  status: 'simulated' | 'recorded';
  reference: string;
  prepared_body: string;
  actor_id: string;
  created_at: string;
}
export interface PaymentRecord {
  id: string;
  organization_id: string;
  quote_id: string;
  amount_cents: number;
  reference: string;
  recorded_by: string;
  recorded_at: string;
}
export interface AuditEvent {
  id: string;
  organization_id: string;
  actor_id: string;
  resource_id: string;
  action: string;
  request_id: string;
  created_at: string;
}
export interface Job {
  id: string;
  organization_id: string;
  quote_id: string;
  quote_version_id: string;
  number: string;
  created_at: string;
}
