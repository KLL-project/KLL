import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { makeApp, requireAdmin, requireRole, start } from '../shared/http';
import { faqDb as prisma } from '../shared/prisma';
const app = makeApp('faq', () => prisma.$queryRaw`SELECT 1`);
app.get('/api/v1/faqs', async (req, res) => { const category = typeof req.query.category === 'string' ? req.query.category : undefined; res.json({ faqs: await prisma.faq.findMany({ where: { published: true, categorySlug: category }, orderBy: [{ categorySlug: 'asc' }, { sortOrder: 'asc' }, { sourceIndex: 'asc' }] }) }); });
app.get('/api/v1/admin/faqs', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const categorySlug = typeof req.query.category === 'string' ? req.query.category : undefined;
  const published = req.query.published === 'true' ? true : req.query.published === 'false' ? false : undefined;
  const faqs = await prisma.faq.findMany({ where: { ...(categorySlug ? { categorySlug } : {}), ...(published === undefined ? {} : { published }), ...(query ? { OR: [{ question: { contains: query } }, { answer: { contains: query } }, { categoryName: { contains: query } }] } : {}) }, orderBy: [{ categorySlug: 'asc' }, { sortOrder: 'asc' }, { sourceIndex: 'asc' }] });
  const categories = await prisma.faqCategory.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } });
  res.json({ faqs, categories });
});
app.get('/api/v1/faqs/page/:slug', async (req, res) => res.json({ faqs: await prisma.faq.findMany({ where: { categorySlug: req.params.slug, published: true }, orderBy: [{ sortOrder: 'asc' }, { sourceIndex: 'asc' }] }) }));
app.post('/api/v1/faqs', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ categorySlug: z.string().min(1).max(100), categoryName: z.string().min(1).max(120), sourceHeading: z.string().max(180).default('Admin entry'), question: z.string().min(3).max(1000), answer: z.string().min(1), published: z.boolean().default(false), sortOrder: z.number().int().default(0) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid FAQ.' });
  await prisma.faqCategory.upsert({ where: { slug: parsed.data.categorySlug }, create: { slug: parsed.data.categorySlug, pageSlug: parsed.data.categorySlug, name: parsed.data.categoryName, sortOrder: 1000 }, update: { name: parsed.data.categoryName, active: true } });
  const sourceIndex = (await prisma.faq.aggregate({ _max: { sourceIndex: true } }))._max.sourceIndex || 0;
  res.status(201).json({ faq: await prisma.faq.create({ data: { ...parsed.data, sourceKey: createHash('sha256').update(randomUUID()).digest('hex'), sourceIndex: sourceIndex + 1 } }) });
});
app.patch('/api/v1/faqs/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => {
  const parsed = z.object({ categorySlug: z.string().max(100).optional(), categoryName: z.string().max(120).optional(), question: z.string().min(3).max(1000).optional(), answer: z.string().min(1).optional(), published: z.boolean().optional(), sortOrder: z.number().int().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid FAQ update.' });
  try {
    if (parsed.data.categorySlug) await prisma.faqCategory.upsert({ where: { slug: parsed.data.categorySlug }, create: { slug: parsed.data.categorySlug, pageSlug: parsed.data.categorySlug, name: parsed.data.categoryName || parsed.data.categorySlug, sortOrder: 1000 }, update: { ...(parsed.data.categoryName ? { name: parsed.data.categoryName } : {}), active: true } });
    res.json({ faq: await prisma.faq.update({ where: { id: String(req.params.id) }, data: parsed.data }) });
  } catch { res.status(404).json({ error: 'FAQ not found.' }); }
});
app.delete('/api/v1/faqs/:id', requireAdmin, requireRole('CONTENT_MANAGER'), async (req, res) => { try { await prisma.faq.delete({ where: { id: String(req.params.id) } }); res.status(204).end(); } catch { res.status(404).json({ error: 'FAQ not found.' }); } });
start(app, 'PORT_FAQ', 5006);
