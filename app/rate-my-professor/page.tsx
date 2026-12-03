import { RateMyProfessor } from "@/apps/course-reviews/frontend";
import { isLocalPreview } from "@/utils/preview";
import { PreviewUnavailable } from "@/components/PreviewUnavailable";
import { AppWindow } from "@/components/os/AppWindow";

const param = (value: string | string[] | undefined) => (typeof value === "string" ? value.slice(0, 80) : "");

export default async function RateMyProfessorPage({ searchParams }: PageProps<"/rate-my-professor">) {
  if (isLocalPreview()) return <AppWindow app="professors"><PreviewUnavailable tool="Rate My Professor" /></AppWindow>;
  const { name, course } = await searchParams;
  const initialName = param(name);
  const initialCourse = param(course);
  // Keyed so following a new professor link starts a fresh search.
  return <AppWindow app="professors"><RateMyProfessor key={`${initialName}|${initialCourse}`} initialName={initialName} initialCourse={initialCourse} /></AppWindow>;
}
