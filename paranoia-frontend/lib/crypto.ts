/** v2: AES-256-GCM, a fresh 96-bit IV, and a random key per password. */
export type Envelope = { version: 2; iv: string; ciphertext: string }
const context = new TextEncoder().encode("paranoia:password:v2")
export const MAX_PASSWORD_BYTES = 4096

function encode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function encodeKey(bytes: Uint8Array): string {
  return encode(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
}

function decode(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
}

export function validateKey(key: string): void {
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw new Error("This link is incomplete. Ask the sender for the full link, including the part after #.")
  const raw = decode(key.replace(/-/g, "+").replace(/_/g, "/") + "=")
  if (raw.length !== 32 || encodeKey(raw) !== key) {
    throw new Error("This link contains an invalid decryption key. Ask the sender for a new link.")
  }
}

export async function encryptPassword(password: string): Promise<{ envelope: Envelope; key: string }> {
  const plaintext = new TextEncoder().encode(password)
  if (!plaintext.length || plaintext.length > MAX_PASSWORD_BYTES) throw new Error("Enter a password of 1–4,096 bytes.")
  if (!globalThis.crypto?.subtle) throw new Error("Encryption needs a secure connection. Open this page using HTTPS.")
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: context, tagLength: 128 }, key, plaintext)
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key))
  return {
    envelope: { version: 2, iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) },
    key: encodeKey(raw),
  }
}

export async function decryptPassword(envelope: Envelope, encodedKey: string): Promise<string> {
  validateKey(encodedKey)
  if (envelope.version !== 2 || typeof envelope.iv !== "string" || typeof envelope.ciphertext !== "string") throw new Error("Unsupported encrypted password format.")
  const iv = decode(envelope.iv)
  const ciphertext = decode(envelope.ciphertext)
  if (iv.length !== 12 || ciphertext.length < 17 || ciphertext.length > MAX_PASSWORD_BYTES + 16) throw new Error("Invalid encrypted password.")
  const raw = decode(encodedKey.replace(/-/g, "+").replace(/_/g, "/") + "=")
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"])
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: context, tagLength: 128 }, key, ciphertext)
  return new TextDecoder("utf-8", { fatal: true }).decode(plaintext)
}

export function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-=?"
  // Rejection sampling avoids modulo bias; require common legacy password classes.
  for (;;) {
    let password = ""
    while (password.length < 24) {
      const bytes = crypto.getRandomValues(new Uint8Array(48))
      for (const byte of bytes) {
        if (byte < 256 - (256 % alphabet.length) && password.length < 24) password += alphabet[byte % alphabet.length]
      }
    }
    if (/[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) return password
  }
}
