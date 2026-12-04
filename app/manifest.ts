import type { MetadataRoute } from "next";
import { osApps } from "../components/os/apps";

/** The apps a long press on the home screen icon opens directly. */
const shortcutApps = ["courses", "grades", "degree", "professors"] as const;

/** What a phone or computer needs to install 4pointO as an app. Images come from scripts/make-app-images.mjs. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "4pointO",
    short_name: "4pointO",
    description: "Classes, grades, deadlines and degree planning for SJSU students.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Opening the app again brings back the window that's already open instead of a second one.
    launch_handler: { client_mode: ["focus-existing", "auto"] },
    background_color: "#f5f2eb",
    theme_color: "#f5f2eb",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: shortcutApps.map((id) => {
      const app = osApps.find((item) => item.id === id)!;
      return { name: app.label === "Profs" ? "Rate My Professor" : app.label, short_name: app.label, description: app.description, url: app.href!, icons: [{ src: `/icons/shortcut-${id}.png`, sizes: "96x96", type: "image/png" }] };
    }),
    screenshots: [
      { src: "/screenshots/desktop.jpg", sizes: "1280x800", type: "image/jpeg", form_factor: "wide", label: "The 4pointO desktop on a laptop" },
      { src: "/screenshots/phone.jpg", sizes: "824x1830", type: "image/jpeg", form_factor: "narrow", label: "The 4pointO desktop on a phone" },
    ],
  };
}
