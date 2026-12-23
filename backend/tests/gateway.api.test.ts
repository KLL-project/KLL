import 'dotenv/config';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { PrismaClient as EnquiryClient } from '../generated/kll_enquiry_db';
import { PrismaClient as IdentityClient } from '../generated/kll_identity_db';
import { dbAdapter } from './db-adapter';
const gateway = request('http://127.0.0.1:5000');
const enquiryDb = new EnquiryClient({ adapter: dbAdapter('KLL_ENQUIRY_DB_DATABASE_URL') });
const identityDb = new IdentityClient({ adapter: dbAdapter('KLL_IDENTITY_DB_DATABASE_URL') });
afterAll(async () => Promise.all([enquiryDb.$disconnect(), identityDb.$disconnect()]));

test('public API rejects invalid enquiry data and protects admin lists', async () => {
  await gateway.post('/api/v1/enquiries').send({ name: 'X' }).expect(400);
  await gateway.get('/api/v1/enquiries').expect(401);
  await gateway.get('/api/v1/admin/faqs').expect(401);
  await gateway.get('/api/v1/admin/blogs').expect(401);
});

test('eligibility calculation applies maturity age and FOIR', async () => {
  const response = await gateway.post('/api/v1/eligibility/check').send({ incomeType: 'Salaried', age: 35, monthlyIncome: 100000, obligations: 10000 }).expect(200);
  expect(response.body.eligible).toBe(true);
  expect(response.body.eligibleEmi).toBe(50000);
  expect(response.body.assumptions.tenureYears).toBe(25);
  expect(response.body.estimatedLoanAmount).toBe(6209428);
});

test('source FAQs are returned from MySQL through the gateway', async () => {
  const response = await gateway.get('/api/v1/faqs').expect(200);
  expect(response.body.faqs).toHaveLength(91);
});

test('admin login, bearer authorization, and refresh-token revocation work', async () => {
  const login = await gateway.post('/api/v1/auth/login').send({ email: process.env.KLL_ADMIN_EMAIL, password: process.env.KLL_ADMIN_PASSWORD }).expect(200);
  expect(login.body.user.email).toBe(process.env.KLL_ADMIN_EMAIL?.toLowerCase());
  const me = await gateway.get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
  expect(me.body.roles).toContain('SUPER_ADMIN');
  await gateway.get('/api/v1/enquiries').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
  await gateway.post('/api/v1/auth/logout').send({ refreshToken: login.body.refreshToken }).expect(204);
  await gateway.post('/api/v1/auth/refresh').send({ refreshToken: login.body.refreshToken }).expect(401);
});

test('backend rejects a content manager token on the enquiry manager route', async () => {
  const token = jwt.sign({ sub: 'role-check', roles: ['CONTENT_MANAGER'] }, process.env.JWT_ACCESS_SECRET || '');
  await gateway.get('/api/v1/enquiries').set('Authorization', `Bearer ${token}`).expect(403);
});

test('backend rejects non-review and non-content roles from moderation and media routes', async () => {
  const enquiryToken = jwt.sign({ sub: 'role-check', roles: ['ENQUIRY_MANAGER'] }, process.env.JWT_ACCESS_SECRET || '');
  await gateway.get('/api/v1/admin/testimonials').set('Authorization', `Bearer ${enquiryToken}`).expect(403);
  await gateway.get('/api/v1/media/00000000-0000-4000-8000-000000000000').set('Authorization', `Bearer ${enquiryToken}`).expect(403);
});

test('current database roles authorize all content modules and deny unrelated protected modules', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  let userId = '';
  try {
    const created = await gateway.post('/api/v1/admin/users').set('Authorization', `Bearer ${(await gateway.post('/api/v1/auth/login').send({ email: process.env.KLL_ADMIN_EMAIL, password: process.env.KLL_ADMIN_PASSWORD })).body.accessToken}`).send({ email: `role-${suffix}@example.invalid`, displayName: 'Role Test User', password: 'KLL-role-test-password-2026!', role: 'CONTENT_MANAGER' }).expect(201);
    userId = created.body.user.id;
    const token = jwt.sign({ sub: userId }, process.env.JWT_ACCESS_SECRET || '', { expiresIn: '2m' });
    for (const path of ['/api/v1/admin/faqs','/api/v1/admin/blogs','/api/v1/admin/services','/api/v1/admin/pages','/api/v1/admin/loans','/api/v1/admin/partners/banking','/api/v1/admin/partners/insurance','/api/v1/admin/interest-rates','/api/v1/admin/media']) await gateway.get(path).set('Authorization', `Bearer ${token}`).expect(200);
    await gateway.get('/api/v1/enquiries').set('Authorization', `Bearer ${token}`).expect(403);
    await gateway.get('/api/v1/admin/feedback').set('Authorization', `Bearer ${token}`).expect(403);
  } finally { if (userId) { await identityDb.userRole.deleteMany({ where: { userId } }); await identityDb.adminUser.delete({ where: { id: userId } }); } }
});

