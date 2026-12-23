# KLL Client Requirements Checklist

Overall status: **PARTIALLY COMPLETE**. Evidence reflects current code and latest live tests; API existence alone is not treated as completion.

The requested Node-to-Spring migration is in progress on `codex/kll-springboot-migration`. Ten Java 21 / Spring Boot 4.2.1 modules build. Identity, Enquiry, FAQ, Content, Feedback and Partner have live Java shadow routes and passing integration workflows. Loan/eligibility and EMI have Java implementations but gateway calls remain on Node; frontend/admin also remain on Node pending complete endpoint parity.

| Requirement | Status | Evidence / remaining work |
|---|---|---|
| Preserve frontend/admin design | PARTIALLY VERIFIED | Existing design retained; public route overflow checks passed at 3 viewports. Full visual/a11y and admin viewport acceptance remains. |
| MySQL-backed enquiries and persistence | COMPLETED / TESTED (Java shadow API) | Java create/list/search/pagination/detail/status/notes/assignment/history/CSV passed against MySQL; Node read the Java-created record and updates. Test records were preserved. |
| Eligibility and EMI | COMPLETED / TESTED | Salaried/business calculations and invalid bounds tested; three EMI profiles exercised. |
| FAQ import, categories, repeats, page-specific display and search | COMPLETED / TESTED (2026-12-22 FAQ pass) | All 91 supplied questions/answers across 18 categories were compared against the source bundle and public API. All 15 loan pages plus Property/Real Estate, Resources and Insurance now render their own published category from the live FAQ API; Income Tax displays the supplied Resources category because no ITR-specific category is in the brief. All 18 category endpoints and page displays passed Playwright assertions; answers start collapsed. Five original repeated occurrences remain. Java CRUD/search/filter/order/publication and duplicate review are separately tested; no FAQ data records or permissions were changed in this pass. |
| Blog CMS | COMPLETED / TESTED (module scope) | Draft/publish/edit/unpublish/delete passed. Supplied article itself is unavailable and must not be invented. |
| Backend auth and role/permission management | PARTIAL / APPROVAL REQUIRED | Java Identity role workflow and 401/403 role checks passed. Read-only DB check found 3 roles, 0 Permission rows, 0 RolePermission links. A permission matrix would grant/revoke access and needs approved mappings before live assignment; cross-service enforcement remains incomplete. |
| Banking and insurance partner CRUD | PARTIAL / TESTED | JDBC CRUD, logo key, ordering and verified publication guards passed. Actual logo upload/storage and approved business partner data remain outstanding. |
| Interest-rate CRUD | IMPLEMENTED / TESTED | Source, verification and effective dates; public response filters out unverified/inactive/out-of-window rows. No rates published. |
| Media and customer photo | PARTIAL / TESTED | Twice-tested Java gateway upload, validation, replacement, consent/moderation, privacy and cross-service reference-safe deletion passed. Storage is local disk, not replicated production storage; production durability and malware scanning remain unverified. |
| Company settings, About, ITR | PARTIAL | Generic pages API/admin exists, but complete dedicated CMS and public data integration are incomplete. |
| Other admin content modules | PARTIAL | FAQ/blog/pages/services/loans and moderation workflows exist; all client modules and public hydration are not complete. |
| Backup of nine databases | COMPLETED / TESTED | Nine non-empty dumps and SHA-256 manifest generated from live MySQL. |
| Isolated backup restore | BLOCKED / NOT RUN | Needs separate account with only isolated-target DB privileges and explicit confirmation; source DBs untouched. |
| Responsive acceptance | PARTIAL | 35 public routes passed 1366x900, 768x1024, 390x844 overflow checks; full visual and admin matrix outstanding. |
| Prisma/Jest security review | COMPLETED / TESTED ON BRANCH | Prisma 7.10.1 and reviewed transitive overrides; Jest 30.5.2; npm audit reported 0 vulnerabilities. Not merged. |
| DEVELOPE article | BLOCKED | Opened supplied top-level DEVELOPE.doc in Word: 4 pages/498 words, About Us brief content only; no pages 4–5 or titled article. No substitute content created. |
| Spring migration parity | PARTIAL | Identity, Enquiry, FAQ, Content, Feedback, Partner and tested Media workflows passed their integration scripts. Loan/eligibility and EMI remain on Node gateway fallback; frontend/admin still use Node; no production cutover occurred. |
| Database account isolation | BLOCKED | Read-only grant inspection found one account with SELECT/INSERT/UPDATE/DELETE on all nine schemas. No grant changes performed; scoped account plan documented. |
| Brief-file deletions | REVIEWED | Top-level/nested copies were byte-identical; no restore/move performed. |
| Production approval/cutover | NOT READY | Restore, content/business inputs, permission model, full acceptance and deployment controls remain. |

