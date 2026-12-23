# KLL Node.js to Spring Boot Migration

Status: in progress on `codex/kll-springboot-migration`. The existing Node processes remain active; the new Java ports use 5100–5109 for parallel validation. No database cutover or Node retirement has occurred.

## Toolchain decision

- Java: Eclipse Temurin 21.0.13.1 LTS, portable installation under the user profile.
- Maven: Apache Maven 3.10.3, portable installation under the user profile.
- Spring Boot: 4.2.1, compatible with Java 21. The user selected the supported line after review found the final open-source 3.x release is out of support. Springdoc 3.2.1 matches Boot 4.2.
- No Docker, containers, or container test dependencies.

## Endpoint migration inventory

All paths below retain the existing `/api/v1` prefix. Request/response bodies must remain wire-compatible with `backend/src/services/*.ts`; the Spring replacement tests will use those handlers and `backend/tests` as executable reference.

| Owner | Existing endpoint groups | Access | Java destination | Compatibility test |
|---|---|---|---|---|
| Gateway | `GET /api/v1/health`, `GET /openapi.json`; forwarding of identity, enquiry, loan, EMI, content, FAQ, feedback, partner and media prefixes | Health public; forwarded routes inherit service policy | `gateway:5100` | health + per-prefix request/response comparison |
| Identity | `POST /api/v1/auth/login`, `/refresh`, `/logout`; `GET /api/v1/auth/me`; `GET/POST /api/v1/admin/users`; `GET /api/v1/admin/roles`; `PATCH /api/v1/admin/users/:id/role`; `DELETE /api/v1/admin/users/:id` | Login/refresh/logout public; current-user authenticated; user/role administration SUPER_ADMIN | `identity:5101` | login, rotation, revocation, active user and role denial |
| Enquiry | `POST /api/v1/enquiries`; `GET/PATCH /api/v1/enquiries/:id` plus list query | Create public; list/update ENQUIRY_MANAGER | `enquiry:5102` | validation, create/list/update, MySQL persistence and export consumer |
| Loan | `GET /api/v1/loans`, `/api/v1/loans/:slug`, `/api/v1/eligibility/settings`; `POST /api/v1/eligibility/check`; `PATCH /api/v1/eligibility/settings`; admin loan CRUD under `/api/v1/admin/loans` | Public reads/calculation; settings and CMS CONTENT_MANAGER | `loan:5103` | salary/business bounds, formula, assumptions, CRUD, persistence |
| EMI | `GET /api/v1/emi/settings`; `POST /api/v1/emi/calculate`; `PATCH /api/v1/emi/settings/:slug` | Calculate/settings read public; settings update CONTENT_MANAGER | `emi:5104` | home/business/personal boundaries, reducing-balance and zero-rate formula |
| Content | `GET/POST/PATCH/DELETE /api/v1/services`, `/api/v1/admin/services`; `GET /api/v1/blogs`, `/api/v1/blogs/:slug`; admin blog list/create/edit/delete; `GET /api/v1/pages/:slug`; admin page list/create/edit/delete | Published reads public; writes CONTENT_MANAGER | `content:5105` | published filtering, CMS CRUD and source field parity |
| FAQ | `GET /api/v1/faqs`, `/api/v1/faqs/page/:slug`, `GET /api/v1/admin/faqs`; `POST/PATCH/DELETE /api/v1/faqs/:id` | Published reads public; CMS CONTENT_MANAGER | `faq:5106` | count 91, 18 categories, five repeated records preserved and CRUD |
| Feedback | `POST /api/v1/feedback`, `/api/v1/testimonials`; `GET /api/v1/feedback/approved`, `/api/v1/testimonials`; `GET/PATCH/DELETE /api/v1/admin/feedback/:id` and testimonial moderation endpoints | Submit/public-approved public; moderation REVIEW_MANAGER | `feedback:5107` | pending privacy, consent, moderation, edit/delete and persistence |
| Partner | `GET /api/v1/partners/banking`, `/insurance`; admin list by kind; `POST/PATCH/DELETE /api/v1/partners`; public/admin interest-rate reads and `POST/PATCH/DELETE /api/v1/interest-rates` | Public reads filtered; writes CONTENT_MANAGER | `partner:5108` | CRUD, order, verified source/date publication policy |
| Media | `POST /api/v1/media`, customer photo submission, `GET /api/v1/admin/media`, moderation, `GET /api/v1/media/:id`, approved public image reads, `DELETE /api/v1/media/:id` | Upload/list/read/delete CONTENT_MANAGER; customer submit public with consent; public customer image only approved | `media:5109` | image signature/size, consent, approval, reference-protected delete |

Exact request and response schemas are defined by Zod in the existing service source. They will be transcribed to Jakarta validation DTOs and locked with compatibility tests before any gateway route points to Java.

## Migration order and rollback

1. Inventory and preserve source schemas/data; create verified source backups (done; see database migration report).
2. Build Java apps on shadow ports with DDL disabled; do not run Flyway on source schemas.
3. Baseline Flyway only against isolated restore databases after access is authorized; compare schema metadata and counts.
4. Port endpoint groups and run Node-vs-Java response and authorization contract tests.
5. Test all frontend/admin flows against a local shadow gateway and existing DB data, without redirecting the live gateway.
6. Prepare a reviewed gateway switch and rollback package. Obtain explicit user approval before switch or Node retirement.

## Current implementation evidence

- Ten Java modules build on Java 21 / Spring Boot 4.2.1; latest Maven `clean verify` passed and 11 JUnit tests passed.
- Ten Java processes were started on 5100–5109 and all readiness endpoints returned UP. Service readiness checked MySQL.
- The Java gateway routes Identity, Enquiry and FAQ groups to Java on 5101, 5102 and 5106. Other incomplete groups remain forwarded to Node. Identity auth/user/role/token workflows, Enquiry persistence/workflows/export and FAQ parity/admin CRUD tests passed through the Java gateway.
- Java eligibility matches the live Node estimate; Java EMI matches Node with zero delta and reads the three live EMI profiles; Java FAQ reads the 91 existing records across 18 categories and matches Node ordering.

## Remaining limitations

The Node backend remains the implementation for services/blog/pages, feedback/testimonial moderation, partner/rates and media. Java Identity implements authentication and administration, but persisted permission enforcement is not authoritative across all services. Flyway has not been baselined or exercised in an isolated restore, and frontend/admin still use the Node gateway. The nine URLs still resolve to one distinct MySQL username; see `KLL_DATABASE_ACCOUNT_ISOLATION_PLAN.md`. The supplied DEVELOPE.doc is four pages and does not contain the requested six-tips article. See the test report for evidence and limits.

