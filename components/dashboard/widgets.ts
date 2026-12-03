/** The widget catalog and the per-workspace layout model. Pure data: no React here. */
export type WidgetCategory = "academic" | "planning" | "personal";
export type WidgetSize = "small" | "medium" | "large";
export type WidgetTone = "blue" | "yellow" | "green" | "pink" | "orange" | "focus" | "plain";
export type WidgetMeta = {
  label: string;
  category: WidgetCategory;
  tone: WidgetTone;
  blurb: string;
  /** Illustration for the toolbox card. Not real data. */
  preview: { eyebrow: string; headline: string; detail: string };
};

export const widgetCatalog = {
  next: { label: "Upcoming class", category: "academic", tone: "blue", blurb: "Less running late. More knowing where to go.", preview: { eyebrow: "Up next", headline: "Algorithms", detail: "10:00 AM · Room 225" } },
  gpa: { label: "Grades & GPA", category: "academic", tone: "yellow", blurb: "A clearer picture of your academic momentum.", preview: { eyebrow: "Semester snapshot", headline: "3.78", detail: "+0.04 · Try a grade scenario →" } },
  degree: { label: "Degree progress", category: "planning", tone: "green", blurb: "See how far you’ve come, and what’s next.", preview: { eyebrow: "Your next chapter", headline: "60 / 120", detail: "credits complete" } },
  assignments: { label: "Assignments", category: "academic", tone: "plain", blurb: "What’s due, checked off as you go.", preview: { eyebrow: "A little closer to done", headline: "3 due", detail: "this week" } },
  calendar: { label: "Calendar", category: "planning", tone: "plain", blurb: "Classes, study blocks and life, in one week.", preview: { eyebrow: "Life, on one calendar", headline: "M T W T F", detail: "4 events today" } },
  notes: { label: "Quick notes", category: "personal", tone: "pink", blurb: "A small space for your next big thought.", preview: { eyebrow: "A thought worth keeping", headline: "Good ideas need a place to land.", detail: "Personal · Auto-saved" } },
  courses: { label: "Semester courses", category: "academic", tone: "plain", blurb: "Every class and where your grade stands.", preview: { eyebrow: "This semester", headline: "15 credits", detail: "5 courses" } },
  professor: { label: "Rate My Professor", category: "planning", tone: "orange", blurb: "Know who you’re signing up for, before you enroll.", preview: { eyebrow: "Know before you enroll", headline: "92% would retake", detail: "Difficulty ●●●○○ · 12 reviews" } },
  focus: { label: "Focus timer", category: "personal", tone: "focus", blurb: "Twenty-five minutes. One thing at a time.", preview: { eyebrow: "One thing at a time", headline: "25:00", detail: "Make room for deep work." } },
} as const satisfies Record<string, WidgetMeta>;

export type WidgetId = keyof typeof widgetCatalog;
export const widgetIds = Object.keys(widgetCatalog) as WidgetId[];
export const sizes: WidgetSize[] = ["small", "medium", "large"];
export const sizeLabels: Record<WidgetSize, string> = { small: "Small", medium: "Medium", large: "Large" };
export const columnLabels = ["Left", "Center", "Right"];
export type WorkspaceView = "overview" | "academic" | "personal";
export type Placement = { id: WidgetId; column: number; size: WidgetSize; visible: boolean };

const starter: Record<WorkspaceView, WidgetId[][]> = {
  overview: [["next", "gpa", "degree"], ["assignments", "calendar", "professor"], ["notes", "courses", "focus"]],
  academic: [["next", "degree"], ["assignments", "calendar"], ["gpa", "courses", "professor"]],
  personal: [["notes"], ["calendar"], ["focus"]],
};

export function starterLayout(view: WorkspaceView): Placement[] {
  const shown = starter[view];
  return [
    ...shown.flatMap((ids, column) => ids.map((id) => ({ id, column, size: "medium" as const, visible: true }))),
    ...widgetIds.filter((id) => !shown.flat().includes(id)).map((id) => ({ id, column: 0, size: "medium" as const, visible: false })),
  ];
}
export const starterLayouts = { overview: starterLayout("overview"), academic: starterLayout("academic"), personal: starterLayout("personal") };

/** Anything shaped like a list of placements. Details are repaired by normalizeLayout. */
export function isStoredLayout(value: unknown): value is Placement[] {
  return Array.isArray(value) && value.every((item) => item && typeof item === "object" && typeof item.id === "string");
}

/**
 * Repairs a saved layout against the current catalog: drops unknown widgets, fixes bad values,
 * and appends widgets added since the layout was saved (hidden, so nothing moves unexpectedly).
 */
export function normalizeLayout(saved: Placement[], view: WorkspaceView): Placement[] {
  const seen = new Set<WidgetId>();
  const kept = saved.flatMap((item) => {
    if (!(item.id in widgetCatalog) || seen.has(item.id)) return [];
    seen.add(item.id);
    const column = Number.isInteger(item.column) && item.column >= 0 && item.column <= 2 ? item.column : 0;
    const size = sizes.includes(item.size) ? item.size : "medium";
    return [{ id: item.id, column, size, visible: item.visible !== false }];
  });
  return [...kept, ...starterLayout(view).filter((item) => !seen.has(item.id)).map((item) => ({ ...item, visible: false }))];
}

/** Moves one widget to a column and position. Order within a column follows array order. */
export function placeWidget(layout: Placement[], id: WidgetId, column: number, beforeId?: WidgetId | null): Placement[] {
  const moving = layout.find((item) => item.id === id);
  if (!moving) return layout;
  const rest = layout.filter((item) => item.id !== id);
  const target = beforeId ? rest.findIndex((item) => item.id === beforeId) : -1;
  // With no anchor, land after the last visible widget already in that column.
  const lastInColumn = rest.map((item) => item.visible && item.column === column).lastIndexOf(true);
  const index = target >= 0 ? target : lastInColumn >= 0 ? lastInColumn + 1 : rest.length;
  return [...rest.slice(0, index), { ...moving, column }, ...rest.slice(index)];
}
