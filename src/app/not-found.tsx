import Link from "next/link";
export default function NotFound() {
  return (
    <main className="centered-container">
      <div className="wordmark">
        QuoteFlow<span>↗</span>
      </div>
      <h1>404</h1>
      <p>This page is unavailable. / Esta página no está disponible.</p>
      <Link className="button button-primary" href="/">
        QuoteFlow ↗
      </Link>
    </main>
  );
}
