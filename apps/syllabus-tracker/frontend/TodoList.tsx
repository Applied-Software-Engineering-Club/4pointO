"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { TodoItem } from "@/apps/syllabus-tracker/backend/todo";
import type { UserCourse } from "@/apps/syllabus-tracker/backend/courses/userCourse";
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

function byDueDate(a: TodoItem, b: TodoItem) {
  if (a.dueDate && b.dueDate) {
    return a.dueDate.localeCompare(b.dueDate);
  }
  if (a.dueDate) {
    return -1;
  }
  if (b.dueDate) {
    return 1;
  }
  return a.createdAt.localeCompare(b.createdAt);
}

const fieldClassName =
  "mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-sm text-neutral-900 outline-none focus:border-neutral-400";

export function TodoList() {
  const source = useCoursesSource();
  const [items, setItems] = useState<TodoItem[]>([]);
  const [courses, setCourses] = useState<UserCourse[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [courseId, setCourseId] = useState("");
  const [adding, setAdding] = useState(false);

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

  function reload() {
    Promise.all([source.listTodoItems(), source.listUserCourses()])
      .then(([loadedItems, loadedCourses]) => {
        setItems(loadedItems);
        setCourses(loadedCourses);
      })
      .catch(() => setError("Couldn't load your assignments."));
  }

  function courseLabel(id: string | null) {
    if (!id) {
      return "";
    }
    return courses.find((course) => course.id === id)?.courseNumber ?? "";
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) {
      return;
    }
    setAdding(true);
    setError(null);

    try {
      const saved = await source.addTodoItem({
        title,
        dueDate: dueDate || null,
        courseId: courseId || null,
      });
      setItems((current) => [...current, saved]);
      setTitle("");
      setDueDate("");
      setCourseId("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save this assignment.");
    } finally {
      setAdding(false);
    }
  }

  async function toggleItem(item: TodoItem) {
    setBusyId(item.id);
    setError(null);

    try {
      const saved = await source.updateTodoItem(item.id, {
        title: item.title,
        dueDate: item.dueDate,
        completed: !item.completed,
        courseId: item.courseId,
      });
      setItems((current) => current.map((entry) => (entry.id === saved.id ? saved : entry)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save this assignment.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeItem(item: TodoItem) {
    setBusyId(item.id);
    setError(null);

    try {
      await source.deleteTodoItem(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't remove this assignment.");
    } finally {
      setBusyId(null);
    }
  }

  // The sample keeps its own day, so the local demo's frozen date lines up with the desktop.
  const today = source.today ?? todayString();
  const sorted = [...items].sort(byDueDate);
  const overdue = sorted.filter((item) => !item.completed && item.dueDate !== null && item.dueDate < today);
  const upcoming = sorted.filter((item) => !item.completed && item.dueDate !== null && item.dueDate >= today);
  const noDueDate = sorted.filter((item) => !item.completed && item.dueDate === null);
  const completed = sorted.filter((item) => item.completed);

  // Overdue first, then the weeks ahead, then undated work; finished work folds away at the end.
  const groups = [
    { key: "overdue", label: "Overdue", items: overdue },
    ...groupByWeek(upcoming, today),
    { key: "undated", label: "No due date", items: noDueDate },
  ];

  const rows = (list: TodoItem[], label: string, late = false) => (
    <ul aria-label={label} className="mt-2 divide-y divide-neutral-200 border-y border-neutral-200">
      {list.map((item) => {
        const course = courseLabel(item.courseId);
        return (
          <li key={item.id} className="flex items-center gap-3 py-2.5">
            <input
              id={`todo-${item.id}`}
              type="checkbox"
              checked={item.completed}
              disabled={busyId === item.id}
              onChange={() => void toggleItem(item)}
              className="size-4 shrink-0 accent-neutral-900"
            />
            <label
              htmlFor={`todo-${item.id}`}
              className={`min-w-0 flex-1 text-sm ${item.completed ? "text-neutral-400 line-through" : "text-neutral-900"}`}
            >
              {item.title}
              {course ? <span className="ml-2 text-xs text-neutral-500">{course}</span> : null}
            </label>
            {item.dueDate ? (
              <span className={`shrink-0 text-xs ${late ? "font-medium text-red-700" : "text-neutral-500"}`}>
                {formatDate(item.dueDate, !late && !item.completed)}
              </span>
            ) : null}
            <button
              type="button"
              aria-label={`Delete ${item.title}`}
              onClick={() => void removeItem(item)}
              disabled={busyId === item.id}
              className="inline-flex size-6 shrink-0 items-center justify-center text-lg leading-none text-neutral-400 hover:text-red-700 disabled:opacity-50"
            >
              ×
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <section aria-label="Assignments" className="mt-10">
      <h2 className="pane-title">Assignments</h2>
      {!source.sample && <CanvasConnect onImported={reload} />}

      {status === "loading" ? (
        <p className="mt-4 text-sm text-neutral-500">Loading assignments…</p>
      ) : null}
      {status === "error" ? (
        <p className="mt-4 text-sm text-red-700">{"Couldn't load your assignments."}</p>
      ) : null}

      {status === "ready" ? (
        <>
          {items.length === 0 ? (
            <p className="mt-4 text-sm text-neutral-500">No assignments yet. Add one below.</p>
          ) : (
            <>
              {groups.map((group) =>
                group.items.length === 0 ? null : (
                  <div key={group.key} className="mt-6">
                    <h3 className={`text-xs font-semibold ${group.key === "overdue" ? "text-red-700" : "text-neutral-500"}`}>
                      {group.label} · {group.items.length}
                    </h3>
                    {rows(group.items, group.label, group.key === "overdue")}
                  </div>
                ),
              )}
              {completed.length > 0 ? (
                <details className="todo-done mt-6">
                  <summary className="cursor-pointer text-xs font-semibold text-neutral-500">Completed · {completed.length}</summary>
                  {rows(completed, "Completed")}
                </details>
              ) : null}
            </>
          )}

          <form
            onSubmit={addItem}
            noValidate
            className="mt-6 grid gap-3 rounded-xl border border-neutral-200 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end"
          >
            <label className="text-xs font-medium text-neutral-500">
              Assignment
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="HW 3"
                className={fieldClassName}
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Due date
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={fieldClassName}
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Course
              <select
                value={courseId}
                onChange={(event) => setCourseId(event.target.value)}
                className={fieldClassName}
              >
                <option value="">None</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.courseNumber}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={adding}
              className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              {adding ? "Adding" : "Add"}
            </button>
          </form>
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        </>
      ) : null}
    </section>
  );
}