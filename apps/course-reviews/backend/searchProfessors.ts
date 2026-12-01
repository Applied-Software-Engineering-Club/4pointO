"use server";

import { createClient } from "@/utils/supabase/server";
import { normalizeReviewText } from "./review";

// Names and courses come from public.professors and public.professor_courses.
const MAX_RESULTS = 10;
const MAX_TERM_LENGTH = 80;
const SCHOOL = "San José State University";

export type ProfessorReview = {
  id: string;
  course: string;
  wouldTakeAgain: boolean;
  message: string;
  difficulty: number | null;
};

export type ProfessorResult = {
  id: string;
  name: string;
  school: string;
  reviews: ProfessorReview[];
};

function fold(value: string) {
  return normalizeReviewText(value)
    .slice(0, MAX_TERM_LENGTH)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function escapeIlike(value: string) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function searchProfessors(
  nameQuery: string,
  courseQuery = "",
): Promise<ProfessorResult[]> {
  const name = fold(nameQuery);
  const course = fold(courseQuery);
  if (!name) {
    return [];
  }

  const supabase = await createClient();
  let query = supabase
    .from("professors")
    .select(course ? "id, name, school, professor_courses!inner(code)" : "id, name, school")
    .ilike("name", `%${escapeIlike(name)}%`)
    .order("name")
    .limit(course ? MAX_RESULTS * 20 : MAX_RESULTS);

  if (course) {
    query = query.ilike("professor_courses.code", `%${escapeIlike(course)}%`);
  }

  const { data: roster, error: rosterError } = await query;
  if (rosterError || !Array.isArray(roster)) {
    throw new Error("Couldn't search professors.");
  }

  const seen = new Set<string>();
  const matches: ProfessorResult[] = [];
  for (const row of roster) {
    if (matches.length >= MAX_RESULTS) {
      break;
    }
    if (typeof row.id !== "string" || typeof row.name !== "string" || seen.has(row.id)) {
      continue;
    }
    seen.add(row.id);
    matches.push({
      id: row.id,
      name: row.name,
      school: typeof row.school === "string" && row.school ? row.school : SCHOOL,
      reviews: [],
    });
  }

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return matches;
  }

  return Promise.all(
    matches.map(async (entry): Promise<ProfessorResult> => {
      const result = { ...entry, reviews: [] as ProfessorReview[] };

      const { data, error } = await supabase
        .from("reviews")
        .select("id, course, would_take_again, message, difficulty")
        .ilike("professor", escapeIlike(entry.name))
        .order("created_at", { ascending: false });

      if (error || !Array.isArray(data)) {
        throw new Error("Couldn't search professors.");
      }

      result.reviews = data.flatMap((row) => {
        if (typeof row.id !== "string" || typeof row.course !== "string") {
          return [];
        }
        if (course && !fold(row.course).includes(course)) {
          return [];
        }
        return [
          {
            id: row.id,
            course: row.course,
            wouldTakeAgain: row.would_take_again === true,
            message: typeof row.message === "string" ? row.message : "",
            difficulty:
              Number.isInteger(row.difficulty) && row.difficulty >= 1 && row.difficulty <= 5
                ? (row.difficulty as number)
                : null,
          },
        ];
      });
      return result;
    }),
  );
}
