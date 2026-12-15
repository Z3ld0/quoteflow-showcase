import type { ReactNode } from "react";
import { WorkspaceProvider } from "@/components/common";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default function PortalLayout({ children }: { children: ReactNode }) {
  return <WorkspaceProvider>{children}</WorkspaceProvider>;
}
