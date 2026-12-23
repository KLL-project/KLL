import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/index.html#/loans';

test('All Loans matches the compact reference layout on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(pageUrl);
  await expect(page.locator('.loan-landing')).toBeVisible();
  await expect(page.getByRole('heading', { name: /All Loan Solutions Under One Roof/i })).toBeVisible();
  await expect(page.locator('.all-loan-card')).toHaveCount(16);
  await expect(page.locator('.loan-landing-why article')).toHaveCount(5);
  await expect(page.locator('.loan-landing .loan-process-grid article')).toHaveCount(5);
  await expect(page.locator('.loan-landing-bottom .loan-faq-section')).toBeVisible();
  await expect(page.locator('.loan-landing-bottom [data-live-faq-category="home-loans"] [data-live-faq-item]')).toHaveCount(6);
  await expect(page.locator('.loan-landing-help')).toBeVisible();
  await page.locator('.all-loan-card>img, .loan-hero-visual img, .loan-landing-help>img').evaluateAll((items) => Promise.all(items.map((image) => (image as HTMLImageElement).decode().catch(() => undefined))));
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'test-results/all-loans-redesign-desktop.png', fullPage: true });
});

test('All Loans stacks cleanly on mobile and keeps loan links usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  await expect(page.locator('.loan-landing')).toBeVisible();
  await expect(page.locator('.all-loan-card')).toHaveCount(16);
  await expect(page.locator('.all-loan-card a[href="#/loans/home-loan"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'test-results/all-loans-redesign-mobile.png', fullPage: true });
});
