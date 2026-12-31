# Radin — Design & Product Preservation Register

Last reviewed: 2026-12-31
Working branch: `design/radin-windows11-admin`
Related PR: #281

This register is the preservation baseline for the Radin redesign. It records prior product decisions and the quality bar for future implementation. A visual redesign must improve presentation without silently removing existing capabilities, business rules, data, or workflows.

## 1. Product and brand direction

- Brand: Radin / رادین.
- Slogan: «انتخاب هوشمندانه، خرید مطمئن».
- Ambition: evolve from a local mobile-accessories shop into a trusted, scalable retail and wholesale company, serving Gorgan and customers across Iran.
- Visual direction: premium, bright, modern, precise, calm, editorial and commercially credible.
- Preferred palette: warm white / cream, charcoal, restrained orange and gold accents. Green may be used semantically, not as a dominant decorative theme.
- Avoid: dated template appearance, excessive gradients, blurred color blobs, ornamental circles/sparkles, oversized empty cards, emoji-as-primary-icons, cartoon illustrations, generic stock-art dependence, clutter, tiny text, overflow, and dark admin surfaces.
- Reference quality is the bar, not a requirement to copy another brand. Actual deployed screens must be judged on mobile and desktop; mockups and generated reference images do not count as implementation.

## 2. Experience areas that must remain in scope

### Customer storefront
- Clear brand header, slogan, navigation, search, account, cart and install experience.
- Eight main product categories; camera subcategories remain visible even when empty; removed fire-alarm subcategory must not return.
- Product discovery, category navigation, filters, product details, variants, stock and price visibility, cart and checkout.
- Product imagery must be accurate and high quality; do not imply a product exists or is in stock when it does not.
- Ready-made and custom baskets remain available and useful for combining slow-moving stock with relevant fast-moving items.
- Custom basket minimum: five distinct models.
- Customer browsing is allowed without login; checkout is not guest checkout and requires the established account/OTP flow.
- Public wholesale prices remain hidden. Wholesale access is limited to approved eligible CASH or CREDIT+VERIFIED partners.
- Shipping options and pay-on-delivery carrier charges remain as already specified; do not represent carrier charges as Radin sales revenue.
- Preserve the existing all-Iran sales direction and the current support/contact channels.

### Customer club
- Preserve the six club categories, their 30 subfolders and nine groups.
- Keep the gamified member journey: visible current position (“الان اینجایی”), next levels and goals, daily/weekly missions, progress bars, distance to next reward, available gifts/discounts, treasure chests and level-up celebration.
- Preserve points, rewards, referrals, polls, contests, questions, member feedback and content workflows.
- Practice contests must be clearly labelled as practice and must not imply real points or prizes.
- Weekly appreciation/spotlight: categories can include best suggestion, best answer/comment and helpful participation. Public display name only with member consent and manager approval; gifts must match real budget and stock.
- Club should feel lively and rewarding, but not childish, cartoonish or visually noisy.

### Admin / company workspace
- Admin should feel like a modern professional company operating system, not a stack of generic cards or a dated CRUD panel.
- Bright, readable, fast, responsive and information-dense where useful; independent workspaces with clear navigation.
- Preserve the eight main store-management destinations: overview, products, categories, orders, returns, POS, ready baskets and price settings.
- Editing actions should be placed beside the relevant stock, retail-price and wholesale-price values.
- Preserve existing club workspaces for contests, points, feedback and editorial content.
- Preserve finance, inventory, supplier, cheque, order, return, POS, pricing and reporting capabilities. Do not re-audit or redesign accounting logic unless a new issue is raised.
- Existing accounting chart and rules are considered complete; visual changes must not change posting behavior, account mappings or historical records.

## 3. Commercial and pricing rules — do not change during visual redesign

- Quantity tiers: 1–9 = 4%; 10–99 = 7%; 100+ = 10%.
- Cheque terms add 4% monthly, compounded after the quantity tier.
- Manual and disabled modes and the pricing preview remain.
- One stock identity is product/model + barcode + unified accounting; barcode variants must remain traceable.
- Retail pricing and wholesale approval rules must remain intact.
- Custom-basket discount logic remains tied to FIFO landed profit.
- The four test products / total 85 units previously seeded are sample DB data, not actual inventory.

## 4. Security, checkout and operational safeguards

