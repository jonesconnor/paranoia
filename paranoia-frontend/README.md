# ParaNoia frontend

Next.js password handoff UI. See the [root README](../README.md) for API setup, protocol details, verification, and the coordinated v2 rollout.

```sh
cp .env.example .env.local
npm ci
npm run dev
```

The API URL is public build-time configuration. Passwords and decryption keys must never be placed in environment variables, request URLs, analytics, or logs. Web Crypto and clipboard APIs require HTTPS in production; localhost is supported for development.
