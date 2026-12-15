"use client";

import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  LoaderCircle,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import { useUi } from "./ui-context";
import type {
  Customer,
  Opportunity,
  Quote,
  QuoteVersion,
  ServiceItem,
  FollowUp,
  Organization,
  Membership,
  QuoteLineInput,
} from "@/lib/domain/types";

export type OrganizationData = Organization & {
  coverage_area?: string;
  discount_limit_bps?: number;
  row_version?: number;
  retention_days?: number;
};
export type CustomerData = Customer & {
  address?: string;
  contact_name?: string;
  row_version?: number;
  opportunities?: OpportunityData[];
  quotes?: QuoteData[];
};
export type OpportunityData = Opportunity & {
  assignee_id?: string | null;
  loss_reason?: string | null;
  notes?: {
    id: string;
    body: string;
    visibility: string;
    created_at: string;
  }[];
  quote?: QuoteData;
  quotes?: QuoteData[];
  follow_ups?: FollowUpData[];
  attachments?: { id: string; filename: string }[];
  site_visits?: { id: string; scheduled_at: string; notes?: string }[];
  estimated_value_cents?: number;
};
export type VersionData = QuoteVersion & {
  quote_lines?: QuoteLineInput[];
  deposit_cents?: number;
  sent_at?: string | null;
};
export type QuoteData = Quote & {
  customer_messages?: { id: string; body: string; created_at: string }[];
  shared_attachments?: {
    id: string;
    name?: string;
    filename?: string;
    mime_type?: string;
    size_bytes?: number;
  }[];
  row_version?: number;
  quote_versions?: VersionData[];
  versions?: VersionData[];
  current_version?: VersionData | null;
  payment_records?: { amount_cents: number; reference: string }[];
  payments?: { amount_cents: number; reference: string }[];
  deliveries?: { id: string; delivery_mode: string; created_at: string }[];
  approvals?: {
    id: string;
    decision: string;
    created_at: string;
    comment: string;
  }[];
};
export type ServiceData = ServiceItem & {
  row_version?: number;
  category?: string;
};
export type FollowUpData = FollowUp & {
  assignee_id?: string | null;
  row_version?: number;
};
export type SessionData = {
  demo_actor?:
    "owner" | "owner_review" | "customer" | "coordinator" | "estimator";
  configured: boolean;
  user: { id: string; email?: string; is_anonymous?: boolean } | null;
  organization: OrganizationData | null;
  membership:
    | (Omit<Membership, "role"> & { role: Membership["role"] | "customer" })
    | null;
  demo: boolean;
  organizations?: OrganizationData[];
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code = "",
  ) {
    super(message);
  }
}

