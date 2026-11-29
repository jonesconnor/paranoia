import "./globals.css"
import type { Metadata } from "next"
import type React from "react"

export const dynamic = "force-dynamic"
export const metadata: Metadata = {
  title: "ParaNoia — Passwords in transit",
  description: "A simple, encrypted, one-time handoff for passwords. Create a link, share it privately, and reveal once.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  icons: [{ rel: "icon", type: "image/svg+xml", url: "/favicon.svg" }],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
