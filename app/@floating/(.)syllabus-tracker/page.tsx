import SyllabusTrackerPage from "@/app/syllabus-tracker/page";
import { FloatingSlot } from "@/components/os/AppWindow";

/** Opened from the desktop, Courses and Calendar show in a window. A refresh opens the full page. */
export default function SyllabusTrackerWindow(props: PageProps<"/syllabus-tracker">) {
  return <FloatingSlot><SyllabusTrackerPage {...props} /></FloatingSlot>;
}