- No guest checkout.
- Established OTP/session limits must remain: OTP TTL 20 minutes, resend interval 60 seconds, maximum five attempts, sessions 30 days.
- Do not expose private customer details in public invoice verification or club spotlights.
- Do not store raw visitor IP addresses in analytics; visitor identifiers must be one-way hashed. Approximate country/city only where trustworthy provider data exists.
- No production deploy, live database migration, destructive data operation, financial/accounting rule change, or secret rotation without explicit user approval.
- Preview builds must remain isolated from the production API. The PR preview workflow intentionally replaces the API proxy with a 503 stub; do not remove this protection.
- Render API auto-deploy is disabled. A merge to main does not imply a Render release, but Cloudflare Pages workflows may deploy customer-facing PWA changes. Verify workflow triggers before any merge.
- Invoice signing stays inactive until a dedicated strong `RADIN_INVOICE_SIGNING_SECRET` is securely configured. HMAC verification is tamper-evident signing, not a qualified certificate-based legal e-signature service.

## 5. Existing feature work to preserve and track

- PR #280: mysql2 security override to 3.25.0; merged, audit clean.
- PR #281: storefront / club / admin design and club experience work; open, not merged; requires runtime visual QA and redesign refinement.
- PR #282: privacy-conscious analytics and product reactions; draft and based on the design branch. Must be isolated/rebased cleanly before considering merge; additive migration only, no live migration.
- PR #283: sales invoice QR verification and HMAC signature; open, not merged; CI and isolated Pages preview succeeded. API is disabled in Pages preview and signing secret is not configured.
- PR #285 and #286: preview infrastructure and production-API isolation; merged. Preserve both safeguards.
- Preserve prior completed work and fixes including mobile navigation/account panel, ready-basket cards, paginated admin orders, dashboard order counts/history, gallery movement controls and linked cash-chart fix. Do not repeat completed audits without a new reason.

## 6. Design quality bar and implementation method

1. Audit the existing live structure and all prior CSS layers before adding new styles.
2. Avoid layering another decorative stylesheet over the current look. Consolidate conflicting rules and establish a small, coherent design-token system.
3. Prioritize real product photography, strong composition, typography, spacing, hierarchy, navigation and useful interactions over decorative backgrounds.
4. Use consistent iconography; icons should support labels and actions rather than replace them.
5. Design responsive behavior deliberately for small Android screens and desktop.
6. Review every important state: loading, empty, error, success, disabled, permission denied, long text, no image, low stock and out-of-stock.
7. Keep functional behavior and business logic unchanged while redesigning presentation.
8. Test syntax, integrity, accessibility basics, responsive layout and real preview behavior. A passing static check is not visual QA.
9. Keep work on isolated branches and previews. Do not merge a PWA visual change until the preview has been reviewed and the release effect is understood.
10. Update this register when a prior requirement is completed, deferred or deliberately changed. Never silently drop a requirement.

## 7. First findings from the current design branch

The current branch adds further ornamental layers to the storefront and club: radial gradients, decorative circles/sparkles, large rounded surfaces, oversized hero treatments and emoji-led presentation. These choices explain why the current implementation can feel like a colourful illustration/template rather than the premium commercial brand the project needs.

The next design pass should not add more decorative CSS. It should audit the actual page hierarchy and consolidate the existing styling into a restrained, high-quality design system. The first target is the storefront first impression, followed by admin shell/navigation and the club experience. Preserve all underlying workflows.

## 8. Release and change log

- 2026-12-31: Created this preservation register on the isolated design branch. Documentation only; no application code, production environment, database, accounting behavior or secrets changed.


## 9. Detailed visual-architecture audit — 2026-12-31

The first source-level audit confirms that the current visual gap is structural, not just a matter of colour preference:

- `Customer-pwa/index.html` loads 17 separate stylesheets, including multiple overlapping storefront, header, catalog, club and visual-redesign layers.
- `Customer-pwa/admin/admin/styles.css` is 8,958 lines on the design branch. It contains multiple successive redesign generations and repeated responsive overrides. The file is not a single coherent design system.
- The admin stylesheet still contains many legacy visual treatments and later overrides, including dark navigation, gradient panels, decorative hero ornaments and duplicated club-content rules.
- `storefront-experience.css` uses radial/linear decorative backgrounds and large rounded surfaces. The custom basket section adds more decorative circles, sparkles and layered gradient panels.
- `radin-club-experience.css` introduces animated sparkles, floating symbols, gradient hero art and decorative glow. This conflicts with the intended premium, commercially credible direction.
- PR #281 preview deployment itself succeeded at Cloudflare, but its verification step failed because the shared preview workflow incorrectly required invoice-specific `data-order-invoice` and QR assets from every PR. PR #287 fixes this safely: shared admin shell is always checked; QR assets are checked only for invoice-enabled builds. PR #287 was squash-merged to main as `e96e77a621785c5abbe504833481ba2a3a9ea10c`. It changes only the isolated preview workflow and retains the 503 API stub.

