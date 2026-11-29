// @vitest-environment node
import { expect, it, vi } from "vitest"

it.each(["http://api.example.test", "https://user:password@api.example.test", "https://api.example.test/?secret=value", "https://api.example.test/#key"])("rejects unsafe API configuration: %s", async (base) => {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", base)
  await expect(import("@/next.config")).rejects.toThrow()
})
it.each(["https://api.example.test", "http://localhost:8000", "http://127.0.0.1:8000", ""])("permits HTTPS or local development and sets production HSTS: %s", async (base) => {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", base)
  vi.stubEnv("NODE_ENV", "production")
  const { default: config } = await import("@/next.config")
  expect(config.poweredByHeader).toBe(false)
  expect(await config.headers!()).toEqual([{ source: "/(.*)", headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] }])
  vi.stubEnv("NODE_ENV", "development")
  expect(await config.headers!()).toEqual([])
})
