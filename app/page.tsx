import { ViewTransition } from "react";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { loadDashboard } from "@/components/dashboard/load";
import { isLocalPreview } from "@/utils/preview";
import { demoClassSlots, demoDashboard, demoMinute } from "@/utils/demo/fixtures";
import { sampleFor } from "@/components/dashboard/sample";

const desktopMotion = {
  enter: { "app-close": "desktop-return", default: "none" },
  exit: { "app-open": "desktop-leave", default: "none" },
};

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const mode = params.mode === "study" || params.mode === "customize" ? params.mode : undefined;
  const preview = isLocalPreview();
  const loaded = preview ? demoDashboard : await loadDashboard();
  // Visitors who haven't signed in see what the desktop does with a sample student, moved to today.
  const sample = !preview && !loaded.signedIn;
  // The demo day is frozen at 9:41 AM; real visits go by the time on campus.
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const minute = preview ? demoMinute : Number(clock.find((part) => part.type === "hour")?.value) * 60 + Number(clock.find((part) => part.type === "minute")?.value);
  const data = sample ? sampleFor(demoDashboard, loaded.date, minute, demoClassSlots) : loaded;
  return <ViewTransition enter={desktopMotion.enter} exit={desktopMotion.exit} default="none">
    <Dashboard data={data} preview={preview} sample={sample} mode={mode} minute={minute} />
  </ViewTransition>;
}
