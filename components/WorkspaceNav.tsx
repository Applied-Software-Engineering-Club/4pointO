"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { slideWorkspace, workspaceEvent } from "./os/workspace";

const views = ["Overview", "Academic", "Personal"];

export function WorkspaceNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = pathname === "/" ? params.get("view") ?? "overview" : "academic";

  // On the desktop, a workspace is just a different arrangement of the same data: switch it in
  // the browser, with no trip to the server, and slide the widgets over. Elsewhere (an app open
  // as a full page), the link navigates home as usual.
  function switchView(event: MouseEvent<HTMLAnchorElement>, href: string, index: number) {
    if (pathname !== "/" || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Read where we are from the address bar, not the last render: a quick second tap can land
    // before the first one's URL change has re-rendered the tabs.
    const current = views.findIndex((label) => label.toLowerCase() === (new URLSearchParams(window.location.search).get("view") ?? "overview"));
    if (index === current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    const show = () => {
      flushSync(() => { window.dispatchEvent(new CustomEvent(workspaceEvent, { detail: views[index].toLowerCase() })); });
      window.history.pushState(null, "", href);
    };
    // Workspaces sit side by side: moving right slides the widgets left, and back again.
    slideWorkspace(index > current ? "forward" : "back", show);
  }

  return <nav className="workspace-tabs" aria-label="Workspace">
    {views.map((label, index) => {
      const href = label === "Overview" ? "/" : `/?view=${label.toLowerCase()}`;
      return <Link key={label} href={href} aria-current={selected === label.toLowerCase() ? "page" : undefined}
        transitionTypes={pathname !== "/" ? ["app-close"] : undefined} onClick={(event) => switchView(event, href, index)}>{label}</Link>;
    })}
  </nav>;
}
