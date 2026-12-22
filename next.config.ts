import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// Dev only: proxies API and upload requests to the live backend so the browser only talks to localhost
const proxyTarget = process.env.DEV_API_PROXY_TARGET?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Dev only: open the panel from a phone or another PC on the local network (http://192.168.x.x:3000)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  images: {
    unoptimized: true,
  },
  // The tabs are labelled Video shoot and Model shoot; send the names people type to their pages
  async redirects() {
    return [
      { source: "/video-shoot", destination: "/ai-studio", permanent: false },
      { source: "/studio", destination: "/ai-studio", permanent: false },
    ];
  },
  async rewrites() {
    if (!proxyTarget) return [];
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/api/:path*", destination: `${proxyTarget}/api/:path*` },
        { source: "/public/:path*", destination: `${proxyTarget}/public/:path*` },
      ],
      fallback: [],
    };
  },
};

// Source maps upload only when SENTRY_AUTH_TOKEN is set (CI or the host); the release is the git SHA
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN, deleteSourcemapsAfterUpload: true },
});
