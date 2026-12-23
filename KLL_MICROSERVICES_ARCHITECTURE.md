# KLL Microservices Architecture

Migration update: the Java counterpart is documented in `KLL_SPRING_BOOT_ARCHITECTURE.md`. Spring Boot 4.2.1 services currently run on loopback shadow ports 5100–5109 while Node remains on 5000–5009. The Java gateway forwards routes not yet migrated to Node. Do not treat the topology below as the final production architecture until parity, security, Flyway and acceptance checks pass.

## Proposed topology

The existing static HTML/CSS/ES-module frontend remains in place and is served by the current application during migration. Ten native Node.js processes sit behind one API Gateway; no containers are used. Services own separate MySQL databases and use internal HTTP APIs; there are no direct cross-service table writes. Each service has an independent Prisma schema and generated client because Prisma's MySQL connector rejected multi-schema. No message broker is proposed initially: synchronous enquiry/content flows do not justify one until notification or background media workloads exist.

```mermaid
flowchart LR
  Browser --> Gateway[API Gateway]
  Gateway --> Identity[Identity and Admin]
  Gateway --> Enquiry[Enquiry]
  Gateway --> Loan[Loan and Eligibility]
  Gateway --> EMI[EMI Calculator]
  Gateway --> Content[Content CMS]
  Gateway --> FAQ[FAQ]
  Gateway --> Feedback[Feedback and Testimonials]
  Gateway --> Partner[Partners and Rates]
  Gateway --> Media[Media]
  Identity --> I[(kll_identity_db)]
  Enquiry --> E[(kll_enquiry_db)]
  Loan --> L[(kll_loan_db)]
  EMI --> C[(kll_calculator_db)]
  Content --> D[(kll_content_db)]
  FAQ --> F[(kll_faq_db)]
  Feedback --> R[(kll_feedback_db)]
  Partner --> P[(kll_partner_db)]
  Media --> M[(kll_media_db)]
```

## Service boundaries

Current verified implementation is on the controlled Prisma 7.10.1 branch. Live verification: 10/10 service readiness checks, 12 Jest/Supertest tests, 12 Playwright tests, and a nine-database hash-manifest backup. Isolated restore remains unrun pending the separately scoped account and confirmation. Role assignments are enforced by name; persisted permission mappings are not yet authoritative.

- Gateway: versioned routing, request IDs, CORS, rate limits, auth verification, consistent errors, request logging. Public API prefix `/api/v1`.
- Identity: password hash, admin users, role/permission checks, JWT access and rotated refresh tokens, audit events.
- Enquiry: public validated submissions and protected search, status history, assignment, notes, CSV export.
- Loan: service catalogue, loan product content, eligibility settings and pure calculation logic.
- EMI: category profiles, validated amortization calculations and protected settings management.
- Content: page sections, services, blogs, ITR content and SEO fields.
- FAQ: complete source FAQ ingestion, category/page mapping, ordering and publication.
- Feedback: private pending submissions and approved public projection; consent tracked for display/photo.
- Partner: independent banking and insurance records and verified lender rate records.
- Media: upload validation and private storage; public serving is limited to published asset references.

Each service exposes `/health` (process health) and `/ready` (dependencies usable). Containers listen only on the Compose network except the gateway. Caddy/Nginx terminates HTTPS at the VPS edge.

## Migration approach

Keep the existing frontend files and existing `server.js` entry during incremental migration. Extract and test eligibility logic first, then route a versioned endpoint through the gateway. Move enquiry persistence only after MySQL migration verification. Do not switch production traffic until import counts and regressions match. Architecture is a target design, not a claim that these services currently exist.

## Current process implementation

The gateway and nine service entry points are in `backend/src/services`. The supervisor in `backend/scripts/supervisor.mjs` starts and respawns each compiled service independently. PowerShell process controls are in the project root. Readiness endpoints check the corresponding real Prisma/MySQL connection. Admin endpoints verify bearer JWT roles.

## Local environment findings

The user enabled access to the existing MySQL container. MySQL 8.4.13 was verified on `127.0.0.1:3309`; the existing container is named `av-microservices-mysql-1`. Nine separate KLL databases/accounts were added without changing the existing AV/social-media databases. KLL services and scripts do not manage containers, and no KLL Docker/Compose files were created.
