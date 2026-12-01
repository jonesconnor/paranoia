# ParaNoia

A focused password handoff tool: encrypt in the sender’s browser, send a short-lived link, and let the recipient deliberately reveal it once. This is a transit tool, not a password manager.

The repository contains a Next.js frontend and a FastAPI API backed by PostgreSQL (or SQLite for local development). No third-party analytics, accounts, or external font requests are needed.

## What changed in v2

- Browser-native AES-256-GCM authenticated encryption, a new random 256-bit key and 96-bit IV per handoff, and a versioned protocol context.
- The key lives in the URL fragment (`#…`) and is never included in API requests. The API stores ciphertext, IV, expiry, and a SHA-256 hash of a separate random retrieval token.
- Opening a page does not claim a password. Only the recipient’s explicit POST retrieves ciphertext. A single transactional `DELETE … RETURNING` makes retrieval atomic.
- Links expire after 15 minutes, 1 hour (default), or 24 hours. Expiry is enforced during retrieval even if cleanup has not run.
- Responsive create/reveal UI with password generation, visible errors, clipboard feedback, manual copy fallback, and an explicit clear action. Revealed passwords clear from the view after 60 seconds.
- Nonce-based script CSP, no-referrer/no-store responses, no indexing, bounded API input, origin checks, and no automatic consume retries.

**This is a security foundation, not a claim of enterprise certification or production readiness.** Review [the threat model and deployment requirements](docs/SECURITY.md) before using real work credentials. The complete link is a bearer credential; it does not authenticate the intended recipient.

## Run locally

Requires Node.js 22.17+ and Python 3.15. No new cloud service is required.

API, from `paranoia-backend`:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
DATABASE_URL=sqlite:///./paranoia.db FRONTEND_BASE_URL=http://localhost:3000 .venv/bin/python -m uvicorn app.main:app --port 8000 --no-access-log
```

Frontend, in another terminal, from `paranoia-frontend`:

```sh
cp .env.example .env.local
npm ci
npm run dev
```

Open http://localhost:3000. The example backend environment file is a reference; the API reads environment variables, not `.env` files automatically. PostgreSQL URLs using `postgresql://` or `postgres://` are normalized to the psycopg 3 driver.

## Verification

Security scanning is configured for Checkov, SonarQube Cloud, and Grype scanning of the built backend container image. Checkov needs no account; Sonar uses secretless GitHub OIDC after one-time account setup. See [scanning setup and activation](docs/SCANNING.md).

From `paranoia-backend`:

```sh
.venv/bin/python -m pytest -q
```

Tests use isolated SQLite databases. To exercise production transaction behavior, use a **disposable** PostgreSQL database; the fixture creates and drops its tables:

```sh
TEST_DATABASE_URL=postgresql+psycopg://user:password@localhost/paranoia_test .venv/bin/python -m pytest -q
```

From `paranoia-frontend`:

```sh
npm test
npm run typecheck
npm run build
# With an isolated API running on port 8000:
npm run test:integration
```

Tests cover exact password preservation, random keys/IVs, ciphertext/IV/key/context tampering, input limits, expiry, body limits, origin checks, non-consuming GET/HEAD, replay rejection, and eight racing consumers. CI runs PostgreSQL concurrency tests and a real Web Crypto-to-API round trip.

## Deploying the upgrade

The v2 protocol deliberately retires the original CryptoJS/UUID format. **Existing links stop working.** The old creation and retrieval endpoints return 410 without exposing their data. Roll out both services together during a maintenance window and tell senders to create new links.

1. Use a staging PostgreSQL database first. Startup creates the additive `password_shares_v2` table and expiry index; it does not change the old `secrets` table. `create_all` is only a bootstrap/additive step, not a general migration framework. Future schema changes require reviewed migrations. For controlled production, create the tables with a separate migration role and remove DDL privileges from the runtime role.
2. Set the API’s `DATABASE_URL` to the production PostgreSQL connection with certificate-verified TLS; set `FRONTEND_BASE_URL` to the exact frontend origin, for example `https://ultraparanoia.vercel.app` (no trailing slash). To serve a second frontend hostname during a domain migration, set `FRONTEND_ADDITIONAL_ORIGIN` to its exact HTTPS origin.
3. Set Vercel’s root directory to `paranoia-frontend` and `NEXT_PUBLIC_API_BASE_URL` to the HTTPS API URL. This is embedded at build time; rebuild when it changes. The UI builds sharing links from its own origin.
4. Deploy the API and frontend as a coordinated release, then test with dummy data. Never point preview deployments at the production secrets database.
5. Schedule `python -m app.cleanup` every minute in the API environment. It deletes expired v2 ciphertext **and all retired legacy rows**. Run it only after the upgrade is accepted; it is irreversible. Expired links already fail without this job, but physical retention depends on cleanup.
6. Configure the operational controls in [SECURITY.md](docs/SECURITY.md), including centralized rate limiting and access-log redaction, before real credentials are allowed.

The Docker image uses digest-pinned Chainguard Python 3.15.2 build/runtime images and runs as an unprivileged user without a shell or pip. Docker explicitly sets `HOST=0.0.0.0` for container networking; local `python -m app` defaults to loopback. The default command starts the API with Railway's `PORT` and disables Uvicorn access logs. Leave Railway's custom Start Command unset to use this command. For a separate cleanup container, override the Docker command arguments with `-m app.cleanup` (the image entrypoint is Python). The application directory is read-only to the runtime user; local SQLite container experiments should use `sqlite:////tmp/test.db`. Production uses PostgreSQL. Weekly Dependabot PRs propose base-image digest updates; review both stages' Python versions together. The image does not provision PostgreSQL or install a cleanup scheduler. No deployment is performed by editing this repository.
