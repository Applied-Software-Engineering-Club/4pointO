import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { AppTile, appById, type AppId } from "./apps";

/** Opening an app zooms its window up from the dock; closing it settles back into the desktop. */
export const windowMotion = {
  enter: { "app-open": "window-open", "app-close": "desktop-return", default: "none" },
  exit: { "app-open": "desktop-leave", "app-close": "window-close", default: "none" },
} as const;

export function AppWindow({ app, children, chrome = true }: { app: AppId; children: ReactNode; chrome?: boolean }) {
  const meta = appById(app);
  return <ViewTransition enter={windowMotion.enter} exit={windowMotion.exit} default="none">
    <div className={`app-window ${chrome ? "" : "app-window-bare"}`} data-app={app}>
      {chrome && <div className="app-window-bar">
        <Link href="/" className="window-close" transitionTypes={["app-close"]} aria-label="Close and return to your desktop"><span aria-hidden="true">←</span> Desktop</Link>
        <span className="window-title"><AppTile id={app} className="window-tile" /><strong>{meta.label}</strong><span>{meta.description}</span></span>
      </div>}
      <div className="app-window-body">{children}</div>
    </div>
  </ViewTransition>;
}
