import { ViewTransition } from "react";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { loadDashboard } from "@/components/dashboard/load";
import { isLocalPreview } from "@/utils/preview";
import { demoDashboard } from "@/utils/demo/fixtures";

const desktopMotion = {
  enter: { "app-close": "desktop-return", "workspace-forward": "workspace-forward", "workspace-back": "workspace-back", default: "none" },
  exit: { "app-open": "desktop-leave", "workspace-forward": "workspace-forward", "workspace-back": "workspace-back", default: "none" },
};

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const view = params.view === "academic" || params.view === "personal" ? params.view : "overview";
  const mode = params.mode === "study" || params.mode === "customize" ? params.mode : undefined;
  const preview = isLocalPreview();
  const data = preview ? demoDashboard : await loadDashboard();
  // The demo day is frozen at 9:41 AM; real visits greet by the time on campus.
  const hour = preview ? 9 : Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return <ViewTransition key={view} enter={desktopMotion.enter} exit={desktopMotion.exit} default="none">
    <Dashboard data={data} preview={preview} view={view} mode={mode} hour={hour} />
  </ViewTransition>;
}
