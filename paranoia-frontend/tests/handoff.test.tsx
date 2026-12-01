import type { AnchorHTMLAttributes } from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import PasswordSharing from "@/app/page"
import RevealPassword from "@/app/reveal/[id]/page"
import { apiRequest } from "@/lib/api"
import { decryptPassword, encryptPassword, generatePassword } from "@/lib/crypto"

const route = vi.hoisted(() => ({ id: "A".repeat(43) }))
vi.mock("next/navigation", () => ({ useParams: () => route }))
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }))
vi.mock("@/lib/api", () => ({ apiRequest: vi.fn() }))
vi.mock("@/lib/crypto", async (original) => ({
  ...await original<typeof import("@/lib/crypto")>(),
  encryptPassword: vi.fn(), decryptPassword: vi.fn(), generatePassword: vi.fn(),
}))
const token = "A".repeat(43)
const key = "A".repeat(43)
const envelope = { version: 2 as const, iv: "AAAAAAAAAAAAAAAA", ciphertext: "encrypted-secret" }
const api = vi.mocked(apiRequest)
const encrypt = vi.mocked(encryptPassword)
const decrypt = vi.mocked(decryptPassword)
let writeText: ReturnType<typeof vi.fn>

beforeEach(() => {
  route.id = token
  window.history.replaceState(null, "", "/")
  api.mockReset().mockResolvedValue({ id: token, expires_at: "2030-01-01T12:00:00Z" })
  encrypt.mockReset().mockResolvedValue({ envelope, key })
  decrypt.mockReset().mockResolvedValue("Dummy-only!A9")
  vi.mocked(generatePassword).mockReset().mockReturnValue("Generated-dummy!A9")
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
})
async function click(name: string) {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })) })
}
function enter(value = "Dummy-only!A9") {
  fireEvent.change(screen.getByLabelText("Secret", { exact: true }), { target: { value } })
}
function recipient() {
  window.history.replaceState(null, "", `/reveal/${token}#${key}`)
  return render(<RevealPassword />)
}

