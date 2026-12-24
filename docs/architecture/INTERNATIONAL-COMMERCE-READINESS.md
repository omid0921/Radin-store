# International Commerce Readiness — Architecture Decision

Status: Accepted as a forward-compatibility direction; implementation is deliberately staged.
Primary market: Iran. Future market candidates: Iraq first, then other markets only after validation.
Decision date: 2026-12-24.

## Goal

Keep Radin's current Iran-first storefront and operations simple while avoiding avoidable architectural lock-in that would make lawful cross-border trade require a major rewrite.

This document is a design constraint, not a declaration that export, foreign payments, or international shipping are currently available.

## Resource budget

The current deployment uses limited/free hosting resources. Therefore:

- Do not add a separate server, database, queue, worker, cron job, or always-on integration for international readiness.
- Do not add runtime translation libraries, currency-rate polling, geolocation, or country-detection requests solely for future readiness.
- Do not preload foreign-language content or large country/region datasets into the customer PWA.
- Keep optional future metadata nullable and load it only in the relevant admin/product detail views.
- Prefer small, indexed relational fields and explicit configuration over JSON blobs that are queried unpredictably.
- Do not add dependencies for capabilities that are not being activated.
- Measure database size, API latency, PWA bundle size, and hosting usage before any later activation.

## Stable identity and market-specific values

- A product and variant keep one Radin identity, SKU/barcode, and inventory ledger.
- A market-specific offer must reference the same variant; it must not create duplicate products or stock.
- Do not reinterpret existing retail/wholesale prices or modify historical orders.
- Future market prices must be separate, explicitly scoped offers with currency and validity dates; no silent currency conversion.
- Currency amounts must use integer minor units or an explicitly documented precision. Never use floating-point arithmetic for money.
- Store the currency code with every future foreign-currency amount and preserve the original transaction amount and currency.

## International data readiness

When an actual business need is approved, add only the fields needed for that workflow:

- Product localization: translated display names/descriptions keyed by language, without replacing the canonical Persian product record.
- Trade classification: HS code, country of origin, brand/manufacturer details, package dimensions/weight, and supporting-document references where relevant.
- Customer/business profiles: country code, legal/business name, language preference, billing/shipping addresses, and verified contact details.
- Addresses: preserve existing Iran address behavior; add country and structured international address fields compatibly rather than changing current required fields abruptly.
- Orders: snapshot market, currency, exchange-rate source/time if conversion is used, shipping terms, and buyer/seller details at order time.
- Export documents: generate proforma invoice, commercial invoice, packing list, and document checklists from verified order snapshots; retain document versions.

Do not collect sensitive business or identity documents until there is an approved workflow, access control, retention policy, and lawful purpose.

## International trade module — future boundary

A future module may contain:
1. Foreign wholesale catalog and customer-specific price visibility.
2. Quote / proforma request workflow.
3. Export order and document preparation.
4. Shipment milestones and tracking references.
5. Settlement reconciliation with the accounting ledger.

It must reuse the existing product, customer, order, inventory, and accounting identities. It must not create a parallel stock or accounting system.

## Compliance and operational gates

No export transaction should be enabled until the target product and route are checked for:

- Iranian export restrictions and required permits.
- Destination-country import rules, product conformity, telecom/radio approvals where applicable.
- Sanctions and counterparty screening obligations.
- Customs classification, origin evidence, duties, and required declarations.
- Lawful payment/settlement route, banking restrictions, and currency controls.
- Carrier acceptance, insurance, packaging, and delivery responsibility.

For Iraq specifically, verify the current requirements with qualified customs/logistics and legal or trade professionals at the time of the transaction. Do not hard-code today's rules as permanent facts.

## Delivery sequence

### Phase 0 — now
- Keep the existing Iran storefront and checkout unchanged.
- Preserve canonical product/variant identities and current accounting.
- Document the international boundary and resource constraints.
- Do not run background jobs or call external trade/payment APIs.

### Phase 1 — after current storefront and accounting stabilization
- Audit product, customer, address, order, pricing, and invoice models.
- Add only backward-compatible nullable fields or small normalized tables justified by an approved use case.
- Add migration tests and regression tests proving existing Iran checkout, pricing, inventory, and accounting are unchanged.
- Keep foreign market features disabled by default.

### Phase 2 — when capital and a real buyer/route exist
- Activate one country and a limited product set.
- Add verified currency pricing, quote workflow, export documents, and manual shipment milestones.
- Reconcile every payment and stock movement through the existing ledger.
- Start with a controlled pilot, not a broad public launch.

### Phase 3 — scale only after evidence
- Automate only repetitive, proven workflows.
- Add integrations only where their maintenance and hosting costs are justified by transaction volume.

## Acceptance criteria

International readiness is successful only if:
- Current Iran sales and admin flows continue to work unchanged.
- One SKU/barcode still maps to one inventory identity.
- No extra always-on service or recurring network request is introduced by readiness alone.
- No foreign price is mistaken for a toman price.
- Historical invoices retain their original values and currency context.
- New optional data does not become required for existing customers or products.
- Each future migration has backup, rollback planning, schema validation, and regression coverage.
