"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { countOnce } from "@/utils/funnel/client";
import { openAuth } from "./auth";

/** Above anything showing the sample student to a visitor: what this is, and the way to make it theirs. */
export function SampleBanner() {
  // A visitor who opens a tool (not just the desktop) has looked around the sample.
  const pathname = usePathname();
  useEffect(() => { if (pathname !== "/") countOnce("sample"); }, [pathname]);
  return <div className="sample-banner" role="note"><p><strong>This is a sample</strong><span aria-hidden="true"> · </span><span>Sign up to make it yours</span></p><button type="button" className="button dark" onClick={() => openAuth("sign-up")}>Sign up</button></div>;
}
