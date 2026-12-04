"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { AppTile, osApps, type OsApp } from "./apps";
import { useRunOsAction } from "./useOsAction";

/** Calendar and Notes stay in search; Courses and the Personal tab already open them. */
const dockApps = osApps.filter((app) => app.inDock !== false);

const reach = 120;
const lift = 0.5;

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
  const items = useRef<(HTMLElement | null)[]>([]);
  const [launching, setLaunching] = useState<string | null>(null);
  // Minute-level clock; the server renders nothing so hydration never disagrees.
  const clock = useSyncExternalStore(subscribeClock, clockLabel, () => "");

  function magnify(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 640px)").matches) return;
    for (const item of items.current) {
      if (!item) continue;
      const box = item.getBoundingClientRect();
      const distance = Math.abs(event.clientX - (box.left + box.width / 2));
      // Cosine falloff reads smoother than a linear ramp as the pointer glides across.
      const strength = distance > reach ? 0 : (Math.cos((distance / reach) * Math.PI) + 1) / 2;
      item.style.setProperty("--dock-scale", String(1 + lift * strength));
    }
  }
  function settle() {
    for (const item of items.current) item?.style.setProperty("--dock-scale", "1");
  }
  function launch(id: string) {
    setLaunching(id);
    window.setTimeout(() => setLaunching((current) => current === id ? null : current), 700);
  }

  return <div className="os-dock-layer">
    <span aria-hidden="true" />
    <nav className="os-dock" aria-label="Apps" onPointerMove={magnify} onPointerLeave={settle}>
      {dockApps.map((app, index) => {
        const active = isActive(app, pathname, params);
        const className = `dock-item ${launching === app.id ? "is-launching" : ""} ${active ? "is-open" : ""}`;
        const content = <><AppTile id={app.id} /><span className="dock-label">{app.label}</span></>;
        return <span key={app.id} className="dock-slot" ref={(node) => { items.current[index] = node; }}>
          {app.action === "study" && <span className="dock-divider" aria-hidden="true" />}
          {app.href
            ? <Link href={app.href} className={className} aria-current={active ? "page" : undefined} aria-label={`${app.label}: ${app.description}`} transitionTypes={[app.href.startsWith("/?") ? "app-close" : "app-open"]} onClick={() => launch(app.id)}>{content}</Link>
            : <button type="button" className={className} aria-label={`${app.label}: ${app.description}`} onClick={() => { launch(app.id); runAction(app.action!); }}>{content}</button>}
        </span>;
      })}
    </nav>
    <p className="os-clock" aria-hidden="true">{clock}</p>
  </div>;
}
