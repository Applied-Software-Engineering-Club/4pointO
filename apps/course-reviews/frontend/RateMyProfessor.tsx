"use client";

import { ProfessorSearch } from "@/apps/course-planner/frontend/ProfessorSearch";

export function RateMyProfessor({ initialName, initialCourse }: { initialName?: string; initialCourse?: string }) {
  return (
    <main className="profs-app">
      <h1>Rate My Professor</h1>
      <p className="profs-lede">Reviews of SJSU professors from SJSU students.</p>
      <ProfessorSearch initialName={initialName} initialCourse={initialCourse} />
    </main>
  );
}
