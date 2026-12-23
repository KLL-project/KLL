# KLL API Integration Map

Browser requests use API Gateway port 5000; service ports 5001–5009 are internal.

| Workflow | API | Frontend / evidence | State |
|---|---|---|---|
| Java shadow gateway | `http://127.0.0.1:5100/api/v1/*` | Identity, Enquiry, Content, FAQ, Feedback, Partner and Media route to Java; Media multipart lifecycle and reference-safe deletion passed twice through gateway | Shadow only; frontend remains on Node port 5000 |
| Public enquiries | `POST /api/v1/enquiries` | Contact form; Playwright DB persistence with cleanup | Tested |
| Admin login / refresh / logout | `/api/v1/auth/login`, `/refresh`, `/logout`, `/me`, `/password` | Java shadow integration tests covered login, current user, password, refresh rotation/revocation, logout, user CRUD, role denial and response parity | Java Identity shadow; refresh remains JSON response, UI still uses Node |
| Admin enquiries | `POST/GET /api/v1/enquiries`, `GET /:id`, `PATCH /:id`, `POST /:id/notes`, `GET /export.csv` | Live Java MySQL create/search/page/detail/status/note/assignment/history/CSV; Node saw same record/update | Java Enquiry shadow; test rows preserved |
| Eligibility | `POST /api/v1/eligibility/check` | Public salaried/business form; age/input/formula tested in Chrome | Tested |
| EMI | `POST /api/v1/emi/calculate` | Existing home calculator; three profiles tested | Tested |
| FAQs | `GET /api/v1/faqs` | Existing FAQ route; 91 records, 18 categories, search/filter tested | Tested |
| Blogs | `GET /api/v1/blogs`, `GET /api/v1/blogs/:slug`, CRUD `/api/v1/blogs` | Java live test passed draft privacy, publish, admin authorization and delete | Java Content shadow; frontend still uses Node |
| Services and pages | `/api/v1/services`, `/api/v1/pages/:slug` and admin CRUD | Java endpoints compile; public integration not yet exercised | Partial |
| Feedback/testimonials | `/api/v1/feedback`, `/api/v1/testimonials`, `/api/v1/admin/*` | Java live test passed consent, pending privacy, moderation, public approval and cleanup | Java Feedback shadow; photo cross-service validation remains |
| Partners and rates | `/api/v1/partners/*`, `/api/v1/interest-rates` | Admin CRUD, source verification and publication filters tested | Partial: no approved business data seeded |
| Media | `/api/v1/media`, `/api/v1/admin/media`, `/api/v1/media/public/:id` | Gateway upload/replace/retrieval/moderation/privacy/reference checks passed twice | Partial: local disk only; production storage durability and malware scanning remain unverified |
| Company/About/ITR | `/api/v1/admin/pages`, `/api/v1/pages/:slug` | Generic page CRUD is available | Partial: dedicated fields and public page hydration incomplete |
| Roles | `/api/v1/admin/users`, `/api/v1/admin/roles`, `/api/v1/admin/permissions` | Current role checks and CRUD APIs tested; DB inspection found 0 Permission and 0 RolePermission records | Partial: no approved permission matrix; mappings are not authoritative across services |
| Java eligibility / EMI | Java loan 5103 and EMI 5104 | Live parity to Node; JPA reads current eligibility settings and three EMI profiles | Partial migration; current Java auth and CMS operations not complete |
| Java FAQ | `GET /api/v1/faqs`, `/faqs/page/:slug`, `/admin/faqs`; `POST/PATCH/DELETE /api/v1/faqs` | Java shadow gateway and direct DB-backed integration script; ID ordering matched Node; auth and CRUD passed | Migrated to Java shadow only; no production cutover |
