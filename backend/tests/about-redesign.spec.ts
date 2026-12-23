import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/index.html#/about';

test('About page matches the compact reference composition on desktop', async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    await page.goto(pageUrl);
    await expect(page.getByRole('heading', { name: /Your Financial Growth is Our Responsibility/i })).toBeVisible();
    await expect(page.locator('.about-stat')).toHaveCount(5);
    await expect(page.locator('.about-mission-card')).toHaveCount(2);
    await expect(page.locator('.about-value-card')).toHaveCount(4);
    await expect(page.locator('.about-leader-card')).toHaveCount(4);
    await expect(page.locator('.about-timeline li')).toHaveCount(6);
    const images = page.locator('.about-hero-image, .about-story-visual img, .about-leader-card img');
    await images.evaluateAll((items) => Promise.all(items.map((image) => (image as HTMLImageElement).decode().catch(() => undefined))));
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(pageUrl);
  await page.screenshot({ path: 'test-results/about-redesign-desktop.png', fullPage: true });
});

test('About page remains readable and has no horizontal overflow on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  await expect(page.locator('.about-hero-image')).toBeVisible();
  await expect(page.locator('.about-leader-card')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'test-results/about-redesign-mobile.png', fullPage: true });
});
