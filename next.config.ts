import type { NextConfig } from "next";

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
      // After the filesystem, so this app's own /api/* routes still win over the proxy
      afterFiles: [
        { source: "/api/:path*", destination: `${proxyTarget}/api/:path*` },
        { source: "/public/:path*", destination: `${proxyTarget}/public/:path*` },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
