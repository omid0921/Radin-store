# Radin deployment and health checks

This note records the current operational checks for the Radin storefront and API.

## Production components

- **Storefront:** Cloudflare Pages, `https://radin-store.pages.dev`
- **API origin:** Render web service, `https://radin-store.onrender.com`
- **Browser API entry:** Cloudflare Pages Function at `/api/*`, which forwards requests to Render and relays the trusted `CF-Connecting-IP` header
- **Database:** Neon PostgreSQL

## API readiness check

The Render API `GET /health` endpoint checks the database with a lightweight `SELECT 1` query before returning success. Browser-facing API calls use the same-origin Cloudflare Pages proxy at `/api/*`; the GitHub keepalive workflow calls Render's health endpoint directly.

A healthy response should include:

- `ok: true`
- `service: "radin-store-api"`
- `database: "connected"`

An unsuccessful health check means the API or its database connection is not ready. A successful response confirms connectivity at the time of that request; it is not a guarantee against later interruptions.

## Keepalive workflow

The GitHub Actions workflow `.github/workflows/radin-api-keepalive.yml` periodically requests `/health`. This is a best-effort measure intended to reduce cold starts on free hosting tiers.

Scheduled GitHub Actions jobs can be delayed or skipped. Keepalive does not provide an uptime guarantee and should not be treated as monitoring or alerting.

## Deployment responsibilities

- Cloudflare Pages serves the `Customer-pwa` storefront. Its production deployment should track the repository's `main` branch and include the Pages Function for `/api/*` (whether the Pages project root is the repository root or `Customer-pwa`).
- The Render API service currently has automatic deploys disabled. Backend changes therefore require an intentional Render deployment after the corresponding commit is reviewed.
- A frontend-only change does not by itself require a Render deployment.
- After a backend deployment, verify `GET /health` and confirm that the response reports the database as connected.

## Safe verification

1. Check the commit SHA shown for the latest Cloudflare Pages production deployment.
2. Confirm that the production deployment reports success before testing the live storefront.
3. Check the Render API readiness endpoint and the same-origin Pages proxy at `/api/health`.
4. For backend changes, verify the Render deployment's commit SHA and live status.
5. Never use a successful frontend deployment as proof that the API or database is healthy.

Do not store credentials, API tokens, or database connection strings in this document.
