"use server";

import { createClient } from "@/utils/supabase/server";
import { cleanMeetingTimes, meetingDays, type MeetingTime } from "./meetingTimes";

export type TimesResult = { ok: true; saved: number } | { ok: false; error: string };

/** Saves when the student's classes meet. Only their own classes can change. */
export async function setClassTimes(input: MeetingTime[]): Promise<TimesResult> {
  const times = cleanMeetingTimes(input);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Sign in to save class times." };
  for (const time of times) {
    const { error } = await supabase
      .from("user-courses")
      .update({ course_days: meetingDays(time.days), course_start: time.start, course_end: time.end })
      .eq("id", time.id)
      .eq("user_id", auth.user.id);
    if (error) return { ok: false, error: "Couldn't save your class times. Try again in a minute." };
  }
  return { ok: true, saved: times.length };
}
