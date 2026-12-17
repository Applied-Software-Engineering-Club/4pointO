import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Newsreader } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import { NavBar } from "@/components/NavBar";
import { AppInstall } from "@/components/os/AppInstall";
import { BootSplash } from "@/components/os/BootSplash";
import { bootScript, installPromptScript } from "@/components/os/boot";
import { statusBarStyleAt } from "@/components/os/daypart";
import { ConnectionNotice } from "@/components/os/ConnectionNotice";
import { Dock } from "@/components/os/Dock";
import { ScrollDirection } from "@/components/os/ScrollDirection";
import { SmoothScroll } from "@/components/os/SmoothScroll";
import { Wallpaper } from "@/components/os/Wallpaper";
import "./globals.css";
import "./phone.css";

// One face for everything you read and tap; a book face only for page titles and the daily sentence.
const ui = IBM_Plex_Sans({
  variable: "--font-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const display = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "4pointO",
  applicationName: "4pointO",
  description: "Classes, grades, deadlines and degree planning for SJSU students.",
  formatDetection: { telephone: false },
};

// Draw under the notch and home indicator; the dock and sheets pad themselves with the safe areas.
// The status bar's theme color is added by the boot script, in the sky's color (see daypart.ts).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// The account-aware shell is rendered at request time, without requiring build-time keys.
export const dynamic = "force-dynamic";

export default function RootLayout({ children, floating }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // Lets Next jump instantly on navigation while in-page links still glide.
      data-scroll-behavior="smooth"
      className={`${ui.variable} ${display.variable} h-full antialiased`}
      // The boot script marks a returning visit on <html> before React hydrates.
      suppressHydrationWarning
    >
      <head>
        {/* Added to an iPhone home screen, it opens full screen under its own name. These are written
            here rather than as appleWebApp metadata, which always adds a "default" status bar. The
            status bar follows the time on campus (see statusBarStyleAt). */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="4pointO" />
        <meta name="apple-mobile-web-app-status-bar-style" content={statusBarStyleAt()} />
        <script dangerouslySetInnerHTML={{ __html: installPromptScript }} />
        <Script id="4pointo-boot" strategy="beforeInteractive">{bootScript}</Script>
      </head>
      <body className="os-body flex min-h-full flex-col font-sans">
        <Wallpaper />
        <BootSplash />
        <a className="skip-link" href="#workspace-content">Skip to content</a>
        <NavBar />
        <div id="workspace-content" className="workspace-content">{children}</div>
        {floating}
        <Suspense fallback={null}><Dock /></Suspense>
        <AppInstall />
        <ConnectionNotice />
        <SmoothScroll />
        <ScrollDirection />
      </body>
    </html>
  );
}
