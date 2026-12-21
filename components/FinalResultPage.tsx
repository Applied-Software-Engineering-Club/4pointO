"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { asNeed, needLabel, needLine, neededOnFinal, typicalCutoffs } from "@/components/dashboard/finals";
import { cardCopy, type FinalResult } from "@/components/dashboard/finalShare";
import { openAuth } from "@/components/os/auth";
import { countOnce } from "@/utils/funnel/client";

/** A number typed into a field, or null while it's empty or out of range. */
function between(value: string, min: number, max: number) {
  const number = value.trim() ? Number(value) : NaN;
  return number >= min && number <= max ? number : null;
}

/** A friend's shared result, and a calculator for the visitor's own. What they type stays in the browser. */
export function FinalResultPage({ result, signedIn }: { result: FinalResult | null; signedIn: boolean }) {
  const [now, setNow] = useState("");
  const [weight, setWeight] = useState("");
  const [letter, setLetter] = useState(typicalCutoffs.some((cutoff) => cutoff.letter === result?.letter) ? result!.letter : "A");
  useEffect(() => { if (!signedIn) countOnce("visit"); }, [signedIn]);

  const grade = between(now, 0, 120); // Extra credit can put a grade over 100.
  const worth = between(weight, 1, 100);
  const need = grade === null || worth === null ? null : asNeed(neededOnFinal(grade, worth, typicalCutoffs.find((cutoff) => cutoff.letter === letter)!.min));
  const copy = result && cardCopy(result);
  const Ask = copy ? "h2" : "h1";
  return <section className="join-card final-card" aria-labelledby="final-title">
    {copy && <>
      <p className="join-eyebrow">What your friend needs on their final</p>
      <h1 id="final-title">{copy.big} <span>{copy.theirs}</span></h1>
    </>}
    <Ask id={copy ? undefined : "final-title"} className="final-ask">{copy ? "What do you need?" : "What do you need on your final?"}</Ask>
    <div className="final-fields">
      <label>Your grade now<span><input type="number" inputMode="decimal" min={0} max={120} step="any" placeholder="88" value={now} onChange={(event) => setNow(event.target.value)} />%</span></label>
      <label>The final is worth<span><input type="number" inputMode="decimal" min={1} max={100} step="any" placeholder="30" value={weight} onChange={(event) => setWeight(event.target.value)} />%</span></label>
      <label>Grade you want<span><select value={letter} onChange={(event) => setLetter(event.target.value)}>{typicalCutoffs.map((cutoff) => <option key={cutoff.letter}>{cutoff.letter}</option>)}</select></span></label>
    </div>
    <div className="finals-answer" aria-live="polite">{need !== null && <>
      <strong className={typeof need === "string" ? `is-${need}` : ""}>{needLabel(need)}</strong>
      <span>{needLine(need, letter)}</span>
    </>}</div>
    <p className="join-about">Uses the usual cutoffs, so check your syllabus. Your numbers stay in this browser.</p>
    <p className="join-about">4pointO works this out for all your SJSU classes, next to your week and what&apos;s due. It&apos;s free, and made by students in SJSU&apos;s Applied Software Engineering Club.</p>
    <div className="join-actions">
      {signedIn
        ? <Link className="button dark" href="/">Open 4pointO</Link>
        : <><Link className="text-button" href="/">Look around first</Link><button type="button" className="button dark" onClick={() => openAuth("sign-up")}>Sign up</button></>}
    </div>
  </section>;
}
