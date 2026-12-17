import type { Metadata } from "next";
import { headers } from "next/headers";
import { classInviteParams, readInvite } from "@/apps/syllabus-tracker/backend/courses/invite";
import { JoinClass } from "@/components/JoinClass";
import { isLocalPreview } from "@/utils/preview";
import { getAuthUser } from "@/utils/supabase/server";

/** Link previews need a full address for their image. */
async function origin() {
  const all = await headers();
  const host = all.get("x-forwarded-host") ?? all.get("host") ?? "4point-o.vercel.app";
  const protocol = all.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function generateMetadata({ searchParams }: PageProps<"/join">): Promise<Metadata> {
  const invite = readInvite(await searchParams);
  if (!invite) return { title: "Join 4pointO" };
  const title = `${invite.code}${invite.title ? ` · ${invite.title}` : ""} on 4pointO`;
  const description = `A classmate shared ${invite.code}. Add it to 4pointO to see your week, what's due, and what you need on the final.`;
  const image = `${await origin()}/join/image?${classInviteParams(invite)}`;
  return {
    title, description,
    openGraph: { title, description, type: "website", siteName: "4pointO", images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Where a classmate's invite link lands: the class, what 4pointO is, and one step to add it. */
export default async function JoinPage({ searchParams }: PageProps<"/join">) {
  const invite = readInvite(await searchParams);
  const user = isLocalPreview() ? null : await getAuthUser();
  return <main id="main-content" className="join-page"><JoinClass invite={invite} signedIn={Boolean(user)} /></main>;
}
