"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { countOnce } from "@/utils/funnel/client";
import { inviteWhen, pendingClassKey, professorName } from "@/apps/syllabus-tracker/backend/courses/invite";
import type { NewClass } from "@/apps/syllabus-tracker/backend/courses/meetingTimes";
import { openAuth, type AuthMode } from "@/components/os/auth";

/**
 * A classmate's invite. The class waits on this device until the student is signed in, then the
 * desktop adds it (see usePendingClass), whether they sign up, sign in, or look around first.
 */
export function JoinClass({ invite, signedIn }: { invite: NewClass | null; signedIn: boolean }) {
  const router = useRouter();
  const code = invite?.code;
  useEffect(() => {
    if (!signedIn) countOnce("visit");
    if (code) countOnce("invite_view", { source: code });
  }, [signedIn, code]);
  if (!invite) return <section className="join-card" aria-labelledby="join-title">
    <h1 id="join-title">This link is missing its class</h1>
    <p>Ask your classmate to share it again from Courses, or open 4pointO and add your classes yourself.</p>
    <div className="join-actions"><Link className="button dark" href="/">Open 4pointO</Link></div>
  </section>;

  const keep = () => { try { localStorage.setItem(pendingClassKey, JSON.stringify(invite)); } catch { /* They can still add it in Courses. */ } };
  const account = (mode: AuthMode) => { keep(); openAuth(mode); };
  const desktop = () => { keep(); router.push("/"); };
  const when = inviteWhen(invite);
  return <section className="join-card" aria-labelledby="join-title">
    <p className="join-eyebrow">A classmate shared a class</p>
    <h1 id="join-title">{invite.code}</h1>
    {invite.title && <p className="join-name">{invite.title}</p>}
    {(invite.professor || when) && <ul className="join-facts">
      {invite.professor && <li>Prof. {professorName(invite.professor)}</li>}
      {when && <li>{when}</li>}
    </ul>}
    <p className="join-about">4pointO puts your SJSU classes, due dates, grades and professors on one desktop. It&apos;s free, and made by students in SJSU&apos;s Applied Software Engineering Club.</p>
    <div className="join-actions">
      {signedIn
        ? <button type="button" className="button dark" onClick={desktop}>Add {invite.code} to my classes</button>
        : <><button type="button" className="text-button" onClick={desktop}>Look around first</button><button type="button" className="button dark" onClick={() => account("sign-up")}>Sign up and add {invite.code}</button></>}
    </div>
    {!signedIn && <p className="join-note">Have an account? <button type="button" className="text-button" onClick={() => account("sign-in")}>Sign in</button> and {invite.code} is added to your classes.</p>}
  </section>;
}
