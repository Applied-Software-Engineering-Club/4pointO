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

/** A whole percent from 1 to 100, "safe" when even a 0 keeps the letter, or "out" when 100 isn't enough. */
export type Need = number | "safe" | "out";
export function asNeed(needed: number): Need {
  const percent = Math.ceil(needed - 1e-9); // 27 / 0.3 comes out as 90.00000000000003, which isn't 91.
  return percent > 100 ? "out" : percent <= 0 ? "safe" : percent;
}
/** "an A", "a B+". */
export const letterWithArticle = (letter: string) => `${/^[AF]/.test(letter) ? "an" : "a"} ${letter}`;
export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** The big number, and the words beside it. */
export const needLabel = (need: Need) => (need === "out" ? "100%+" : need === "safe" ? "0%" : `${need}%`);
export function needLine(need: Need, letter: string) {
  const grade = letterWithArticle(letter);
  return need === "out" ? `${capitalized(grade)} isn’t reachable on the final alone` : need === "safe" ? `You keep ${grade} even with a 0` : `needed on the final for ${grade}`;
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export function isGradingStore(value: unknown): value is GradingStore {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((entry) =>
    typeof entry === "object" && entry !== null && Array.isArray(entry.grading) && Array.isArray(entry.cutoffs) && (entry.finalWeight === null || isNumber(entry.finalWeight)));
}
