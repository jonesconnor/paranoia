"use client"

import { useRef, useState } from "react"
import { Check, ChevronDown, Clock3, Copy, Link2, LockKeyhole, RefreshCw, ShieldCheck, Sparkles } from "lucide-react"
import { SecretField } from "@/components/secret-field"
import { encryptPassword, generatePassword, MAX_PASSWORD_BYTES } from "@/lib/crypto"
import { apiRequest } from "@/lib/api"

const countFormat = new Intl.NumberFormat("en")

export default function ShareSecret() {
  const [secret, setSecret] = useState("")
  const [visible, setVisible] = useState(false)
  const [expiry, setExpiry] = useState("3600")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<{ url: string; expires: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const sending = useRef(false)
  const linkInput = useRef<HTMLInputElement>(null)
  const bytes = new TextEncoder().encode(secret).length
  const characters = Array.from(secret).length
  const tooLarge = bytes > MAX_PASSWORD_BYTES

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (sending.current || !bytes || tooLarge) return
    sending.current = true
    setBusy(true)
    setError("")
    try {
      const { envelope, key } = await encryptPassword(secret)
      const data = await apiRequest("/v2/shares", { ...envelope, expires_in: Number(expiry) })
      if (!/^[A-Za-z0-9_-]{43}$/.test(data.id) || !Number.isFinite(Date.parse(data.expires_at))) throw new Error("The service returned an invalid link. Please contact the administrator.")
      setResult({ url: `${window.location.origin}/reveal/${data.id}#${key}`, expires: data.expires_at })
      setSecret("")
      setVisible(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create a sharing link.")
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  async function copy() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.url)
      setCopied(true)
      setError("")
    } catch {
      setCopied(false)
      linkInput.current?.focus()
      linkInput.current?.select()
      setError("Automatic copying is unavailable. Copy the selected link manually.")
    }
  }

  function fillPassword() {
    try {
      setSecret(generatePassword())
      setError("")
    } catch {
      setError("Secret generation needs a secure HTTPS connection.")
    }
  }

  function reset() {
    setResult(null)
    setCopied(false)
    setError("")
  }

  return (
    <section className="handoff-card create-card" aria-labelledby="card-title">
      <div className="card-top">
        <h2 id="card-title">
          <Link2 size={18} aria-hidden="true" />
          {result ? "Your one-time link is ready" : "Create a secret link"}
        </h2>
        <span className="pill"><LockKeyhole size={12} /> Single use</span>
      </div>
      {result ? (
        <div className="card-body">
          <p className="notice" id="link-help">
            Anyone with the complete link can reveal the secret before it expires or is used.
            Share it privately with the intended recipient.
          </p>
          <label htmlFor="sharing-link">Your one-time link</label>
          <div className="link-field">
            <input
              id="sharing-link"
              ref={linkInput}
              value={result.url}
              aria-describedby="link-help"
              readOnly
              autoComplete="off"
              spellCheck={false}
              onFocus={event => event.currentTarget.select()}
            />
          </div>
          <button type="button" className="primary-button" onClick={copy}>
            {copied ? <Check size={17} /> : <Copy size={17} />}
            {copied ? "Link copied" : "Copy sharing link"}
          </button>
          <p className="expiry-note">
            <Clock3 size={15} />
            <span>Available until {new Date(result.expires).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} or the first reveal.</span>
          </p>
          <button className="text-button reset-button" type="button" onClick={reset}>
            <RefreshCw size={15} /> Create another secret
          </button>
        </div>
      ) : (
        <form className="card-body" onSubmit={create}>
          <div className="field-label">
            <label htmlFor="secret">Enter your secret</label>
            <button type="button" disabled={busy} className="text-button" onClick={fillPassword}>
              <Sparkles size={14} /> Generate password
            </button>
          </div>
          <SecretField
            id="secret"
            value={secret}
            visible={visible}
            onToggle={() => setVisible(!visible)}
            onChange={setSecret}
            disabled={busy}
            invalid={tooLarge}
            describedBy={tooLarge ? "secret-count secret-size-error" : "secret-count"}
          />
          <p className="field-hint secret-count" id="secret-count">
            {countFormat.format(characters)} {characters === 1 ? "character" : "characters"} · {countFormat.format(bytes)} of {countFormat.format(MAX_PASSWORD_BYTES)} bytes
          </p>
          {tooLarge && <p className="error" id="secret-size-error" role="alert">Keep the secret within {countFormat.format(MAX_PASSWORD_BYTES)} bytes.</p>}
          <div className="expiry-field">
            <label htmlFor="expiry">Link expiry</label>
            <div className="select-wrap">
              <Clock3 size={16} />
              <select id="expiry" value={expiry} onChange={event => setExpiry(event.target.value)} disabled={busy}>
                <option value="900">15 minutes</option>
                <option value="3600">1 hour</option>
                <option value="86400">24 hours</option>
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
          <div className="single-use-note">
            <ShieldCheck size={20} />
            <div>
              <strong>One reveal. Then the link stops working.</strong>
              <p>The recipient chooses when to reveal it before the link expires.</p>
            </div>
          </div>
          <button className="primary-button" type="submit" disabled={!bytes || tooLarge || busy}>
            <LockKeyhole size={17} />
            {busy ? "Encrypting and creating link…" : "Create one-time link"}
          </button>
          <p className="form-footnote">Encrypted before leaving your browser. <a href="#demo">Try an example</a></p>
        </form>
      )}
      {error && <p className="error card-error" role="alert">{error}</p>}
      <span className="sr-only" role="status">
        {copied ? "Sharing link copied to clipboard." : result ? "Your one-time link is ready to copy." : ""}
      </span>
    </section>
  )
}
