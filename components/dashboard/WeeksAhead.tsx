"use client";
import { useState, type CSSProperties } from "react";
import { busiestWeek, weekName, weekSpan, weekSummary, type Week } from "./weeks";

/** Bars never reach full height for a light semester: six points (two exams) is a full bar or more. */
const fullBar = 6;

/** One bar per week, as tall as what's due in it. The busiest week is picked to start. */
export function WeeksAhead({ weeks }: { weeks: Week[] }) {
  const busiest = busiestWeek(weeks);
  const [picked, setPicked] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const index = Math.min(hovered ?? picked ?? busiest, weeks.length - 1);
  const week = weeks[index];
  const top = Math.max(fullBar, ...weeks.map((item) => item.load));
  const names = week.items.slice(0, 2).map((item) => (item.course && item.course !== "Assignment" ? `${item.course} ${item.title}` : item.title));
  const more = week.items.length - names.length;
  return <section className="weeks-ahead" aria-labelledby="weeks-ahead-title">
    <div className="weeks-copy" aria-live="polite">
      <h2 id="weeks-ahead-title">{weekName(week, index)}{index === busiest && week.load > 0 && <span className="weeks-flag"> · Busiest</span>}</h2>
      <p>{weekSummary(week)}{names.length > 0 && <span className="weeks-items">{names.join(", ")}{more > 0 ? `, +${more} more` : ""}</span>}</p>
    </div>
    <ol className="weeks-bars" aria-label="Weeks ahead" onPointerLeave={() => setHovered(null)}>
      {weeks.map((item, i) => <li key={item.start}>
        <button type="button" aria-pressed={i === index} aria-label={`${weekName(item, i)}, ${weekSpan(item)}: ${weekSummary(item)}`}
          onClick={() => setPicked(i)} onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(i); }}>
          <span className={`week-bar${item.load ? "" : " is-empty"}`} style={{ "--fill": item.load / top } as CSSProperties} />
        </button>
      </li>)}
    </ol>
  </section>;
}