it("creates only after explicit submission, sends ciphertext/expiry, and removes the input", async () => {
  render(<PasswordSharing />)
  expect(screen.getByRole("button", { name: "Create secure link" })).toBeDisabled()
  expect(api).not.toHaveBeenCalled()
  enter("  preserve-me  ")
  await click("Show secret")
  expect(screen.getByLabelText("Secret", { exact: true }).tagName).toBe("TEXTAREA")
  await click("Hide secret")
  fireEvent.change(screen.getByLabelText("Link expires after"), { target: { value: "900" } })
  await click("Create secure link")
  expect(encrypt).toHaveBeenCalledWith("  preserve-me  ")
  expect(api).toHaveBeenCalledWith("/v2/shares", { ...envelope, expires_in: 900 })
  expect(screen.queryByLabelText("Secret", { exact: true })).not.toBeInTheDocument()
  expect(screen.getByLabelText("Your one-time link")).toHaveValue(`${window.location.origin}/reveal/${token}#${key}`)
  // There are two copy controls: use the full-width action.
  await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: "Copy sharing link" })[1]) })
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/reveal/${token}#${key}`)
  expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument()
  await click("Share another secret")
  expect(screen.getByLabelText("Secret", { exact: true })).toHaveValue("")
})
it("generates secrets, enforces byte limits, and handles unavailable generation", async () => {
  render(<PasswordSharing />)
  await click("Generate")
  expect(screen.getByLabelText("Secret", { exact: true })).toHaveValue("Generated-dummy!A9")
  enter("🔐".repeat(1025))
  expect(screen.getByRole("alert")).toHaveTextContent("4,096 bytes")
  expect(screen.getByRole("button", { name: "Create secure link" })).toBeDisabled()
  vi.mocked(generatePassword).mockImplementation(() => { throw new Error("unavailable") })
  await click("Generate")
  expect(screen.getByText(/generation needs a secure HTTPS/)).toBeInTheDocument()
  expect(api).not.toHaveBeenCalled()
})
it("preserves a pasted multiline secret while masked and sends its exact contents", async () => {
  render(<PasswordSharing />)
  const sample = "  -----BEGIN DEMO KEY-----\nline one\nline two\n-----END DEMO KEY-----  "
  const field = screen.getByLabelText("Secret", { exact: true })
  fireEvent.paste(field, { clipboardData: { getData: () => sample } })
  expect(screen.getByLabelText("Secret", { exact: true })).toHaveAttribute("type", "password")
  expect(screen.getByLabelText("Secret", { exact: true })).toHaveAttribute("readonly")
  await click("Show secret")
  expect(screen.getByLabelText("Secret", { exact: true })).toHaveValue(sample)
  await click("Hide secret")
  await click("Create secure link")
  expect(encrypt).toHaveBeenCalledWith(sample)
})
it("preserves edits made in the multiline secret field", async () => {
  render(<PasswordSharing />)
  await click("Show secret")
  const edited = "  first line\nupdated second line\n"
  fireEvent.change(screen.getByLabelText("Secret", { exact: true }), { target: { value: edited } })
  await click("Hide secret")
  await click("Create secure link")
  expect(encrypt).toHaveBeenCalledWith(edited)
})
it("reveals multiline secrets without stripping formatting and copies their exact contents", async () => {
  const sample = "demo-line-one\ndemo-line-two\n"
  decrypt.mockResolvedValue(sample)
  recipient()
  api.mockResolvedValue(envelope)
  await click("Reveal secret")
  expect(screen.getByLabelText("Revealed secret")).toHaveValue(sample)
  await click("Hide secret")
  await click("Copy secret")
  expect(writeText).toHaveBeenCalledWith(sample)
})
it.each(["api", "encryption", "invalid-response"])("shows creation failures without issuing a false successful link: %s", async (failure) => {
  render(<PasswordSharing />)
  enter()
  if (failure === "api") api.mockRejectedValue(new Error("Service unavailable"))
  if (failure === "encryption") encrypt.mockRejectedValue("unexpected failure")
  if (failure === "invalid-response") api.mockResolvedValue({ id: "invalid", expires_at: "invalid" })
  await click("Create secure link")
  expect(screen.getByRole("alert")).toBeInTheDocument()
  expect(screen.queryByLabelText("Your one-time link")).not.toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Create secure link" })).toBeEnabled()
})
it("provides manual link copying when the clipboard is unavailable", async () => {
  writeText.mockRejectedValue(new Error("clipboard unavailable"))
  const select = vi.spyOn(HTMLInputElement.prototype, "select")
  render(<PasswordSharing />)
  enter()
  await click("Create secure link")
  fireEvent.focus(screen.getByLabelText("Your one-time link"))
  await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: "Copy sharing link" })[0]) })
  expect(select).toHaveBeenCalled()
  expect(screen.getByRole("alert")).toHaveTextContent("Copy the selected link manually")
})
it("prevents duplicate creation while a request is pending", async () => {
  let complete!: (value: unknown) => void
  api.mockReturnValue(new Promise(resolve => { complete = resolve }))
  render(<PasswordSharing />)
  enter()
  await click("Create secure link")
  expect(screen.getByRole("button", { name: /Encrypting and creating/ })).toBeDisabled()
  expect(api).toHaveBeenCalledTimes(1)
  await act(async () => { complete({ id: token, expires_at: "2030-01-01T12:00:00Z" }) })
})
it("does not consume on arrival, scrubs the fragment, then reveals/copies/clears deliberately", async () => {
  recipient()
  expect(window.location.hash).toBe("")
  expect(api).not.toHaveBeenCalled()
  api.mockResolvedValue(envelope)
  await click("Reveal secret")
  expect(api).toHaveBeenCalledTimes(1)
  expect(api).toHaveBeenCalledWith(`/v2/shares/${token}/consume`)
  expect(decrypt).toHaveBeenCalledWith(envelope, key)
  expect(screen.getByLabelText("Revealed secret")).toHaveValue("Dummy-only!A9")
  await click("Hide secret")
  expect(screen.getByLabelText("Revealed secret")).toHaveAttribute("type", "password")
  await click("Show secret")
  await click("Copy secret")
  expect(writeText).toHaveBeenCalledWith("Dummy-only!A9")
  await click("Clear this view now")
  expect(screen.queryByLabelText("Revealed secret")).not.toBeInTheDocument()
  expect(screen.getByRole("heading", { name: "Secret cleared from this view." })).toBeInTheDocument()
})
it("clears the revealed secret automatically after one minute", async () => {
  vi.useFakeTimers()
  recipient()
  api.mockResolvedValue(envelope)
  await click("Reveal secret")
  await act(async () => { vi.advanceTimersByTime(60000) })
  expect(screen.queryByLabelText("Revealed secret")).not.toBeInTheDocument()
})
it("clears on pagehide and supports manual secret copying", async () => {
  recipient()
  api.mockResolvedValue(envelope)
  await click("Reveal secret")
  writeText.mockRejectedValue(new Error("clipboard unavailable"))
  const select = vi.spyOn(HTMLTextAreaElement.prototype, "select")
  await click("Copy secret")
  expect(select).toHaveBeenCalled()
  expect(screen.getByRole("alert")).toHaveTextContent("Copy the selected secret manually")
  act(() => window.dispatchEvent(new Event("pagehide")))
  expect(screen.queryByLabelText("Revealed secret")).not.toBeInTheDocument()
})
it.each(["missing-key", "invalid-id"])("rejects invalid links without any API claim: %s", (failure) => {
  if (failure === "invalid-id") route.id = "legacy-uuid"
  window.history.replaceState(null, "", `/reveal/${route.id}`)
  render(<RevealPassword />)
  expect(screen.getByRole("alert")).toBeInTheDocument()
  expect(api).not.toHaveBeenCalled()
})
it.each(["unavailable", "tampered"])("fails closed on unavailable or unauthentic content: %s", async (failure) => {
  recipient()
  if (failure === "unavailable") api.mockRejectedValue(new Error("Link already consumed"))
  else { api.mockResolvedValue(envelope); decrypt.mockRejectedValue(new Error("authentication failure")) }
  await click("Reveal secret")
  expect(screen.getByRole("alert")).toHaveTextContent(failure === "unavailable" ? "already consumed" : "could not be authenticated")
  expect(screen.queryByLabelText("Revealed secret")).not.toBeInTheDocument()
  expect(screen.queryByRole("button", { name: "Reveal secret" })).not.toBeInTheDocument()
})
it("handles same-document link reopening without an automatic consume", async () => {
  recipient()
  api.mockResolvedValue(envelope)
  await click("Reveal secret")
  act(() => {
    window.history.replaceState(null, "", `/reveal/${token}#${key}`)
    window.dispatchEvent(new Event("hashchange"))
  })
  expect(window.location.hash).toBe("")
  expect(screen.queryByLabelText("Revealed secret")).not.toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Reveal secret" })).toBeEnabled()
  expect(api).toHaveBeenCalledTimes(1)
})
it("does not display a late response after navigating to a different handoff", async () => {
  let complete!: (value: unknown) => void
  api.mockReturnValue(new Promise(resolve => { complete = resolve }))
  const view = recipient()
  await click("Reveal secret")
  expect(screen.getByRole("button", { name: /Retrieving and decrypting/ })).toBeDisabled()
  route.id = "B".repeat(43)
  window.history.replaceState(null, "", `/reveal/${route.id}#${key}`)
  view.rerender(<RevealPassword />)
  await act(async () => { complete(envelope) })
  expect(screen.queryByLabelText("Revealed secret")).not.toBeInTheDocument()
})
