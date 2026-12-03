/** "What do I need on the final?" The math, plus the per-course grading saved from syllabi. */
import type { GradeCutoff, GradingItem } from "@/utils/syllabus/parseSyllabus";

export type CourseGrading = { grading: GradingItem[]; cutoffs: GradeCutoff[]; finalWeight: number | null };
export type GradingStore = Record<string, CourseGrading>;

export const gradingKey = "4pointo.grading.v1";
/** Used when a syllabus doesn't list its own cutoffs. Professors set their own, so it's labeled as typical. */
export const typicalCutoffs: GradeCutoff[] = [
  { letter: "A", min: 93 }, { letter: "A-", min: 90 }, { letter: "B+", min: 87 }, { letter: "B", min: 83 }, { letter: "B-", min: 80 },
  { letter: "C+", min: 77 }, { letter: "C", min: 73 }, { letter: "C-", min: 70 }, { letter: "D", min: 60 },
];

/** "cs 146" and "CS146" are the same course. */
export function courseKey(code: string) {
  return code.toUpperCase().replace(/\s+/g, "");
}

export function finalWeightOf(grading: GradingItem[]) {
  const final = grading.find((item) => /\bfinal\b/i.test(item.name) && !/\b(project|report|paper|essay|presentation)\b/i.test(item.name));
  return final ? final.weight : null;
}

/** Score needed on the final, assuming the current grade already covers everything else. */
export function neededOnFinal(current: number, finalWeight: number, target: number) {
  const share = finalWeight / 100;
  return (target - current * (1 - share)) / share;
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export function isGradingStore(value: unknown): value is GradingStore {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((entry) =>
    typeof entry === "object" && entry !== null && Array.isArray(entry.grading) && Array.isArray(entry.cutoffs) && (entry.finalWeight === null || isNumber(entry.finalWeight)));
}
