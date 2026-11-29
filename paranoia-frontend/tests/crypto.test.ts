// @vitest-environment node
import { describe, expect, it, vi } from "vitest"
import { encryptPassword, decryptPassword, generatePassword, validateKey } from "@/lib/crypto"

describe("authenticated password encryption", () => {
  it("preserves exact password bytes and creates independent keys and IVs", async () => {
    for (const password of [" ", "  do-not-trim  ", "密碼🔐\n!", "x".repeat(4096)]) {
      const a = await encryptPassword(password)
      const b = await encryptPassword(password)
      expect(await decryptPassword(a.envelope, a.key)).toBe(password)
      expect(a.key).not.toBe(b.key)
      expect(a.envelope.iv).not.toBe(b.envelope.iv)
    }
  })
  it("fails closed for tampering, wrong keys, versions and malformed payloads", async () => {
    const { envelope, key } = await encryptPassword("dummy password")
    const mutate = (value: string) => { const bytes = Buffer.from(value, "base64"); bytes[0] ^= 1; return bytes.toString("base64") }
    await expect(decryptPassword({ ...envelope, ciphertext: mutate(envelope.ciphertext) }, key)).rejects.toThrow()
    await expect(decryptPassword({ ...envelope, iv: mutate(envelope.iv) }, key)).rejects.toThrow()
    await expect(decryptPassword(envelope, (await encryptPassword("other")).key)).rejects.toThrow()
    await expect(decryptPassword({ ...envelope, version: 1 } as never, key)).rejects.toThrow()
    await expect(decryptPassword({ ...envelope, iv: "AA==" }, key)).rejects.toThrow()
    await expect(decryptPassword({ ...envelope, ciphertext: "AA==" }, key)).rejects.toThrow()
    await expect(decryptPassword({ ...envelope, ciphertext: Buffer.alloc(4113).toString("base64") }, key)).rejects.toThrow()
    for (const value of ["", "a".repeat(42), "!".repeat(43), "A".repeat(42) + "B"]) expect(() => validateKey(value)).toThrow()
  })
  it("rejects empty/oversized plaintext and unavailable secure browser crypto", async () => {
    await expect(encryptPassword("")).rejects.toThrow()
    await expect(encryptPassword("🔐".repeat(1025))).rejects.toThrow()
    vi.stubGlobal("crypto", {})
    await expect(encryptPassword("dummy")).rejects.toThrow("secure connection")
  })
  it("generates independent passwords satisfying legacy composition requirements", () => {
    const values = new Set<string>()
    for (let i = 0; i < 100; i++) {
      const value = generatePassword()
      expect(value).toHaveLength(24)
      for (const pattern of [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/]) expect(value).toMatch(pattern)
      values.add(value)
    }
    expect(values.size).toBe(100)
  })
})
