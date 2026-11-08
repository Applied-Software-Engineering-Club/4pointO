import { listUserCourses } from "@/apps/calculator-app/backend/courses/listUserCourses";
import { GradesWorkspace } from "@/components/grades/GradesWorkspace";
import { isLocalPreview } from "@/utils/preview";
import { demoGpaCourses } from "@/utils/demo/fixtures";

export const dynamic = "force-dynamic";

export default async function GpaCalcPage() {
  if (isLocalPreview()) return <GradesWorkspace courses={demoGpaCourses} preview />;
  const courses = await listUserCourses();
  return <GradesWorkspace courses={courses} />;
}
