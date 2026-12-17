"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSjsuEmail } from "@/utils/auth/sjsuEmail";
import { clearDevSignOut, rememberDevSignOut } from "@/utils/supabase/devSession";
import { createClient } from "@/utils/supabase/server";
import { recordStep } from "@/utils/funnel/record";

export type AuthState = {
  error: string | null;
  message: string | null;
};

function credentials(formData: FormData) {
  return {
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  };
}

export async function signIn(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { email, password } = credentials(formData);

  if (!email.includes("@") || !password) {
    return { error: "Enter your email and password.", message: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: error.message, message: null };
  }

  await clearDevSignOut();
  redirect("/");
}

export async function signUp(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const { email, password } = credentials(formData);
  const firstName = String(formData.get("firstName") ?? "").trim().replace(/\s+/g, " ");

  if (!firstName) {
    return { error: "Enter your first name.", message: null };
  }

  if (firstName.length > 40) {
    return { error: "First name must be 40 characters or fewer.", message: null };
  }

  if (!isSjsuEmail(email)) {
    return { error: "Use your SJSU email address (@sjsu.edu).", message: null };
  }

  if (password.length < 6) {
    return { error: "Password must be at least 6 characters.", message: null };
  }

  const headerStore = await headers();
  const origin =
    headerStore.get("origin") ??
    `http://${headerStore.get("host") ?? "localhost:3000"}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { first_name: firstName },
    },
  });

  if (error) {
    return { error: error.message, message: null };
  }
  await recordStep("signup");

  if (data.session) {
    await clearDevSignOut();
    redirect("/");
  }

  return {
    error: null,
    message: "Check your email to confirm your account.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await rememberDevSignOut();
  redirect("/");
}

/**
 * Deletes the signed-in student's account and, through the database's cascades, everything saved
 * with it (see supabase/migrations/20261206120000_delete_account.sql). The page then clears what
 * this browser keeps and goes home.
 */
export async function deleteAccount(): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again to delete your account." };
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "Your account couldn't be deleted. Nothing was removed. Try again in a minute." };
  await supabase.auth.signOut().catch(() => {});
  await rememberDevSignOut();
  return { error: null };
}
