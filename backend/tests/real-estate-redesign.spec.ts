import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/#/real-estate';

test('real estate page matches the reference sections with separated hero image and form', async ({ page }) => {
  await page.setViewportSize({ width: 1906, height: 914 });
  await page.goto(pageUrl);
  await expect(page.getByRole('heading', { name: /Find the Right Property.*Buy or Sell with Confidence/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Property Services' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Properties We Support' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Why Choose KLL Property Services?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Simple 6 Step Process' })).toBeVisible();
  await expect(page.locator('.property-reviews')).toContainText(/approved customer stories/i);
  const photo = await page.locator('.property-hero-visual>img').boundingBox();
  const form = await page.locator('.property-enquiry').boundingBox();
  expect(photo && form && photo.x + photo.width).toBeLessThanOrEqual(form?.x ?? 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'test-results/real-estate-redesign-desktop.png' });
});

test('real estate hero stacks safely on mobile and form intent links work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  await page.getByRole('link', { name: /List Your Property/i }).click();
  await expect(page.locator('[name="intent"]')).toHaveValue('Sell');
  const photo = await page.locator('.property-hero-visual>img').boundingBox();
  const form = await page.locator('.property-enquiry').boundingBox();
  expect(photo && form && photo.y + photo.height).toBeLessThanOrEqual(form?.y ?? 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: 'test-results/real-estate-redesign-mobile.png' });
});
