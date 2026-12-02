import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, KeyRound, LockKeyhole, ShieldCheck, UserRound } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { SecretDemo } from "@/components/secret-demo"
import ShareSecret from "@/components/share-secret"
import { PUBLIC_ORIGIN, SOURCE_URL, publicRobots } from "@/lib/site"

export const metadata: Metadata = {
  title: "paranoia — Secrets in transit",
  description: "Share a secret with an encrypted, expiring, one-time link. Encryption happens in your browser; reveal happens when the recipient chooses.",
  alternates: { canonical: PUBLIC_ORIGIN },
  robots: publicRobots(),
}

const protections = [
  { icon: LockKeyhole, title: "Encrypted in your browser", description: "AES-256-GCM encrypts your secret before it leaves your device." },
  { icon: KeyRound, title: "The key stays in the link", description: "The part after # holds the decryption key. It stays out of API requests." },
  { icon: ShieldCheck, title: "One-time retrieval", description: "The first successful retrieval deletes the encrypted record from the live database." },
  { icon: UserRound, title: "No account required", description: "Create or reveal a secret without signing up." },
]

export default function HomePage() {
  return (
    <AppShell>
      <section className="intro home-intro">
        <div className="eyebrow"><span /> SECRETS IN TRANSIT</div>
        <h1>Passwords don’t belong in chat history.</h1>
        <p>Share passwords, API keys, and sensitive text through encrypted, single-use links.</p>
      </section>

      <ShareSecret />

      <section className="trust-section" aria-labelledby="trust-title">
        <div className="trust-heading">
          <h2 id="trust-title">How your secret is handled</h2>
          <div className="section-links">
            <Link href="/faq">Security &amp; how it works <ArrowRight size={15} aria-hidden="true" /></Link>
            <a href={SOURCE_URL}>Source code on GitHub</a>
          </div>
        </div>
        <ul className="trust-grid">
          {protections.map(({ icon: Icon, title, description }) => (
            <li key={title}>
              <Icon size={19} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <SecretDemo compact />

      <section className="home-section" aria-labelledby="use-cases-title">
        <h2 id="use-cases-title">For the things you shouldn’t paste into chat</h2>
        <div className="use-case-grid">
          <div>
            <h3>Share API credentials</h3>
            <p>Send a teammate a temporary API key without pasting the key itself into a Slack thread.</p>
          </div>
          <div>
            <h3>Onboard a new employee</h3>
            <p>Hand over a temporary password without leaving the password itself in email history.</p>
          </div>
          <div>
            <h3>Hand off infrastructure</h3>
            <p>Transfer sensitive configuration values when your organization allows a manual handoff.</p>
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="home-questions">
        <h2 id="home-questions">Frequently asked questions</h2>
        <details>
          <summary>Can paranoia read my secret?</summary>
          <p>When the recipient opens the link, their browser reads the decryption key from the part after # and keeps it in memory. When they click Reveal secret, the browser asks the API for the encrypted text. The API retrieves it from the database, deletes the record, and sends the encrypted text back.</p>
          <p>The recipient’s browser uses the key to decrypt and display the secret on their device. The key stays out of the API request. This depends on trusting the page you load and the devices involved.</p>
        </details>
        <details>
          <summary>What happens after a secret is revealed or expires?</summary>
          <p>Retrieval deletes the encrypted record from the live database. Expiry blocks retrieval immediately, and scheduled cleanup removes expired records. Copies and backups follow their own retention rules.</p>
        </details>
        <div className="section-links"><Link href="/faq#questions">Read all questions <ArrowRight size={15} aria-hidden="true" /></Link></div>
      </section>
    </AppShell>
  )
}
