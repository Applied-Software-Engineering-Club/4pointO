/**
 * A shared "what I need on my final" result. The link carries the number, the letter and, only if
 * the student says so, the class. It never carries their grade or what the final is worth.
 */
import { classCode } from "../../apps/syllabus-tracker/backend/courses/meetingTimes";
import { capitalized, letterWithArticle, needLabel, type Need } from "./finals";

/** `code` is "" when the student keeps the class to themselves. */
export type FinalResult = { need: Need; letter: string; code: string };

/** Links can be made up by anyone, so only a real letter, percent and class code reach the card. */
const isLetter = (value: string) => /^([A-D][+-]?|F)$/.test(value);
const realCode = (value: string) => {
  const code = classCode(value);
  return /^[A-Z]{1,8} [0-9]{1,4}[A-Z]{0,3}$/.test(code) ? code : "";
};
/** Whether this class can go on the card at all. */
export const canShowClass = (code: string) => realCode(code) !== "";

/** The parts of a link, in order: need, for, class. */
export function finalParams({ need, letter, code }: FinalResult) {
  const params = new URLSearchParams({ need: String(need), for: letter });
  if (realCode(code)) params.set("class", realCode(code));
  return params;
}
/** "/final?need=72&for=A", for the student's result. */
export const finalHref = (result: FinalResult) => `/final?${finalParams(result)}`;

type Query = Record<string, string | string[] | undefined> | URLSearchParams;
function read(query: Query, key: string) {
  const value = query instanceof URLSearchParams ? query.get(key) : query[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** The result a link describes, or null when it isn't a real one. */
export function readFinal(query: Query): FinalResult | null {
  const [need, letter] = [read(query, "need"), read(query, "for")];
  if (!isLetter(letter)) return null;
  const code = realCode(read(query, "class"));
  if (need === "safe" || need === "out") return { need, letter, code };
  return /^([1-9]\d?|100)$/.test(need) ? { need: Number(need), letter, code } : null;
}

/** The words on the card (`mine`), on the page a friend opens (`theirs`), and sent with the link. */
export function cardCopy({ need, letter, code }: FinalResult) {
  const grade = `${letterWithArticle(letter)}${code ? ` in ${code}` : ""}`;
  const start = capitalized(grade);
  const big = needLabel(need);
  if (need === "safe") return { big, mine: `I keep ${grade} even with a 0`, theirs: `They keep ${grade} even with a 0`, message: `I keep ${grade} even with a 0 on the final.` };
  if (need === "out") return { big, mine: `${start} isn’t happening on the final alone`, theirs: `${start} isn’t happening on the final alone`, message: `${start} isn’t happening on my final alone.` };
  return { big, mine: `for ${grade}`, theirs: `for ${grade}`, message: `I need ${big} on my final for ${grade}.` };
}
