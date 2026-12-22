"use client";

import { parseISO } from "date-fns";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { TodoItem } from "@/apps/syllabus-tracker/backend/todo";
import { scheduleColors, type ScheduleEventInput } from "@/apps/syllabus-tracker/backend/schedule/scheduleEvent";
import type { UserCourse } from "@/apps/syllabus-tracker/backend/courses/userCourse";
import { applyChanges, type Assignment } from "@/components/assignments/store";
import { useAssignmentState } from "@/components/assignments/useAssignments";
import { Icon } from "@/components/dashboard/Icon";
import { demoDashboard, demoMinute } from "@/utils/demo/fixtures";
import { campusDay } from "@/utils/funnel/steps";
import { ClassForm } from "./calendar/ClassForm";
import { DayView } from "./calendar/DayView";
import { EventForm } from "./calendar/EventForm";
import { Sheet } from "./calendar/Sheet";
import { calendarStore, initialState } from "./calendar/store";
import { WeekView } from "./calendar/WeekView";
import { blocksFor, classTimes, shiftDay, weekLabel, weekOf, type Block } from "./calendar/week";
import "./calendar.css";
import { useCoursesSource } from "./source";

/** Narrower than this, seven days don't fit. It's the calendar's own width that counts, so a narrow window gets one day too. */
const weekWidth = 660;
const noTodos: TodoItem[] = [];

/** The day and minute on campus. The sample keeps its own day, and the local demo its own moment. */
function campusNow(sampleDay?: string) {
  const real = campusDay();
  if (sampleDay === demoDashboard.date && sampleDay !== real) return { day: sampleDay, minute: demoMinute };
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number);
  return { day: sampleDay ?? real, minute: hour * 60 + minute };
}
function useNow(sampleDay?: string) {
  const [now, setNow] = useState(() => campusNow(sampleDay));
  useEffect(() => {
    const timer = setInterval(() => setNow((before) => {
      const next = campusNow(sampleDay);
      return next.day === before.day && next.minute === before.minute ? before : next;
    }), 15_000);
    return () => clearInterval(timer);
  }, [sampleDay]);
  return now;
}

type Open = { event: ScheduleEventInput & { id?: string } } | { course: UserCourse };

export function Calendar() {
  const source = useCoursesSource();
  const { status, courses, events, fresh } = useSyncExternalStore(calendarStore.subscribe, calendarStore.get, () => initialState);
  const { changes } = useAssignmentState();
  const [todos, setTodos] = useState(noTodos);
  const [dueError, setDueError] = useState(false);
  const now = useNow(source.today);
  // The day being looked at; until one is picked, that's today. `direction` is which way we got there.
  const [picked, setPicked] = useState<{ day: string | null; direction: number }>({ day: null, direction: 0 });
  const [open, setOpen] = useState<Open | null>(null);
  const [wide, setWide] = useState<boolean | null>(null);
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => setWide(element.clientWidth >= weekWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    void calendarStore.load(source);
    source.listTodoItems().then((items) => { if (active) setTodos(items); }).catch(() => { if (active) setDueError(true); });
    return () => { active = false; };
  }, [source]);

  const day = picked.day ?? now.day;
  const days = useMemo(() => weekOf(day), [day]);
  const blocks = useMemo(() => blocksFor(courses, events), [courses, events]);
  const due = useMemo(() => applyChanges(todos.map((item): Assignment => ({
    id: item.id, title: item.title, dueDate: item.dueDate, courseId: item.courseId, completed: item.completed,
    course: courses.find((course) => course.id === item.courseId)?.courseNumber ?? "Assignment",
  })), changes).filter((item) => item.dueDate).sort((a, b) => Number(a.completed) - Number(b.completed)), [todos, courses, changes]);
  const untimed = courses.filter((course) => !classTimes(course));

  function go(to: string) { setPicked({ day: to, direction: Math.sign(to.localeCompare(day)) }); }
  function add(range: Pick<ScheduleEventInput, "day" | "start" | "end">) {
    setOpen({ event: { title: "", color: scheduleColors[events.length % scheduleColors.length].value, ...range } });
  }
  const show = (block: Block) => setOpen(block.kind === "class" ? { course: block.course } : { event: block.event });
  const atToday = wide ? days.includes(now.day) : day === now.day;

  return (
    <section ref={root} aria-label="Calendar" className="cal mt-6">
      <div className="cal-bar">
        <h2 className="pane-title" aria-live="polite">{weekLabel(days, now.day)}</h2>
        <div className="cal-nav">
          <button type="button" className="button" aria-label="Previous week" onClick={() => go(shiftDay(day, -7))}><Icon name="back" /></button>
          <button type="button" className="button" disabled={atToday} onClick={() => go(now.day)}>Today</button>
          <button type="button" className="button" aria-label="Next week" onClick={() => go(shiftDay(day, 7))}><Icon name="forward" /></button>
        </div>
        <button type="button" className={`button dark ${wide === false ? "is-short" : ""}`} aria-label="Add event" aria-haspopup="dialog" onClick={() => add({ day: parseISO(day).getDay(), start: 9 * 60, end: 10 * 60 })}>{wide === false ? <Icon name="plus" /> : "Add event"}</button>
      </div>
      {status === "loading" || wide === null ? <p className="cal-note">Loading your week…</p>
        : status === "error" ? <p className="cal-note" role="alert">Couldn’t load your calendar. Refresh to try again.</p>
        : wide ? <WeekView days={days} direction={picked.direction} blocks={blocks} due={due} now={now} fresh={fresh} freshDue={changes.fresh} onOpen={show} onAdd={add} />
        : <DayView days={days} day={day} direction={picked.direction} blocks={blocks} due={due} now={now} fresh={fresh} freshDue={changes.fresh} onDay={go} onOpen={show} />}
      {dueError && <p className="cal-note" role="alert">Couldn’t load what’s due.</p>}
      {status === "ready" && untimed.length > 0 && <p className="cal-note">Not shown, because they have no class times: {untimed.map((course, index) => <span key={course.id}>{index > 0 && ", "}<button type="button" className="cal-link" aria-haspopup="dialog" onClick={() => setOpen({ course })}>{course.courseNumber}</button></span>)}</p>}
      {open && ("course" in open
        ? <Sheet title={open.course.courseNumber} onClose={() => setOpen(null)}><ClassForm course={open.course} /></Sheet>
        : <Sheet title={open.event.id ? "Edit event" : "Add an event"} onClose={() => setOpen(null)}><EventForm event={open.event} /></Sheet>)}
    </section>
  );
}
