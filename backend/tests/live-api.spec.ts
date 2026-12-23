import { test, expect } from '@playwright/test';

test('browser can reach live gateway health and FAQ APIs', async ({ page }) => {
  const docs = await page.goto('/docs');
  expect(docs?.status()).toBe(200);
  const results = await page.evaluate(async () => {
    const health = await fetch('/api/v1/health').then((r) => ({ status: r.status, body: r.json() }));
    const faqs = await fetch('/api/v1/faqs').then((r) => ({ status: r.status, body: r.json() }));
    const docs = await fetch('/openapi.json').then((r) => r.json());
    return { health: { status: health.status, body: await health.body }, faqs: { status: faqs.status, body: await faqs.body }, docs };
  });
  expect(results.docs.info.title).toBe('KLL Financial & Marketing Services API');
  expect(results.health.status).toBe(200);
  expect(results.faqs.status).toBe(200);
  expect(results.faqs.body.faqs).toHaveLength(91);
});
