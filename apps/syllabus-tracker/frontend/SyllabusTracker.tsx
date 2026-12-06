"use client";

import { useState } from "react";
import { GradeCalc } from "@/apps/grade-calc/frontend";
import { Calendar } from "./Calendar";
import { CourseList } from "./CourseList";
import { TodoList } from "./TodoList";

const tabs = ["Classes", "Calendar", "Grade calculator"] as const;

type Tab = (typeof tabs)[number];

/** Courses: your classes and assignments, the week's calendar, and each class's grade calculator. */
export function SyllabusTracker({ initialTab = "Classes" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <main className="app-pane">
      <div role="tablist" aria-label="Courses views" className="pill-tabs">
        {tabs.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>
      {tab === "Calendar" ? (
        <div role="tabpanel" aria-label="Calendar">
          <Calendar />
        </div>
      ) : tab === "Grade calculator" ? (
        <div role="tabpanel" aria-label="Grade calculator">
          <GradeCalc embedded />
        </div>
      ) : (
        <div role="tabpanel" aria-label="Classes">
          <CourseList />
          <TodoList />
        </div>
      )}
    </main>
  );
}
