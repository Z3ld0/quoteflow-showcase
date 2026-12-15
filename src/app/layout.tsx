import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { UiProvider } from "@/components/ui-context";
import "./globals.css";
// Request nonces must be rendered into the same response, including public pages.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: {
    default: "QuoteFlow — Clear proposals. Better follow-through.",
    template: "%s | QuoteFlow",
  },
  description:
    "A considered quoting workflow for Canadian painting, commercial cleaning and maintenance businesses. Portfolio demonstration with fictional data.",
  applicationName: "QuoteFlow",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "QuoteFlow" },
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#164f50",
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-CA" suppressHydrationWarning>
      <body>
        <UiProvider>
          <Suspense
            fallback={
              <div className="loading-state" role="status">
                QuoteFlow…
              </div>
            }
          >
            {children}
          </Suspense>
        </UiProvider>
      </body>
    </html>
  );
}
