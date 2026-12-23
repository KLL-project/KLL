import 'dotenv/config';
import { PrismaClient as FeedbackClient } from '../generated/kll_feedback_db';
import { expect, test } from '@playwright/test';
import { dbAdapter } from './db-adapter';

const feedbackDb = new FeedbackClient({ adapter: dbAdapter('KLL_FEEDBACK_DB_DATABASE_URL') });
test.afterAll(async () => feedbackDb.$disconnect());

test('feedback and testimonial submissions remain private until a review manager approves them', async ({ page, request }) => {
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:5500/#/feedback');
    const feedback = page.locator('[data-customer-submission="feedback"]');
    await feedback.locator('[name="displayName"]').fill('Playwright Feedback Check');
    await feedback.locator('[name="profession"]').selectOption('Business');
    await feedback.locator('[name="phone"]').fill('9876543210');
    await feedback.locator('[name="email"]').fill('feedback-check@example.invalid');
    await feedback.locator('[name="rating"]').selectOption('5');
    await feedback.locator('[name="feedback"]').fill('Temporary approval workflow test.');
    await feedback.locator('[name="consent"]').check();
    await feedback.locator('[type="submit"]').click();
    await expect(feedback.locator('[data-submission-status]')).toContainText('pending administrator approval');

    const feedbackRow = await feedbackDb.customerFeedback.findFirst({ where: { email: 'feedback-check@example.invalid' }, orderBy: { createdAt: 'desc' } });
    expect(feedbackRow?.status).toBe('PENDING');
    expect(feedbackRow?.consent).toBe(true);
    const publicFeedback = await request.get('http://127.0.0.1:5000/api/v1/feedback/approved').then((response) => response.json());
    expect(publicFeedback.feedback.some((item: { displayName: string }) => item.displayName === 'Playwright Feedback Check')).toBe(false);
    const testimonial = page.locator('[data-customer-submission="testimonial"]');
    await testimonial.locator('[name="displayName"]').fill('Playwright Testimonial Check');
    await testimonial.locator('[name="text"]').fill('Temporary testimonial moderation workflow check.');
    await testimonial.locator('[name="consent"]').check();
    await testimonial.locator('[type="submit"]').click();
    await expect(testimonial.locator('[data-submission-status]')).toContainText('pending administrator approval');
    const testimonialRow = await feedbackDb.testimonial.findFirst({ where: { displayName: 'Playwright Testimonial Check' }, orderBy: { updatedAt: 'desc' } });
    expect(testimonialRow?.status).toBe('PENDING');
    expect(testimonialRow?.consent).toBe(true);
    const publicTestimonials = await request.get('http://127.0.0.1:5000/api/v1/testimonials').then((response) => response.json());
    expect(publicTestimonials.testimonials.some((item: { displayName: string }) => item.displayName === 'Playwright Testimonial Check')).toBe(false);

    await page.goto('http://127.0.0.1:5500/admin-login.html');
    await page.locator('#login-email').fill(process.env.KLL_ADMIN_EMAIL!);
    await page.locator('#login-password').fill(process.env.KLL_ADMIN_PASSWORD!);
    await page.locator('#login-form button[type="submit"]').click();
    await page.waitForURL('**/admin.html');
    await page.locator('[data-view-tab="reviews"]').click();
    const feedbackRowLocator = page.locator('#feedback-rows tr').filter({ hasText: 'Playwright Feedback Check' });
    await expect(feedbackRowLocator).toHaveCount(1);
    await feedbackRowLocator.getByRole('button', { name: 'Approve' }).click();
    await expect.poll(async () => (await feedbackDb.customerFeedback.findFirst({ where: { email: 'feedback-check@example.invalid' } }))?.status).toBe('APPROVED');
    expect((await request.get('http://127.0.0.1:5000/api/v1/feedback/approved').then((response) => response.json())).feedback.some((item: { displayName: string }) => item.displayName === 'Playwright Feedback Check')).toBe(true);
    const testimonialRowLocator = page.locator('#testimonial-rows tr').filter({ hasText: 'Playwright Testimonial Check' });
    await expect(testimonialRowLocator).toHaveCount(1);
    await testimonialRowLocator.getByRole('button', { name: 'Approve' }).click();
    await expect.poll(async () => (await feedbackDb.testimonial.findFirst({ where: { displayName: 'Playwright Testimonial Check' } }))?.status).toBe('APPROVED');
    expect((await request.get('http://127.0.0.1:5000/api/v1/testimonials').then((response) => response.json())).testimonials.some((item: { displayName: string }) => item.displayName === 'Playwright Testimonial Check')).toBe(true);
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('#testimonial-rows tr').filter({ hasText: 'Playwright Testimonial Check' }).getByRole('button', { name: 'Delete' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('#feedback-rows tr').filter({ hasText: 'Playwright Feedback Check' }).getByRole('button', { name: 'Delete' }).click();
  } finally {
    await feedbackDb.customerFeedback.deleteMany({ where: { email: 'feedback-check@example.invalid' } });
    await feedbackDb.testimonial.deleteMany({ where: { displayName: 'Playwright Testimonial Check' } });
  }
});
