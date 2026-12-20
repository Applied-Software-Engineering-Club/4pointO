"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { AppTile, osApps, type OsApp } from "./apps";
import { useRunOsAction } from "./useOsAction";

/** Calendar and Notes stay in search; Courses and the Personal tab already open them. */
const dockApps = osApps.filter((app) => app.inDock !== false);

function isActive(app: OsApp, pathname: string, params: URLSearchParams) {
  if (!app.href) return false;
  const target = new URL(app.href, "http://4pointo.local");
  if (target.pathname !== pathname) return false;
  // An app that names a tab or view is open only on that one; otherwise any tab of its page counts.
  return [...target.searchParams].every(([key, value]) => params.get(key) === value);
}

function subscribeClock(callback: () => void) {
  const id = window.setInterval(callback, 10_000);
  return () => window.clearInterval(id);
}
function clockLabel() {
  const now = new Date();
  return `${now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

export function Dock() {
  const pathname = usePathname();
  const params = useSearchParams();
  const runAction = useRunOsAction();
  const [launching, setLaunching] = useState<string | null>(null);
  // Minute-level clock; the server renders nothing so hydration never disagrees.
  const clock = useSyncExternalStore(subscribeClock, clockLabel, () => "");
  // With an app already open, the next one takes its place, so closing it goes back to the desktop rather than to the last app.
  const replace = pathname !== "/";

  /** Where the tapped icon sits across the screen: the window grows out of that spot. */
  function openFrom(icon: HTMLElement) {
    const box = icon.getBoundingClientRect();
    document.documentElement.style.setProperty("--open-x", `${((box.left + box.width / 2) / window.innerWidth) * 100}%`);
  }

  function launch(id: string) {
    setLaunching(id);
    window.setTimeout(() => setLaunching((current) => current === id ? null : current), 700);
  }

  return <div className="os-dock-layer">
    <span aria-hidden="true" />
    <nav className="os-dock" aria-label="Apps">
      {dockApps.map((app) => {
        const active = isActive(app, pathname, params);
        const className = `dock-item ${launching === app.id ? "is-launching" : ""} ${active ? "is-open" : ""}`;
        const content = <><AppTile id={app.id} /><span className="dock-label">{app.label}</span></>;
        return <span key={app.id} className="dock-slot" data-tour={`dock-${app.id}`}>
          {app.action === "study" && <span className="dock-divider" aria-hidden="true" />}
          {app.href
            ? <Link href={app.href} replace={replace} className={className} aria-current={active ? "page" : undefined} aria-label={`${app.label}: ${app.description}`} transitionTypes={[app.href.startsWith("/?") ? "app-close" : "app-open"]} onClick={(event) => { openFrom(event.currentTarget); launch(app.id); }}>{content}</Link>
            : <button type="button" className={className} aria-label={`${app.label}: ${app.description}`} onClick={() => { launch(app.id); runAction(app.action!); }}>{content}</button>}
        </span>;
      })}
    </nav>
    <p className="os-clock" aria-hidden="true">{clock}</p>
  </div>;
}
