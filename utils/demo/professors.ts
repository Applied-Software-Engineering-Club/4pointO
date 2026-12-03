import type { ProfessorResult } from "@/apps/course-reviews/backend/searchProfessors";

/**
 * Fictional professors and reviews for the local demo only. Never shown with real data,
 * and never attributed to real SJSU faculty.
 */
const review = (id: string, course: string, wouldTakeAgain: boolean, difficulty: number, message: string) => ({ id, course, wouldTakeAgain, difficulty, message });
export const demoProfessors: ProfessorResult[] = [
  { id: "demo-prof-1", name: "Elena Rivera", school: "San José State University", reviews: [
    review("demo-review-1", "CS 146", true, 4, "Tough problem sets, but every lecture builds on the last. Go to office hours and the graph unit clicks."),
    review("demo-review-2", "CS 146", true, 3, "Clear slides and fair exams. Start the projects early."),
    review("demo-review-3", "CS 46B", false, 4, "Moves fast. The practice midterm is the best study guide."),
  ] },
  { id: "demo-prof-2", name: "Marcus Chen", school: "San José State University", reviews: [
    review("demo-review-4", "CS 147", true, 3, "Explains caches better than any video I found. Labs are long but worth it."),
    review("demo-review-5", "CS 147", true, 2, "Generous with partial credit and always answers on the forum."),
  ] },
  { id: "demo-prof-3", name: "Priya Natarajan", school: "San José State University", reviews: [
    review("demo-review-6", "MATH 129A", true, 4, "Proof-heavy, so practise writing them out. She gives great feedback."),
    review("demo-review-7", "MATH 129A", false, 5, "Hard grader. Homework is most of the learning."),
  ] },
  { id: "demo-prof-4", name: "Daniel Okafor", school: "San José State University", reviews: [
    review("demo-review-8", "STAT 95", true, 2, "Friendly, lots of real examples. Quizzes match the lectures."),
  ] },
  { id: "demo-prof-5", name: "Sofia Alvarez", school: "San José State University", reviews: [] },
];

export async function searchDemoProfessors(name: string): Promise<ProfessorResult[]> {
  const term = name.trim().toLowerCase();
  return term ? demoProfessors.filter((professor) => professor.name.toLowerCase().includes(term)) : [];
}
