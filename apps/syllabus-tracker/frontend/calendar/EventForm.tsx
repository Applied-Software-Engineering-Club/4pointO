"use client";
import { useState, type FormEvent } from "react";
import { scheduleColors, type ScheduleEventInput } from "../../backend/schedule/scheduleEvent";
import { useCloseSheet } from "./Sheet";
import { calendarStore } from "./store";
import { clockTime } from "./week";

const first = 8 * 60;
const last = 21 * 60;
const step = 15;
const times = Array.from({ length: (last - first) / step + 1 }, (_, index) => first + index * step);
/** Monday first; the number is the stored day, which counts from Sunday. */
const days = [["Monday", 1], ["Tuesday", 2], ["Wednesday", 3], ["Thursday", 4], ["Friday", 5], ["Saturday", 6], ["Sunday", 0]] as const;

/** Adding an event (`event` without an id) or changing one. */
export function EventForm({ event }: { event: ScheduleEventInput & { id?: string } }) {
  const close = useCloseSheet();
  const [title, setTitle] = useState(event.title);
  const [day, setDay] = useState(event.day);
  const [range, setRange] = useState({ start: event.start, end: event.end });
  const [color, setColor] = useState(event.color);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { id } = event;

  /** Moving the start keeps the length; the end can't come before the start. */
  function setStart(start: number) { setRange(({ start: from, end }) => ({ start, end: Math.min(last, start + end - from) })); }
  async function save(submit: FormEvent) {
    submit.preventDefault();
    if (saving) return;
    const input = { title: title.trim() || "Untitled", day, ...range, color };
    if (id) { calendarStore.change({ id, ...input }); close(); return; }
    setSaving(true);
    try { await calendarStore.add(input); close(); }
    catch { setError("Couldn’t save this event. Try again."); setSaving(false); }
  }
  return <form onSubmit={save}>
    <label className="assignment-line">Title<input data-first={id ? undefined : ""} value={title} maxLength={80} autoComplete="off" enterKeyHint="done" placeholder="Study group" onChange={(change) => setTitle(change.target.value)} /></label>
    <div className="assignment-fields cal-fields">
      <label>Day<select value={day} onChange={(change) => setDay(Number(change.target.value))}>{days.map(([name, value]) => <option key={name} value={value}>{name}</option>)}</select></label>
      <label>Starts<select value={range.start} onChange={(change) => setStart(Number(change.target.value))}>{times.slice(0, -1).map((time) => <option key={time} value={time}>{clockTime(time)}</option>)}</select></label>
      <label>Ends<select value={range.end} onChange={(change) => { const end = Number(change.target.value); setRange((current) => ({ ...current, end })); }}>{times.filter((time) => time > range.start).map((time) => <option key={time} value={time}>{clockTime(time)}</option>)}</select></label>
    </div>
    <fieldset className="cal-colors"><legend className="sr-only">Color</legend>{scheduleColors.map(({ name, value }) => <label key={value} style={{ "--event": value } as React.CSSProperties}><input type="radio" name="event-color" checked={color === value} onChange={() => setColor(value)} /><span className="sr-only">{name}</span></label>)}</fieldset>
    <p className="assignment-reads">Repeats every week.</p>
    <p className="assignment-error" role="alert">{error}</p>
    <div className="assignment-actions">
      {id && <button type="button" className="text-button assignment-delete" onClick={() => { close(); calendarStore.remove({ id, title: event.title, day: event.day, start: event.start, end: event.end, color: event.color }); }}>Delete</button>}
      <button type="button" className="button" onClick={close}>Cancel</button>
      <button type="submit" className="button dark" disabled={saving}>{id ? "Save" : saving ? "Adding" : "Add"}</button>
    </div>
  </form>;
}
