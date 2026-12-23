# KLL Database Design

## Active schema ownership

The Java services use nine MySQL 8 schemas. Each service owns its schema and applies versioned Flyway migrations from its Spring module.

| Schema | Spring service | Main data |
|---|---|---|
| `kll_identity_db` | Identity | users, roles, permissions, refresh tokens, audit logs |
| `kll_enquiry_db` | Enquiry | enquiries, notes, assignments and status history |
| `kll_loan_db` | Loan | loan catalogue and eligibility settings/results |
| `kll_calculator_db` | EMI | calculator profiles and settings |
| `kll_content_db` | Content | pages, services, blogs and page content |
| `kll_faq_db` | FAQ | FAQ categories, questions and page mappings |
| `kll_feedback_db` | Feedback | feedback, testimonials and moderation records |
| `kll_partner_db` | Partner | banking/insurance partners and sourced rates |
| `kll_media_db` | Media | media metadata and moderation state |

## Migration and data handling

Flyway SQL is checked in under `backend/spring-backend/<service>/src/main/resources/db/migration/`. Spring Boot runs migrations using `MYSQL_MIGRATION_USER` and `MYSQL_MIGRATION_PASSWORD`; application SQL uses `MYSQL_APP_USER` and `MYSQL_APP_PASSWORD`. Hibernate schema generation stays disabled.

Back up all nine databases and verify restore against isolated schemas before production. Keep imported FAQ and enquiry data intact. Do not seed role permissions, customer records, partner rates, testimonials or claims without approved source data. Database grants and external MySQL configuration are managed by the operator, not the application release.

The current launch configuration supplies one application account to all nine services. Per-service least-privilege accounts and isolated restore verification remain deployment work. No live restore or production traffic change is implied by the presence of migration files.
