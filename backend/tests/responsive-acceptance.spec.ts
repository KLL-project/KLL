import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { loanPages } from '../../frontend/scripts/loan-pages.js';
import { services } from '../../frontend/scripts/config.js';
import { PrismaClient as ContentClient } from '../generated/kll_content_db';
import { dbAdapter } from './db-adapter';

const coreRoutes = ['/', '/services', '/loans', '/about', '/contact', '/insurance', '/income-tax', '/property-management', '/real-estate', '/resources', '/faq', '/feedback', '/eligibility', '/interest-rates', '/privacy', '/terms', '/calculators'];
const routes = [...new Set([...coreRoutes, ...services.map((item) => `/service/${item.slug}`), ...loanPages.flatMap((page) => [page.route, ...(page.aliases || [])])])];
const contentDb = new ContentClient({ adapter: dbAdapter('KLL_CONTENT_DB_DATABASE_URL') });
test.afterAll(async () => contentDb.$disconnect());
const viewports = [
  { name: 'mobile-small', width: 360, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
  { name: 'mobile-large', width: 430, height: 932 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop-small', width: 1366, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'desktop-large', width: 1920, height: 1080 },
];

test('all actual public routes render without overflow or first-party browser errors at all required viewport sizes', async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error' && (!message.location().url || message.location().url.startsWith('http://127.0.0.1:5500'))) errors.push(`console: ${message.text()} @ ${message.location().url}`); });
  page.on('requestfailed', (failed) => { if (failed.url().startsWith('http://127.0.0.1:5500')) errors.push(`request: ${failed.url()} (${failed.failure()?.errorText})`); });
  page.on('response', (response) => { if (response.url().startsWith('http://127.0.0.1:5500') && response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`); });
  const blogs = await contentDb.blog.findMany({ where: { status: 'PUBLISHED', publishedAt: { lte: new Date() } }, select: { slug: true } });
  const blogRoutes = blogs.map((blog) => `/blog/${encodeURIComponent(blog.slug)}`);
  const completeRoutes = [...new Set([...routes, ...blogRoutes])];
  const routeSet = new Set(completeRoutes);
  await page.goto(`http://127.0.0.1:5500/index.html#${completeRoutes[0]}`);
  for (const [index, route] of completeRoutes.entries()) {
    if (index) {
      await page.evaluate((nextRoute) => { location.hash = `#${nextRoute}`; }, route);
      await page.waitForTimeout(0);
    }
    const linkIssues = await page.locator('a').evaluateAll((elements, knownRoutes) => elements.flatMap((element) => {
      const href = element.getAttribute('href') || '';
      const label = element.getAttribute('aria-label') || element.textContent?.trim() || element.querySelector('img')?.getAttribute('alt')?.trim() || '';
      if (!href) return ['link without destination'];
      if (!label) return [`unnamed link to ${href}`];
      if (href.startsWith('#/')) return (knownRoutes as string[]).includes(href.slice(1)) ? [] : [`unknown route ${href}`];
      if (href.startsWith('#') && href.length > 1) return document.getElementById(decodeURIComponent(href.slice(1))) ? [] : [`missing in-page target ${href}`];
      return href === '#' ? ['placeholder link'] : [];
    }), [...routeSet]);
    expect(linkIssues, `${route} contains invalid or unnamed internal links`).toEqual([]);
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect(page.locator('#main')).toBeVisible();
      await expect(page.locator('#main h1').first(), `${route} has no visible page heading at ${viewport.name}`).toBeVisible();
      const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }));
      expect(dimensions.document, `${viewport.name} ${route} overflowed (${dimensions.document}/${dimensions.viewport})`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  }
  expect(errors, 'No first-party browser errors or failed local requests on public routes').toEqual([]);
});

test('primary navigation, mobile menu, dropdown, browser history and direct refresh work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5500/index.html#/');
  const menu = page.locator('.menu-button');
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Contact Us' }).click();
  await expect(page).toHaveURL(/#\/contact$/);
  await expect(page.locator('.primary-nav a[href="#/contact"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.menu-button')).toHaveAttribute('aria-expanded', 'false');
  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
  await page.goForward();
  await expect(page).toHaveURL(/#\/contact$/);
  await page.reload();
  await expect(page.locator('#main h1').first()).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:5500/index.html#/');
  const loansMenu = page.locator('.primary-nav details').filter({ has: page.locator('summary', { hasText: 'Loans' }) });
  await loansMenu.locator('summary').click();
  await page.getByRole('link', { name: 'Home Purchase Loan', exact: true }).click();
  await expect(page).toHaveURL(/#\/loans\/home-purchase-loan$/);
  await expect(loansMenu).toHaveClass(/nav-active/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5500/index.html#/about');
  await page.locator('.menu-button').click();
  await expect(page.locator('#primary-nav')).toHaveClass(/open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#primary-nav')).not.toHaveClass(/open/);
});

test('desktop and mobile screenshots cover representative public and admin pages', async ({ page }) => {
  for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const route of ['/', '/about', '/contact', '/resources', '/faq', '/eligibility']) {
      await page.goto(`http://127.0.0.1:5500/index.html#${route}`);
      await expect(page.locator('#main')).toBeVisible();
      await page.screenshot({ path: `test-results/ui-ux/${viewport.name}-${route === '/' ? 'home' : route.slice(1)}.png`, fullPage: true });
    }
    await page.goto('http://127.0.0.1:5500/admin-login.html');
    await expect(page.locator('#login-form')).toBeVisible();
    await page.screenshot({ path: `test-results/ui-ux/${viewport.name}-admin-login.png`, fullPage: true });
  }
});
