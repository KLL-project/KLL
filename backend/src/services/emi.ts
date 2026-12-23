import { z } from 'zod';
import { emi, makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { calculatorDb as prisma } from '../shared/prisma';
const app = makeApp('emi', () => prisma.$queryRaw`SELECT 1`);
const fallback = { minRate: 5, maxRate: 30, defaultRate: 8.5, minTenureYears: 1, maxTenureYears: 30, maxAmount: 200000000 };
app.get('/api/v1/emi/settings', async (_req, res) => res.json({ profiles: await prisma.emiProfile.findMany({ where: { active: true } }), defaults: fallback }));
app.post('/api/v1/emi/calculate', async (req, res) => {
  const parsed = z.object({ loanType: z.string().min(1).max(100).default('home-loan'), amount: z.number().positive(), interestRate: z.number().min(0).max(60), tenureYears: z.number().positive().max(50) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid EMI inputs.', details: parsed.error.flatten() });
  const profile = await prisma.emiProfile.findUnique({ where: { slug: parsed.data.loanType } }); const limits = profile || fallback;
  if (parsed.data.amount > Number(limits.maxAmount) || parsed.data.interestRate < limits.minRate || parsed.data.interestRate > limits.maxRate || parsed.data.tenureYears < limits.minTenureYears || parsed.data.tenureYears > limits.maxTenureYears) return res.status(400).json({ error: 'Values exceed the selected loan calculator limits.' });
  const principal = parsed.data.amount; const monthlyEmi = emi(principal, parsed.data.interestRate, Math.round(parsed.data.tenureYears * 12)); const totalRepayment = monthlyEmi * Math.round(parsed.data.tenureYears * 12);
  res.json({ monthlyEmi, principal, totalInterest: totalRepayment - principal, totalRepayment });
});
app.patch('/api/v1/emi/settings/:slug', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ name: z.string().min(1).max(120), minRate: z.number().min(0).max(60), maxRate: z.number().min(0).max(60), defaultRate: z.number().min(0).max(60), minTenureYears: z.number().int().min(1).max(50), maxTenureYears: z.number().int().min(1).max(50), maxAmount: z.number().positive() }).safeParse(req.body);
  if (!parsed.success || (parsed.success && (parsed.data.minRate > parsed.data.maxRate || parsed.data.defaultRate < parsed.data.minRate || parsed.data.defaultRate > parsed.data.maxRate || parsed.data.minTenureYears > parsed.data.maxTenureYears))) return res.status(400).json({ error: 'Invalid EMI settings.' });
  res.json({ profile: await prisma.emiProfile.upsert({ where: { slug: String(req.params.slug) }, create: { slug: String(req.params.slug), ...parsed.data }, update: parsed.data }) });
});
start(app, 'PORT_EMI', 5004);
