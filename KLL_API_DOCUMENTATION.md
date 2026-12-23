# KLL API Documentation

The native-service implementation uses the versioned `/api/v1` API through port 5000. Swagger UI is served at `/docs` when the gateway is running.

## Spring migration shadow entry

The separate Spring Boot 4.2.1 gateway listens on `127.0.0.1:5100`. Identity, Enquiry, Content, FAQ, Feedback, Partner and Media are implemented to differing tested scopes on ports 5101, 5102, 5105, 5106, 5107, 5108 and 5109. Media multipart upload, retrieval, replacement, moderation and reference-safe delete checks passed twice through the Java gateway. The public frontend remains connected to Node port 5000. Other routes still forward to Node; no production route was changed.

## Versioned service routes

| Service | Routes | Access |
|---|---|---|
| Identity | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `GET/POST /admin/users` | Login public; user administration SUPER_ADMIN |
| Enquiries | `POST /enquiries`, `GET /enquiries`, `GET /enquiries/:id`, `PATCH /enquiries/:id`, `POST /enquiries/:id/notes`, `GET /enquiries/:id/history`, `GET /enquiries/export` | Create public; reads/updates ENQUIRY_MANAGER |
| Loans | `GET /loans`, `GET /loans/:slug`, `GET /eligibility/settings`, `POST /eligibility/check`, `PATCH /eligibility/settings` | Public reads/calculation; settings CONTENT_MANAGER |
| EMI | `GET /emi/settings`, `POST /emi/calculate`, `PATCH /emi/settings/:slug` | Public calculate; settings CONTENT_MANAGER |
| Content | `GET/POST /services`, `PATCH /services/:id`, `GET/POST /blogs`, `GET/PATCH/DELETE /blogs/:id-or-slug`, `GET/PATCH /pages/:slug` | Published reads public; writes CONTENT_MANAGER |
| FAQ | `GET /faqs`, `GET /faqs/page/:slug`, `POST/PATCH/DELETE /faqs/:id` | Published reads public; writes CONTENT_MANAGER |
| Feedback | `POST /feedback`, `GET /feedback/approved`, `POST/GET /testimonials`, `GET/PATCH /admin/feedback`, `GET/PATCH /admin/testimonials` | Submit/read-approved public; moderation REVIEW_MANAGER |
| Partners | `GET /partners/banking`, `GET /partners/insurance`, CRUD `/partners`, `GET/POST/PATCH /interest-rates` | Active/verified reads public; writes CONTENT_MANAGER; live Java CRUD/publication guard test passed |
| Media | `POST /media` (multipart), `POST /media/customer-photo`, `GET /media/:id`, `GET /media/public/:id`, `PUT /media/:id`, `PATCH /admin/media/:id`, `DELETE /media/:id` | Admin writes/preview; customer photo requires consent and moderator approval; PNG/JPEG/WebP/PDF, 10 MB maximum; gateway integration verifies upload, retrieval, replacement, privacy, validation and 409 while referenced |

Admin requests use `Authorization: Bearer <accessToken>`. Refresh tokens rotate and are stored hashed. Responses use JSON and validation errors return HTTP 400. Service health endpoints are local (`/health`, `/ready`); gateway aggregate health is `/api/v1/health`.

### Page-specific FAQ reads

`GET /api/v1/faqs/page/:slug` returns published FAQ records ordered by `sortOrder`, then original `sourceIndex`. Public pages render this response directly; answers are collapsed initially. The `/loans` landing page uses the general `home-loans` category. Current supplied FAQ data contains 91 entries across 18 page categories: `home-loans`, `home-purchase-loans`, `construction-loans`, `top-up-loans`, `balance-transfer`, `under-construction-property`, `commercial-mortgage`, `mortgage-loans`, `residential-mortgage`, `open-plot-mortgage`, `professional-loans`, `ca-loans`, `doctor-loans`, `business-loans`, `personal-loans`, `property-management`, `resources`, and `insurance`. Income Tax uses the supplied `resources` category because the source brief has no separate ITR category. The import source is `backend/data/imports/faqs.json`; the FAQ change does not alter API contracts or database records.

Current limitations: not every public page and admin workflow is wired end to end. Persisted RolePermission records are not authoritative across all services (live DB has 0 Permission and 0 RolePermission rows); permission seed remains blocked pending edits. `KLL_MEDIA_STORAGE_DIR` is local disk and needs production storage/backup acceptance. Complete About/ITR/company settings and frontend/admin migration remain incomplete.

Java shadow FAQ details: `GET /api/v1/admin/faqs` supports `q`, `category`, and `published` filters and returns FAQ rows, active categories, and duplicate groups. `POST /api/v1/faqs` creates an unpublished record by default; `PATCH /api/v1/faqs/{id}` supports category, question, answer, publication and ordering; `DELETE` removes one occurrence. Identity includes login/refresh/logout/me and admin user/role/permission endpoints. Enquiry supports public create, authenticated search/filter/pagination/detail, status, notes, assignment, history and CSV export. Java Content implements blog/service/page CRUD and is live-tested for blog publication/privacy. Java Feedback is gateway-routed and live-tested for consent and moderation. Java Partner implements tested partner/rate CRUD and publication guards. Java Media multipart routes and reference-safe deletion passed gateway integration twice. See `KLL_TEST_REPORT.md` for evidence and remaining limitations.

## Legacy single-server routes

Base URL: the origin serving `server.js` (default `http://localhost:5500`). JSON responses use `Content-Type: application/json`. The current API is unversioned; the `/api/v1` routes in the client brief are a target, not implemented routes.

## Existing routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/login` | Public, throttled | Admin login; body `{email,password}` |
| GET | `/api/session` | Public | Returns `{authenticated}` |
| POST | `/api/logout` | Public | Ends current session |
| POST | `/api/enquiries` | Public | Creates enquiry; required `name`, `phone`, `email`, `interest` or `service`, `message`; optional honeypot `website` |
| GET | `/api/enquiries` | Admin session | Lists enquiries |
| PATCH | `/api/enquiries/:id` | Admin session | Updates `status` and `notes` |

## Eligibility routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/eligibility-settings` | Public | Reads calculation assumptions |
| PATCH | `/api/eligibility-settings` | Admin session | Updates settings (JSON body with all setting keys) |
| POST | `/api/eligibility` | Public | Calculates a preliminary estimate |

Defaults: `maxFoirPercent=60`, salaried/business max age 60/70, interest 8.5%, max tenure 30 years, maturity ages 60/70. Settings persist to `data/eligibility-settings.json`.

Eligibility request example: `{ "incomeType":"Salaried", "age":35, "monthlySalary":100000, "obligations":10000 }`. Optional `interestRate` and `tenureYears` override the defaults for the request. Response includes `eligible`, monthly income, obligations, eligible EMI, eligible loan amount, and assumptions. Invalid inputs return HTTP 400. This estimate is not a loan approval.

Admin endpoints use `Authorization: Bearer <accessToken>` returned by the versioned login route. Keep the legacy routes below separate from the current native-service implementation.

The FAQ importer also writes audit artifacts under `data/imports`; the live MySQL API and admin CMS expose the imported records. The brief-file deletion review found identical top-level/nested copies; no deleted copy was restored or moved.
