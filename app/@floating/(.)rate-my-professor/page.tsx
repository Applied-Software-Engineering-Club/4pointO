import RateMyProfessorPage from "@/app/rate-my-professor/page";
import { FloatingSlot } from "@/components/os/AppWindow";

/** Opened from the desktop, Rate My Professor shows in a window. A refresh opens the full page. */
export default function RateMyProfessorWindow(props: PageProps<"/rate-my-professor">) {
  return <FloatingSlot><RateMyProfessorPage {...props} /></FloatingSlot>;
}
