import { CoursePlanner } from "@/apps/course-planner/frontend";
import { AppWindow } from "@/components/os/AppWindow";
import { SampleBanner } from "@/components/os/SampleBanner";
import { sampleTranscript } from "@/utils/demo/student";
import { sampleVisit } from "@/utils/demo/visit";

export default async function CoursePlannerPage() {
  // Visitors (and the local demo) see the sample student's record: two years done, this term in progress.
  const sample = await sampleVisit();
  if (!sample) return <AppWindow app="degree"><CoursePlanner /></AppWindow>;
  return <AppWindow app="degree">{!sample.preview && <SampleBanner />}<CoursePlanner taken={sampleTranscript(sample.today)} demoSearch={sample.preview} /></AppWindow>;
}
