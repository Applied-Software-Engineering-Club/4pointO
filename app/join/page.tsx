import type { Metadata } from "next";
import { classInviteParams, readInvite } from "@/apps/syllabus-tracker/backend/courses/invite";
import { JoinClass } from "@/components/JoinClass";
import { isLocalPreview } from "@/utils/preview";
import { siteOrigin } from "@/utils/siteOrigin";
import { getAuthUser } from "@/utils/supabase/server";

export async function generateMetadata({ searchParams }: PageProps<"/join">): Promise<Metadata> {
  const invite = readInvite(await searchParams);
  if (!invite) return { title: "Join 4pointO" };
  const title = `${invite.code}${invite.title ? ` · ${invite.title}` : ""} on 4pointO`;
  const description = `A classmate shared ${invite.code}. Add it to 4pointO to see your week, what's due, and what you need on the final.`;
  const image = `${await siteOrigin()}/join/image?${classInviteParams(invite)}`;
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
