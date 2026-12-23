import 'dotenv/config';
import { expect, test } from '@playwright/test';

async function login(page: import('@playwright/test').Page) {
  await page.goto('http://127.0.0.1:5500/admin-login.html');
  await page.locator('#login-email').fill(process.env.KLL_ADMIN_EMAIL!);
  await page.locator('#login-password').fill(process.env.KLL_ADMIN_PASSWORD!);
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForURL('**/admin.html');
}

test('admin partner, rate, media, page, and user role screens create and remove live MySQL records', async ({ page }) => {
  const suffix = Date.now().toString(); const partnerName = `Test partner ${suffix}`; const pageSlug = `about-test-${suffix}`; const email = `admin-test-${suffix}@example.invalid`;
  let partnerId = ''; let rateId = ''; let mediaId = ''; let userId = '';
  try {
    await login(page);
    await page.locator('[data-view-tab="media"]').click();
    await page.locator('#media-upload-form input[type="file"]').setInputFiles({ name: `logo-${suffix}.png`, mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=', 'base64') });
    await page.locator('#media-upload-form button[type="submit"]').click();
    await expect(page.locator('#media-rows')).toContainText(`logo-${suffix}.png`);
    const media = await page.evaluate(async () => { const r = await window.kllAdminRequest('/api/v1/admin/media'); return (await r.json()).media[0]; }); mediaId = media.id;

    await page.locator('[data-view-tab="partners"]').click();
    await page.locator('#partner-new').click();
    await page.locator('#json-edit-form textarea[name="json"]').fill(JSON.stringify({ kind: 'banking', name: partnerName, logoKey: mediaId, website: null, sourceUrl: 'https://example.invalid/verified-partner', verifiedAt: new Date().toISOString(), sortOrder: 99999, active: true }));
    await page.locator('#json-edit-form button[type="submit"]').click();
    await expect(page.locator('#partner-rows')).toContainText(partnerName);
    const partnerRow = page.locator('#partner-rows tr').filter({ hasText: partnerName }); partnerId = await partnerRow.getAttribute('data-record-id') || '';
    expect(partnerId).not.toBe('');
    const publicPartner = await page.request.get('http://127.0.0.1:5000/api/v1/partners/banking');
    expect((await publicPartner.json()).partners.some((item: { id: string }) => item.id === partnerId)).toBe(true);

    await page.locator('#partner-type').selectOption('rates'); await page.locator('#partner-new').click();
    await page.locator('#json-edit-form textarea[name="json"]').fill(JSON.stringify({ partnerId, loanType: `Test loan ${suffix}`, minRate: 8, maxRate: 9, processingFees: null, effectiveFrom: new Date(Date.now() - 3600000).toISOString(), effectiveTo: null, verifiedAt: new Date().toISOString(), sourceUrl: 'https://example.invalid/test-rate', active: true }));
    await page.locator('#json-edit-form button[type="submit"]').click();
    await expect(page.locator('#partner-rows')).toContainText(`Test loan ${suffix}`);
    const rateRow = page.locator('#partner-rows tr').filter({ hasText: `Test loan ${suffix}` }); rateId = await rateRow.getAttribute('data-record-id') || '';
    expect(rateId).not.toBe('');
    expect((await (await page.request.get('http://127.0.0.1:5000/api/v1/interest-rates')).json()).rates.some((item: { id: string }) => item.id === rateId)).toBe(true);
    page.once('dialog', (dialog) => dialog.accept()); await rateRow.getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('#partner-rows')).not.toContainText(`Test loan ${suffix}`); rateId = '';
    await partnerTypeBanking(page);
    const savedPartnerRow = page.locator('#partner-rows tr').filter({ hasText: partnerName }); page.once('dialog', (dialog) => dialog.accept()); await savedPartnerRow.getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('#partner-rows')).not.toContainText(partnerName); partnerId = '';

    await page.locator('[data-view-tab="catalog"]').click(); await page.locator('#cms-new').click();
    await page.locator('#json-edit-form textarea[name="json"]').fill(JSON.stringify({ slug: pageSlug, content: { title: 'Acceptance page', body: 'Disposable CMS check.' }, published: true }));
    await page.locator('#json-edit-form button[type="submit"]').click(); await expect(page.locator('#cms-rows')).toContainText(pageSlug);
    expect((await (await page.request.get(`http://127.0.0.1:5000/api/v1/pages/${pageSlug}`)).json()).page.content.title).toBe('Acceptance page');
    const cmsRow = page.locator('#cms-rows tr').filter({ hasText: pageSlug }); page.once('dialog', (dialog) => dialog.accept()); await cmsRow.getByRole('button', { name: 'Delete' }).click(); await expect(page.locator('#cms-rows')).not.toContainText(pageSlug);

    await page.locator('[data-view-tab="users"]').click(); await page.locator('#user-new').click();
    await page.locator('#user-edit-form [name="email"]').fill(email); await page.locator('#user-edit-form [name="displayName"]').fill('Playwright Role Test'); await page.locator('#user-edit-form [name="password"]').fill('KLL-playwright-role-test-2026!'); await page.locator('#user-edit-form [name="role"]').selectOption('CONTENT_MANAGER'); await page.locator('#user-edit-form button[type="submit"]').click();
    const userRow = page.locator('#user-rows tr').filter({ hasText: email }); await expect(userRow).toContainText('CONTENT_MANAGER'); userId = await userRow.getAttribute('data-user-id') || ''; expect(userId).not.toBe('');
    page.once('dialog', (dialog) => dialog.accept()); await userRow.getByRole('button', { name: 'Delete' }).click(); await expect(page.locator('#user-rows')).not.toContainText(email); userId = '';

    await page.locator('[data-view-tab="media"]').click(); const mediaRow = page.locator('#media-rows tr').filter({ hasText: `logo-${suffix}.png` }); page.once('dialog', (dialog) => dialog.accept()); await mediaRow.getByRole('button', { name: 'Delete' }).click(); await expect(page.locator('#media-rows')).not.toContainText(`logo-${suffix}.png`); mediaId = '';
  } finally {
    const token = await page.evaluate(() => sessionStorage.getItem('kll-admin-access'));
    if (token) for (const [id, path] of [[rateId, '/api/v1/interest-rates'],[partnerId, '/api/v1/partners'],[userId, '/api/v1/admin/users'],[mediaId, '/api/v1/media']] as const) if (id) await page.request.delete(`http://127.0.0.1:5000${path}/${id}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined);
    if (token) await page.request.delete(`http://127.0.0.1:5000/api/v1/pages/${pageSlug}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined);
  }
});

async function partnerTypeBanking(page: import('@playwright/test').Page) { await page.locator('#partner-type').selectOption('banking'); }
