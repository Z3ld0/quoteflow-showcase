import type { ReactNode } from "react";
import { WorkspaceProvider } from "@/components/common";
import { AppShell } from "@/components/shell";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
