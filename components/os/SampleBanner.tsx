"use client";
import { openAuth } from "./auth";

/** Above anything showing the sample student to a visitor: what this is, and the way to make it theirs. */
export function SampleBanner() {
  return <div className="sample-banner" role="note"><p><strong>This is a sample</strong><span aria-hidden="true"> · </span><span>Sign up to make it yours</span></p><button type="button" className="button dark" onClick={() => openAuth("sign-up")}>Sign up</button></div>;
}
