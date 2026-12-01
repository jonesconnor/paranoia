import type { MetadataRoute } from "next"
import { PUBLIC_ORIGIN } from "@/lib/site"

export default function robots(): MetadataRoute.Robots {
  return process.env.VERCEL_ENV === "production"
    ? { rules: { userAgent: "*", allow: ["/", "/faq"], disallow: "/reveal/" }, sitemap: `${PUBLIC_ORIGIN}/sitemap.xml` }
    : { rules: { userAgent: "*", disallow: "/" } }
}
