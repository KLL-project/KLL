# KLL Navigation Test Report

Date: 2026-12-21  
Branch: `codex/kll-springboot-migration`  
Result: **PASS for the active route registry and tested interactions.**

## Verified behavior

- 50 unique registered public routes were opened; the route list is derived from the current service and loan registries plus the 15 current core paths. Live MySQL currently contains zero published blog slugs.
- At every rendered route, Playwright checked anchor labels and destinations. It reports missing destinations/names, `href="#"` placeholders, unknown registered hash routes, and missing in-page anchors.
- The main navigation’s mobile open/close state, link selection, active route, Escape close, and mobile visibility passed.
- The Loans dropdown opened and navigated to Home Purchase Loan; its active state appeared on the destination.
- Browser back, forward, and refresh restored the expected hash route and page heading.
- The shared CTA/footer paths and service cards were included in the link destination scan. Phone, email, and external links were retained as their existing URI types.
- The admin dashboard was signed into; each visible navigation section opened at mobile width. Sign out and redirect to admin login passed in the existing admin test.

## Evidence

The complete Playwright run passed **14/14**. It included enquiry export, enquiry update, FAQ and blog CRUD, partner/rate/media/page/user administration, public enquiry persistence, feedback moderation privacy, and route/navigation checks.

The active navigation and responsive source is in [scripts/app.js](scripts/app.js). Browser coverage is in [responsive-acceptance.spec.ts](backend/tests/responsive-acceptance.spec.ts) and [admin-ui.spec.ts](backend/tests/admin-ui.spec.ts).

## Remaining navigation scope

The brief lists some services and standalone routes absent from the current route registry, including separate Apply Now/Book Consultation/Talk to Expert, Educational Loan, Auto Loan, Partners, Interest Rates, and Testimonials pages. The active app’s existing CTAs and links were checked; this work did not invent routes for missing pages. See the audit report for the full scope statement.
