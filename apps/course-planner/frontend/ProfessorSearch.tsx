"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { initials, tone } from "@/components/dashboard/ProfessorWidget";
import {
  searchProfessors,
  type ProfessorResult,
} from "@/apps/course-reviews/backend/searchProfessors";
import { CourseReviews } from "./CourseReviews";

function averageRating(reviews: ProfessorResult["reviews"]) {
  const values = reviews.flatMap((review) => (review.difficulty === null ? [] : [review.difficulty]));
  return values.length === 0
    ? null
    : Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

/** Links such as /rate-my-professor?name=Rivera open with that search already running. */
export function ProfessorSearch({ initialName = "", initialCourse = "" }: { initialName?: string; initialCourse?: string }) {
  const [name, setName] = useState(initialName);
  const [course, setCourse] = useState(initialCourse);
  const [searchedCourse, setSearchedCourse] = useState(initialCourse.trim());
  const [searchedName, setSearchedName] = useState(initialName.trim());
  const [results, setResults] = useState<ProfessorResult[]>([]);
  const [loading, setLoading] = useState(Boolean(initialName.trim()));
  const [hasSearched, setHasSearched] = useState(Boolean(initialName.trim()));
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ProfessorResult | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!initialName.trim()) {
      return;
    }
    let active = true;
    searchProfessors(initialName, initialCourse)
      .then((found) => {
        if (active) {
          setResults(found);
        }
      })
      .catch(() => {
        if (active) {
          setError("Couldn't search professors.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [initialName, initialCourse]);

  function openProfessor(professor: ProfessorResult) {
    setSelected(professor);
    dialogRef.current?.showModal();
  }

  function closeOnBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      event.currentTarget.close();
    }
  }

  // Clearing the name goes back to the start, instruction and all.
  function changeName(value: string) {
    setName(value);
    if (value.trim()) return;
    setHasSearched(false);
    setResults([]);
    setError(null);
  }

  async function runSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setHasSearched(true);
    setError(null);
    setLoading(true);

    try {
      setSearchedCourse(course.trim());
      setSearchedName(name.trim());
      setResults(await searchProfessors(name, course));
    } catch {
      setResults([]);
      setError("Couldn't search professors.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="profs-search">
      <form className="profs-form" role="search" onSubmit={runSearch}>
        <div className="professor-search">
          <Icon name="search" />
          <label className="sr-only" htmlFor="professor-search">Professor</label>
          <input id="professor-search" type="search" autoComplete="off" maxLength={80} value={name} onChange={(event) => changeName(event.target.value)} placeholder="Search an SJSU professor…" />
          {loading && <span className="search-spinner" aria-hidden="true" />}
        </div>
        <div className="professor-search profs-course">
          <label className="sr-only" htmlFor="professor-course">Course</label>
          <input id="professor-course" type="text" autoComplete="off" maxLength={40} value={course} onChange={(event) => setCourse(event.target.value)} placeholder="Course, like CS 146" />
        </div>
        <button type="submit" className="button dark" disabled={!name.trim()}>Search professors</button>
      </form>

      <div className="professor-results" aria-live="polite" aria-busy={loading}>
        {!hasSearched ? (
          <p className="professor-hint">Type a professor’s name, then press Search professors. Add a course code to see reviews for that class.</p>
        ) : loading && !results.length ? (
          <ul className="professor-list" aria-hidden="true">{[0, 1].map((row) => <li key={row} className="prof-skeleton"><i /><span /></li>)}</ul>
        ) : error ? (
          <p className="professor-hint">Couldn’t reach professor search. Try again in a moment.</p>
        ) : results.length === 0 ? (
          <p className="professor-hint">No SJSU professors match “{searchedName}”{searchedCourse ? ` in ${searchedCourse}` : ""}. Check the spelling, or try just a last name.</p>
        ) : (
          <ul className={`professor-list ${loading ? "is-stale" : ""}`}>
            {results.map((professor, index) => {
              const courses = searchedCourse || [...new Set(professor.reviews.map((review) => review.course))].slice(0, 3).join(" · ");
              const count = professor.reviews.length;
              return (
                <li key={professor.id} style={{ "--i": index } as CSSProperties}>
                  <button type="button" className="prof-row" onClick={() => openProfessor(professor)}>
                    <span className={`prof-avatar tile-${tone(professor.name)}`} aria-hidden="true">{initials(professor.name)}</span>
                    <span className="prof-main"><strong>{professor.name}</strong><small>{courses || "SJSU"}</small></span>
                    <span className="profs-count">{count === 0 ? "No reviews yet" : `${count} ${count === 1 ? "review" : "reviews"}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <dialog
        ref={dialogRef}
        aria-label="Professor reviews"
        onClick={closeOnBackdropClick}
        className="customize-dialog profs-reviews open:flex flex-col"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">{selected?.name}</h2>
            {searchedCourse ? (
              <p className="mt-1 text-xs text-neutral-500">{searchedCourse}</p>
            ) : null}
            {selected ? (
              <p className="mt-1 text-xs font-medium text-neutral-900">
                {selected.reviews.length} {selected.reviews.length === 1 ? "review" : "reviews"}
                {" · "}
                {averageRating(selected.reviews) === null
                  ? "No ratings yet"
                  : `★ ${averageRating(selected.reviews)} / 5`}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
            className="inline-flex size-6 shrink-0 items-center justify-center text-lg leading-none font-semibold text-neutral-900 hover:text-neutral-600"
          >
            ×
          </button>
        </div>
        {selected ? (
          <CourseReviews
            key={selected.id}
            professor={selected.name}
            courses={
              selected.reviews.length > 0
                ? [...new Set(selected.reviews.map((review) => review.course))]
                : searchedCourse
                  ? [searchedCourse]
                  : []
            }
          />
        ) : null}
        <form
          className="mt-4 shrink-0"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="sr-only" htmlFor="professor-review-draft">
            Write a review
          </label>
          <textarea
            id="professor-review-draft"
            rows={3}
            placeholder="Write a review"
            className="w-full resize-none rounded-lg border border-neutral-200 bg-transparent px-3 py-2 text-sm font-normal text-neutral-900 outline-none"
          />
          <button
            type="submit"
            className="button mt-2"
          >
            Submit
          </button>
        </form>
      </dialog>
    </div>
  );
}
