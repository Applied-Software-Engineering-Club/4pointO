"use client";

import { ProfessorSearch } from "@/apps/course-planner/frontend/ProfessorSearch";

export function RateMyProfessor({ initialName, initialCourse }: { initialName?: string; initialCourse?: string }) {
  return (
    <main className="flex-1 bg-white px-6 py-6">
      <h1 className="text-lg font-semibold text-neutral-900">Rate My Professor</h1>
      <div className="mt-4 max-w-lg">
        <ProfessorSearch initialName={initialName} initialCourse={initialCourse} />
      </div>
    </main>
  );
}
