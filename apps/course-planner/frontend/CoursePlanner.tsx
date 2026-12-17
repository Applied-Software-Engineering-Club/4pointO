"use client";

import { useRef, useState, type FormEvent, type MouseEvent } from "react";
import { searchCourses } from "@/apps/calculator-app/backend/courses/searchCourses";
import type { CatalogCourse } from "@/apps/calculator-app/backend/course-service";
import type { TranscriptCourse } from "@/apps/course-planner/backend/parseTranscript";
import { auditDegree, type DegreeProgram } from "@/apps/course-planner/backend/degreeAudit";
import csProgram from "@/utils/data/programs/computer-science-bs.json";
import { DegreeChecklist } from "./DegreeChecklist";
import { Icon } from "@/components/dashboard/Icon";
import { ToolHeader } from "@/components/os/ToolHeader";
import { searchDemoCourses } from "@/utils/demo/fixtures";

function unitsLabel(course: CatalogCourse) {
  return course.units_min === course.units_max
    ? `${course.units_min} units`
    : `${course.units_min}–${course.units_max} units`;
}

type PreviousCourse = TranscriptCourse & { id: string };

const seasonOrder: Record<string, number> = {
  Winter: 0,
  Spring: 1,
  Summer: 2,
  Fall: 3,
};

const recordTabs = ["Plan", "Taken", "Checklist"] as const;

type RecordTab = (typeof recordTabs)[number];

function termRank(title: string) {
  const [season, year = ""] = title.split(" ");
  const yearNumber = /^\d{4}$/.test(year) ? Number(year) : -1;
  return yearNumber * 10 + (seasonOrder[season] ?? -1);
}

function coursesByTerm(courses: PreviousCourse[]) {
  const groups = new Map<string, PreviousCourse[]>();

  for (const course of courses) {
    const title = [course.season, course.year].filter(Boolean).join(" ") || "Unscheduled";
    const group = groups.get(title);
    if (group) {
      group.push(course);
    } else {
      groups.set(title, [course]);
    }
  }

  return [...groups.entries()]
    .map(([title, termCourses]) => ({ title, courses: termCourses }))
    .sort((a, b) => termRank(b.title) - termRank(a.title));
}

const withIds = (courses: TranscriptCourse[]): PreviousCourse[] =>
  courses.map((course, index) => ({ ...course, id: `${course.season}-${course.year}-${course.code}-${index}` }));

/**
 * `taken`: a record to start from (the sample student's, for visitors), opening on the checklist.
 * `demoSearch`: the local demo searches the sample's classes instead of the catalog.
 */
