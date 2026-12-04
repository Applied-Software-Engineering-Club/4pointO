import type { Metadata, Viewport } from "next";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import { NavBar } from "@/components/NavBar";
import { AppInstall } from "@/components/os/AppInstall";
import { BootSplash } from "@/components/os/BootSplash";
import { bootScript, installPromptScript } from "@/components/os/boot";
import { ConnectionNotice } from "@/components/os/ConnectionNotice";
import { Dock } from "@/components/os/Dock";
import { ScrollDirection } from "@/components/os/ScrollDirection";
import { SmoothScroll } from "@/components/os/SmoothScroll";
import { Wallpaper } from "@/components/os/Wallpaper";
import "./globals.css";
import "./phone.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "4pointO",
  applicationName: "4pointO",
  description: "Classes, grades, deadlines and degree planning for SJSU students.",
  // Added to an iPhone home screen, it opens full screen under its own name.
  appleWebApp: { capable: true, title: "4pointO", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

// Draw under the notch and home indicator; the dock and sheets pad themselves with the safe areas.
// The theme color is the daytime sky; the wallpaper keeps it in step with the sky after that.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f5f2eb" };

// The account-aware shell is rendered at request time, without requiring build-time keys.
export const dynamic = "force-dynamic";

export default function RootLayout({ children, floating }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // Lets Next jump instantly on navigation while in-page links still glide.
      data-scroll-behavior="smooth"
      className={`${jakarta.variable} ${lora.variable} h-full antialiased`}
      // The boot script marks a returning visit on <html> before React hydrates.
      suppressHydrationWarning
    >
      <head>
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
