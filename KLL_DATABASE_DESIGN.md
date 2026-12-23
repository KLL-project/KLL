# KLL Database Design

## Status

The implementation now has separate Prisma schemas and database URLs for the nine service-owned MySQL 8 databases. `backend/scripts/migrate-all.mjs` generates a first migration for each service and applies it. The local sample app stores JSON enquiry records in `backend/data/enquiries.json`; migration/import scripts preserve this file and import it idempotently after provisioning.

## Service-owned schemas

| Schema | Owner | Main tables |
|---|---|---|
| `kll_identity_db` | Identity service | `admin_users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `refresh_tokens`, `audit_logs` |
| `kll_enquiry_db` | Enquiry service | `enquiries`, `enquiry_notes`, `enquiry_assignments`, `enquiry_status_history` |
| `kll_loan_db` | Loan service | `loan_categories`, `loan_products`, `loan_features`, `loan_documents`, `eligibility_settings`, `eligibility_results` |
| `kll_calculator_db` | EMI service | `emi_settings`, `loan_calculator_profiles` |
| `kll_content_db` | Content service | `website_pages`, `page_sections`, `services`, `blogs`, `blog_categories`, `blog_images`, `itr_content`, `interest_rate_page_content` |
| `kll_faq_db` | FAQ service | `faq_categories`, `faqs`, `faq_page_mappings` |
| `kll_feedback_db` | Feedback service | `customer_feedback`, `testimonials`, `review_approvals` |
| `kll_partner_db` | Partner service | `partner_categories`, `banking_partners`, `insurance_partners`, `bank_loan_rates` |
| `kll_media_db` | Media service | `media_files`, `media_metadata` |

## Shared conventions

- UUID primary keys (`CHAR(36)` initially; `BINARY(16)` may be adopted consistently later).
- `created_at`, `updated_at` UTC timestamps; `deleted_at` nullable for recoverable content.
- Status and publication fields use constrained values, with public queries filtering to published/approved/active records.
- Index foreign keys, slugs, status plus creation/publication dates, and enquiry search identifiers. Use unique normalized email/slug constraints where domain rules allow.
- Media files are stored outside MySQL. The media schema stores opaque storage keys, detected MIME, byte size, checksum, owner, and timestamps.
- Cross-service references are identifiers, not cross-schema foreign keys; services access another service through its API.
- Enquiry records hold source, canonical status, contact values, service reference/label snapshot, assignment and timestamps. Notes and status history are separate appendable tables.
- Eligibility settings are versioned rows with FOIR, income-type age maxima, maturity ages, rate and tenure. The current JSON defaults should seed the first version without changing the formula.
- All schema changes must be forward migrations. Backups are required before one-time import; do not drop or replace `backend/data/enquiries.json`.
- Prisma's MySQL connector did not support the multi-schema layout in this environment; each owned database therefore has an independent Prisma schema/client and its own migration directory.

## Migration sequence

Current Prisma version is 7.10.1. Each service schema uses an independent `prisma.config.ts`-driven URL and MariaDB driver adapter for MySQL. A controlled branch upgrade was built and tested; it has not been merged. Current authorization code reads `UserRole` assignments; `RolePermission` data exists but is not yet the authoritative policy source.

The latest nine-database backup set is at `backend/run/backups/final` with a SHA-256 manifest. Isolated restore is still pending scoped restore credentials and user confirmation; no source database was targeted by restore.

1. Provision MySQL 8 with persistent storage and a non-root application account.
2. Create service schemas and least-privilege service accounts.
3. Apply versioned migrations per schema.
4. Seed only confirmed business configuration and source-derived FAQs; do not seed fabricated customers, testimonials, or lender rates.
5. Import JSON enquiries with stable IDs and a source marker; verify counts and representative checksums before cutover.
6. Back up, run application integration tests, then switch reads/writes. Keep the original JSON backup until post-cutover verification.

The existing local MySQL 8.4.13 instance is reachable at `127.0.0.1:3309` through its existing Docker Desktop container. The KLL databases were provisioned separately from existing AV/social-media databases. Runtime and migration accounts were verified across all nine databases, and per-service migrations were applied. No KLL containers, Compose files, or Dockerfiles were added.
