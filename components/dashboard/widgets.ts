/** The widget catalog and the per-workspace layout model. Pure data: no React here. */
export type WidgetCategory = "academic" | "planning" | "personal";
export type WidgetSize = "small" | "medium" | "large";
export type WidgetTone = "blue" | "yellow" | "green" | "pink" | "orange" | "focus" | "plain";
export type WidgetMeta = {
  label: string;
  category: WidgetCategory;
  tone: WidgetTone;
  /** One line under the name in the Customize list. */
  description: string;
};

export const widgetCatalog = {
  next: { label: "Upcoming class", category: "academic", tone: "blue", description: "Your next class and its room" },
  gpa: { label: "Grades & GPA", category: "academic", tone: "plain", description: "Semester GPA and grades" },
  degree: { label: "Degree progress", category: "planning", tone: "plain", description: "Credits toward your degree" },
  priorities: { label: "Do next", category: "academic", tone: "plain", description: "The few assignments to start first" },
  assignments: { label: "Assignments", category: "academic", tone: "plain", description: "What's due this week" },
  calendar: { label: "Calendar", category: "planning", tone: "plain", description: "This week's classes and events" },
  notes: { label: "Quick notes", category: "personal", tone: "plain", description: "Notes that save as you type" },
  courses: { label: "Semester courses", category: "academic", tone: "plain", description: "This semester's classes" },
  finals: { label: "Finals", category: "academic", tone: "plain", description: "What you need on each final" },
  professor: { label: "Rate My Professor", category: "planning", tone: "plain", description: "Ratings for your professors" },
  focus: { label: "Focus timer", category: "personal", tone: "focus", description: "A timer for study sessions" },
} as const satisfies Record<string, WidgetMeta>;

export type WidgetId = keyof typeof widgetCatalog;
export const widgetIds = Object.keys(widgetCatalog) as WidgetId[];
export const sizes: WidgetSize[] = ["small", "medium", "large"];
export const sizeLabels: Record<WidgetSize, string> = { small: "Small", medium: "Medium", large: "Large" };
export const columnLabels = ["Left", "Center", "Right"];
export type WorkspaceView = "overview" | "academic" | "personal";
export type Placement = { id: WidgetId; column: number; size: WidgetSize; visible: boolean };

const starter: Record<WorkspaceView, WidgetId[][]> = {
  // Overview answers what's next, what's due and what to start; grades and professors sit lower,
  // and the rest is a tab away (or a switch away in Customize).
  overview: [["next", "priorities", "gpa"], ["assignments", "calendar"], ["finals", "notes", "professor"]],
  academic: [["next", "priorities", "degree"], ["assignments", "calendar", "finals"], ["gpa", "courses", "professor"]],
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
