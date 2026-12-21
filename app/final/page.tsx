import type { Metadata } from "next";
import { cardCopy, finalParams, readFinal } from "@/components/dashboard/finalShare";
import { FinalResultPage } from "@/components/FinalResultPage";
import { isLocalPreview } from "@/utils/preview";
import { siteOrigin } from "@/utils/siteOrigin";
import { getAuthUser } from "@/utils/supabase/server";

export async function generateMetadata({ searchParams }: PageProps<"/final">): Promise<Metadata> {
  const result = readFinal(await searchParams);
  const title = result ? cardCopy(result).message.replace(/\.$/, "") : "What do you need on your final?";
  const description = "Put in your grade and see what you need on yours. No account needed.";
  const image = `${await siteOrigin()}/final/image${result ? `?${finalParams(result)}` : ""}`;
  return {
    title: `${title} · 4pointO`, description,
    openGraph: { title, description, type: "website", siteName: "4pointO", images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Where a shared final result lands: the friend's number, then the visitor's own, no account needed. */
export default async function FinalPage({ searchParams }: PageProps<"/final">) {
  const result = readFinal(await searchParams);
  const user = isLocalPreview() ? null : await getAuthUser();
  return <main id="main-content" className="join-page"><FinalResultPage result={result} signedIn={Boolean(user)} /></main>;
}
