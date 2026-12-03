import CoursePlannerPage from "@/app/course-planner/page";
import { FloatingSlot } from "@/components/os/AppWindow";

/** Opened from the desktop, the degree planner shows in a window. A refresh opens the full page. */
export default function CoursePlannerWindow() {
  return <FloatingSlot><CoursePlannerPage /></FloatingSlot>;
}