test('partner and rate CRUD requires verifiable source data before public publication', async () => {
  const login = await gateway.post('/api/v1/auth/login').send({ email: process.env.KLL_ADMIN_EMAIL, password: process.env.KLL_ADMIN_PASSWORD }).expect(200);
  const auth = { Authorization: `Bearer ${login.body.accessToken}` }; const suffix = Date.now().toString(); let partnerId = ''; let rateId = '';
  try {
    const partner = await gateway.post('/api/v1/partners').set(auth).send({ kind: 'banking', name: `Test lender ${suffix}`, active: false, sortOrder: 9999 }).expect(201); partnerId = partner.body.partner.id;
    await gateway.get('/api/v1/admin/partners/banking').set(auth).expect(200);
    await gateway.patch(`/api/v1/partners/${partnerId}`).set(auth).send({ active: true }).expect(400);
    await gateway.patch(`/api/v1/partners/${partnerId}`).set(auth).send({ active: true, sourceUrl: 'https://example.invalid/lender', verifiedAt: new Date().toISOString() }).expect(200);
    const effectiveFrom = new Date(Date.now() - 86400000).toISOString();
    const rate = await gateway.post('/api/v1/interest-rates').set(auth).send({ partnerId, loanType: `Test home loan ${suffix}`, minRate: 8, maxRate: 9, effectiveFrom, active: true }).expect(400);
    expect(rate.body.error).toMatch(/source URL and verification/);
    const published = await gateway.post('/api/v1/interest-rates').set(auth).send({ partnerId, loanType: `Test home loan ${suffix}`, minRate: 8, maxRate: 9, effectiveFrom, verifiedAt: new Date().toISOString(), sourceUrl: 'https://example.invalid/rate-sheet', active: true }).expect(201); rateId = published.body.rate.id;
    const live = await gateway.get('/api/v1/interest-rates').expect(200);
    expect(live.body.rates.some((item: { id: string }) => item.id === rateId)).toBe(true);
    await gateway.get('/api/v1/admin/interest-rates').set(auth).expect(200);
  } finally {
    if (rateId) await gateway.delete(`/api/v1/interest-rates/${rateId}`).set(auth).expect(204);
    if (partnerId) await gateway.delete(`/api/v1/partners/${partnerId}`).set(auth).expect(204);
  }
});

test('customer photo requires consent, stays private while pending, and can be moderated and deleted', async () => {
  const login = await gateway.post('/api/v1/auth/login').send({ email: process.env.KLL_ADMIN_EMAIL, password: process.env.KLL_ADMIN_PASSWORD }).expect(200);
  const auth = { Authorization: `Bearer ${login.body.accessToken}` }; let mediaId = ''; let feedbackId = '';
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=';
  try {
    await gateway.post('/api/v1/media/customer-photo').send({ fileName: 'test.png', dataBase64: png, consent: false }).expect(400);
    const uploaded = await gateway.post('/api/v1/media/customer-photo').send({ fileName: '..\\customer.png', dataBase64: png, consent: true }).expect(201); mediaId = uploaded.body.media.id;
    await gateway.get(`/api/v1/media/public/${mediaId}`).expect(404);
    const feedback = await gateway.post('/api/v1/feedback').send({ displayName: 'Disposable photo test', profession: 'Salaried', phone: '+919876543210', email: 'photo-test@example.invalid', feedback: 'Automated consented media check.', rating: 5, mediaId, consent: true }).expect(201); feedbackId = feedback.body.feedback.id;
    await gateway.get('/api/v1/admin/media').set(auth).expect(200);
    await gateway.patch(`/api/v1/admin/media/${mediaId}`).set(auth).send({ status: 'APPROVED' }).expect(200);
    await gateway.get(`/api/v1/media/public/${mediaId}`).expect(200);
  } finally {
    if (feedbackId) await gateway.delete(`/api/v1/admin/feedback/${feedbackId}`).set(auth).expect(204);
    if (mediaId) await gateway.delete(`/api/v1/media/${mediaId}`).set(auth).expect(204);
  }
});

test('public enquiry API writes to MySQL and record can be read back', async () => {
  const response = await gateway.post('/api/v1/enquiries').send({ name: 'KLL API Integration', phone: '+919876543210', email: 'kll-api-integration@example.invalid', service: 'Home Loans', message: 'Disposable live API persistence test.', source: 'automated-test' }).expect(201);
  expect(response.body.status).toBe('NEW');
  try {
    const record = await enquiryDb.enquiry.findUnique({ where: { reference: response.body.reference } });
    expect(record?.email).toBe('kll-api-integration@example.invalid');
    expect(record?.source).toBe('automated-test');
  } finally {
    await enquiryDb.enquiry.delete({ where: { reference: response.body.reference } });
  }
});

test('EMI service matches the standard amortization formula', async () => {
  const principal = 1_000_000; const annualRate = 8.5; const months = 20 * 12; const monthlyRate = annualRate / 1200;
  const expectedEmi = principal * monthlyRate * (1 + monthlyRate) ** months / ((1 + monthlyRate) ** months - 1);
  const response = await gateway.post('/api/v1/emi/calculate').send({ loanType: 'home-loan', amount: principal, interestRate: annualRate, tenureYears: 20 }).expect(200);
  expect(response.body.monthlyEmi).toBeCloseTo(expectedEmi, 8);
  expect(response.body.principal).toBe(principal);
  expect(response.body.totalInterest).toBeCloseTo(expectedEmi * months - principal, 6);
});
