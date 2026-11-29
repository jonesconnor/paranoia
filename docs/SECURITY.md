# Security model and production requirements

## Scope

ParaNoia is a temporary password handoff tool for legacy workflows. It does not update a target system’s password, identify recipients, enforce an organization’s credential policy, or replace an enterprise password manager. It is appropriate to evaluate as a bridge when a human must relay a password. It is not currently ready to be approved as an enterprise credential service.

The simplest workflow stays: paste or generate a password, create a link with the shortest practical lifetime, privately send it to a verified recipient, and have them explicitly reveal it when ready. The receiving system’s password rules still apply to generated passwords.

## Cryptographic protocol v2

1. Generate an independent 32-byte AES key with Web Crypto and a random 12-byte IV per password. Passwords are encoded as UTF-8 exactly, including leading/trailing whitespace, with a maximum of 4,096 bytes.
2. Encrypt using AES-256-GCM, a 128-bit authentication tag, and authenticated additional data `paranoia:password:v2`. Serialize `version: 2`, a standard-base64 IV, and standard-base64 ciphertext with the tag appended.
3. POST only this envelope plus a permitted expiry duration to the API. The API validates format and bounds; it cannot verify that a sender actually encrypted their input and never attempts decryption.
4. The API generates a separate 32-byte URL-safe random retrieval token, stores only its SHA-256 hash with the envelope and server-calculated expiry, and returns the token and expiry.
5. The sender builds `/reveal/<token>#<base64url-key>`. The browser does not include the fragment in HTTP requests. The full link is still visible to the messaging service where it is pasted, and possibly to browser extensions, device monitoring and browser history.
6. On arrival, the recipient captures and validates the key in component memory and removes the fragment from the address bar. No API request occurs on arrival. Refreshing loses this in-memory key; the recipient must reopen the original link if it has not been consumed.
7. Clicking Reveal sends a POST with the retrieval token, without the key. The API commits an atomic `DELETE … RETURNING` filtered by token hash and expiry before responding. Web Crypto authenticates and decrypts locally. A wrong key or tampered ciphertext fails closed.
8. The key reference is dropped after the attempt. The password clears from the view after 60 seconds, on the explicit Clear action, or on pagehide. JavaScript strings, browser memory and garbage collection prevent guarantees of secure memory erasure. This does not clear clipboard history, screenshots, extensions, or recipient copies.

Random high-entropy keys do not need a password-based KDF. Do not replace them with memorable passphrases or add unaudited cryptography. The server stores hashes of *random tokens*, not password hashes.

## What the protections mean

- A ciphertext database leak alone does not disclose plaintext or directly provide retrieval tokens or decryption keys.
- GCM detects changes to ciphertext/IV/context. It does not establish the sender’s identity or bind the handoff to a named recipient.
- The service provides **at most one successful ciphertext retrieval**, not guaranteed delivery. A lost response, interrupted connection or failed decryption can consume a link without the recipient obtaining a password. Automatic retries are intentionally avoided.
- Expiry blocks retrieval immediately at the server’s deadline. Expired records remain on disk until the scheduled cleanup job runs. Deleted rows may also persist in WAL, replicas, snapshots and backups; configure their retention separately.
- POST on a deliberate click prevents ordinary GET/HEAD previews from consuming a share. A scanner that executes JavaScript and clicks controls can still consume it. A person with the path token can also burn a link without its key. There is no proof of recipient identity or key possession at the API boundary.
- Origin checks/CORS reduce cross-origin browser abuse. They are not authentication: non-browser clients can omit or forge Origin.
- No-store, no-referrer, frame protection and nonce-based script CSP reduce accidental exposure. CSP permits inline styles for the framework, but not un-nonced inline scripts in production. There are no third-party scripts or font requests.

## Limits that matter for the Teams scenario

The complete URL is a bearer credential. If you paste it into Teams, Teams can retain that complete URL, including its key. The benefit is a short access window and removal of the service’s retrievable ciphertext after use, rather than a permanently readable password message. This does **not** protect against a compromised chat account racing the intended recipient before consumption. Deleting a Teams message also does not guarantee removal from compliance archives.

For protection against that race, the next product decision should be either organization SSO with a handoff bound to an authenticated recipient, or a key exchanged through an independently trusted channel. SSO alone, without recipient binding, only restricts the user population. A recipient public-key workflow can provide stronger cryptographic identity binding but adds key distribution and recovery complexity. None of these are implemented or claimed in v2.

A compromised browser, endpoint, extension, deployment administrator or frontend host can steal the password or full link. The host can serve modified JavaScript that captures plaintext before encryption. Do not claim protection against an actively malicious service host, or compliance/independent security review that has not occurred.

## Requirements before real workplace credentials

- Obtain the organization’s approval and define exactly who may send and receive. Decide whether bearer links are acceptable or whether SSO and recipient binding are required. Access controls must apply to both the UI and API; a protected frontend with a public API is insufficient.
- Put HTTPS and certificate-verified database TLS on every production connection. Restrict API ingress to a gateway you control. Set the exact allowed frontend origin. Keep preview/staging data and production isolated.
- Enforce shared rate limits and storage quotas at the API gateway for creation and consumption across every worker/region. Reject oversized/slow requests there too. An in-memory worker limiter is not an enterprise control. Application code currently bounds request bodies but does not implement centralized rate limiting or authentication.
- Disable/redact full-path access logs for `/reveal/*` and `/v2/shares/*`, including CDN, load balancer, WAF, reverse proxy, Vercel, backend and error reporting. Never capture request/response bodies, URL fragments, form values, clipboard contents or full links. Uvicorn access logging is disabled by the provided run commands, but upstream logs need separate configuration.
- Keep third-party analytics, session replay, tag managers, advertising and browser widgets off these pages. Do not add a service worker that caches secret responses. Avoid screenshots with real credentials during support.
- Run the cleanup command every minute and monitor its success without logging token IDs or ciphertext. Establish maximum permitted database/WAL/backup retention. Logical deletion is not physical erasure. Consider excluding this transient database from long-lived backups in accordance with organizational policy.
- Use a least-privileged database runtime role, a separate migration role, credential rotation, trusted time synchronization, resource limits, centralized secret management, and dependency vulnerability monitoring. Pin and review dependencies; keep framework and cryptography runtimes patched.
- Monitor availability, latency, aggregate create/consume/error counts, storage growth and cleanup age. Define incident response and operating ownership. Audit records, if required, should record approved identity/event metadata without password content, keys or bearer tokens. This repository does not implement organizational audit trails or alerting.
- Run the concurrency suite against the actual supported PostgreSQL deployment. Review proxy/caching behavior, backups, failure handling and rollout/rollback. Have an independent application-security review and penetration test before claiming production approval or enterprise readiness.

## Upgrade and rollback

v2 uses a separate additive table, avoiding ambiguous legacy encryption fallback. Old endpoints return 410 and old links no longer open. Coordinate both service deployments in a maintenance window and issue fresh links; a rolling release can briefly break old senders. The cleanup command deletes all legacy rows when invoked. Do not run it until the upgrade is accepted. An old frontend/backend cannot interpret v2 links; rollback does not recover consumed/expired/purged shares. Communicate failures and ask senders to create new handoffs.

## References

- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [MDN Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
- [OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
