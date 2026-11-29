// @vitest-environment node
import { expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "@/proxy"

it.each(["production", "development"])("sets private responses, per-request nonces, and environment-appropriate CSP in %s", (environment) => {
  vi.stubEnv("NODE_ENV", environment)
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test")
  const request = new NextRequest("https://paranoia.example.test/")
  const first = proxy(request)
  const second = proxy(request)
  const csp = first.headers.get("content-security-policy")!
  expect(csp).toContain("frame-ancestors 'none'")
  expect(csp).toContain("https://api.example.test")
  expect(csp.includes("'unsafe-eval'")).toBe(environment === "development")
  expect(csp).not.toBe(second.headers.get("content-security-policy"))
  expect(first.headers.get("cache-control")).toBe("no-store")
  expect(first.headers.get("referrer-policy")).toBe("no-referrer")
  expect(first.headers.get("x-frame-options")).toBe("DENY")
})
it("still sets a restrictive CSP before the API is configured", () => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "")
  expect(proxy(new NextRequest("https://paranoia.example.test/" )).headers.get("content-security-policy")).toContain("connect-src 'self'")
})
