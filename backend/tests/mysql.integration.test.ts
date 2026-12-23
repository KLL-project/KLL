import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaClient as EnquiryClient } from '../generated/kll_enquiry_db';
import { PrismaClient as FaqClient } from '../generated/kll_faq_db';
import { PrismaClient as LoanClient } from '../generated/kll_loan_db';
import { PrismaClient as ContentClient } from '../generated/kll_content_db';
import { dbAdapter } from './db-adapter';

const enquiryDb = new EnquiryClient({ adapter: dbAdapter('KLL_ENQUIRY_DB_DATABASE_URL') }); const faqDb = new FaqClient({ adapter: dbAdapter('KLL_FAQ_DB_DATABASE_URL') }); const loanDb = new LoanClient({ adapter: dbAdapter('KLL_LOAN_DB_DATABASE_URL') }); const contentDb = new ContentClient({ adapter: dbAdapter('KLL_CONTENT_DB_DATABASE_URL') });
afterAll(async () => Promise.all([enquiryDb.$disconnect(), faqDb.$disconnect(), loanDb.$disconnect(), contentDb.$disconnect()]));

test('real MySQL imports are complete and data survives a fresh client connection', async () => {
  const [faqCount, settingCount, serviceCount, baseline] = await Promise.all([faqDb.faq.count(), loanDb.eligibilitySettings.count(), contentDb.serviceItem.count(), enquiryDb.enquiry.count()]);
  expect(faqCount).toBe(91);
  expect(settingCount).toBeGreaterThanOrEqual(1);
  expect(serviceCount).toBe(19);
  const rows = await faqDb.faq.findMany({ select: { question: true } });
  const counts = new Map<string, number>(); for (const row of rows) counts.set(row.question, (counts.get(row.question) || 0) + 1);
  expect([...counts.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0)).toBe(5);

  const marker = `K-${randomUUID().replaceAll('-', '').slice(0, 30)}`;
  await enquiryDb.enquiry.create({ data: { reference: marker, name: 'Integration Check', phone: '+919876543210', email: `${marker.toLowerCase()}@example.invalid`, service: 'Home Loans', message: 'Disposable database persistence check.', source: 'automated-test' } });
  const freshConnection = new EnquiryClient({ adapter: dbAdapter('KLL_ENQUIRY_DB_DATABASE_URL') });
  try {
    expect(await freshConnection.enquiry.count({ where: { reference: marker } })).toBe(1);
    expect(await freshConnection.enquiry.count()).toBe(baseline + 1);
  } finally {
    await freshConnection.enquiry.delete({ where: { reference: marker } });
    await freshConnection.$disconnect();
  }
});
