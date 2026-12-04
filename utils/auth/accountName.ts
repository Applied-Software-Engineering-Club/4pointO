import { isSjsuEmail } from "./sjsuEmail";

const part = /^[a-z]{2,}(-[a-z]+)*$/i;
const capitalize = (word: string) => word.split("-").map((piece) => piece[0].toUpperCase() + piece.slice(1).toLowerCase()).join("-");

/**
 * The first name to greet someone by. The account's own name wins (Google sign-in and the sign-up
 * form both set one). Otherwise it is read from an SJSU address shaped like first.last@sjsu.edu;
 * addresses that aren't (jsmith42@, jsmith@) give no name rather than a wrong one.
 */
export function accountFirstName(metadata: Record<string, unknown> | undefined, email: string | undefined): string | null {
  for (const key of ["first_name", "full_name", "name"]) {
    const value = metadata?.[key];
    const first = typeof value === "string" ? value.trim().split(/\s+/)[0] : "";
    if (first) return first;
  }
  if (!email || !isSjsuEmail(email)) return null;
  const [given, ...rest] = email.split("@")[0].split(/[._]/);
  return rest.length > 0 && part.test(given) ? capitalize(given) : null;
}
