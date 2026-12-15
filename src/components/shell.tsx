"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  BriefcaseBusiness,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  Globe2,
  House,
  LogOut,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sun,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  api,
  ApiError,
  Button,
  Modal,
  Notice,
  Select,
  useWorkspace,
  errorMessage,
} from "./common";
import { useUi } from "./ui-context";

const navigation = [
  { href: "/app/today", label: "Today", icon: House },
  {
    href: "/app/opportunities",
    label: "Opportunities",
    icon: BriefcaseBusiness,
  },
  { href: "/app/customers", label: "Customers", icon: UsersRound },
  { href: "/app/quotes", label: "Quotes", icon: ClipboardList },
  { href: "/app/catalog", label: "Service catalogue", icon: BookOpen },
];

export function Preferences({ compact = false }: { compact?: boolean }) {
  const { t, locale, setLocale, theme, setTheme } = useUi();
  return (
    <div className={`preferences ${compact ? "compact" : ""}`}>
      <button
        className="icon-button"
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        aria-label={`${t("Theme")}: ${t(theme === "light" ? "Dark" : "Light")}`}
      >
        {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
      </button>
      <label className="language-control">
        <Globe2 size={16} aria-hidden="true" />
        <span className="sr-only">{t("Language")}</span>
        <select
          aria-label={t("Language")}
          value={locale}
          onChange={(event) => setLocale(event.target.value as "en-CA" | "es")}
        >
          <option value="en-CA">EN</option>
          <option value="es">ES</option>
        </select>
      </label>
    </div>
  );
}

export function DemoActorSwitch() {
  const { session, preview } = useWorkspace();
  const { t, online, broadcastSessionEvent } = useUi();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!session.demo || !session.organization?.is_demo || preview) return null;
  async function switchActor(actor: string) {
    if (document.querySelector('[data-qf-dirty="true"]')) {
      setError(t("Save or discard your draft before switching perspectives."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<{ redirect: string }>("/api/demo", {
        action: "switch",
        actor,
        ...(/^\/(?:app|portal)\/quotes\/([0-9a-f-]{36})$/.test(pathname)
          ? { quote_id: pathname.split("/")[3] }
          : {}),
      });
      const target = new URL(result.redirect, location.origin);
      if (
        target.origin !== location.origin ||
        !/^\/(?:app\/(?:today|quotes(?:\/[0-9a-f-]{36})?|opportunities)|portal\/quotes\/[0-9a-f-]{36})$/.test(
          target.pathname,
        )
      )
        throw new Error("invalid_redirect");
      broadcastSessionEvent("demo_actor_changed");
      location.assign(target.href);
    } catch (reason) {
      setError(
        reason instanceof ApiError &&
          (reason.status === 409 || reason.code === "DEMO_AUTH_UNAVAILABLE")
          ? t(reason.message)
          : errorMessage(reason, t),
      );
      setBusy(false);
    }
  }
  return (
    <div className="demo-actor-control">
      <div className="demo-actor-bar">
        <label htmlFor="demo-perspective">{t("Demo perspective")}</label>
        <Select
          id="demo-perspective"
          aria-label={t("Demo perspective")}
          value={session.demo_actor ?? "owner"}
          disabled={!online || busy}
          onChange={(event) => {
            void switchActor(event.target.value);
          }}
        >
          <option value="owner">{t("Business owner")}</option>
          <option value="owner_review">
            {t("Independent owner reviewer")}
          </option>
          <option value="coordinator">{t("Coordinator")}</option>
          <option value="estimator">{t("Estimator")}</option>
          <option value="customer">{t("Customer")}</option>
        </Select>
        {busy && (
          <span role="status" className="text-small">
            {t("Switching perspective…")}
          </span>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t, online } = useUi();
  const { session, preview, href, reload } = useWorkspace();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [installPrompt, setInstallPrompt] = useState<
    (Event & { prompt: () => Promise<void> }) | null
  >(null);
  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  async function logout() {
    setBusy(true);
    try {
      if (!preview) await api("/api/auth", { action: "logout" });
      localStorage.removeItem("qf-draft");
      if (typeof BroadcastChannel === "function") {
        const channel = new BroadcastChannel("qf-session");
        channel.postMessage("logout");
        channel.close();
      }
      window.dispatchEvent(new Event("qf-identity-changed"));
      document.documentElement.dataset.sessionReloading = "true";
      location.replace("/login");
    } catch (reason) {
      setError(errorMessage(reason, t));
      setBusy(false);
    }
  }
  async function resetDemo() {
    setBusy(true);
    setError("");
    try {
      await api("/api/demo", { action: "reset" });
      location.replace("/app/today");
    } catch (reason) {
      setError(errorMessage(reason, t));
      setBusy(false);
    }
  }
  const name = session.organization?.name ?? "QuoteFlow";
  const displayName =
    session.membership?.display_name ?? session.user?.email ?? t("Account");
  return (
    <div className="application">
      <a className="skip-link" href="#main-content">
        {t("Continue")}
      </a>
      <div className="mobile-topbar">
        <Link href={href("/app/today")} className="wordmark">
          QuoteFlow<span>↗</span>
        </Link>
        <button
          className="icon-button"
          onClick={() => setMenu(!menu)}
          aria-label={t(menu ? "Close navigation" : "Open navigation")}
          aria-expanded={menu}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
      <aside className={`sidebar ${menu ? "is-open" : ""}`}>
        <div className="sidebar-top">
          <Link href={href("/app/today")} className="wordmark">
            QuoteFlow<span>↗</span>
          </Link>
          <span className="brand-caption">
            {t("Clear proposals. Better follow-through.")}
          </span>
        </div>
        <div className="workspace-selector">
          <div className="organization-monogram">{name.slice(0, 1)}</div>
          <div>
            <span>{name}</span>
            <small>
              {t(session.demo ? "Fictional workspace" : "Workspace")}
            </small>
          </div>
          <ChevronDown size={15} />
        </div>
        {session.organizations && session.organizations.length > 1 && (
          <label className="sr-only-focus">
            <span>{t("Switch workspace")}</span>
            <select
              aria-label={t("Switch workspace")}
              value={session.organization?.id}
              onChange={async (event) => {
                await api("/api/session", {
                  organization_id: event.target.value,
                });
                reload();
              }}
            >
              <option value={session.organization?.id}>{name}</option>
              {session.organizations
                .filter((org) => org.id !== session.organization?.id)
                .map((org) => (
                  <option value={org.id} key={org.id}>
                    {org.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        <div className="sidebar-section-label">{t("Workspace")}</div>
        <nav className="main-nav" aria-label={t("Workspace")}>
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={href(item.href)}
              onClick={() => setMenu(false)}
              className={
                pathname === item.href ||
                (item.href !== "/app/today" &&
                  pathname.startsWith(`${item.href}/`))
                  ? "active"
                  : ""
              }
            >
              <item.icon size={19} strokeWidth={1.7} />
              <span>{t(item.label)}</span>
              {item.label === "Today" && <span className="nav-dot" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="eyebrow">{t("Focus on today")}</span>
            <p>{t("Every request has a next step.")}</p>
            <Link href={href("/app/today")}>
              {t("Your next steps")} <span>↗</span>
            </Link>
          </div>
          <Link
            className={`sidebar-settings ${pathname === "/app/settings" ? "active" : ""}`}
            href={href("/app/settings")}
            onClick={() => setMenu(false)}
          >
            <Settings2 size={18} />
            {t("Settings")}
          </Link>
          <div className="sidebar-profile">
            <span className="avatar">
              {displayName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{displayName}</strong>
              <small>
                {t(
                  session.membership?.role === "owner"
                    ? "Owner"
                    : session.membership?.role === "coordinator"
                      ? "Coordinator"
                      : "Estimator",
                )}
              </small>
            </div>
            <button
              className="icon-button"
              onClick={logout}
              aria-label={t("Sign out")}
              disabled={busy}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="menu-backdrop"
          aria-label={t("Close navigation")}
          onClick={() => setMenu(false)}
        />
      )}
      <div className="app-body">
        <div className="topbar">
          <div className="breadcrumb">
            {t("Workspace")} <span>/</span>{" "}
            <strong>
              {t(
                navigation.find((item) => pathname.startsWith(item.href))
                  ?.label ?? "Settings",
              )}
            </strong>
          </div>
          <div className="topbar-tools">
            {session.demo && (
              <span className="demo-tag">
                <span />
                {t("Demo — fictional data")}
              </span>
            )}
            <Preferences compact />
          </div>
        </div>
        <DemoActorSwitch />
        {preview && (
          <div className="preview-banner">
            <span>
              <strong>{t("Read-only sample")}</strong>{" "}
              <span>
                {t(
                  "Sample screens use fictional data. Changes are unavailable here. Start an authenticated demo to save work.",
                )}
              </span>
            </span>
            <Link href="/demo">
              {t("Start demo")} <ExternalLink size={13} />
            </Link>
          </div>
        )}
        {!online && (
          <div className="offline-banner" role="alert">
            {t(
              "You are offline. Reconnect before saving or confirming an action.",
            )}
          </div>
        )}
        <main id="main-content" className="app-main" tabIndex={-1}>
          {error && <Notice tone="error">{error}</Notice>}
          {children}
        </main>
        <footer className="app-footer">
          <span>
            QuoteFlow <span>·</span> {t("For your next chapter of work.")}
          </span>
          <div>
            {session.demo && !preview && (
              <button onClick={() => setReset(true)}>
                <RotateCcw size={13} />
                {t("Reset my demo")}
              </button>
            )}
            {installPrompt && (
              <button
                onClick={async () => {
                  await installPrompt.prompt();
                  setInstallPrompt(null);
                }}
              >
                {t("Install app")}
              </button>
            )}
            <Link href="/security">
              <ShieldCheck size={13} />
              {t("Security")}
            </Link>
          </div>
        </footer>
      </div>
      <Link href={href("/app/quotes?new=1")} className="mobile-create">
        <Plus size={19} />
        {t("New quote")}
      </Link>
      <Modal
        open={reset}
        onOpenChange={setReset}
        title={t("Confirm reset")}
        description={t(
          "This removes only your fictional demo records and starts again. Continue?",
        )}
      >
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setReset(false)}>
            {t("Cancel")}
          </Button>
          <Button variant="danger" onClick={resetDemo} busy={busy}>
            {t("Reset my demo")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export function PublicContact({ security = false }: { security?: boolean }) {
  const { t } = useUi();
  const [configuration, setConfiguration] = useState<{
    contact_url: string | null;
    security_contact_email: string | null;
  }>({ contact_url: null, security_contact_email: null });
  useEffect(() => {
    void api<{
      contact_url: string | null;
      security_contact_email: string | null;
    }>("/api/public/config")
      .then(setConfiguration)
      .catch(() => undefined);
  }, []);
  if (security && configuration.security_contact_email)
    return (
      <a
        className="text-link"
        href={`mailto:${configuration.security_contact_email}`}
      >
        {configuration.security_contact_email}
      </a>
    );
  if (configuration.contact_url)
    return (
      <a className="button button-secondary" href={configuration.contact_url}>
        {t("Contact")}
        <ExternalLink size={15} />
      </a>
    );
  return <small>{t("Contact details are not configured.")}</small>;
}

export function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useUi();
  return (
    <div className="public-site">
      <header className="public-header">
        <Link href="/" className="wordmark">
          QuoteFlow<span>↗</span>
        </Link>
        <nav aria-label={t("Overview")}>
          <Link href="/case-study">{t("Case study")}</Link>
          <Link href="/security">{t("Security")}</Link>
        </nav>
        <div className="public-header-actions">
          <Preferences />
          <Link href="/login" className="public-signin">
            {t("Sign in")}
          </Link>
          <Link href="/demo" className="button button-primary">
            {t("Try demo")}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>
      <main>{children}</main>
      <footer className="public-footer">
        <div>
          <Link href="/" className="wordmark">
            QuoteFlow<span>↗</span>
          </Link>
          <p>{t("Proposal management for Canadian service businesses.")}</p>
          <small>
            {t(
              "A portfolio demonstration with fictional organizations and customers.",
            )}
          </small>
        </div>
        <nav>
          <Link href="/case-study">{t("Case study")}</Link>
          <Link href="/security">{t("Security")}</Link>
          <Link href="/privacy">{t("Privacy")}</Link>
        </nav>
        <div className="footer-fine">
          © {new Date().getUTCFullYear()} QuoteFlow
          <br />
          <PublicContact />
        </div>
      </footer>
    </div>
  );
}
