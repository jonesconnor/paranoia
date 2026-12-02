import { webcrypto } from "node:crypto"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import FaqPage from "@/app/faq/page"
import { DEMO_SECRET, SecretDemo } from "@/components/secret-demo"
import * as encryption from "@/lib/crypto"

let fetchRequest: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto)
  fetchRequest = vi.fn(() => { throw new Error("The demo must not call a backend") })
  vi.stubGlobal("fetch", fetchRequest)
})

async function start() {
  fireEvent.click(screen.getByRole("button", { name: "Encrypt example secret" }))
  await waitFor(() => expect(screen.getByRole("button", { name: "Reveal secret" })).toBeEnabled())
}

it("renders searchable questions and clearly identifies the fictional demo", () => {
  render(<FaqPage />)
  expect(screen.getByRole("heading", { name: "What would you like to know?" })).toBeInTheDocument()
  expect(screen.getByRole("heading", { name: "Can I share a private key, API key, or other sensitive text?" })).toBeInTheDocument()
  expect(screen.getByText(/4,096 UTF-8 bytes/)).toBeInTheDocument()
  expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument()
  expect(screen.getByText("Try a sample secret. This demo runs entirely in your browser.")).toBeInTheDocument()
  expect(screen.queryByText("View the database record")).not.toBeInTheDocument()
  expect(screen.queryByText("View the example link")).not.toBeInTheDocument()
  expect(fetchRequest).not.toHaveBeenCalled()
})

it("uses real encryption and deletes the stored row when the recipient reveals the secret", async () => {
  render(<SecretDemo />)
  await start()
  const saved = screen.getByTestId("demo-row").textContent!
  const row = JSON.parse(saved)
  expect(Object.keys(row).sort()).toEqual(["ciphertext", "expires_at", "iv", "token_hash"])
  expect(row.token_hash).toMatch(/^[a-f0-9]{64}$/)
  expect(saved).not.toContain(DEMO_SECRET)
  const link = screen.getByText(/^https:\/\/example\.invalid\/reveal\//).textContent!
  const parsed = new URL(link)
  expect(await encryption.decryptPassword({ version: 2, iv: row.iv, ciphertext: row.ciphertext }, parsed.hash.slice(1))).toBe(DEMO_SECRET)
  const token = parsed.pathname.split("/").at(-1)!
  const digest = await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
  expect(row.token_hash).toBe(Buffer.from(digest).toString("hex"))
  expect(screen.getByTestId("demo-row").textContent).toBe(saved)
  expect(screen.getByTestId("demo-recipient")).not.toHaveTextContent(DEMO_SECRET)
  fireEvent.click(screen.getByRole("button", { name: "Reveal secret" }))
  await waitFor(() => expect(screen.getByTestId("demo-recipient").textContent).toBe(DEMO_SECRET))
  expect(screen.getByTestId("demo-row")).toHaveTextContent("[]")
  expect(screen.getByRole("button", { name: "Revealed" })).toBeDisabled()
  fireEvent.click(screen.getByRole("button", { name: "Start over" }))
  expect(screen.getByTestId("demo-recipient")).not.toHaveTextContent(DEMO_SECRET)
  await start()
  expect(screen.getByTestId("demo-row").textContent).not.toBe(saved)
  expect(fetchRequest).not.toHaveBeenCalled()
})

it("demonstrates expiry blocking retrieval before cleanup deletes the row", async () => {
  render(<SecretDemo />)
  await start()
  fireEvent.click(screen.getByText("What if the link expires?"))
  fireEvent.click(screen.getByRole("button", { name: "Expire the link" }))
  expect(screen.getByRole("status")).toHaveTextContent("can no longer reveal")
  const row = JSON.parse(screen.getByTestId("demo-row").textContent!)
  expect(Date.parse(row.expires_at)).toBeLessThan(Date.now())
  expect(screen.getByRole("button", { name: "Reveal secret" })).toBeDisabled()
  fireEvent.click(screen.getByRole("button", { name: "Delete expired record" }))
  expect(screen.getByTestId("demo-row")).toHaveTextContent("[]")
  expect(screen.getByRole("status")).toHaveTextContent("expired record has been deleted")
  expect(fetchRequest).not.toHaveBeenCalled()
})

it("reports missing browser crypto without sending the sample anywhere", async () => {
  vi.stubGlobal("crypto", {})
  render(<SecretDemo />)
  fireEvent.click(screen.getByRole("button", { name: "Encrypt example secret" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("needs browser encryption")
  expect(screen.queryByTestId("demo-row")).not.toBeInTheDocument()
  expect(fetchRequest).not.toHaveBeenCalled()
})

it("keeps a consumed row deleted even if browser decryption fails", async () => {
  vi.spyOn(encryption, "decryptPassword").mockRejectedValueOnce(new Error("authentication failed"))
  render(<SecretDemo />)
  await start()
  fireEvent.click(screen.getByRole("button", { name: "Reveal secret" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("already been consumed")
  expect(screen.getByTestId("demo-row")).toHaveTextContent("[]")
  expect(screen.getByTestId("demo-recipient")).not.toHaveTextContent(DEMO_SECRET)
  expect(screen.getByRole("button", { name: "Reveal secret" })).toBeDisabled()
})
