"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, Button, errorMessage, Notice, useWorkspace } from "./common";
import { useUi, useUnsavedChanges } from "./ui-context";

export function MutationForm({
  children,
  action,
  payload,
  onSuccess,
  submit = "Save",
  onCancel,
  className = "",
}: {
  children: ReactNode;
  action: string;
  payload: (form: FormData) => Record<string, unknown>;
  onSuccess?: (result: Record<string, unknown>) => void;
  submit?: string;
  onCancel?: () => void;
  className?: string;
}) {
  const { t, online } = useUi();
  const { preview } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const key = useRef<string | null>(null);
  useUnsavedChanges(dirty);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (preview) {
      setError(
        t(
          "This sample is read-only. Start an authenticated demo to make changes.",
        ),
      );
      return;
    }
    if (!key.current) key.current = crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const result = await api<Record<string, unknown>>("/api/commands", {
        action,
        ...payload(new FormData(event.currentTarget)),
        ...([
          "send_quote",
          "decide_quote",
          "convert_job",
          "record_payment",
        ].includes(action)
          ? { idempotency_key: key.current }
          : {}),
      });
      setDirty(false);
      key.current = null;
      onSuccess?.(
        result.data &&
          typeof result.data === "object" &&
          !Array.isArray(result.data)
          ? (result.data as Record<string, unknown>)
          : result,
      );
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      data-qf-dirty={dirty}
      className={`stack-form ${className}`}
      onSubmit={handleSubmit}
      onChange={() => setDirty(true)}
    >
      {preview && (
        <Notice>
          {t(
            "This sample is read-only. Start an authenticated demo to make changes.",
          )}
        </Notice>
      )}
      {children}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="form-actions">
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              if (
                !dirty ||
                window.confirm(t("You have unsaved changes. Leave this page?"))
              )
                onCancel();
            }}
          >
            {t("Cancel")}
          </Button>
        )}
        <Button type="submit" busy={busy} disabled={!online || preview}>
          {t(submit)}
        </Button>
      </div>
    </form>
  );
}

export function CommandButton({
  action,
  payload,
  children,
  onSuccess,
  variant = "secondary",
  confirmation,
}: {
  action: string;
  payload: Record<string, unknown>;
  children: ReactNode;
  onSuccess?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  confirmation?: string;
}) {
  const { t, online } = useUi();
  const { preview } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const key = useRef<string | null>(null);
  async function run() {
    if (confirmation && !window.confirm(t(confirmation))) return;
    if (!key.current) key.current = crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      await api("/api/commands", {
        action,
        ...payload,
        ...([
          "send_quote",
          "decide_quote",
          "convert_job",
          "record_payment",
        ].includes(action)
          ? { idempotency_key: key.current }
          : {}),
      });
      setSuccess(true);
      key.current = null;
      onSuccess?.();
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="command-control">
      <Button
        onClick={run}
        variant={variant}
        busy={busy}
        disabled={!online || preview || success}
      >
        {children}
      </Button>
      {success && (
        <span className="text-small success-text" role="status">
          {t("Record saved.")}
        </span>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function stringValue(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}
export function optionalValue(form: FormData, name: string) {
  return stringValue(form, name) || null;
}
export function dateTimeValue(form: FormData, name: string) {
  const value = stringValue(form, name);
  return value ? new Date(value).toISOString() : null;
}
