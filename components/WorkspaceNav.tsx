"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type MouseEvent } from "react";
import { switchWorkspace, workspaceHref, workspaces, type Workspace } from "./os/workspace";

const labels: Record<Workspace, string> = { overview: "Overview", academic: "Academic", personal: "Personal" };

export function WorkspaceNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  // Only the desktop has workspaces; on any other page (an app, Privacy) none of them is current.
  const selected = pathname === "/" ? params.get("view") ?? "overview" : null;

  // On the desktop, a workspace is just a different arrangement of the same data: switch it in
  // the browser, with no trip to the server, and slide the widgets over. Elsewhere (an app open
  // as a full page), the link navigates home as usual.
  function switchView(event: MouseEvent<HTMLAnchorElement>, view: Workspace) {
    if (pathname !== "/" || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    switchWorkspace(view);
  }

  return <nav className="workspace-tabs tabs" aria-label="Workspace">
    {workspaces.map((view) => <Link key={view} href={workspaceHref(view)} aria-current={selected === view ? "page" : undefined} data-tour={`workspace-${view}`}
      transitionTypes={pathname !== "/" ? ["app-close"] : undefined} onClick={(event) => switchView(event, view)}>{labels[view]}</Link>)}
  </nav>;
}