export async function api<T>(
  url: string,
  body?: unknown,
  method?: string,
): Promise<T> {
  const response = await fetch(url, {
    method: method ?? (body ? "POST" : "GET"),
    credentials: "same-origin",
    cache: "no-store",
    headers: body
      ? { "Content-Type": "application/json", "X-QuoteFlow-Request": "1" }
      : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = result as {
      error?: string | { message?: string; code?: string };
      message?: string;
      code?: string;
    };
    throw new ApiError(
      typeof error.error === "string"
        ? error.error
        : (error.error?.message ??
            error.message ??
            "The request could not be completed. Your draft has been kept."),
      response.status,
      typeof error.error === "object" ? error.error.code : error.code,
    );
  }
  return result as T;
}

export function errorMessage(
  error: unknown,
  t: (text: string) => string,
): string {
  if (error instanceof ApiError) {
    if (error.status === 409)
      return t(
        "A newer version exists. Reload the record before retrying. Your draft has been kept.",
      );
    if (error.code === "MFA_INVALID")
      return t("The verification code was not accepted.");
    if (
      error.code === "REAUTH_REQUIRED" ||
      /two-step verification/i.test(error.message)
    )
      return t("Recent two-step verification is required.");
    if (error.status === 401)
      return t(
        error.code === "INVALID_CREDENTIALS"
          ? "Unable to sign in. Check your credentials and email confirmation."
          : "Session expired. Sign in again before saving. Your draft has been kept.",
      );
    if (error.status === 403)
      return t("You do not have permission to perform this action.");
    if (error.status === 503)
      return t(
        error.code === "CONFIGURATION_REQUIRED"
          ? "Backend configuration required"
          : "The operation could not be confirmed. Please retry.",
      );
    if (
      error.status === 422 &&
      [
        "QUOTE_NOT_SENDABLE",
        "APPROVAL_REQUIRED",
        "COMMENT_REQUIRED",
        "DELIVERY_REFERENCE_REQUIRED",
        "CANNOT_REVOKE_SELF",
        "DISCOUNT_REVIEW_REQUIRED",
        "MFA_FAILED",
        "PASSWORD_FAILED",
      ].includes(error.code)
    )
      return t(error.message);
    if (error.status === 422)
      return t("The submitted data does not meet the business rules.");
    if (error.status === 429)
      return t("The request limit has been reached. Please retry later.");
    return t(error.message);
  }
  return t("The request could not be completed. Your draft has been kept.");
}

export function Button({
  children,
  variant = "primary",
  busy,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  busy?: boolean;
}) {
  return (
    <button
      {...props}
      onClick={(event) => {
        event.currentTarget.focus();
        props.onClick?.(event);
      }}
      className={`button button-${variant} ${className}`}
      disabled={props.disabled || busy}
      aria-busy={busy}
    >
      {busy && <LoaderCircle size={17} className="spin" />}
      {children}
    </button>
  );
}
export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
}) {
  return (
    <Link className={`button button-${variant} ${className}`} href={href}>
      {children}
    </Link>
  );
}
export function Field({
  label,
  children,
  hint,
  className = "",
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function StatusBadge({ status }: { status: string }) {
  const { t } = useUi();
  const names: Record<string, string> = {
    new: "New",
    qualified: "Qualified",
    visit: "Site visit",
    quote: "Quoted",
    won: "Won",
    lost: "Lost",
    draft: "Draft",
    sent: "Sent",
    approved: "Approved",
    rejected: "Rejected",
    expired: "Expired",
    superseded: "Superseded",
    pending_review: "Pending review",
    pending: "Pending",
    completed: "Completed",
    overdue: "Overdue",
  };
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true" />
      {t(names[status] ?? status)}
    </span>
  );
}
export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success";
}) {
  return (
    <div
      className={`notice notice-${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      {tone === "success" ? <Check size={18} /> : <CircleAlert size={18} />}
      <div>{children}</div>
    </div>
  );
}
export function Loading() {
  const { t } = useUi();
  return (
    <div className="loading-state" role="status">
      <LoaderCircle className="spin" size={24} />
      <span>{t("Loading…")}</span>
    </div>
  );
}
export function Empty({
  children,
  action,
}: {
  children?: ReactNode;
  action?: ReactNode;
}) {
  const { t } = useUi();
  return (
    <div className="empty-state">
      <span className="empty-mark" aria-hidden="true">
        ↗
      </span>
      <h3>{t("No results")}</h3>
      <p>{children ?? t("Try another filter or create your first record.")}</p>
      {action}
    </div>
  );
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const { t } = useUi();
  const contentRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const change = (value: boolean) => {
    if (
      !value &&
      contentRef.current?.querySelector('[data-qf-dirty="true"]') &&
      !window.confirm(t("You have unsaved changes. Leave this page?"))
    )
      return;
    onOpenChange(value);
  };
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          ref={contentRef}
          onOpenAutoFocus={() => {
            triggerRef.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (triggerRef.current?.isConnected) triggerRef.current.focus();
          }}
          className="modal-content"
          aria-describedby={description ? undefined : undefined}
        >
          <div className="modal-heading">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              {description ? (
                <Dialog.Description>{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">
                  {title}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close className="icon-button" aria-label={t("Close")}>
              <X size={21} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </header>
  );
}
export function Pagination({
  page,
  count,
  pageSize = 25,
  onPage,
}: {
  page: number;
  count: number;
  pageSize?: number;
  onPage: (value: number) => void;
}) {
  const { t } = useUi();
  const pages = Math.max(1, Math.ceil(count / pageSize));
  return (
    <div className="pagination">
      <span>
        {t("Page")} {page} {t("of")} {pages} · {count}
      </span>
      <div>
        <Button
          variant="ghost"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          {t("Previous")}
        </Button>
        <Button
          variant="ghost"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          {t("Next")}
        </Button>
      </div>
    </div>
  );
}
export function Select({
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select-wrap">
      <select {...props}>{children}</select>
      <ChevronDown size={15} aria-hidden="true" />
    </span>
  );
}

const WorkspaceContext = createContext<{
  session: SessionData;
  preview: boolean;
  href: (path: string) => string;
  reload: () => void;
} | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  const preview = params.get("preview") === "1";
  const [session, setSession] = useState<SessionData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { t } = useUi();
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let active = true;
    if (preview) {
      void import("@/lib/domain/fixtures").then(({ previewData }) => {
        if (active)
          setSession({
            configured: false,
            user: { id: "preview" },
            organization: previewData.organization as OrganizationData,
            membership: {
              id: "preview",
              organization_id: previewData.organization.id,
              user_id: "preview",
              role: "owner",
              active: true,
              display_name: "Alex Morgan",
            },
            demo: true,
          });
      });
    } else {
      api<SessionData>("/api/session")
        .then((value) => {
          if (active) setSession(value);
        })
        .catch((reason) => {
          if (active) setError(reason);
        });
    }
    return () => {
      active = false;
    };
  }, [preview, nonce]);
  const href = useCallback(
    (path: string) =>
      preview ? `${path}${path.includes("?") ? "&" : "?"}preview=1` : path,
    [preview],
  );
  if (!session)
    return error ? (
      <div className="centered-container">
        <Notice tone="error">{errorMessage(error, t)}</Notice>
        <Button
          onClick={() => {
            setError(null);
            setNonce((value) => value + 1);
          }}
        >
          {t("Try again")}
        </Button>
      </div>
    ) : (
      <Loading />
    );
  if (!session.configured && !preview) return <SetupState />;
  if (!session.user)
    return (
      <div className="centered-container">
        <div className="wordmark">
          QuoteFlow<span>↗</span>
        </div>
        <h1>{t("Your session is required")}</h1>
        <p>
          {t("Sign in or start an isolated demo to access this workspace.")}
        </p>
        <div className="button-row">
          <ButtonLink href="/login">{t("Sign in")}</ButtonLink>
          <ButtonLink href="/demo" variant="secondary">
            {t("Try demo")}
          </ButtonLink>
        </div>
      </div>
    );
  return (
    <WorkspaceContext.Provider
      value={{
        session,
        preview,
        href,
        reload: () => setNonce((value) => value + 1),
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("WorkspaceProvider is required");
  return value;
}
export function SetupState() {
  const { t } = useUi();
  return (
    <div className="centered-container">
      <Link href="/" className="wordmark">
        QuoteFlow<span>↗</span>
      </Link>
      <div className="setup-symbol">
        <CircleAlert size={36} />
      </div>
      <h1>{t("Backend configuration required")}</h1>
      <p>
        {t(
          "Supabase is not configured for this environment. No data has been saved. You can explore read-only sample screens or configure the backend using README.md.",
        )}
      </p>
      <ButtonLink href="/app/today?preview=1">
        {t("Explore sample screens")}
        <ArrowRight size={17} />
      </ButtonLink>
    </div>
  );
}

export function useResource<T>(
  resource: string,
  options: {
    id?: string;
    search?: string;
    status?: string;
    page?: number;
    unassigned?: boolean;
  } = {},
) {
  const { preview } = useWorkspace();
  const [data, setData] = useState<T[]>([]);
  const [record, setRecord] = useState<T | null>(null);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [nonce, setNonce] = useState(0);
  const {
    id,
    search = "",
    status = "",
    page = 1,
    unassigned = false,
  } = options;
  useEffect(() => {
    let active = true;
    const run = async () => {
      if (preview) {
        const { previewData } = await import("@/lib/domain/fixtures");
        const fixtures = previewData as unknown as Record<string, unknown>;
        let rows = ((fixtures[resource] ?? []) as T[]).filter(
          (row) =>
            !(row as { organization_id?: string }).organization_id ||
            (row as { organization_id?: string }).organization_id ===
              previewData.organization.id,
        );
        if (id) {
          const entry = rows.find((row) => (row as { id: string }).id === id);
          if (active) {
            setRecord(entry ?? null);
            setData(entry ? [entry] : []);
            setCount(entry ? 1 : 0);
          }
        } else {
          if (search)
            rows = rows.filter((row) =>
              JSON.stringify(row).toLowerCase().includes(search.toLowerCase()),
            );
          if (unassigned)
            rows = rows.filter(
              (row) => !(row as { assignee_id?: string | null }).assignee_id,
            );
          if (status)
            rows = rows.filter(
              (row) =>
                (
                  row as {
                    status?: string;
                    current_version?: { status?: string };
                  }
                ).status === status ||
                (row as { current_version?: { status?: string } })
                  .current_version?.status === status,
            );
          if (active) {
            setData(rows.slice((page - 1) * 25, page * 25));
            setCount(rows.length);
          }
        }
      } else {
        const query = new URLSearchParams({
          resource,
          search,
          status,
          page: String(page),
          ...(unassigned ? { unassigned: "1" } : {}),
        });
        if (id) {
          const result = await api<{ data: T }>(`/api/data/${resource}/${id}`);
          if (active) {
            setRecord(result.data);
            setData(result.data ? [result.data] : []);
            setCount(result.data ? 1 : 0);
          }
        } else {
          const result = await api<{ data: T[]; count: number }>(
            `/api/data?${query}`,
          );
          if (active) {
            setData(result.data);
            setCount(result.count);
          }
        }
      }
    };
    void Promise.resolve()
      .then(() => {
        if (!active) return;
        setLoading(true);
        setError(null);
        return run();
      })
      .catch((reason) => {
        if (active) setError(reason);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preview, resource, id, search, status, page, unassigned, nonce]);
  return {
    data,
    record,
    count,
    loading,
    error,
    refresh: () => setNonce((value) => value + 1),
  };
}

export function currentVersion(
  quote: QuoteData | null | undefined,
): VersionData | null {
  if (!quote) return null;
  return (
    quote.current_version ??
    quote.versions?.find(
      (version) => version.id === quote.current_version_id,
    ) ??
    quote.quote_versions?.find(
      (version) => version.id === quote.current_version_id,
    ) ??
    null
  );
}
export function customerName(record: OpportunityData | QuoteData): string {
  return record.customer?.name ?? record.customers?.name ?? "—";
}
export function PdfLink({
  quote,
  version,
}: {
  quote: QuoteData;
  version?: VersionData | null;
}) {
  const { preview } = useWorkspace();
  const { t, locale } = useUi();
  return preview ? (
    <span className="muted text-small">
      {t("Download PDF")} · {t("Read-only")}
    </span>
  ) : (
    <a
      className="button button-secondary"
      href={`/api/quotes/${quote.id}/pdf?version=${version?.id ?? quote.current_version_id ?? ""}&locale=${locale}`}
    >
      <ArrowDownToLine size={17} />
      {t("Download PDF")}
    </a>
  );
}
