# KLL Spring Boot Architecture

## Status

Migration is being developed in `codex/kll-springboot-migration`. Node remains available for compatibility checks and rollback. Java shadow ports are 5100–5109; existing Node ports 5000–5009 remain untouched. The frontend is unchanged. After the latest clean build, Java services could not all pass readiness because MySQL reported a communications link failure; recheck service health when the external database is reachable.

## Platform choice

Spring Boot 4.2.1, Java 21 LTS, Maven 3.10.3 and Springdoc OpenAPI 3.2.1. Java/Maven are portable user-profile tools. Boot 4.2.1 and Springdoc 3.2.1 were selected for current compatibility; the open-source Spring Boot 3.5 line is out of support. Spring Cloud is not needed for the first migration pass; a small MVC gateway can preserve existing routes without introducing another release train.

## Services

| Service | Shadow port | Database | Responsibility |
|---|---:|---|---|
| API Gateway | 5100 | none | public API forwarding, health, request tracing |
| Identity | 5101 | `kll_identity_db` | users, roles, permission enforcement, JWT and refresh tokens |
| Enquiry | 5102 | `kll_enquiry_db` | enquiries, notes, assignments and history |
| Loan | 5103 | `kll_loan_db` | loan catalog, eligibility settings and calculation |
| EMI | 5104 | `kll_calculator_db` | profiles and EMI calculation |
| Content | 5105 | `kll_content_db` | services, blogs, About/ITR/company pages |
| FAQ | 5106 | `kll_faq_db` | FAQ data, categories and publication |
| Feedback | 5107 | `kll_feedback_db` | feedback, testimonials and moderation |
| Partner | 5108 | `kll_partner_db` | banking/insurance partner and verified interest rates |
| Media | 5109 | `kll_media_db` | upload metadata, moderation and image access |

Each service must have its own repository and only use its owned database. Gateway/service calls use HTTP; no service directly writes another service’s tables. JPA schema generation is disabled. Database URLs and service credentials are injected through process environment and never logged. The current nine URLs map to one distinct MySQL username, so isolated least-privilege accounts per service remain a requirement. Flyway remains disabled against existing source databases until an isolated baseline is verified.

## Current migration boundary

Java implementations currently include eligibility calculation/settings read, EMI profile read/calculation, Identity auth/user/role/permission management, Enquiry workflows, and FAQ public/admin operations. The Java gateway routes Identity, Enquiry and FAQ groups to Java; remaining business groups shadow-forward to Node. Live Identity and Enquiry workflows plus FAQ parity/CRUD passed. Full permission-matrix enforcement across services, other CMS, moderation, partner/rates and media remain unported. All ten Java health/readiness endpoints are verified; this does not establish complete endpoint parity.

## Security boundary

Identity issues short-lived JWT access tokens and rotates/revokes hashed refresh tokens. Services enforce authorization server-side. Role names alone are not the final policy design: migration must enforce the existing role-permission mapping with method-level authorization. Cookie mode requires CSRF protection. Health endpoints disclose only service state. File storage must be durable and private before production.

## Windows operations

`build-all-services.ps1` and Java service start/stop/restart/health scripts manage only tracked Java child processes and logs. They do not stop the current Node processes or external MySQL. Readiness must include a database probe when the service has a configured datasource.