## 10. Ten-stage execution plan and status

1. **Preserve the product baseline** — completed in this register; retain all business rules, workflows and earlier feature decisions.
2. **Audit CSS/HTML architecture and identify conflicts** — completed at source level; runtime visual review remains pending.
3. **Repair isolated preview verification** — completed by merged PR #287; rerun PR #281 preview and verify its static assets.
4. **Create a coherent design-token and typography foundation** — next implementation stage; do not add another decorative override layer.
5. **Rebuild the storefront first impression** — header, hero, search, category hierarchy, product cards, trust/service information and responsive behavior; preserve all purchase flows.
6. **Rebuild product discovery and product detail experience** — real product imagery, variants, stock/price clarity, filters, basket and checkout states.
7. **Rebuild admin workspace shell and dashboard** — navigation, hierarchy, density, typography and operational priorities; preserve all eight store-management destinations and existing actions.
8. **Refine each admin workspace** — products, categories, orders, returns, POS, baskets, pricing, suppliers, inventory, finance and club tools; presentation-only changes.
9. **Refine customer club experience** — member journey, missions, rewards, contests, weekly spotlight, polls, referrals and feedback; preserve consent and real-prize rules.
10. **Regression QA and release gate** — mobile and desktop, accessibility, empty/loading/error/success states, functional flows, performance, preview isolation and CI. No production merge/deploy or live migration without explicit approval.

### Current implementation constraints

- PR #281 currently has 24 commits and is 5 commits behind main. Do not merge it directly; first reconcile the branch with main in an isolated way and inspect conflicts.
- PR #282 remains a draft based on PR #281 and is not merge-ready. Rebuild analytics/reactions on a clean main-based branch before review.
- PR #283 remains open and separate. Its backend API is not deployed; the Pages preview disables API access; invoice signing remains inactive until a strong secret is configured securely.
- The preview deployment is for visual/static inspection only. Never log in or attempt operational actions in it while the API stub is active.


### 2026-12-31 implementation update — storefront foundation

- Stage 4 (coherent storefront visual foundation) has begun and the first consolidation is committed as `786fdb0669d46e47744fce3667896951debffa8f`.
- Replaced the accumulated 841-line `radin-2026-photo-editorial.css` override chain with a single editorial system: quiet neutral surfaces, controlled orange/gold accents, stronger typography, consistent product/category cards, photography-led feature panels, and deliberate mobile layouts.
- Preserved the existing storefront markup and behavior, including the header actions, wholesale partnership entry, carousel, search, eight-category catalog, product variants, cable/headphone image framing, ready/custom baskets, club entry, and reduced-motion support.
- CSS structural check: 201 opening and 201 closing braces.
- Isolated Cloudflare preview workflow run `52838583426` succeeded for this exact commit. The workflow verified the admin shell and app script. Preview API remains deliberately disabled with HTTP 503; no production API is reachable.
- Preview alias: https://pr-281-preview.radin-store.pages.dev
- Unique deployment: https://cfebe2e7.radin-store.pages.dev
- This is not yet a full visual/browser QA approval. The user should inspect the preview on an Android phone and desktop before any merge decision.


### 2026-12-31 implementation update — admin, club and branch reconciliation

- The admin workspace shell was consolidated in commit `81065498fb03b6eda335ba8d83bfe43d95a7da6c`: quiet light surfaces, restrained orange accents, independent sidebar/workspace, clearer nav grouping, denser operational dashboard, and a login layout without the decorative hero image. Navigation IDs, page handlers, accounting logic and data workflows were retained.
- The customer club stylesheet was replaced in commit `4927a1e32266ca73f61a374635c240dc66c59661`: dark editorial hero with photography, calmer content cards, simpler contest/poll dialogs, member stats and reward progress. Sparkle/floating ornaments and excessive gradients were removed; existing member, contest, poll and weekly spotlight markup remains.
- Main was reconciled into the design branch with merge commit `29c27783b66d3a214724acb1000e1c726bf08da8`. The branch now includes the main preview workflow and mysql2 security package/lockfile state. It is no longer behind main.
- The first post-refactor Linux CI run exposed stale integrity tests that asserted exact selectors from the replaced legacy CSS. Those assertions were updated to test the new 118px photo frame, cover crop, and two-column basket layout while retaining the functional checks. Test update commit: `33048d38f57412e502c1251eaff5ce54121664d8`.
- Current PR #281 head: `33048d38f57412e502c1251eaff5ce54121664d8`. Latest Linux compatibility run `52839585748` and isolated preview run are in progress. Previous preview run `52839140631` succeeded for the earlier design commit. The current preview must pass before visual approval.

