"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Check, Copy, Eye, EyeOff, LockKeyhole, ShieldCheck, X } from "lucide-react"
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
  const field = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<State>("checking")
  const [password, setPassword] = useState("")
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
      setPassword("")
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
    const clear = () => { setPassword(""); setState("cleared") }
    const timer = window.setTimeout(clear, 60000)
    const pageHide = () => { setPassword(""); key.current = ""; setState("cleared") }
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
      setPassword(decrypted)
      setState("revealed")
    } catch (err) {
      if (generation.current !== attempt) return
      setError(claimed ? "The password could not be authenticated or decrypted. This link has been consumed. Ask the sender for a new link." : err instanceof Error ? err.message : "Unable to retrieve this password.")
      setState("error")
    } finally {
      if (generation.current === attempt) key.current = ""
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(password); setCopied(true); setCopyError("") }
    catch { field.current?.select(); setCopyError("Copy the selected password manually; automatic copying is unavailable.") }
  }

  return <AppShell><section className="intro reveal-intro"><div className="eyebrow"><span /> A PRIVATE HANDOFF</div><h1>{state === "revealed" ? "Just for this moment." : state === "cleared" ? "Handoff complete." : "A password is waiting."}</h1><p>{state === "revealed" ? "The server’s copy has been deleted. Keep this one safe." : "A small window. A single opening. You choose when."}</p></section>
    <section className="handoff-card reveal-card" aria-labelledby="reveal-title"><div className="card-top"><span><LockKeyhole size={18} /> Password handoff</span><span className="pill">Single use</span></div><div className="card-body">
      {state === "error" ? <><div className="reveal-symbol"><X size={27} /></div><h2 id="reveal-title">This handoff is unavailable.</h2><p className="error" role="alert">{error}</p><Link className="secondary-button" href="/">Create a new handoff</Link></> : state === "cleared" ? <><div className="success-icon"><Check size={27} /></div><h2 id="reveal-title">Password cleared from this view.</h2><p className="muted">This link can’t be opened again. If you need the password, ask the sender for a new handoff. Copies on your clipboard or elsewhere aren’t cleared.</p><Link className="secondary-button" href="/">Back to ParaNoia</Link></> : state === "revealed" ? <><h2 id="reveal-title">Your password</h2><p className="muted">Copy it now. This view clears automatically after one minute.</p><label htmlFor="revealed-password" className="sr-only">Revealed password</label><div className="password-field reveal-field"><input id="revealed-password" ref={field} type={visible ? "text" : "password"} value={password} readOnly autoComplete="off" spellCheck={false} data-1p-ignore data-lpignore="true" /><button className="icon-button" type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div><button className="primary-button" type="button" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Password copied" : "Copy password"}</button>{copyError && <p className="error" role="alert">{copyError}</p>}<p className="field-hint">Clipboard history and other copies are outside this tool’s control.</p><button className="text-button reset-button" type="button" onClick={() => { setPassword(""); setState("cleared") }}><X size={15} /> Clear this view now</button></> : <><div className="reveal-symbol"><ShieldCheck size={30} strokeWidth={1.5} /></div><h2 id="reveal-title">Ready to reveal?</h2><p className="muted">Revealing retrieves the password once and deletes its encrypted record. Make sure you’re somewhere private and ready to use it.</p><div className="notice">Don’t refresh this page. The key has been removed from the address bar for this session.</div><button className="primary-button" type="button" disabled={state !== "ready"} onClick={reveal}><Eye size={18} />{state === "loading" ? "Retrieving and decrypting…" : state === "checking" ? "Checking link…" : "Reveal password"}</button><p className="form-footnote">Simply visiting this page does not retrieve the password.</p></>}
      <span className="sr-only" role="status">{copied ? "Password copied to clipboard." : ""}</span>
    </div></section></AppShell>
}
