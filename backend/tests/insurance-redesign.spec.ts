import { expect, test } from '@playwright/test';

const pageUrl = 'http://127.0.0.1:5500/#/insurance';

test('insurance route renders every section, uses approved data, and fits desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1906, height: 914 });
  await page.goto(pageUrl);
  await expect(page.getByRole('heading', { name: /Secure Today.*Protect Tomorrow.*Insure Your Dreams/i })).toBeVisible();
  await expect(page.locator('.insurance-solution-card')).toHaveCount(6);
  await expect(page.locator('.insurance-solution-photo')).toHaveCount(6);
  await expect(page.locator('.insurance-home-outline')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Why Choose KLL Insurance Services?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Top Plan Highlights' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Plans For Every Stage Of Life' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Insurance Partners' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Simple Process' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frequently Asked Questions' })).toBeVisible();
  await expect(page.locator('.insurance-partner-row')).toContainText(/No active verified partners|Loading verified insurance partners/);
  await expect(page.locator('.insurance-review-grid')).toContainText(/No approved customer stories|Loading approved customer stories/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  const desktopPhoto = await page.locator('.insurance-hero-visual>img').boundingBox();
  const desktopForm = await page.locator('.insurance-quote-card').boundingBox();
  expect(desktopPhoto && desktopForm && desktopPhoto.x + desktopPhoto.width).toBeLessThanOrEqual(desktopForm?.x ?? 0);
  await page.screenshot({ path: 'test-results/insurance-redesign-desktop.png' });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.reload();
  await expect(page.locator('.insurance-solution-card')).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  const tabletPhoto = await page.locator('.insurance-hero-visual>img').boundingBox();
  const tabletForm = await page.locator('.insurance-quote-card').boundingBox();
  expect(tabletPhoto && tabletForm && tabletPhoto.x + tabletPhoto.width).toBeLessThanOrEqual(tabletForm?.x ?? 0);
  await page.screenshot({ path: 'test-results/insurance-redesign-tablet.png' });
});

test('insurance page is responsive on mobile and the quote form submits to the enquiry API', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let enquiryBody: Record<string, unknown> | undefined;
  await page.route('http://127.0.0.1:5000/api/v1/enquiries', async (route) => {
    enquiryBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ reference: 'ENQ-TEST' }) });
  });
  await page.goto(pageUrl);
  await page.getByRole('button', { name: 'Get Free Quote' }).click();
  await expect(page.locator('.insurance-form-status')).toContainText('Please enter your name');
  await expect(page.locator('body.route-insurance .whatsapp-float')).toBeHidden();
  await page.getByLabel('Your Name').fill('Test Customer');
  await page.getByLabel('Mobile Number').fill('9876543210');
  await page.getByLabel('Requirement').selectOption({ label: 'Health Insurance' });
  await page.getByRole('button', { name: 'Get Free Quote' }).click();
  await expect(page.locator('.insurance-form-status')).toContainText('ENQ-TEST');
  const mobilePhoto = await page.locator('.insurance-hero-visual>img').boundingBox();
  const mobileForm = await page.locator('.insurance-quote-card').boundingBox();
  expect(mobilePhoto && mobileForm && mobilePhoto.y + mobilePhoto.height).toBeLessThanOrEqual(mobileForm?.y ?? 0);
  expect(enquiryBody).toMatchObject({ name: 'Test Customer', phone: '+919876543210', service: 'Insurance', message: 'Insurance requirement: Health Insurance' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.reload();
  await expect(page.locator('#insurance-title')).toBeVisible();
  await page.evaluate(() => { history.scrollRestoration = 'manual'; window.scrollTo(0, 0); });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: 'test-results/insurance-redesign-mobile.png' });
});
