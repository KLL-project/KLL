import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/index.html#/contact';

test('contact page keeps its reference sections aligned on desktop and tablet', async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(size);
    await page.goto(pageUrl);
    await expect(page.getByRole('heading', { name: /We’re Here to Help You Every Step of the Way/i })).toBeVisible();
    await expect(page.locator('.contact-info-card')).toHaveCount(4);
    await expect(page.locator('.contact-panel.contact-form-panel')).toBeVisible();
    await expect(page.locator('.contact-panel.contact-location-panel')).toBeVisible();
    await expect(page.locator('.contact-office-card')).toHaveCount(4);
    await expect(page.locator('.contact-benefit-card')).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(pageUrl);
  await page.screenshot({ path: 'test-results/contact-redesign-desktop.png', fullPage: true });
});

test('contact page stacks cleanly on mobile and has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  await expect(page.locator('.contact-hero-image')).toBeVisible();
  await expect(page.locator('[data-lead-form]')).toBeVisible();
  await expect(page.locator('.contact-map iframe')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({ path: 'test-results/contact-redesign-mobile.png', fullPage: true });
});
