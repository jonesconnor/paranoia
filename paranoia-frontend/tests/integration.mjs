// Run against an isolated, empty API instance, never the production database.
import { test } from "node:test"
import assert from "node:assert/strict"
import { encryptPassword, decryptPassword } from "../lib/crypto.ts"
const base = process.env.TEST_API_URL ?? "http://localhost:8000"

test("Web Crypto → API → explicit claim → decrypt → replay rejection", async () => {
  const password = " Test-only!密碼🔐 "
  const { envelope, key } = await encryptPassword(password)
  const created = await fetch(`${base}/v2/shares`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...envelope, expires_in: 900 }) })
  assert.equal(created.status, 201)
  const { id } = await created.json()
  const path = `${base}/v2/shares/${id}/consume`
  assert.equal((await fetch(path)).status, 405)
  const response = await fetch(path, { method: "POST" })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get("cache-control"), "no-store")
  assert.equal(await decryptPassword(await response.json(), key), password)
  assert.equal((await fetch(path, { method: "POST" })).status, 404)
})
