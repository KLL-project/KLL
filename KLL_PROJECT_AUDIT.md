# KLL Project Audit

Audit date: 2026-12-21

## Final sprint status

Current implementation and verification evidence are recorded in `KLL_IMPLEMENTATION_REPORT.md` and `KLL_TEST_REPORT.md`. Prisma 7.10.1 was built and tested on `codex/kll-prisma7-jest-security`; 12 Jest/Supertest and 12 Playwright tests passed, all ten service readiness checks passed, and nine live MySQL dumps were hash-verified. Isolated restore, complete role-permission enforcement, complete About/ITR/company CMS integration and production acceptance remain open. Overall status: PARTIALLY COMPLETE; no cutover.

The Node-to-Spring migration is now active on branch `codex/kll-springboot-migration`. Ten Spring Boot 4.2.1/Java 21 services run on shadow ports 5100–5109; Maven clean verify passed with 10 JUnit tests, all ten readiness checks pass, and live Java eligibility, EMI, and FAQ reads match Node. The Spring gateway currently forwards unmigrated operations to Node. Existing frontend routing and source MySQL schemas remain unchanged. See `KLL_NODE_TO_SPRING_BOOT_MIGRATION.md` and `KLL_SPRING_BOOT_ARCHITECTURE.md`.

Client source review update: `references/briefs/DEVELOPE.doc` (4 pages) and `references/briefs/FAQ.doc` (17 pages in the supplied file) were extracted read-only using Microsoft Word automation. The FAQ importer detected 91 entries, retained all 91, mapped them into 18 categories, and flagged 5 repeated question strings. The DEVELOPE brief is functional requirements and does not include a complete home-loan blog article.

## Existing stack and data

- Frontend: hand-written HTML, CSS, and browser ES modules; no frontend framework or framework version.
- Backend: Node.js built-in `node:http` server using ES modules; no backend framework or package dependencies.
- Persistence: `data/enquiries.json`, a JSON array written through a temporary file and rename. No relational database, schema, or migrations exist.
- Static output: `scripts/build-static.mjs` generates reference pages in `client-site`; `server.js` serves that directory and API routes.
- Configuration: business contact and service catalogue in `scripts/config.js`; admin account defaults are in `server.js`, with environment overrides.

## Frontend pages and existing functionality

- `index.html` hosts the hash-routed application. Routes include home, services, loan detail pages, insurance, income tax, property management, contact, about, resources, FAQ, privacy, and terms.
- `admin-login.html` and `admin.html` provide login and enquiry management.
- Loan detail pages are data-driven through `scripts/loan-pages.js` and `scripts/extra-loan-pages.js`; generated HTML is in `client-site`.
- Existing home content includes service cards, an EMI calculator, lead form entry points, partner imagery, blog cards, and testimonial/review content.
- The header includes a loan dropdown, contact navigation, phone link, and consultation CTA. Mobile menu behavior is implemented in the browser app.

## Backend routes

- `GET /api/health`: health response.
- `POST /api/login`, `GET /api/session`, `POST /api/logout`: single configured admin account session.
- `POST /api/enquiries`: validates and persists public enquiries; assigns `ENQ-*` ID, timestamp, and initial `New` status.
- `GET /api/enquiries`: admin session required; lists enquiries.
- `PATCH /api/enquiries/:id`: admin session required; updates status and notes.

## Security and operational findings

- Passwords are scrypt-hashed at process start and compared with a timing-safe operation. Login attempts are throttled in memory; sessions are in-memory and lost on restart.
- Admin cookie is HttpOnly and SameSite=Strict; Secure is set for encrypted requests. There are no roles, persistent admin users, CSRF token, or audit log.
- Public enquiry validation and a honeypot exist. Rate limiting is limited to admin login; public form rate limiting and duplicate/idempotency handling are absent.
- No SQL exists, so SQL injection and SQL migration concerns do not apply. JSON file writes can still race under concurrent requests.
- No secrets were read into this document. The default demo credential is documented by the project itself and must be overridden for deployment.
- The HTTP server listens on `0.0.0.0`, so it should remain local/demo use until production hardening is completed.

## Missing, partial, and unverified requirements

- No backend eligibility calculation, configurable calculator settings, or database-backed settings API.
- EMI interaction exists on the home page, but its limits/defaults are hard-coded in frontend markup; no admin settings integration.
- Admin dashboard manages enquiries only; service/blog/partner/testimonial/feedback/FAQ/interest-rate/contact settings CRUD are absent.
- No feedback submission/upload or approval system. Several pages contain inline testimonial/review arrays; those are not consent-tracked and cannot be moderated centrally.
- No managed blog article pages, interest-rate page, or database-backed FAQ system. The tax/blog content is static; current government/lender information has not been verified.
- The service catalogue is present but has more specialized entries than the client's requested canonical list. Route/card correctness needs individual browser verification.
- Contact form is wired to enquiry API. Phone and WhatsApp links are configured in `scripts/config.js`; WhatsApp prefilled text is not configured globally.
- Address is not confirmed and should not be published as a fact.
- No automated browser test dependencies or test scripts are declared in `package.json`.
- Browser console, responsive breakpoints, all route actions, all API workflows, and security behavior have not yet been comprehensively tested.

## Testing requirements

Run build and HTTP/API smoke checks, validation and authorization checks, numerical EMI/eligibility checks, then browser route/form/mobile tests if a browser automation dependency is available. Report features as NOT TESTED until exercised; do not infer working behavior from visible UI alone.

## Architecture phase

Proposed service ownership and MySQL schema design are documented in `KLL_MICROSERVICES_ARCHITECTURE.md` and `KLL_DATABASE_DESIGN.md`. They are design documents only; no MySQL schemas, migrations, or services have been applied. Docker Desktop's Linux engine could not be reached, and no MySQL client/service was detected.

