import { differenceInCalendarWeeks, format, parseISO, startOfWeek } from "date-fns";

export type WeekGroup<T> = { key: string; label: string; items: T[] };

const monday = (date: string) => startOfWeek(parseISO(date), { weekStartsOn: 1 });

/** Groups work that's due by the week it's due in (Monday to Sunday), in the order given. */
export function groupByWeek<T extends { dueDate: string | null }>(items: T[], today: string): WeekGroup<T>[] {
  const thisWeek = monday(today);
  const groups = new Map<string, WeekGroup<T>>();
  for (const item of items) {
    if (!item.dueDate) continue;
    const start = monday(item.dueDate);
    const key = format(start, "yyyy-MM-dd");
    const ahead = differenceInCalendarWeeks(start, thisWeek, { weekStartsOn: 1 });
    const label = ahead <= 0 ? "This week" : ahead === 1 ? "Next week" : `Week of ${format(start, "MMM d")}`;
    if (!groups.has(key)) groups.set(key, { key, label, items: [] });
    groups.get(key)!.items.push(item);
  }
  return [...groups.values()];
}

