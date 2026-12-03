"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const views = ["Overview", "Academic", "Personal"];

export function WorkspaceNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = pathname === "/" ? params.get("view") ?? "overview" : "academic";
  const current = views.findIndex((label) => label.toLowerCase() === selected);
  return <nav className="workspace-tabs" aria-label="Workspace">
    {views.map((label, index) => <Link key={label} href={label === "Overview" ? "/" : `/?view=${label.toLowerCase()}`} aria-current={selected === label.toLowerCase() ? "page" : undefined}
      // Workspaces sit side by side: moving right slides the desktop left, and back again.
      transitionTypes={[pathname !== "/" ? "app-close" : index >= current ? "workspace-forward" : "workspace-back"]}>{label}</Link>)}
  </nav>;
}
