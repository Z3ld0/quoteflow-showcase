
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "approvals": {
                  Row: {
                    "actor_id": string,"comment": string,"confirmation": string,"created_at": string,"decision": string,"id": string,"organization_id": string,"quote_version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"comment"?: string,"confirmation": string,"created_at"?: string,"decision": string,"id"?: string,"organization_id": string,"quote_version_id": string
                  }
                  Update: {
                    "actor_id"?: string,"comment"?: string,"confirmation"?: string,"created_at"?: string,"decision"?: string,"id"?: string,"organization_id"?: string,"quote_version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approvals_organization_id_quote_version_id_fkey"
      columns: ["organization_id","quote_version_id"]
isOneToOne: false
      referencedRelation: "quote_versions"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"mime_type": string,"name": string,"opportunity_id": string,"organization_id": string,"shared_with_customer": boolean,"size_bytes": number,"status": string,"storage_path": string,"synthetic": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"mime_type": string,"name": string,"opportunity_id": string,"organization_id": string,"shared_with_customer"?: boolean,"size_bytes": number,"status"?: string,"storage_path": string,"synthetic"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"mime_type"?: string,"name"?: string,"opportunity_id"?: string,"organization_id"?: string,"shared_with_customer"?: boolean,"size_bytes"?: number,"status"?: string,"storage_path"?: string,"synthetic"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_organization_id_opportunity_id_fkey"
      columns: ["organization_id","opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": string,"organization_id": string,"request_id": string,"resource_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"organization_id": string,"request_id"?: string,"resource_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"organization_id"?: string,"request_id"?: string,"resource_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_contacts": {
                  Row: {
                    "customer_id": string,"email": string,"id": string,"name": string,"organization_id": string,"phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "customer_id": string,"email": string,"id"?: string,"name": string,"organization_id": string,"phone"?: string
                  }
                  Update: {
                    "customer_id"?: string,"email"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"phone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_contacts_organization_id_customer_id_fkey"
      columns: ["organization_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"customer_memberships": {
                  Row: {
                    "active": boolean,"created_at": string,"customer_id": string,"id": string,"organization_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"customer_id": string,"id"?: string,"organization_id": string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"customer_id"?: string,"id"?: string,"organization_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_memberships_organization_id_customer_id_fkey"
      columns: ["organization_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string,"archived_at": string | null,"contact_name": string,"created_at": string,"email": string,"id": string,"name": string,"number": string,"organization_id": string,"phone": string,"row_version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"archived_at"?: string | null,"contact_name"?: string,"created_at"?: string,"email": string,"id"?: string,"name": string,"number"?: string,"organization_id": string,"phone"?: string,"row_version"?: number
                  }
                  Update: {
                    "address"?: string,"archived_at"?: string | null,"contact_name"?: string,"created_at"?: string,"email"?: string,"id"?: string,"name"?: string,"number"?: string,"organization_id"?: string,"phone"?: string,"row_version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"delivery_attempts": {
                  Row: {
                    "actor_id": string,"created_at": string,"id": string,"mode": string,"organization_id": string,"prepared_body": string,"quote_version_id": string,"reference": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"id"?: string,"mode": string,"organization_id": string,"prepared_body"?: string,"quote_version_id": string,"reference": string,"status": string
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"id"?: string,"mode"?: string,"organization_id"?: string,"prepared_body"?: string,"quote_version_id"?: string,"reference"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "delivery_attempts_organization_id_quote_version_id_fkey"
      columns: ["organization_id","quote_version_id"]
isOneToOne: false
      referencedRelation: "quote_versions"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"demo_workspaces": {
                  Row: {
                    "created_at": string,"expires_at": string,"id": string,"owner_user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at"?: string,"id"?: string,"owner_user_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"id"?: string,"owner_user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"follow_ups": {
                  Row: {
                    "assignee_id": string | null,"completed_at": string | null,"created_at": string,"due_at": string,"id": string,"opportunity_id": string | null,"organization_id": string,"quote_id": string | null,"row_version": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_at": string,"id"?: string,"opportunity_id"?: string | null,"organization_id": string,"quote_id"?: string | null,"row_version"?: number,"title": string
                  }
                  Update: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_at"?: string,"id"?: string,"opportunity_id"?: string | null,"organization_id"?: string,"quote_id"?: string | null,"row_version"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follow_ups_organization_id_assignee_id_fkey"
      columns: ["organization_id","assignee_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "follow_ups_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follow_ups_organization_id_opportunity_id_fkey"
      columns: ["organization_id","opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "follow_ups_organization_id_quote_id_fkey"
      columns: ["organization_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "consumed_at": string | null,"created_at": string,"created_by": string,"customer_id": string | null,"email": string,"expires_at": string,"id": string,"organization_id": string,"role": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consumed_at"?: string | null,"created_at"?: string,"created_by": string,"customer_id"?: string | null,"email": string,"expires_at": string,"id"?: string,"organization_id": string,"role": string,"token_hash": string
                  }
                  Update: {
                    "consumed_at"?: string | null,"created_at"?: string,"created_by"?: string,"customer_id"?: string | null,"email"?: string,"expires_at"?: string,"id"?: string,"organization_id"?: string,"role"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_organization_id_customer_id_fkey"
      columns: ["organization_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "created_at": string,"id": string,"number": string,"organization_id": string,"quote_id": string,"quote_version_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"number": string,"organization_id": string,"quote_id": string,"quote_version_id": string,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"number"?: string,"organization_id"?: string,"quote_id"?: string,"quote_version_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_organization_id_quote_id_fkey"
      columns: ["organization_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "jobs_organization_id_quote_version_id_fkey"
      columns: ["organization_id","quote_version_id"]
isOneToOne: false
      referencedRelation: "quote_versions"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "active": boolean,"created_at": string,"display_name": string,"id": string,"organization_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"display_name"?: string,"id"?: string,"organization_id": string,"role": string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"display_name"?: string,"id"?: string,"organization_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"opportunities": {
                  Row: {
                    "assignee_id": string | null,"created_at": string,"customer_id": string,"description": string,"desired_date": string | null,"id": string,"location": string,"loss_reason": string | null,"number": string,"organization_id": string,"row_version": number,"service": string,"source": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"created_at"?: string,"customer_id": string,"description"?: string,"desired_date"?: string | null,"id"?: string,"location"?: string,"loss_reason"?: string | null,"number": string,"organization_id": string,"row_version"?: number,"service": string,"source"?: string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "assignee_id"?: string | null,"created_at"?: string,"customer_id"?: string,"description"?: string,"desired_date"?: string | null,"id"?: string,"location"?: string,"loss_reason"?: string | null,"number"?: string,"organization_id"?: string,"row_version"?: number,"service"?: string,"source"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "opportunities_organization_id_assignee_id_fkey"
      columns: ["organization_id","assignee_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "opportunities_organization_id_customer_id_fkey"
      columns: ["organization_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "opportunities_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"opportunity_notes": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"id": string,"opportunity_id": string,"organization_id": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"id"?: string,"opportunity_id": string,"organization_id": string,"visibility"?: string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"opportunity_id"?: string,"organization_id"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "opportunity_notes_organization_id_opportunity_id_fkey"
      columns: ["organization_id","opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "coverage_area": string,"created_at": string,"currency": string,"demo_workspace_id": string | null,"discount_limit_bps": number,"id": string,"is_demo": boolean,"locale": string,"name": string,"published": boolean,"retention_days": number,"row_version": number,"services": (string)[],"slug": string,"tax_config": NonNullable<Json>,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coverage_area"?: string,"created_at"?: string,"currency"?: string,"demo_workspace_id"?: string | null,"discount_limit_bps"?: number,"id"?: string,"is_demo"?: boolean,"locale"?: string,"name": string,"published"?: boolean,"retention_days"?: number,"row_version"?: number,"services"?: (string)[],"slug": string,"tax_config"?: NonNullable<Json>,"timezone"?: string
                  }
                  Update: {
                    "coverage_area"?: string,"created_at"?: string,"currency"?: string,"demo_workspace_id"?: string | null,"discount_limit_bps"?: number,"id"?: string,"is_demo"?: boolean,"locale"?: string,"name"?: string,"published"?: boolean,"retention_days"?: number,"row_version"?: number,"services"?: (string)[],"slug"?: string,"tax_config"?: NonNullable<Json>,"timezone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizations_demo_workspace_id_fkey"
      columns: ["demo_workspace_id"]
isOneToOne: false
      referencedRelation: "demo_workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_records": {
                  Row: {
                    "amount_cents": number,"id": string,"idempotency_key": string,"organization_id": string,"quote_id": string,"recorded_at": string,"recorded_by": string,"reference": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"id"?: string,"idempotency_key": string,"organization_id": string,"quote_id": string,"recorded_at"?: string,"recorded_by": string,"reference": string
                  }
                  Update: {
                    "amount_cents"?: number,"id"?: string,"idempotency_key"?: string,"organization_id"?: string,"quote_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"reference"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_records_organization_id_quote_id_fkey"
      columns: ["organization_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"quote_lines": {
                  Row: {
                    "description": string,"discount_type": string,"discount_value": number,"id": string,"net_cents": number,"organization_id": string,"position": number,"quantity": number,"quote_version_id": string,"unit": string,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"discount_type"?: string,"discount_value"?: number,"id"?: string,"net_cents": number,"organization_id": string,"position": number,"quantity": number,"quote_version_id": string,"unit": string,"unit_price_cents": number
                  }
                  Update: {
                    "description"?: string,"discount_type"?: string,"discount_value"?: number,"id"?: string,"net_cents"?: number,"organization_id"?: string,"position"?: number,"quantity"?: number,"quote_version_id"?: string,"unit"?: string,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_lines_organization_id_quote_version_id_fkey"
      columns: ["organization_id","quote_version_id"]
isOneToOne: false
      referencedRelation: "quote_versions"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"quote_versions": {
                  Row: {
                    "created_at": string,"created_by": string,"deposit_requested_cents": number,"discount_approved_by": string | null,"discount_cents": number,"discount_requested_by": string | null,"discount_type": string,"discount_value": number,"exclusions": string,"id": string,"is_current": boolean,"line_discount_cents": number,"locale": string,"net_cents": number,"organization_id": string,"quote_id": string,"row_version": number,"scope": string,"sent_at": string | null,"status": string,"subtotal_cents": number,"tax_cents": number,"tax_config": NonNullable<Json>,"terms": string,"total_cents": number,"valid_until": string,"version_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"deposit_requested_cents"?: number,"discount_approved_by"?: string | null,"discount_cents"?: number,"discount_requested_by"?: string | null,"discount_type"?: string,"discount_value"?: number,"exclusions"?: string,"id"?: string,"is_current"?: boolean,"line_discount_cents"?: number,"locale"?: string,"net_cents"?: number,"organization_id": string,"quote_id": string,"row_version"?: number,"scope"?: string,"sent_at"?: string | null,"status"?: string,"subtotal_cents"?: number,"tax_cents"?: number,"tax_config"?: NonNullable<Json>,"terms"?: string,"total_cents"?: number,"valid_until": string,"version_number": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"deposit_requested_cents"?: number,"discount_approved_by"?: string | null,"discount_cents"?: number,"discount_requested_by"?: string | null,"discount_type"?: string,"discount_value"?: number,"exclusions"?: string,"id"?: string,"is_current"?: boolean,"line_discount_cents"?: number,"locale"?: string,"net_cents"?: number,"organization_id"?: string,"quote_id"?: string,"row_version"?: number,"scope"?: string,"sent_at"?: string | null,"status"?: string,"subtotal_cents"?: number,"tax_cents"?: number,"tax_config"?: NonNullable<Json>,"terms"?: string,"total_cents"?: number,"valid_until"?: string,"version_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_versions_organization_id_quote_id_fkey"
      columns: ["organization_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"current_version_id": string | null,"customer_id": string,"id": string,"number": string,"opportunity_id": string | null,"organization_id": string,"row_version": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"current_version_id"?: string | null,"customer_id": string,"id"?: string,"number": string,"opportunity_id"?: string | null,"organization_id": string,"row_version"?: number,"title": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"current_version_id"?: string | null,"customer_id"?: string,"id"?: string,"number"?: string,"opportunity_id"?: string | null,"organization_id"?: string,"row_version"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_organization_id_current_version_id_fkey"
      columns: ["organization_id","current_version_id"]
isOneToOne: false
      referencedRelation: "quote_versions"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "quotes_organization_id_customer_id_fkey"
      columns: ["organization_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "quotes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_organization_id_opportunity_id_fkey"
      columns: ["organization_id","opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"service_items": {
                  Row: {
                    "active": boolean,"category": string,"description": string,"id": string,"name": string,"organization_id": string,"row_version": number,"unit": string,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category"?: string,"description"?: string,"id"?: string,"name": string,"organization_id": string,"row_version"?: number,"unit"?: string,"unit_price_cents": number
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"description"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"row_version"?: number,"unit"?: string,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_items_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"site_visits": {
                  Row: {
                    "assignee_id": string | null,"created_at": string,"id": string,"notes": string,"opportunity_id": string,"organization_id": string,"scheduled_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"created_at"?: string,"id"?: string,"notes"?: string,"opportunity_id": string,"organization_id": string,"scheduled_at": string,"status"?: string
                  }
                  Update: {
                    "assignee_id"?: string | null,"created_at"?: string,"id"?: string,"notes"?: string,"opportunity_id"?: string,"organization_id"?: string,"scheduled_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_visits_organization_id_assignee_id_fkey"
      columns: ["organization_id","assignee_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "site_visits_organization_id_opportunity_id_fkey"
      columns: ["organization_id","opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"tax_snapshots": {
                  Row: {
                    "amount_cents": number,"id": string,"name": string,"organization_id": string,"quote_version_id": string,"rate_bps": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"id"?: string,"name": string,"organization_id": string,"quote_version_id": string,"rate_bps": number
                  }
                  Update: {
                    "amount_cents"?: number,"id"?: string,"name"?: string,"organization_id"?: string,"quote_version_id"?: string,"rate_bps"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "tax_snapshots_organization_id_quote_version_id_fkey"
      columns: ["organization_id","quote_version_id"]
isOneToOne: false
      referencedRelation: "quote_versions"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "qf_bootstrap_demo":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"qf_cleanup_demo":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"qf_command":
{ Args: { "payload": Json }; Returns: Json
                           },
"qf_complete_identity_cleanup":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"qf_configure_environment":
{ Args: { "p_demo_enabled": boolean }; Returns: undefined
                           },
"qf_dashboard":
{ Args: { "p_organization_id": string }; Returns: Json
                           },
"qf_provision_demo_actor":
{ Args: { "p_actor_role": string,"p_actor_user_id": string,"p_lease_id": string,"p_owner_user_id": string }; Returns: Json
                           },
"qf_public_business":
{ Args: { "p_slug": string }; Returns: Json
                           },
"qf_rate_limit":
{ Args: { "p_key": string,"p_limit"?: number,"p_scope": string,"p_window_seconds"?: number }; Returns: boolean
                           },
"qf_request_quote":
{ Args: { "p_payload": Json,"p_slug": string }; Returns: Json
                           },
"qf_reserve_demo_actor":
{ Args: { "p_actor_role": string,"p_owner_user_id": string }; Returns: Json
                           },
"qf_reset_demo":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
