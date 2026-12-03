import GpaCalcPage from "@/app/gpa-calc/page";
import { FloatingSlot } from "@/components/os/AppWindow";

export const dynamic = "force-dynamic";

/** Opened from the desktop, Grades shows in a window. A refresh or shared link opens the full page. */
export default function GpaCalcWindow() {
  return <FloatingSlot><GpaCalcPage /></FloatingSlot>;
}
