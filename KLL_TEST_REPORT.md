# KLL Website QA Report

## Staging release preparation — 2026-12-23

- Frontend production build: **PASS**. Node service build and generated Prisma clients: **PASS**. Java 21 Spring shadow build: **PASS**, 10 modules and 11 JUnit tests.
- `npm.cmd run start:check`: **PASS** against all nine local MySQL schemas using read-only `SELECT 1`; no service was started by this check.
- Staging archive: `releases/KLL-staging-20261223.zip` (**262,191,439 bytes**). SHA-256 verification: **PASS** (`502ED335FFCFD556D13D5394D1D4D05437BA9E939D5A6F0CD497E85CEAC3CA96`). Archive entry inspection: **PASS**, 571 entries; required frontend, gateway, env template and IIS/Nginx templates present. No `.env`, enquiry JSON, uploads, backups or `node_modules` included.
- Archive targets the currently integrated static frontend + Node.js APIs. It is a staging artifact, not a verified React + Spring Boot production release. No server deployment or production traffic change occurred.
- Release build and server setup instructions: [KLL Deployment Guide](KLL_DEPLOYMENT_GUIDE.md); package preparation: `prepare-release.ps1`.
## FAQ acceptance update — 2026-12-22

- Supplied source FAQ lines and the existing import bundle both contain 91 entries across 18 categories; source comparison found no missing or extra questions. The repeated Business Loan question is retained as supplied.
- `node --test tests/faq-import.test.mjs`: **PASS**, 1/1; confirmed all 91 import entries and duplicate flags.
- `npx.cmd playwright test tests/faq-requirements.spec.ts`: **PASS**, 2/2. Verified live API question and answer text in all 18 category responses and checked each category appears on its intended page with all answers collapsed by default.
- FAQ plus affected page regression suite (`faq-requirements`, All Loans, Insurance, Income Tax, Real Estate, Resources): **PASS**, 12/12 after mapping the All Loans landing page to the supplied general Home Loans category.
- New screenshots: [Home Loan FAQs](backend/test-results/ui-ux/faq-home-loans.png), [Insurance FAQs](backend/test-results/ui-ux/faq-insurance.png), [Property FAQs](backend/test-results/ui-ux/faq-property-management.png), [Resources FAQs](backend/test-results/ui-ux/faq-resources.png).
- The Income Tax page uses the supplied Resources category because the pasted brief has no separate ITR FAQ category. No FAQ rows, permissions, or database grants were changed in this pass.

Date: 2026-12-22

## Summary

The current public website build and its public-facing Playwright checks pass. The site is **not fully deployment-ready**: local admin authentication fails for the configured QA account, so admin permissions and dashboard CRUD could not be revalidated. The running application also does not match the requested React + Vite + Spring Boot stack: the frontend is static vanilla JS/HTML/CSS and the live APIs are Node.js/TypeScript. Spring Boot source builds and unit tests pass, but it is not the backend currently serving this website.

No production data was targeted, no admin account/password was changed, no Docker was used, and no production cutover occurred.

## Results

| Area | Result | Evidence |
|---|---|---|
| Frontend build | **PASS** | `npm.cmd run build` completed. |
| Spring Boot build | **PASS** | Java 21 `build-all-services.ps1`: 10 modules built, 11 JUnit tests passed, 0 failures/errors. |
| Public route and UI suite | **PASS** | Playwright: 22/22 passed across About, 15 loan routes, Contact, Eligibility, Income Tax, Insurance, Real Estate, Resources, public-site and API checks. |
| Responsive checks | **PASS** | Core routes checked at seven viewport sizes (360, 390, 430, 768, 1366, 1440, 1920 widths); 15 loan routes checked at four widths. No horizontal overflow or image load failures were reported. |
| Public enquiry forms and persistence | **PASS** | Contact, insurance and income-tax submissions used the real API and were confirmed in MySQL. Disposable test rows were removed afterward. |
| Navigation and browser checks | **PASS** | Public navigation/route acceptance passed, including the Real Estate route and accessible names for image links. |
| Admin login/dashboard/roles | **FAIL / BLOCKED** | Configured admin login returned HTTP 401. Backend Jest: 8/12 passed; all four failures expected admin auth success but received 401. Admin dashboard CRUD and permissions were therefore not verified. |
| Current app stack alignment | **FAIL / BLOCKED** | Runtime is not React + Vite + Spring Boot. The Java stack build is not proof of current frontend integration or deployment readiness. |

## Fixes made

- Set active navigation state correctly for Real Estate and loan routes.
- Removed hardcoded banking-partner marks that were not verified in the live database.
- Added an empty state for Resources when no published blogs exist.
- Fixed responsive test coverage for Real Estate and accessible image-link names.
- Changed feedback test cleanup to sequential deletes to avoid timeout-related cleanup failure.
- Rebuilt the frontend and verified the local pages respond through the existing server.

## Screenshots

Desktop: [Home](backend/test-results/ui-ux/desktop-home.png) · [About](backend/test-results/ui-ux/desktop-about.png) · [Contact](backend/test-results/ui-ux/desktop-contact.png) · [Eligibility](backend/test-results/ui-ux/desktop-eligibility.png) · [Resources](backend/test-results/ui-ux/desktop-resources.png) · [FAQ](backend/test-results/ui-ux/desktop-faq.png) · [Admin login](backend/test-results/ui-ux/desktop-admin-login.png)

Mobile: [Home](backend/test-results/ui-ux/mobile-home.png) · [About](backend/test-results/ui-ux/mobile-about.png) · [Contact](backend/test-results/ui-ux/mobile-contact.png) · [Eligibility](backend/test-results/ui-ux/mobile-eligibility.png) · [Resources](backend/test-results/ui-ux/mobile-resources.png) · [FAQ](backend/test-results/ui-ux/mobile-faq.png) · [Admin login](backend/test-results/ui-ux/mobile-admin-login.png)

## Unresolved blockers

1. Admin QA requires a valid authorized test account. The existing configured login is rejected. I left the credentials and account unchanged because resetting them would alter access.
2. The live stack differs from the requested React + Vite + Spring Boot architecture. Completing the requested full-stack acceptance requires integrating/running that target stack and then repeating the browser/API/database suite against it.
3. `git diff --check` produced line-ending normalization warnings for existing files, but no whitespace errors.

