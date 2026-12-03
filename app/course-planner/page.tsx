import { CoursePlanner } from "@/apps/course-planner/frontend";
import { isLocalPreview } from "@/utils/preview";
import { PreviewUnavailable } from "@/components/PreviewUnavailable";
import { AppWindow } from "@/components/os/AppWindow";

export default function CoursePlannerPage() {
  if (isLocalPreview()) return <AppWindow app="degree"><PreviewUnavailable tool="Course planner & degree checklist" /></AppWindow>;
  return <AppWindow app="degree"><CoursePlanner /></AppWindow>;
}
