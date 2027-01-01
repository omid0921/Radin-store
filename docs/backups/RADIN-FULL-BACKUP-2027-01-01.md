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
