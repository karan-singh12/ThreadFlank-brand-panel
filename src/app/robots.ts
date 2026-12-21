import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// App pages use a noindex meta tag, so they must stay crawlable for it to be seen
// Only non-page endpoints are blocked
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/embed/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
