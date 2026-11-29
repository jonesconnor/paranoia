import { test } from "node:test"
import assert from "node:assert/strict"
import { encryptPassword, decryptPassword, generatePassword, validateKey } from "../lib/crypto.ts"

test("round trips exact password bytes, including whitespace and Unicode", async () => {
  for (const password of [" ", "  do-not-trim  ", "密碼🔐\n!", "x".repeat(4096)]) {
    const { envelope, key } = await encryptPassword(password)
    assert.equal(await decryptPassword(envelope, key), password)
    assert.equal(envelope.version, 2)
    assert.equal(Buffer.from(envelope.iv, "base64").length, 12)
    assert.equal(Buffer.from(key, "base64url").length, 32)
  }
})

test("every handoff has an independent key, IV and ciphertext", async () => {
  const a = await encryptPassword("same password")
  const b = await encryptPassword("same password")
  assert.notEqual(a.key, b.key)
  assert.notEqual(a.envelope.iv, b.envelope.iv)
  assert.notEqual(a.envelope.ciphertext, b.envelope.ciphertext)
})

test("GCM rejects tampered ciphertext, IV, wrong key and wrong protocol context", async () => {
  const { envelope, key } = await encryptPassword("an example password")
  const mutate = (value) => { const bytes = Buffer.from(value, "base64"); bytes[0] ^= 1; return bytes.toString("base64") }
  await assert.rejects(decryptPassword({ ...envelope, ciphertext: mutate(envelope.ciphertext) }, key))
  await assert.rejects(decryptPassword({ ...envelope, iv: mutate(envelope.iv) }, key))
  await assert.rejects(decryptPassword(envelope, (await encryptPassword("other")).key))
  await assert.rejects(decryptPassword({ ...envelope, version: 1 }, key))
  const raw = await crypto.subtle.importKey("raw", Buffer.from(key, "base64url"), "AES-GCM", false, ["encrypt"])
  const wrongContext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: Buffer.from(envelope.iv, "base64"), additionalData: new TextEncoder().encode("other-protocol") }, raw, new TextEncoder().encode("password"))
  await assert.rejects(decryptPassword({ ...envelope, ciphertext: Buffer.from(wrongContext).toString("base64") }, key))
})

test("bounds use UTF-8 bytes, and incomplete or noncanonical keys are rejected", async () => {
  await assert.rejects(encryptPassword(""))
  await assert.rejects(encryptPassword("🔐".repeat(1025)))
  for (const key of ["", "a".repeat(42), "!".repeat(43), "A".repeat(42) + "B"]) assert.throws(() => validateKey(key))
})

test("generated passwords satisfy common legacy composition constraints", () => {
  const passwords = new Set()
  for (let i = 0; i < 100; i++) {
    const password = generatePassword()
    assert.equal(password.length, 24)
    assert.match(password, /[A-Z]/)
    assert.match(password, /[a-z]/)
    assert.match(password, /[0-9]/)
    assert.match(password, /[^A-Za-z0-9]/)
    passwords.add(password)
  }
  assert.equal(passwords.size, 100)
})
