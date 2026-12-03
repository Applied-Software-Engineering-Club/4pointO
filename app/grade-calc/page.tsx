import { redirect } from "next/navigation";
import { isLocalPreview } from "@/utils/preview";
import { PreviewUnavailable } from "@/components/PreviewUnavailable";
import { AppWindow } from "@/components/os/AppWindow";

export default function GradeCalcPage() {
  if (isLocalPreview()) return <AppWindow app="grades"><PreviewUnavailable tool="Course grade calculator" /></AppWindow>;
  redirect("/syllabus-tracker?tab=grades");
}
