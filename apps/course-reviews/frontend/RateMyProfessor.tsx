"use client";

import { ProfessorSearch } from "@/apps/course-planner/frontend/ProfessorSearch";
import { ToolHeader } from "@/components/os/ToolHeader";

export function RateMyProfessor({ initialName, initialCourse }: { initialName?: string; initialCourse?: string }) {
  return (
    <main className="profs-app">
      <ToolHeader title="Professors" purpose="Reviews of SJSU professors from SJSU students." />
      <ProfessorSearch initialName={initialName} initialCourse={initialCourse} />
    </main>
  );
}
