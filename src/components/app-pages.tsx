"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatMoney, moneyInput, parseMoney } from "@/lib/domain/money";
import { formatDate, formatDateTime } from "@/lib/domain/dates";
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
  Select,
  StatusBadge,
  useResource,
  useWorkspace,
  type CustomerData,
  type FollowUpData,
  type OpportunityData,
  type QuoteData,
  type ServiceData,
} from "./common";
import {
  CommandButton,
  dateTimeValue,
  MutationForm,
  optionalValue,
  stringValue,
} from "./workflow";
import { useDeviceTimeZone, useUi } from "./ui-context";

function useFilters() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  return {
    search,
    setSearch,
    debouncedSearch,
    status,
    setStatus: (value: string) => {
      setStatus(value);
      setPage(1);
    },
    page,
    setPage,
  };
}
function ResultError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useUi();
  return (
    <Notice tone="error">
      {errorMessage(error, t)}{" "}
      <button onClick={retry} className="inline-link">
        {t("Try again")}
      </button>
    </Notice>
  );
}
function FilterBar({
  search,
  onSearch,
  status,
  onStatus,
  statuses,
  placeholder = "Search",
}: {
  search: string;
  onSearch: (value: string) => void;
  status?: string;
  onStatus?: (value: string) => void;
  statuses?: string[];
  placeholder?: string;
}) {
  const { t } = useUi();
  return (
    <div className="filter-bar">
      <label className="search-input">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">{t(placeholder)}</span>
        <input
          type="search"
          aria-label={t(placeholder)}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={t(placeholder)}
        />
        {search && (
          <button onClick={() => onSearch("")} aria-label={t("Close")}>
            <X size={15} />
          </button>
        )}
      </label>
      {onStatus && (
        <Select
          value={status}
          onChange={(event) => onStatus(event.target.value)}
          aria-label={t("Status")}
        >
          <option value="">{t("All statuses")}</option>
          {statuses?.map((value) => (
            <option value={value} key={value}>
              {t(
                (
                  {
                    new: "New",
                    qualified: "Qualified",
                    visit: "Site visit",
                    quote: "Quoted",
                    won: "Won",
                    lost: "Lost",
                    draft: "Draft",
                    sent: "Sent",
                    approved: "Approved",
                    expired: "Expired",
                    rejected: "Rejected",
                  } as Record<string, string>
                )[value] ?? value,
              )}
            </option>
          ))}
        </Select>
      )}
      <span className="filter-fine">
        <SlidersHorizontal size={14} />
        {t("Overview")}
      </span>
    </div>
  );
}

