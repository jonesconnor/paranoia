import Link from "next/link"
import { LockKeyhole } from "lucide-react"

export function AppShell({ children }: { children: React.ReactNode }) {
  return <div className="app-shell">
    <header className="site-header">
      <Link href="/" className="brand" aria-label="ParaNoia home"><span className="brand-mark"><LockKeyhole size={21} strokeWidth={1.7} /></span>para<span className="brand-light">noia</span><span className="brand-period">.</span></Link>
      <span className="header-label">SECRETS IN TRANSIT</span>
      <nav className="header-nav" aria-label="Main navigation"><Link href="/">Share a secret</Link><Link href="/faq">FAQ</Link></nav>
    </header>
    <main>{children}</main>
    <footer className="site-footer"><span>A small tool for sensitive handoffs.</span><span>No account. No secret vault.</span></footer>
  </div>
}
