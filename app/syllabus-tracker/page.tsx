import { redirect } from "next/navigation";
import { SyllabusTracker } from "@/apps/syllabus-tracker/frontend";
import { SampleCourses } from "@/apps/syllabus-tracker/frontend/source";
import { AppWindow } from "@/components/os/AppWindow";
import { SampleBanner } from "@/components/os/SampleBanner";
import { sampleVisit } from "@/utils/demo/visit";

export default async function SyllabusTrackerPage({ searchParams }: PageProps<"/syllabus-tracker">) {
  const { tab } = await searchParams;
  // The grade calculator moved to Grades; old links still land on it.
  if (tab === "grades") redirect("/gpa-calc?tab=calculator");
  const app = tab === "calendar" ? "calendar" : "courses";
  const initialTab = tab === "calendar" ? "Calendar" : "Classes";
  const tracker = <SyllabusTracker key={initialTab} initialTab={initialTab} />;
  // Visitors (and the local demo) see the sample student's classes, the same ones as on the desktop.
  const sample = await sampleVisit();
  if (!sample) return <AppWindow app={app}>{tracker}</AppWindow>;
  return <AppWindow app={app}>{!sample.preview && <SampleBanner />}<SampleCourses namespace={sample.namespace} today={sample.today}>{tracker}</SampleCourses></AppWindow>;
}
