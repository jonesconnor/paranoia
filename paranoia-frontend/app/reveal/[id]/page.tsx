"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Check, Copy, Eye, LockKeyhole, ShieldCheck, X } from "lucide-react"
import { SecretField } from "@/components/secret-field"
import { AppShell } from "@/components/app-shell"
import { decryptPassword, validateKey } from "@/lib/crypto"
import { apiRequest } from "@/lib/api"

type State = "checking" | "ready" | "loading" | "revealed" | "cleared" | "error"

export default function RevealPassword() {
  const { id } = useParams<{ id: string }>()
  const key = useRef("")
  const capturedId = useRef("")
  const claiming = useRef(false)
  const generation = useRef(0)
  const field = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  const [state, setState] = useState<State>("checking")
  const [secret, setSecret] = useState("")
  const [visible, setVisible] = useState(true)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState("")
  const [copyError, setCopyError] = useState("")

  useEffect(() => {
    function prepare() {
      if (capturedId.current !== id) key.current = ""
      capturedId.current = id
      generation.current += 1
      claiming.current = false
      setSecret("")
      setCopied(false)
      setCopyError("")
      try {
        if (!/^[A-Za-z0-9_-]{43}$/.test(id)) throw new Error("This link uses an older or invalid format. Ask the sender to create a new link.")
        // Keep the captured key through Strict Mode's repeated effect, and
        // capture a newly opened fragment even on same-document navigation.
        if (window.location.hash) key.current = window.location.hash.slice(1)
        window.history.replaceState(null, "", window.location.pathname)
        validateKey(key.current)
        setState("ready")
      } catch (err) {
        window.history.replaceState(null, "", window.location.pathname)
        key.current = ""
        setError(err instanceof Error ? err.message : "Invalid sharing link.")
        setState("error")
      }
    }
    prepare()
    window.addEventListener("hashchange", prepare)
    return () => { window.removeEventListener("hashchange", prepare); generation.current += 1 }
  }, [id])

  useEffect(() => {
    if (state !== "revealed") return
    const clear = () => { setSecret(""); setState("cleared") }
    const timer = window.setTimeout(clear, 60000)
    const pageHide = () => { setSecret(""); key.current = ""; setState("cleared") }
    window.addEventListener("pagehide", pageHide)
    return () => { window.clearTimeout(timer); window.removeEventListener("pagehide", pageHide) }
  }, [state])

  async function reveal() {
    if (claiming.current || state !== "ready") return
    claiming.current = true
    const attempt = generation.current
    const encodedKey = key.current
    setState("loading")
    let claimed = false
    try {
      validateKey(encodedKey)
      const envelope = await apiRequest(`/v2/shares/${id}/consume`)
      claimed = true
      const decrypted = await decryptPassword(envelope, encodedKey)
      if (generation.current !== attempt) return
      setSecret(decrypted)
      setState("revealed")
    } catch (err) {
      if (generation.current !== attempt) return
      setError(claimed ? "The secret could not be authenticated or decrypted. The link was used and cannot reveal the secret again. Ask the sender for a new link." : err instanceof Error ? err.message : "Unable to retrieve this secret.")
      setState("error")
    } finally {
      if (generation.current === attempt) key.current = ""
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(secret); setCopied(true); setCopyError("") }
    catch { field.current?.select(); setCopyError("Copy the selected secret manually; automatic copying is unavailable.") }
  }

  return <AppShell><section className="intro reveal-intro"><div className="eyebrow"><span /> A PRIVATE HANDOFF</div><h1>{state === "revealed" ? "Just for this moment." : state === "cleared" ? "Handoff complete." : state === "error" ? "Secret unavailable" : "A secret is waiting."}</h1>{state === "revealed" ? <p>The server’s copy has been deleted. Keep this one safe.</p> : null}</section>
    <section className="handoff-card reveal-card" aria-labelledby="reveal-title"><div className="card-top"><span><LockKeyhole size={18} /> Secret handoff</span><span className="pill">Single use</span></div><div className="card-body">
      {state === "error" ? <><div className="reveal-symbol"><X size={27} /></div><h2 id="reveal-title">This link can’t reveal a secret.</h2><p className="error" role="alert">{error}</p><Link className="secondary-button" href="/">Create a secret</Link></> : state === "cleared" ? <><div className="success-icon"><Check size={27} /></div><h2 id="reveal-title">Secret cleared from this view.</h2><p className="muted">This link can’t reveal the secret again. If you need the secret, ask the sender for a new handoff. Copies on your clipboard or elsewhere aren’t cleared.</p><Link className="secondary-button" href="/">Back to paranoia</Link></> : state === "revealed" ? <><h2 id="reveal-title">Your secret</h2><p className="muted">Copy it now. This view clears automatically after one minute.</p><label htmlFor="revealed-secret" className="sr-only">Revealed secret</label><div className="reveal-field"><SecretField id="revealed-secret" value={secret} visible={visible} onToggle={() => setVisible(!visible)} fieldRef={field} /></div><button className="primary-button" type="button" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Secret copied" : "Copy secret"}</button>{copyError && <p className="error" role="alert">{copyError}</p>}<p className="field-hint">Clipboard history and other copies are outside this tool’s control.</p><button className="text-button reset-button" type="button" onClick={() => { setSecret(""); setState("cleared") }}><X size={15} /> Clear this view now</button></> : <><div className="reveal-symbol"><ShieldCheck size={30} strokeWidth={1.5} /></div><h2 id="reveal-title">Ready to reveal?</h2><p className="muted">Revealing retrieves the secret once and deletes its encrypted record. Make sure you’re somewhere private and ready to use it.</p><div className="notice">Don’t refresh this page. The key has been removed from the address bar for this session.</div><button className="primary-button" type="button" disabled={state !== "ready"} onClick={reveal}><Eye size={18} />{state === "loading" ? "Retrieving and decrypting…" : state === "checking" ? "Checking link…" : "Reveal secret"}</button><p className="form-footnote">Simply visiting this page does not retrieve the secret.</p></>}
      <span className="sr-only" role="status">{copied ? "Secret copied to clipboard." : ""}</span>
    </div></section></AppShell>
}
