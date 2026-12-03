import type { NextConfig } from "next";
import path from "path";

// Build-Time-Constants → werden zu Compile-Zeit ins JS-Bundle eingebettet.
// Auf Vercel setzt der Build-Step diese, lokal sind die Werte "local" / Boot-Zeit.
const BUILD_TIME = new Date().toISOString();
const COMMIT_SHA = process.env.VERCEL_GIT_COMMIT_SHA ?? "local";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/video/:token([0-9a-fA-F-]{36})",
          destination: "https://video-tool-web-theta.vercel.app/video/:token",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  serverExternalPackages: ['@napi-rs/canvas', 'sharp'],
  // Projekt-Root explizit setzen: im Elternordner liegt eine zweite
  // package-lock.json, sonst rät Turbopack den falschen Root.
  turbopack: {
    root: path.resolve(__dirname),
  },
  env: {
    NEXT_PUBLIC_BUILD_TIME: BUILD_TIME,
    NEXT_PUBLIC_COMMIT_SHA: COMMIT_SHA,
  },
};

export default nextConfig;
