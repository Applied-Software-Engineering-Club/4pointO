"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { liveSource, sampleSource } from "@/apps/syllabus-tracker/frontend/source";
import { campusDay } from "@/utils/funnel/steps";
import { useLocalPreference } from "../dashboard/useLocalPreference";
import { AssignmentForm } from "./AssignmentForm";
import { assignmentStore } from "./store";
import { useAssignmentState } from "./useAssignments";

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
/** The desktop and the apps. The pages people land on from a link have no assignments to add to. */
const homes = new Set(["/", "/syllabus-tracker", "/gpa-calc", "/course-planner", "/rate-my-professor"]);
const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest("input:not([type=checkbox]):not([type=radio]), textarea, select")));
const covered = () => Boolean(document.querySelector("dialog[open], [aria-modal='true'], .tour-callout, html:not([data-booted]) .boot-splash:not(.is-skipped)"));

/** One per tab: says where changes are saved, and holds the add and edit window, the undo bar and the N key. */
export function AssignmentHost({ owner, sample }: { owner: string; sample?: { namespace: string; today: string } }) {
  const { sheet, bar } = useAssignmentState();
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const [keyOn, setKeyOn] = useLocalPreference("4pointo.add-key", true, isBoolean);
  const namespace = sample?.namespace;
  const sampleDay = sample?.today;

  useEffect(() => {
    assignmentStore.connect(namespace && sampleDay ? sampleSource(namespace, sampleDay) : liveSource, owner);
  }, [namespace, sampleDay, owner]);

  // Leaving the page finishes a delete that was still waiting for its bar to close.
  useEffect(() => {
    const leave = () => assignmentStore.flush();
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  const canAdd = keyOn && homes.has(pathname);
  useEffect(() => {
    if (!canAdd) return;
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "n" || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat || event.defaultPrevented) return;
      if (typing(event.target) || covered()) return;
      event.preventDefault(); // So the "n" isn't typed into the window it opens.
      assignmentStore.open(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canAdd]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (sheet && !element.open) {
      element.showModal();
      const field = element.querySelector<HTMLInputElement>("[data-first]");
      field?.focus();
      field?.setSelectionRange(field.value.length, field.value.length);
    } else if (!sheet && element.open) element.close();
  }, [sheet]);

  return <>
    <dialog ref={dialog} className="customize-dialog assignment-sheet" aria-labelledby="assignment-sheet-title" onClose={() => assignmentStore.closeSheet()} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      {sheet && <AssignmentForm key={sheet.item?.id ?? "new"} item={sheet.item} today={sampleDay ?? campusDay()} loadCourses={namespace && sampleDay ? sampleSource(namespace, sampleDay).listUserCourses : liveSource.listUserCourses} keyOn={keyOn} onKeyOn={setKeyOn} />}
    </dialog>
    <div className="undo-region" role="status">
      {bar && <div key={bar.id} className={`undo-bar ${bar.failed ? "is-failed" : ""}`} onPointerEnter={() => assignmentStore.hold()} onPointerLeave={() => assignmentStore.release()} onFocus={() => assignmentStore.hold()} onBlur={() => assignmentStore.release()}>
        <p><strong>{bar.label}</strong> <span>{bar.title}</span></p>
        {bar.canUndo && <button type="button" onClick={() => assignmentStore.undo()}>Undo</button>}
      </div>}
    </div>
  </>;
}
