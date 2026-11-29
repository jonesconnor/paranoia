import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"
import RootLayout, { metadata } from "@/app/layout"

it("keeps handoff pages non-indexable and suppresses referrers", () => {
  expect(metadata.robots).toEqual({ index: false, follow: false })
  expect(metadata.referrer).toBe("no-referrer")
  expect(renderToStaticMarkup(<RootLayout><main>Dummy page</main></RootLayout>)).toContain('<html lang="en"><head></head><body><main>Dummy page</main></body></html>')
})
