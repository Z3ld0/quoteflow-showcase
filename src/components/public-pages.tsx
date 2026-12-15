"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCheck,
  ClipboardCheck,
  Clock3,
  FileText,
  Layers3,
  LockKeyhole,
  MoveUpRight,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  api,
  Button,
  ButtonLink,
  Field,
  Loading,
  Notice,
  Select,
  errorMessage,
  type OrganizationData,
} from "./common";
import { PublicShell, Preferences, PublicContact } from "./shell";
import { useUi } from "./ui-context";

export function LandingPage() {
  const { t, locale } = useUi();
  return (
    <PublicShell>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" />{" "}
            {t("Clear proposals. Better follow-through.")}
          </div>
          <h1>
            {locale === "es" ? (
              <>
                Menos pendientes.
                <br />
                Más <em>claridad.</em>
              </>
            ) : (
              <>
                Less chasing.
                <br />
                More <em>clarity.</em>
              </>
            )}
          </h1>
          <p>
            {t(
              "One considered workflow for painting, commercial cleaning and maintenance businesses.",
            )}
          </p>
          <div className="hero-actions">
            <ButtonLink href="/demo">
              {t("Try demo")}
              <ArrowRight size={18} />
            </ButtonLink>
            <ButtonLink href="/case-study" variant="ghost">
              {t("View case study")}
              <MoveUpRight size={16} />
            </ButtonLink>
          </div>
          <div className="hero-fine">
            <span className="small-check">
              <Check size={13} />
            </span>
            {t(
              "A portfolio demonstration with fictional organizations and customers.",
            )}
          </div>
        </div>
        <div className="hero-visual">
          <div className="proposal-paper">
            <div className="paper-brand">
              CEDAR<span>DEMO SERVICES</span>
            </div>
            <div className="paper-rule" />
            <div className="paper-eyebrow">{t("Proposal")} Q-2026-104</div>
            <h2>
              {locale === "es"
                ? "Un espacio renovado.\nUn siguiente paso claro."
                : "A refreshed space.\nA clear next step."}
            </h2>
            <div className="paper-to">
              <span>{t("Prepared for")}</span>
              <strong>Harbour Sample Offices</strong>
              <small>Vancouver · {t("Fictional example")}</small>
            </div>
            <div className="paper-line">
              <span>{t("Painting")}</span>
              <span>CAD 389.85</span>
            </div>
            <div className="paper-line muted">
              <span>{t("Discount")} · 10%</span>
              <span>−38.99</span>
            </div>
            <div className="paper-line muted">
              <span>{t("Example tax — verify before real use")} · 5%</span>
              <span>17.54</span>
            </div>
            <div className="paper-total">
              <span>{t("Total")}</span>
              <strong>
                <small>CAD</small> 368.40
              </strong>
            </div>
            <div className="paper-approved">
              <CheckCheck size={18} />
              <span>
                {t(
                  "Commercial approval is recorded with your authenticated identity, version and timestamp.",
                )}
              </span>
            </div>
          </div>
          <div className="floating-note">
            <span className="floating-note-icon">
              <Clock3 size={19} />
            </span>
            <div>
              <strong>{t("Keep the conversation moving")}</strong>
              <span>{t("Every request has a next step.")}</span>
            </div>
          </div>
          <div className="visual-caption">
            <span>01 / 03</span>
            {t("Fictional example")} <span>↗</span>
          </div>
        </div>
      </section>
      <section className="business-strip">
        <span>{t("Built for the business between 3 and 15 people.")}</span>
        <div>
          <span>{t("Painting")}</span>
          <span>·</span>
          <span>{t("Commercial cleaning")}</span>
          <span>·</span>
          <span>{t("Maintenance")}</span>
        </div>
      </section>
      <section className="workflow-section">
        <div className="section-heading">
          <div className="eyebrow">QUOTEFLOW / {t("Overview")}</div>
          <h2>{t("From the first request to the next job.")}</h2>
        </div>
        <div className="workflow-grid">
          {[
            {
              no: "01",
              icon: UsersRound,
              title: "Capture the request.",
              text: "Give every enquiry an owner, a scope and a next step.",
            },
            {
              no: "02",
              icon: FileText,
              title: "Build a clear proposal.",
              text: "Exact totals, version history and a proposal your customer can understand.",
            },
            {
              no: "03",
              icon: ClipboardCheck,
              title: "Keep the follow-up human.",
              text: "Know what needs attention, record approval and move work forward.",
            },
          ].map((item) => (
            <article key={item.no}>
              <div className="workflow-top">
                <span>{item.no}</span>
                <item.icon size={23} strokeWidth={1.5} />
              </div>
              <h3>{t(item.title)}</h3>
              <p>{t(item.text)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="public-cta">
        <div>
          <div className="eyebrow">{t("For your next chapter of work.")}</div>
          <h2>{t("A calmer way to win the next job.")}</h2>
        </div>
        <ButtonLink href="/demo">
          {t("Try demo")}
          <ArrowRight size={18} />
        </ButtonLink>
      </section>
    </PublicShell>
  );
}

export function DemoPage() {
  const router = useRouter();
  const { t } = useUi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ configured: boolean }>("/api/session")
      .then((value) => setConfigured(value.configured))
      .catch(() => setConfigured(false));
  }, []);
  async function start() {
    setBusy(true);
    setError("");
    try {
      await api("/api/demo", { action: "start" });
      router.push("/app/today");
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason, t));
      setBusy(false);
    }
  }
  return (
    <PublicShell>
      <section className="demo-intro">
        <div className="eyebrow">{t("Demo — fictional data")}</div>
        <h1>{t("A real workflow. A safe place to try it.")}</h1>
        <p>
          {t(
            "Create an isolated workspace, prepare a proposal and follow it through approval. External email and payments are disabled.",
          )}
        </p>
        <div className="demo-guarantees">
          <span>
            <Clock3 size={17} />
            {t("Two-hour workspace")}
          </span>
          <span>
            <LockKeyhole size={17} />
            {t("No personal data")}
          </span>
          <span>
            <ShieldCheck size={17} />
            {t("No external sends")}
          </span>
        </div>
        <div className="demo-start-panel">
          <h2>Cedar Demo Services</h2>
          <p>
            {t(
              "Your demo workspace lasts two hours and contains only fictional data.",
            )}
          </p>
          {configured === false && (
            <Notice>
              {t(
                "Supabase is not configured for this environment. No data has been saved. You can explore read-only sample screens or configure the backend using README.md.",
              )}
            </Notice>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="button-row">
            <Button onClick={start} busy={busy} disabled={configured !== true}>
              {t(busy ? "Starting…" : "Start demo")}
              <ArrowRight size={17} />
            </Button>
            <ButtonLink href="/app/today?preview=1" variant="secondary">
              {t("Explore sample screens")}
            </ButtonLink>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function InformationPage({
  kind,
}: {
  kind: "security" | "privacy" | "case-study";
}) {
  const { t } = useUi();
  const content =
    kind === "security"
      ? {
          title: "Practical controls. Clear boundaries.",
          items: [
            {
              title: "Permissions",
              icon: UsersRound,
              text: "Permissions are checked on the server and in database row policies. Customer access requires an authenticated account and explicit membership.",
            },
            {
              title: "Attachments",
              icon: LockKeyhole,
              text: "Private attachments are delivered through a permission-checked server endpoint. Public uploads and user PDFs are unavailable without a quarantine service.",
            },
            {
              title: "Activity",
              icon: Layers3,
              text: "Business changes retain an audit history. This implementation does not claim certification or universal legal validity for approvals.",
            },
          ],
        }
      : kind === "privacy"
        ? {
            title: "Privacy, with the context included.",
            items: [
              {
                title: "Demo — fictional data",
                icon: Clock3,
                text: "Demo workspaces contain fictional data, expire after two hours and can be reset by their visitor. Do not enter personal or real customer information.",
              },
              {
                title: "Organization",
                icon: UsersRound,
                text: "In service mode, the organization controls its business records. Responsible organization, privacy contact, retention periods and provider locations must be configured before real use.",
              },
              {
                title: "Privacy",
                icon: ShieldCheck,
                text: "No third-party analytics are added to private content. Downloads you save outside the app cannot be recalled by QuoteFlow.",
              },
            ],
          }
        : {
            title: "From scattered requests to a considered workflow.",
            items: [
              {
                title: "Before",
                icon: FileText,
                text: "Requests in email, prices in spreadsheets, follow-ups in memory.",
              },
              {
                title: "After",
                icon: CheckCheck,
                text: "A shared pipeline, exact versioned proposals and recorded commercial approvals.",
              },
              {
                title: "QuoteFlow",
                icon: Layers3,
                text: "Next.js, TypeScript, Supabase Postgres/Auth/Storage, and a server-side BFF. No AI pricing or invented customer results.",
              },
            ],
          };
  return (
    <PublicShell>
      <section className="information-page">
        <div className="eyebrow">
          QUOTEFLOW /{" "}
          {t(
            kind === "case-study"
              ? "Case study"
              : kind === "security"
                ? "Security"
                : "Privacy",
          )}
        </div>
        <h1>{t(content.title)}</h1>
        <div className="information-list">
          {content.items.map((item) => (
            <article key={item.title}>
              <item.icon size={26} strokeWidth={1.5} />
              <div>
                <h2>{t(item.title)}</h2>
                <p>{t(item.text)}</p>
              </div>
            </article>
          ))}
        </div>
        {kind === "security" && <PublicContact security />}
        {kind === "case-study" && (
          <div className="case-screens">
            <a href="/portfolio/desktop.png">
              <Image
                src="/portfolio/desktop.png"
                alt={t("Today")}
                width={1440}
                height={900}
                unoptimized
              />
            </a>
            <p>
              {t(
                "A portfolio demonstration with fictional organizations and customers.",
              )}
            </p>
            <ButtonLink href="/app/today?preview=1">
              {t("Explore sample screens")}
              <ArrowRight size={17} />
            </ButtonLink>
          </div>
        )}
      </section>
    </PublicShell>
  );
}

export function AuthPage({
  mode = "login",
}: {
  mode?: "login" | "recover" | "update_password" | "invitation" | "mfa";
}) {
  const router = useRouter();
  const { t } = useUi();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(params.get("token") ?? "");
  const [code, setCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [enrolment, setEnrolment] = useState<{
    id?: string;
    qr_code?: string;
    secret?: string;
  } | null>(null);
  const [signup, setSignup] = useState(false);
  const [factors, setFactors] = useState<
    { id: string; friendly_name?: string; status?: string }[]
  >([]);
  useEffect(() => {
    if (mode !== "mfa") return;
    void api<{
      data: { id: string; friendly_name?: string; status?: string }[];
    }>("/api/auth", { action: "mfa_list" })
      .then((result) => {
        setFactors(result.data);
        if (result.data[0]) setFactorId(result.data[0].id);
      })
      .catch((reason) => setError(errorMessage(reason, t)));
  }, [mode, t]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      if (mode === "invitation") {
        if (signup) {
          await api("/api/auth", { action: "signup", email, password });
          setSuccess(
            t(
              "Check your email to confirm your account, then sign in and accept this invitation.",
            ),
          );
          return;
        }
        const value = await api<{ message?: string }>("/api/commands", {
          action: "accept_invitation",
          token,
        });
        setSuccess(value.message ?? t("Record saved."));
        router.push("/app/today");
        router.refresh();
      } else if (mode === "mfa") {
        await api("/api/auth", {
          action: "mfa_challenge",
          factor_id: factorId || enrolment?.id,
          code,
        });
        setSuccess(t("Record saved."));
      } else {
        const result = await api<{ message?: string }>("/api/auth", {
          action:
            mode === "recover"
              ? "recover"
              : mode === "update_password"
                ? "update_password"
                : "login",
          ...(mode === "update_password"
            ? { password }
            : { email, ...(mode !== "recover" ? { password } : {}) }),
        });
        if (mode === "login") {
          router.push("/app/today");
          router.refresh();
        } else
          setSuccess(result.message ? t(result.message) : t("Record saved."));
      }
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  async function enrol() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{
        id?: string;
        totp?: { qr_code?: string; secret?: string };
        qr_code?: string;
        secret?: string;
      }>("/api/auth", { action: "mfa_enroll" });
      setEnrolment({
        id: result.id,
        qr_code: result.totp?.qr_code ?? result.qr_code,
        secret: result.totp?.secret ?? result.secret,
      });
      setFactorId(result.id ?? "");
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError("");
    try {
      await api("/api/auth", {
        action: "mfa_unenroll",
        factor_id: factorId,
        code,
      });
      setSuccess(t("Record saved."));
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  const title =
    mode === "recover"
      ? "Reset your password"
      : mode === "update_password"
        ? "Update password"
        : mode === "invitation"
          ? "Accept invitation"
          : mode === "mfa"
            ? "Two-step verification"
            : "Welcome back.";
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <Link href="/" className="wordmark">
          QuoteFlow<span>↗</span>
        </Link>
        <div>
          <span className="eyebrow">
            {t("Clear proposals. Better follow-through.")}
          </span>
          <h2>{t("A calmer way to win the next job.")}</h2>
          <div className="auth-story-line" />
          <p>{t("Nothing gets lost between the request and the yes.")}</p>
        </div>
        <small>
          {t(
            "A portfolio demonstration with fictional organizations and customers.",
          )}
        </small>
      </aside>
      <div className="auth-main">
        <div className="auth-top">
          <Link href="/">← {t("Back to QuoteFlow")}</Link>
          <Preferences />
        </div>
        <div className="auth-form-wrap">
          <div className="eyebrow">QUOTEFLOW / {t("Account")}</div>
          <h1>{t(title)}</h1>
          <p>
            {t(
              mode === "invitation"
                ? "Sign in with the invited email before accepting. Invitations expire and can be used once."
                : mode === "mfa"
                  ? "Keep your authenticator recovery process secure. Contact the organization owner if you lose access."
                  : "Sign in to your workspace to keep the next job moving.",
            )}
          </p>
          {error && <Notice tone="error">{error}</Notice>}
          {success && <Notice tone="success">{success}</Notice>}
          <form onSubmit={submit} className="stack-form">
            {mode === "invitation" ? (
              <>
                <Field label={t("Invitation token")}>
                  <input
                    required
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    autoComplete="off"
                  />
                </Field>
                <label className="check-field">
                  <input
                    type="checkbox"
                    checked={signup}
                    onChange={(event) => setSignup(event.target.checked)}
                  />
                  {t("Create")} {t("Account")}
                </label>
                {signup && (
                  <>
                    <Field label={t("Email")}>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                      />
                    </Field>
                    <Field label={t("Password")}>
                      <input
                        type="password"
                        required
                        minLength={12}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="new-password"
                      />
                    </Field>
                  </>
                )}
              </>
            ) : mode === "mfa" ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={enrol}
                  busy={busy}
                >
                  {t("Enrol authenticator")}
                </Button>
                {enrolment?.qr_code && (
                  <div className="qr-wrap">
                    <Image
                      unoptimized
                      src={
                        enrolment.qr_code.startsWith("data:")
                          ? enrolment.qr_code
                          : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrolment.qr_code)}`
                      }
                      alt={t("Enrol authenticator")}
                      width={200}
                      height={200}
                    />
                    {enrolment.secret && <code>{enrolment.secret}</code>}
                  </div>
                )}
                <Field label={t("Two-step verification")}>
                  <Select
                    required
                    value={factorId}
                    onChange={(event) => setFactorId(event.target.value)}
                  >
                    <option value="">{t("Enrol authenticator")}</option>
                    {factors.map((factor) => (
                      <option value={factor.id} key={factor.id}>
                        {factor.friendly_name ?? t("Account")}
                      </option>
                    ))}
                    {enrolment?.id &&
                      !factors.some((factor) => factor.id === enrolment.id) && (
                        <option value={enrolment.id}>
                          {t("Enrol authenticator")}
                        </option>
                      )}
                  </Select>
                </Field>
                <Field label={t("Authenticator code")}>
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    autoComplete="one-time-code"
                  />
                </Field>
              </>
            ) : (
              <>
                {mode !== "update_password" && (
                  <Field label={t("Email")}>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                    />
                  </Field>
                )}
                {mode !== "recover" && (
                  <Field
                    label={t(
                      mode === "update_password" ? "New password" : "Password",
                    )}
                  >
                    <input
                      type="password"
                      required
                      minLength={mode === "update_password" ? 12 : 1}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete={
                        mode === "update_password"
                          ? "new-password"
                          : "current-password"
                      }
                    />
                  </Field>
                )}
              </>
            )}
            <Button type="submit" busy={busy}>
              {t(
                mode === "recover"
                  ? "Send recovery link"
                  : mode === "update_password"
                    ? "Update password"
                    : mode === "invitation"
                      ? "Accept invitation"
                      : mode === "mfa"
                        ? "Verify code"
                        : "Sign in",
              )}
              <ArrowRight size={17} />
            </Button>
            {mode === "login" && (
              <Link href="/recovery">{t("Forgot password?")}</Link>
            )}
            {mode === "mfa" && (
              <Button
                type="button"
                variant="danger"
                onClick={remove}
                busy={busy}
                disabled={!factorId || !code}
              >
                {t("Remove authenticator")}
              </Button>
            )}
          </form>
          {mode === "login" && (
            <div className="auth-demo">
              <span>{t("Demo — fictional data")}</span>
              <Link href="/demo">{t("Try demo")} ↗</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RequestQuotePage({ slug }: { slug: string }) {
  const { t, online } = useUi();
  const [business, setBusiness] = useState<OrganizationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [key] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : "",
  );
  useEffect(() => {
    api<
      {
        data?: OrganizationData;
        business?: OrganizationData;
      } & Partial<OrganizationData>
    >(`/api/public/business/${encodeURIComponent(slug)}`)
      .then((value) =>
        setBusiness(
          value.data ?? value.business ?? (value as OrganizationData),
        ),
      )
      .catch((reason) => setError(errorMessage(reason, t)))
      .finally(() => setLoading(false));
  }, [slug, t]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await api<{
        reference?: string;
        number?: string;
        data?: { reference?: string; number?: string };
      }>(`/api/request-quote/${encodeURIComponent(slug)}`, {
        name: form.get("customer_name"),
        contact_name: form.get("contact_name"),
        email: form.get("email"),
        phone: form.get("phone"),
        service: form.get("service"),
        location: form.get("location"),
        description: form.get("description"),
        desired_date: form.get("desired_date") || null,
        website: form.get("website"),
        idempotency_key: key,
      });
      setReceipt(
        result.reference ??
          result.number ??
          result.data?.reference ??
          result.data?.number ??
          key,
      );
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Loading />;
  if (!business)
    return (
      <PublicShell>
        <section className="information-page">
          <h1>{t("Request a quote")}</h1>
          <Notice tone="error">{error}</Notice>
          <ButtonLink href="/demo" variant="secondary">
            {t("Try demo")}
          </ButtonLink>
        </section>
      </PublicShell>
    );
  return (
    <PublicShell>
      <section className="request-page">
        <aside>
          <div className="eyebrow">{business.name}</div>
          <h1>{t("Tell us about your project.")}</h1>
          <p>{t("A few details today. A clear proposal next.")}</p>
          <div className="request-services">
            {business.services?.map((service) => (
              <span key={service}>
                <Check size={16} />
                {t(service)}
              </span>
            ))}
          </div>
          <h3>{t("Coverage area")}</h3>
          <p>{business.coverage_area}</p>
          <small>
            {t("Photos can be shared later through an authenticated account.")}
          </small>
        </aside>
        <div className="request-form-panel">
          {receipt ? (
            <div className="receipt-state">
              <CheckCheck size={40} />
              <h2>{t("Your request was received.")}</h2>
              <span>{t("Receipt reference")}</span>
              <strong>{receipt}</strong>
              <p>
                {t(
                  "This confirms receipt only. No external email has been sent and portal access has not been granted.",
                )}
              </p>
            </div>
          ) : (
            <>
              <h2>{t("Request a quote")}</h2>
              {business.is_demo && (
                <Notice>
                  {t("Please use fictional information in this demonstration.")}
                </Notice>
              )}
              {error && <Notice tone="error">{error}</Notice>}
              <form onSubmit={submit} className="stack-form">
                <div className="form-grid">
                  <Field label={t("Company name")}>
                    <input name="customer_name" required maxLength={150} />
                  </Field>
                  <Field label={t("Contact name")}>
                    <input name="contact_name" required maxLength={150} />
                  </Field>
                  <Field label={t("Email")}>
                    <input name="email" type="email" required maxLength={254} />
                  </Field>
                  <Field label={t("Phone")}>
                    <input name="phone" type="tel" maxLength={30} />
                  </Field>
                </div>
                <Field label={t("Service")}>
                  <Select name="service" required>
                    <option value="">{t("Service")}</option>
                    {business.services?.map((service) => (
                      <option value={service} key={service}>
                        {t(service)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t("Approximate location")}>
                  <input name="location" required maxLength={200} />
                </Field>
                <Field label={t("Description")}>
                  <textarea
                    name="description"
                    required
                    rows={4}
                    maxLength={3000}
                  />
                </Field>
                <Field label={t("Desired date")}>
                  <input name="desired_date" type="date" />
                </Field>
                <div className="honeypot" aria-hidden="true">
                  <label>
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>
                <Button type="submit" busy={busy} disabled={!online}>
                  {t("Request a quote")}
                  <ArrowRight size={17} />
                </Button>
              </form>
            </>
          )}
        </div>
      </section>
    </PublicShell>
  );
}

export function OfflinePage() {
  const { t } = useUi();
  return (
    <div className="centered-container">
      <div className="wordmark">
        QuoteFlow<span>↗</span>
      </div>
      <h1>{t("Offline")}</h1>
      <p>
        {t(
          "QuoteFlow needs a connection to load business records and confirm changes. Your private data is not stored in the offline cache.",
        )}
      </p>
      <ButtonLink href="/app/today">{t("Return to workspace")}</ButtonLink>
    </div>
  );
}
