"use client";

import { useEffect, useState } from "react";
import type { TodoItem } from "@/apps/syllabus-tracker/backend/todo";
import type { UserCourse } from "@/apps/syllabus-tracker/backend/courses/userCourse";
import { applyChanges, assignmentStore, dayOf, placed, type Assignment, type Changes } from "@/components/assignments/store";
import { TaskRow } from "@/components/assignments/TaskRow";
import { moveToTomorrow, tick, useAssignmentState } from "@/components/assignments/useAssignments";
import { useMotionRows } from "@/components/assignments/useMotionRows";
import { CanvasConnect } from "./CanvasConnect";
import { useCoursesSource } from "./source";
import { groupByWeek } from "./weeks";

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatDate(value: string, withDay = false) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: withDay ? "short" : undefined,
    month: "short",
    day: "numeric",
  });
}

/** Soonest first, undated last. Ties stay in the order they were added. */
function byDueDate(a: Assignment, b: Assignment) {
  return (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9");
}

/** What the desktop calls work without a class; here it goes without a label. */
const noClass = "Assignment";

type Week = { key: string; label: string; items: Assignment[] };

function Rows({ items, all, label, late = false, changes, today }: { items: Assignment[]; all: Assignment[]; label: string; late?: boolean; changes: Changes; today: string }) {
  const { rows, setList } = useMotionRows(items, { on: changes.version > 0 });
  return (
    <ul ref={setList} aria-label={label} className="todo-rows mt-2 divide-y divide-neutral-200 border-y border-neutral-200">
      {rows.map(({ item: listed, leaving }) => {
        // A row holding its place, or folding away, is drawn as it is now: ticked.
        const item = all.find((entry) => entry.id === listed.id) ?? listed;
        const done = item.completed;
        const finish = () => tick(item, !done);
        return (
          <TaskRow
            key={item.id}
            id={item.id}
            leaving={leaving}
            fresh={changes.fresh === item.id}
            className={`flex items-center gap-3 py-2.5 ${done ? "task-complete" : ""}`}
            doneLabel={done ? "Not done" : "Done"}
            onDone={finish}
            onLater={done ? undefined : () => moveToTomorrow(item, today)}
          >
            <input type="checkbox" aria-label={item.title} checked={done} onChange={finish} className="size-4 shrink-0 accent-neutral-900" />
            <div className={`task-reach min-w-0 flex-1 text-sm ${done ? "text-neutral-500" : "text-neutral-900"}`}>
              <button type="button" className="task-open" aria-haspopup="dialog" aria-label={`Edit ${item.title}`} onClick={() => assignmentStore.open(item)}>
                <span className="task-title">{item.title}</span>
              </button>
              {item.course !== noClass ? <span className="ml-2 text-xs text-neutral-500">{item.course}</span> : null}
            </div>
            {item.dueDate ? (
              <span className={`shrink-0 text-xs ${late ? "font-medium text-red-700" : "text-neutral-500"}`}>
                {formatDate(item.dueDate, !late && !done)}
              </span>
            ) : null}
            <button
              type="button"
              aria-label={`Delete ${item.title}`}
              onClick={() => assignmentStore.remove(item)}
              className="todo-delete inline-flex size-6 shrink-0 items-center justify-center text-lg leading-none text-neutral-500 hover:text-red-700"
            >
              ×
            </button>
          </TaskRow>
        );
      })}
    </ul>
  );
}

export function TodoList() {
  const source = useCoursesSource();
  const { changes } = useAssignmentState();
  const [items, setItems] = useState<TodoItem[]>([]);
  const [courses, setCourses] = useState<UserCourse[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([source.listTodoItems(), source.listUserCourses()])
      .then(([loadedItems, loadedCourses]) => {
        if (!active) {
          return;
        }
        setItems(loadedItems);
        setCourses(loadedCourses);
        setStatus("ready");
      })
      .catch(() => {
        if (active) {
          setStatus("error");
        }
      });

    return () => {
      active = false;
    };
  }, [source]);

  // One added from here may land in a week that's off screen: bring it into view as it glows.
  useEffect(() => {
    if (!changes.fresh) return;
    document.querySelector(`.todo-rows > [data-row="${CSS.escape(changes.fresh)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [changes.fresh]);

  function reload() {
    Promise.all([source.listTodoItems(), source.listUserCourses()])
      .then(([loadedItems, loadedCourses]) => {
        setItems(loadedItems);
        setCourses(loadedCourses);
      })
      .catch(() => setError("Couldn't load your assignments."));
  }

  // The sample keeps its own day, so the local demo's frozen date lines up with the desktop.
  const today = source.today ?? todayString();
  const loaded = items.map((item): Assignment => ({
    id: item.id, title: item.title, dueDate: item.dueDate, courseId: item.courseId, completed: item.completed,
    course: courses.find((course) => course.id === item.courseId)?.courseNumber ?? noClass,
  }));
  const all = applyChanges(loaded, changes)
    .map((item) => ({ ...item, dueDate: dayOf(item.dueDate) }))
    .sort(byDueDate);
  const seated = placed(all, changes);
  const open = seated.filter((item) => !item.completed);
  const completed = seated.filter((item) => item.completed);

  // Overdue first, then the weeks ahead, then undated work; finished work folds away at the end.
  const weeks: Week[] = [
    { key: "overdue", label: "Overdue", items: open.filter((item) => item.dueDate !== null && item.dueDate < today) },
    ...groupByWeek(open.filter((item) => item.dueDate !== null && item.dueDate >= today), today),
    { key: "undated", label: "No due date", items: open.filter((item) => item.dueDate === null) },
  ].filter((week) => week.items.length > 0);
  const { rows: groups, setList: setGroups } = useMotionRows(weeks.map((week) => ({ id: week.key, ...week })), { on: changes.version > 0, scope: status });

  return (
    <section aria-label="Assignments" className="mt-10">
      <div className="pane-heading">
        <h2>Assignments</h2>
        <button type="button" className="button" aria-haspopup="dialog" aria-keyshortcuts="N" title="Add an assignment (N)" onClick={() => assignmentStore.open(null)}>
          Add assignment
        </button>
      </div>
      {!source.sample && <CanvasConnect onImported={reload} />}

      {status === "loading" ? (
        <p className="mt-4 text-sm text-neutral-500">Loading assignments…</p>
      ) : null}
      {status === "error" ? (
        <p className="mt-4 text-sm text-red-700">{"Couldn't load your assignments."}</p>
      ) : null}

      {status === "ready" ? (
        <>
          {all.length === 0 ? <p className="mt-4 text-sm text-neutral-500">No assignments yet.</p> : null}
          <div ref={setGroups}>
            {groups.map(({ item: week, leaving }) => (
              <div key={week.key} data-row={week.key} className="mt-6">
                <h3 className={`text-xs font-semibold ${week.key === "overdue" ? "text-red-700" : "text-neutral-500"}`}>
                  {week.label} · {leaving ? 0 : week.items.length}
                </h3>
                <Rows items={leaving ? [] : week.items} all={all} label={week.label} late={week.key === "overdue"} changes={changes} today={today} />
              </div>
            ))}
          </div>
          {completed.length > 0 ? (
            <details className="todo-done mt-6">
              <summary className="cursor-pointer text-xs font-semibold text-neutral-500">Completed · {completed.length}</summary>
              <Rows items={completed} all={all} label="Completed" changes={changes} today={today} />
            </details>
          ) : null}
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        </>
      ) : null}
    </section>
  );
}
