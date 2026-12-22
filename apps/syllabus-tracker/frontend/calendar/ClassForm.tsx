"use client";
import { useState, type FormEvent } from "react";
import { courseDays, meetingProblem, weekdayNames } from "../../backend/courses/meetingTimes";
import type { UserCourse } from "../../backend/courses/userCourse";
import { useCloseSheet } from "./Sheet";
import { calendarStore } from "./store";
import { classTimes, clockTime } from "./week";

const letters = ["M", "T", "W", "Th", "F", "S"];

/** A class: what it is, and when it meets, which can be changed here. */
export function ClassForm({ course }: { course: UserCourse }) {
  const close = useCloseSheet();
  const [time, setTime] = useState({ days: courseDays(course.courseDays).filter((day) => day < letters.length), start: course.courseStart, end: course.courseEnd });
  const [error, setError] = useState("");
  const office = classTimes({ ...course, courseDays: course.officeHoursDays, courseStart: course.officeHoursStart, courseEnd: course.officeHoursEnd });

  function toggle(day: number) { setTime((current) => ({ ...current, days: current.days.includes(day) ? current.days.filter((item) => item !== day) : [...current.days, day] })); }
  function save(event: FormEvent) {
    event.preventDefault();
    const problem = meetingProblem(time);
    if (problem) { setError(problem); return; }
    calendarStore.setTimes(course, { ...time, days: [...time.days].sort((a, b) => a - b) });
    close();
  }
  return <form onSubmit={save} noValidate>
    <p className="cal-class-name">{course.courseName}</p>
    {(course.professorName || office) && <dl className="cal-class-facts">
      {course.professorName && <><dt>Professor</dt><dd>{course.professorName}</dd></>}
      {office && <><dt>Office hours</dt><dd>{office.days.map((day) => [...weekdayNames, "Sunday"][day].slice(0, 3)).join(", ")}, {clockTime(office.start)} – {clockTime(office.end)}</dd></>}
    </dl>}
    <fieldset className="cal-meets"><legend>Meets on</legend><div className="setup-days">{letters.map((letter, day) => <button key={letter} type="button" aria-pressed={time.days.includes(day)} onClick={() => toggle(day)}><span aria-hidden="true">{letter}</span><span className="sr-only">{weekdayNames[day]}</span></button>)}</div></fieldset>
    <div className="assignment-fields">
      <label>Starts<input type="time" value={time.start} onChange={(event) => { const start = event.target.value; setTime((current) => ({ ...current, start })); }} /></label>
      <label>Ends<input type="time" value={time.end} onChange={(event) => { const end = event.target.value; setTime((current) => ({ ...current, end })); }} /></label>
    </div>
    <p className="assignment-error" role="alert">{error}</p>
    <div className="assignment-actions"><button type="button" className="button" onClick={close}>Cancel</button><button type="submit" className="button dark">Save</button></div>
  </form>;
}