export function CoursePlanner({ taken, demoSearch = false }: { taken?: TranscriptCourse[]; demoSearch?: boolean } = {}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogCourse[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [planned, setPlanned] = useState<CatalogCourse[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<CatalogCourse | null>(null);
  const [previousCourses, setPreviousCourses] = useState<PreviousCourse[]>(() => withIds(taken ?? []));
  const [recordTab, setRecordTab] = useState<RecordTab>(taken?.length ? "Checklist" : "Plan");
  const [transcriptStatus, setTranscriptStatus] = useState<
    "idle" | "reading" | "error"
  >("idle");
  const [transcriptMessage, setTranscriptMessage] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const transcriptDialogRef = useRef<HTMLDialogElement>(null);

  const plannedIds = new Set(planned.map((course) => course.catalog_course_id));

  function openCourseModal(course: CatalogCourse) {
    setSelectedCourse(course);
    dialogRef.current?.showModal();
  }

  function closeCourseModal() {
    dialogRef.current?.close();
  }

  function openTranscriptModal() {
    setTranscriptStatus("idle");
    setTranscriptMessage("");
    transcriptDialogRef.current?.showModal();
  }

  function closeTranscriptModal() {
    transcriptDialogRef.current?.close();
  }

  function closeOnBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      event.currentTarget.close();
    }
  }

  async function runSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSearched(true);
    setSearchError(null);
    setLoading(true);

    try {
      const normalized = query.trim();
      setResults(normalized ? await (demoSearch ? searchDemoCourses : searchCourses)(normalized) : []);
    } catch {
      setResults([]);
      setSearchError("Couldn't search courses.");
    } finally {
      setLoading(false);
    }
  }

  function addCourse(course: CatalogCourse) {
    setPlanned((current) =>
      current.some((item) => item.catalog_course_id === course.catalog_course_id)
        ? current
        : [...current, course],
    );
  }

  function removeCourse(id: string) {
    setPlanned((current) =>
      current.filter((course) => course.catalog_course_id !== id),
    );
  }

  function removePreviousCourse(id: string) {
    setPreviousCourses((current) => current.filter((course) => course.id !== id));
  }

  async function uploadTranscript(file: File | undefined) {
    if (!file) {
      return;
    }
    if (file.type !== "application/pdf") {
      setTranscriptStatus("error");
      setTranscriptMessage("Choose a PDF transcript.");
      return;
    }

    setTranscriptStatus("reading");
    setTranscriptMessage("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/parse-transcript", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as {
        courses?: TranscriptCourse[];
        error?: string;
      };
      if (!response.ok || !data.courses) {
        throw new Error(data.error ?? "The transcript could not be read.");
      }

      setPreviousCourses(withIds(data.courses));
      setTranscriptStatus("idle");
      closeTranscriptModal();
    } catch (caught) {
      setTranscriptStatus("error");
      setTranscriptMessage(
        caught instanceof Error ? caught.message : "The transcript could not be read.",
      );
    }
  }

  const previousTerms = coursesByTerm(previousCourses);
  const audit =
    previousCourses.length > 0
      ? auditDegree(csProgram as unknown as DegreeProgram, previousCourses)
      : null;  

  const tabId = (name: RecordTab) => `degree-tab-${name.toLowerCase()}`;
  const panelId = (name: RecordTab) => `degree-panel-${name.toLowerCase()}`;
  const removeButton = (label: string, remove: () => void) => (
    <button type="button" className="list-remove" aria-label={`Remove ${label}`} onClick={remove}>×</button>
  );
  return (
    <main className="app-pane">
      <ToolHeader title="Degree" purpose="Plan your next classes and see what’s left for your degree."
        action={<button type="button" className="button dark pane-primary" onClick={openTranscriptModal}><Icon name="import" />Upload transcript</button>}>
        <div role="tablist" aria-label="Degree views" className="tabs">
          {recordTabs.map((name) => (
            <button key={name} type="button" role="tab" id={tabId(name)} aria-selected={recordTab === name} aria-controls={panelId(name)} onClick={() => setRecordTab(name)}>{name}</button>
          ))}
        </div>
      </ToolHeader>
      {recordTab === "Plan" ? (
        <section id={panelId("Plan")} role="tabpanel" aria-labelledby={tabId("Plan")} className="pane-section">
          <form className="pane-search" role="search" onSubmit={runSearch}>
            <label className="professor-search">
              <Icon name="search" />
              <span className="sr-only">Search the catalog</span>
              <input id="course-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search classes, like CS 146 or data structures" />
            </label>
            <button type="submit" className="button">Search</button>
          </form>
          <div aria-live="polite">
            {!hasSearched ? null : loading ? (
              <p className="pane-note">Searching…</p>
            ) : searchError ? (
              <p className="pane-note is-error">{searchError}</p>
            ) : results.length === 0 ? (
              <p className="pane-note">No classes match that search.</p>
            ) : (
              <ul className="list-card">
                {results.map((course) => {
                  const added = plannedIds.has(course.catalog_course_id);
                  return (
                    <li key={course.catalog_course_id} className="list-row">
                      <button type="button" className="list-main" onClick={() => openCourseModal(course)}>
                        <strong>{course.code}</strong><span>{course.title}</span>
                      </button>
                      <small>{unitsLabel(course)}</small>
                      <button type="button" className="button list-action" disabled={added} onClick={() => addCourse(course)}>{added ? "Added" : "Add"}</button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <h2 className="pane-subheading">Your plan</h2>
          {planned.length === 0 ? (
            <p className="pane-note">Search the catalog above and add the classes you want to take.</p>
          ) : (
            <ul className="list-card" aria-label="Planned courses">
              {planned.map((course) => (
                <li key={course.catalog_course_id} className="list-row">
                  <button type="button" className="list-main" onClick={() => openCourseModal(course)}>
                    <strong>{course.code}</strong><span>{course.title}</span>
                  </button>
                  <small>{unitsLabel(course)}</small>
                  {removeButton(course.code, () => removeCourse(course.catalog_course_id))}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : recordTab === "Taken" ? (
        <section id={panelId("Taken")} role="tabpanel" aria-labelledby={tabId("Taken")} className="pane-section">
          {previousTerms.length === 0 ? (
            <p className="pane-note">Upload your transcript to see the classes you’ve taken.</p>
          ) : previousTerms.map((section) => (
            <section key={section.title} aria-label={section.title}>
              <h2 className="pane-subheading">{section.title}</h2>
              <ul className="list-card">
                {section.courses.map((course) => (
                  <li key={course.id} className="list-row">
                    <div className="list-main"><strong>{course.code}</strong><span>{course.title}</span></div>
                    <b>{course.letterGrade || "—"}</b>
                    <small>{course.units ? `${course.units} units` : ""}</small>
                    {removeButton(course.code, () => removePreviousCourse(course.id))}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      ) : (
        <div id={panelId("Checklist")} role="tabpanel" aria-labelledby={tabId("Checklist")} className="pane-section">
          {audit ? <DegreeChecklist audit={audit} /> : <p className="pane-note">Upload your transcript to see your degree checklist.</p>}
        </div>
      )}
      <dialog
        ref={dialogRef}
        aria-label="Course"
        onClick={closeOnBackdropClick}
        className="fixed inset-0 m-auto h-64 w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-4 shadow-lg backdrop:bg-neutral-900/40"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={closeCourseModal}
            aria-label="Close"
            className="inline-flex size-6 items-center justify-center text-lg leading-none font-semibold text-neutral-900 hover:text-neutral-600"
          >
            ×
          </button>
        </div>
        {selectedCourse ? (
          <section aria-label="Prerequisites">
            <h2 className="text-sm font-semibold text-neutral-900">Prerequisites</h2>
            <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-600">
              {selectedCourse.prerequisites ?? "None listed"}
            </p>
            <h2 className="mt-4 text-sm font-semibold text-neutral-900">Minimum grade</h2>
            <p className="mt-1 text-sm text-neutral-600">C-</p>
          </section>
        ) : null}
      </dialog>
      <dialog
        ref={transcriptDialogRef}
        aria-labelledby="upload-transcript-title"
        onClick={closeOnBackdropClick}
        className="fixed inset-0 m-auto h-fit max-h-[90vh] w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-4 shadow-lg backdrop:bg-neutral-900/40"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="upload-transcript-title"
            className="text-base font-semibold text-neutral-900"
          >
            Upload transcript
          </h2>
          <button
            type="button"
            onClick={closeTranscriptModal}
            aria-label="Close"
            className="inline-flex size-6 items-center justify-center text-lg leading-none font-semibold text-neutral-900 hover:text-neutral-600"
          >
            ×
          </button>
        </div>
        <p className="mt-2 text-sm text-neutral-600">
          Upload previous courses taken to plan around.
        </p>
        <div className="mt-4 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="text-sm font-medium text-neutral-900">Upload file</span>
            <span className="shrink-0 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium text-neutral-900">
              {transcriptStatus === "reading" ? "Reading…" : "Choose PDF"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={transcriptStatus === "reading"}
              onChange={(event) => {
                const input = event.currentTarget;
                void uploadTranscript(input.files?.[0]).finally(() => {
                  input.value = "";
                });
              }}
            />
          </label>
          {transcriptMessage ? (
            <p className="mt-2 text-xs text-red-700" role="status">
              {transcriptMessage}
            </p>
          ) : null}
        </div>
      </dialog>
    </main>
  );
}
