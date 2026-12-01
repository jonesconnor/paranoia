"use client"

import { useRef, useState } from "react"
import { Check, CheckCheck, ChevronDown, Clock3, Copy, Link2, LockKeyhole, RefreshCw, ShieldCheck, Sparkles } from "lucide-react"
import { SecretField } from "@/components/secret-field"
import { AppShell } from "@/components/app-shell"
import { encryptPassword, generatePassword, MAX_PASSWORD_BYTES } from "@/lib/crypto"
import { apiRequest } from "@/lib/api"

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

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (sending.current || !bytes || bytes > MAX_PASSWORD_BYTES) return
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
    try {
      await navigator.clipboard.writeText(result!.url)
      setCopied(true)
    } catch {
      linkInput.current?.select()
      setError("Automatic copying is unavailable. Copy the selected link manually.")
    }
  }

  return <AppShell>
    <section className="intro"><div className="eyebrow"><span /> LESS EXPOSURE. BETTER HANDOFFS.</div><h1>A safe handoff.</h1><p>Send a secret without leaving it in the conversation.</p></section>
    <div className="workspace">
      <section className="handoff-card" aria-labelledby="card-title">
        <div className="card-top"><span><Link2 size={18} /> {result ? "Ready to share" : "Create a secret link"}</span><span className="pill"><LockKeyhole size={12} /> Single use</span></div>
        {result ? <div className="card-body success-body">
          <div className="success-icon"><CheckCheck size={28} /></div><h2 id="card-title">Your secret is ready to go.</h2><p className="muted">Only the encrypted secret was sent to the server. The decryption key stays in your link.</p>
          <label htmlFor="sharing-link">Your one-time link</label><div className="link-field"><input id="sharing-link" ref={linkInput} value={result.url} readOnly autoComplete="off" spellCheck={false} onFocus={e => e.target.select()} /><button type="button" className="icon-button" aria-label="Copy sharing link" onClick={copy}>{copied ? <Check size={18} /> : <Copy size={18} />}</button></div>
          <button type="button" className="primary-button" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Link copied" : "Copy sharing link"}</button>
          <p className="expiry-note"><Clock3 size={15} /> Expires {new Date(result.expires).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}, or after one opening.</p>
          <div className="notice">Send this link only to the intended person. Anyone with the full link can claim the secret.</div>
          <button className="text-button reset-button" type="button" onClick={() => { setResult(null); setCopied(false); setError("") }}><RefreshCw size={15} /> Share another secret</button>
        </div> : <form className="card-body" onSubmit={create}>
          <h2 id="card-title">What secret are you sharing?</h2><p className="muted field-description">Paste an existing secret or generate a new one.</p>
          <div className="field-label"><label htmlFor="secret">Secret</label><button type="button" disabled={busy} className="text-button" onClick={() => { try { setSecret(generatePassword()); setError("") } catch { setError("Secret generation needs a secure HTTPS connection.") } }}><Sparkles size={14} /> Generate</button></div>
          <SecretField id="secret" value={secret} visible={visible} onToggle={() => setVisible(!visible)} onChange={setSecret} disabled={busy} describedBy="secret-help" />
          <p className="field-hint" id="secret-help">Encrypted in this browser before it leaves your device.</p>
          <div className="expiry-field"><div><label htmlFor="expiry">Link expires after</label><p className="field-hint">Whichever comes first: one opening or this limit.</p></div><div className="select-wrap"><Clock3 size={16} /><select id="expiry" value={expiry} onChange={e => setExpiry(e.target.value)} disabled={busy}><option value="900">15 minutes</option><option value="3600">1 hour</option><option value="86400">24 hours</option></select><ChevronDown size={14} /></div></div>
          <div className="single-use-note"><ShieldCheck size={20} /><div><strong>One opening. Then it’s gone from the service.</strong><p>The recipient chooses when to reveal it.</p></div></div>
          {bytes > MAX_PASSWORD_BYTES && <p className="error" role="alert">Keep the secret within 4,096 bytes.</p>}
          <button className="primary-button" type="submit" disabled={!bytes || bytes > MAX_PASSWORD_BYTES || busy}><LockKeyhole size={17} />{busy ? "Encrypting and creating link…" : "Create secure link"}</button>
          <p className="form-footnote">Only encrypted text is sent to the server.</p>
        </form>}
        {error && <p className="error card-error" role="alert">{error}</p>}
        <span className="sr-only" role="status">{copied ? "Sharing link copied to clipboard." : ""}</span>
      </section>
      <aside className="explanation" id="security"><div className="aside-eyebrow">PRIVATE BY DESIGN</div><h2>Built for the space<br />between two people.</h2><p className="aside-intro">For the times a legacy system needs a human handoff.</p>
        <ol className="handoff-steps" aria-label="How to use ParaNoia">
          <li><h3>Encrypt</h3><p>Create a one-time link for your secret.</p></li>
          <li><h3>Hand off</h3><p>Send the link to the intended recipient.</p></li>
          <li><h3>Reveal</h3><p>Your recipient reveals it once. Revealing deletes the stored secret.</p></li>
        </ol>
        <div className="aside-caution">Keep the link private. Anyone with it can reveal the secret.</div>
      </aside>
    </div>

  </AppShell>
}
