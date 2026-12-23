# KLL Responsive Test Report

Date: 2026-12-21  
Branch: `codex/kll-springboot-migration`  
Result: **PASS for registered public routes and the tested admin scope.**

## Viewports

| Name | Width × height |
|---|---:|
| Small mobile | 360 × 800 |
| Mobile | 390 × 844 |
| Large mobile | 430 × 932 |
| Tablet | 768 × 1024 |
| Small desktop | 1366 × 768 |
| Desktop | 1440 × 900 |
| Large desktop | 1920 × 1080 |

## Results

- Playwright rendered all 50 currently registered public routes at all seven sizes (350 route/viewport combinations). Live MySQL had zero published blog records during the run, so the database-driven route inventory had no article details to add.
- No page-level horizontal overflow was found on registered public routes.
- First-party console errors, failed local requests, and HTTP error responses were checked. A missing default favicon request was fixed with a local KLL SVG favicon; the final suite reported no unresolved first-party errors.
- The mobile admin sidebar wraps navigation links within the page. The enquiry table scrolls inside its own container; simulated horizontal wheel input did not move the page. The admin enquiry view passed all seven widths.
- At mobile width, all visible dashboard sections were opened and captured: Enquiries, FAQs, Blogs, Reviews, Company & Services, Partners & Rates, Media, and Users & Roles.
- Responsive screenshots are in `backend/test-results/ui-ux/`; examples include [mobile home](backend/test-results/ui-ux/mobile-home.png), [desktop home](backend/test-results/ui-ux/desktop-home.png), and [mobile admin media](backend/test-results/ui-ux/mobile-admin-media.png).

## Test command and evidence

`$env:PLAYWRIGHT_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'; npm.cmd --prefix backend run test:e2e -- --reporter=list`

Latest full result: **14 passed (58.3s)**. The responsive subset also passed 3/3 after the homepage redesign, verified-rate route, and expanded Loans, Calculators, and Resources dropdowns.

## Scope limits

The seven-size sweep covers all registered public routes and the admin enquiry screen. Other admin sections were each opened at mobile width, but not separately measured at all seven widths. The screenshot set captures representative public pages and every visible admin section at mobile width, not every public page as an image. Accessibility and interaction checks outside the implemented Playwright scope remain open; see `KLL_UI_UX_AUDIT_REPORT.md`.

Homepage screenshot previews are also available at `backend/test-results/ui-ux/home-redesign-desktop.png`, `home-redesign-mobile.png`, and `home-reference-1508x724.png`. The final responsive suite recorded zero horizontal overflow at 360×800, 390×844, 430×932, 768×1024, 1366×768, 1440×900, and 1920×1080. The live homepage currently has no active banking partners, approved testimonials, or published articles, so those sections show empty states.
