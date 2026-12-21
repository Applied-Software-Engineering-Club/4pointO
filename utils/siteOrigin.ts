import { headers } from "next/headers";

/** The live site's address, as printed where a link can't be tapped. */
export const siteHost = "4point-o.vercel.app";

/** Link previews need a full address for their image. */
export async function siteOrigin() {
  const all = await headers();
  const host = all.get("x-forwarded-host") ?? all.get("host") ?? siteHost;
  const protocol = all.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${protocol}://${host}`;
}
