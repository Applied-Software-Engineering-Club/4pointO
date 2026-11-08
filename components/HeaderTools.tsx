"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "./dashboard/Icon";
const destinations = [{ label: "Overview workspace", href: "/" }, { label: "Academic workspace", href: "/?view=academic" }, { label: "Personal workspace", href: "/?view=personal" }, { label: "Grades & GPA", href: "/gpa-calc" }, { label: "Course planner", href: "/course-planner" }, { label: "Syllabus & assignments", href: "/syllabus-tracker" }];
export function HeaderTools() {
  const search = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [notifications, setNotifications] = useState(false);
  return <><button className="icon-button" aria-label="Search workspace" onClick={() => search.current?.showModal()}><Icon name="search" /></button>
    <div className="notification-anchor"><button className="icon-button" aria-label="Notifications" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M18 8a6 6 0 0 0-12 0c0 8-2 8-2 9h16c0-1-2-1-2-9ZM10 21h4"/></svg></button>{notifications && <div className="notification-panel"><strong>You’re all caught up.</strong><p>Your workspace is ready when you are.</p><button className="text-button" onClick={() => setNotifications(false)}>Dismiss</button></div>}</div>
    <dialog ref={search} className="customize-dialog search-dialog" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}><div className="dialog-heading"><h2>Find your space.</h2><button className="icon-button" aria-label="Close search" onClick={() => search.current?.close()}><Icon name="close" /></button></div><input autoFocus aria-label="Search pages and tools" placeholder="Search pages and tools…" value={query} onChange={(e) => setQuery(e.target.value)} /><div className="search-results">{destinations.filter((item) => item.label.toLowerCase().includes(query.toLowerCase())).map((item) => <Link key={item.href} href={item.href} onClick={() => search.current?.close()}>{item.label}<Icon name="arrow" /></Link>)}{!destinations.some((item) => item.label.toLowerCase().includes(query.toLowerCase())) && <p>No matching tools. Try “grades” or “planner”.</p>}</div></dialog></>;
}
