import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/watch", "/parent"],
        disallow: ["/api/", "/admin"],
      },
    ],
    sitemap: "https://www.childly.in/sitemap.xml",
    host: "https://www.childly.in",
  };
}