function OpportunityForm({
  onClose,
  onSaved,
  existing,
}: {
  onClose: () => void;
  onSaved: (id?: string) => void;
  existing?: OpportunityData | null;
}) {
  const { t } = useUi();
  const { session } = useWorkspace();
  const customers = useResource<CustomerData>("customers");
  const [status, setStatus] = useState(existing?.status ?? "new");
  const members = useResource<{ id: string; display_name: string }>(
    "memberships",
  );
  return (
    <MutationForm
      action={existing ? "update_opportunity" : "create_opportunity"}
      payload={(form) => ({
        ...(existing
          ? { id: existing.id, expected_version: existing.row_version }
          : {}),
        customer_id: stringValue(form, "customer_id"),
        title: stringValue(form, "title"),
        service: stringValue(form, "service"),
        location: stringValue(form, "location"),
        description: stringValue(form, "description"),
        source: stringValue(form, "source"),
        desired_date: optionalValue(form, "desired_date"),
        assignee_id: optionalValue(form, "assignee_id"),
        ...(existing
          ? {
              status,
              loss_reason:
                status === "lost" ? stringValue(form, "loss_reason") : null,
            }
          : {}),
      })}
      onSuccess={(result) => {
        onSaved(typeof result.id === "string" ? result.id : undefined);
        onClose();
      }}
      onCancel={onClose}
      submit={existing ? "Save" : "Create"}
    >
      <Field label={t("Title")}>
        <input
          name="title"
          required
          maxLength={200}
          defaultValue={existing?.title}
        />
      </Field>
      <Field label={t("Customer")}>
        <Select
          name="customer_id"
          required
          defaultValue={existing?.customer_id ?? ""}
        >
          <option value="">{t("Select customer")}</option>
          {customers.data.map((customer) => (
            <option value={customer.id} key={customer.id}>
              {customer.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="form-grid">
        <Field label={t("Service")}>
          <Select name="service" defaultValue={existing?.service}>
            {(
              session.organization?.services ?? [
                "Painting",
                "Commercial cleaning",
                "Maintenance",
              ]
            ).map((service) => (
              <option value={service} key={service}>
                {t(service)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Source")}>
          <Select name="source" defaultValue={existing?.source ?? "website"}>
            <option value="website">{t("Website")}</option>
            <option value="referral">{t("Referral")}</option>
            <option value="phone">{t("Phone")}</option>
            <option value="email">{t("Email")}</option>
            <option value="other">{t("Other")}</option>
          </Select>
        </Field>
      </div>
      <Field label={t("Approximate location")}>
        <input
          name="location"
          required
          maxLength={200}
          defaultValue={existing?.location}
        />
      </Field>
      <Field label={t("Description")}>
        <textarea
          name="description"
          required
          rows={3}
          maxLength={3000}
          defaultValue={existing?.description}
        />
      </Field>
      <div className="form-grid">
        <Field label={t("Desired date")}>
          <input
            name="desired_date"
            type="date"
            defaultValue={existing?.desired_date ?? ""}
          />
        </Field>
        <Field label={t("Assignee")}>
          <Select name="assignee_id" defaultValue={existing?.assignee_id ?? ""}>
            <option value="">{t("Unassigned")}</option>
            {members.data.map((member) => (
              <option value={member.id} key={member.id}>
                {member.display_name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {existing && (
        <>
          <Field label={t("Status")}>
            <Select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as OpportunityData["status"])
              }
            >
              {["new", "qualified", "visit", "quote", "won", "lost"].map(
                (value) => (
                  <option key={value} value={value}>
                    {t(
                      (
                        {
                          new: "New",
                          qualified: "Qualified",
                          visit: "Site visit",
                          quote: "Quoted",
                          won: "Won",
                          lost: "Lost",
                        } as Record<string, string>
                      )[value],
                    )}
                  </option>
                ),
              )}
            </Select>
          </Field>
          {status === "lost" && (
            <Field label={t("Loss reason")}>
              <textarea
                name="loss_reason"
                required
                defaultValue={existing.loss_reason ?? ""}
              />
            </Field>
          )}
        </>
      )}
    </MutationForm>
  );
}

function OpportunityTable({
  data,
  selected,
  onSelect,
}: {
  data: OpportunityData[];
  selected?: string;
  onSelect?: (item: OpportunityData) => void;
}) {
  const { t, locale } = useUi();
  const { href, session } = useWorkspace();
  return (
    <>
      <div className="desktop-table">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t("Opportunity")}</th>
              <th>{t("Service")}</th>
              <th>{t("Status")}</th>
              <th>{t("Owner")}</th>
              <th className="align-right">{t("Updated")}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((opportunity) => (
              <tr
                key={opportunity.id}
                className={selected === opportunity.id ? "selected" : ""}
              >
                <td>
                  <Link
                    href={href(`/app/opportunities/${opportunity.id}`)}
                    onClick={(event) => {
                      if (onSelect) {
                        event.preventDefault();
                        onSelect(opportunity);
                      }
                    }}
                    className="record-link"
                  >
                    <span className="record-initial">
                      {customerName(opportunity).slice(0, 1)}
                    </span>
                    <span>
                      <strong>{opportunity.title}</strong>
                      <small>{customerName(opportunity)}</small>
                    </span>
                  </Link>
                </td>
                <td>
                  <span className="service-text">{t(opportunity.service)}</span>
                </td>
                <td>
                  <StatusBadge status={opportunity.status} />
                </td>
                <td>
                  {opportunity.assignee_id ? (
                    <span className="small-avatar" title={t("Assignee")}>
                      {opportunity.assignee_id.slice(-1) === "0" ? "AM" : "JC"}
                    </span>
                  ) : (
                    <span className="muted text-small">{t("Unassigned")}</span>
                  )}
                </td>
                <td className="align-right muted text-small">
                  {formatDate(
                    opportunity.created_at,
                    locale,
                    session.organization?.timezone,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-record-list">
        {data.map((opportunity) => (
          <Link
            className="mobile-record"
            key={opportunity.id}
            href={href(`/app/opportunities/${opportunity.id}`)}
          >
            <div>
              <span className="text-small muted">
                {opportunity.number} · {t(opportunity.service)}
              </span>
              <StatusBadge status={opportunity.status} />
            </div>
            <h3>{opportunity.title}</h3>
            <p>{customerName(opportunity)}</p>
            <div>
              <span>
                <MapPin size={13} />
                {opportunity.location}
              </span>
              <ChevronRight size={17} />
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

export function OpportunitiesPage() {
  const { t } = useUi();
  const filters = useFilters();
  const params = useSearchParams();
  const router = useRouter();
  const { href } = useWorkspace();
  const list = useResource<OpportunityData>("opportunities", {
    search: filters.debouncedSearch,
    status: filters.status,
    page: filters.page,
    unassigned: params.get("unassigned") === "1",
  });
  const [create, setCreate] = useState(params.get("new") === "1");
  const [selection, setSelected] = useState<OpportunityData | null | undefined>(
    undefined,
  );
  const selected = selection === undefined ? (list.data[0] ?? null) : selection;
  return (
    <>
      <PageHeading
        eyebrow={t("Opportunities")}
        title={t("Your pipeline, in focus.")}
        description={t("Every request has a next step.")}
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus size={17} />
            {t("New opportunity")}
          </Button>
        }
      />
      <div className="pipeline-tabs">
        <button className="active" onClick={() => filters.setStatus("")}>
          {t("Overview")}
          <span>{list.count}</span>
        </button>
        {["new", "qualified", "visit", "quote", "won"].map((status) => (
          <button
            key={status}
            onClick={() => filters.setStatus(status)}
            className={filters.status === status ? "active" : ""}
          >
            {t(
              (
                {
                  new: "New",
                  qualified: "Qualified",
                  visit: "Site visit",
                  quote: "Quoted",
                  won: "Won",
                } as Record<string, string>
              )[status],
            )}
          </button>
        ))}
      </div>
      <div className={`pipeline-workspace ${selected ? "has-detail" : ""}`}>
        <section className="table-panel">
          <FilterBar
            search={filters.search}
            onSearch={filters.setSearch}
            status={filters.status}
            onStatus={filters.setStatus}
            statuses={["new", "qualified", "visit", "quote", "won", "lost"]}
            placeholder="Search opportunities"
          />
          {list.loading ? (
            <Loading />
          ) : list.error ? (
            <ResultError error={list.error} retry={list.refresh} />
          ) : list.data.length ? (
            <OpportunityTable
              data={list.data}
              selected={selected?.id}
              onSelect={setSelected}
            />
          ) : (
            <Empty />
          )}
          <Pagination
            page={filters.page}
            count={list.count}
            onPage={filters.setPage}
          />
        </section>
        {selected && (
          <aside className="opportunity-sidepanel">
            <div className="sidepanel-heading">
              <span className="eyebrow">{selected.number}</span>
              <button
                className="icon-button"
                aria-label={t("Close")}
                onClick={() => setSelected(null)}
              >
                <X size={17} />
              </button>
            </div>
            <StatusBadge status={selected.status} />
            <h2>{selected.title}</h2>
            <p>{customerName(selected)}</p>
            <div className="sidepanel-divider" />
            <dl className="detail-list">
              <div>
                <dt>
                  <UserRound size={15} />
                  {t("Customer")}
                </dt>
                <dd>{customerName(selected)}</dd>
              </div>
              <div>
                <dt>
                  <MapPin size={15} />
                  {t("Location")}
                </dt>
                <dd>{selected.location}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays size={15} />
                  {t("Desired date")}
                </dt>
                <dd>{selected.desired_date ?? "—"}</dd>
              </div>
              <div>
                <dt>
                  <FileText size={15} />
                  {t("Service")}
                </dt>
                <dd>{t(selected.service)}</dd>
              </div>
            </dl>
            <div className="sidepanel-note">
              <span className="eyebrow">{t("Scope of work")}</span>
              <p>{selected.description}</p>
            </div>
            <ButtonLink href={href(`/app/opportunities/${selected.id}`)}>
              {t("View opportunity")}
              <ArrowRight size={16} />
            </ButtonLink>
          </aside>
        )}
      </div>
      <Modal
        open={create}
        onOpenChange={setCreate}
        title={t("New opportunity")}
      >
        <OpportunityForm
          onClose={() => setCreate(false)}
          onSaved={(id) => {
            list.refresh();
            if (id) router.push(href(`/app/opportunities/${id}`));
          }}
        />
      </Modal>
    </>
  );
}

type Dashboard = {
  opportunities_count?: number;
  awaiting_quotes_count?: number;
  overdue_follow_ups_count?: number;
  unassigned_count?: number;
  pipeline_cents?: number;
  approved_cents?: number;
  approval_rate?: number;
  opportunities?: OpportunityData[];
  follow_ups?: FollowUpData[];
  quotes?: QuoteData[];
};
export function TodayPage() {
  const { t, locale } = useUi();
  const { preview, href, session } = useWorkspace();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (preview) {
      void import("@/lib/domain/fixtures").then(({ previewData }) => {
        const opportunities = previewData.opportunities.filter(
          (item) => item.organization_id === previewData.organization.id,
        );
        const quotes = previewData.quotes.filter(
          (item) => item.organization_id === previewData.organization.id,
        );
        const follow_ups = previewData.follow_ups.filter(
          (item) => !item.completed_at,
        );
        const open = opportunities.filter(
          (item) => !["won", "lost"].includes(item.status),
        );
        const awaiting = quotes.filter(
          (item) => item.current_version?.status === "sent",
        );
        const approved = quotes.filter(
          (item) => item.current_version?.status === "approved",
        );
        setDashboard({
          opportunities_count: open.length,
          awaiting_quotes_count: awaiting.length,
          overdue_follow_ups_count: follow_ups.filter(
            (item) => new Date(item.due_at) < new Date(),
          ).length,
          unassigned_count: open.filter((item) => !item.assignee_id).length,
          pipeline_cents: quotes
            .filter((item) =>
              ["sent", "draft"].includes(item.current_version?.status ?? ""),
            )
            .reduce(
              (sum, item) => sum + (item.current_version?.total_cents ?? 0),
              0,
            ),
          approved_cents: approved.reduce(
            (sum, item) => sum + (item.current_version?.total_cents ?? 0),
            0,
          ),
          approval_rate: quotes.length
            ? Math.round((approved.length / quotes.length) * 100)
            : 0,
          opportunities,
          quotes,
          follow_ups,
        });
      });
    } else api<Dashboard>("/api/dashboard").then(setDashboard).catch(setError);
  }, [preview, nonce]);
  if (error)
    return (
      <ResultError
        error={error}
        retry={() => {
          setError(null);
          setNonce((value) => value + 1);
        }}
      />
    );
  if (!dashboard) return <Loading />;
  const day = new Intl.DateTimeFormat(locale === "es" ? "es-CA" : locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: session.organization?.timezone ?? "America/Vancouver",
  }).format(new Date());
  return (
    <>
      <PageHeading
        eyebrow={day}
        title={t("Good morning. Let’s move things forward.")}
        description={t("Here’s what needs your attention today.")}
        action={
          <ButtonLink href={href("/app/opportunities?new=1")}>
            <Plus size={17} />
            {t("New opportunity")}
          </ButtonLink>
        }
      />
      <div className="attention-strip">
        <div className="attention-label">
          <span className="attention-dot" />
          {t("Needs your attention")}
        </div>
        <Link href={href("/app/quotes?status=sent")}>
          <strong>{dashboard.awaiting_quotes_count ?? 0}</strong>
          <span>{t("Quotes awaiting a decision")}</span>
          <ArrowUpRight size={16} />
        </Link>
        <Link href={href("/app/follow-ups")}>
          <strong>{dashboard.overdue_follow_ups_count ?? 0}</strong>
          <span>{t("Overdue follow-ups")}</span>
          <ArrowUpRight size={16} />
        </Link>
        <Link href={href("/app/opportunities?unassigned=1")}>
          <strong>{dashboard.unassigned_count ?? 0}</strong>
          <span>{t("Opportunities without an owner")}</span>
          <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="metrics-row">
        <div>
          <span>{t("Pipeline value")}</span>
          <strong>{formatMoney(dashboard.pipeline_cents ?? 0, locale)}</strong>
          <small>{t("Total open value")}</small>
        </div>
        <div>
          <span>{t("Open opportunities")}</span>
          <strong>
            {dashboard.opportunities_count ?? 0}
            <small>↗</small>
          </strong>
          <small>{t("Every request has a next step.")}</small>
        </div>
        <div>
          <span>{t("Approved value")}</span>
          <strong>{formatMoney(dashboard.approved_cents ?? 0, locale)}</strong>
          <small>
            {t(
              "Commercial approval is recorded with your authenticated identity, version and timestamp.",
            )}
          </small>
        </div>
      </div>
      <div className="today-grid">
        <section className="table-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{t("Opportunities")}</span>
              <h2>{t("Recent opportunities")}</h2>
            </div>
            <Link href={href("/app/opportunities")}>
              {t("View all")}
              <ArrowRight size={15} />
            </Link>
          </div>
          {dashboard.opportunities?.length ? (
            <OpportunityTable data={dashboard.opportunities.slice(0, 5)} />
          ) : (
            <Empty />
          )}
          <div className="panel-footnote">
            <span className="small-dot" />
            {t("Data updated")} · {t("Fictional example")}
          </div>
        </section>
        <section className="next-steps-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">
                {t("Keep the conversation moving")}
              </span>
              <h2>{t("Your next steps")}</h2>
            </div>
            <Clock3 size={21} />
          </div>
          <div className="followup-list">
            {dashboard.follow_ups?.length ? (
              dashboard.follow_ups
                .slice(0, 4)
                .map((item) => (
                  <FollowUpRow
                    key={item.id}
                    item={item}
                    refresh={() => setNonce((value) => value + 1)}
                  />
                ))
            ) : (
              <Empty>{t("No follow-ups due. A clear desk, for now.")}</Empty>
            )}
          </div>
          <Link className="panel-bottom-link" href={href("/app/follow-ups")}>
            {t("Follow-ups")}
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>
      <div className="today-endnote">
        <span>↗</span>
        <p>{t("Nothing gets lost between the request and the yes.")}</p>
        <small>QUOTEFLOW</small>
      </div>
    </>
  );
}

function FollowUpRow({
  item,
  refresh,
}: {
  item: FollowUpData;
  refresh: () => void;
}) {
  const { t, locale } = useUi();
  const { href, preview, session } = useWorkspace();
  const overdue = !item.completed_at && new Date(item.due_at) < new Date();
  return (
    <article className={`followup-row ${overdue ? "overdue" : ""}`}>
      <div className="followup-icon">
        <Clock3 size={17} />
      </div>
      <div>
        <span className="followup-date">
          {overdue && `${t("Overdue")} · `}
          {formatDate(item.due_at, locale, session.organization?.timezone)}
        </span>
        <Link href={href(`/app/opportunities/${item.opportunity_id}`)}>
          {item.title}
        </Link>
        <small>{item.opportunity?.title}</small>
      </div>
      {!preview && !item.completed_at && (
        <CommandButton
          action="complete_follow_up"
          payload={{ id: item.id, expected_version: item.row_version ?? 1 }}
          onSuccess={refresh}
          variant="ghost"
        >
          <span className="sr-only">{t("Mark complete")}</span>
          <Check size={16} />
        </CommandButton>
      )}
    </article>
  );
}

export function OpportunityDetailPage({ id }: { id: string }) {
  const { t, locale } = useUi();
  const deviceTimeZone = useDeviceTimeZone();
  const { href, session, preview } = useWorkspace();
  const router = useRouter();
  const record = useResource<OpportunityData>("opportunities", { id });
  const quotes = useResource<QuoteData>("quotes", { search: id });
  const [modal, setModal] = useState<
    "edit" | "note" | "visit" | "followup" | "quote" | null
  >(null);
  const [uploadError, setUploadError] = useState("");
  if (record.loading) return <Loading />;
  if (record.error)
    return <ResultError error={record.error} retry={record.refresh} />;
  const item = record.record;
  if (!item) return <Empty />;
  const relatedQuotes =
    item.quotes ?? quotes.data.filter((quote) => quote.opportunity_id === id);
  async function upload(file: File) {
    try {
      if (
        file.size > 3 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
        throw new Error(
          "Image must be JPEG, PNG or WebP and no larger than 3 MB.",
        );
      const image = await createImageBitmap(file);
      const scale = Math.min(1, 2048 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas
        .getContext("2d")
        ?.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.82),
      );
      if (!blob) throw new Error("The image could not be processed.");
      const form = new FormData();
      form.set("file", blob, "attachment.webp");
      form.set("opportunity_id", id);
      form.set("shared_with_customer", "false");
      const response = await fetch("/api/attachments", {
        method: "POST",
        headers: { "X-QuoteFlow-Request": "1" },
        body: form,
        cache: "no-store",
      });
      if (!response.ok)
        throw new Error(
          "Upload rejected. Your file has not been saved. Retry with another image.",
        );
      setUploadError("");
      record.refresh();
    } catch (reason) {
      setUploadError(
        reason instanceof Error
          ? t(reason.message)
          : t("The request could not be completed. Your draft has been kept."),
      );
    }
  }
  return (
    <>
      <Link href={href("/app/opportunities")} className="back-link">
        ← {t("Opportunities")}
      </Link>
      <PageHeading
        eyebrow={item.number}
        title={item.title}
        description={customerName(item)}
        action={
          <>
            <Button variant="secondary" onClick={() => setModal("edit")}>
              {t("Edit")}
            </Button>
            <Button onClick={() => setModal("quote")}>
              <Plus size={17} />
              {t("Create quote")}
            </Button>
          </>
        }
      />
      <div className="detail-page-grid">
        <section className="detail-main">
          <div className="detail-section">
            <div className="section-title-row">
              <h2>{t("Details")}</h2>
              <StatusBadge status={item.status} />
            </div>
            <p className="description-text">{item.description}</p>
            <dl className="facts-grid">
              <div>
                <dt>{t("Customer")}</dt>
                <dd>
                  <Link href={href(`/app/customers/${item.customer_id}`)}>
                    {customerName(item)} ↗
                  </Link>
                </dd>
              </div>
              <div>
                <dt>{t("Service")}</dt>
                <dd>{t(item.service)}</dd>
              </div>
              <div>
                <dt>{t("Location")}</dt>
                <dd>{item.location}</dd>
              </div>
              <div>
                <dt>{t("Desired date")}</dt>
                <dd>
                  {item.desired_date
                    ? formatDate(item.desired_date, locale)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>{t("Source")}</dt>
                <dd>{item.source}</dd>
              </div>
              <div>
                <dt>{t("Assignee")}</dt>
                <dd>
                  {item.assignee_id
                    ? (session.membership?.display_name ?? "—")
                    : t("Unassigned")}
                </dd>
              </div>
            </dl>
          </div>
          <div className="detail-section">
            <div className="section-title-row">
              <h2>{t("Quotes")}</h2>
              <Button variant="ghost" onClick={() => setModal("quote")}>
                <Plus size={16} />
                {t("Create")}
              </Button>
            </div>
            {relatedQuotes.length ? (
              relatedQuotes.map((quote) => (
                <Link
                  href={href(`/app/quotes/${quote.id}`)}
                  className="related-record"
                  key={quote.id}
                >
                  <span>
                    <FileText size={20} />
                    <span>
                      <strong>{quote.number}</strong>
                      <small>{quote.title}</small>
                    </span>
                  </span>
                  <div>
                    <strong>
                      {formatMoney(
                        currentVersion(quote)?.total_cents ?? 0,
                        locale,
                      )}
                    </strong>
                    <StatusBadge
                      status={currentVersion(quote)?.status ?? "draft"}
                    />
                  </div>
                  <ChevronRight size={18} />
                </Link>
              ))
            ) : (
              <Empty />
            )}
          </div>
          <div className="detail-section">
            <div className="section-title-row">
              <h2>{t("Activity")}</h2>
              <Button variant="ghost" onClick={() => setModal("note")}>
                <Plus size={16} />
                {t("Add note")}
              </Button>
            </div>
            {item.notes?.length ? (
              item.notes.map((note) => (
                <article className="activity-note" key={note.id}>
                  <span className="activity-dot" />
                  <div>
                    <div>
                      <strong>
                        {t(
                          note.visibility === "customer"
                            ? "Customer message"
                            : "Internal note",
                        )}
                      </strong>
                      <small>
                        {formatDate(
                          note.created_at,
                          locale,
                          session.organization?.timezone,
                        )}
                      </small>
                    </div>
                    <p>{note.body}</p>
                  </div>
                </article>
              ))
            ) : (
              <p className="muted">{t("No records yet")}</p>
            )}
          </div>
        </section>
        <aside className="detail-sidebar">
          <div className="detail-section">
            <h3>{t("Your next steps")}</h3>
            <div className="stack-buttons">
              <Button variant="secondary" onClick={() => setModal("visit")}>
                <CalendarDays size={17} />
                {t("Schedule visit")}
              </Button>
              <Button variant="secondary" onClick={() => setModal("followup")}>
                <Clock3 size={17} />
                {t("Add follow-up")}
              </Button>
            </div>
            {item.site_visits?.map((visit) => (
              <p key={visit.id} className="text-small">
                {t("Site visit")} ·{" "}
                {formatDateTime(
                  visit.scheduled_at,
                  locale,
                  session.organization?.timezone,
                )}
              </p>
            ))}
            {item.follow_ups?.map((followup) => (
              <FollowUpRow
                key={followup.id}
                item={followup}
                refresh={record.refresh}
              />
            ))}
          </div>
          <div className="detail-section">
            <h3>{t("Attachments")}</h3>
            {item.attachments?.length ? (
              item.attachments.map((attachment) =>
                preview ? (
                  <p key={attachment.id}>{attachment.filename}</p>
                ) : (
                  <a
                    key={attachment.id}
                    href={`/api/attachments/${attachment.id}`}
                  >
                    {attachment.filename} ↗
                  </a>
                ),
              )
            ) : (
              <p className="muted text-small">{t("No attachments")}</p>
            )}
            <p className="text-small muted">
              {t(
                "One JPEG, PNG or WebP image up to 3 MB. Public demo uploads are disabled.",
              )}
            </p>
            {!session.demo && !preview && (
              <Field label={t("Upload image")}>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void upload(file);
                  }}
                />
              </Field>
            )}
            {uploadError && <Notice tone="error">{uploadError}</Notice>}
          </div>
        </aside>
      </div>
      <Modal
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
        title={t(
          modal === "edit"
            ? "Edit"
            : modal === "note"
              ? "Add note"
              : modal === "visit"
                ? "Schedule visit"
                : modal === "followup"
                  ? "Add follow-up"
                  : "Create quote",
        )}
      >
        {modal === "edit" ? (
          <OpportunityForm
            existing={item}
            onClose={() => setModal(null)}
            onSaved={record.refresh}
          />
        ) : modal === "note" ? (
          <MutationForm
            action="add_note"
            payload={(form) => ({
              opportunity_id: id,
              body: stringValue(form, "body"),
              visibility: stringValue(form, "visibility"),
            })}
            onSuccess={() => {
              record.refresh();
              setModal(null);
            }}
            onCancel={() => setModal(null)}
          >
            <Field label={t("Visibility")}>
              <Select name="visibility">
                <option value="internal">{t("Internal note")}</option>
                <option value="customer">{t("Customer message")}</option>
              </Select>
            </Field>
            <Field label={t("Notes")}>
              <textarea name="body" required maxLength={3000} rows={5} />
            </Field>
          </MutationForm>
        ) : modal === "visit" ? (
          <MutationForm
            action="schedule_visit"
            payload={(form) => ({
              opportunity_id: id,
              scheduled_at: dateTimeValue(form, "scheduled_at"),
              notes: stringValue(form, "notes"),
              assignee_id: session.membership?.id,
            })}
            onSuccess={() => {
              record.refresh();
              setModal(null);
            }}
            onCancel={() => setModal(null)}
          >
            <Field
              label={t("Visit date")}
              hint={`${t("Entry uses your device time zone.")}${deviceTimeZone ? ` (${deviceTimeZone})` : ""}`}
            >
              <input type="datetime-local" name="scheduled_at" required />
            </Field>
            <Field label={t("Notes")}>
              <textarea name="notes" maxLength={2000} />
            </Field>
          </MutationForm>
        ) : modal === "followup" ? (
          <MutationForm
            action="create_follow_up"
            payload={(form) => ({
              opportunity_id: id,
              title: stringValue(form, "title"),
              due_at: dateTimeValue(form, "due_at"),
              assignee_id: session.membership?.id,
            })}
            onSuccess={() => {
              record.refresh();
              setModal(null);
            }}
            onCancel={() => setModal(null)}
          >
            <Field label={t("Title")}>
              <input name="title" required maxLength={200} />
            </Field>
            <Field
              label={t("Due date")}
              hint={`${t("Entry uses your device time zone.")}${deviceTimeZone ? ` (${deviceTimeZone})` : ""}`}
            >
              <input type="datetime-local" name="due_at" required />
            </Field>
          </MutationForm>
        ) : (
          <MutationForm
            action="create_quote"
            payload={(form) => ({
              opportunity_id: id,
              title: stringValue(form, "title"),
            })}
            onSuccess={(result) => {
              setModal(null);
              const quoteId =
                typeof result.id === "string"
                  ? result.id
                  : typeof result.quote_id === "string"
                    ? result.quote_id
                    : "";
              if (quoteId) router.push(href(`/app/quotes/${quoteId}/edit`));
              else {
                record.refresh();
                quotes.refresh();
              }
            }}
            onCancel={() => setModal(null)}
            submit="Create quote"
          >
            <Field label={t("Title")}>
              <input
                name="title"
                required
                maxLength={200}
                defaultValue={item.title}
              />
            </Field>
          </MutationForm>
        )}
      </Modal>
    </>
  );
}

export function CustomersPage() {
  const { t } = useUi();
  const { href } = useWorkspace();
  const filters = useFilters();
  const list = useResource<CustomerData>("customers", {
    search: filters.debouncedSearch,
    page: filters.page,
  });
  const [create, setCreate] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow={t("Customers")}
        title={t("People behind the next project.")}
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus size={17} />
            {t("New customer")}
          </Button>
        }
      />
      <section className="table-panel">
        <FilterBar search={filters.search} onSearch={filters.setSearch} />
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <ResultError error={list.error} retry={list.refresh} />
        ) : list.data.length ? (
          <div className="responsive-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("Customer")}</th>
                  <th>{t("Contact")}</th>
                  <th>{t("Location")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.data.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <Link
                        href={href(`/app/customers/${customer.id}`)}
                        className="record-link"
                      >
                        <span className="record-initial">
                          {customer.name.slice(0, 1)}
                        </span>
                        <span>
                          <strong>{customer.name}</strong>
                          <small>{customer.number}</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <span>{customer.contact_name}</span>
                      <small className="cell-secondary">{customer.email}</small>
                    </td>
                    <td>{customer.address}</td>
                    <td>
                      <Link
                        className="icon-button"
                        href={href(`/app/customers/${customer.id}`)}
                        aria-label={`${t("Details")}: ${customer.name}`}
                      >
                        <ArrowUpRight size={17} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
        <Pagination
          page={filters.page}
          count={list.count}
          onPage={filters.setPage}
        />
      </section>
      <Modal open={create} onOpenChange={setCreate} title={t("New customer")}>
        <CustomerForm onClose={() => setCreate(false)} onSaved={list.refresh} />
      </Modal>
    </>
  );
}

function CustomerForm({
  onClose,
  onSaved,
  existing,
}: {
  onClose: () => void;
  onSaved: () => void;
  existing?: CustomerData;
}) {
  const { t } = useUi();
  return (
    <MutationForm
      action={existing ? "update_customer" : "create_customer"}
      payload={(form) => ({
        ...(existing
          ? { id: existing.id, expected_version: existing.row_version ?? 1 }
          : {}),
        name: stringValue(form, "name"),
        contact_name: stringValue(form, "contact_name"),
        email: stringValue(form, "email"),
        phone: stringValue(form, "phone"),
        address: stringValue(form, "address"),
      })}
      onSuccess={() => {
        onSaved();
        onClose();
      }}
      onCancel={onClose}
    >
      <Field label={t("Company name")}>
        <input
          name="name"
          required
          maxLength={150}
          defaultValue={existing?.name}
        />
      </Field>
      <Field label={t("Contact name")}>
        <input
          name="contact_name"
          required
          maxLength={150}
          defaultValue={existing?.contact_name}
        />
      </Field>
      <Field label={t("Email")}>
        <input
          name="email"
          type="email"
          required
          defaultValue={existing?.email}
        />
      </Field>
      <Field label={t("Phone")}>
        <input
          name="phone"
          type="tel"
          maxLength={30}
          defaultValue={existing?.phone ?? ""}
        />
      </Field>
      <Field label={t("Location")}>
        <input
          name="address"
          maxLength={200}
          defaultValue={existing?.address}
        />
      </Field>
    </MutationForm>
  );
}

export function CustomerDetailPage({ id }: { id: string }) {
  const { t } = useUi();
  const { href } = useWorkspace();
  const record = useResource<CustomerData>("customers", { id });
  const [edit, setEdit] = useState(false);
  if (record.loading) return <Loading />;
  if (record.error)
    return <ResultError error={record.error} retry={record.refresh} />;
  const item = record.record;
  if (!item) return <Empty />;
  return (
    <>
      <Link href={href("/app/customers")} className="back-link">
        ← {t("Customers")}
      </Link>
      <PageHeading
        eyebrow={item.number}
        title={item.name}
        description={item.contact_name}
        action={
          <Button variant="secondary" onClick={() => setEdit(true)}>
            {t("Edit")}
          </Button>
        }
      />
      <section className="detail-section">
        <dl className="facts-grid">
          <div>
            <dt>{t("Email")}</dt>
            <dd>{item.email}</dd>
          </div>
          <div>
            <dt>{t("Phone")}</dt>
            <dd>{item.phone || "—"}</dd>
          </div>
          <div>
            <dt>{t("Location")}</dt>
            <dd>{item.address || "—"}</dd>
          </div>
        </dl>
      </section>
      <section className="detail-section">
        <h2>{t("Opportunities")}</h2>
        {item.opportunities?.length ? (
          <OpportunityTable data={item.opportunities} />
        ) : (
          <CustomerRelated id={id} />
        )}
      </section>
      <Modal open={edit} onOpenChange={setEdit} title={t("Edit")}>
        <CustomerForm
          existing={item}
          onClose={() => setEdit(false)}
          onSaved={record.refresh}
        />
      </Modal>
    </>
  );
}
function CustomerRelated({ id }: { id: string }) {
  const { preview } = useWorkspace();
  const list = useResource<OpportunityData>("opportunities", {
    search: preview ? "" : id,
  });
  const data = list.data.filter((item) => item.customer_id === id);
  return list.loading ? (
    <Loading />
  ) : data.length ? (
    <OpportunityTable data={data} />
  ) : (
    <Empty />
  );
}

export function CataloguePage() {
  const { t, locale } = useUi();
  const filters = useFilters();
  const { session } = useWorkspace();
  const list = useResource<ServiceData>("service_items", {
    search: filters.debouncedSearch,
    page: filters.page,
  });
  const [editor, setEditor] = useState<ServiceData | "new" | null>(null);
  const existing = editor && editor !== "new" ? editor : null;
  return (
    <>
      <PageHeading
        eyebrow={t("Service catalogue")}
        title={t("A consistent starting point.")}
        description={t(
          "Services, materials and example prices for your proposals.",
        )}
        action={
          session.membership?.role === "owner" && (
            <Button onClick={() => setEditor("new")}>
              <Plus size={17} />
              {t("Service item")}
            </Button>
          )
        }
      />
      {session.demo && (
        <Notice>
          {t("Prices and taxes are fictional examples, not tax advice.")}
        </Notice>
      )}
      <section className="table-panel">
        <FilterBar search={filters.search} onSearch={filters.setSearch} />
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <ResultError error={list.error} retry={list.refresh} />
        ) : list.data.length ? (
          <div className="responsive-table">
            <table className="data-table catalogue-table">
              <thead>
                <tr>
                  <th>{t("Service item")}</th>
                  <th>{t("Unit")}</th>
                  <th className="align-right">{t("Price (CAD)")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.data.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <small className="cell-secondary">
                        {item.description}
                      </small>
                    </td>
                    <td>{item.unit}</td>
                    <td className="align-right tabular">
                      {formatMoney(item.unit_price_cents, locale)}
                    </td>
                    <td>
                      {session.membership?.role === "owner" && (
                        <Button variant="ghost" onClick={() => setEditor(item)}>
                          {t("Edit")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
        <Pagination
          page={filters.page}
          count={list.count}
          onPage={filters.setPage}
        />
      </section>
      <Modal
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
        title={t("Service item")}
      >
        <MutationForm
          action="save_catalog_item"
          payload={(form) => ({
            ...(existing
              ? { id: existing.id, expected_version: existing.row_version ?? 1 }
              : {}),
            name: stringValue(form, "name"),
            description: stringValue(form, "description"),
            unit: stringValue(form, "unit"),
            unit_price_cents: parseMoney(stringValue(form, "price")),
            category: stringValue(form, "category"),
            active: form.get("active") === "on",
          })}
          onSuccess={() => {
            list.refresh();
            setEditor(null);
          }}
          onCancel={() => setEditor(null)}
        >
          <Field label={t("Name")}>
            <input
              name="name"
              required
              maxLength={150}
              defaultValue={existing?.name}
            />
          </Field>
          <Field label={t("Description")}>
            <textarea
              name="description"
              maxLength={300}
              defaultValue={existing?.description}
            />
          </Field>
          <div className="form-grid">
            <Field label={t("Unit")}>
              <input
                name="unit"
                required
                maxLength={30}
                defaultValue={existing?.unit ?? "hour"}
              />
            </Field>
            <Field label={t("Price (CAD)")}>
              <input
                name="price"
                inputMode="decimal"
                required
                pattern="[0-9]+([.][0-9]{1,2})?"
                defaultValue={moneyInput(existing?.unit_price_cents ?? 0)}
              />
            </Field>
          </div>
          <Field label={t("Service")}>
            <Select
              name="category"
              defaultValue={existing?.category ?? "service"}
            >
              <option value="service">{t("Service")}</option>
              <option value="material">{t("Material")}</option>
            </Select>
          </Field>
          <label className="check-field">
            <input
              type="checkbox"
              name="active"
              defaultChecked={existing?.active ?? true}
            />
            {t("Active")}
          </label>
        </MutationForm>
      </Modal>
    </>
  );
}

export function FollowUpsPage() {
  const { t } = useUi();
  const list = useResource<FollowUpData>("follow_ups");
  return (
    <>
      <PageHeading
        eyebrow={t("Follow-ups")}
        title={t("Keep the conversation moving")}
      />
      <section className="detail-section">
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <ResultError error={list.error} retry={list.refresh} />
        ) : list.data.length ? (
          list.data.map((item) => (
            <FollowUpRow key={item.id} item={item} refresh={list.refresh} />
          ))
        ) : (
          <Empty>{t("No follow-ups due. A clear desk, for now.")}</Empty>
        )}
      </section>
    </>
  );
}
