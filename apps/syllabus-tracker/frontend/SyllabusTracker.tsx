"use client";

import { useState } from "react";
import { ToolHeader } from "@/components/os/ToolHeader";
import { Calendar } from "./Calendar";
import { CourseList } from "./CourseList";
import { TodoList } from "./TodoList";

const tabs = ["Classes", "Calendar"] as const;

type Tab = (typeof tabs)[number];

/** Courses: your classes and assignments, and the week's calendar. The grade calculator is in Grades. */
export function SyllabusTracker({ initialTab = "Classes" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <main className="app-pane">
      <ToolHeader title="Courses" purpose="Your classes, assignments and week.">
        <div role="tablist" aria-label="Courses views" className="tabs">
          {tabs.map((name) => (
            <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>{name}</button>
          ))}
        </div>
      </ToolHeader>
      {tab === "Calendar" ? (
        <div role="tabpanel" aria-label="Calendar">
          <Calendar />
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
