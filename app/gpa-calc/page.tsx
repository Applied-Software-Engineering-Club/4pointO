import { listUserCourses } from "@/apps/calculator-app/backend/courses/listUserCourses";
import { GradesWorkspace } from "@/components/grades/GradesWorkspace";
import { isLocalPreview } from "@/utils/preview";
import { demoGpaCourses } from "@/utils/demo/fixtures";
import { AppWindow } from "@/components/os/AppWindow";
import { getAuthUser } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export default async function GpaCalcPage() {
  // Grades keeps its own toolbar, so its window has no title bar of its own.
  if (isLocalPreview()) return <AppWindow app="grades" chrome={false}><GradesWorkspace courses={demoGpaCourses} preview /></AppWindow>;
  const [courses, user] = await Promise.all([listUserCourses(), getAuthUser()]);
  return <AppWindow app="grades" chrome={false}><GradesWorkspace courses={courses} signedIn={Boolean(user)} /></AppWindow>;
}
