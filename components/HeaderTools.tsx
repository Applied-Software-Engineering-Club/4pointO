"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "./dashboard/Icon";
import { AppTile, osApps, type AppId, type OsAction } from "./os/apps";
import { useRunOsAction } from "./os/useOsAction";

type Command = { id: string; label: string; hint: string; app: AppId; keywords: string; href?: string; action?: OsAction };
const commands: Command[] = [
  { id: "overview", label: "Overview workspace", hint: "Desktop", app: "widgets", href: "/", keywords: "home desktop dashboard overview" },
  { id: "academic", label: "Academic workspace", hint: "Desktop", app: "courses", href: "/?view=academic", keywords: "academic school classes" },
  ...osApps.map((app) => ({ id: app.id, label: app.description, hint: app.label, app: app.id, href: app.href, action: app.action, keywords: `${app.label} ${app.keywords}` })),
];

export function HeaderTools() {
  const search = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const runAction = useRunOsAction();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [notifications, setNotifications] = useState(false);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = commands.filter((command) => terms.every((term) => `${command.label} ${command.hint} ${command.keywords}`.toLowerCase().includes(term)));
  const active = Math.min(cursor, Math.max(results.length - 1, 0));

  function open() { setQuery(""); setCursor(0); search.current?.showModal(); }
  function choose(command: Command) {
    search.current?.close();
    if (command.action) runAction(command.action);
    else if (command.href) router.push(command.href, { transitionTypes: [command.href === "/" || command.href.startsWith("/?") ? "app-close" : "app-open"] });
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setCursor((active + step + results.length) % Math.max(results.length, 1));
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      choose(results[active]);
    }
  }
  // ⌘K / Ctrl+K opens the palette from anywhere, like a desktop launcher.
  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (search.current?.open) { search.current.close(); return; }
        setQuery(""); setCursor(0); search.current?.showModal();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return <><button className="launcher-button" aria-label="Search apps and pages" aria-keyshortcuts="Control+K Meta+K" onClick={open}><Icon name="search" /><span>Search</span><kbd>⌘K</kbd></button>
    <div className="notification-anchor"><button className="icon-button" aria-label="Notifications" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M18 8a6 6 0 0 0-12 0c0 8-2 8-2 9h16c0-1-2-1-2-9ZM10 21h4"/></svg></button>{notifications && <div className="notification-panel"><strong>You’re all caught up.</strong><p>Your workspace is ready when you are.</p><button className="text-button" onClick={() => setNotifications(false)}>Dismiss</button></div>}</div>
    <dialog ref={search} className="customize-dialog search-dialog command-palette" aria-label="Search apps and pages" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="palette-input"><Icon name="search" /><input autoFocus role="combobox" aria-expanded="true" aria-controls="palette-results" aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined} aria-label="Search apps and pages" placeholder="Where to? Try “gpa”, “professor” or “focus”…" value={query} onChange={(e) => { setQuery(e.target.value); setCursor(0); }} onKeyDown={onKeyDown} /><kbd>esc</kbd></div>
      <ul id="palette-results" role="listbox" className="search-results">{results.map((command, index) => <li key={command.id} id={`palette-${command.id}`} role="option" aria-selected={index === active} className={index === active ? "is-active" : ""} onPointerMove={() => setCursor(index)} onClick={() => choose(command)}><AppTile id={command.app} /><span><strong>{command.label}</strong><small>{command.hint}</small></span><Icon name="arrow" /></li>)}</ul>
      {!results.length && <p className="palette-empty">Nothing by that name yet. Try “grades” or “planner”.</p>}
      <p className="palette-footer"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span></p>
    </dialog></>;
}
