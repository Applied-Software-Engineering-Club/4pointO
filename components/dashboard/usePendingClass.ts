"use client";
import { useEffect, useRef, useState } from "react";
import { addClasses } from "@/apps/syllabus-tracker/backend/courses/addClasses";
import { pendingClassKey } from "@/apps/syllabus-tracker/backend/courses/invite";
import { classCode, type NewClass } from "@/apps/syllabus-tracker/backend/courses/meetingTimes";
import { countOnce } from "@/utils/funnel/client";

/**
 * A class from a classmate's invite link waits on this device (see JoinClass) until the student is
 * signed in on the desktop. Then it's added once, and the desktop says so. `active`: a signed-in
 * student, never the sample or the demo.
 */
export function usePendingClass(active: boolean, onAdded: () => void) {
  const [notice, setNotice] = useState("");
  const added = useRef(onAdded);
  useEffect(() => { added.current = onAdded; });
  useEffect(() => {
    if (!active) return;
    let item: NewClass | null = null;
    try {
      const raw = localStorage.getItem(pendingClassKey);
      localStorage.removeItem(pendingClassKey);
      item = raw ? (JSON.parse(raw) as NewClass) : null;
    } catch { return; }
    if (!item || typeof item.code !== "string") return;
    const code = classCode(item.code);
    addClasses([item])
      .then((result) => {
        if (!result.ok) { setNotice(`Couldn't add ${code} from your classmate's link. Add it in Courses.`); return; }
        setNotice(result.added ? `Added ${code} from your classmate's link.` : `${code} is already in your classes.`);
        if (result.added) { added.current(); countOnce("invite_added", { source: code }); }
      })
      .catch(() => setNotice(`Couldn't add ${code} from your classmate's link. Add it in Courses.`));
  }, [active]);
  return notice;
}
