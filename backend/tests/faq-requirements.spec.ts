import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = JSON.parse(readFileSync(resolve(__dirname, '../data/imports/faqs.json'), 'utf8')) as {
  detected: number;
  items: Array<{ categorySlug: string; question: string; answer: string }>;
};

const pageRoutes: Record<string, string> = {
  'home-loans': '/loans/home-loan',
  'home-purchase-loans': '/loans/home-purchase-loan',
  'construction-loans': '/loans/self-construction-loan',
  'top-up-loans': '/loans/top-up-loan',
  'balance-transfer': '/loans/home-loan-balance-transfer',
  'under-construction-property': '/loans/loan-against-under-construction-property',
  'commercial-mortgage': '/loans/commercial-mortgage-loan',
  'mortgage-loans': '/loans/mortgage-loan',
  'residential-mortgage': '/loans/residential-mortgage-loan',
  'open-plot-mortgage': '/loans/plot-mortgage-loan',
  'professional-loans': '/loans/professional-loan',
  'ca-loans': '/loans/ca-loan',
  'doctor-loans': '/loans/doctor-loan',
  'business-loans': '/loans/business-loan',
  'personal-loans': '/loans/personal-loan',
  'property-management': '/real-estate',
  resources: '/resources',
  insurance: '/insurance',
};

test('published FAQ API contains every supplied item and preserves its text by category', async ({ request }) => {
  expect(source.items).toHaveLength(source.detected);
  expect(Object.keys(pageRoutes)).toHaveLength(18);

  const response = await request.get('/api/v1/faqs');
  expect(response.ok()).toBeTruthy();
  const { faqs } = await response.json() as { faqs: Array<{ categorySlug: string; question: string; answer: string }> };
  expect(faqs).toHaveLength(source.items.length);

  for (const category of Object.keys(pageRoutes)) {
    const expected = source.items.filter((item) => item.categorySlug === category);
    const result = await request.get(`/api/v1/faqs/page/${category}`);
    expect(result.ok(), `${category} FAQ endpoint`).toBeTruthy();
    const payload = await result.json() as { faqs: Array<{ question: string; answer: string }> };
    expect(payload.faqs, `${category} question count`).toHaveLength(expected.length);
    expect(payload.faqs.map((item) => [item.question, item.answer])).toEqual(expected.map((item) => [item.question, item.answer]));
  }
});

test('every supplied FAQ category is shown on its matching page and starts collapsed', async ({ page }) => {
  for (const [category, route] of Object.entries(pageRoutes)) {
    await page.goto(`http://127.0.0.1:5500/index.html#${route}`);
    const section = page.locator(`[data-live-faq-category="${category}"]`);
    await expect(section, `${category} section on ${route}`).toBeVisible();

    const expected = source.items.filter((item) => item.categorySlug === category);
    const entries = section.locator('[data-live-faq-item]');
    await expect(entries, `${category} entries on ${route}`).toHaveCount(expected.length);
    for (let index = 0; index < expected.length; index += 1) {
      await expect(entries.nth(index).locator('summary')).toHaveText(expected[index].question);
      await expect(entries.nth(index).locator('p')).toHaveText(expected[index].answer);
      await expect(entries.nth(index)).not.toHaveAttribute('open', '');
    }
    if (['home-loans', 'insurance', 'property-management', 'resources'].includes(category)) {
      await page.screenshot({ path: resolve(__dirname, `../test-results/ui-ux/faq-${category}.png`), fullPage: true });
    }
  }
});
