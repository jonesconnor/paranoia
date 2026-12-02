import Link from "next/link"
import { LockKeyhole } from "lucide-react"
import { SOURCE_URL } from "@/lib/site"

export function AppShell({ children }: { children: React.ReactNode }) {
  return <div className="app-shell">
    <header className="site-header">
      <Link href="/" className="brand" aria-label="paranoia home"><span className="brand-mark"><LockKeyhole size={21} strokeWidth={1.7} /></span>para<span className="brand-light">noia</span><span className="brand-period">.</span></Link>
      <nav className="header-nav" aria-label="Main navigation">
        <Link href="/">Create a secret</Link>
        <Link href="/faq">Security &amp; how it works</Link>
      </nav>
    </header>
    <main>{children}</main>
    <footer className="site-footer">
      <span>paranoia</span>
      <nav aria-label="Footer navigation">
        <a href={SOURCE_URL}>Source code</a>
        <Link href="/faq#privacy">Privacy</Link>
        <Link href="/faq">Security</Link>
        <Link href="/faq#about">About</Link>
      </nav>
    </footer>
  </div>
}
