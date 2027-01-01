# Radin full backup checkpoint — 2027-01-01

## Code checkpoint

- Repository: https://github.com/omid0921/Radin-store
- Protected backup branch: `backup/radin-full-2027-01-01-pr294`
- Exact source commit captured before this manifest commit: `ce389eccaa67bb23d1f947bfbe5e7bc8f1a355aa`
- Source PR: #294 (kept open and Draft; not merged)
- Source branch: `feature/radin-live-pulse-autopilot-20261231`
- This Git checkpoint contains the repository state at that commit, including the PWA storefront, admin interface, backend and tracked app assets/files.

## Database backup status

- Production Neon project identified: `Radin-store-db` / `super-lab-16124834`
- Production branch: `br-solitary-salad-be9v5xhp` (`production`)
- A fresh manual snapshot was requested on 2027-01-01 but Neon rejected it because the project's snapshot limit is exceeded.
- A separate no-compute backup branch was requested but Neon rejected it because the project's branch limit is exceeded.
- Existing manual snapshot found: `pre-radin-repair-2026-12-22` (2026-12-22). It is older and is NOT a backup of the 2027-01-01 state.
- No existing snapshots or branches were deleted to make room. Production data was not changed.

## Important scope and recovery notes

- The Git backup is complete for tracked repository content at the exact source commit above.
- The current Android-installable APK has not yet been built; the backed-up app source is the current PWA/app implementation in this repository.
- Database state as of 2027-01-01 is NOT yet independently backed up. Resolve Neon capacity safely, without deleting existing recovery points, then create and verify a fresh snapshot or no-compute branch before any production migration or cutover.
- Render service configuration and secret environment values, Cloudflare Pages/DNS configuration, and any external uploaded files/object storage require separate secure exports/verification. Secrets must never be committed to Git.
- Do not merge PR #294, deploy to Production, run a live migration, alter DNS, or delete existing backups as part of this checkpoint.

## Restore anchor

To recover the source code, check out `backup/radin-full-2027-01-01-pr294` or the exact source commit `ce389eccaa67bb23d1f947bfbe5e7bc8f1a355aa`. The branch includes this manifest as a later documentation-only commit; the original source commit remains its ancestor.


## Read-only inventory verified on 2027-01-01

### Database
- Neon project: `Radin-store-db` — `super-lab-16124834`
- Active production branch: `production` — `br-solitary-salad-be9v5xhp`
- PostgreSQL: 18; reported logical size approximately 41,041,920 bytes.
- Project history retention reported as 21,600 seconds (6 hours); this is not a substitute for an exported backup.
- Existing manual snapshot: `pre-radin-repair-2026-12-22`, dated 2026-12-22.
- Fresh snapshot attempt on 2027-01-01 failed: `snapshots limit exceeded`. Do not delete old snapshots/branches without explicit review.
- Several other similarly named Neon projects were found; the active project above is the one whose production branch is ready and recently active. Other projects/branches include archived copies; do not mistake them for current production.

### Uploaded product images
- Neon Object Storage bucket: `radin-product-images` (public_read)
- Verified inventory: 90 WebP objects, total 2,646,898 bytes; newest listed object timestamp 2026-12-27.
- The image files themselves are NOT yet copied into this Git backup or to the user's phone. This inventory is a record only.

### Render backend
- Service: `Radin-store` — `srv-dc46a0c9v7es73e08d60`
- URL: `https://radin-store.onrender.com`
- Repository: `omid0921/Radin-store`; root directory `backend/`; configured branch `main`.
- Auto deploy is off; current service configuration is on Render.
- Environment variable names inventoried (values intentionally not exported into Git): `AWS_ACCESS_KEY_ID`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_SECRET_ACCESS_KEY`, `CORS_ORIGIN`, `DATABASE_URL`, `GITHUB_BRANCH`, `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_TOKEN`, `JWT_SECRET`, `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`, `OTP_HMAC_SECRET`, `OWNER_BOOTSTRAP_SECRET`, `RADIN_ADMIN_ALERT_PHONE`, `RADIN_AI_MODEL`, `RADIN_PAGES_PROXY_SECRET`, `RADIN_PRODUCT_IMAGE_BUCKET`, `SMS_GATEWAY_PASSWORD`, `SMS_GATEWAY_USERNAME`.
- Secret values must be saved securely by the account owner from the Render Dashboard; they must never be committed to this repository.

## Still required before this can be called a complete, phone-restorable backup

1. Export the current production database to a portable PostgreSQL dump and verify it can be read/restored. The current Neon snapshot quota blocked a fresh snapshot.
2. Download all 90 object-storage image files and verify their count/checksums.
3. Securely preserve Render secret values and full service settings outside Git (password manager or encrypted local file).
4. Export/record Cloudflare Pages project settings, custom domains, DNS records, and relevant build configuration.
5. Create one archive containing the Git source snapshot, database dump, image assets, configuration inventory, and restore instructions; download it into the Android `Radin` project folder.
6. Test the restore procedure on a non-production target before any site cutover.

Until all six items are verified, this checkpoint is a code backup plus an infrastructure inventory, NOT a complete restorable backup.
