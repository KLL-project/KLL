import 'dotenv/config';
import { PrismaClient as EnquiryClient } from '../generated/kll_enquiry_db';
import { PrismaClient as ContentClient } from '../generated/kll_content_db';
import { PrismaClient as PartnerClient } from '../generated/kll_partner_db';
import { PrismaClient as FeedbackClient } from '../generated/kll_feedback_db';
import { expect, test } from '@playwright/test';
import { dbAdapter } from './db-adapter';

const enquiryDb = new EnquiryClient({ adapter: dbAdapter('KLL_ENQUIRY_DB_DATABASE_URL') });
const contentDb = new ContentClient({ adapter: dbAdapter('KLL_CONTENT_DB_DATABASE_URL') });
const partnerDb = new PartnerClient({ adapter: dbAdapter('KLL_PARTNER_DB_DATABASE_URL') });
const feedbackDb = new FeedbackClient({ adapter: dbAdapter('KLL_FEEDBACK_DB_DATABASE_URL') });
test.afterAll(async () => Promise.all([enquiryDb.$disconnect(), contentDb.$disconnect(), partnerDb.$disconnect(), feedbackDb.$disconnect()]));

test('public contact form writes through the gateway and the row is persisted in MySQL', async ({ page }) => {
  await page.goto('http://127.0.0.1:5500/#/contact');
  const form = page.locator('[data-lead-form]').first();
  await form.locator('[name="name"]').fill('Playwright Enquiry Check');
  await form.locator('[name="phone"]').fill('9876543210');
  await form.locator('[name="email"]').fill('playwright-check@example.invalid');
  await form.locator('[name="interest"]').selectOption({ label: 'Home Loans' });
  await form.locator('[name="subject"]').fill('Automated form persistence check');
  await form.locator('[name="message"]').fill('Disposable browser integration check.');
  await form.locator('[type="submit"]').click();
  await expect(form.locator('.form-status')).toContainText('submitted successfully');
  const reference = (await form.locator('.form-status').innerText()).match(/ENQ-[A-Z0-9-]+/)?.[0];
  expect(reference).toBeTruthy();
  try {
    const saved = await enquiryDb.enquiry.findUnique({ where: { reference } });
    expect(saved?.email).toBe('playwright-check@example.invalid');
    expect(saved?.service).toBe('Home Loans');
  } finally {
    if (reference) await enquiryDb.enquiry.deleteMany({ where: { reference } });
  }
});

test('public blog surfaces show only published database content', async ({ page }) => {
  const blogs = await contentDb.blog.findMany({ where: { status: 'PUBLISHED', publishedAt: { lte: new Date() } }, orderBy: { publishedAt: 'desc' } });
  await page.goto('http://127.0.0.1:5500/#/resources');
  const listing = page.locator('[data-live-blogs]');
  await expect(listing).not.toContainText('Loading published articles');
  const links = listing.locator('a.resources-article');
  await expect(links).toHaveCount(Math.min(blogs.length, 6));
  if (!blogs.length) await expect(listing).toContainText('No approved articles are published yet.');
  else {
    await links.first().click();
    await expect(page.locator('[data-blog-article] h1')).toHaveText(blogs[0].title);
  }
});

test('home renders only active banking partners and approved customer stories', async ({ page }) => {
  const [banking, feedback, testimonials] = await Promise.all([
    partnerDb.partner.findMany({ where: { kind: 'banking', active: true } }),
    feedbackDb.customerFeedback.findMany({ where: { status: 'APPROVED', consent: true } }),
    feedbackDb.testimonial.findMany({ where: { status: 'APPROVED', consent: true } }),
  ]);
  await page.goto('http://127.0.0.1:5500/#/');
  await expect(page.locator('.home-associations')).not.toContainText('Loading active partners');
  await expect(page.locator('.home-review-grid')).not.toContainText('Loading approved customer stories');
  await expect(page.locator('.home-associations > div')).toHaveCount(banking.length);
  await expect(page.locator('.home-review-grid article')).toHaveCount(Math.min(feedback.length + testimonials.length, 6));
});
