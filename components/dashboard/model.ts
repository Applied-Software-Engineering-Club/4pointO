export type DashboardCourse = {
  id: string;
  code: string;
  title: string;
  grade: string;
  /** Current percentage in the course, when the student has entered one. */
  percent: number | null;
};
export type DashboardAssignment = {
  id: string;
  title: string;
  course: string;
  courseId?: string | null;
  dueDate: string | null;
  completed: boolean;
};
export type DashboardEvent = {
  id: string;
  title: string;
  day: number; // Dashboard display: Monday = 0. The real adapter converts calendar days.
  start: number;
  end: number;
  kind: "class" | "study" | "personal";
};
export type DashboardData = {
  name: string | null;
  date: string;
  term: string;
  courses: DashboardCourse[];
  assignments: DashboardAssignment[];
  events: DashboardEvent[];
  semesterGpa: number | null;
  cumulativeGpa: number | null;
  nextClass: { title: string; code: string; professor: string; time: string; location: string; status: string } | null;
  /** Classes saved in Courses, including ones with no meeting times. */
  classCount: number;
  degree: { completed: number; total: number; label: string } | null;
  /** Professors from the student's own schedule, for one-tap Rate My Professor lookups. */
  professors: { name: string; course: string }[];
  /** Reviews are only readable with an SJSU account. */
  signedIn: boolean;
  /** The signed-in account, so what's remembered on this device (like the tour) stays per account. */
  userId?: string;
  /** The day the account was made, on campus, for counting who comes back (see utils/funnel). */
  joined?: string;
  notice?: string;
  /** A new account: no classes, no assignments and no Canvas yet, so the desktop offers setup. */
  firstRun?: boolean;
};
export function emptyDashboard(date: string): DashboardData {
  const current = new Date(`${date}T12:00:00`);
  return {
    name: null, date, term: `${current.getMonth() < 6 ? "Spring" : "Fall"} ${current.getFullYear()}`,
    courses: [], assignments: [], events: [], semesterGpa: null, cumulativeGpa: null,
    nextClass: null, classCount: 0, degree: null, professors: [], signedIn: false,
  };
}
