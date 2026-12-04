import type { NextConfig } from "next";
import { PDF_REQUEST_MAX_BYTES } from "./utils/pdf/limits";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfjs-dist"],
  outputFileTracingIncludes: {
    "/api/parse-syllabus": ["./node_modules/pdfjs-dist/standard_fonts/**/*"],
    "/api/parse-transcript": ["./node_modules/pdfjs-dist/standard_fonts/**/*"],
  },
  experimental: {
    // Keep the proxy from buffering more than the PDF routes will accept.
    proxyClientMaxBodySize: PDF_REQUEST_MAX_BYTES,
    // When the connection drops, page changes and saves wait and go through once it's back,
    // instead of failing. Also powers the offline notice (useOffline from next/offline).
    useOffline: true,
  },
  async headers() {
    return [
      {
        // The service worker must never be served stale, or a fix to it would never reach anyone.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
