"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BrandMark } from "./Brand";
import { Icon } from "./dashboard/Icon";
import { AppTile, osApps, type AppId, type OsAction } from "./os/apps";
import { useRunOsAction } from "./os/useOsAction";
import { markNoticesSeen, useNotices } from "./os/notices";
import { usePrivacy } from "./os/usePrivacy";
import { requestInstall, useInstall } from "./os/install";
import { assignmentStore } from "./assignments/store";

type Command = { id: string; label: string; hint: string; app: AppId; keywords: string; href?: string; action?: OsAction };
const commands: Command[] = [
  { id: "add", label: "Add an assignment", hint: "Assignments", app: "courses", keywords: "add new assignment task todo homework deadline due" },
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
  const { notices, unseen } = useNotices();
  const { privateIds, hide, setHidden } = usePrivacy();
  const bell = useRef<HTMLDivElement>(null);
  function toggleNotifications() {
    if (!notifications) markNoticesSeen(notices);
    setNotifications(!notifications);
  }
  // Like any menu: Esc or a click elsewhere puts it away.
  useEffect(() => {
    if (!notifications) return;
    const away = (event: PointerEvent) => { if (!bell.current?.contains(event.target as Node)) setNotifications(false); };
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") setNotifications(false); };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", escape); };
  }, [notifications]);
  const { way } = useInstall();
  // Offered only where this browser can install it and it isn't installed already.
  const install: Command[] = way === "prompt" || way === "ios" ? [{ id: "install", label: way === "ios" ? "Add 4pointO to your Home Screen" : "Install 4pointO", hint: "App", app: "widgets", keywords: "install app download home screen add" }] : [];
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = [...commands, ...install].filter((command) => terms.every((term) => `${command.label} ${command.hint} ${command.keywords}`.toLowerCase().includes(term)));
  const active = Math.min(cursor, Math.max(results.length - 1, 0));

  function open() { setQuery(""); setCursor(0); search.current?.showModal(); }
  function choose(command: Command) {
    search.current?.close();
    if (command.id === "install") void requestInstall();
    else if (command.id === "add") assignmentStore.open(null);
    else if (command.action) runAction(command.action);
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

  return <><button className="launcher-button" aria-label="Search apps and pages" aria-keyshortcuts="Control+K Meta+K" onClick={open}><Icon name="search" /><span>Search</span><kbd aria-hidden="true" data-keys="⌘K" /></button>
    {privateIds.length > 0 && <button type="button" className="icon-button privacy-toggle" aria-label="Hide private widgets" aria-pressed={hide} title={hide ? "Private widgets are hidden" : "Private widgets are showing"} onClick={() => setHidden(!hide)}><Icon name={hide ? "eyeOff" : "eye"} /></button>}
    <div className="notification-anchor" ref={bell}><button className="icon-button" aria-label={unseen ? `Notifications, ${unseen} new` : "Notifications"} aria-expanded={notifications} onClick={toggleNotifications}><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M18 8a6 6 0 0 0-12 0c0 8-2 8-2 9h16c0-1-2-1-2-9ZM10 21h4"/></svg>{unseen > 0 && <span className="notification-badge" aria-hidden="true">{unseen > 9 ? "9+" : unseen}</span>}</button>
      {notifications && <div className="notification-panel" role="region" aria-label="Notifications">
        <strong>{notices.length ? "Coming up" : "Nothing due soon"}</strong>
        {notices.length > 0 && <ul className="notice-list">{notices.map((notice) => <li key={notice.id}><Link href="/syllabus-tracker" transitionTypes={["app-open"]} onClick={() => setNotifications(false)}>
          <i className={`notice-dot ${notice.tone}`} aria-hidden="true" /><span><b>{notice.title}</b><small>{notice.course} · {notice.when}</small></span>
        </Link></li>)}</ul>}
      </div>}</div>
    <dialog ref={search} className="customize-dialog search-dialog command-palette" aria-label="Search apps and pages" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="palette-input"><Icon name="search" /><input autoFocus role="combobox" aria-expanded="true" aria-controls="palette-results" aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined} aria-label="Search apps and pages" value={query} onChange={(e) => { setQuery(e.target.value); setCursor(0); }} onKeyDown={onKeyDown} /><kbd>esc</kbd></div>
      <ul id="palette-results" role="listbox" className="search-results">{results.map((command, index) => <li key={command.id} id={`palette-${command.id}`} role="option" aria-selected={index === active} className={index === active ? "is-active" : ""} onPointerMove={() => setCursor(index)} onClick={() => choose(command)}>{command.id === "install" ? <span className="app-tile install-tile"><BrandMark /></span> : <AppTile id={command.app} />}<span><strong>{command.label}</strong><small>{command.hint}</small></span><Icon name="arrow" /></li>)}</ul>
      <p className="palette-footer"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span></p>
    </dialog></>;
}
