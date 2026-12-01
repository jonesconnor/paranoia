"use client"

import { useRef, useState } from "react"
import { ArrowRight, RotateCcw } from "lucide-react"
import { decryptPassword, encryptPassword, type Envelope } from "@/lib/crypto"

export const DEMO_SECRET = "Pa$$w0rd123"
type Row = { token_hash: string; iv: string; ciphertext: string; expires_at: string }
type Handoff = { envelope: Envelope; key: string; token: string }
type Phase = "idle" | "encrypted" | "consumed" | "revealed" | "expired"

export function SecretDemo() {
  const [phase, setPhase] = useState<Phase>("idle")
  const [handoff, setHandoff] = useState<Handoff | null>(null)
  const [row, setRow] = useState<Row | null>(null)
  const [cleartext, setCleartext] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const working = useRef(false)

  async function encrypt() {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError("")
    try {
      const encrypted = await encryptPassword(DEMO_SECRET)
      const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
      setHandoff({ ...encrypted, token })
      setRow({ token_hash: hash, iv: encrypted.envelope.iv, ciphertext: encrypted.envelope.ciphertext, expires_at: new Date(Date.now() + 900000).toISOString() })
      setPhase("encrypted")
    } catch {
      setError("The demo needs browser encryption over HTTPS or localhost. No sample was sent to the service.")
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  async function reveal() {
    if (working.current || phase !== "encrypted" || !handoff || !row) return
    working.current = true
    setBusy(true)
    // Model DELETE … RETURNING: remove the row before browser decryption.
    const response = handoff.envelope
    const key = handoff.key
    setRow(null)
    setHandoff(null)
    setPhase("consumed")
    try {
      setCleartext(await decryptPassword(response, key))
      setPhase("revealed")
    } catch {
      setError("Decryption failed. The demo row has already been consumed; start over to try again.")
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  function reset() {
    setPhase("idle"); setHandoff(null); setRow(null); setCleartext(""); setError("")
  }

  const status = {
    idle: "Start by encrypting the example secret.",
    encrypted: "The server now holds encrypted text. Choose Reveal secret to see what the recipient receives.",
    consumed: "The stored record has been deleted. Decrypting…",
    revealed: "The recipient can now read the secret. The stored record is gone and the link cannot be used again.",
    expired: row ? "The link has expired. It can no longer reveal the secret." : "The expired record has been deleted.",
  }[phase]

  return <section className="demo-section" id="demo" aria-labelledby="demo-title">
    <div className="demo-heading"><h2 id="demo-title">Try a secret handoff.</h2><span className="pill">Interactive example</span></div>
    <p className="demo-intro">This is an example of how the tool works.</p>
    <div className="demo-grid">
      <section className="demo-panel" aria-labelledby="demo-sender"><div className="demo-panel-title"><span>01</span><h3 id="demo-sender">You encrypt it</h3></div><p>The example secret</p><pre>{DEMO_SECRET}</pre>
        <button className="primary-button" disabled={busy || phase !== "idle"} onClick={encrypt}>{phase !== "idle" ? "Encrypted" : busy ? "Encrypting…" : "Encrypt secret"}<ArrowRight size={16} /></button>
      </section>
      <section className="demo-panel" aria-labelledby="demo-database"><div className="demo-panel-title"><span>02</span><h3 id="demo-database">The server stores it</h3></div><p>{row ? "Encrypted text only" : phase === "idle" ? "Nothing stored yet" : "Record deleted"}</p><pre className="demo-ciphertext">{row ? row.ciphertext : phase === "idle" ? "Waiting for encryption…" : "No record remains."}</pre></section>
      <section className="demo-panel" aria-labelledby="demo-recipient"><div className="demo-panel-title"><span>03</span><h3 id="demo-recipient">They reveal it</h3></div><p>{cleartext ? "The original secret" : "What the recipient sees"}</p><pre data-testid="demo-recipient">{cleartext || "••••••••••"}</pre>
        <button className="primary-button" disabled={busy || phase !== "encrypted" || !row} onClick={reveal}>{phase === "revealed" ? "Revealed" : phase === "consumed" && busy ? "Revealing…" : "Reveal secret"}<ArrowRight size={16} /></button>
      </section>
    </div>
    {phase !== "idle" && <div className="demo-inspection">
      <div>{handoff && <details className="demo-details"><summary>View the example link</summary><p>The key is the part after #.</p><pre>{`https://example.invalid/reveal/${handoff.token}#${handoff.key}`}</pre></details>}</div>
      <details className="demo-details"><summary>View the database record</summary><pre data-testid="demo-row">{row ? JSON.stringify(row, null, 2) : "[]"}</pre></details>
    </div>}
    <p className="demo-status" role="status">{status}</p>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="demo-actions">
      {phase !== "idle" && <button className="text-button" disabled={busy} onClick={reset}><RotateCcw size={14} /> Start over</button>}
      {(phase === "encrypted" || phase === "expired") && row && !error && <details className="demo-details"><summary>What if the link expires?</summary><p>Expiry stops anyone from revealing the secret. Cleanup deletes the expired record.</p>{phase === "encrypted" ? <button className="secondary-button" disabled={busy} onClick={() => { setRow({ ...row, expires_at: new Date(Date.now() - 1000).toISOString() }); setHandoff(null); setPhase("expired") }}>Expire the link</button> : <button className="secondary-button" onClick={() => setRow(null)}>Delete expired record</button>}</details>}
    </div>
  </section>
}
