import type { NextConfig } from "next"

if (process.env.NEXT_PUBLIC_API_BASE_URL) {
  const url = new URL(process.env.NEXT_PUBLIC_API_BASE_URL)
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error("The password API must use HTTPS (except on localhost).")
  }
  if (url.username || url.password || url.search || url.hash) throw new Error("Invalid password API URL.")
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  async headers() {
    return process.env.NODE_ENV === "production" ? [{ source: "/(.*)", headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] }] : []
  },
}
export default nextConfig
