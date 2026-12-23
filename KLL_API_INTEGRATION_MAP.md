# KLL API Integration Map

## Active routing

Browser API requests use same-origin `/api/v1/*`. In development Vite proxies to the Spring Boot gateway at `127.0.0.1:5100`. The gateway routes requests to Java services on private loopback ports `5101`–`5109`.

| Area | Spring module | Verification note |
|---|---|---|
| Authentication and users | `identity` | Validate login, token lifecycle, user and role operations against staging. |
| Enquiries | `enquiry` | Verify contact submissions and admin enquiry updates persist to MySQL. |
| Eligibility and loans | `loan` | Recheck eligibility inputs, age limits, settings and loan operations. |
| EMI | `emi` | Recheck calculations and stored profiles. |
| Blogs, services and pages | `content` | Verify public page hydration and admin CRUD for each content type. |
| FAQs | `faq` | Verify public listing, categories, CRUD and publication status. |
| Feedback and testimonials | `feedback` | Verify submission consent, moderation and approved-only public visibility. |
| Partners and rates | `partner` | Publish only approved records with verified sources. |
| Media | `media` | Check permissions, moderation, storage durability and deletion references. |

Builds passed locally. This map does not claim all browser workflows, permissions or production integrations passed acceptance testing. Verify each controller operation, MySQL persistence and role restriction in staging before cutover.
