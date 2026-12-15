"use client";
import { useUi } from "@/components/ui-context";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = useUi();
  return (
    <main className="centered-container">
      <div className="wordmark">
        QuoteFlow<span>↗</span>
      </div>
      <h1>
        {t("The request could not be completed. Your draft has been kept.")}
      </h1>
      <button className="button button-primary" onClick={reset}>
        {t("Try again")}
      </button>
    </main>
  );
}
