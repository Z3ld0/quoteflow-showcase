"use client";

import Link from "next/link";
import {
  ExternalLink,
  Mail,
  Plus,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { moneyInput, parseMoney } from "@/lib/domain/money";
import { formatDate } from "@/lib/domain/dates";
import {
  Button,
  Field,
  Loading,
  Modal,
  Notice,
  PageHeading,
  Select,
  useResource,
  useWorkspace,
} from "./common";
import { CommandButton, MutationForm, stringValue } from "./workflow";
import { Preferences } from "./shell";
import { useUi } from "./ui-context";

export function SettingsPage() {
  const { t } = useUi();
  const { session, reload } = useWorkspace();
  const organization = session.organization;
  const members = useResource<{
    id: string;
    display_name: string;
    role: string;
    active: boolean;
  }>("memberships");
  const customers = useResource<{ id: string; name: string }>("customers");
  const [invite, setInvite] = useState(false);
  const [inviteRole, setInviteRole] = useState("coordinator");
  const [invitationToken, setInvitationToken] = useState("");
  const [saved, setSaved] = useState(false);
  if (!organization) return <Loading />;
  const owner = session.membership?.role === "owner";
  const tax = organization.tax_config[0];
  return (
    <>
      <PageHeading eyebrow={t("Settings")} title={t("Business details")} />
      <div className="settings-grid">
        <section className="detail-section">
          <h2>{t("Organization")}</h2>
          {owner ? (
            <MutationForm
              action="save_settings"
              payload={(form) => ({
                expected_version: organization.row_version ?? 1,
                name: stringValue(form, "name"),
                timezone: stringValue(form, "timezone"),
                locale: stringValue(form, "locale"),
                tax_config: stringValue(form, "tax_name")
                  ? [
                      {
                        name: stringValue(form, "tax_name"),
                        rate_bps: parseMoney(stringValue(form, "tax_rate")),
                      },
                    ]
                  : [],
                discount_limit_bps: parseMoney(
                  stringValue(form, "discount_limit"),
                ),
                coverage_area: stringValue(form, "coverage_area"),
                services: stringValue(form, "services")
                  .split("\n")
                  .map((value) => value.trim())
                  .filter(Boolean),
                published: form.get("published") === "on",
                retention_days: Number(stringValue(form, "retention_days")),
              })}
              onSuccess={() => {
                setSaved(true);
                reload();
              }}
            >
              <Field label={t("Name")}>
                <input
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={organization.name}
                />
              </Field>
              <div className="form-grid">
                <Field label={t("Time zone")}>
                  <Select name="timezone" defaultValue={organization.timezone}>
                    <option value="America/Vancouver">America/Vancouver</option>
                    <option value="America/Edmonton">America/Edmonton</option>
                    <option value="America/Regina">America/Regina</option>
                    <option value="America/Winnipeg">America/Winnipeg</option>
                    <option value="America/Toronto">America/Toronto</option>
                    <option value="America/Halifax">America/Halifax</option>
                    <option value="America/St_Johns">America/St_Johns</option>
                  </Select>
                </Field>
                <Field label={t("Language")}>
                  <Select name="locale" defaultValue={organization.locale}>
                    <option value="en-CA">English (Canada)</option>
                    <option value="es">Español</option>
                  </Select>
                </Field>
              </div>
              <Field label={t("Coverage area")}>
                <input
                  name="coverage_area"
                  required
                  maxLength={500}
                  defaultValue={organization.coverage_area}
                />
              </Field>
              <Field label={t("Service")} hint={t("Line items")}>
                <textarea
                  name="services"
                  required
                  rows={3}
                  defaultValue={organization.services.join("\n")}
                />
              </Field>
              <div className="settings-divider" />
              <h3>{t("Tax snapshot")}</h3>
              <Notice>
                {t("Prices and taxes are fictional examples, not tax advice.")}
              </Notice>
              <div className="form-grid">
                <Field label={t("Tax name")}>
                  <input
                    name="tax_name"
                    maxLength={80}
                    defaultValue={tax?.name ?? ""}
                  />
                </Field>
                <Field label={t("Tax rate (%)")}>
                  <input
                    name="tax_rate"
                    inputMode="decimal"
                    required
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    defaultValue={moneyInput(tax?.rate_bps ?? 0)}
                  />
                </Field>
              </div>
              <Field label={t("Discount approval limit (%)")}>
                <input
                  name="discount_limit"
                  required
                  inputMode="decimal"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  defaultValue={moneyInput(
                    organization.discount_limit_bps ?? 1000,
                  )}
                />
              </Field>
              <Field label={t("Retention days")}>
                <input
                  name="retention_days"
                  type="number"
                  min={30}
                  max={3650}
                  required
                  defaultValue={organization.retention_days ?? 365}
                />
              </Field>
              <label className="check-field">
                <input
                  name="published"
                  type="checkbox"
                  defaultChecked={organization.published}
                />
                {t("Public request page")}
              </label>
              {saved && (
                <Notice tone="success">{t("Saved successfully.")}</Notice>
              )}
            </MutationForm>
          ) : (
            <dl className="facts-grid">
              <div>
                <dt>{t("Organization")}</dt>
                <dd>{organization.name}</dd>
              </div>
              <div>
                <dt>{t("Time zone")}</dt>
                <dd>{organization.timezone}</dd>
              </div>
              <div>
                <dt>{t("Currency")}</dt>
                <dd>CAD</dd>
              </div>
            </dl>
          )}
        </section>
        <aside className="settings-side">
          <section className="detail-section">
            <h3>
              {t("Theme")} / {t("Language")}
            </h3>
            <Preferences />
            <div className="settings-divider" />
            <h3>
              <ShieldCheck size={18} />
              {t("Authentication")}
            </h3>
            <Link className="text-link" href="/mfa">
              {t("Manage two-step verification")}
              <ExternalLink size={14} />
            </Link>
            <p className="text-small muted">
              {t(
                "Keep your authenticator recovery process secure. Contact the organization owner if you lose access.",
              )}
            </p>
          </section>
          <section className="detail-section">
            <h3>{t("Public request page")}</h3>
            <Link
              className="text-link"
              href={`/request-quote/${organization.slug}`}
            >
              {t("Open request form")}
              <ExternalLink size={14} />
            </Link>
          </section>
          <section className="detail-section">
            <h3>
              <Mail size={18} />
              {t("Messaging")}
            </h3>
            <p className="text-small muted">
              {t(
                "External email delivery is not configured. Prepared messages stay in the test outbox.",
              )}
            </p>
            <Link className="text-link" href="/app/outbox">
              {t("Test outbox")}
              <ExternalLink size={14} />
            </Link>
          </section>
        </aside>
      </div>
      {owner && (
        <section className="detail-section">
          <div className="section-title-row">
            <h2>
              <UsersRound size={22} />
              {t("Team members")}
            </h2>
            <Button variant="secondary" onClick={() => setInvite(true)}>
              <Plus size={16} />
              {t("Invite member")}
            </Button>
          </div>
          {members.data.map((member) => (
            <div className="team-member" key={member.id}>
              <span className="avatar">
                {member.display_name?.slice(0, 1) ?? "M"}
              </span>
              <div>
                <strong>{member.display_name}</strong>
                <small>
                  {t(
                    member.role === "owner"
                      ? "Owner"
                      : member.role === "coordinator"
                        ? "Coordinator"
                        : "Estimator",
                  )}
                </small>
              </div>
              {member.id !== session.membership?.id &&
                member.role !== "owner" && (
                  <CommandButton
                    action="revoke_member"
                    payload={{ id: member.id }}
                    confirmation="This member will lose access to the organization."
                    variant="danger"
                    onSuccess={members.refresh}
                  >
                    {t("Revoke access")}
                  </CommandButton>
                )}
            </div>
          ))}
        </section>
      )}
      <Modal open={invite} onOpenChange={setInvite} title={t("Invite member")}>
        {invitationToken ? (
          <div className="stack-form">
            <Notice tone="success">
              {t(
                "Invitation created. Share the token securely with the intended recipient. No email was sent.",
              )}
            </Notice>
            <Field label={t("Invitation token")}>
              <textarea readOnly value={invitationToken} />
            </Field>
            <Button
              onClick={() => {
                setInvite(false);
                setInvitationToken("");
              }}
            >
              {t("Close")}
            </Button>
          </div>
        ) : (
          <MutationForm
            action="invite_member"
            payload={(form) => ({
              email: stringValue(form, "email"),
              role: inviteRole,
              ...(inviteRole === "customer"
                ? { customer_id: stringValue(form, "customer_id") }
                : {}),
            })}
            onSuccess={(result) => {
              const token =
                typeof result.token === "string"
                  ? result.token
                  : typeof result.invitation_token === "string"
                    ? result.invitation_token
                    : "";
              if (token) setInvitationToken(token);
              else {
                members.refresh();
                setInvite(false);
              }
            }}
            onCancel={() => setInvite(false)}
            submit="Invite member"
          >
            <Field label={t("Email")}>
              <input name="email" type="email" required />
            </Field>
            <Field label={t("Role")}>
              <Select
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value)}
              >
                <option value="coordinator">{t("Coordinator")}</option>
                <option value="estimator">{t("Estimator")}</option>
                <option value="customer">{t("Client")}</option>
              </Select>
            </Field>
            {inviteRole === "customer" && (
              <Field label={t("Customer")}>
                <Select name="customer_id" required>
                  {customers.data.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </MutationForm>
        )}
      </Modal>
    </>
  );
}

export function OutboxPage() {
  const { t, locale } = useUi();
  const { session } = useWorkspace();
  type Delivery = {
    id: string;
    mode?: string;
    delivery_mode?: string;
    channel?: string;
    created_at: string;
    status: string;
    quote_version_id?: string;
    prepared_body?: string;
    reference?: string;
  };
  const list = useResource<Delivery>("delivery_attempts");
  const [selected, setSelected] = useState<Delivery | null>(null);
  return (
    <>
      <PageHeading
        eyebrow={t("Messaging")}
        title={t("Test outbox")}
        description={t(
          "External email delivery is not configured. Prepared messages stay in the test outbox.",
        )}
      />
      <Notice>{t("No external message was sent.")}</Notice>
      <section className="detail-section">
        {list.loading ? (
          <Loading />
        ) : list.data.length ? (
          list.data.map((delivery) => (
            <div className="team-member" key={delivery.id}>
              <FileTextIcon />
              <div>
                <strong>
                  {t(
                    (delivery.mode ??
                      delivery.delivery_mode ??
                      delivery.channel) === "manual"
                      ? "Manual delivery"
                      : "Simulated delivery",
                  )}
                </strong>
                <small>
                  {formatDate(
                    delivery.created_at,
                    locale,
                    session.organization?.timezone,
                  )}
                </small>
              </div>
              <span>
                {t(
                  delivery.status === "recorded"
                    ? "Recorded"
                    : "Simulated delivery",
                )}
              </span>
              <Button variant="ghost" onClick={() => setSelected(delivery)}>
                {t("Details")}
              </Button>
            </div>
          ))
        ) : (
          <p className="muted">{t("No records yet")}</p>
        )}
      </section>
      <Modal
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={t("Test outbox")}
      >
        <Notice>{t("No external message was sent.")}</Notice>
        <Field label={t("Message")}>
          <textarea
            rows={8}
            readOnly
            value={selected?.prepared_body || selected?.reference || "—"}
          />
        </Field>
      </Modal>
    </>
  );
}
function FileTextIcon() {
  return <Mail size={20} />;
}
