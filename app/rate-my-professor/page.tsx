import { RateMyProfessor } from "@/apps/course-reviews/frontend";
import { isLocalPreview } from "@/utils/preview";
import { PreviewUnavailable } from "@/components/PreviewUnavailable";
import { AppWindow } from "@/components/os/AppWindow";

export default function RateMyProfessorPage() {
  if (isLocalPreview()) return <AppWindow app="professors"><PreviewUnavailable tool="Rate My Professor" /></AppWindow>;
  return <AppWindow app="professors"><RateMyProfessor /></AppWindow>;
}
