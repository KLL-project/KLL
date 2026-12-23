# KLL API Integration Map

## Active routing

Browser API requests use same-origin `/api/v1/*`. In development Vite proxies to the Spring Boot gateway at `127.0.0.1:5100`. The gateway forwards to Java services on loopback ports `5101`–`5109`; it does not proxy to a Node API.

| Area | Spring module | Status note |
|---|---|---|
| Authentication and users | `identity` | Validate login, token lifecycle, user and role operations against staging before production. |
| Enquiries | `enquiry` | Contact form and admin enquiry endpoints are backed by the enquiry MySQL schema. |
| Eligibility and loan data | `loan` | Eligibility and loan operations are in the loan service. |
| EMI | `emi` | Calculator operations use the calculator schema. |
| Blogs, services and pages | `content` | Generic content APIs are available; verify public page hydration for each content type. |
| FAQs | `faq` | Public and admin FAQ operations are in the FAQ service. |
| Feedback and testimonials | `feedback` | Approval/moderation endpoints are in the feedback service. |
| Banking partners and interest rates | `partner` | Verify only approved, sourced records are published. |
| Media | `media` | Local disk storage is configurable; production storage durability and malware scanning still need review. |

## Verification limit

This map identifies the active stack and module ownership. It is not a claim that every page workflow, permission edge case or production integration has passed acceptance testing. Confirm all controller operations, MySQL persistence and role restrictions in staging before a traffic cutover.
