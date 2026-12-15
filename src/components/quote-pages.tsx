"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCheck,
  Copy,
  Eye,
  FileText,
  Mail,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  calculateQuote,
  formatMoney,
  formatRate,
  moneyInput,
  parseMoney,
  roundHalfUp,
} from "@/lib/domain/money";
import { formatDate } from "@/lib/domain/dates";
import { translate } from "@/lib/domain/i18n";
import type {
  DiscountType,
  QuoteLineInput,
  TaxInput,
} from "@/lib/domain/types";
import {
  api,
  Button,
  ButtonLink,
  currentVersion,
  customerName,
  Empty,
  errorMessage,
  Field,
  Loading,
  Modal,
  Notice,
  PageHeading,
  Pagination,
  PdfLink,
  Select,
  StatusBadge,
  useResource,
  useWorkspace,
  type OpportunityData,
  type QuoteData,
  type ServiceData,
  type VersionData,
} from "./common";
import { DemoActorSwitch, PublicShell } from "./shell";
import { CommandButton, MutationForm, stringValue } from "./workflow";
import { useUi, useUnsavedChanges } from "./ui-context";

export function QuotesPage() {
  const { t, locale } = useUi();
  const { href } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [page, setPage] = useState(1);
  const [create, setCreate] = useState(params.get("new") === "1");
  const list = useResource<QuoteData>("quotes", { search, status, page });
  const opportunities = useResource<OpportunityData>("opportunities");
  return (
    <>
      <PageHeading
        eyebrow={t("Quotes")}
        title={t("Build a clear proposal.")}
        description={t(
          "Exact totals, version history and a proposal your customer can understand.",
        )}
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus size={17} />
            {t("New quote")}
          </Button>
        }
      />
      <section className="table-panel">
        <div className="filter-bar">
          <Field label={t("Search")}>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </Field>
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label={t("Status")}
          >
            <option value="">{t("All statuses")}</option>
            {["draft", "sent", "approved", "rejected", "expired"].map(
              (value) => (
                <option key={value} value={value}>
                  {t(
                    (
                      {
                        draft: "Draft",
                        sent: "Sent",
                        approved: "Approved",
                        rejected: "Rejected",
                        expired: "Expired",
                      } as Record<string, string>
                    )[value],
                  )}
                </option>
              ),
            )}
          </Select>
        </div>
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <Notice tone="error">{errorMessage(list.error, t)}</Notice>
        ) : list.data.length ? (
          <div className="responsive-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("Quote")}</th>
                  <th>{t("Customer")}</th>
                  <th>{t("Status")}</th>
                  <th>{t("Valid until")}</th>
                  <th className="align-right">{t("Total")} · CAD</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.data.map((quote) => {
                  const version = currentVersion(quote);
                  return (
                    <tr key={quote.id}>
                      <td>
                        <Link
                          className="record-link"
                          href={href(`/app/quotes/${quote.id}`)}
                        >
                          <span className="record-initial">
                            <FileText size={19} />
                          </span>
                          <span>
                            <strong>{quote.title}</strong>
                            <small>
                              {quote.number} · v{version?.version_number ?? 1}
                            </small>
                          </span>
                        </Link>
                      </td>
                      <td>{customerName(quote)}</td>
                      <td>
                        <StatusBadge status={version?.status ?? "draft"} />
                      </td>
                      <td className="muted">
                        {version?.valid_until
                          ? formatDate(version.valid_until, locale)
                          : "—"}
                      </td>
                      <td className="align-right tabular">
                        <strong>
                          {formatMoney(version?.total_cents ?? 0, locale)}
                        </strong>
                      </td>
                      <td>
                        <Link
                          className="icon-button"
                          aria-label={`${t("View proposal")}: ${quote.number}`}
                          href={href(`/app/quotes/${quote.id}`)}
                        >
                          ↗
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
        <Pagination page={page} count={list.count} onPage={setPage} />
      </section>
      <Modal open={create} onOpenChange={setCreate} title={t("New quote")}>
        <MutationForm
          action="create_quote"
          payload={(form) => ({
            opportunity_id: stringValue(form, "opportunity_id"),
            title: stringValue(form, "title"),
          })}
          onSuccess={(result) => {
            const id =
              typeof result.id === "string"
                ? result.id
                : typeof result.quote_id === "string"
                  ? result.quote_id
                  : "";
            setCreate(false);
            if (id) router.push(href(`/app/quotes/${id}/edit`));
            else list.refresh();
          }}
          onCancel={() => setCreate(false)}
          submit="Create quote"
        >
          <Field label={t("Opportunity")}>
            <Select name="opportunity_id" required>
              <option value="">{t("Select opportunity")}</option>
              {opportunities.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.number} · {item.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Title")}>
            <input name="title" required maxLength={200} />
          </Field>
        </MutationForm>
      </Modal>
    </>
  );
}

export function ProposalDocument({
  quote,
  version,
}: {
  quote: QuoteData;
  version: VersionData;
}) {
  const { t, locale } = useUi();
  const { session } = useWorkspace();
  const lines = version.lines ?? version.quote_lines ?? [];
  return (
    <article className="proposal-document">
      <header className="proposal-doc-top">
        <div className="proposal-doc-brand">
          {session.organization?.name ?? "QuoteFlow"}
          <small>{t("Prepared by")}</small>
        </div>
        <div>
          <span className="eyebrow">{t("Proposal")}</span>
          <strong>{quote.number}</strong>
          <small>
            {t("Version")} {version.version_number}
          </small>
        </div>
      </header>
      <div className="proposal-doc-rule" />
      <div className="proposal-intro">
        <div>
          <span className="eyebrow">{t("Prepared for")}</span>
          <h2>{customerName(quote)}</h2>
          <p>{quote.title}</p>
        </div>
        <div className="proposal-valid">
          <span>{t("Valid until")}</span>
          <strong>{formatDate(version.valid_until, locale)}</strong>
          <StatusBadge status={version.status} />
        </div>
      </div>
      <section>
        <h3>{t("Scope of work")}</h3>
        <p className="pre-wrap">{version.scope || "—"}</p>
      </section>
      <section className="proposal-lines">
        <table>
          <thead>
            <tr>
              <th>{t("Description")}</th>
              <th className="align-right">{t("Quantity")}</th>
              <th className="align-right">{t("Unit price (CAD)")}</th>
              <th className="align-right">{t("Amount")}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              let total = 0;
              try {
                total = calculateQuote({ lines: [line] }).net_cents;
              } catch {
                /* Server snapshots remain authoritative. */
              }
              return (
                <tr key={line.id ?? index}>
                  <td>
                    {line.description}
                    <small>
                      {line.unit}
                      {line.discount_type !== "none" &&
                        ` · ${t("Discount")}: ${line.discount_type === "percentage" ? formatRate(line.discount_value, locale) : formatMoney(line.discount_value, locale)}`}
                    </small>
                  </td>
                  <td className="align-right">{line.quantity}</td>
                  <td className="align-right">
                    {formatMoney(line.unit_price_cents, locale)}
                  </td>
                  <td className="align-right">{formatMoney(total, locale)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <div className="proposal-totals">
        <div>
          <span>{t("Subtotal")}</span>
          <strong>{formatMoney(version.subtotal_cents, locale)}</strong>
        </div>
        {version.line_discount_cents > 0 && (
          <div>
            <span>
              {t("Discount")} · {t("Line items")}
            </span>
            <span>−{formatMoney(version.line_discount_cents, locale)}</span>
          </div>
        )}
        {version.discount_cents > 0 && (
          <div>
            <span>
              {t("Global discount")}
              {version.discount_type === "percentage"
                ? ` · ${formatRate(version.discount_value, locale)}`
                : ""}
            </span>
            <span>−{formatMoney(version.discount_cents, locale)}</span>
          </div>
        )}
        <div>
          <span>{t("Net amount")}</span>
          <span>{formatMoney(version.net_cents, locale)}</span>
        </div>
        <div>
          <span>
            {t("Tax")}{" "}
            {version.tax_config
              .map((tax) => formatRate(tax.rate_bps, locale))
              .join(" + ")}
          </span>
          <span>{formatMoney(version.tax_cents, locale)}</span>
        </div>
        <div className="grand-total">
          <span>
            {t("Total")} <small>CAD</small>
          </span>
          <strong>{formatMoney(version.total_cents, locale)}</strong>
        </div>
        {version.deposit_requested_cents > 0 && (
          <div>
            <span>{t("Deposit requested")}</span>
            <strong>
              {formatMoney(version.deposit_requested_cents, locale)}
            </strong>
          </div>
        )}
      </div>
      <div className="proposal-terms-grid">
        <section>
          <h3>{t("Exclusions")}</h3>
          <p className="pre-wrap">{version.exclusions || "—"}</p>
        </section>
        <section>
          <h3>{t("Commercial terms")}</h3>
          <p className="pre-wrap">{version.terms || "—"}</p>
        </section>
      </div>
      <footer className="proposal-doc-footer">
        <span>QuoteFlow ↗</span>
        {session.demo && (
          <small>
            {t("Prices and taxes are fictional examples, not tax advice.")}
          </small>
        )}
      </footer>
    </article>
  );
}

export function QuoteDetailPage({
  id,
  portal = false,
}: {
  id: string;
  portal?: boolean;
}) {
  const router = useRouter();
  const { t, locale } = useUi();
  const { href, session } = useWorkspace();
  const result = useResource<QuoteData>("quotes", { id });
  const [selected, setSelected] = useState("");
  const [modal, setModal] = useState<
    "send" | "payment" | "decision" | "email" | "archive" | null
  >(null);
  const [decision, setDecision] = useState("approved");
  const [copied, setCopied] = useState(false);
  if (result.loading) return <Loading />;
  if (result.error)
    return <Notice tone="error">{errorMessage(result.error, t)}</Notice>;
  const quote = result.record;
  if (!quote) return <Empty />;
  const current = currentVersion(quote);
  const versions =
    quote.versions ?? quote.quote_versions ?? (current ? [current] : []);
  const version =
    !portal && selected
      ? (versions.find((item) => item.id === selected) ?? current)
      : current;
  if (!version) return <Empty />;
  const discountLimit = session.organization?.discount_limit_bps ?? 1000;
  const allowedDiscount = roundHalfUp(
    BigInt(version.subtotal_cents) * BigInt(discountLimit),
    10000n,
  );
  const pendingDiscount =
    !version.discount_approved_by &&
    (BigInt(version.line_discount_cents) + BigInt(version.discount_cents) >
      allowedDiscount ||
      (version.discount_type === "percentage" &&
        version.discount_value > discountLimit));
  const customerActor = session.membership?.role === "customer";
  const paid = (quote.payment_records ?? quote.payments ?? []).reduce(
    (sum, payment) => sum + payment.amount_cents,
    0,
  );
  const draftEmail = `${t("Subject")}: ${quote.number} · ${quote.title}\n\n${customerName(quote)},\n\n${t("Review proposal")}: ${quote.number}\n${t("Total")}: CAD ${formatMoney(version.total_cents, locale)}\n${t("Valid until")}: ${formatDate(version.valid_until, locale)}\n\n${session.organization?.name ?? "QuoteFlow"}`;
  const content = (
    <>
      <Link className="back-link" href={portal ? "/" : href("/app/quotes")}>
        ← {t(portal ? "Back to QuoteFlow" : "Quotes")}
      </Link>
      <PageHeading
        eyebrow={`${quote.number} / ${t("Version")} ${version.version_number}`}
        title={portal ? t("Review proposal") : quote.title}
        description={portal ? quote.title : customerName(quote)}
        action={
          <>
            <PdfLink quote={quote} version={version} />
            {!portal && (
              <ButtonLink href={href(`/app/quotes/${id}/edit`)}>
                {t("Edit")}
              </ButtonLink>
            )}
          </>
        }
      />
      {!portal && (
        <div className="quote-toolbar">
          <div>
            <StatusBadge status={version.status} />
            {session.demo && (
              <span className="text-small muted">
                {t("Demo — fictional data")}
              </span>
            )}
          </div>
          <div>
            {versions.length > 1 && (
              <Select
                aria-label={t("Version history")}
                value={version.id}
                onChange={(event) => setSelected(event.target.value)}
              >
                {versions.map((item) => (
                  <option value={item.id} key={item.id}>
                    v{item.version_number} ·{" "}
                    {t(
                      (
                        {
                          draft: "Draft",
                          sent: "Sent",
                          approved: "Approved",
                          rejected: "Rejected",
                          expired: "Expired",
                          superseded: "Superseded",
                        } as Record<string, string>
                      )[item.status],
                    )}
                  </option>
                ))}
              </Select>
            )}
            <Button variant="ghost" onClick={() => setModal("email")}>
              <Mail size={16} />
              {t("Prepare email")}
            </Button>
          </div>
        </div>
      )}
      {pendingDiscount && !portal && (
        <Notice>
          {t("Pending owner review")}
          {session.membership?.role === "owner" &&
          version.created_by === session.user?.id ? (
            <div className="stack-form">
              <Button disabled variant="secondary">
                {t("Approve discount")}
              </Button>
              <p className="text-small">
                {t("Discount review requires another owner account.")}
              </p>
            </div>
          ) : (
            session.membership?.role === "owner" && (
              <CommandButton
                action="review_discount"
                payload={{
                  id,
                  version_id: version.id,
                  expected_version: version.row_version,
                }}
                onSuccess={result.refresh}
              >
                {t("Approve discount")}
              </CommandButton>
            )
          )}
        </Notice>
      )}
      <div className={`proposal-layout ${portal ? "portal-proposal" : ""}`}>
        <ProposalDocument quote={quote} version={version} />
        <aside className="proposal-actions">
          <div className="detail-section">
            <span className="eyebrow">
              {t(portal ? "Your next steps" : "Actions")}
            </span>
            <h2>
              {t(
                portal ? "About this proposal" : "Keep the conversation moving",
              )}
            </h2>
            {portal ? (
              <>
                <p>
                  {t(
                    "Commercial approval is recorded with your authenticated identity, version and timestamp.",
                  )}
                </p>
                {version.status === "sent" &&
                version.is_current &&
                customerActor ? (
                  <div className="stack-buttons">
                    <Button
                      onClick={() => {
                        setDecision("approved");
                        setModal("decision");
                      }}
                    >
                      <CheckCheck size={17} />
                      {t("Approve proposal")}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setDecision("changes_requested");
                        setModal("decision");
                      }}
                    >
                      {t("Request changes")}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setDecision("rejected");
                        setModal("decision");
                      }}
                    >
                      {t("Reject proposal")}
                    </Button>
                  </div>
                ) : version.status === "sent" && version.is_current ? (
                  <Notice>
                    {t(
                      session.demo
                        ? "Switch to the customer perspective to approve, reject or request changes."
                        : "Only the authenticated customer can approve, reject or request changes.",
                    )}
                  </Notice>
                ) : (
                  <Notice>
                    {t("This proposal is no longer available for a decision.")}
                  </Notice>
                )}
              </>
            ) : (
              <div className="stack-buttons">
                {version.status === "draft" && (
                  <Button
                    onClick={() => setModal("send")}
                    disabled={pendingDiscount}
                  >
                    <Send size={17} />
                    {t(
                      session.demo
                        ? "Simulate delivery"
                        : "Record manual delivery",
                    )}
                  </Button>
                )}
                <ButtonLink
                  href={href(`/portal/quotes/${id}`)}
                  variant="secondary"
                >
                  <Eye size={17} />
                  {t("Open customer portal")}
                </ButtonLink>
                {version.status === "approved" && (
                  <CommandButton
                    action="convert_job"
                    payload={{ id }}
                    onSuccess={result.refresh}
                  >
                    <CheckCheck size={17} />
                    {t("Convert to job")}
                  </CommandButton>
                )}
              </div>
            )}
          </div>
          {portal && !!quote.customer_messages?.length && (
            <section className="detail-section">
              <h3>{t("Customer message")}</h3>
              {quote.customer_messages.map((message) => (
                <article className="portal-message" key={message.id}>
                  <small>
                    {formatDate(
                      message.created_at,
                      locale,
                      session.organization?.timezone,
                    )}
                  </small>
                  <p className="pre-wrap">{message.body}</p>
                </article>
              ))}
            </section>
          )}
          {portal && !!quote.shared_attachments?.length && (
            <section className="detail-section">
              <h3>{t("Attachments")}</h3>
              {quote.shared_attachments.map((file) => (
                <a
                  className="text-link"
                  href={`/api/attachments/${file.id}`}
                  key={file.id}
                >
                  {file.filename ?? file.name ?? t("Attachments")} ↗
                </a>
              ))}
            </section>
          )}
          {!portal && (
            <div className="detail-section">
              <div className="section-title-row">
                <h3>{t("Deposit requested")}</h3>
                <strong>
                  {formatMoney(version.deposit_requested_cents ?? 0, locale)}
                </strong>
              </div>
              <dl className="payment-detail">
                <div>
                  <dt>{t("Deposit received")}</dt>
                  <dd>{formatMoney(paid, locale)}</dd>
                </div>
                <div>
                  <dt>{t("Status")}</dt>
                  <dd>
                    {t(
                      !paid
                        ? "Pending"
                        : paid < version.deposit_requested_cents
                          ? "Partially recorded"
                          : "Recorded",
                    )}
                  </dd>
                </div>
              </dl>
              <p className="text-small muted">
                {t(
                  "No payment integration is configured. Record only money received outside QuoteFlow.",
                )}
              </p>
              <Button variant="secondary" onClick={() => setModal("payment")}>
                {t("Record deposit")}
              </Button>
            </div>
          )}
          {!portal && (
            <div className="detail-section">
              <h3>{t("Version history")}</h3>
              {versions.map((item) => (
                <button
                  key={item.id}
                  className={`version-history-item ${version.id === item.id ? "active" : ""}`}
                  onClick={() => setSelected(item.id)}
                >
                  <span>v{item.version_number}</span>
                  <StatusBadge status={item.status} />
                </button>
              ))}
              <p className="text-small muted">
                {t(
                  "Changes to a sent proposal create a new version. Previous versions remain in the history.",
                )}
              </p>
              {["owner", "coordinator", "estimator"].includes(
                session.membership?.role ?? "",
              ) && (
                <Button variant="danger" onClick={() => setModal("archive")}>
                  {t("Archive quote")}
                </Button>
              )}
            </div>
          )}
        </aside>
      </div>
      <Modal
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
        title={t(
          modal === "archive"
            ? "Archive quote"
            : modal === "send"
              ? session.demo
                ? "Simulate delivery"
                : "Record manual delivery"
              : modal === "payment"
                ? "Record deposit"
                : modal === "email"
                  ? "Prepare an email draft"
                  : "Confirmation",
        )}
      >
        {modal === "archive" ? (
          <MutationForm
            action="archive_quote"
            payload={() => ({ id })}
            onSuccess={() => {
              router.push(href("/app/quotes"));
              router.refresh();
            }}
            onCancel={() => setModal(null)}
            submit="Archive quote"
          >
            <Notice>
              {t(
                "Archiving hides this quote from active lists and keeps every version and its history.",
              )}
            </Notice>
          </MutationForm>
        ) : modal === "send" ? (
          <MutationForm
            action="send_quote"
            payload={(form) => ({
              id,
              version_id: version.id,
              expected_version: version.row_version,
              delivery_mode: session.demo ? "simulated" : "manual",
              manual_reference: stringValue(form, "note"),
            })}
            onSuccess={() => {
              result.refresh();
              setModal(null);
            }}
            onCancel={() => setModal(null)}
            submit={
              session.demo ? "Simulate delivery" : "Record manual delivery"
            }
          >
            <Notice>
              {t(
                session.demo
                  ? "No external message was sent."
                  : "A manual delivery record confirms that you shared this proposal outside the app. It does not send email.",
              )}
            </Notice>
            <Field label={t("Notes")}>
              <textarea name="note" required={!session.demo} maxLength={1000} />
            </Field>
          </MutationForm>
        ) : modal === "payment" ? (
          <MutationForm
            action="record_payment"
            payload={(form) => ({
              quote_id: id,
              amount_cents: parseMoney(stringValue(form, "amount")),
              reference: stringValue(form, "reference"),
            })}
            onSuccess={() => {
              result.refresh();
              setModal(null);
            }}
            onCancel={() => setModal(null)}
            submit="Record deposit"
          >
            <Notice>
              {t(
                "No payment integration is configured. Record only money received outside QuoteFlow.",
              )}
            </Notice>
            <Field label={`${t("Amount")} · CAD`}>
              <input
                name="amount"
                required
                inputMode="decimal"
                pattern="[0-9]+([.][0-9]{1,2})?"
                defaultValue={moneyInput(
                  Math.max(0, version.deposit_requested_cents - paid),
                )}
              />
            </Field>
            <Field label={t("Payment reference")}>
              <input name="reference" required maxLength={200} />
            </Field>
          </MutationForm>
        ) : modal === "decision" ? (
          <MutationForm
            action="decide_quote"
            payload={(form) => ({
              id,
              version_id: version.id,
              decision,
              comment: stringValue(form, "comment"),
              confirmation:
                decision === "approved"
                  ? t(
                      "I approve this version and its scope, exclusions, total and commercial terms.",
                    )
                  : "",
            })}
            onSuccess={() => {
              result.refresh();
              setModal(null);
            }}
            onCancel={() => setModal(null)}
            submit={
              decision === "approved"
                ? "Approve proposal"
                : decision === "rejected"
                  ? "Reject proposal"
                  : "Request changes"
            }
          >
            <Field label={t("Comment")}>
              <textarea
                name="comment"
                maxLength={4000}
                required={decision !== "approved"}
              />
            </Field>
            {decision === "approved" && (
              <label className="check-field">
                <input type="checkbox" required />
                {t(
                  "I approve this version and its scope, exclusions, total and commercial terms.",
                )}
              </label>
            )}
            <p className="text-small muted">
              {t(
                "Commercial approval is recorded with your authenticated identity, version and timestamp.",
              )}
            </p>
          </MutationForm>
        ) : (
          <div className="stack-form">
            <Notice>
              {t(
                "Review and copy this draft. External delivery is not configured.",
              )}
            </Notice>
            <Field label={t("Message")}>
              <textarea rows={10} defaultValue={draftEmail} id="email-draft" />
            </Field>
            <Button
              onClick={async () => {
                const value =
                  (
                    document.getElementById(
                      "email-draft",
                    ) as HTMLTextAreaElement | null
                  )?.value ?? draftEmail;
                await navigator.clipboard.writeText(value);
                setCopied(true);
              }}
            >
              <Copy size={17} />
              {t(copied ? "Copied" : "Copy draft")}
            </Button>
          </div>
        )}
      </Modal>
    </>
  );
  return portal ? (
    <PublicShell>
      <div className="portal-container">
        <DemoActorSwitch />
        {session.demo && <Notice>{t("Demo — fictional data")}</Notice>}
        {content}
      </div>
    </PublicShell>
  ) : (
    content
  );
}

type EditorLine = {
  key: string;
  description: string;
  quantity: string;
  unit: string;
  price: string;
  discount_type: DiscountType;
  discount: string;
};
function toEditorLine(line?: QuoteLineInput): EditorLine {
  return {
    key: crypto.randomUUID(),
    description: line?.description ?? "",
    quantity: String(line?.quantity ?? "1"),
    unit: line?.unit ?? "hour",
    price: moneyInput(line?.unit_price_cents ?? 0),
    discount_type: line?.discount_type ?? "none",
    discount: moneyInput(line?.discount_value ?? 0),
  };
}
export function QuoteEditorPage({ id }: { id: string }) {
  const record = useResource<QuoteData>("quotes", { id });
  const { t } = useUi();
  if (record.loading) return <Loading />;
  if (record.error)
    return <Notice tone="error">{errorMessage(record.error, t)}</Notice>;
  const quote = record.record;
  if (!quote) return <Empty />;
  return <QuoteEditor quote={quote} key={`${quote.id}:${quote.row_version}`} />;
}
function QuoteEditor({ quote }: { quote: QuoteData }) {
  const { t, locale, online } = useUi();
  const { href, session, preview } = useWorkspace();
  const router = useRouter();
  const version = currentVersion(quote);
  const catalogue = useResource<ServiceData>("service_items");
  const [lines, setLines] = useState<EditorLine[]>(() =>
    (version?.lines ?? version?.quote_lines ?? [])
      .map(toEditorLine)
      .concat(
        version?.lines?.length || version?.quote_lines?.length
          ? []
          : [toEditorLine()],
      ),
  );
  const [discountType, setDiscountType] = useState<DiscountType>(
    version?.discount_type ?? "none",
  );
  const [discount, setDiscount] = useState(
    moneyInput(version?.discount_value ?? 0),
  );
  const [taxes, setTaxes] = useState(() =>
    (version?.tax_config ?? session.organization?.tax_config ?? []).map(
      (tax) => ({ name: tax.name, rate: moneyInput(tax.rate_bps) }),
    ),
  );
  const [scope, setScope] = useState(version?.scope ?? "");
  const [exclusions, setExclusions] = useState(version?.exclusions ?? "");
  const [terms, setTerms] = useState(version?.terms ?? "");
  const [validUntil, setValidUntil] = useState(
    () =>
      version?.valid_until ??
      new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
  );
  const [deposit, setDeposit] = useState(
    moneyInput(version?.deposit_requested_cents ?? 0),
  );
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useUnsavedChanges(dirty);
  const calculation = useMemo(() => {
    try {
      const inputLines: QuoteLineInput[] = lines.map((line) => ({
        description: line.description,
        quantity: line.quantity,
        unit: line.unit,
        unit_price_cents: parseMoney(line.price.replace(",", ".")),
        discount_type: line.discount_type,
        discount_value:
          line.discount_type === "none"
            ? 0
            : parseMoney(line.discount.replace(",", ".")),
      }));
      const inputTaxes: TaxInput[] = taxes.map((tax) => ({
        name: tax.name,
        rate_bps: parseMoney(tax.rate.replace(",", ".")),
      }));
      const discountValue =
        discountType === "none" ? 0 : parseMoney(discount.replace(",", "."));
      return {
        result: calculateQuote({
          lines: inputLines,
          discount_type: discountType,
          discount_value: discountValue,
          taxes: inputTaxes,
        }),
        inputLines,
        inputTaxes,
        discountValue,
        error: "",
      };
    } catch (reason) {
      return {
        result: null,
        inputLines: [],
        inputTaxes: [],
        discountValue: 0,
        error: translate(
          locale,
          reason instanceof Error
            ? (reason.message as Parameters<typeof translate>[1])
            : "invalid_input",
        ),
      };
    }
  }, [lines, taxes, discountType, discount, locale]);
  function updateLine(key: string, changes: Partial<EditorLine>) {
    setLines((current) =>
      current.map((line) =>
        line.key === key ? { ...line, ...changes } : line,
      ),
    );
    setDirty(true);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!calculation.result) {
      setError(calculation.error);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/api/commands", {
        action: "save_quote",
        id: quote.id,
        expected_version: version?.row_version ?? 1,
        lines: calculation.inputLines,
        discount_type: discountType,
        discount_value: calculation.discountValue,
        taxes: calculation.inputTaxes,
        scope,
        exclusions,
        terms,
        valid_until: validUntil,
        locale,
        deposit_requested_cents: parseMoney(deposit.replace(",", ".")),
      });
      setDirty(false);
      router.push(href(`/app/quotes/${quote.id}`));
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  const previewVersion: VersionData | null =
    calculation.result && version
      ? {
          ...version,
          ...calculation.result,
          lines: calculation.inputLines,
          tax_config: calculation.inputTaxes,
          scope,
          exclusions,
          terms,
          valid_until: validUntil,
          discount_type: discountType,
          discount_value: calculation.discountValue,
          deposit_requested_cents: (() => {
            try {
              return parseMoney(deposit);
            } catch {
              return 0;
            }
          })(),
        }
      : null;
  return (
    <>
      <Link className="back-link" href={href(`/app/quotes/${quote.id}`)}>
        ← {quote.number}
      </Link>
      <PageHeading
        eyebrow={`${quote.number} / ${t("Quote editor")}`}
        title={quote.title}
        description={customerName(quote)}
        action={
          <Button
            variant="secondary"
            onClick={() => {
              if (formRef.current?.reportValidity()) setPreviewOpen(true);
            }}
            disabled={!calculation.result}
          >
            <Eye size={17} />
            {t("Preview")}
          </Button>
        }
      />
      {version && version.status !== "draft" && (
        <Notice>
          {t(
            "Changes to a sent proposal create a new version. Previous versions remain in the history.",
          )}
        </Notice>
      )}
      {preview && (
        <Notice>
          {t(
            "This sample is read-only. Start an authenticated demo to make changes.",
          )}
        </Notice>
      )}
      <form
        data-qf-dirty={dirty}
        onSubmit={save}
        ref={formRef}
        onChange={() => setDirty(true)}
        className="quote-editor-form"
      >
        <div className="editor-main">
          <section className="detail-section">
            <div className="section-title-row">
              <h2>{t("Line items")}</h2>
              <Select
                aria-label={t("From catalogue")}
                value=""
                onChange={(event) => {
                  const item = catalogue.data.find(
                    (service) => service.id === event.target.value,
                  );
                  if (item) {
                    setLines((current) => [
                      ...current,
                      toEditorLine({
                        description: item.name,
                        quantity: "1",
                        unit: item.unit,
                        unit_price_cents: item.unit_price_cents,
                        discount_type: "none",
                        discount_value: 0,
                      }),
                    ]);
                    setDirty(true);
                  }
                }}
              >
                <option value="">+ {t("From catalogue")}</option>
                {catalogue.data.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="editor-lines">
              {lines.map((line, index) => (
                <div className="editor-line" key={line.key}>
                  <div className="editor-line-number">
                    {String(index + 1).padStart(2, "0")}
                  </div>
                  <div className="editor-line-fields">
                    <Field label={t("Item description")}>
                      <input
                        required
                        maxLength={300}
                        value={line.description}
                        onChange={(event) =>
                          updateLine(line.key, {
                            description: event.target.value,
                          })
                        }
                      />
                    </Field>
                    <div className="line-numbers">
                      <Field label={t("Quantity")}>
                        <input
                          required
                          inputMode="decimal"
                          pattern="[0-9]+([.,][0-9]{1,3})?"
                          value={line.quantity}
                          onChange={(event) =>
                            updateLine(line.key, {
                              quantity: event.target.value.replace(",", "."),
                            })
                          }
                        />
                      </Field>
                      <Field label={t("Unit")}>
                        <input
                          required
                          maxLength={30}
                          value={line.unit}
                          onChange={(event) =>
                            updateLine(line.key, { unit: event.target.value })
                          }
                        />
                      </Field>
                      <Field label={t("Unit price (CAD)")}>
                        <input
                          required
                          inputMode="decimal"
                          pattern="[0-9]+([.,][0-9]{1,2})?"
                          value={line.price}
                          onChange={(event) =>
                            updateLine(line.key, { price: event.target.value })
                          }
                        />
                      </Field>
                    </div>
                    <div className="line-discount">
                      <Field label={t("Discount")}>
                        <Select
                          value={line.discount_type}
                          onChange={(event) =>
                            updateLine(line.key, {
                              discount_type: event.target.value as DiscountType,
                            })
                          }
                        >
                          <option value="none">{t("None")}</option>
                          <option value="percentage">{t("Percentage")}</option>
                          <option value="fixed">{t("Fixed amount")}</option>
                        </Select>
                      </Field>
                      {line.discount_type !== "none" && (
                        <Field
                          label={
                            line.discount_type === "percentage" ? "%" : "CAD"
                          }
                        >
                          <input
                            required
                            inputMode="decimal"
                            pattern="[0-9]+([.,][0-9]{1,2})?"
                            value={line.discount}
                            onChange={(event) =>
                              updateLine(line.key, {
                                discount: event.target.value,
                              })
                            }
                          />
                        </Field>
                      )}
                      <strong className="line-amount">
                        {formatMoney(
                          calculation.result?.lines[index]?.net_cents ?? 0,
                          locale,
                        )}
                      </strong>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`${t("Delete")} ${t("Line items")} ${index + 1}`}
                    disabled={lines.length <= 1}
                    onClick={() => {
                      setLines((current) =>
                        current.filter((item) => item.key !== line.key),
                      );
                      setDirty(true);
                    }}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setLines((current) => [...current, toEditorLine()]);
                setDirty(true);
              }}
              disabled={lines.length >= 100}
            >
              <Plus size={16} />
              {t("Add line")}
            </Button>
          </section>
          <section className="detail-section stack-form">
            <h2>{t("About this proposal")}</h2>
            <Field label={t("Scope of work")}>
              <textarea
                rows={5}
                maxLength={12000}
                value={scope}
                onChange={(event) => setScope(event.target.value)}
              />
            </Field>
            <Field label={t("Exclusions")}>
              <textarea
                rows={3}
                maxLength={8000}
                value={exclusions}
                onChange={(event) => setExclusions(event.target.value)}
              />
            </Field>
            <Field label={t("Commercial terms")}>
              <textarea
                rows={4}
                maxLength={8000}
                value={terms}
                onChange={(event) => setTerms(event.target.value)}
              />
            </Field>
            <div className="form-grid">
              <Field label={t("Valid until")}>
                <input
                  type="date"
                  required
                  value={validUntil}
                  onChange={(event) => setValidUntil(event.target.value)}
                />
              </Field>
              <Field label={`${t("Deposit requested")} · CAD`}>
                <input
                  required
                  inputMode="decimal"
                  pattern="[0-9]+([.,][0-9]{1,2})?"
                  value={deposit}
                  onChange={(event) => setDeposit(event.target.value)}
                />
              </Field>
            </div>
          </section>
        </div>
        <aside className="editor-summary">
          <div className="detail-section">
            <span className="eyebrow">{t("Overview")}</span>
            <h2>{t("Total")}</h2>
            <div className="summary-grand">
              {formatMoney(calculation.result?.total_cents ?? 0, locale)}
              <span>CAD</span>
            </div>
            <div className="summary-breakdown">
              <div>
                <span>{t("Subtotal")}</span>
                <strong>
                  {formatMoney(calculation.result?.subtotal_cents ?? 0, locale)}
                </strong>
              </div>
              <div>
                <span>
                  {t("Discount")} · {t("Line items")}
                </span>
                <span>
                  −
                  {formatMoney(
                    calculation.result?.line_discount_cents ?? 0,
                    locale,
                  )}
                </span>
              </div>
              <div>
                <span>{t("Global discount")}</span>
                <span>
                  −
                  {formatMoney(calculation.result?.discount_cents ?? 0, locale)}
                </span>
              </div>
              <div>
                <span>{t("Tax")}</span>
                <span>
                  {formatMoney(calculation.result?.tax_cents ?? 0, locale)}
                </span>
              </div>
            </div>
            <Field label={t("Global discount")}>
              <Select
                value={discountType}
                onChange={(event) =>
                  setDiscountType(event.target.value as DiscountType)
                }
              >
                <option value="none">{t("None")}</option>
                <option value="percentage">{t("Percentage")}</option>
                <option value="fixed">{t("Fixed amount")}</option>
              </Select>
            </Field>
            {discountType !== "none" && (
              <Field label={discountType === "percentage" ? "%" : "CAD"}>
                <input
                  required
                  inputMode="decimal"
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                />
              </Field>
            )}
            <div className="tax-editor">
              <h3>{t("Tax snapshot")}</h3>
              {taxes.map((tax, index) => (
                <div className="tax-row" key={index}>
                  <Field label={t("Tax name")}>
                    <input
                      required
                      maxLength={80}
                      value={tax.name}
                      onChange={(event) =>
                        setTaxes((current) =>
                          current.map((item, i) =>
                            i === index
                              ? { ...item, name: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label="%">
                    <input
                      required
                      inputMode="decimal"
                      value={tax.rate}
                      onChange={(event) =>
                        setTaxes((current) =>
                          current.map((item, i) =>
                            i === index
                              ? { ...item, rate: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </Field>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t("Delete")}
                    onClick={() =>
                      setTaxes((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                disabled={taxes.length >= 5}
                onClick={() =>
                  setTaxes((current) => [
                    ...current,
                    { name: "", rate: "0.00" },
                  ])
                }
              >
                <Plus size={14} />
                {t("Tax")}
              </Button>
              <small>
                {t("Prices and taxes are fictional examples, not tax advice.")}
              </small>
            </div>
            {calculation.error && (
              <Notice tone="error">{calculation.error}</Notice>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <Button
              type="submit"
              busy={busy}
              disabled={!online || preview || !calculation.result}
            >
              {t("Save draft")}
              <ArrowRight size={16} />
            </Button>
            <p className="text-small muted">
              {t(
                "Changes to a sent proposal create a new version. Previous versions remain in the history.",
              )}
            </p>
          </div>
        </aside>
      </form>
      <Modal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={t("Preview")}
      >
        {previewVersion && (
          <ProposalDocument quote={quote} version={previewVersion} />
        )}
      </Modal>
    </>
  );
}
