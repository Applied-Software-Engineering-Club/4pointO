"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type MouseEvent } from "react";
import { switchWorkspace, workspaceHref, workspaces, type Workspace } from "./os/workspace";

let sliding = 0;
/**
 * The underline glides from the current tab to the one tapped. A line drawn just for the move does
 * the gliding; when it lands, the tab's own underline takes over again.
 */
function slideUnderline(target: HTMLAnchorElement) {
  const nav = target.parentElement;
  const from = nav?.querySelector<HTMLElement>(":scope > a[aria-current]");
  if (!nav || !from || from === target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  nav.querySelector(":scope > .tab-slider")?.remove();
  const line = document.createElement("span");
  line.className = "tab-slider";
  line.setAttribute("aria-hidden", "true");
  nav.append(line);
  nav.classList.add("is-sliding");
  const run = ++sliding;
  const at = (tab: HTMLElement) => ({ translate: `${tab.offsetLeft}px 0`, width: `${tab.offsetWidth}px` });
  line.animate([at(from), at(target)], { duration: 340, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" }).finished
    .catch(() => {})
    .finally(() => { line.remove(); if (run === sliding) nav.classList.remove("is-sliding"); });
}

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
    slideUnderline(event.currentTarget);
    switchWorkspace(view);
  }

  return <nav className="workspace-tabs tabs" aria-label="Workspace">
    {workspaces.map((view) => <Link key={view} href={workspaceHref(view)} aria-current={selected === view ? "page" : undefined} data-tour={`workspace-${view}`}
      transitionTypes={pathname !== "/" ? ["app-close"] : undefined} onClick={(event) => switchView(event, view)}>{labels[view]}</Link>)}
  </nav>;
}
