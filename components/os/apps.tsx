import type { ReactNode } from "react";

/** Every place a student can open from the dock, the command palette, or a window title bar. */
export type AppId = "courses" | "grades" | "calendar" | "notes" | "degree" | "professors" | "study" | "widgets";
export type OsAction = "study" | "customize";
export type OsApp = {
  id: AppId;
  label: string;
  /** Interface color from the field guide's vivid six. */
  tone: "blue" | "yellow" | "coral" | "pink" | "green" | "orange" | "charcoal" | "spectrum";
  description: string;
  href?: string;
  action?: OsAction;
  keywords: string;
  /** Still in search, but left off the dock because another app or tab already opens it. */
  inDock?: false;
};

export const osApps: OsApp[] = [
  { id: "courses", label: "Courses", tone: "blue", href: "/syllabus-tracker", description: "Courses, syllabi & assignments", keywords: "syllabus tasks assignments todo classes" },
  { id: "grades", label: "Grades", tone: "yellow", href: "/gpa-calc", description: "GPA & what-if scenarios", keywords: "gpa cgpa grades calculator scenario what-if" },
  { id: "calendar", label: "Calendar", tone: "coral", href: "/syllabus-tracker?tab=calendar", description: "This week’s classes and events", keywords: "schedule week calendar events", inDock: false },
  { id: "notes", label: "Notes", tone: "pink", href: "/?view=personal", description: "Personal notes", keywords: "notes personal ideas", inDock: false },
  { id: "degree", label: "Degree", tone: "green", href: "/course-planner", description: "Planner, transcript & checklist", keywords: "degree planner transcript checklist requirements prerequisites" },
  { id: "professors", label: "Profs", tone: "orange", href: "/rate-my-professor", description: "Rate My Professor at SJSU", keywords: "rate my professor reviews teacher instructor difficulty" },
  { id: "study", label: "Study", tone: "charcoal", action: "study", description: "Focus timer & study mode", keywords: "focus timer pomodoro study mode" },
  { id: "widgets", label: "Widgets", tone: "spectrum", action: "customize", description: "Arrange your desktop", keywords: "widgets customize layout desktop arrange" },
];

export function appById(id: AppId) {
  return osApps.find((app) => app.id === id)!;
}

const glyphs: Record<AppId, ReactNode> = {
  courses: <><path d="M12 6c-2.6-1.7-5.3-1.8-8-.8v12.6c2.7-1 5.4-.9 8 .8 2.6-1.7 5.3-1.8 8-.8V5.2c-2.7-1-5.4-.9-8 .8Z" /><path d="M12 6v12.6" /></>,
  grades: <><path d="M5 19V11M10 19V6M15 19v-5M20 19V8" /></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M8 3.5v4M16 3.5v4M4 10.5h16" /><circle cx="12" cy="15.2" r="1.4" fill="currentColor" stroke="none" /></>,
  notes: <><path d="M6 4h9l4 4v12H6Z" /><path d="M15 4v4h4M9 12h6M9 16h4" /></>,
  degree: <><path d="m2.5 9 9.5-4.5L21.5 9 12 13.5Z" /><path d="M6.5 11v5c3.6 2.6 7.4 2.6 11 0v-5M21.5 9v6" /></>,
  professors: <><path d="m12 3.8 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z" /></>,
  study: <><circle cx="12" cy="13.5" r="7" /><path d="M9.5 3h5M12 13.5V10M17.8 7.2l1.4-1.4" /></>,
  widgets: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
};

export function AppGlyph({ id }: { id: AppId }) {
  return <svg className="app-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[id]}</svg>;
}

export function AppTile({ id, className = "" }: { id: AppId; className?: string }) {
  return <span className={`app-tile tile-${appById(id).tone} ${className}`}><AppGlyph id={id} /></span>;
}
