"use client";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import type { ProfessorResult } from "@/apps/course-reviews/backend/searchProfessors";
import { Icon } from "./Icon";

type Search = (name: string) => Promise<ProfessorResult[]>;
type Status = { state: "idle" | "loading" | "ready" | "error"; results: ProfessorResult[] };
const tones = ["blue", "green", "yellow", "orange", "coral", "pink"];

/** Schedules often say “Prof. Rivera” or “Dr. Rivera”; the roster only has the name. */
export function professorQuery(name: string) {
  return name.replace(/^(prof(essor)?|dr)\.?\s+/i, "").trim();
}
export function professorHref(name: string) {
  return `/rate-my-professor?name=${encodeURIComponent(professorQuery(name))}`;
}
function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
function tone(name: string) {
  return tones[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
}
function summarize(professor: ProfessorResult) {
  const { reviews } = professor;
  const rated = reviews.flatMap((review) => review.difficulty === null ? [] : [review.difficulty]);
  return {
    count: reviews.length,
    difficulty: rated.length ? rated.reduce((sum, value) => sum + value, 0) / rated.length : null,
    takeAgain: reviews.length ? Math.round(reviews.filter((review) => review.wouldTakeAgain).length / reviews.length * 100) : null,
    courses: [...new Set(reviews.map((review) => review.course))],
    latest: reviews.find((review) => review.message.trim()),
  };
}

function Difficulty({ value }: { value: number | null }) {
  const filled = value === null ? 0 : Math.round(value);
  return <span className="difficulty-meter" aria-label={value === null ? "No difficulty ratings yet" : `Difficulty ${value.toFixed(1)} out of 5`}>
    {[1, 2, 3, 4, 5].map((step) => <i key={step} className={step <= filled ? "on" : ""} />)}
  </span>;
}

export function ProfessorWidget({ search, suggestions, signedIn, preview }: { search: Search; suggestions: { name: string; course: string }[]; signedIn: boolean; preview: boolean }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>({ state: "idle", results: [] });
  const [open, setOpen] = useState<string | null>(null);
  const latestRequest = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  async function run(value: string) {
    const request = ++latestRequest.current;
    setStatus((current) => ({ ...current, state: "loading" }));
    try {
      const results = await search(professorQuery(value));
      // Typing outruns the network: only the newest answer is allowed to land.
      if (request === latestRequest.current) { setStatus({ state: "ready", results }); setOpen(results.length === 1 ? results[0].id : null); }
    } catch {
      if (request === latestRequest.current) setStatus({ state: "error", results: [] });
    }
  }
  function type(value: string) {
    setQuery(value);
    window.clearTimeout(timer.current);
    if (professorQuery(value).length < 2) { latestRequest.current++; setStatus({ state: "idle", results: [] }); return; }
    timer.current = window.setTimeout(() => void run(value), 280);
  }
  function pick(name: string) {
    window.clearTimeout(timer.current);
    setQuery(professorQuery(name));
    void run(name);
  }

  return <>
    <div className="card-heading"><h2>Know before you enroll</h2><Link href={query ? professorHref(query) : "/rate-my-professor"} className="card-link" transitionTypes={["app-open"]}>Rate My Professor<Icon name="arrow" /></Link></div>
    <form className="professor-search" role="search" onSubmit={(event) => { event.preventDefault(); if (professorQuery(query).length >= 2) pick(query); }}>
      <Icon name="search" />
      <label htmlFor="professor-widget-search" className="sr-only">Search SJSU professors</label>
      <input id="professor-widget-search" type="search" autoComplete="off" placeholder="Search an SJSU professor…" value={query} maxLength={80} onChange={(event) => type(event.target.value)} />
      {status.state === "loading" && <span className="search-spinner" aria-hidden="true" />}
    </form>
    <div className="professor-results" aria-live="polite" aria-busy={status.state === "loading"}>
      {status.state === "idle" && (suggestions.length
        ? <><p className="professor-hint">Your professors this term</p><div className="professor-chips">{suggestions.slice(0, 4).map((item) => <button type="button" key={item.name} onClick={() => pick(item.name)}><span className={`prof-dot tile-${tone(professorQuery(item.name))}`} />{professorQuery(item.name)}<small>{item.course}</small></button>)}</div></>
        : <p className="professor-hint">Search any SJSU professor by name to see what students say.</p>)}
      {status.state === "loading" && !status.results.length && <ul className="professor-list" aria-hidden="true">{[0, 1].map((row) => <li key={row} className="prof-skeleton"><i /><span /></li>)}</ul>}
      {status.state === "error" && <p className="professor-hint">Couldn’t reach professor search. Try again in a moment.</p>}
      {status.state !== "idle" && status.state !== "error" && status.results.length > 0 && <ul className={`professor-list ${status.state === "loading" ? "is-stale" : ""}`}>
        {status.results.slice(0, 4).map((professor, index) => {
          const info = summarize(professor);
          const expanded = open === professor.id;
          return <li key={professor.id} style={{ "--i": index } as CSSProperties}>
            <button type="button" className="prof-row" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : professor.id)}>
              <span className={`prof-avatar tile-${tone(professor.name)}`} aria-hidden="true">{initials(professor.name)}</span>
              <span className="prof-main"><strong>{professor.name}</strong><small>{info.courses.slice(0, 3).join(" · ") || (signedIn ? "No reviews yet" : "SJSU")}</small></span>
              {info.takeAgain !== null && <span className="take-again" title="Would take again">{info.takeAgain}%</span>}
            </button>
            {expanded && <div className="prof-detail">
              <dl>
                <div><dt>Difficulty</dt><dd><Difficulty value={info.difficulty} />{info.difficulty === null ? "—" : info.difficulty.toFixed(1)}</dd></div>
                <div><dt>Would retake</dt><dd>{info.takeAgain === null ? "—" : `${info.takeAgain}%`}</dd></div>
                <div><dt>Reviews</dt><dd>{info.count}</dd></div>
              </dl>
              {info.latest && <blockquote>“{info.latest.message.length > 150 ? `${info.latest.message.slice(0, 150).trimEnd()}…` : info.latest.message}”<cite>{info.latest.course}</cite></blockquote>}
              <Link href={professorHref(professor.name)} className="prof-open" transitionTypes={["app-open"]}>{info.count ? "Read every review" : "Be the first to review"}<Icon name="arrow" /></Link>
            </div>}
          </li>;
        })}
      </ul>}
      {status.state === "ready" && !status.results.length && <p className="professor-hint">No SJSU professors match “{query}”. Try a last name.</p>}
    </div>
    <p className="metadata">{preview ? "Sample professors & reviews · Demo only" : signedIn ? "Reviews from SJSU students" : "Sign in with your SJSU account to read reviews"}</p>
  </>;
}
