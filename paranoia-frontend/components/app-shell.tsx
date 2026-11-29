import Link from "next/link"
import { LockKeyhole, ShieldCheck } from "lucide-react"

export function AppShell({ children }: { children: React.ReactNode }) {
  return <div className="app-shell">
    <header className="site-header">
      <Link href="/" className="brand" aria-label="ParaNoia home"><span className="brand-mark"><LockKeyhole size={21} strokeWidth={1.7} /></span>para<span className="brand-light">noia</span><span className="brand-period">.</span></Link>
      <span className="header-label">PASSWORDS IN TRANSIT</span>
      <a className="header-security" href="/#security"><ShieldCheck size={16} /> How it stays private</a>
    </header>
    <main>{children}</main>
    <footer className="site-footer"><span>A small tool for sensitive handoffs.</span><span>No account. No password vault.</span></footer>
  </div>
}
