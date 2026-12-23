import 'dotenv/config';
import { PrismaClient as EnquiryClient } from '../generated/kll_enquiry_db';
import { expect, test } from '@playwright/test';
import { dbAdapter } from './db-adapter';

const enquiryDb = new EnquiryClient({ adapter: dbAdapter('KLL_ENQUIRY_DB_DATABASE_URL') });
test.afterAll(async () => enquiryDb.$disconnect());

test('existing admin UI signs in, loads database enquiries, exports, and logs out', async ({ page }) => {
  test.setTimeout(60000);
  test.skip(!process.env.KLL_ADMIN_EMAIL || !process.env.KLL_ADMIN_PASSWORD, 'Local admin credentials are not configured in the test environment.');
  await page.goto('http://127.0.0.1:5500/admin-login.html');
  await page.locator('#login-email').fill(process.env.KLL_ADMIN_EMAIL!);
  await page.locator('#login-password').fill(process.env.KLL_ADMIN_PASSWORD!);
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForURL('**/admin.html');
  const token = await page.evaluate(() => sessionStorage.getItem('kll-admin-access'));
  const response = await page.request.get('http://127.0.0.1:5000/api/v1/enquiries', { headers: { Authorization: `Bearer ${token}` } });
  expect(response.ok()).toBe(true);
  const { enquiries } = await response.json();
  await expect(page.locator('#enquiry-rows tr')).toHaveCount(enquiries.length);
  await expect(page.locator('#stat-total')).toHaveText(String(enquiries.length));
  for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 768, height: 1024 }, { width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    await page.mouse.move(viewport.width - 2, viewport.height / 2);
    await page.mouse.wheel(600, 0);
    const dimensions = await page.evaluate(() => { const wrap = document.querySelector('.table-wrap'); return { viewport: window.innerWidth, pageScrollX: window.scrollX, tableScrollsInside: !!wrap && wrap.scrollWidth > wrap.clientWidth && getComputedStyle(wrap).overflowX === 'auto' }; });
    expect(dimensions.pageScrollX, `Admin page must not scroll horizontally at ${viewport.width}px`).toBe(0);
    if (viewport.width <= 430) expect(dimensions.tableScrollsInside, 'Narrow admin table should scroll inside its own region').toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const tabNames = await page.locator('[data-view-tab]:visible').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-view-tab')).filter(Boolean) as string[]);
  for (const tab of tabNames) {
    await page.locator(`[data-view-tab="${tab}"]`).click();
    await expect(page.locator(`[data-admin-view="${tab}"]`).first()).toBeVisible();
    const pageScrollX = await page.evaluate(() => window.scrollX);
    expect(pageScrollX, `Admin ${tab} page should stay within the mobile viewport`).toBe(0);
    await page.screenshot({ path: `test-results/ui-ux/mobile-admin-${tab}.png` });
  }
  await page.locator('[data-view-tab="enquiries"]').click();
  await expect(page.locator('#enquiry-rows tr')).toHaveCount(enquiries.length);
  await page.setViewportSize({ width: 1366, height: 768 });
  const downloadEvent = page.waitForEvent('download');
  await page.locator('#export-button').click();
  expect((await downloadEvent).suggestedFilename()).toBe('kll-enquiries.csv');
  await page.locator('#logout-button').click();
  await page.waitForURL('**/admin-login.html');
});

test('admin updates enquiry status and internal note in MySQL', async ({ page, request }) => {
  const created = await request.post('http://127.0.0.1:5000/api/v1/enquiries', { data: { name: 'KLL Admin Update Check', phone: '+919876543210', email: 'admin-update-check@example.invalid', service: 'Home Loans', message: 'Disposable admin update check.', source: 'automated-test' } });
  expect(created.status()).toBe(201);
  const reference = (await created.json()).reference as string;
  try {
    await page.goto('http://127.0.0.1:5500/admin-login.html');
    await page.locator('#login-email').fill(process.env.KLL_ADMIN_EMAIL!);
    await page.locator('#login-password').fill(process.env.KLL_ADMIN_PASSWORD!);
    await page.locator('#login-form button[type="submit"]').click();
    await page.waitForURL('**/admin.html');
    const row = page.locator('#enquiry-rows tr').filter({ hasText: 'KLL Admin Update Check' });
    await expect(row).toHaveCount(1);
    await row.click();
    await page.locator('#detail-status-select').selectOption('Contacted');
    await page.locator('#detail-notes').fill('Verified through the existing admin dashboard.');
    await page.locator('#save-detail').click();
    await expect(page.locator('#save-feedback')).toHaveText('Saved to database');
    const persisted = await enquiryDb.enquiry.findUnique({ where: { reference } });
    expect(persisted?.status).toBe('CONTACTED');
    expect(persisted?.notes).toBe('Verified through the existing admin dashboard.');
  } finally {
    await enquiryDb.enquiry.deleteMany({ where: { reference } });
  }
});
