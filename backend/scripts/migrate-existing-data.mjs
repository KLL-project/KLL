import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
import { services } from '../../frontend/scripts/config.js';
import { PrismaClient as EnquiryClient } from '../generated/kll_enquiry_db/index.js';
import { PrismaClient as LoanClient } from '../generated/kll_loan_db/index.js';
import { PrismaClient as CalculatorClient } from '../generated/kll_calculator_db/index.js';
import { PrismaClient as ContentClient } from '../generated/kll_content_db/index.js';
import { PrismaClient as FaqClient } from '../generated/kll_faq_db/index.js';
import { createAdapter } from './db-adapter.mjs';
const enquiryDb = new EnquiryClient({ adapter: createAdapter('KLL_ENQUIRY_DB_DATABASE_URL') }); const loanDb = new LoanClient({ adapter: createAdapter('KLL_LOAN_DB_DATABASE_URL') }); const calculatorDb = new CalculatorClient({ adapter: createAdapter('KLL_CALCULATOR_DB_DATABASE_URL') }); const contentDb = new ContentClient({ adapter: createAdapter('KLL_CONTENT_DB_DATABASE_URL') }); const faqDb = new FaqClient({ adapter: createAdapter('KLL_FAQ_DB_DATABASE_URL') });
const readJson = async (path) => JSON.parse(await readFile(resolve(projectRoot, path), 'utf8'));
try {
  const enquiries = await readJson('backend/data/enquiries.json');
  const eligibility = await readJson('backend/data/eligibility-settings.json');
  const faqBundle = await readJson('backend/data/imports/faqs.json');
  for (const row of enquiries) {
    const statusMap = { New: 'NEW', Contacted: 'CONTACTED', 'In progress': 'IN_PROGRESS', Closed: 'CLOSED' };
    await enquiryDb.enquiry.upsert({ where: { reference: row.id }, create: { reference: row.id, name: row.name, phone: row.phone, email: row.email, service: row.service, message: row.message || 'Migrated enquiry', status: statusMap[row.status] || 'NEW', notes: row.notes || '', source: 'json-migration', createdAt: new Date(row.createdAt) }, update: {} });
  }
  const existingSettings = await loanDb.eligibilitySettings.findFirst({ where: { active: true } });
  if (!existingSettings) await loanDb.eligibilitySettings.create({ data: eligibility });
  for (const [index, item] of faqBundle.items.entries()) {
    const sourceKey = createHash('sha256').update(`${index + 1}\0${item.sourceHeading}\0${item.question}`).digest('hex');
    await faqDb.faq.upsert({ where: { sourceKey }, create: { sourceKey, sourceIndex: index + 1, categorySlug: item.categorySlug, categoryName: item.categoryName, sourceHeading: item.sourceHeading, question: item.question, answer: item.answer, published: true, sortOrder: index + 1 }, update: { categorySlug: item.categorySlug, categoryName: item.categoryName, question: item.question, answer: item.answer } });
  }
  const faqCategories = [...new Map(faqBundle.items.map((item) => [item.categorySlug, { slug: item.categorySlug, name: item.categoryName }])).values()];
  for (const [index, item] of faqCategories.entries()) await faqDb.faqCategory.upsert({ where: { slug: item.slug }, create: { ...item, pageSlug: item.slug, sortOrder: index }, update: { name: item.name, pageSlug: item.slug, sortOrder: index, active: true } });
  const loanCategories = [
    ['home-loans','Home Loans',true],['top-up-loans','Top-up Loans',true],['balance-transfer','Balance Transfer',true],['construction-loans','Plot + Self Construction Loans',true],['mortgage-loans','Mortgage Loans',true],
    ['personal-loans','Personal Loans',false],['professional-loans','Professional Loans',false],['doctor-loans','Doctor Loans',false],['ca-loans','CA Loans',false],['business-loans','Business Loans',false],['educational-loans','Educational Loans',false],['auto-loans','Auto Loans',false],
  ];
  for (const [index, [slug, name, secured]] of loanCategories.entries()) await loanDb.loanCategory.upsert({ where: { slug }, create: { slug, name, secured, sortOrder: index }, update: { name, secured, sortOrder: index, active: true } });
  const profiles = [
    { slug: 'home-loan', name: 'Home Loan', minRate: 5, maxRate: 30, defaultRate: 8.5, minTenureYears: 1, maxTenureYears: 30, maxAmount: 200000000 },
    { slug: 'business-loan', name: 'Business Loan', minRate: 5, maxRate: 30, defaultRate: 12, minTenureYears: 1, maxTenureYears: 30, maxAmount: 200000000 },
    { slug: 'personal-loan', name: 'Personal Loan', minRate: 5, maxRate: 30, defaultRate: 14, minTenureYears: 1, maxTenureYears: 7, maxAmount: 5000000 },
  ];
  for (const profile of profiles) await calculatorDb.emiProfile.upsert({ where: { slug: profile.slug }, create: profile, update: {} });
  for (const [index, item] of services.entries()) await contentDb.serviceItem.upsert({ where: { slug: item.slug }, create: { slug: item.slug, name: item.name, blurb: item.blurb, active: true, sortOrder: index }, update: { name: item.name, blurb: item.blurb, active: true, sortOrder: index } });
  const [enquiryCount, faqCount, settingsCount, profileCount, faqCategoryCount, loanCategoryCount] = await Promise.all([enquiryDb.enquiry.count(), faqDb.faq.count(), loanDb.eligibilitySettings.count(), calculatorDb.emiProfile.count(), faqDb.faqCategory.count(), loanDb.loanCategory.count()]);
  if (enquiryCount < enquiries.length || faqCount < faqBundle.items.length || settingsCount < 1 || profileCount < profiles.length || faqCategoryCount < faqCategories.length || loanCategoryCount < loanCategories.length) throw new Error('Post-migration count verification failed.');
  const faqRows = await faqDb.faq.findMany({ select: { question: true, answer: true } });
  const mismatches = faqRows.filter((row) => !row.answer.trim()).length;
  if (mismatches) throw new Error(`${mismatches} FAQs have empty answers.`);
  const questionCounts = new Map(); for (const row of faqRows) questionCounts.set(row.question, (questionCounts.get(row.question) || 0) + 1);
  const duplicateQuestionEntriesRetained = [...questionCounts.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);
  if (duplicateQuestionEntriesRetained !== 5) throw new Error(`Expected 5 repeated question entries, found ${duplicateQuestionEntriesRetained}.`);
  console.log(JSON.stringify({ importedEnquiries: enquiries.length, databaseEnquiries: enquiryCount, importedFaqs: faqBundle.items.length, databaseFaqs: faqCount, duplicateQuestionEntriesRetained, faqCategories: faqCategoryCount, loanCategories: loanCategoryCount, importedServices: services.length, eligibilitySettings: settingsCount, emiProfiles: profileCount, integrity: 'verified' }));
} finally { await Promise.all([enquiryDb.$disconnect(), loanDb.$disconnect(), calculatorDb.$disconnect(), contentDb.$disconnect(), faqDb.$disconnect()]); }
