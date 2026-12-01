import type { MetadataRoute } from "next"
import { PUBLIC_ORIGIN } from "@/lib/site"

export default function sitemap(): MetadataRoute.Sitemap {
  return process.env.VERCEL_ENV === "production"
    ? [{ url: PUBLIC_ORIGIN }, { url: `${PUBLIC_ORIGIN}/faq` }]
    : []
}
