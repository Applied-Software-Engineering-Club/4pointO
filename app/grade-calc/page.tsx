import { redirect } from "next/navigation";

/** The grade calculator lives in Grades now. */
export default function GradeCalcPage() {
  redirect("/gpa-calc?tab=calculator");
}
