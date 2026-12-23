import 'dotenv/config';
import { PrismaClient as ContentClient } from '../generated/kll_content_db';
import { PrismaClient as FaqClient } from '../generated/kll_faq_db';
import { expect, test } from '@playwright/test';
import { dbAdapter } from './db-adapter';

const contentDb = new ContentClient({ adapter: dbAdapter('KLL_CONTENT_DB_DATABASE_URL') });
const faqDb = new FaqClient({ adapter: dbAdapter('KLL_FAQ_DB_DATABASE_URL') });
test.afterAll(async () => { await Promise.all([contentDb.$disconnect(), faqDb.$disconnect()]); });

async function login(page: import('@playwright/test').Page) {
  await page.goto('http://127.0.0.1:5500/admin-login.html');
  await page.locator('#login-email').fill(process.env.KLL_ADMIN_EMAIL!);
  await page.locator('#login-password').fill(process.env.KLL_ADMIN_PASSWORD!);
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForURL('**/admin.html');
}

test('admin FAQ CMS edits, publishes, and deletes a single occurrence without changing imported repeats', async ({ page, request }) => {
  let question = 'Playwright FAQ CMS create check';
  try {
    await login(page);
    await page.locator('[data-view-tab="faqs"]').click();
    await expect(page.locator('#faq-rows tr')).toHaveCount(91);
    await expect(page.locator('#faq-rows')).toContainText('Repeated');
    await page.locator('#faq-search').fill('Balance Transfer');
    await expect.poll(async () => page.locator('#faq-rows tr').count()).toBeLessThan(91);
    expect(await page.locator('#faq-rows tr').count()).toBeGreaterThan(0);
    await page.locator('#faq-search').fill('');
    await expect(page.locator('#faq-rows tr')).toHaveCount(91);
    const token = await page.evaluate(() => sessionStorage.getItem('kll-admin-access'));
    const listing = await request.get('http://127.0.0.1:5000/api/v1/admin/faqs', { headers: { Authorization: `Bearer ${token}` } }).then((response) => response.json());
    expect(listing.categories).toHaveLength(18);
    const category = listing.categories[0];
    await page.locator('#faq-new').click();
    await page.locator('#faq-edit-form [name="categoryName"]').fill(category.name);
    await page.locator('#faq-edit-form [name="categorySlug"]').fill(category.slug);
    await page.locator('#faq-edit-form [name="question"]').fill(question);
    await page.locator('#faq-edit-form [name="answer"]').fill('Draft answer used only for the CMS integration test.');
    await page.locator('#faq-edit-form [name="sortOrder"]').fill('9999');
    await page.locator('#faq-edit-form button[type="submit"]').click();
    await expect(page.locator('#faq-rows tr')).toHaveCount(92);
    const created = await faqDb.faq.findFirst({ where: { question } });
    expect(created?.published).toBe(false);
    let row = page.locator('#faq-rows tr').filter({ hasText: question });
    await row.getByRole('button', { name: 'Edit' }).click();
    question = 'Playwright FAQ CMS edited check';
    await page.locator('#faq-edit-form [name="question"]').fill(question);
    await page.locator('#faq-edit-form [name="answer"]').fill('Edited test answer.');
    await page.locator('#faq-edit-form [name="published"]').check();
    await page.locator('#faq-edit-form button[type="submit"]').click();
    await expect(page.locator('#faq-rows tr').filter({ hasText: question })).toHaveCount(1);
    const edited = await faqDb.faq.findFirst({ where: { question } });
    expect(edited?.published).toBe(true);
    const publicFaqs = await request.get('http://127.0.0.1:5000/api/v1/faqs').then((response) => response.json());
    expect(publicFaqs.faqs.some((item: { question: string }) => item.question === question)).toBe(true);
    row = page.locator('#faq-rows tr').filter({ hasText: question });
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('#faq-rows tr')).toHaveCount(91);
    expect(await faqDb.faq.count()).toBe(91);
  } finally {
    await faqDb.faq.deleteMany({ where: { question: { startsWith: 'Playwright FAQ CMS ' } } });
  }
});

test('admin blog CMS creates a draft, publishes, edits, unpublishes, and deletes an article', async ({ page, request }) => {
  const initialBlogs = await contentDb.blog.count();
  const title = 'Playwright CMS Article Draft';
  const slug = 'playwright-cms-article-draft';
  try {
    await login(page);
    await page.locator('[data-view-tab="blogs"]').click();
    await page.locator('#blog-new').click();
    await page.locator('#blog-edit-form [name="title"]').fill(title);
    await page.locator('#blog-edit-form [name="slug"]').fill(slug);
    await page.locator('#blog-edit-form [name="category"]').fill('CMS test');
    await page.locator('#blog-edit-form [name="content"]').fill('Draft body for an automated CRUD check.');
    await page.locator('#blog-edit-form [name="seoTitle"]').fill('CMS SEO title');
    await page.locator('#blog-edit-form [name="seoDescription"]').fill('CMS SEO description.');
    await page.locator('#blog-edit-form button[type="submit"]').click();
    await expect(page.locator('#blog-rows tr').filter({ hasText: slug })).toHaveCount(1);
    expect((await contentDb.blog.findUnique({ where: { slug } }))?.status).toBe('DRAFT');
    await page.locator('#blog-rows tr').filter({ hasText: slug }).getByRole('button', { name: 'Publish' }).click();
    await expect.poll(async () => (await contentDb.blog.findUnique({ where: { slug } }))?.status).toBe('PUBLISHED');
    expect((await request.get('http://127.0.0.1:5000/api/v1/blogs').then((response) => response.json())).blogs.some((blog: { slug: string }) => blog.slug === slug)).toBe(true);
    const row = page.locator('#blog-rows tr').filter({ hasText: slug });
    await row.getByRole('button', { name: 'Edit' }).click();
    await page.locator('#blog-edit-form [name="title"]').fill('Playwright CMS Article Edited');
    await page.locator('#blog-edit-form [name="status"]').selectOption('DRAFT');
    await page.locator('#blog-edit-form button[type="submit"]').click();
    await expect.poll(async () => (await contentDb.blog.findUnique({ where: { slug } }))?.status).toBe('DRAFT');
    expect((await request.get('http://127.0.0.1:5000/api/v1/blogs').then((response) => response.json())).blogs.some((blog: { slug: string }) => blog.slug === slug)).toBe(false);
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('#blog-rows tr').filter({ hasText: slug }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('#blog-rows tr').filter({ hasText: slug })).toHaveCount(0);
    expect(await contentDb.blog.count()).toBe(initialBlogs);
  } finally {
    await contentDb.blog.deleteMany({ where: { slug } });
  }
});
