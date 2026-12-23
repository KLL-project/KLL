import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/#/income-tax';

test('income tax page renders the reference sections and fits desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1906, height: 914 });
  await page.goto(pageUrl);
  await expect(page.getByRole('heading', { name: /Income Tax Filing.*Made Simple.*Maximize Your Refund/i })).toBeVisible();
  await expect(page.locator('.income-tax-service-card')).toHaveCount(6);
  await expect(page.locator('.income-tax-process li')).toHaveCount(5);
  await expect(page.getByRole('heading', { name: 'Documents You May Need' })).toBeVisible();
  await expect(page.locator('.income-tax-review-grid')).toContainText(/approved customer stories/i);
  await expect(page.locator('.income-tax-highlights')).not.toContainText(/Guaranteed|31st July 2026/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  const photo = await page.locator('.income-tax-visual>img').boundingBox();
  const form = await page.locator('.income-tax-hero-form').boundingBox();
  expect(photo && form && photo.x + photo.width).toBeLessThanOrEqual(form?.x ?? 0);
  await page.locator('.income-tax-service-card img, .income-tax-documents img').evaluateAll((images) => Promise.all(images.map((image) => image.decode().catch(() => undefined))));
  await page.screenshot({ path: 'test-results/income-tax-redesign-desktop.png' });
});

test('income tax form validates, submits to enquiry API, and stacks on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let enquiryBody: Record<string, unknown> | undefined;
  await page.route('http://127.0.0.1:5000/api/v1/enquiries', async (route) => {
    enquiryBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ reference: 'ENQ-TEST' }) });
  });
  await page.goto(pageUrl);
  await page.getByRole('button', { name: 'Get Started' }).click();
  await expect(page.locator('.income-tax-form-status')).toContainText(/enter your name/i);
  await page.getByLabel('Full Name').fill('Test Customer');
  await page.getByLabel('Mobile Number').fill('9876543210');
  await page.getByLabel('Select ITR Type').selectOption({ label: 'ITR 1 - Salaried' });
  await page.getByRole('button', { name: 'Get Started' }).click();
  await expect(page.locator('.income-tax-form-status')).toContainText('ENQ-TEST');
  const photo = await page.locator('.income-tax-visual>img').boundingBox();
  const form = await page.locator('.income-tax-hero-form').boundingBox();
  expect(photo && form && photo.y + photo.height).toBeLessThanOrEqual(form?.y ?? 0);
  expect(enquiryBody).toMatchObject({ name: 'Test Customer', phone: '+919876543210', service: 'Income Tax', message: expect.stringContaining('ITR 1 - Salaried') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.reload();
  await page.evaluate(() => { history.scrollRestoration = 'manual'; window.scrollTo(0, 0); });
  await page.screenshot({ path: 'test-results/income-tax-redesign-mobile.png' });
});
