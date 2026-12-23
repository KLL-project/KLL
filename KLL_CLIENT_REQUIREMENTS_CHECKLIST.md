# KLL Client Requirements Checklist

Updated: 2026-12-23

| Requirement | Status | Notes |
|---|---|---|
| React + Vite frontend | PARTIAL | React/Vite build passes; page templates still use the existing renderer while conversion to JSX continues. |
| Spring Boot + Java 21 backend | PARTIAL | Gateway and nine service modules package successfully; final package run skipped tests. |
| MySQL persistence and Flyway | NOT VERIFIED ON STAGING | Nine migrations are present. No live deployment or database migration was run in this update. |
| Enquiry forms and admin workflow | NOT RETESTED | Must verify against the Spring gateway and staging database. |
| Loan eligibility and EMI | NOT RETESTED | Java modules exist; current browser/API parity needs revalidation. |
| FAQs, blogs, pages, media, partners | NOT RETESTED | Exercise public and admin operations, moderation and authorization on staging. |
| Approved data and role matrix | BLOCKED | Do not seed testimonials, partner claims/rates or change roles/permissions without approved source data. |
| Responsive and cross-browser QA | NOT RETESTED | Prior browser evidence predates the React/Vite entry and Spring-only routing. |
| Security, backups and rollback | BLOCKED | Verify account privileges, TLS, token/CSRF policy, media durability, backup restore and rollback. |
| Production approval/cutover | NOT READY | No production deployment or traffic switch occurred. |

The old Node API, Prisma implementation and backend Node test harness were removed. Node/npm remains only for the React/Vite frontend toolchain.
