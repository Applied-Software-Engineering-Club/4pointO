"use client";

import { useState } from "react";
import { GradeCalc } from "@/apps/grade-calc/frontend";
import { Calendar } from "./Calendar";
import { CourseList } from "./CourseList";
import { TodoList } from "./TodoList";

const tabs = ["Main", "Calendar", "Grade Calc"] as const;

type Tab = (typeof tabs)[number];

export function SyllabusTracker({ initialTab = "Main" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <main className="flex-1 bg-white px-6 py-6">
      <div
        role="tablist"
        aria-label="Syllabus tracker"
        className="inline-flex rounded-xl border border-neutral-200 bg-white p-1 shadow-sm"
      >
        {tabs.map((name) => {
          const selected = tab === name;

          return (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(name)}
              className={
                selected
                  ? "rounded-lg bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white"
                  : "rounded-lg px-4 py-1.5 text-sm font-medium text-neutral-900 hover:bg-neutral-50"
              }
            >
              {name}
            </button>
          );
        })}
      </div>
      {tab === "Calendar" ? (
        <div role="tabpanel" aria-label="Calendar">
          <Calendar />
        </div>
      ) : tab === "Grade Calc" ? (
        <div role="tabpanel" aria-label="Grade Calc">
          <GradeCalc embedded />
        </div>
      ) : (
        <div role="tabpanel" aria-label="Main">
          <CourseList />
          <TodoList />
        </div>
      )}
    </main>
  );
}
