// @vitest-environment node
import { expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "@/proxy"
import robots from "@/app/robots"
import sitemap from "@/app/sitemap"
import { PUBLIC_ORIGIN, publicRobots } from "@/lib/site"

it.each(["production", "preview", "development"])("only indexes the production public pages in %s", environment => {
  vi.stubEnv("VERCEL_ENV", environment)
  expect(publicRobots()).toEqual({ index: environment === "production", follow: environment === "production" })
  for (const path of ["/", "/faq", "/reveal/dummy-token", "/unknown"]) {
    const headers = proxy(new NextRequest(`${PUBLIC_ORIGIN}${path}`)).headers
    expect(headers.get("x-robots-tag")).toBe(environment === "production" && ["/", "/faq"].includes(path) ? "index, follow" : "noindex, nofollow, noarchive")
    expect(headers.get("cache-control")).toBe("no-store")
    expect(headers.get("referrer-policy")).toBe("no-referrer")
  }
  if (environment === "production") {
    expect(sitemap().map(item => item.url)).toEqual([PUBLIC_ORIGIN, `${PUBLIC_ORIGIN}/faq`])
    expect(robots()).toMatchObject({ rules: { disallow: "/reveal/" }, sitemap: `${PUBLIC_ORIGIN}/sitemap.xml` })
  } else {
    expect(sitemap()).toEqual([])
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } })
  }
})
