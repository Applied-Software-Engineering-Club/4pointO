/** The sample student's own assignments as changed in this browser. (Added ones are kept apart: see SyllabusDrop's importedKey.) */
type Edit = { title: string; dueDate: string | null; courseId: string | null };
export type SampleEdits = { courses: { id: string; courseNumber: string }[]; removed: string[]; edits: Record<string, Edit> };

export const sampleEditsKey = (namespace: string) => `${namespace}.tools`;
export const noSampleEdits: SampleEdits = { courses: [], removed: [], edits: {} };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";
export function isSampleEdits(value: unknown): value is SampleEdits {
  return isObject(value)
    && Array.isArray(value.courses) && value.courses.every((course) => isObject(course) && typeof course.id === "string" && typeof course.courseNumber === "string")
    && Array.isArray(value.removed) && value.removed.every((id) => typeof id === "string")
    && isObject(value.edits) && Object.values(value.edits).every((edit) => isObject(edit) && typeof edit.title === "string" && isTextOrNull(edit.dueDate) && isTextOrNull(edit.courseId));
}

export function applySampleEdits<T extends { id: string; title: string; course: string; courseId?: string | null; dueDate: string | null }>(tasks: T[], { courses, removed, edits }: SampleEdits): T[] {
  return tasks.filter((task) => !removed.includes(task.id)).map((task) => {
    const edit = edits[task.id];
    if (!edit) return task;
    return {
      ...task, title: edit.title, courseId: edit.courseId,
      course: courses.find((course) => course.id === edit.courseId)?.courseNumber ?? "Assignment",
      // Courses keeps days; the desktop's sample has times too, which still hold when the day does.
      dueDate: edit.dueDate !== null && edit.dueDate === task.dueDate?.slice(0, 10) ? task.dueDate : edit.dueDate,
    };
  });
}
