import type { Metadata } from "next"

export const PUBLIC_ORIGIN = "https://ultraparanoia.vercel.app"
export const SOURCE_URL = "https://github.com/jonesconnor/paranoia"

export function publicRobots(): Metadata["robots"] {
  const production = process.env.VERCEL_ENV === "production"
  return { index: production, follow: production }
}