### Analytics/reactions isolation — 2026-12-31

- PR #288: https://github.com/omid0921/Radin-store/pull/288
- Branch: `feature/radin-analytics-clean-20261231`, created directly from current main so analytics does not inherit the design branch.
- Includes hashed visitor/session identifiers, Cloudflare country/city fields, owner-only analytics workspace, 1/7/30/90-day filters, customer-scoped like/dislike votes, additive migration and focused tests.
- Added strict event-type validation and a 600-events/15-minute process-local limiter.
- Fixed a deduplication defect: page and product views for the same path/session must not block each other. Composite uniqueness now includes `eventType`.
- PR #288 preview run `52839519636` succeeded; its API is disabled by the safe preview workflow. Fresh-database migration job in run `52839519061` succeeded; verification job remains in progress at the time of this note.
- PR #288 is not merged. No production migration or deployment has occurred.


### Final checkpoint — 2026-12-31 late session

- Stage 5 (storefront first impression) now has the first full visual pass: premium header/action hierarchy, photographic campaign hero, two primary journeys, search, eight-category grid, product-card treatment, basket collections, and wholesale entry. Full live-data and browser QA remain pending.
- Stage 6 (product detail) has an implementation pass: two-column desktop gallery/details layout, clearer variant and stock selection, prominent add-to-cart action, review form/list, and immersive image viewer with responsive controls. Existing JS behavior and cart/review flows were not changed.
- PWA cache was refreshed to `radin-customer-v152-premium-detail`, runtime cache to `radin-customer-runtime-v34`, editorial stylesheet query to `v144`; the club stylesheet has its own new cache-busting query. The production workflow's expected cache/version checks were updated to match. This only changes the PR branch; the production workflow has not run.
- Current PR #281 head: `7fc7915f79082799af00942247f2b29a630dd77e`. Isolated preview run `52840434446` succeeded; alias https://pr-281-preview.radin-store.pages.dev and unique deployment https://103f1a3b.radin-store.pages.dev. Linux compatibility run `52840434395` succeeded: 513 tests passed, 0 failed; fresh-database migration job succeeded.
- PR #288 latest tested head: `e08961aa1b158278339ef81542c9874bd1ca2b0e`. Linux compatibility run `52840204546` succeeded: 520 tests passed, 0 failed; fresh-database migration job succeeded; isolated preview succeeded. Its latest additions forward country/city only from Cloudflare `request.cf`, not browser-supplied headers.
- PR #281 and PR #288 remain open and unmerged. PR #283 (invoice QR/signature) remains open and unmerged. No production Pages deployment, Render deployment, live migration, accounting change, or live database modification has occurred.
- Remaining before any release: user visual review of the previews; test the complete customer and admin journeys in a separate backend environment; integrate the independent analytics/reactions and invoice branches with the final design branch; verify invoice signing secret handling; then seek explicit release approval.


### 2026-12-31 implementation update — storefront visual consolidation and campaign structure

- Identified the additional `radin-2026-experience-layer.css` as a conflicting last-loaded overlay: it reintroduced green-tinted gradients, oversized rounded panels and a tall full-bleed hero after the consolidated editorial stylesheet. Removed its HTML reference rather than layering more overrides on top.
- Moved the category-heading shortcut and direct category-home button styles into `radin-2026-photo-editorial.css` so both navigation improvements remain intact without the conflicting stylesheet.
- Added a genuine split editorial campaign composition: product photography occupies a dedicated image pane and campaign copy/actions sit in a clean cream-white panel; mobile uses a deliberate stacked image-and-copy layout. Header markup and its recently stabilized placement were not changed.
- Refreshed the PWA shell/runtime cache identifiers and versioned stylesheet URL to `v157` so the preview does not reuse an older cached layout.
- Static checks: CSS braces balanced; old overlay no longer linked; category shortcut styles retained in the consolidated stylesheet. Automated tests and isolated preview deployment are pending for this commit. This is not yet user-approved visual QA and remains isolated from production.
