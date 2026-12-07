import { listUserCourses } from "@/apps/calculator-app/backend/courses/listUserCourses";
import { GradesWorkspace } from "@/components/grades/GradesWorkspace";
import { AppWindow } from "@/components/os/AppWindow";
import { sampleGrades } from "@/utils/demo/student";
import { sampleVisit } from "@/utils/demo/visit";

export const dynamic = "force-dynamic";

export default async function GpaCalcPage() {
  // Grades keeps its own toolbar, so its window has no title bar of its own. Visitors (and the
  // local demo) see the sample student's grades, the same ones as on the desktop.
  const sample = await sampleVisit();
  if (sample) return <AppWindow app="grades" chrome={false}><GradesWorkspace courses={sampleGrades(sample.today)} sample={sample} /></AppWindow>;
  return <AppWindow app="grades" chrome={false}><GradesWorkspace courses={await listUserCourses()} signedIn /></AppWindow>;
}
