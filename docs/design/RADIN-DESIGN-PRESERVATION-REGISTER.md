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
