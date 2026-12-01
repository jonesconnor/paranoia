import type { Metadata } from "next"
import ShareSecret from "@/components/share-secret"
import { PUBLIC_ORIGIN, publicRobots } from "@/lib/site"

export const metadata: Metadata = {
  title: "ParaNoia — Secrets in transit",
  description: "Share a secret with an encrypted, expiring, one-time link. Encryption happens in your browser; reveal happens when the recipient chooses.",
  alternates: { canonical: PUBLIC_ORIGIN },
  robots: publicRobots(),
}

export default function HomePage() {
  return <ShareSecret />
}
