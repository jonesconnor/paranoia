// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest"
import { apiRequest } from "@/lib/api"

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test/"))

it("posts envelopes without cookies, referrers or cache and returns the response", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "example" }), { status: 201 }))
  vi.stubGlobal("fetch", fetcher)
  expect(await apiRequest("/v2/shares", { ciphertext: "encrypted" })).toEqual({ id: "example" })
  expect(fetcher).toHaveBeenCalledWith("https://api.example.test/v2/shares", expect.objectContaining({ method: "POST", cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", body: '{"ciphertext":"encrypted"}' }))
})
it.each([404, 429, 500])("explains API errors without echoing response material (%i)", async (status) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("sensitive-response", { status })))
  await expect(apiRequest("/consume")).rejects.not.toThrow("sensitive-response")
})
it("does not retry a consume request after an ambiguous network failure", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("network failure"))
  vi.stubGlobal("fetch", fetcher)
  await expect(apiRequest("/consume")).rejects.toThrow("may already have been consumed")
  expect(fetcher).toHaveBeenCalledTimes(1)
})
it("requires configured service before attempting any network request", async () => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "")
  const fetcher = vi.fn()
  vi.stubGlobal("fetch", fetcher)
  await expect(apiRequest("/consume")).rejects.toThrow("not configured")
  expect(fetcher).not.toHaveBeenCalled()
})
