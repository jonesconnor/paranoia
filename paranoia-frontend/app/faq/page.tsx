import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { SecretDemo } from "@/components/secret-demo"
import { PUBLIC_ORIGIN, publicRobots } from "@/lib/site"

export const metadata: Metadata = {
  title: "Secure secret sharing: how it works & FAQ — ParaNoia",
  description: "How to share a secret through Teams or email, what browser encryption protects, what the database stores, and how one-time links expire. Try the interactive demo.",
  alternates: { canonical: `${PUBLIC_ORIGIN}/faq` },
  robots: publicRobots(),
}

const questions = [
  { id: "share-in-chat", question: "How can I share a secret securely through Teams or email?", answer: "Create an encrypted link in ParaNoia, choose a short expiry, and send the complete link privately to the intended recipient. They choose when to reveal it. This keeps the plaintext secret out of the conversation, but the full link still grants access: anyone who obtains it can claim the secret first. Verify the recipient and follow your organization’s sharing policy." },
  { id: "private-keys", question: "Can I share a private key, API key, or other sensitive text?", answer: "You can share text, including multiline private keys, up to 4,096 UTF-8 bytes. Larger secrets and file uploads are not supported. For network administration, prefer a public key or an approved access-management process when that meets the need. Only transfer private key material when your organization permits it. The Generate button creates a random text secret; it does not generate a cryptographic key pair." },
  { id: "encryption", question: "How does browser-based secret encryption work?", answer: "Your browser creates a fresh random 256-bit key and a 96-bit IV, then encrypts the text with AES-256-GCM before sending anything to the API. The service receives ciphertext. The key goes in the link’s URL fragment, after #, and is not included in the API request. The recipient’s browser uses that key to authenticate and decrypt the response." },
  { id: "database", question: "What does the server store when I share a secret?", answer: "The live database row stores encrypted text, its IV, an expiry timestamp, and a SHA-256 hash of the random retrieval token. It does not store the plaintext secret or its decryption key. Encryption still exposes metadata such as approximate secret length and expiry. The interactive demo shows the shape of this row using fictional data." },
  { id: "link-key", question: "Can someone read my secret if they have the link?", answer: "Yes, if they have the complete unused link before it expires. The full link contains both the retrieval token and the decryption key. ParaNoia does not verify recipient identity or require a separate login. Browser history, clipboard history, chat administrators, compromised devices, or someone forwarding the link can expose it. Treat the full link as a secret." },
  { id: "opening", question: "Does opening or previewing the link reveal the secret?", answer: "Simply loading the reveal page does not retrieve or consume the encrypted record. The recipient must press Reveal secret to send the claim request. This reduces accidental consumption by ordinary link previews. It is not a guarantee against automated tools that actively interact with a page or submit requests." },
  { id: "one-time", question: "What happens when a one-time secret is revealed?", answer: "The API atomically removes an unexpired row and returns its ciphertext in one operation. Only one competing claim can receive it. The browser decrypts that response locally, and the reveal view clears after one minute. A lost response or failed decryption can still consume the link; ask the sender for a fresh handoff. A successful claim is not proof of who received it." },
  { id: "expiry", question: "How long does a secret-sharing link last?", answer: "Choose 15 minutes, 1 hour, or 24 hours. The first successful claim or the expiry deadline makes the link unusable, whichever comes first. Expiry blocks retrieval immediately, even if background cleanup has not yet deleted the expired ciphertext. Physical retention also depends on the deployment’s cleanup job and backup policies." },
  { id: "deletion", question: "Is my secret permanently deleted after it is revealed?", answer: "The successful claim deletes the live database row. That does not erase the recipient’s clipboard, screenshots, other copies, database backups, or infrastructure logs. The page’s automatic clearing also does not guarantee secure erasure from browser memory. Deployment operators must configure logging, cleanup, and backup retention appropriately." },
  { id: "trust", question: "What does client-side encryption protect against?", answer: "It limits what the sharing API and live database need to hold: encrypted text without the decryption key. It cannot protect a secret on a compromised device, against malicious browser extensions, or from altered frontend code that reads the secret or key. You still trust the page you load and the devices involved. Review the implementation and deployment before using it for sensitive work." },
  { id: "unavailable", question: "Why is my secret link expired, unavailable, or incomplete?", answer: "It may have expired, already been claimed, or been copied without its full fragment after #. The reveal page removes the key from the address bar for that session, so refreshing it may lose the key. ParaNoia cannot recover a consumed secret or a missing key. Ask the sender to create and send a new complete link." },
  { id: "enterprise", question: "Can I use ParaNoia for secrets at work?", answer: "Use it only with your organization’s approval and required operational controls. It is a small handoff tool for situations where an approved standard workflow is unavailable, not an identity system or long-term vault. Encryption and vulnerability scans alone do not establish enterprise suitability, compliance, or an independent security audit." },
]

export default function FaqPage() {
  return <AppShell>
    <section className="intro faq-intro"><div className="eyebrow"><span /> KNOW WHAT YOU’RE SHARING</div><h1>How it works</h1><p>See what happens when you share a secret.</p><nav className="faq-jumps" aria-label="On this page"><a href="#demo">Try the interactive demo <ArrowRight size={15} /></a><a href="#questions">Read the FAQ</a></nav></section>
    <SecretDemo />
    <section id="questions" className="faq-section" aria-labelledby="questions-title"><div className="eyebrow"><span /> FREQUENTLY ASKED QUESTIONS</div><h2 id="questions-title">What would you like to know?</h2><nav className="faq-index" aria-label="FAQ questions">{questions.map(item => <a key={item.id} href={`#${item.id}`}>{item.question}</a>)}</nav><div className="faq-answers">{questions.map(item => <article id={item.id} key={item.id}><h3>{item.question}</h3><p>{item.answer}</p></article>)}</div></section>
    <div className="faq-cta"><div><h2>Ready for a handoff?</h2><p>Choose a short expiry. Send the link privately.</p></div><Link href="/" className="primary-button">Share a secret <ArrowRight size={16} /></Link></div>
  </AppShell>
}
