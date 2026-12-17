import type { ReactNode } from "react";

/** The top of every tool: its name, one line on what it's for, the main action, and its tabs. */
export function ToolHeader({ title, purpose, action, children }: { title: string; purpose: string; action?: ReactNode; children?: ReactNode }) {
  return <header className="tool-header">
    <div className="tool-header-row">
      <div>
        <h1>{title}</h1>
        <p>{purpose}</p>
      </div>
      {action && <div className="tool-header-action">{action}</div>}
    </div>
    {children}
  </header>;
}
