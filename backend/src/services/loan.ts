import { z } from 'zod';
import type { Prisma } from '../../generated/kll_loan_db';
import { eligibilitySettingsInput, emi, makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { loanDb as prisma } from '../shared/prisma';
const app = makeApp('loan', () => prisma.$queryRaw`SELECT 1`);
const defaults = { maxFoirPercent: 60, salariedMaxAge: 60, businessMaxAge: 70, defaultInterestRate: 8.5, maxTenureYears: 30, salariedMaturityAge: 60, businessMaturityAge: 70 };
async function settings() { return await prisma.eligibilitySettings.findFirst({ where: { active: true }, orderBy: { updatedAt: 'desc' } }) || defaults; }
app.get('/api/v1/eligibility/settings', async (_req, res) => res.json({ settings: await settings() }));
app.patch('/api/v1/eligibility/settings', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = eligibilitySettingsInput.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid eligibility settings.', details: parsed.error.flatten() });
  await prisma.eligibilitySettings.updateMany({ where: { active: true }, data: { active: false } });
  res.json({ settings: await prisma.eligibilitySettings.create({ data: parsed.data }) });
});
app.post('/api/v1/eligibility/check', async (req, res) => {
  const body = z.object({ incomeType: z.enum(['Salaried','Business']), age: z.number().int(), monthlyIncome: z.number().positive(), obligations: z.number().min(0), interestRate: z.number().min(0).max(60).optional(), tenureYears: z.number().positive().optional() }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Invalid eligibility details.', details: body.error.flatten() });
  const s = await settings(); const maxAge = body.data.incomeType === 'Salaried' ? s.salariedMaxAge : s.businessMaxAge; const maturity = body.data.incomeType === 'Salaried' ? s.salariedMaturityAge : s.businessMaturityAge;
  if (body.data.age < 18 || body.data.age > maxAge) return res.status(400).json({ error: `Age must be between 18 and ${maxAge} for this income type.` });
  const eligibleEmi = body.data.monthlyIncome * s.maxFoirPercent / 100 - body.data.obligations;
  const years = Math.min(body.data.tenureYears || s.maxTenureYears, s.maxTenureYears, maturity - body.data.age);
  const disclaimer = 'This is a preliminary eligibility estimate and does not guarantee loan approval. Final eligibility is subject to lender policies, credit assessment, documentation, and property verification.';
  if (eligibleEmi <= 0 || years <= 0) return res.json({ eligible: false, eligibleEmi: Math.max(eligibleEmi, 0), estimatedLoanAmount: 0, assumptions: { foirPercent: s.maxFoirPercent, tenureYears: 0, interestRate: body.data.interestRate ?? s.defaultInterestRate, maturityAge: maturity }, disclaimer });
  const interestRate = body.data.interestRate ?? s.defaultInterestRate; const emiPerLakh = emi(100000, interestRate, Math.round(years * 12));
  res.json({ eligible: true, eligibleEmi, estimatedLoanAmount: Math.floor(eligibleEmi / emiPerLakh * 100000), assumptions: { foirPercent: s.maxFoirPercent, tenureYears: years, interestRate, maturityAge: maturity }, disclaimer });
});
app.get('/api/v1/loans', async (_req, res) => res.json({ loans: await prisma.loanProduct.findMany({ where: { published: true } }) }));
app.get('/api/v1/loans/:slug', async (req, res) => { const loan = await prisma.loanProduct.findFirst({ where: { slug: req.params.slug, published: true } }); if (!loan) return res.status(404).json({ error: 'Loan not found.' }); res.json({ loan }); });
app.get('/api/v1/admin/loans', requireAdmin, requireRole('CONTENT_MANAGER'), async (_req, res) => res.json({ loans: await prisma.loanProduct.findMany({ orderBy: { name: 'asc' } }) }));
const loanInput = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/).max(120), name: z.string().min(2).max(160), category: z.string().min(1).max(80), content: z.record(z.string(), z.unknown()), published: z.boolean().default(false) });
app.post('/api/v1/loans', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const p = loanInput.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid loan content.' }); try { res.status(201).json({ loan: await prisma.loanProduct.create({ data: { ...p.data, content: p.data.content as Prisma.InputJsonValue } }) }); } catch { res.status(409).json({ error: 'Loan slug already exists.' }); } });
app.patch('/api/v1/loans/:slug', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { const p = loanInput.partial().safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid loan content.' }); try { const data = { ...p.data, ...(p.data.content !== undefined ? { content: p.data.content as Prisma.InputJsonValue } : {}) } as Prisma.LoanProductUpdateInput; res.json({ loan: await prisma.loanProduct.update({ where: { slug: String(req.params.slug) }, data }) }); } catch { res.status(404).json({ error: 'Loan not found.' }); } });
app.delete('/api/v1/loans/:slug', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { try { await prisma.loanProduct.delete({ where: { slug: String(req.params.slug) } }); res.status(204).end(); } catch { res.status(404).json({ error: 'Loan not found.' }); } });
start(app, 'PORT_LOAN', 5003);
