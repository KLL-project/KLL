import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/#/resources';

test('resources page renders image-led reference sections on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1906, height: 914 });
  await page.goto(pageUrl);
  await expect(page.getByRole('heading', { name: /Knowledge Today.*Better Decisions Tomorrow/i })).toBeVisible();
  await expect(page.locator('.resources-category-card')).toHaveCount(6);
  await expect(page.locator('.resources-category-card img')).toHaveCount(6);
  await expect(page.getByRole('heading', { name: 'Market & Finance Updates' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Popular Tools & Calculators' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Knowledge Center' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frequently Asked Questions' })).toBeVisible();
  await page.locator('.resources-category-card img, .resources-hero-art, .resources-knowledge-grid img, .resources-newsletter>img').evaluateAll((images) => Promise.all(images.map((image) => image.decode().catch(() => undefined))));
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'test-results/resources-redesign-desktop.png', fullPage: true });
});

test('resources page stacks cleanly on mobile and category/search links work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  await page.getByLabel('Search resources').fill('income tax');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.locator('.resources-category-card').nth(2)).toBeVisible();
  await expect(page.locator('.resources-category-card').nth(0)).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.getByLabel('Search resources').fill('');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: 'test-results/resources-redesign-mobile.png', fullPage: true });
});
