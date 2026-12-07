import { SyllabusTracker } from "@/apps/syllabus-tracker/frontend";
import { isLocalPreview } from "@/utils/preview";
import { PreviewUnavailable } from "@/components/PreviewUnavailable";
import { AppWindow } from "@/components/os/AppWindow";
import { redirect } from "next/navigation";

export default async function SyllabusTrackerPage({ searchParams }: PageProps<"/syllabus-tracker">) {
  const { tab } = await searchParams;
  // The grade calculator moved to Grades; old links still land on it.
  if (tab === "grades") redirect("/gpa-calc?tab=calculator");
  const app = tab === "calendar" ? "calendar" : "courses";
  if (isLocalPreview()) return <AppWindow app={app}><PreviewUnavailable tool="Courses, syllabus & calendar" /></AppWindow>;
  const initialTab = tab === "calendar" ? "Calendar" : "Classes";
  return <AppWindow app={app}><SyllabusTracker key={initialTab} initialTab={initialTab} /></AppWindow>;
}
